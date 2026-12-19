import { connectSpectrum } from './spectrum.js';

const modeIcons = {
  neon: '<path d="M14 2 4 14h7l-1 8 10-12h-7z"/>',
  fill: '<path d="m5 12 7-7 6 6-7 7zM9 3l5 5m4 8c0 1-2 3-2 4a2 2 0 0 0 4 0c0-1-2-3-2-4Z"/>',
  draw: '<path d="m4 20 1-5L16 4l4 4L9 19zM14 6l4 4"/>',
  highlight: '<path d="m8 13 8-9 5 5-9 8-2 1-3-3zM7 16l-3 3 2 1 3-3M3 22h16"/>',
};

function connectTools(studio, option, onTool) {
  const group = studio.querySelector('[data-mini-group="' + option + '"]');
  const choices = [...studio.querySelectorAll('[data-studio-' + option + ']')].map(button => {
    const value = button.getAttribute('data-studio-' + option);
    const name = button.getAttribute('aria-label') || button.textContent.trim();
    const mini = document.createElement('button');
    mini.type = 'button';
    mini.setAttribute('data-mini-' + option, value);
    mini.title = name;
    mini.setAttribute('aria-label', name);
    if (option === 'brush') {
      const image = document.createElement('img');
      image.alt = '';
      image.src = 'assets/studio-' + value + '.webp';
      mini.append(image);
    } else {
      mini.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24">' + modeIcons[value] + '</svg>';
      button.prepend(mini.firstElementChild.cloneNode(true));
    }
    group.append(mini);
    return { button, mini, value };
  });
  function select(selected) {
    if (onTool(option, selected.value) === false) return;
    for (const choice of choices) {
      const pressed = String(choice === selected);
      choice.button.setAttribute('aria-pressed', pressed);
      choice.mini.setAttribute('aria-pressed', pressed);
    }
  }
  select(choices.find(choice => choice.button.getAttribute('aria-pressed') === 'true') ?? choices[0]);
  for (const choice of choices) {
    choice.button.addEventListener('click', () => select(choice));
    choice.mini.addEventListener('click', () => select(choice));
  }
  return value => select(choices.find(choice => choice.value === value));
}

export function createFullScreenStudio(studio, { onColor, onTool, finishStroke }) {
  const layout = studio.querySelector('.studio-layout');
  const enter = studio.querySelector('#studio-fullscreen');
  const controls = studio.querySelector('#studio-focus-controls');
  const exits = controls.querySelectorAll('[data-exit-fullscreen]');
  const spectrumInput = controls.querySelector('#studio-spectrum');
  const toggle = controls.querySelector('#studio-mini-toggle');
  const menu = controls.querySelector('#studio-mini-menu');
  const inverted = studio.querySelector('#studio-inverted');
  const headerActions = studio.querySelector('.studio-header-actions');
  const palettes = studio.querySelector('#studio-palettes');
  const paletteHome = palettes.parentElement;
  const paletteDrawer = menu.querySelector('#studio-mini-palettes');
  const paletteSlot = paletteDrawer.querySelector('.studio-section-content');
  const foilPack = studio.querySelector('[data-foil-pack]');
  const foilHome = foilPack.parentElement;
  const setBrush = connectTools(studio, 'brush', onTool);
  const setMode = connectTools(studio, 'mode', onTool);
  let active = false;
  let nativeActive = false;
  const setColor = connectSpectrum(spectrumInput, onColor);

  function showMenu(open) {
    if (!open) paletteDrawer.open = false;
    menu.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.title = open ? 'Hide drawing tools' : 'Show drawing tools';
    toggle.setAttribute('aria-label', toggle.title);
  }

  function leave(restoreFocus = true) {
    if (!active) return;
    finishStroke();
    active = false;
    showMenu(false);
    headerActions.before(inverted);
    paletteHome.prepend(palettes);
    foilHome.append(foilPack);
    studio.classList.remove('is-immersive');
    controls.hidden = true;
    if (document.fullscreenElement === layout) document.exitFullscreen().catch(() => {});
    if (restoreFocus && studio.open) enter.focus({ preventScroll: true });
  }

  enter.addEventListener('click', async () => {
    if (active) return;
    finishStroke();
    active = true;
    // Move the existing controls so the selected palette, hex input and mixed pigments travel together.
    paletteSlot.append(palettes);
    paletteDrawer.before(foilPack);
    menu.prepend(inverted);
    studio.classList.add('is-immersive');
    controls.hidden = false;
    spectrumInput.focus({ preventScroll: true });
    if (document.fullscreenEnabled && layout.requestFullscreen) {
      try {
        await layout.requestFullscreen();
        if (!active && document.fullscreenElement === layout) await document.exitFullscreen();
      } catch {
        // The same drawing layout fills the browser viewport when native fullscreen is unavailable.
      }
    }
  });
  document.addEventListener('fullscreenchange', () => {
    const wasNative = nativeActive;
    nativeActive = document.fullscreenElement === layout;
    if (wasNative && !nativeActive) leave();
  });
  toggle.addEventListener('click', () => showMenu(menu.hidden));
  for (const exit of exits) exit.addEventListener('click', () => leave());
  return { setColor, setBrush, setMode, leave, isActive: () => active };
}
