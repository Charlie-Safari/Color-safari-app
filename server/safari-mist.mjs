import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { collections, officialPageSource } from '../app/coloring-pages.js';
import { catalogPrice } from '../app/pricing.js';

// Only registered, small WebP previews are inputs. No fallback to a printable
// original, a user upload or a path supplied by the browser.
export const mistCatalog = new Map();
for (const [bookId, book] of Object.entries(collections)) {
  book.pages.forEach((page, index) => {
    const source = officialPageSource(bookId, index);
    if (!source || catalogPrice(book, index) === 0) return;
    const folder = page.blackLight ? 'black-light' : 'safari-pages';
    const name = page.blackLight ? page.id : page.slug;
    const path = 'assets/' + folder + '/' + name + '.webp';
    if (path !== page.thumbnail || !/^[a-z0-9-]+$/.test(name)) throw new Error('Missing preview for ' + source.key);
    mistCatalog.set(source.key, { path, file: new URL('./' + folder + '/' + name + '.webp', import.meta.url) });
  });
}

async function preview(file) {
  const image = sharp(await readFile(file), { limitInputPixels: 480 * 480 });
  const { width, height, format } = await image.metadata();
  if (format !== 'webp' || Math.max(width, height) > 480) throw new Error('Invalid thumbnail');
  return { image, width, height };
}

// Publish the soft image only. A stylesheet change cannot uncover the lines.
export async function foggedThumbnail(file) {
  const { image, width, height } = await preview(file);
  return image.blur(Math.max(1, Math.min(width, height) / 75)).webp({ quality: 78 }).toBuffer();
}

export async function previewSpot(file, x, y) {
  const { image, width, height } = await preview(file);
  const radius = Math.round(Math.min(width, height) * .18);
  const left = Math.round(x * width) - radius;
  const top = Math.round(y * height) - radius;
  // Pad taps near an edge with transparency instead of shifting the detail.
  const pad = {
    left: Math.max(0, -left), top: Math.max(0, -top),
    right: Math.max(0, left + 2 * radius - width), bottom: Math.max(0, top + 2 * radius - height),
  };
  return image.extract({
    left: Math.max(left, 0), top: Math.max(top, 0),
    width: 2 * radius - pad.left - pad.right, height: 2 * radius - pad.top - pad.bottom,
  }).extend({ ...pad, background: '#00000000' }).webp({ quality: 90 }).toBuffer();
}
