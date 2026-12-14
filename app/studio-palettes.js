import { usernameColors } from './username-color.js';
import { createMixingSlab } from './mixing-slab.js';
import { connectSpectrum } from './spectrum.js';

const paletteTypes = [
  ['color-grid', 'Color grid'],
  ['basic', 'Basic paints'],
  ['colors33', '33 colors'],
  ['keyboard88', '88-key piano'],
  ['pastel', 'Oil pastels'],
  ['slab', 'Mixing slab'],
  ['code', 'Hex color'],
];

const basicColors = [
  ['Poppy red', '#df554a'], ['Marigold orange', '#f3ad54'], ['Sunflower yellow', '#f5da58'],
  ['Leaf green', '#75a958'], ['Lagoon teal', '#4eacac'], ['River blue', '#5887c0'],
  ['Orchid purple', '#ad78bf'], ['Cocoa brown', '#865b42'], ['Black', '#000000'], ['White', '#ffffff'],
];

// Eleven shade families. Relative luminance decreases across each row and down each column.
const spectrum33 = [
  ['White', '#ffffff'], ['Pear', '#e9f3d4'], ['Peach', '#fae3d0'], ['Mint', '#c4e9ca'],
  ['Sea glass', '#abe5d5'], ['Ice blue', '#abd9ed'], ['Petal', '#eebdd7'], ['Blush', '#f0b5ae'],
  ['Lilac', '#d1b0e4'], ['Periwinkle', '#a9b1e6'], ['Silver', '#a8adb3'],

  ['Sunflower', '#f3d970'], ['Chartreuse', '#b0da56'], ['Tangerine', '#f8b071'], ['Meadow', '#53c965'],
  ['Jade', '#30ba93'], ['River blue', '#23a5dd'], ['Rose', '#e063a6'], ['Vermilion', '#e65242'],
  ['Iris', '#a359cf'], ['Cornflower', '#5163d6'], ['Slate gray', '#5a6169'],

  ['Ochre', '#b79b2c'], ['Olive', '#7c9a39'], ['Burnt sienna', '#be6e28'], ['Forest', '#3b8246'],
  ['Pine', '#2f7461'], ['Deep teal', '#27647e'], ['Mulberry', '#8f3263'], ['Brick', '#853026'],
  ['Plum', '#583070'], ['Indigo', '#283068'], ['Black', '#000000'],
];

const pastelColors = [
  ['Rose water', '#f4b6c2'], ['Apricot', '#ffd4ac'], ['Vanilla', '#f9ebac'], ['Pistachio', '#d2e7b5'],
  ['Mint water', '#b6e7cf'], ['Sea foam', '#b4e7e4'], ['Powder blue', '#b4d6f1'], ['Bluebell', '#c5ccf1'],
  ['Lavender', '#d7c3ed'], ['Orchid mist', '#eac3e3'], ['Oat milk', '#e6d6c0'], ['Pearl gray', '#d9dce4'],
];

function normalizeHex(value) {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value.trim());
  if (!match) return null;
  const hex = match[1].toLowerCase();
  return '#' + (hex.length === 3 ? Array.from(hex, digit => digit + digit).join('') : hex);
}

function button(label, className) {
  const node = document.createElement('button');
  node.type = 'button';
  node.className = className;
  node.setAttribute('aria-label', label);
  node.title = label;
  return node;
}

function swatch(name, hex, className = '') {
  const node = button(name, className);
  node.dataset.studioColor = hex;
  node.style.setProperty('--paint', hex);
  return node;
}

function swatchGroup(panel, colors, className, name) {
  const group = document.createElement('div');
  group.className = className;
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', name);
  group.append(...colors.map(([label, hex]) => swatch(label, hex)));
  panel.append(group);
  return group;
}

// Ordered left to right. Preserve each paint color independently of the piano key shape.
const pianoColors = [
  '#ffffff', '#adb4ba', '#ac1515', '#f2645a', '#722418', '#ac3315', '#f2825a', '#ac4715',
  '#f2965a', '#f2a05a', '#ac6515', '#f2b45a', '#ac7a15', '#f2c85a', '#ac8e15', '#f2dd5a',
  '#f2e75a', '#acac15', '#e8f25a', '#99ac15', '#d4f25a', '#7bac15', '#b6f25a', '#67ac15',
  '#a2f25a', '#3d7218', '#81cf59', '#21ac15', '#5cf25a', '#5af276', '#a4e5b4', '#5af28a',
  '#15ac50', '#5af2a9', '#15ac6e', '#5af2bd', '#15ac82', '#5af2db', '#15aca0', '#5af2ef',
  '#15a5ac', '#5ae0f2', '#1591ac', '#5accf2', '#5ac2f2', '#1573ac', '#5aaef2', '#155fac',
  '#5a9af2', '#5a90f2', '#1541ac', '#5a7cf2', '#152dac', '#5a68f2', '#1519ac', '#605af2',
  '#221872', '#3015ac', '#7f5af2', '#4415ac', '#6725d4', '#9d5af2', '#6215ac', '#b15af2',
  '#7615ac', '#c55af2', '#8a15ac', '#d95af2', '#691872', '#a815ac', '#f25aec', '#ac159d',
  '#f25ad8', '#e5a4d5', '#ac157f', '#f25aba', '#ac156b', '#f25aa6', '#ac1557', '#f25a92',
  // Dark reds, burnt oranges, browns, and black.
  '#76152c', '#ad332c', '#c55c17', '#94400c', '#a46e42', '#74482e', '#40281d', '#000000',
];

function buildPiano(panel) {
  const notes = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const viewport = document.createElement('div');
  viewport.className = 'palette-key-scroll';
  viewport.setAttribute('role', 'group');
  viewport.setAttribute('aria-label', '88 color piano keys');
  const keyboard = document.createElement('div');
  keyboard.className = 'palette-keys';
  const keys = [];
  let naturals = 0;
  for (let index = 0; index < 88; index++) {
    const midi = 21 + index; // A0 through C8 on a standard piano.
    const pitch = notes[midi % 12];
    const name = pitch + (Math.floor(midi / 12) - 1);
    const raised = pitch.includes('♯');
    const hex = pianoColors[index];
    const key = swatch(name + ', ' + hex.toUpperCase(), hex, 'palette-key' + (raised ? ' raised' : ''));
    key.style.setProperty('--key-position', raised ? naturals - .31 : naturals);
    if (!raised) naturals++;
    if (pitch === 'C' || index === 0) key.textContent = name;
    key.tabIndex = index === 0 ? 0 : -1;
    keys.push(key);
    keyboard.append(key);
  }

  function focusKey(index) {
    keys[index].focus({ preventScroll: true });
    keys[index].scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  keyboard.addEventListener('focusin', event => {
    for (const key of keys) key.tabIndex = key === event.target ? 0 : -1;
  });
  keyboard.addEventListener('keydown', event => {
    const index = keys.indexOf(event.target);
    if (index < 0) return;
    const moves = { ArrowRight: Math.min(index + 1, 87), ArrowLeft: Math.max(index - 1, 0), Home: 0, End: 87 };
    if (!Object.hasOwn(moves, event.key)) return;
    event.preventDefault();
    focusKey(moves[event.key]);
  });

  viewport.append(keyboard);
  const navigation = document.createElement('div');
  navigation.className = 'palette-key-navigation';
  const back = button('Previous piano keys', 'palette-key-page');
  const forward = button('Next piano keys', 'palette-key-page');
  back.textContent = '‹';
  forward.textContent = '›';
  const range = document.createElement('span');
  const scrollKeys = direction => viewport.scrollBy({ left: direction * Math.max(1, viewport.clientWidth - 30) });
  back.addEventListener('click', () => scrollKeys(-1));
  forward.addEventListener('click', () => scrollKeys(1));

  function updateRange() {
    if (!viewport.clientWidth) return;
    const bounds = viewport.getBoundingClientRect();
    const visible = keys.filter(key => {
      const rect = key.getBoundingClientRect();
      return (rect.left + rect.right) / 2 >= bounds.left && (rect.left + rect.right) / 2 <= bounds.right;
    });
    if (visible.length) range.textContent = visible[0].title.split(',')[0] + ' – ' + visible.at(-1).title.split(',')[0];
    back.disabled = viewport.scrollLeft < 1;
    forward.disabled = viewport.scrollLeft + viewport.clientWidth >= viewport.scrollWidth - 1;
  }
  viewport.addEventListener('scroll', updateRange, { passive: true });
  new ResizeObserver(updateRange).observe(viewport);
  navigation.append(back, range, forward);
  panel.append(viewport, navigation);
}

export function createStudioPalettes(root, { onColor }) {
  root.innerHTML = `
    <div class="studio-palette-heading">
      <h3>Palette</h3>
      <label class="studio-palette-choice">
        <select aria-label="Choose a palette"></select><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>
      </label>
    </div>
    <div class="studio-color-controls">
      <button type="button" class="studio-color-edit" title="Edit hex color">
        <span class="studio-current-color" data-current-color aria-hidden="true"></span>
        <span class="studio-color-value"><b></b><span></span></span>
      </button>
      <button type="button" class="studio-wand" data-color-wand aria-label="Pick a color from the page" aria-pressed="false">
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M14 5l5 5M11 4l9 9M4 20l1-4L14 7l3 3-9 9-4 1ZM15 6l3-3a2.1 2.1 0 0 1 3 3l-3 3"/></svg><span>Pick color</span>
      </button>
    </div>
    <div class="palette-panels"></div>`;
  const selector = root.querySelector('select');
  const edit = root.querySelector('.studio-color-edit');
  const colorName = edit.querySelector('b');
  const hexValue = edit.querySelector('.studio-color-value > span');
  const panels = root.querySelector('.palette-panels');
  const views = new Map();
  selector.addEventListener('change', () => show(selector.value));
  for (const [id, name] of paletteTypes) {
    selector.add(new Option(name, id));
    const panel = document.createElement('div');
    panel.dataset.palettePanel = id;
    panel.setAttribute('role', 'group');
    panel.setAttribute('aria-label', name);
    panel.hidden = true;
    views.set(id, panel);
    panels.append(panel);
  }
  const gridColors = ['Light ', '', 'Dark '].flatMap((shade, row) =>
    usernameColors.map(([name, ...colors]) => [shade ? shade + name.toLowerCase() : name, colors[row]]));
  swatchGroup(views.get('color-grid'), gridColors, 'palette-color-grid', 'Color grid');
  const slider = document.createElement('input');
  slider.type = 'range';
  slider.setAttribute('aria-label', 'Color spectrum');
  views.get('color-grid').append(slider);
  const syncSpectrum = connectSpectrum(slider, choose);
  swatchGroup(views.get('basic'), basicColors, 'studio-palette-board', 'Paint colors');
  swatchGroup(views.get('colors33'), spectrum33, 'palette-spectrum33', '33 color swatches');
  buildPiano(views.get('keyboard88'));
  swatchGroup(views.get('pastel'), pastelColors, 'palette-oil-pastels', 'Pastel shades');
  const slab = createMixingSlab(views.get('slab'), { onColor: choose });
  const code = views.get('code');
  code.innerHTML = `
    <form class="palette-code-form" novalidate>
      <label for="studio-hex-color">Hex color</label>
      <div class="palette-code-entry">
        <input id="studio-hex-color" name="hex" type="text" placeholder="#12BFA0" maxlength="12"
          autocomplete="off" autocapitalize="none" spellcheck="false" aria-describedby="studio-hex-status">
        <button type="submit" id="studio-hex-apply">Use color</button>
      </div>
      <p id="studio-hex-status" role="status"></p>
    </form>`;
  const input = code.querySelector('input');
  edit.addEventListener('click', () => {
    show('code');
    input.focus();
    input.select();
  });
  const status = code.querySelector('[role="status"]');
  code.querySelector('form').addEventListener('submit', event => {
    event.preventDefault();
    const hex = normalizeHex(input.value);
    if (hex) {
      choose(hex);
      status.textContent = 'Applied ' + hex.toUpperCase() + '.';
    } else {
      input.setAttribute('aria-invalid', 'true');
      status.textContent = 'Enter 3 or 6 hexadecimal digits, such as #A4C or #AA44CC.';
      input.focus();
    }
  });
  input.addEventListener('input', () => {
    input.removeAttribute('aria-invalid');
    status.textContent = '';
  });

  // A slab can own its own pigment buttons and insertion gestures.
  const paletteSwatches = [...root.querySelectorAll('[data-studio-color]')].filter(node => !views.get('slab').contains(node));
  const swatchesByColor = new Map();
  let selectedSwatches = [];
  for (const swatch of paletteSwatches) {
    const hex = swatch.dataset.studioColor;
    if (!swatchesByColor.has(hex)) swatchesByColor.set(hex, []);
    swatchesByColor.get(hex).push(swatch);
    swatch.setAttribute('aria-pressed', 'false');
    swatch.addEventListener('click', () => choose(hex));
  }
  function show(id) {
    root.dataset.activePalette = id;
    for (const [type, panel] of views) panel.hidden = type !== id;
    selector.value = id;
  }
  function setColor(hex) {
    const normalized = normalizeHex(hex);
    if (!normalized) return;
    const label = swatchesByColor.get(normalized)?.[0]?.title;
    colorName.textContent = label?.split(',')[0] || 'Custom color';
    hexValue.textContent = normalized.toUpperCase();
    edit.setAttribute('aria-label', 'Edit color, ' + colorName.textContent + ' ' + hexValue.textContent);
    syncSpectrum(normalized);
    input.value = normalized;
    input.removeAttribute('aria-invalid');
    status.textContent = '';
    for (const swatch of selectedSwatches) swatch.setAttribute('aria-pressed', 'false');
    selectedSwatches = swatchesByColor.get(normalized) ?? [];
    for (const swatch of selectedSwatches) swatch.setAttribute('aria-pressed', 'true');
    slab.setColor(normalized);
  }
  function choose(hex) {
    const normalized = normalizeHex(hex);
    if (!normalized) return;
    setColor(normalized);
    onColor(normalized);
  }
  function reset() {
    slab.reset();
    setColor(basicColors[0][1]);
    show('color-grid');
  }
  reset();
  return { setColor, reset };
}
