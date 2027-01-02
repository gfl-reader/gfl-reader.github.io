import { describe, expect, it } from 'vitest';
import { parseReaderRoute, storyHash } from '../src/story/links';

describe('storyHash', () => {
  it('encodes the story key and omits invalid line options', () => {
    expect(storyHash('event/story key')).toBe('#/story/event%2Fstory%20key');
    expect(storyHash('key', { line: 12 })).toBe('#/story/key?line=12');
    expect(storyHash('key', { line: 0 })).toBe('#/story/key');
    expect(storyHash('key', { line: 1.5 })).toBe('#/story/key');
  });
});

describe('parseReaderRoute', () => {
  it('parses hash story routes, line numbers and debug flags', () => {
    expect(parseReaderRoute('', '#/story/a%2Fb?line=12')).toEqual({
      name: 'story',
      key: 'a/b',
      line: 12,
      debug: false,
    });
    expect(parseReaderRoute('?debug', '#/story/key?line=3')).toEqual({
      name: 'story',
      key: 'key',
      line: 3,
      debug: true,
    });
    expect(parseReaderRoute('', '#/story/key?debug')).toEqual({
      name: 'story',
      key: 'key',
      debug: true,
    });
    expect(parseReaderRoute('', '#/story/key?line=0')).toEqual({
      name: 'story',
      key: 'key',
      debug: false,
    });
  });

  it('accepts legacy query links and reports the home route with debug', () => {
    expect(parseReaderRoute('?story=legacy&line=7', '')).toEqual({
      name: 'story',
      key: 'legacy',
      line: 7,
      debug: false,
    });
    expect(parseReaderRoute('?story=legacy&line=bad', '')).toEqual({
      name: 'story',
      key: 'legacy',
      debug: false,
    });
    expect(parseReaderRoute('?debug', '')).toEqual({ name: 'home', debug: true });
    expect(parseReaderRoute('', '#/')).toEqual({ name: 'home', debug: false });
  });

  it('falls back to home when the hash key encoding is malformed', () => {
    expect(parseReaderRoute('?debug', '#/story/%E0%A4%A')).toEqual({
      name: 'home',
      debug: true,
    });
  });
});
