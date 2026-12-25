import fs from 'node:fs';
import { assert, describe, test } from 'vitest';

import { chapters } from '../src/story/chapterData';
import {
  FINALE_CHAPTER,
  allEventMediaForChapter,
  buildEventMediaLinks,
  eventEndLinks,
  eventMediaByKey,
  eventMediaForChapter,
  eventStartLinks,
  finaleMediaLinks,
  hasEventMedia,
  normalizeEventMediaUrl,
  youtubeEmbedUrl,
  youtubeVideoId,
} from '../src/story/eventMedia';

describe('event media links', () => {
  test('Shattered Connexion has PV at the start and event ED at the end', () => {
    const chapterName = 'EP. 11.75 Shattered Connexion';
    const chapter = chapters.main.find((item) => item.name === chapterName);
    assert.ok(chapter, 'Shattered Connexion chapter exists in the catalog');
    const media = eventMediaForChapter(chapterName);
    assert.deepEqual(media.start.map((link) => [link.kind, link.url]), [[
      'pv', 'https://www.youtube.com/watch?v=QFpj6GdAIAc',
    ]]);
    assert.deepEqual(media.end.map((link) => [link.kind, link.url]), [[
      'song', 'https://www.youtube.com/watch?v=uWABHIwl4Gk',
    ]]);
    assert.equal(media.start[0]?.title, 'Shattered Connexion PV');
    assert.equal(media.start[0]?.label, 'PV');
    assert.equal(media.end[0]?.title, 'Shattered Connexion Event ED');
    assert.equal(media.end[0]?.label, 'Event ED');
    assert.equal(hasEventMedia(chapterName), true);
  });

  test('other configured events place PV at the start and song at the end', () => {
    assert.deepEqual(
      eventStartLinks('EP. 7.5 Arctic Warfare').map((link) => link.url),
      ['https://www.youtube.com/watch?v=49-3dktye7I'],
    );
    assert.deepEqual(eventEndLinks('EP. 7.5 Arctic Warfare'), []);
    assert.deepEqual(
      eventStartLinks('EP. 11.5 Isomer').map((link) => link.url),
      ['https://www.youtube.com/watch?v=v51zx4sney0'],
    );
    assert.deepEqual(eventEndLinks('EP. 11.5 Isomer'), []);
    const polarized = eventMediaForChapter('EP. 12.5 Polarized Light');
    assert.deepEqual(polarized.start.map((link) => link.url), [
      'https://www.youtube.com/watch?v=zMnZGsNTnNE',
    ]);
    assert.deepEqual(polarized.end.map((link) => link.url), [
      'https://www.youtube.com/watch?v=ftJe8SROb-4',
    ]);
    const dual = eventMediaForChapter('EP. 13.25 Dual Randomness');
    assert.deepEqual(dual.start.map((link) => link.url), [
      'https://www.youtube.com/watch?v=aEdm8y2xdhY',
    ]);
    assert.deepEqual(dual.end.map((link) => link.url), [
      'https://www.youtube.com/watch?v=iDux1AOigP0',
    ]);
    const mirror = eventMediaForChapter('EP. 13.5 Mirror Stage');
    assert.deepEqual(mirror.start.map((link) => [link.label, link.url]), [
      ['PV1', 'https://www.youtube.com/watch?v=8Dl6Iumyv8E'],
      ['PV2', 'https://www.youtube.com/watch?v=GF907JimBeg'],
    ]);
    assert.deepEqual(mirror.end.map((link) => link.url), [
      'https://www.youtube.com/watch?v=43HaXZG1JKU',
    ]);
    assert.deepEqual(eventStartLinks('EP. 13.75 Poincaré Recurrence').map((link) => link.url), [
      'https://www.youtube.com/watch?v=rCo4pmaN5B8',
    ]);
    assert.deepEqual(eventEndLinks('EP. 13.75 Poincaré Recurrence').map((link) => link.url), [
      'https://www.youtube.com/watch?v=qRpIoanxNp0',
    ]);
    assert.deepEqual(eventStartLinks('EP. 13.8 Fixed Point').map((link) => link.url), [
      'https://www.youtube.com/watch?v=TyDwQU4bijU',
    ]);
    assert.deepEqual(eventEndLinks('EP. 13.8 Fixed Point').map((link) => link.url), [
      'https://www.youtube.com/watch?v=-B1QmRolqc0',
    ]);
    assert.deepEqual(eventStartLinks('EP. 13.9 Longitudinal Strain').map((link) => link.url), [
      'https://www.youtube.com/watch?v=YIBIFEIvoe0',
    ]);
    assert.deepEqual(eventEndLinks('EP. 13.9 Longitudinal Strain').map((link) => link.url), [
      'https://www.youtube.com/watch?v=VoWvzCecyWg',
    ]);
    assert.deepEqual(eventStartLinks('EP. 14 Slow Shock').map((link) => link.url), [
      'https://www.youtube.com/watch?v=-mOJvCcv9z0',
    ]);
    assert.deepEqual(eventEndLinks('EP. 14 Slow Shock').map((link) => link.url), [
      'https://www.youtube.com/watch?v=w6nmtr-bgAY',
    ]);
  });

  test('media links have stable lookup keys and ordered indexes', () => {
    const mirror = allEventMediaForChapter('EP. 13.5 Mirror Stage');
    assert.deepEqual(mirror.map((link) => [link.kind, link.kindIndex, link.key]), [
      ['pv', 0, 'event-media:EP. 13.5 Mirror Stage:pv:0'],
      ['pv', 1, 'event-media:EP. 13.5 Mirror Stage:pv:1'],
      ['song', 0, 'event-media:EP. 13.5 Mirror Stage:song:0'],
    ]);
    mirror.forEach((link) => {
      assert.equal(eventMediaByKey(link.key)?.url, link.url);
    });
    assert.equal(eventMediaByKey('event-media:missing'), undefined);
  });

  test('later events and the finale are configured', () => {
    const zero = eventMediaForChapter('EP. 15.3 Zero Charge');
    assert.deepEqual(zero.start.map((link) => link.url), [
      'https://www.youtube.com/watch?v=XUay4S16ugo',
    ]);
    assert.deepEqual(zero.end.map((link) => link.url), [
      'https://www.youtube.com/watch?v=OIp7ivwFUjU',
    ]);
    const quantum = eventMediaForChapter('EP. 15.9 Quantum Fluctuation');
    assert.deepEqual(quantum.start.map((link) => link.url), [
      'https://www.youtube.com/watch?v=CwY2y1XnzQE',
    ]);
    assert.deepEqual(quantum.end.map((link) => link.url), [
      'https://www.youtube.com/watch?v=zZMSoo7M9cg',
    ]);
    const finale = finaleMediaLinks();
    assert.equal(finale.length, 1);
    assert.equal(finale[0]?.title, 'Finale PV');
    assert.equal(finale[0]?.url, 'https://www.youtube.com/watch?v=_b8OHDCBV78');
    assert.equal(eventMediaByKey(finale[0]!.key)?.url, finale[0]?.url);
  });

  test('YouTube URLs produce privacy-friendly embed links', () => {
    assert.equal(youtubeVideoId('https://www.youtube.com/watch?v=QFpj6GdAIAc'), 'QFpj6GdAIAc');
    assert.equal(youtubeVideoId('https://youtu.be/49-3dktye7I?si=abc'), '49-3dktye7I');
    assert.equal(youtubeVideoId('https://youtube.com/shorts/abcdefghijk'), 'abcdefghijk');
    assert.equal(youtubeVideoId('https://example.com/watch?v=abc'), undefined);
    assert.equal(
      youtubeEmbedUrl('https://www.youtube.com/watch?v=QFpj6GdAIAc'),
      'https://www.youtube-nocookie.com/embed/QFpj6GdAIAc?autoplay=1&playsinline=1&cc_load_policy=0&enablejsapi=1&controls=0&disablekb=1&fs=0&iv_load_policy=3&modestbranding=1&rel=0',
    );
    assert.equal(youtubeEmbedUrl(`java${'script'}:alert(1)`), undefined);
  });

  test('all media keeps the start-before-end order', () => {
    const links = allEventMediaForChapter('EP. 11.75 Shattered Connexion');
    assert.deepEqual(links.map((link) => link.kind), ['pv', 'song']);
    assert.deepEqual(links.map((link) => link.start), [true, false]);
  });

  test('chapters without media return empty link lists', () => {
    assert.deepEqual(eventStartLinks('EP. 1 Awakening'), []);
    assert.deepEqual(eventEndLinks('EP. 1 Awakening'), []);
    assert.equal(hasEventMedia('EP. 1 Awakening'), false);
  });

  test('every configured chapter name matches a real catalog chapter', () => {
    const names = new Set(
      Object.values(chapters).flatMap((list) => list.map((chapter) => chapter.name)),
    );
    const configured = JSON.parse(
      fs.readFileSync('src/data/event-media.json', 'utf8'),
    ) as Record<string, unknown>;
    Object.keys(configured).forEach((name) => {
      if (name === FINALE_CHAPTER) {
        return;
      }
      assert.ok(names.has(name), `${name} should match a catalog chapter`);
    });
  });

  test('only http(s) links are accepted and labels fall back/trim cleanly', () => {
    const scriptUrl = `java${'script'}:alert(1)`;
    assert.equal(normalizeEventMediaUrl('  https://youtu.be/abc  '), 'https://youtu.be/abc');
    assert.equal(normalizeEventMediaUrl(scriptUrl), undefined);
    assert.equal(normalizeEventMediaUrl(''), undefined);

    const built = buildEventMediaLinks('EP. 11.75 Shattered Connexion', {
      pv: { label: '   ', url: 'https://example.com/pv' },
      song: { label: '  Ending  ', url: 'https://example.com/song' },
    });
    assert.deepEqual(built.start.map((link) => [link.label, link.title]), [
      ['PV', 'Shattered Connexion PV'],
    ]);
    assert.deepEqual(built.end.map((link) => [link.label, link.title]), [
      ['Ending', 'Shattered Connexion Ending'],
    ]);

    const rejected = buildEventMediaLinks('EP. 11.75 Shattered Connexion', {
      pv: { label: 'PV', url: scriptUrl },
    });
    assert.deepEqual(rejected, { start: [], end: [] });
  });
});
