const shades = {
  'foil-gold': [[113, 63, 15], [215, 156, 46], [255, 243, 174]],
  'foil-copper': [[101, 40, 28], [189, 102, 68], [255, 224, 200]],
  'foil-silver': [[67, 79, 98], [151, 170, 189], [249, 253, 255]],
};

const tileSize = 256;
const facetSize = 16;
const facets = tileSize / facetSize;
const grain = new Int8Array(tileSize * tileSize);

// Sample neighboring creases on a repeating sheet. Adjacent triangles catch
// light differently, like tiny folds in foil.
function crease(x, y) {
  const index = (x & (facets - 1)) + (y & (facets - 1)) * facets;
  const hash = Math.imul(index + 159, 0x45d9f3b);
  return ((hash ^ (hash >>> 16)) & 255) / 255;
}

for (let y = 0; y < tileSize; y++) {
  for (let x = 0; x < tileSize; x++) {
    const left = Math.floor(x / facetSize);
    const top = Math.floor(y / facetSize);
    const u = (x % facetSize) / facetSize;
    const v = (y % facetSize) / facetSize;
    const tl = crease(left, top);
    const tr = crease(left + 1, top);
    const bl = crease(left, top + 1);
    const br = crease(left + 1, top + 1);
    const folded = u + v < 1 ? (tr - tl) * 23 + (bl - tl) * 31 : (br - bl) * 23 + (br - tr) * 31;
    const creaseLight = Math.max(0, 1 - Math.abs(u + v - 1) * 14) * 12;
    const fleck = ((Math.imul(x + 7, 619) ^ Math.imul(y + 13, 1327)) & 15) - 7;
    grain[y * tileSize + x] = Math.round(folded + creaseLight + fleck);
  }
}

const palettes = Object.fromEntries(Object.entries(shades).map(([id, colors]) => [
  id, Array.from({ length: 256 }, (_, tone) => {
    const position = tone * 2 / 255;
    const low = Math.min(1, Math.floor(position));
    const amount = position - low;
    return colors[low].map((channel, index) => Math.round(channel + (colors[low + 1][index] - channel) * amount));
  }),
]));

export function isFoil(brush) {
  return Object.hasOwn(palettes, brush);
}

export function foilTint(brush, bounds, label) {
  const palette = palettes[brush];
  if (!palette) return null;
  const width = Math.max(1, bounds.right - bounds.left);
  const height = Math.max(1, bounds.bottom - bounds.top);
  const offsetX = label * 73;
  const offsetY = label * 29;
  return (x, y) => {
    const diagonal = (x - bounds.left) / width * .74 + (y - bounds.top) / height * .26;
    const band = Math.max(0, 1 - Math.abs(diagonal - .40) * 4.4);
    const edgeLight = Math.max(0, 1 - Math.abs(diagonal - .84) * 10);
    const shine = 66 + 148 * band ** 1.5 + 105 * edgeLight + 22 * diagonal;
    const detail = grain[((y + offsetY) & 255) * tileSize + ((x + offsetX) & 255)];
    const tone = Math.round(Math.max(0, Math.min(255, shine + detail)));
    return palette[tone];
  };
}
