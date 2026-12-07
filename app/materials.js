// A material's deposit is a coverage mask. The picker supplies the pigment,
// so light colors, black, and the user's own mixes keep their chosen hue.
export const materials = {
  pencil: { width: 6.5, opacity: .91, highlightWidth: 18, highlightOpacity: .48 },
  paint: { width: 39, opacity: .98, highlightWidth: 49, highlightOpacity: .45 },
  watercolor: { width: 48, opacity: .94, highlightWidth: 58, highlightOpacity: .53 },
  pen: { width: 10, opacity: 1, highlightWidth: 29, highlightOpacity: .28 },
  crayon: { width: 28, opacity: .99, highlightWidth: 40, highlightOpacity: .51 },
};

// A closed repeating sheet of paper, sampled at several scales. Computing a mask
// once per material keeps flood fills fast and makes repainting deterministic.
export const tileSize = 256;
const last = tileSize - 1;
const masks = new Map();
const random = new Uint8Array(tileSize * tileSize);
let seed = 48132;
for (let i = 0; i < random.length; i++) {
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  random[i] = seed >>> 24;
}

function sample(x, y) {
  return random[(y & last) * tileSize + (x & last)] / 255;
}

function paper(x, y, spacing) {
  const left = Math.floor(x / spacing) * spacing;
  const top = Math.floor(y / spacing) * spacing;
  let u = (x - left) / spacing;
  let v = (y - top) / spacing;
  u *= u * (3 - 2 * u);
  v *= v * (3 - 2 * v);
  const above = sample(left, top) * (1 - u) + sample(left + spacing, top) * u;
  const below = sample(left, top + spacing) * (1 - u) + sample(left + spacing, top + spacing) * u;
  return above * (1 - v) + below * v;
}

const turn = 2 * Math.PI / tileSize;
function pencilCoverage(x, y) {
  const tooth = sample(x, y);
  const shade = paper(x, y, 32);
  const wobble = paper(x, y, 16) * 2.3;
  // Fine diagonal pencil lines plus a lighter second pass at a different angle.
  const hatching = (.5 + .5 * Math.cos(turn * (19 * x + 30 * y) + wobble)) ** 3;
  const crossing = (.5 + .5 * Math.cos(turn * (29 * x - 13 * y) + shade * 3.2)) ** 5;
  return 39 + 75 * shade + 108 * hatching + 42 * crossing + 42 * (tooth - .5);
}

function paintCoverage(x, y) {
  const pool = paper(x, y, 64);
  const wash = paper(x + 43, y - 25, 32);
  // Overlapping washes, soft tide marks and parallel grooves left by the brush.
  const sweep = .5 + .5 * Math.sin(turn * (2 * x + 6 * y) + wash * 2.8 + pool * 1.7);
  const bristle = .5 + .5 * Math.cos(turn * (5 * x + 34 * y) + wash * 3);
  return 113 + pool * 66 + wash * 24 + sweep * 36 + sweep ** 8 * 19 + bristle ** 3 * 11;
}

function watercolorCoverage(x, y) {
  // Water pushes pigment outward from a pale bloom. The thin, irregular
  // tide line follows a contour of that same pool rather than a stroke grid.
  const pool = paper(x + 13, y + 5, 64);
  const flow = .70 * pool + .30 * paper(x - 15, y + 27, 32);
  const tide = Math.max(0, 1 - Math.abs(flow - .48) / .065);
  const bloom = Math.min(1, Math.max(0, (.49 - flow) / .18));
  const settled = paper(x + 73, y - 39, 16);
  const grain = (sample(x, y) - .5) * (5 + 8 * settled);
  return 116 + 83 * flow + 25 * settled - 26 * bloom + 25 * tide * tide + grain;
}

function crayonCoverage(x, y) {
  const grain = sample(x, y);
  const pressure = paper(x, y, 32);
  const drift = paper(x + 43, y + 13, 64);
  // The side of the stick leaves broad wax bands. Short, angled skips follow
  // the stroke direction, with a little bare paper between overlapping passes.
  const sweep = .5 + .5 * Math.cos(turn * (4 * x + 12 * y) + drift * 4 + pressure * 2.7);
  const ridges = paper(x + 17, x + 4 * y + 13, 8);
  const tooth = .57 * ridges + .27 * paper(x, y, 4) + .16 * grain;
  const gap = Math.max(0, Math.min(1, (.39 - tooth + .18 * (sweep - .5) + .11 * (.5 - pressure)) * 7));
  const deposit = 176 + 36 * pressure + 29 * (1 - sweep) + 15 * grain;
  return deposit * (1 - .94 * gap) * (grain < .047 ? .32 : 1);
}

export function materialMask(material) {
  if (material === 'pen') return null;
  if (!masks.has(material)) {
    const coverage = { pencil: pencilCoverage, paint: paintCoverage, watercolor: watercolorCoverage, crayon: crayonCoverage }[material];
    const mask = new Uint8ClampedArray(tileSize * tileSize);
    for (let y = 0; y < tileSize; y++) {
      for (let x = 0; x < tileSize; x++) mask[y * tileSize + x] = coverage(x, y);
    }
    masks.set(material, mask);
  }
  return masks.get(material);
}

// Each tuple is a physical contact on the nib: offset x/y and diameter,
// measured in fractions of the selected brush width.
const round = [[0, 0, 1]];
const nibs = {
  pencil: [[0, 0, .78], [-.13, .22, .29]],
  paint: [
    [-.13, -.41, .09], [-.10, -.34, .13], [-.07, -.235, .17],
    [-.04, -.105, .21], [0, .035, .21], [.04, .17, .17],
    [.075, .28, .135], [.10, .375, .10], [.12, .456, .041],
  ],
  crayon: [[-.09, -.20, .58], [.015, .04, .76], [.11, .27, .48], [.17, .45, .16]],
};

export function markNib(context, material, from, to) {
  for (const [shiftX, shiftY, diameter] of nibs[material] ?? round) {
    const x = to.x + shiftX * to.size;
    const y = to.y + shiftY * to.size;
    if (from) {
      context.beginPath();
      context.moveTo(from.x + shiftX * from.size, from.y + shiftY * from.size);
      context.lineTo(x, y);
      context.lineWidth = (from.size + to.size) * diameter / 2;
      context.stroke();
    }
    context.beginPath();
    context.arc(x, y, to.size * diameter / 2, 0, Math.PI * 2);
    context.fill();
  }
}
