import { pagePosition } from './page-zoom.js';
import { guideColors, pageGuides } from './page-guides.js';

function makeButton(text, className) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.textContent = text;
  return button;
}

export function createDrawingGuides(studio, { onColor, finishStroke }) {
  const rail = studio.querySelector('#studio-guides');
  const guideTab = studio.querySelector('[data-panel-choice="guides"]');
  const mini = studio.querySelector('#studio-mini-guides');
  const canvas = studio.querySelector('#studio-canvas');
  const wrap = canvas.parentElement;
  const overlay = document.createElement('div');
  overlay.className = 'guide-overlay';
  overlay.setAttribute('aria-hidden', 'true');
  const readout = document.createElement('span');
  readout.className = 'guide-readout';
  readout.hidden = true;
  wrap.append(overlay);
  wrap.parentElement.append(readout);

  const reference = document.createElement('img');
  reference.className = 'guide-reference';
  reference.alt = 'Full-color reference for this page';
  reference.draggable = false;
  reference.hidden = true;
  wrap.insertBefore(reference, overlay);

  let page;
  let color = '';
  let useReference = false;
  let useNumbers = false;
  let indexPixels;
  let mapRequest = 0;
  let loadingMap;
  let picking = false;
  let pickPointer;
  let lastPoint;
  let lastNumber = 0;
  let resizeFrame;
  const controls = [];
  const keys = [];
  const pickButtons = [];
  const swatches = new Map();
  const markers = [];

  for (const host of [rail, mini]) {
    const toggles = document.createElement('div');
    toggles.className = 'guide-toggles';
    toggles.setAttribute('role', 'group');
    toggles.setAttribute('aria-label', 'Drawing guides');
    for (const [type, label] of [['reference', 'Reference'], ['numbers', 'Color by number']]) {
      const button = makeButton(label, 'guide-toggle');
      button.dataset.guideToggle = type;
      button.setAttribute('role', 'switch');
      button.addEventListener('click', () => {
        if (!page) return;
        if (type === 'reference') {
          finishStroke();
          clearReadout();
          useReference = !useReference;
        } else useNumbers = !useNumbers;
        updateControls();
      });
      toggles.append(button);
      controls.push(button);
    }
    const key = document.createElement('div');
    key.className = 'guide-key';
    key.setAttribute('role', 'group');
    key.setAttribute('aria-label', 'Numbered colors');
    guideColors.forEach(({ hex, name }, index) => {
      const number = index + 1;
      const swatch = makeButton(String(number), 'guide-swatch');
      swatch.dataset.guideColor = String(number);
      swatch.title = number + ' · ' + name;
      swatch.setAttribute('aria-label', number + ', ' + name);
      swatch.setAttribute('aria-pressed', 'false');
      swatch.style.setProperty('--guide-color', hex);
      swatch.addEventListener('click', () => {
        setPicking(false);
        onColor(hex);
      });
      const value = hex.toLowerCase();
      if (!swatches.has(value)) swatches.set(value, []);
      swatches.get(value).push(swatch);
      key.append(swatch);
    });
    const pick = makeButton('Pick number', 'guide-pick');
    pick.setAttribute('aria-label', 'Pick a number from the page');
    pick.title = 'Pick a number from the page';
    pick.dataset.guidePick = '';
    pick.addEventListener('click', () => setPicking(!picking));
    pickButtons.push(pick);
    key.append(pick);
    keys.push(key);
    host.append(toggles, key);
  }

  function clearReadout() {
    lastPoint = undefined;
    lastNumber = 0;
    readout.hidden = true;
  }

  function showNumberAtPoint() {
    if (!indexPixels || !lastPoint || !useNumbers) return;
    const { x, y } = lastPoint;
    const i = Math.floor(y * page.height) * page.width + Math.floor(x * page.width);
    const number = indexPixels[4 * i];
    const pigment = guideColors[number - 1];
    if (!pigment) {
      readout.hidden = true;
      lastNumber = 0;
      return;
    }
    if (number !== lastNumber) {
      readout.textContent = 'Here · ' + number + ' · ' + pigment.name;
      readout.style.setProperty('--guide-color', pigment.hex);
      lastNumber = number;
    }
    readout.classList.toggle('guide-readout-top', y > .7 && x < .55);
    readout.hidden = false;
    return pigment;
  }

  async function loadIndexMap() {
    const target = page;
    if (loadingMap === target) return;
    loadingMap = target;
    const request = ++mapRequest;
    const image = new Image();
    image.src = target.map;
    try {
      await image.decode();
      if (request !== mapRequest || target !== page || !useNumbers) return;
      if (image.naturalWidth !== target.width || image.naturalHeight !== target.height) return;
      const lookupCanvas = document.createElement('canvas');
      lookupCanvas.width = target.width;
      lookupCanvas.height = target.height;
      const context = lookupCanvas.getContext('2d', { willReadFrequently: true });
      context.drawImage(image, 0, 0);
      indexPixels = context.getImageData(0, 0, target.width, target.height).data;
      updatePickButtons();
      showNumberAtPoint();
    } catch {
      // Printed markers and the numbered color key also work without the lookup bitmap.
    } finally {
      if (request === mapRequest) loadingMap = undefined;
    }
  }

  function trackPointer(event) {
    if (!page || !useNumbers || !event.isPrimary) return;
    const { x, y } = pagePosition(event, canvas);
    if (!(x >= 0 && y >= 0 && x < 1 && y < 1)) {
      clearReadout();
      return;
    }
    lastPoint = { x, y };
    return showNumberAtPoint();
  }

  function updatePickButtons() {
    for (const button of pickButtons) {
      button.disabled = !page || !useNumbers || !indexPixels;
      button.textContent = picking ? 'Tap a region · Cancel' : 'Pick number';
      button.setAttribute('aria-pressed', String(picking));
    }
  }
  function setPicking(value) {
    picking = Boolean(value && indexPixels && useNumbers);
    if (!picking && pickPointer !== undefined) {
      const id = pickPointer;
      pickPointer = undefined;
      if (wrap.hasPointerCapture(id)) wrap.releasePointerCapture(id);
    }
    updatePickButtons();
  }
  // Intercept this one explicitly armed gesture before the drawing surface receives it.
  wrap.addEventListener('pointerdown', event => {
    if (!picking || (event.target !== canvas && event.target !== reference) || !event.isPrimary || event.button !== 0) return;
    event.stopPropagation();
    event.preventDefault();
    pickPointer = event.pointerId;
    wrap.setPointerCapture(pickPointer);
    trackPointer(event);
  }, true);
  wrap.addEventListener('pointermove', event => {
    if (event.pointerId !== pickPointer) return;
    event.stopPropagation();
    trackPointer(event);
  }, true);
  wrap.addEventListener('pointerup', event => {
    if (event.pointerId !== pickPointer) return;
    event.stopPropagation();
    const pigment = trackPointer(event);
    setPicking(false);
    if (pigment) onColor(pigment.hex);
  }, true);
  for (const type of ['pointercancel', 'lostpointercapture']) {
    wrap.addEventListener(type, event => {
      if (event.pointerId !== pickPointer) return;
      setPicking(false);
      clearReadout();
    });
  }
  wrap.addEventListener('pointerdown', trackPointer, { passive: true });
  wrap.addEventListener('pointermove', trackPointer, { passive: true });
  wrap.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse') clearReadout();
  });
  wrap.addEventListener('pointercancel', clearReadout);

  function layoutMarkers() {
    if (!page || !useNumbers) return;
    const width = overlay.clientWidth;
    const height = overlay.clientHeight;
    if (!width || !height) return;
    const gap = width < 480 ? 18 : 23;
    const occupied = new Map();
    // The largest available label sites come first in the authored page data.
    for (let i = 0; i < markers.length; i++) {
      const [sourceX, sourceY] = page.labels[i];
      const x = sourceX / page.width * width;
      const y = sourceY / page.height * height;
      const col = Math.floor(x / gap);
      const row = Math.floor(y / gap);
      let blocked = false;
      for (let cx = col - 1; cx <= col + 1 && !blocked; cx++) {
        for (let cy = row - 1; cy <= row + 1 && !blocked; cy++) {
          const other = occupied.get(cx + ',' + cy);
          blocked = Boolean(other && Math.abs(x - other.x) < gap && Math.abs(y - other.y) < gap * .82);
        }
      }
      markers[i].hidden = blocked;
      if (!blocked) occupied.set(col + ',' + row, { x, y });
    }
  }
  new ResizeObserver(() => {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(layoutMarkers);
  }).observe(wrap);

  function setMarkers() {
    const fragment = document.createDocumentFragment();
    markers.length = 0;
    if (page) {
      for (const [x, y, number] of page.labels) {
        const marker = document.createElement('span');
        marker.className = 'guide-marker';
        marker.textContent = String(number);
        marker.style.left = (100 * x / page.width) + '%';
        marker.style.top = (100 * y / page.height) + '%';
        fragment.append(marker);
        markers.push(marker);
      }
    }
    overlay.replaceChildren(fragment);
  }

  function updateControls() {
    rail.hidden = mini.hidden = guideTab.hidden = !page;
    for (const toggle of controls) {
      const checked = toggle.dataset.guideToggle === 'reference' ? useReference : useNumbers;
      toggle.setAttribute('aria-checked', String(checked));
    }
    const showReference = Boolean(page && useReference);
    reference.hidden = !showReference;
    wrap.classList.toggle('show-reference', showReference);
    if (showReference && reference.getAttribute('src') !== page.reference) reference.src = page.reference;
    const showNumbers = Boolean(page && useNumbers);
    overlay.hidden = !showNumbers;
    for (const key of keys) key.hidden = !showNumbers;
    if (showNumbers) {
      layoutMarkers();
      if (!indexPixels) void loadIndexMap();
    } else {
      mapRequest++;
      loadingMap = undefined;
      setPicking(false);
      clearReadout();
    }
    updatePickButtons();
  }
  function setPage(url) {
    const next = pageGuides[url];
    if (next !== page) {
      page = next;
      indexPixels = undefined;
      mapRequest++;
      loadingMap = undefined;
      setPicking(false);
      clearReadout();
      setMarkers();
      reference.removeAttribute('src');
    }
    updateControls();
  }
  reference.addEventListener('error', () => {
    if (!page || reference.getAttribute('src') !== page.reference) return;
    reference.removeAttribute('src');
    useReference = false;
    updateControls();
    const status = studio.querySelector('#studio-status');
    status.textContent = 'Reference couldn’t load. Switch it on to try again.';
    status.hidden = false;
  });
  reference.addEventListener('load', () => {
    if (page && !canvas.hidden) studio.querySelector('#studio-status').hidden = true;
  });
  function setColor(hex) {
    const next = hex.toLowerCase();
    if (next === color) return;
    for (const swatch of swatches.get(color) ?? []) swatch.setAttribute('aria-pressed', 'false');
    color = next;
    for (const swatch of swatches.get(color) ?? []) swatch.setAttribute('aria-pressed', 'true');
  }
  function reset() {
    useReference = useNumbers = false;
    setPage(null);
  }
  reset();
  function cancelPick() {
    setPicking(false);
    clearReadout();
  }
  return { setPage, setColor, reset, cancelPick };
}
