// The slider passes through both neutrals and the saturated hues between them.
const stops = ['#000000', '#ed263c', '#fd852e', '#ffe04b', '#79cd42', '#16ba88', '#2bbfdf', '#3563e5', '#8d45d9', '#e348ae', '#ffffff'];
const channels = hex => [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16));
const anchors = stops.map(channels);
const spectrum = Array.from({ length: 256 }, (_, step) => {
  const position = step * (anchors.length - 1) / 255;
  const segment = Math.min(Math.floor(position), anchors.length - 2);
  const fraction = position - segment;
  const rgb = anchors[segment].map((channel, i) => Math.round(channel + fraction * (anchors[segment + 1][i] - channel)));
  return { rgb, hex: '#' + rgb.map(channel => channel.toString(16).padStart(2, '0')).join('') };
});

export function connectSpectrum(input, onColor) {
  input.classList.add('studio-color-spectrum');
  input.min = 0;
  input.max = spectrum.length - 1;
  input.step = 1;
  input.style.setProperty('--spectrum', 'linear-gradient(to right,' + stops.join(',') + ')');

  function setColor(hex) {
    if (spectrum[Number(input.value)].hex !== hex) {
      const [r, g, b] = channels(hex);
      let closest = 0;
      let distance = Infinity;
      spectrum.forEach(({ rgb }, i) => {
        const delta = (rgb[0] - r) ** 2 + (rgb[1] - g) ** 2 + (rgb[2] - b) ** 2;
        if (delta < distance) {
          closest = i;
          distance = delta;
        }
      });
      input.value = closest;
    }
    input.style.setProperty('--selected-color', hex);
    input.setAttribute('aria-valuetext', hex);
  }

  input.addEventListener('input', () => onColor(spectrum[Number(input.value)].hex));
  return setColor;
}
