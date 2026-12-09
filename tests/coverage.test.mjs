import test from 'node:test';
import assert from 'node:assert/strict';
import { createCoverage } from '../app/coverage.js';
import { materials, materialMask } from '../app/materials.js';

function image(width, ...alphas) {
  const data = new Uint8ClampedArray(alphas.length * 4).fill(255);
  alphas.forEach((value, i) => { data[i * 4 + 3] = value; });
  return { data, width, height: alphas.length / width };
}

test('painted white counts, print and untouched white paper do not', () => {
  const page = createCoverage(3, 2, Int32Array.of(1, -1, 2, 1, -2, 2));
  assert.equal(page.percent, 0);
  page.update('ink', image(1, 255, 255), 1, 0);
  assert.equal(page.started, false);
  page.update('fills', image(1, 1, 255));
  assert.equal(page.percent, 50);
  page.update('ink', image(1, 255, 255), 2, 0);
  assert.equal(page.percent, 100);
  page.clear();
  assert.equal(page.percent, 0);
  assert.equal(createCoverage(1, 1, [-1]).percent, 0);
});

test('ink and fill overlap once, then hard erasing and undo restore exact coverage', () => {
  const page = createCoverage(3, 2);
  page.update('ink', image(2, 255, 30, 255, 255), 1, 0);
  assert.equal(page.percent, 66);
  page.update('fills', image(3, 203, 202, 98, 127, 96, 88));
  page.update('ink', image(1, 0), 1, 1);
  assert.equal(page.percent, 100);
  page.update('fills', image(1, 0), 1, 1);
  assert.equal(page.percent, 83);
  page.update('ink', image(1, 255), 1, 1);
  assert.equal(page.percent, 100);
  page.update('ink', image(1, 255), 1, 1);
  assert.equal(page.percent, 100);
});

test('one untouched pixel prevents 100%, including a tiny region at the very bottom', () => {
  const page = createCoverage(100, 100);
  page.update('fills', image(100, ...Array(10000).fill(255)));
  assert.equal(page.percent, 100);
  page.update('fills', image(1, 0), 99, 99);
  assert.equal(page.percent, 99);
  page.update('fills', image(1, 1), 99, 99);
  assert.equal(page.percent, 100);
});

test('all fill textures deposit measurable pigment even where their grain is faint', () => {
  for (const brush of Object.keys(materials)) {
    const mask = materialMask(brush);
    if (mask) assert.ok(mask.every(value => value > 0), brush);
  }
});
