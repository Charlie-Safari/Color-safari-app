const storageKey = 'color-safari-background-v1';
const colors = {
  cream: ['Cream', '#fff1d8'],
  blush: ['Blush', '#fbe0e7'],
  peach: ['Peach', '#fce3cd'],
  butter: ['Butter', '#fff1b9'],
  mint: ['Mint', '#d9f2e1'],
  sage: ['Sage', '#e5edcf'],
  aqua: ['Aqua', '#d9f1f2'],
  sky: ['Sky', '#dcecff'],
  periwinkle: ['Periwinkle', '#e4e7fb'],
  lavender: ['Lavender', '#eee1fb'],
  lilac: ['Lilac', '#f0e1f0'],
};

const textures = {
  plain: { name: 'Plain color', kind: 'plain' },
  cotton: { name: 'Cotton Paper', kind: 'natural', base: '#faf4e8' },
  construction: { name: 'Construction Paper', kind: 'tinted' },
  watercolor: { name: 'Watercolor Paper', kind: 'natural', base: '#f6f1e6' },
  canvas: { name: 'Paint Canvas', kind: 'natural', base: '#f0e7d4' },
  marble: { name: 'Marble', kind: 'tinted' },
  wood: { name: 'Wood', kind: 'natural', base: '#e9d3b1' },
  mountains: { name: 'Mountains', kind: 'scenery', base: '#dce6eb' },
  oceans: { name: 'Oceans', kind: 'scenery', base: '#d4e9f2' },
  aqua: { name: 'Aqua', kind: 'scenery', base: '#cdebe8', position: '81% 60%' },
};

const asset = id => 'assets/backgrounds/' + id + '.webp';
export const wallpaperAssets = Object.keys(textures).filter(id => id !== 'plain').map(asset);

function readSelection() {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey));
    return stored && Object.hasOwn(colors, stored.color) && Object.hasOwn(textures, stored.texture)
      ? { color: stored.color, texture: stored.texture }
      : null;
  } catch {
    return null;
  }
}

function paintBackground(element, selection) {
  if (!selection) {
    delete element.dataset.appBackground;
    return;
  }
  const { kind, base, position } = textures[selection.texture];
  element.dataset.appBackground = kind;
  element.style.setProperty('--app-bg-color', base ?? colors[selection.color][1]);
  element.style.setProperty('--app-bg-image', selection.texture === 'plain' ? 'none' : 'url("' + asset(selection.texture) + '")');
  element.style.setProperty('--app-bg-position', position ?? 'center');
}

function makeChoice(name, value, title, preview) {
  const label = document.createElement('label');
  label.className = 'appearance-choice';
  const input = document.createElement('input');
  input.type = 'radio';
  input.name = name;
  input.value = value;
  const face = document.createElement('span');
  face.className = 'appearance-choice-face';
  const art = document.createElement('span');
  art.className = 'appearance-choice-art';
  art.setAttribute('aria-hidden', 'true');
  preview(art);
  const text = document.createElement('span');
  text.textContent = title;
  face.append(art, text);
  label.append(input, face);
  return label;
}

export function setupAppearance() {
  const settings = document.getElementById('appearance-settings');
  const colorGrid = document.getElementById('appearance-colors');
  const textureGrid = document.getElementById('appearance-textures');
  const sample = document.getElementById('appearance-sample');
  const caption = document.getElementById('appearance-selection');
  const note = document.getElementById('appearance-note');
  const reset = document.getElementById('appearance-reset');
  let selection = readSelection();

  for (const [id, [name, color]] of Object.entries(colors)) {
    colorGrid.append(makeChoice('theme-color', id, name, art => {
      art.style.backgroundColor = color;
    }));
  }
  const samples = new Map();
  for (const [id, texture] of Object.entries(textures)) {
    textureGrid.append(makeChoice('theme-texture', id, texture.name, art => samples.set(id, art)));
  }

  function render() {
    const color = selection?.color ?? 'cream';
    const texture = selection?.texture;
    const finish = textures[texture];
    const activeColor = finish?.kind === 'plain' || finish?.kind === 'tinted' ? color : null;
    paintBackground(document.documentElement, selection);
    paintBackground(sample, selection);
    for (const [id, art] of samples) paintBackground(art, { color, texture: id });
    for (const radio of settings.querySelectorAll('input[type="radio"]')) {
      radio.checked = radio.value === (radio.name === 'theme-color' ? activeColor : texture);
    }
    const colorName = colors[color][0];
    caption.textContent = !texture ? 'Classic background' : texture === 'plain' ? colorName
      : finish.kind === 'tinted' ? colorName + ' ' + finish.name : finish.name;
    reset.disabled = !selection;
  }

  function update(next) {
    selection = next;
    try {
      if (selection) localStorage.setItem(storageKey, JSON.stringify(selection));
      else localStorage.removeItem(storageKey);
      note.textContent = 'Saved in this browser.';
    } catch {
      note.textContent = 'Applied for this visit. Browser storage is unavailable.';
    }
    render();
  }

  settings.addEventListener('change', event => {
    if (event.target.name === 'theme-color') {
      const texture = selection?.texture ?? 'plain';
      const kind = textures[texture].kind;
      update({ color: event.target.value, texture: kind === 'plain' || kind === 'tinted' ? texture : 'plain' });
    }
    if (event.target.name === 'theme-texture') {
      update({ color: selection?.color ?? 'cream', texture: event.target.value });
    }
  });
  reset.addEventListener('click', () => update(null));
  render();
}
