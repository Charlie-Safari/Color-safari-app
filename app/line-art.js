// The source has already been composited on white, before the artist draws on it.
export function isColoringLineArt({data, width, height}) {
  const pixels = width * height;
  if (!pixels || data.length !== pixels * 4) return false;
  let paper = 0, ink = 0, colored = 0, shaded = 0;
  for (let i = 0; i < data.length; i += 4) {
    const red = data[i], green = data[i + 1], blue = data[i + 2];
    const light = (red + 2 * green + blue) / 4;
    const chroma = Math.max(red, green, blue) - Math.min(red, green, blue);
    if (chroma > 28 && light < 244) colored++;
    if (light >= 226) paper++;
    else if (light < 150) ink++;
    if (light >= 50 && light < 211) shaded++;
  }
  // Allow anti-aliased edges and ordinary scan noise. Flat paper, photographs
  // with continuous shading, and clearly colored areas are not blank outlines.
  return paper >= pixels * 0.45 && ink >= Math.max(3, Math.ceil(pixels * 0.00005))
    && colored <= pixels * 0.0008 && shaded <= pixels * 0.29;
}
