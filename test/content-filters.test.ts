import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import stripCrossBaseSpoilerText, {
  nextCompiledFadeSuppression,
} from '../src/story/contentFilters';

describe('Cross Base spoiler filter', () => {
  it('removes both EN spoiler paragraphs while preserving directive prefixes and lines', () => {
    const source = fs.readFileSync('public/stories/-7-1-1.txt', 'utf8');
    const filtered = stripCrossBaseSpoilerText(source, '-7-1-1.txt');
    expect(filtered.split('\n')).toHaveLength(source.split('\n').length);
    expect(filtered).not.toContain('Spoiler alert');
    expect(filtered).not.toContain('Commanders who have not completed Episode 7');
    expect(filtered).not.toContain('considered to have acknowledged');
    expect(filtered.split('\n')[9]).toContain(':sprites[/0/]');
    expect(filtered.split('\n')[9].trim().endsWith('<p></p>')).toBe(true);
    expect(filtered.split('\n')[11].trim().endsWith('<p></p>')).toBe(true);
    expect(filtered).toContain('<p>...3</p>');
    expect(filtered).toContain('M4A1');
    expect(stripCrossBaseSpoilerText(filtered, '-7-1-1.txt')).toBe(filtered);
  });

  it('removes both CN spoiler paragraphs and leaves other stories untouched', () => {
    const source = fs.readFileSync('public/stories-cn/-7-1-1.txt', 'utf8');
    const filtered = stripCrossBaseSpoilerText(source, 'public/stories-cn/-7-1-1.txt');
    expect(filtered.split('\n')).toHaveLength(source.split('\n').length);
    expect(filtered).not.toContain('剧透警告');
    expect(filtered).not.toContain('未完成第七战役的指挥者');
    expect(filtered.split('\n')[9]).toContain(':sprites[/0/]');
    expect(filtered.split('\n')[9].trim().endsWith('<p></p>')).toBe(true);
    expect(filtered.split('\n')[11].trim().endsWith('<p></p>')).toBe(true);
    expect(filtered).toContain('……3');
    const other = fs.readFileSync('public/stories/-7-1-3round1.txt', 'utf8');
    expect(stripCrossBaseSpoilerText(other, '-7-1-3round1.txt')).toBe(other);
  });
});

describe('native mask fade suppression episode', () => {
  it('stays suppressed across paragraphs of one raw line and resets when fade-in leaves', () => {
    // startavg/start0 raw line12 expands into compiled lines78/80/84.
    let suppressed = nextCompiledFadeSuppression(false, true, true);
    expect(suppressed).toBe(true); // line78: native BlackMask2 + fade-in
    suppressed = nextCompiledFadeSuppression(suppressed, true, false);
    expect(suppressed).toBe(true); // line80 "Sangvis scum!": same fade episode
    suppressed = nextCompiledFadeSuppression(suppressed, false, false);
    expect(suppressed).toBe(false); // line84 !fade-in ends episode
    // A fresh ordinary fade-in with no native cue must remain CSS-driven.
    suppressed = nextCompiledFadeSuppression(suppressed, true, false);
    expect(suppressed).toBe(false);
    // A native cue without any compiled fade class does not poison a later fade.
    expect(nextCompiledFadeSuppression(false, false, true)).toBe(false);
  });
});
