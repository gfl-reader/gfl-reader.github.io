import { assert, describe, test } from 'vitest';

import {
  isCgArtwork, resolveCoverGeometry, safeBoundsForUrl,
} from '../src/story/coverGeometry';
import safeBoundsData from '../src/data/cover-safe-bounds.json';
import backgroundBoundsData from '../src/data/background-safe-bounds.json';
import savedCoverCrops from '../src/data/cover-crops.json';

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

  test('Dual Randomness defaults to x=0 zoom=1.10 and stays inside its artwork band', () => {
    const url = '/covers/ep-13-25-dual-randomness.png';
    const crop = savedCoverCrops['EP. 13.25 Dual Randomness'];
    assert.deepEqual(crop, { x: 0, y: 25, zoom: 1.1 });
    const safe = bounds[url];
    assert.ok(safe, 'Dual Randomness has measured artwork bounds');
    const desktop = resolveCoverGeometry({
      url, crop, boxWidth: 1047, boxHeight: 168, imageWidth: 1400, imageHeight: 788,
    });
    assert.deepEqual(desktop, crop, 'desktop keeps the requested left-anchored zoom');
    [[1047, 168], [1400, 148], [1920, 260], [319, 101], [279, 92], [500, 500], [200, 400]]
      .forEach(([width, height]) => {
        const geometry = resolveCoverGeometry({
          url, crop, boxWidth: width, boxHeight: height, imageWidth: 1400, imageHeight: 788,
        });
        const region = visibleRegion(geometry, width, height, 1400, 788);
        assert.equal(geometry.x, 0, `left anchor retained at ${width}x${height}`);
        assert.ok(geometry.zoom >= 1.1);
        assert.ok(region.left >= safe.left - 1e-6, `no left border at ${width}x${height}`);
        assert.ok(region.top >= safe.top - 1e-6, `no top border at ${width}x${height}`);
        assert.ok(region.right <= safe.right + 1e-6, `no right border at ${width}x${height}`);
        assert.ok(region.bottom <= safe.bottom + 1e-6, `no lower border at ${width}x${height}`);
      });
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

  test('story and cover bounds agree for shared background artwork', () => {
    const sewer = '/images/background/bg-sewer.png';
    const safe = backgroundBounds['bg-sewer.png'];
    assert.ok(safe, 'bg-sewer has measured bounds');
    assert.deepEqual(bounds[sewer], safe);
    const geometry = resolveCoverGeometry({
      url: sewer,
      crop: { x: 50, y: 50, zoom: 1 },
      boxWidth: 2000,
      boxHeight: 1120,
      imageWidth: 1024,
      imageHeight: 1024,
    });
    const region = visibleRegion(geometry, 2000, 1120, 1024, 1024);
    assert.ok(region.top >= safe.top - 1e-6, 'tunnel top border stays hidden');
    assert.ok(region.bottom <= safe.bottom + 1e-6, 'tunnel bottom border stays hidden');
  });

  test('CG zoom is continuously clamped relative to the cover-fill baseline', () => {
    assert.equal(isCgArtwork('/covers/storycg5-fixed.png'), true);
    assert.equal(isCgArtwork('/images/background/cg8-3.1.png'), true);
    assert.equal(isCgArtwork('/images/background/bg-monument.png'), false);
    // A square padded CG needs >2x extra zoom to remove all baked bars.
    const cg = {
      url: '/images/background/202406_lunasia_2.png',
      crop: { x: 50, y: 50, zoom: 1 },
      boxWidth: 1400,
      boxHeight: 900,
      imageWidth: 1024,
      imageHeight: 1024,
    };
    const zooms: number[] = [];
    [100, 90, 80, 70, 60, 50].forEach((visiblePercent) => {
      const geometry = resolveCoverGeometry({
        ...cg,
        maxAutoZoom: 100 / visiblePercent,
      });
      assert.ok(geometry.zoom <= 100 / visiblePercent + 1e-6);
      zooms.push(geometry.zoom);
    });
    // Every 10% step changes the actual scale: no flat ranges.
    for (let index = 1; index < zooms.length; index += 1) {
      assert.ok(zooms[index] > zooms[index - 1], 'lower minimum visible share allows more zoom');
    }
    assert.deepEqual(zooms, [1, 1.111111, 1.25, 1.428571, 1.666667, 2]);
    // 100% adds no zoom beyond cover-fill; the image still fills the viewport.
    assert.equal(zooms[0], 1);
    // The actual CG from EP 1-6 is smaller than the screen at contain; its
    // cover-fill baseline fills width, and default 80% allows removing its
    // baked bars completely.
    const paddedCg = {
      url: '/images/background/cg.1-6 无人.png',
      crop: { x: 50, y: 50, zoom: 1 },
      boxWidth: 2560,
      boxHeight: 1600,
      imageWidth: 1024,
      imageHeight: 1024,
    };
    const noExtra = resolveCoverGeometry({ ...paddedCg, maxAutoZoom: 1 });
    assert.equal(noExtra.zoom, 1, '100% stays at cover fill');
    assert.equal(noExtra.x, 50);
    assert.ok(Math.abs(noExtra.y - 50) < 1, 'centred within measured artwork bounds');
    const defaultCg = resolveCoverGeometry({ ...paddedCg, maxAutoZoom: 1.25 });
    assert.ok(defaultCg.zoom > 1.1);
    const safeCg = safeBoundsForUrl(paddedCg.url);
    if (!safeCg) throw new Error('missing CG bounds');
    const cgRegion = visibleRegion(defaultCg, 2560, 1600, 1024, 1024);
    assert.ok(cgRegion.top >= safeCg.top - 1e-6);
    assert.ok(cgRegion.bottom <= safeCg.bottom + 1e-6);
    // Restored CG5 already fills from cover; auto-zoom asks for no extra crop.
    const cg5 = resolveCoverGeometry({
      url: '/covers/storycg5-fixed.png',
      crop: { x: 50, y: 50, zoom: 1 },
      boxWidth: 2560,
      boxHeight: 1600,
      imageWidth: 2048,
      imageHeight: 683,
      maxAutoZoom: 1.25,
    });
    assert.equal(cg5.zoom, 1);
    // Scenery has no clamp and always reaches the artwork bounds.
    const monument = resolveCoverGeometry({
      url: '/images/background/bg-monument.png',
      crop: { x: 50, y: 50, zoom: 1 },
      boxWidth: 1400,
      boxHeight: 900,
      imageWidth: 1024,
      imageHeight: 1024,
    });
    assert.ok(monument.zoom > 1.1 && monument.zoom < 1.25);
  });
});
