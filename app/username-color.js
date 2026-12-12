// Each family runs from the light swatch through the center color to the dark swatch.
export const usernameColors = [
  ['Green',  '#a5dfa7', '#37a350', '#205e32'],
  ['Teal',   '#9ae4df', '#00999a', '#005c60'],
  ['Blue',   '#a7cfff', '#2879da', '#214785'],
  ['Purple', '#d9bafa', '#9052cb', '#56307e'],
  ['Red',    '#ffa7a3', '#e73739', '#881e2d'],
  ['Pink',   '#ffbeda', '#ef609e', '#9b315f'],
  ['Orange', '#ffc18a', '#ff810e', '#a64809'],
  ['Yellow', '#fff3a2', '#ffda24', '#a77b06'],
  ['Cream',  '#fffaf0', '#f4e3be', '#b89a69'],
];

export function applyUsernameColor(element, color) {
  if (typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color)) {
    element.style.removeProperty('color');
    element.classList.remove('username-outline');
    return;
  }
  const [r, g, b] = [1, 3, 5].map(offset => {
    const channel = parseInt(color.slice(offset, offset + 2), 16) / 255;
    return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
  });
  const luminance = .2126 * r + .7152 * g + .0722 * b;
  element.style.color = color;
  element.classList.toggle('username-outline', 1.05 / (luminance + .05) < 4.8);
}
