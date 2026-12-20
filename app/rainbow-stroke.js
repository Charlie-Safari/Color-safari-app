import { markNib } from './materials.js';

const rainbowColors = [
  [255, 62, 113],
  [255, 133, 36],
  [255, 218, 56],
  [86, 222, 68],
  [18, 210, 230],
  [63, 114, 255],
  [168, 78, 255],
];

export function createRainbowStroke(width, distance = 0) {
  return { distance, spacing: Math.max(24, width * .36 / rainbowColors.length) };
}

function rainbowColor(step) {
  const index = Math.floor(step);
  const count = rainbowColors.length;
  const hue = (index % count + count) % count;
  const start = rainbowColors[hue];
  const end = rainbowColors[(hue + 1) % count];
  const amount = step - index;
  return 'rgb(' + start.map((value, channel) => Math.round(value + (end[channel] - value) * amount)).join(',') + ')';
}

export function markRainbowNib(context, material, from, to, rainbow, glow = false) {
  const x = to.x - (from?.x ?? to.x);
  const y = to.y - (from?.y ?? to.y);
  const length = Math.hypot(x, y);
  const start = rainbow.distance;
  rainbow.distance += length;

  if (glow) context.shadowColor = rainbowColor((start + length / 2) / rainbow.spacing);
  let pigment = rainbowColor(start / rainbow.spacing);
  if (length > .001) {
    // Extend the same fade across the nib's caps so dense pointer samples
    // and a single long swipe leave the same colors on a straight line.
    const pad = Math.max(from.size, to.size) * .65;
    const first = (start - pad) / rainbow.spacing;
    const last = (rainbow.distance + pad) / rainbow.spacing;
    const dx = x / length * pad;
    const dy = y / length * pad;
    pigment = context.createLinearGradient(from.x - dx, from.y - dy, to.x + dx, to.y + dy);
    pigment.addColorStop(0, rainbowColor(first));
    for (let step = Math.floor(first) + 1; step < last; step++) {
      pigment.addColorStop((step - first) / (last - first), rainbowColor(step));
    }
    pigment.addColorStop(1, rainbowColor(last));
  }
  context.fillStyle = context.strokeStyle = pigment;
  markNib(context, material, from, to);
}
