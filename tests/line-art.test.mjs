import test from 'node:test';
import assert from 'node:assert/strict';
import { isColoringLineArt } from '../app/line-art.js';

function page(pixel) {
  const width = 160, height = 120;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const color = pixel(x,y);
      data.set([...(Array.isArray(color) ? color : [color,color,color]),255], 4 * (y * width + x));
    }
  }
  return { data, width, height };
}

test('recognizes sparse outlines on slightly off-white paper', () => {
  assert.equal(isColoringLineArt(page((x,y) => (x===40 && y>=30 && y<90) ? 40 : 250)), true);
});

test('plain, solid, colorful, or continuously shaded pages do not become templates', () => {
  for (const pixel of [() => 255, () => 0, (x) => x < 50 ? [120,150,232] : 255, x => Math.round(x * 255 / 159)]) {
    assert.equal(isColoringLineArt(page(pixel)), false);
  }
});
