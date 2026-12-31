import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { nextCompiledFadeSuppression } from '../src/story/contentFilters';

const COUNTDOWN_PATTERNS = [/<p>\.{3}[123]<\/p>/, /<p>……[123]<\/p>/];

describe('baked Cross Base spoiler blanking', () => {
  it('blanks the EN spoiler paragraphs once and removes the countdown lines', () => {
    const source = fs.readFileSync('public/stories/-7-1-1.txt', 'utf8');
    const lines = source.split('\n');
    expect(source).not.toContain('Spoiler alert');
    expect(source).not.toContain('Commanders who have not completed Episode 7');
    expect(source).not.toContain('considered to have acknowledged');
    // Two duplicate spoiler paragraphs collapse to one blanked paragraph.
    expect(lines.slice(0, 16).filter((line) => line.trim().endsWith('<p></p>'))).toHaveLength(1);
    expect(lines[9]).toContain(':sprites[/0/]');
    expect(lines[9].trim().endsWith('<p></p>')).toBe(true);
    COUNTDOWN_PATTERNS.forEach((pattern) => expect(source).not.toMatch(pattern));
    expect(source).toContain('Retrieving combat records.');
    expect(source).toContain('M4A1');
    // Stories without Cross Base spoilers keep their ordinary prose.
    const other = fs.readFileSync('public/stories/-7-1-3round1.txt', 'utf8');
    expect(other).toContain('M99 reporting in!');
  });

  it('blanks the CN spoiler paragraphs once and removes the countdown lines', () => {
    const source = fs.readFileSync('public/stories-cn/-7-1-1.txt', 'utf8');
    const lines = source.split('\n');
    expect(source).not.toContain('剧透警告');
    expect(source).not.toContain('未完成第七战役的指挥者');
    expect(lines.slice(0, 16).filter((line) => line.trim().endsWith('<p></p>'))).toHaveLength(1);
    expect(lines[9]).toContain(':sprites[/0/]');
    expect(lines[9].trim().endsWith('<p></p>')).toBe(true);
    COUNTDOWN_PATTERNS.forEach((pattern) => expect(source).not.toMatch(pattern));
    expect(source).toContain('正在读取战役记录。');
    expect(source).toContain('M4A1');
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
