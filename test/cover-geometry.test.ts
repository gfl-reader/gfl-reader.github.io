import { assert, describe, test } from 'vitest';

import { isCgArtwork, resolveCoverGeometry } from '../src/story/coverGeometry';
import safeBoundsData from '../src/data/cover-safe-bounds.json';
import backgroundBoundsData from '../src/data/background-safe-bounds.json';

const bounds = safeBoundsData as Record<string, {
  left: number; top: number; right: number; bottom: number;
}>;
const backgroundBounds = backgroundBoundsData as Record<string, {
  left: number; top: number; right: number; bottom: number;
}>;

function visibleRegion(
  geometry: { x: number; y: number; zoom: number },
  boxWidth: number,
  boxHeight: number,
  imageWidth: number,
  imageHeight: number,
) {
  const scale = Math.max(boxWidth / imageWidth, boxHeight / imageHeight);
  const drawnWidth = imageWidth * scale;
  const drawnHeight = imageHeight * scale;
  const fx = boxWidth / (geometry.zoom * drawnWidth);
  const fy = boxHeight / (geometry.zoom * drawnHeight);
  const left = (geometry.x / 100) * (1 - fx);
  const top = (geometry.y / 100) * (1 - fy);
  return {
    left, top, right: left + fx, bottom: top + fy,
  };
}

describe('responsive cover geometry', () => {
  test('The Hunt keeps its stored desktop y but avoids letterbox bars on phones', () => {
    const hunt = '/images/background/2018summercg1-1.png';
    const crop = { x: 50, y: 27, zoom: 1 };
    const desktop = resolveCoverGeometry({
      url: hunt, crop, boxWidth: 1047, boxHeight: 170, imageWidth: 1024, imageHeight: 1024,
    });
    assert.equal(desktop.y, 27);
    const mobile = resolveCoverGeometry({
      url: hunt, crop, boxWidth: 319, boxHeight: 92, imageWidth: 1024, imageHeight: 1024,
    });
    assert.ok(mobile.y > 27, 'phone crop should shift down just enough to hide the top bar');
    ([[desktop, 1047, 170], [mobile, 319, 92]] as const).forEach(([geometry, width, height]) => {
      const region = visibleRegion(geometry, width, height, 1024, 1024);
      assert.ok(region.top >= bounds[hunt].top - 1e-6, 'no top letterbox bar');
      assert.ok(region.bottom <= bounds[hunt].bottom + 1e-6, 'no bottom letterbox bar');
    });
    // The saved crop stays untouched; only the rendered geometry is adjusted.
    assert.deepEqual(crop, { x: 50, y: 27, zoom: 1 });
  });

  test('Singularity zoom crops its bright side frames across wide and narrow cards', () => {
    const singularity = '/covers/ep-10-5-singularity.png';
    const crop = { x: 50, y: 17, zoom: 1.05 };
    const safe = bounds[singularity];
    [[1047, 170], [319, 92], [279, 92], [1920, 260]]
      .forEach(([width, height]) => {
        const geometry = resolveCoverGeometry({
          url: singularity,
          crop,
          boxWidth: width,
          boxHeight: height,
          imageWidth: 888,
          imageHeight: 512,
        });
        assert.ok(geometry.zoom >= 1.05);
        assert.equal(geometry.x, 50);
        const region = visibleRegion(geometry, width, height, 888, 512);
        assert.ok(region.left >= safe.left - 1e-6, `left frame hidden at ${width}x${height}`);
        assert.ok(region.right <= safe.right + 1e-6, `right frame hidden at ${width}x${height}`);
        assert.ok(region.top >= safe.top - 1e-6, `top frame hidden at ${width}x${height}`);
        assert.ok(region.bottom <= safe.bottom + 1e-6, `bottom frame hidden at ${width}x${height}`);
      });
  });

  test('height-limited cards automatically zoom and pan inside framed art', () => {
    const singularity = '/covers/ep-10-5-singularity.png';
    const safe = bounds[singularity];
    const geometry = resolveCoverGeometry({
      url: singularity,
      crop: { x: 50, y: 17, zoom: 1.05 },
      boxWidth: 200,
      boxHeight: 120,
      imageWidth: 888,
      imageHeight: 512,
    });
    assert.ok(geometry.zoom > 1.05, 'zoom rises only when the baseline crop cannot cover the frame');
    assert.ok(geometry.y > 17, 'vertical crop clamps inward when the card is tall');
    const region = visibleRegion(geometry, 200, 120, 888, 512);
    assert.ok(region.left >= safe.left - 1e-6);
    assert.ok(region.right <= safe.right + 1e-6);
    assert.ok(region.top >= safe.top - 1e-6);
    assert.ok(region.bottom <= safe.bottom + 1e-6);
  });

  test('ordinary artwork keeps its configured crop at any size', () => {
    const crop = { x: 50, y: 32, zoom: 1 };
    [[1047, 170], [319, 92], [1920, 260]].forEach(([width, height]) => {
      const geometry = resolveCoverGeometry({
        url: '/images/background/unframed-art.png',
        crop,
        boxWidth: width,
        boxHeight: height,
        imageWidth: 1600,
        imageHeight: 900,
      });
      assert.deepEqual(geometry, crop);
    });
  });

  test('story backgrounds zoom just enough to hide baked letterbox bars at any viewport aspect', () => {
    const url = 'https://gfstory-o3o.pages.dev/images/background/bg-monument.png';
    const safe = backgroundBounds['bg-monument.png'];
    assert.ok(safe);
    const geometries = [[1400, 900], [390, 844], [1920, 1080], [1024, 768]]
      .map(([width, height]) => {
        const geometry = resolveCoverGeometry({
          url,
          crop: { x: 50, y: 50, zoom: 1 },
          boxWidth: width,
          boxHeight: height,
          imageWidth: 1024,
          imageHeight: 1024,
        });
        const region = visibleRegion(geometry, width, height, 1024, 1024);
        assert.ok(region.top >= safe.top - 1e-6, `no top bars at ${width}x${height}`);
        assert.ok(region.bottom <= safe.bottom + 1e-6, `no bottom bars at ${width}x${height}`);
        assert.ok(region.left >= safe.left - 1e-6);
        assert.ok(region.right <= safe.right + 1e-6);
        return { width, geometry };
      });
    const laptop = geometries.find((entry) => entry.width === 1400);
    const phone = geometries.find((entry) => entry.width === 390);
    const widescreen = geometries.find((entry) => entry.width === 1920);
    if (!laptop || !phone || !widescreen) {
      throw new Error('missing geometry result');
    }
    assert.ok(laptop.geometry.zoom > 1.1, 'taller-than-art viewport zooms in to fill height');
    assert.ok(phone.geometry.zoom > 1.7, 'portrait viewport zooms the artwork to fill height');
    assert.equal(widescreen.geometry.zoom, 1, '16:9 already hides the padding without extra zoom');
  });

  test('CG clamp keeps at least 80% of the base view or falls back to no zoom', () => {
    assert.equal(isCgArtwork('/covers/storycg5-fixed.png'), true);
    assert.equal(isCgArtwork('/images/background/cg8-3.1.png'), true);
    assert.equal(isCgArtwork('/images/background/bg-monument.png'), false);
    // The squashed panoramic CG would need >2x zoom to remove its padding.
    const squashed = resolveCoverGeometry({
      url: '/images/background/storycg5.png',
      crop: { x: 50, y: 50, zoom: 1 },
      boxWidth: 2560,
      boxHeight: 1600,
      imageWidth: 2048,
      imageHeight: 1024,
      maxAutoZoom: 100 / 80,
    });
    assert.deepEqual(squashed, { x: 50, y: 50, zoom: 1 });
    // A normal padded background only needs a small fill adjustment and is allowed.
    const monument = resolveCoverGeometry({
      url: '/images/background/bg-monument.png',
      crop: { x: 50, y: 50, zoom: 1 },
      boxWidth: 1400,
      boxHeight: 900,
      imageWidth: 1024,
      imageHeight: 1024,
      maxAutoZoom: 100 / 80,
    });
    assert.ok(monument.zoom > 1.1 && monument.zoom < 1.25);
  });
});
