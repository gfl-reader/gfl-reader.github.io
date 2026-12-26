import crypto from 'node:crypto';
import { statSync } from 'node:fs';
import fs from 'node:fs/promises';
import pathlib from 'node:path';
import process from 'node:process';

import * as pagefind from 'pagefind';

import type { GfChaptersInfo } from '../src/types/assets';
import { extractSearchContent, searchRecordTitle } from './search-indexing';

/**
 * Build the static full-text search index consumed by StoryList.vue.
 *
 * Each invocation builds one language bundle (Pagefind only writes one
 * language per output directory), so the English and Chinese mirrors get
 * separate tokenizers/stemmers.
 * Rebuilding is skipped when the catalog, source files and builder version
 * are unchanged, keeping pnpm dev / pnpm build-only fast after the first run.
 */

interface SourceOption {
  language: string;
  directory: string;
}

interface ParsedArgs {
  output: string;
  sources: SourceOption[];
  force: boolean;
}

interface CatalogFile {
  key: string;
  title: string;
  contentPrefix: string;
}

interface FileFingerprint {
  path: string;
  size: number;
  mtimeMs: number;
}

interface SourceFingerprint {
  language: string;
  directory: string;
  files: FileFingerprint[];
}

interface BuildManifest {
  cacheVersion: number;
  catalogHash: string;
  sources: SourceFingerprint[];
}

const CACHE_VERSION = 1;

function parseArgs(argv: string[]): ParsedArgs {
  let output = 'public/search/en';
  let force = false;
  const sources: SourceOption[] = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--output') {
      i += 1;
      if (!argv[i]) throw new Error('Missing value for --output');
      output = argv[i];
    } else if (arg === '--source') {
      i += 1;
      const value = argv[i] ?? '';
      const separator = value.indexOf('=');
      if (separator <= 0 || separator === value.length - 1) {
        throw new Error(`Invalid --source "${value}" (expected <language>=<directory>)`);
      }
      sources.push({
        language: value.slice(0, separator),
        directory: value.slice(separator + 1),
      });
    } else if (arg === '--force') {
      force = true;
    } else {
      throw new Error(`Unknown argument "${arg}"`);
    }
  }
  if (sources.length === 0) {
    sources.push({ language: 'en', directory: 'public/stories' });
  }
  if (sources.length !== 1) {
    throw new Error('Pass exactly one --source <language>=<directory> per index output.');
  }
  return { output, sources, force };
}

function sha256(value: string | Uint8Array): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

async function exists(path: string): Promise<boolean> {
  try {
    await fs.access(path);
    return true;
  } catch {
    return false;
  }
}

function manifestPathFor(output: string): string {
  const name = sha256(pathlib.resolve(output)).slice(0, 12);
  return pathlib.join('node_modules', '.cache', `gf-search-index-${name}.json`);
}

async function readManifest(output: string): Promise<BuildManifest | null> {
  try {
    const raw = await fs.readFile(manifestPathFor(output), 'utf8');
    return JSON.parse(raw) as BuildManifest;
  } catch {
    return null;
  }
}

/**
 * Flatten catalog files in reading order, carrying the chapter/story title
 * and searchable prefixes from the first file of a story and the first story
 * of a chapter (the same structure the original indexer used).
 */
function catalogFiles(typedChapters: GfChaptersInfo): CatalogFile[] {
  const files: CatalogFile[] = [];
  // eslint-disable-next-line no-restricted-syntax
  for (const chapters of Object.values(typedChapters)) {
    // eslint-disable-next-line no-restricted-syntax
    for (const chapter of chapters) {
      chapter.stories.forEach((story, storyIndex) => {
        story.files.forEach((file, fileIndex) => {
          const descriptor: CatalogFile = {
            key: typeof file === 'string' ? file : file[0],
            title: searchRecordTitle(
              chapter.name,
              story.name,
              fileIndex,
              story.files.length,
            ),
            contentPrefix: '',
          };
          const prefix: string[] = [];
          if (storyIndex === 0) {
            prefix.push(chapter.name, chapter.description);
          }
          if (fileIndex === 0) {
            prefix.push(story.name, story.description);
          }
          if (typeof file !== 'string') {
            prefix.push(file[1]);
          }
          descriptor.contentPrefix = prefix.filter(Boolean).join(' ');
          files.push(descriptor);
        });
      });
    }
  }
  return files;
}

function collectSources(
  configured: SourceOption[],
  catalog: CatalogFile[],
): SourceFingerprint[] {
  const fingerprints: SourceFingerprint[] = [];
  // eslint-disable-next-line no-restricted-syntax
  for (const source of configured) {
    let isDirectory = false;
    try {
      isDirectory = statSync(source.directory).isDirectory();
    } catch {
      isDirectory = false;
    }
    if (!isDirectory) {
      // eslint-disable-next-line no-console
      console.warn(`Search source directory not found, skipping ${source.language}: ${source.directory}`);
      // eslint-disable-next-line no-continue
      continue;
    }
    const fingerprint: SourceFingerprint = {
      language: source.language,
      directory: source.directory,
      files: [],
    };
    // eslint-disable-next-line no-restricted-syntax
    for (const entry of catalog) {
      try {
        const stat = statSync(pathlib.join(source.directory, entry.key));
        if (stat.isFile()) {
          fingerprint.files.push({
            path: entry.key,
            size: stat.size,
            mtimeMs: stat.mtimeMs,
          });
        }
      } catch {
        // The CN mirror omits some untranslated scripts; skip them.
      }
    }
    fingerprints.push(fingerprint);
  }
  return fingerprints;
}

async function main() {
  const { output, sources, force } = parseArgs(process.argv.slice(2));
  const catalogBytes = await fs.readFile('src/assets/chapters.json');
  const catalogHash = sha256(catalogBytes);
  const typedChapters = JSON.parse(catalogBytes.toString('utf8')) as GfChaptersInfo;
  const catalog = catalogFiles(typedChapters);
  const sourceFingerprints = collectSources(sources, catalog);
  if (sourceFingerprints.length === 0) {
    throw new Error('No search source directories exist.');
  }

  const manifest: BuildManifest = {
    cacheVersion: CACHE_VERSION,
    catalogHash,
    sources: sourceFingerprints,
  };
  const markerExists = await exists(pathlib.join(output, 'pagefind-entry.json'))
    && await exists(pathlib.join(output, 'pagefind.js'));
  if (!force && markerExists) {
    const previous = await readManifest(output);
    if (previous
      && previous.cacheVersion === CACHE_VERSION
      && previous.catalogHash === catalogHash
      && JSON.stringify(previous.sources) === JSON.stringify(sourceFingerprints)) {
      // eslint-disable-next-line no-console
      console.log('Search index is up to date.');
      return;
    }
  }

  const startedAt = Date.now();
  const created = await pagefind.createIndex({});
  if (!created.index || created.errors.length > 0) {
    throw new Error(`Could not create Pagefind index: ${created.errors.join('; ')}`);
  }
  const { index } = created;
  const tempOutput = `${output}.tmp-${process.pid}`;
  let totalRecords = 0;
  try {
    await fs.rm(tempOutput, { recursive: true, force: true });
    await fs.mkdir(tempOutput, { recursive: true });
    const counts = new Map<string, number>();
    // eslint-disable-next-line no-restricted-syntax
    for (const source of sourceFingerprints) {
      const present = new Set(source.files.map((file) => file.path));
      // eslint-disable-next-line no-restricted-syntax
      for (const entry of catalog) {
        if (!present.has(entry.key)) {
          // eslint-disable-next-line no-continue
          continue;
        }
        // eslint-disable-next-line no-await-in-loop
        const rawText = await fs.readFile(pathlib.join(source.directory, entry.key), 'utf8');
        const content = [entry.contentPrefix, extractSearchContent(rawText)]
          .filter(Boolean).join(' ');
        // eslint-disable-next-line no-await-in-loop
        const added = await index.addCustomRecord({
          url: entry.key,
          content,
          language: source.language,
          meta: { title: entry.title },
        });
        if (added.errors.length > 0) {
          throw new Error(`Failed to index ${entry.key} (${source.language}): ${added.errors.join('; ')}`);
        }
        totalRecords += 1;
        counts.set(source.language, (counts.get(source.language) ?? 0) + 1);
      }
    }
    if (totalRecords === 0) {
      throw new Error('No catalog story files were found to index.');
    }
    const written = await index.writeFiles({ outputPath: tempOutput });
    if (written.errors.length > 0) {
      throw new Error(`Could not write search index: ${written.errors.join('; ')}`);
    }
    await fs.rm(output, { recursive: true, force: true });
    await fs.rename(tempOutput, output);
    try {
      const cachePath = manifestPathFor(output);
      await fs.mkdir(pathlib.dirname(cachePath), { recursive: true });
      await fs.writeFile(cachePath, JSON.stringify(manifest), 'utf8');
    } catch {
      // A missing cache only means the next invocation rebuilds.
    }
    const languageSummary = [...counts.entries()]
      .map(([language, count]) => `${count} ${language}`)
      .join(', ');
    // eslint-disable-next-line no-console
    console.log(`Indexed ${totalRecords} story files (${languageSummary}) in ${((Date.now() - startedAt) / 1000).toFixed(1)}s.`);
  } finally {
    await fs.rm(tempOutput, { recursive: true, force: true });
    await pagefind.close();
  }
}

await main();
