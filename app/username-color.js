// Interpolate the same RGB stops shown on the slider. Never darken the saved color.
const stops = [
  '#ff3333', '#ff7900', '#fff65c', '#94ef25', '#14cb43', '#19e995',
  '#00eeee', '#009dff', '#3333ff', '#912aff', '#f014f0', '#ff2877', '#ff3333',
];
export const usernameGradient = 'linear-gradient(to right,' + stops.join(',') + ')';

export function usernameColorForHue(hue) {
  const index = Math.floor(hue / 30);
  const fraction = (hue % 30) / 30;
  return '#' + [1, 3, 5].map(offset => {
    const from = parseInt(stops[index].slice(offset, offset + 2), 16);
    const to = parseInt(stops[index + 1].slice(offset, offset + 2), 16);
    return Math.round(from + fraction * (to - from)).toString(16).padStart(2, '0');
  }).join('');
}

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
