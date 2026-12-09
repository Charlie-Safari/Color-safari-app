// Coverage comes from the two editable transparent PNGs, never from the
// flattened preview. Painted white still has alpha. Original printed lines
// are excluded, including authored boundary pixels that cannot be filled.
export function createCoverage(width, height, labels) {
  const marks = new Uint8Array(width * height);
  let total = marks.length;
  if (labels) {
    for (let i = 0; i < labels.length; i++) if (labels[i] <= 0) total--;
  }
  let covered = 0;

  // Maintain two bits per pixel so overlapping brush and fill layers count
  // once. A stroke or undo only revisits its changed rectangle.
  function update(layer, image, left = 0, top = 0) {
    const bit = layer === 'ink' ? 1 : 2;
    const { data, width: columns, height: rows } = image;
    let alpha = 3;
    for (let y = top; y < top + rows; y++) {
      const end = y * width + left + columns;
      for (let index = end - columns; index < end; index++, alpha += 4) {
        if (labels && labels[index] <= 0) continue;
        const before = marks[index];
        const after = data[alpha] ? before | bit : before & ~bit;
        if (before === after) continue;
        marks[index] = after;
        if (!before) covered++;
        else if (!after) covered--;
      }
    }
  }

  return {
    update,
    clear() {
      marks.fill(0);
      covered = 0;
    },
    get percent() { return total ? Math.floor(100 * covered / total) : 0; },
    get started() { return covered > 0; },
  };
}
