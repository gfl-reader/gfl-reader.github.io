import { assert, describe, test } from 'vitest';

import {
  isCgArtwork, resolveContainedZoom, resolveCoverGeometry,
} from '../src/story/coverGeometry';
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

function containedRegion(
  geometry: { zoom: number; originX: number; originY: number },
  boxWidth: number,
  boxHeight: number,
  imageWidth: number,
  imageHeight: number,
) {
  const scale = Math.min(boxWidth / imageWidth, boxHeight / imageHeight);
  const drawnWidth = imageWidth * scale;
  const drawnHeight = imageHeight * scale;
  const baseX = (boxWidth - drawnWidth) / 2;
  const baseY = (boxHeight - drawnHeight) / 2;
  const originXPx = (geometry.originX / 100) * boxWidth;
  const originYPx = (geometry.originY / 100) * boxHeight;
  const finalLeft = baseX * geometry.zoom + originXPx * (1 - geometry.zoom);
  const finalTop = baseY * geometry.zoom + originYPx * (1 - geometry.zoom);
  const finalWidth = drawnWidth * geometry.zoom;
  const finalHeight = drawnHeight * geometry.zoom;
  const fx = Math.min(1, boxWidth / finalWidth);
  const fy = Math.min(1, boxHeight / finalHeight);
  const left = finalWidth > boxWidth ? -finalLeft / finalWidth : (1 - fx) / 2;
  const top = finalHeight > boxHeight ? -finalTop / finalHeight : (1 - fy) / 2;
  return {
    left, top, right: left + fx, bottom: top + fy, fx, fy,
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

  test('story backgrounds zoom from as-is contain just enough to hide baked bars', () => {
    const url = 'https://gfstory-o3o.pages.dev/images/background/bg-monument.png';
    const safe = backgroundBounds['bg-monument.png'];
    assert.ok(safe);
    const geometries = [[1400, 900], [390, 844], [1920, 1080], [1024, 768]]
      .map(([width, height]) => {
        const geometry = resolveContainedZoom({
          url,
          boxWidth: width,
          boxHeight: height,
          imageWidth: 1024,
          imageHeight: 1024,
        });
        const region = containedRegion(geometry, width, height, 1024, 1024);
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
    assert.ok(laptop.geometry.zoom > 1.7, 'taller viewport zooms the contained square to hide bars');
    assert.ok(phone.geometry.zoom > 3.5, 'portrait viewport zooms further from the small contain fit');
    assert.ok(widescreen.geometry.zoom > 1.7, '16:9 scales from contain to fill the width too');
  });

  test('CG zoom is continuously clamped to keep the requested share visible', () => {
    assert.equal(isCgArtwork('/covers/storycg5-fixed.png'), true);
    assert.equal(isCgArtwork('/images/background/cg8-3.1.png'), true);
    assert.equal(isCgArtwork('/images/background/bg-monument.png'), false);
    // Restored CG5 is a 3:1 panorama: covering a 2560x1600 viewport from the
    // contained fit would need 1.875x, cropping 46.7% of its width.
    const cg5 = {
      url: '/covers/storycg5-fixed.png',
      boxWidth: 2560,
      boxHeight: 1600,
      imageWidth: 2048,
      imageHeight: 683,
    };
    const zooms: number[] = [];
    [100, 90, 80, 70, 60, 50].forEach((visiblePercent) => {
      const geometry = resolveContainedZoom({
        ...cg5,
        maxZoom: 100 / visiblePercent,
      });
      const region = containedRegion(geometry, 2560, 1600, 2048, 683);
      assert.ok(
        region.fx * 100 >= visiblePercent - 1e-4,
        `${visiblePercent}% clamp keeps at least that share visible`,
      );
      assert.ok(geometry.zoom <= 100 / visiblePercent + 1e-6);
      zooms.push(geometry.zoom);
    });
    // Every 10% step changes the actual scale: no flat ranges.
    for (let index = 1; index < zooms.length; index += 1) {
      assert.ok(zooms[index] > zooms[index - 1], 'lower minimum visible share allows more zoom');
    }
    assert.equal(zooms[0], 1, '100% means as-is contain');
    assert.equal(zooms[2], 1.25, 'default 80% stops at 1.25x');
    assert.ok(zooms[5] < 1.875, '50% still does not exceed what filling the viewport needs');
    // A square padded CG is also clamped continuously rather than falling back.
    const padded = resolveContainedZoom({
      url: '/images/background/cg8-3.1.png',
      boxWidth: 1400,
      boxHeight: 900,
      imageWidth: 1024,
      imageHeight: 1024,
      maxZoom: 100 / 80,
    });
    assert.equal(padded.zoom, 1.25);
    // Scenery has no clamp: it always reaches the artwork bounds.
    const monument = resolveContainedZoom({
      url: '/images/background/bg-monument.png',
      boxWidth: 1400,
      boxHeight: 900,
      imageWidth: 1024,
      imageHeight: 1024,
    });
    assert.ok(monument.zoom > 1.7);
  });
});
