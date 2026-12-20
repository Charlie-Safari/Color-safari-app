import { createCoverage } from './coverage.js';
import { materials, materialMask, markNib, tileSize } from './materials.js';
import { foilTint, isFoil } from './foil.js';
import { createRainbowStroke, markRainbowNib } from './rainbow-stroke.js';

export const canvasMedia = {
  original: { name: 'Original Paper', color: '#fff' },
  cream: { name: 'Cream', color: '#fff4df' },
  'jet-black': { name: 'Jet Black', color: '#080808' },
  'cotton-canvas': { name: 'Cotton Canvas', color: '#e9dfce' },
};

const eraser = { width: 36, opacity: 1, erase: true };
const softEraser = { ...eraser, opacity: .45 };
const neon = { width: 15, opacity: 1 };
// Keep the diffuse edge inside both the saved ink and the undo rectangle.
const glowMargin = 32;
const undoByteLimit = 16 * 1024 * 1024;
const inkThreshold = 160;
function createLayer(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return { canvas, context: canvas.getContext('2d') };
}

function defaultMedium(target) {
  return target?.freehand ? 'cream' : 'original';
}

function lightLineArt(target) {
  const { canvas, context } = createLayer(target.width, target.height);
  context.fillStyle = '#fff';
  context.fillRect(0, 0, target.width, target.height);
  context.drawImage(target.image, 0, 0);
  context.globalCompositeOperation = 'difference';
  context.fillRect(0, 0, target.width, target.height);
  return canvas;
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Coloring page could not load.'));
    image.src = url;
  });
}

// A mask cuts connected regions during indexing. Give the cut pixels back to
// the nearest region afterwards so adjoining colors meet without a white seam.
function coverBoundaryPixels(labels, regions, width, queue) {
  const seam = -2;
  let tail = 0;
  for (let i = 0; i < labels.length; i++) {
    if (labels[i] <= 0) continue;
    const x = i % width;
    if ((x > 0 && labels[i - 1] === seam) || (x + 1 < width && labels[i + 1] === seam) ||
        labels[i - width] === seam || labels[i + width] === seam) queue[tail++] = i;
  }

  function extend(to, label) {
    if (labels[to] !== seam) return;
    labels[to] = label;
    queue[tail++] = to;
    const x = to % width;
    const y = Math.floor(to / width);
    const box = regions[label];
    box.left = Math.min(box.left, x);
    box.right = Math.max(box.right, x);
    box.top = Math.min(box.top, y);
    box.bottom = Math.max(box.bottom, y);
  }

  for (let head = 0; head < tail; head++) {
    const i = queue[head];
    const x = i % width;
    const label = labels[i];
    if (x > 0) extend(i - 1, label);
    if (x + 1 < width) extend(i + 1, label);
    extend(i - width, label);
    extend(i + width, label);
  }
}

// Grow a temporary guard band around white strokes to close small breaks.
// After indexing, return these pixels to the closest fill so the original
// line work (including fine tapers) is untouched on screen and in print.
function guardWhiteLines(barrier, width, radius, queue) {
  let head = 0, tail = 0;
  for (let i = 0; i < barrier.length; i++) if (barrier[i] === 2) queue[tail++] = i;
  function guard(i) {
    if (barrier[i] !== 0) return;
    barrier[i] = 1;
    queue[tail++] = i;
  }
  for (let step = 0; step < radius; step++) {
    const end = tail;
    while (head < end) {
      const i = queue[head++];
      const x = i % width;
      if (x) guard(i - 1);
      if (x + 1 < width) guard(i + 1);
      guard(i - width);
      guard(i + width);
    }
  }
}

function indexRegions({ data, width, height }, boundary, useInkAlpha = false, blackLight = false, colorLines = false) {
  const count = width * height;
  const labels = new Int32Array(count);
  // Higher priority keeps original ink protected where an authored cut overlaps it.
  const ink = 2;
  const cut = 1;
  const barrier = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const pixel = i * 4;
    if (useInkAlpha) {
      // Strokes of any hue, even pale pencil, enclose shapes on a blank canvas.
      if (data[pixel + 3] >= 8) barrier[i] = ink;
      continue;
    }
    const luma = data[pixel] * .21 + data[pixel + 1] * .72 + data[pixel + 2] * .07;
    // Use the original linework, never the artist's previous colors. Thinning
    // or bridging it here would break thin strokes or join separate outlines.
    if (colorLines) {
      if (255 - luma >= inkThreshold) labels[i] = -1;
      continue;
    }
    if ((blackLight ? 255 - luma : luma) < inkThreshold) barrier[i] = ink;
    else if (boundary && boundary.data[pixel] < 128) barrier[i] = cut;
  }
  const queue = new Int32Array(count);
  const guardLines = blackLight && !colorLines;
  if (guardLines) guardWhiteLines(barrier, width, 4, queue);
  for (let i = 0; !colorLines && i < count; i++) {
    const x = i % width;
    // A one-pixel break between two ink pixels still belongs to the outline.
    const across = x > 0 && x < width - 1 ? Math.min(barrier[i - 1], barrier[i + 1]) : 0;
    const down = i >= width && i < count - width ? Math.min(barrier[i - width], barrier[i + width]) : 0;
    const wall = Math.max(barrier[i], across, down);
    if (wall === ink) labels[i] = -1;
    else if (wall === cut) labels[i] = -2;
  }

  const regions = [null];
  function labelRegion(start, empty) {
    const label = regions.length;
    let tail = 1;
    labels[start] = label;
    queue[0] = start;
    let left = width;
    let top = height;
    let right = 0;
    let bottom = 0;

    function enqueue(index) {
      if (labels[index] !== empty) return;
      labels[index] = label;
      queue[tail++] = index;
    }

    for (let head = 0; head < tail; head++) {
      const index = queue[head];
      const x = index % width;
      const y = Math.floor(index / width);
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
      if (x > 0) enqueue(index - 1);
      if (x < width - 1) enqueue(index + 1);
      if (y > 0) enqueue(index - width);
      if (y < height - 1) enqueue(index + width);
    }
    regions.push({ left, top, right, bottom });
  }
  for (let i = 0; i < count; i++) if (labels[i] === 0) labelRegion(i, 0);
  if (boundary || guardLines) coverBoundaryPixels(labels, regions, width, queue);
  // A tiny closed star or leaf can lie entirely inside the guard band.
  // Keep those isolated shapes colorable and include them in coverage.
  if (guardLines) {
    for (let i = 0; i < count; i++) if (labels[i] === -2) labelRegion(i, -2);
  }
  return { labels, regions };
}

function createPage(image, boundaryImage, freehand, trackCoverage, blackLight, colorLines = blackLight) {
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  const fills = createLayer(width, height);
  let boundary;
  if (boundaryImage) {
    if (boundaryImage.naturalWidth !== width || boundaryImage.naturalHeight !== height) {
      throw new Error('The fill boundary dimensions do not match this page.');
    }
    fills.context.drawImage(boundaryImage, 0, 0);
    boundary = fills.context.getImageData(0, 0, width, height);
    fills.context.clearRect(0, 0, width, height);
  }
  const page = {
    image, width, height, fills, freehand, blackLight, colorLines, hasBoundary: Boolean(boundaryImage),
    fillStyles: new Map(),
    ink: createLayer(width, height),
    undo: null,
  };
  if (!freehand) {
    fills.context.drawImage(image, 0, 0);
    const original = fills.context.getImageData(0, 0, width, height);
    Object.assign(page, indexRegions(original, boundary, false, blackLight, colorLines));
    if (colorLines) {
      page.lineMask = createLayer(width, height);
      for (let i = 0; i < page.labels.length; i++) {
        // Keep soft antialiased edges but discard near-black scan noise.
        const p = i * 4;
        const light = (original.data[p] + 2 * original.data[p + 1] + original.data[p + 2]) / 4;
        original.data[p + 3] = light < 8 ? 0 : light > 247 ? 255 : light;
      }
      page.lineMask.context.putImageData(original, 0, 0);
    }
    fills.context.clearRect(0, 0, width, height);
  }
  if (trackCoverage) page.coverage = createCoverage(width, height, page.labels);
  return page;
}

// Printed boundaries never move. For originals, rebuild the region map only
// on the first fill after the artist has changed the ink layer.
function invalidateInkRegions(page) {
  if (!page.freehand) return;
  page.labels = page.regions = null;
  page.fillStyles.clear();
}

function regionAtTap(page, point, radius) {
  const x = Math.floor(point.x);
  const y = Math.floor(point.y);
  if (x < 0 || x >= page.width || y < 0 || y >= page.height) return 0;
  const exact = page.labels[y * page.width + x];
  // Black Light has two exclusive targets. A tap on the protected side must
  // never jump across the edge and fill a neighboring line or space.
  if (exact > 0 || !radius || page.blackLight) return exact;

  // A finger can cover a thin printed outline. Select the closest fillable
  // pixel within a small on-screen tolerance; keep the printed ink intact.
  let closest = radius * radius;
  let label = 0;
  for (let row = Math.max(0, Math.floor(y - radius)); row <= Math.min(page.height - 1, Math.ceil(y + radius)); row++) {
    for (let col = Math.max(0, Math.floor(x - radius)); col <= Math.min(page.width - 1, Math.ceil(x + radius)); col++) {
      const candidate = page.labels[row * page.width + col];
      const distance = (col + .5 - point.x) ** 2 + (row + .5 - point.y) ** 2;
      if (candidate > 0 && distance < closest) {
        closest = distance;
        label = candidate;
      }
    }
  }
  return label;
}

function colorChannels(color) {
  const hex = color.slice(1);
  const expanded = hex.length === 3 ? hex.replace(/./g, digit => digit + digit) : hex;
  const value = Number.parseInt(expanded, 16);
  return [value >> 16 & 255, value >> 8 & 255, value & 255];
}

// First-generation drafts saved material names instead of raster fills.
const legacyFills = { pencil: [.78, 105], paint: [.74, 38], pen: [1, 0], crayon: [.88, 137] };
function legacyGrain(x, y) {
  const mixed = Math.imul(x ^ 137, 374761393) ^ Math.imul(y ^ 271, 668265263);
  return ((mixed ^ (mixed >>> 13)) & 255) / 255;
}

function sameColorChannel(current, target, alpha) {
  // Canvas stores premultiplied channels and unpremultiplies on readback.
  return Math.round(current * alpha / 255) === Math.round(target * alpha / 255);
}

function nearRegionEdge(page, label, bounds, x, y, distance) {
  if (x - bounds.left < distance || bounds.right - x < distance ||
      y - bounds.top < distance || bounds.bottom - y < distance) return true;
  const i = y * page.width + x;
  const row = distance * page.width;
  return page.labels[i - distance] !== label || page.labels[i + distance] !== label ||
    page.labels[i - row] !== label || page.labels[i + row] !== label;
}

function paintRegion(page, label, fill, recordUndo = true) {
  // Track the last known whole-region fill. Canvas readback can round or dither
  // translucent pixels, even when the user taps the same swatch twice.
  const style = fill ? fill.brush + ':' + fill.color.toLowerCase() : 'empty';
  if (recordUndo && page.fillStyles.get(label) === style) return false;
  const bounds = page.regions[label];
  const { left, top, right, bottom } = bounds;
  const width = right - left + 1;
  const height = bottom - top + 1;
  const context = page.fills.context;
  const before = context.getImageData(left, top, width, height);
  const result = new ImageData(new Uint8ClampedArray(before.data), width, height);
  const pixels = result.data;
  const solid = fill ? colorChannels(fill.color) : [0, 0, 0];
  const material = fill?.brush;
  const foil = foilTint(material, bounds, label);
  const legacy = fill && !recordUndo && legacyFills[material];
  const texture = material && !legacy && !foil ? materialMask(material) : null;
  const offsetX = (label * 73) % tileSize;
  const offsetY = (label * 29) % tileSize;
  let changed = false;
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      if (page.labels[y * page.width + x] !== label) continue;
      const i = ((y - top) * width + x - left) * 4;
      const [red, green, blue] = foil ? foil(x, y) : solid;
      let alpha = fill ? 255 : 0;
      if (legacy) {
        alpha = Math.round(255 * legacy[0] - legacy[1] * legacyGrain(x, y));
      } else if (texture) {
        alpha = texture[((y + offsetY) % tileSize) * tileSize + (x + offsetX) % tileSize];
        // A wash dries with a little more pigment near the outline.
        if (material === 'paint' && nearRegionEdge(page, label, bounds, x, y, 2)) {
          alpha += Math.round((255 - alpha) * .48);
        } else if (material === 'watercolor') {
          let wash = .65;
          if (nearRegionEdge(page, label, bounds, x, y, 4)) {
            wash = nearRegionEdge(page, label, bounds, x, y, 2) ? .95 : .77;
          }
          alpha = Math.round(alpha * wash);
        }
      }
      if (pixels[i + 3] === alpha && sameColorChannel(pixels[i], red, alpha) &&
          sameColorChannel(pixels[i + 1], green, alpha) && sameColorChannel(pixels[i + 2], blue, alpha)) continue;
      pixels[i] = red;
      pixels[i + 1] = green;
      pixels[i + 2] = blue;
      pixels[i + 3] = alpha;
      changed = true;
    }
  }
  if (recordUndo) {
    const previousStyle = page.fillStyles.get(label);
    page.fillStyles.set(label, style);
    if (changed) remember(page, { fills: before, left, top, label, previousStyle });
  }
  if (!changed) return false;
  context.putImageData(result, left, top);
  if (recordUndo) page.coverage?.update('fills', result, left, top);
  return true;
}

function remember(page, entry) {
  const bytes = (entry.ink?.data.byteLength ?? 0) + (entry.fills?.data.byteLength ?? 0);
  page.undo = bytes <= undoByteLimit ? entry : null;
}

function pressureScale(pressure) {
  if (!Number.isFinite(pressure)) return 1;
  return .48 + .9 * Math.max(0, Math.min(1, pressure));
}

export function createDrawEngine(canvas, { onChange = () => {} } = {}) {
  const display = canvas.getContext('2d');
  const scratch = createLayer(1, 1);
  let previewInk;
  let texturedInk;
  let innerMask;
  let cottonCanvas;
  const pages = new Map();
  const patterns = new Map();
  let page;
  let stroke;
  let frame;
  let loadRevision = 0;

  function render(target = page, output = display) {
    if (!target) return;
    output.clearRect(0, 0, target.width, target.height);
    output.drawImage(target.fills.canvas, 0, 0);
    if (stroke?.brush.erase) {
      // Fade each user layer exactly as it will be committed on pointerup.
      applyStroke(output);
      if (!previewInk || previewInk.canvas.width !== target.width || previewInk.canvas.height !== target.height) {
        previewInk = createLayer(target.width, target.height);
      }
      previewInk.context.clearRect(0, 0, target.width, target.height);
      previewInk.context.drawImage(target.ink.canvas, 0, 0);
      applyStroke(previewInk.context);
      output.drawImage(previewInk.canvas, 0, 0);
    } else {
      output.drawImage(target.ink.canvas, 0, 0);
      if (stroke) applyStroke(output);
    }
    output.globalCompositeOperation = 'destination-over';
    const medium = target.medium ?? defaultMedium(target);
    const surface = canvasMedia[medium];
    if (target.medium === 'cotton-canvas' && target.cottonTexture) {
      output.drawImage(target.cottonTexture, 0, 0, target.width, target.height);
    }
    output.fillStyle = target.blackLight && !target.colorLines ? '#000' : surface.color;
    output.fillRect(0, 0, target.width, target.height);
    if (target.colorLines) {
      // Mask the entire live composition, including eraser previews and glow.
      output.globalCompositeOperation = 'destination-in';
      output.drawImage(target.lineMask.canvas, 0, 0);
      output.globalCompositeOperation = 'destination-over';
      output.fillStyle = '#000';
      output.fillRect(0, 0, target.width, target.height);
    } else if (!target.freehand) {
      const darkPaper = medium === 'jet-black';
      if (darkPaper) target.lightLineArt ??= lightLineArt(target);
      output.globalCompositeOperation = target.blackLight || darkPaper ? 'screen' : 'multiply';
      output.drawImage(darkPaper ? target.lightLineArt : target.image, 0, 0);
    }
    output.globalCompositeOperation = 'source-over';
  }

  function schedule() {
    if (frame !== undefined) return;
    frame = requestAnimationFrame(() => {
      frame = undefined;
      render();
    });
  }

  function getPattern(color, material) {
    const mask = materialMask(material);
    if (!mask) return null;
    const key = material + color;
    if (!patterns.has(key)) {
      const tile = createLayer(tileSize, tileSize);
      const pixels = tile.context.createImageData(tileSize, tileSize);
      const [red, green, blue] = colorChannels(color);
      for (let i = 0; i < mask.length; i++) {
        const at = i * 4;
        pixels.data[at] = red;
        pixels.data[at + 1] = green;
        pixels.data[at + 2] = blue;
        pixels.data[at + 3] = mask[i];
      }
      tile.context.putImageData(pixels, 0, 0);
      if (patterns.size >= 16) patterns.delete(patterns.keys().next().value);
      patterns.set(key, scratch.context.createPattern(tile.canvas, 'repeat'));
    }
    return patterns.get(key);
  }

  function drawSegment(point) {
    const previous = stroke.last;
    const tip = { x: point.x, y: point.y, size: stroke.brush.width * pressureScale(point.pressure) };
    if (previous && previous.x === tip.x && previous.y === tip.y && previous.size === tip.size) return;
    const start = previous ?? tip;
    const margin = Math.max(start.size, tip.size) * .65 + 2 + (stroke.brush === neon ? glowMargin : 0);
    const left = Math.max(0, Math.floor(Math.min(start.x, tip.x) - margin));
    const top = Math.max(0, Math.floor(Math.min(start.y, tip.y) - margin));
    const right = Math.min(page.width, Math.ceil(Math.max(start.x, tip.x) + margin));
    const bottom = Math.min(page.height, Math.ceil(Math.max(start.y, tip.y) + margin));
    for (const bounds of [stroke, stroke.dirty]) {
      bounds.left = Math.min(bounds.left, left);
      bounds.top = Math.min(bounds.top, top);
      bounds.right = Math.max(bounds.right, right);
      bounds.bottom = Math.max(bounds.bottom, bottom);
    }
    if (stroke.rainbow) markRainbowNib(scratch.context, stroke.material, previous, tip, stroke.rainbow);
    else markNib(scratch.context, stroke.material, previous, tip);
    if (stroke.hasInterior) {
      // Track one continuous filament or wet interior regardless of how often
      // the device reports pointer samples.
      const size = stroke.brush === neon ? tip.size * .34 : Math.max(1, tip.size * .93 - 2);
      const innerTip = { ...tip, size };
      markNib(innerMask.context, stroke.material, stroke.innerTip, innerTip);
      stroke.innerTip = innerTip;
    }
    stroke.last = tip;
    schedule();
  }

  function emptyBounds() {
    return { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  }

  function lightNeon(context, left, top, width, height) {
    // Sample beyond the dirty rectangle so an earlier bend in the line still
    // casts light into the area being redrawn. The output is clipped below.
    const x = Math.max(0, left - glowMargin);
    const y = Math.max(0, top - glowMargin);
    const w = Math.min(page.width, left + width + glowMargin) - x;
    const h = Math.min(page.height, top + height + glowMargin) - y;
    context.shadowColor = stroke.color;
    context.shadowBlur = 16;
    context.drawImage(scratch.canvas, x, y, w, h, x, y, w, h);
    // A narrow darker rim keeps even a white or pale yellow tube visible on paper.
    context.shadowColor = stroke.rim;
    context.shadowBlur = 5;
    context.drawImage(scratch.canvas, x, y, w, h, x, y, w, h);
    context.shadowColor = '#fff';
    context.shadowBlur = 3;
    context.drawImage(innerMask.canvas, x, y, w, h, x, y, w, h);
  }

  function strokeLayer() {
    if (!stroke.pattern && stroke.brush !== neon && !page.blackLight) return scratch.canvas;
    if (!texturedInk || texturedInk.canvas.width !== page.width || texturedInk.canvas.height !== page.height) {
      texturedInk = createLayer(page.width, page.height);
    }
    const { left, top, right, bottom } = stroke.dirty;
    if (right > left && bottom > top) {
      const width = right - left;
      const height = bottom - top;
      const context = texturedInk.context;
      // Put the pigment on the paper just once per pixel. Overlapping pointer
      // samples within one gesture must not plug the gaps in the crayon wax.
      context.save();
      context.beginPath();
      context.rect(left, top, width, height);
      context.clip();
      context.clearRect(left, top, width, height);
      if (stroke.brush === neon) {
        lightNeon(context, left, top, width, height);
      } else {
        context.drawImage(scratch.canvas, left, top, width, height, left, top, width, height);
        if (stroke.material === 'watercolor') {
          context.globalCompositeOperation = 'destination-out';
          context.globalAlpha = .35;
          context.drawImage(innerMask.canvas, left, top, width, height, left, top, width, height);
          context.globalAlpha = 1;
        }
        if (stroke.pattern) {
          context.globalCompositeOperation = stroke.rainbow ? 'destination-in' : 'source-in';
          context.fillStyle = stroke.pattern;
          context.fillRect(left, top, width, height);
        }
      }
      if (page.blackLight) {
        // Clip the saved strokes as well as the live preview. Both sides use
        // the same original mask, with opposite allowed pixels.
        context.globalCompositeOperation = page.colorLines ? 'destination-in' : 'destination-out';
        context.drawImage(page.lineMask.canvas, left, top, width, height, left, top, width, height);
      }
      context.restore();
      stroke.dirty = emptyBounds();
    }
    return texturedInk.canvas;
  }

  function applyStroke(context, left = 0, top = 0, width = page.width, height = page.height) {
    context.save();
    context.globalAlpha = stroke.brush.opacity;
    if (stroke.brush.erase) context.globalCompositeOperation = 'destination-out';
    context.drawImage(strokeLayer(), left, top, width, height, left, top, width, height);
    context.restore();
  }

  function endStroke() {
    if (!stroke) return;
    const left = Math.max(0, Math.floor(stroke.left));
    const top = Math.max(0, Math.floor(stroke.top));
    const right = Math.min(page.width, Math.ceil(stroke.right));
    const bottom = Math.min(page.height, Math.ceil(stroke.bottom));
    const width = right - left;
    const height = bottom - top;
    if (width > 0 && height > 0) {
      const entry = { left, top, ink: page.ink.context.getImageData(left, top, width, height) };
      if (stroke.brush.erase) {
        entry.fills = page.fills.context.getImageData(left, top, width, height);
        // An eraser can partially lift more than one region in a gesture.
        page.fillStyles.clear();
        applyStroke(page.fills.context, left, top, width, height);
        page.coverage?.update('fills', page.fills.context.getImageData(left, top, width, height), left, top);
      }
      remember(page, entry);
      applyStroke(page.ink.context, left, top, width, height);
      page.coverage?.update('ink', page.ink.context.getImageData(left, top, width, height), left, top);
      invalidateInkRegions(page);
      scratch.context.clearRect(left, top, width, height);
      if (stroke.pattern || stroke.brush === neon || page.blackLight) texturedInk.context.clearRect(left, top, width, height);
      if (stroke.hasInterior) innerMask.context.clearRect(left, top, width, height);
    }
    stroke = undefined;
    schedule();
    onChange();
  }

  // Each side owns its region map, undo, coverage and editable layers. Create
  // the second side only when requested. The draft and page URL stay the same.
  function otherSide(target) {
    if (!target.alternate) {
      target.alternate = createPage(target.image, null, false, !!target.coverage, true, !target.colorLines);
      target.alternate.lineMask = target.lineMask;
      target.alternate.alternate = target;
      target.alternate.url = target.url;
    }
    return target.alternate;
  }

  function switchSide() {
    const previous = page;
    page = otherSide(previous);
    page.savedLayers = previous.savedLayers;
    previous.savedLayers = undefined;
    pages.set(page.url, page);
  }

  function drawingLayers(target) {
    // PNG dimensions identify the painted surface, independent of the switch
    // name. Old single-size drafts paint spaces. A lines-first draft is tall
    // even if its second half is blank. A spaces-first pair is wide.
    const { width, height, colorLines, alternate } = target;
    if (!colorLines && (!alternate || alternate.coverage?.started === false)) {
      return {
        ink: target.ink.canvas.toDataURL(), fills: target.fills.canvas.toDataURL(),
        ...(target.medium && { medium: target.medium }),
      };
    }
    const dx = colorLines ? 0 : width, dy = colorLines ? height : 0;
    const sheet = createLayer(width + dx, height + dy);
    function pack(layer) {
      sheet.context.clearRect(0, 0, width + dx, height + dy);
      sheet.context.drawImage(target[layer].canvas, 0, 0);
      if (alternate) sheet.context.drawImage(alternate[layer].canvas, dx, dy);
      return sheet.canvas.toDataURL();
    }
    const layers = { ink: pack('ink'), fills: pack('fills') };
    sheet.canvas.width = 1;
    return layers;
  }

  function hasPigment(layer) {
    const { width, height } = layer.canvas;
    const pixels = layer.context.getImageData(0, 0, width, height).data;
    for (let alpha = 3; alpha < pixels.length; alpha += 4) {
      if (pixels[alpha]) return true;
    }
    return false;
  }

  function clearPage(target = page) {
    target.coverage?.clear();
    invalidateInkRegions(target);
    target.fillStyles.clear();
    target.fills.context.clearRect(0, 0, target.width, target.height);
    target.ink.context.clearRect(0, 0, target.width, target.height);
    target.undo = null;
  }

  function measureLayers(target) {
    for (const layer of ['ink', 'fills']) {
      target.coverage?.update(layer, target[layer].context.getImageData(0, 0, target.width, target.height));
    }
  }

  function restoreSides(ink, fills) {
    const { width, height } = page;
    const dx = ink.naturalWidth - width, dy = ink.naturalHeight - height;
    if (!fills || ink.naturalWidth !== fills.naturalWidth || ink.naturalHeight !== fills.naturalHeight ||
        !((dx === 0 && dy === 0) || (dx === width && dy === 0) || (dx === 0 && dy === height))) {
      throw new Error('Unexpected Black Light draft dimensions.');
    }
    if (page.colorLines !== (dy === height)) switchSide();
    if (page.alternate) clearPage(page.alternate);
    if (!dx && !dy) return;
    const other = otherSide(page);
    other.ink.context.drawImage(ink, -dx, -dy);
    other.fills.context.drawImage(fills, -dx, -dy);
    measureLayers(other);
  }

  return {
    async loadPage(url, boundaryUrl, freehand = false, trackCoverage = false, blackLight = false,
      { allowMedia = freehand } = {}) {
      const revision = ++loadRevision;
      endStroke();
      page = undefined;
      onChange();
      let draft = pages.get(url);
      if (!draft) {
        try {
          if (allowMedia) cottonCanvas ??= loadImage('assets/backgrounds/canvas.webp').catch(() => null);
          const [image, boundary, cottonTexture] = await Promise.all([
            loadImage(url), boundaryUrl ? loadImage(boundaryUrl) : null, allowMedia ? cottonCanvas : null,
          ]);
          if (revision !== loadRevision) return false;
          draft = createPage(image, boundary, freehand, trackCoverage, blackLight);
          draft.url = url;
          draft.allowMedia = allowMedia && !blackLight;
          draft.cottonTexture = cottonTexture;
          pages.set(url, draft);
        } catch (error) {
          if (revision !== loadRevision) return false;
          throw error;
        }
      }
      page = draft;
      canvas.width = scratch.canvas.width = draft.width;
      canvas.height = scratch.canvas.height = draft.height;
      render();
      onChange();
      return true;
    },

    get medium() { return page?.medium ?? defaultMedium(page); },

    setMedium(medium) {
      if (!page?.allowMedia || stroke || !Object.hasOwn(canvasMedia, medium) || medium === this.medium ||
          (page.freehand && medium === 'original')) return false;
      page.medium = medium === defaultMedium(page) ? undefined : medium;
      render();
      return true;
    },

    get inverted() { return !!page?.blackLight && !page.colorLines; },

    toggleInverted() {
      if (!page?.blackLight || stroke) return false;
      switchSide();
      render();
      onChange();
      return true;
    },

    fill(point, color, brush = 'pen', radius = 0) {
      const foil = isFoil(brush);
      if (!page || stroke || !(Object.hasOwn(materials, brush) || foil || brush === 'eraser')) return false;
      if (page.freehand && !page.labels) {
        const ink = page.ink.context.getImageData(0, 0, page.width, page.height);
        Object.assign(page, indexRegions(ink, null, true));
      }
      const label = regionAtTap(page, point, radius);
      if (label <= 0) return false;
      const fill = brush === 'eraser' ? null : { color: foil ? '#000000' : color, brush };
      if (!paintRegion(page, label, fill)) return false;
      schedule();
      onChange();
      return true;
    },

    startStroke(point, color, material, mode, { rainbow: rainbowInk = false } = {}) {
      if (!page || stroke || !(point.x >= 0 && point.x <= page.width && point.y >= 0 && point.y <= page.height)) return false;
      let brush = materials[material];
      if (material === 'eraser') brush = mode === 'highlight' ? softEraser : eraser;
      else if (!Object.hasOwn(materials, material)) return false;
      else if (mode === 'highlight') brush = { width: brush.highlightWidth, opacity: brush.highlightOpacity };
      else if (mode === 'neon') {
        material = 'neon';
        brush = neon;
      }
      const hasInterior = material === 'watercolor' || brush === neon;
      if (hasInterior &&
          (!innerMask || innerMask.canvas.width !== page.width || innerMask.canvas.height !== page.height)) {
        innerMask = createLayer(page.width, page.height);
        innerMask.context.lineCap = 'round';
        innerMask.context.lineJoin = 'round';
      }
      const rainbow = rainbowInk && !brush.erase ? createRainbowStroke(page.width) : null;
      const pattern = brush.erase || brush === neon ? null : getPattern(rainbow ? '#000' : color, material);
      stroke = { brush, material, pattern, rainbow, hasInterior, ...emptyBounds(), dirty: emptyBounds() };
      if (brush === neon) {
        stroke.color = rainbow ? '#b284ff' : color;
        const channels = colorChannels(stroke.color);
        stroke.rim = 'rgb(' + channels.map(channel => Math.round(channel * .55)).join(',') + ')';
        const core = channels.map(channel => Math.round(channel * .16 + 255 * .84));
        innerMask.context.fillStyle = innerMask.context.strokeStyle = 'rgb(' + core.join(',') + ')';
      }
      const context = scratch.context;
      context.lineCap = 'round';
      context.lineJoin = 'round';
      context.fillStyle = context.strokeStyle = pattern || brush.erase ? '#000' : color;
      drawSegment(point);
      onChange();
      return true;
    },

    moveStroke(point) {
      if (stroke && Number.isFinite(point.x) && Number.isFinite(point.y)) drawSegment(point);
    },

    endStroke,

    cancelStroke() {
      if (!stroke) return;
      // The committed layers and the single undo entry still hold the pre-stroke image.
      for (const layer of [scratch, texturedInk, innerMask]) {
        if (layer) layer.context.clearRect(0, 0, layer.canvas.width, layer.canvas.height);
      }
      stroke = undefined;
      schedule();
      onChange();
    },

    undo() {
      if (!page || stroke) return false;
      const entry = page.undo;
      if (!entry) return false;
      if (entry.ink) {
        page.ink.context.putImageData(entry.ink, entry.left, entry.top);
        page.coverage?.update('ink', entry.ink, entry.left, entry.top);
        invalidateInkRegions(page);
      }
      if (entry.fills) {
        page.fills.context.putImageData(entry.fills, entry.left, entry.top);
        page.coverage?.update('fills', entry.fills, entry.left, entry.top);
        if (entry.label === undefined) page.fillStyles.clear();
        else if (entry.previousStyle === undefined) page.fillStyles.delete(entry.label);
        else page.fillStyles.set(entry.label, entry.previousStyle);
      }
      page.undo = null;
      schedule();
      onChange();
      return true;
    },

    coverage(url) {
      return (url ? pages.get(url) : page)?.coverage;
    },

    canUndo() {
      return Boolean(page?.undo && !stroke);
    },

    clear() {
      if (!page || stroke) return;
      clearPage();
      schedule();
      onChange();
    },

    hasUnsavedDrawing(url, snapshot) {
      const target = pages.get(url);
      if (!target) return true;
      if (!target.savedLayers) return hasPigment(target.ink) || hasPigment(target.fills) ||
        Boolean(target.alternate && (hasPigment(target.alternate.ink) || hasPigment(target.alternate.fills)));
      const layers = snapshot ?? drawingLayers(target);
      return layers.ink !== target.savedLayers.ink || layers.fills !== target.savedLayers.fills ||
        layers.medium !== target.savedLayers.medium;
    },

    markDrawingSaved(url, layers) {
      pages.get(url).savedLayers = layers;
    },

    preview(url) {
      const target = pages.get(url);
      if (!target || stroke) return;
      const scale = Math.min(1, 520 / Math.max(target.width, target.height));
      const output = createLayer(Math.round(target.width * scale), Math.round(target.height * scale));
      output.context.scale(output.canvas.width / target.width, output.canvas.height / target.height);
      render(target, output.context);
      return output.canvas.toDataURL('image/jpeg', .82);
    },

    snapshot(url) {
      const target = url ? pages.get(url) : page;
      if (!target || stroke) return null;
      const output = target === page ? display : createLayer(target.width, target.height).context;
      render(target, output);
      return {
        art: output.canvas.toDataURL('image/jpeg', .92),
        ...(target.coverage && { coverage: target.coverage.percent }),
        ...drawingLayers(target),
      };
    },

    async restore(snapshot) {
      if (!page || stroke) return false;
      const target = page;
      const revision = loadRevision;
      const [ink, fills] = await Promise.all([
        loadImage(snapshot.ink),
        typeof snapshot.fills === 'string' ? loadImage(snapshot.fills) : null,
      ]);
      if (page !== target || revision !== loadRevision) return false;
      if (page.blackLight) restoreSides(ink, fills);
      clearPage();
      page.ink.context.drawImage(ink, 0, 0);
      if (fills) {
        page.fills.context.drawImage(fills, 0, 0);
      } else {
        // These IDs were assigned from the original line art, before authored
        // boundaries existed. Replay them into the shared raster fill layer.
        let legacyPage = target;
        if (target.hasBoundary && snapshot.fills.length) {
          const { context } = createLayer(target.width, target.height);
          context.drawImage(target.image, 0, 0);
          const original = indexRegions(context.getImageData(0, 0, target.width, target.height));
          legacyPage = { ...target, ...original };
        }
        for (const [label, fill] of snapshot.fills) {
          if (legacyPage.regions[label] && Object.hasOwn(materials, fill.brush)) {
            paintRegion(legacyPage, label, fill, false);
          }
        }
      }
      const medium = snapshot.medium;
      target.medium = target.allowMedia && medium !== 'original' && medium !== defaultMedium(target) &&
        Object.hasOwn(canvasMedia, medium) ? medium : undefined;
      // Normalize restored layers in this browser, including legacy region-based fills.
      measureLayers(page);
      page.savedLayers = drawingLayers(page);
      render();
      onChange();
      return true;
    },

    forget(url) {
      const target = pages.get(url);
      if (!target) return;
      pages.delete(url);
      if (page === target) {
        loadRevision += 1;
        page = undefined;
        stroke = undefined;
        onChange();
      }
    },

    reset() {
      loadRevision += 1;
      page = undefined;
      stroke = undefined;
      previewInk = undefined;
      texturedInk = undefined;
      innerMask = undefined;
      pages.clear();
      patterns.clear();
      if (frame !== undefined) {
        cancelAnimationFrame(frame);
        frame = undefined;
      }
      canvas.width = scratch.canvas.width = 1;
      canvas.height = scratch.canvas.height = 1;
      onChange();
    },
  };
}
