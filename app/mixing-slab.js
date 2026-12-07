const pigments = [
  ['Red', '#d74449'], ['Yellow', '#f5cd37'], ['Blue', '#3868ac'],
  ['Black', '#000000'], ['White', '#ffffff'],
];

// An artist's red-yellow-blue wheel gives each pair its traditional secondary.
// Equal parts of all three chromatic pigments yield an earthy neutral.
function mixPigments(amounts) {
  const rgb = [0, 0, 0];
  function add(hex, weight) {
    for (let i = 0; i < 3; i++) {
      rgb[i] += Number.parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) * weight;
    }
  }
  const [red, yellow, blue, black, white] = amounts;
  const neutral = Math.min(red, yellow, blue);
  const primaries = [red - neutral, yellow - neutral, blue - neutral];
  add('#74614a', 3 * neutral);
  for (const [first, second, hex] of [[0, 1, '#ed8432'], [1, 2, '#549454'], [2, 0, '#89578e']]) {
    const parts = Math.min(primaries[first], primaries[second]);
    add(hex, 2 * parts);
    primaries[first] -= parts;
    primaries[second] -= parts;
  }
  primaries.forEach((amount, index) => add(pigments[index][1], amount));
  add('#ffffff', white);
  const total = red + yellow + blue + black + white;
  return '#' + rgb.map(channel => Math.round(channel / total).toString(16).padStart(2, '0')).join('');
}

export function createMixingSlab(container, { onColor }) {
  container.innerHTML = `
    <div class="mixing-slab">
      <p class="slab-hint">Tap a pigment or drag it onto the slab.</p>
      <div class="slab-pigments" role="group" aria-label="Mixing pigments"></div>
      <div class="slab-surface" role="img" aria-label="Blank mixing slab"></div>
      <div class="slab-actions">
        <button type="button" class="slab-clear" disabled>Clear</button>
        <button type="button" class="slab-use" disabled><i aria-hidden="true"></i>Use mix</button>
      </div>
      <span class="sr-only slab-status" role="status"></span>
    </div>`;
  const tray = container.querySelector('.slab-pigments');
  const slab = container.querySelector('.slab-surface');
  const clearButton = container.querySelector('.slab-clear');
  const useButton = container.querySelector('.slab-use');
  const status = container.querySelector('.slab-status');
  const amounts = pigments.map(() => 0);
  let selectedColor = '';
  let mixedColor = '';
  let drag;

  function setColor(hex) {
    selectedColor = hex.toLowerCase();
    useButton.setAttribute('aria-pressed', String(Boolean(mixedColor) && mixedColor === selectedColor));
  }

  function addDaub(index, position) {
    const [name, hex] = pigments[index];
    amounts[index]++;
    const count = amounts.reduce((sum, amount) => sum + amount, 0);
    const angle = count * 2.4;
    const x = position?.x ?? (50 + 19 * Math.sin(angle));
    const y = position?.y ?? (50 + 20 * Math.cos(angle));
    const mark = document.createElement('i');
    mark.className = 'slab-daub';
    mark.style.setProperty('--pigment', hex);
    mark.style.left = Math.max(2, Math.min(98, x)) + '%';
    mark.style.top = Math.max(5, Math.min(95, y)) + '%';
    mark.style.setProperty('--tilt', (count * 23 % 42 - 21) + 'deg');
    if (slab.childElementCount === 28) slab.firstElementChild.remove();
    slab.append(mark);
    mixedColor = mixPigments(amounts);
    useButton.style.setProperty('--mix', mixedColor);
    useButton.title = 'Use ' + mixedColor.toUpperCase();
    setColor(selectedColor);
    useButton.disabled = clearButton.disabled = false;
    slab.setAttribute('aria-label', 'Mixing slab, ' + count + (count === 1 ? ' daub' : ' daubs'));
    status.textContent = name + ' added. Mixed color ' + mixedColor.toUpperCase() + '.';
  }

  function dropPosition(event) {
    const rect = slab.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    if (x < 0 || x > 1 || y < 0 || y > 1) return null;
    return { x: x * 100, y: y * 100 };
  }

  function finishDrag() {
    if (!drag) return;
    drag.ghost?.remove();
    slab.classList.remove('slab-drop-target');
    if (drag.button.hasPointerCapture(drag.id)) drag.button.releasePointerCapture(drag.id);
    drag = undefined;
  }

  pigments.forEach(([name, hex], index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'slab-pigment';
    button.dataset.pigment = name.toLowerCase();
    button.style.setProperty('--pigment', hex);
    button.setAttribute('aria-label', 'Add ' + name.toLowerCase() + ' pigment');
    button.title = name;
    tray.append(button);
    let ignorePointerClick = false;
    button.addEventListener('click', event => {
      if (!ignorePointerClick || event.detail === 0) addDaub(index);
      ignorePointerClick = false;
    });
    button.addEventListener('pointerdown', event => {
      if (drag || !event.isPrimary || event.button !== 0) return;
      ignorePointerClick = false;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, button };
      button.setPointerCapture(drag.id);
    });
    button.addEventListener('pointermove', event => {
      if (!drag || event.pointerId !== drag.id) return;
      if (!drag.ghost) {
        if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 5) return;
        drag.ghost = document.createElement('i');
        drag.ghost.className = 'slab-drag-ghost';
        drag.ghost.style.setProperty('--pigment', hex);
        container.append(drag.ghost);
        ignorePointerClick = true;
      }
      drag.ghost.style.left = event.clientX + 'px';
      drag.ghost.style.top = event.clientY + 'px';
      slab.classList.toggle('slab-drop-target', Boolean(dropPosition(event)));
    });
    button.addEventListener('pointerup', event => {
      if (!drag || event.pointerId !== drag.id) return;
      const position = dropPosition(event);
      if (drag.ghost && position) addDaub(index, position);
      finishDrag();
    });
    for (const type of ['pointercancel', 'lostpointercapture']) {
      button.addEventListener(type, event => {
        if (drag?.id === event.pointerId) finishDrag();
      });
    }
  });

  function reset() {
    finishDrag();
    slab.replaceChildren();
    amounts.fill(0);
    mixedColor = '';
    useButton.disabled = clearButton.disabled = true;
    useButton.style.removeProperty('--mix');
    useButton.removeAttribute('title');
    setColor(selectedColor);
    slab.setAttribute('aria-label', 'Blank mixing slab');
    status.textContent = '';
  }
  clearButton.addEventListener('click', () => {
    reset();
    status.textContent = 'Slab cleared.';
  });
  useButton.addEventListener('click', () => {
    if (mixedColor) {
      setColor(mixedColor);
      onColor(mixedColor);
    }
  });
  setColor('');
  return { setColor, reset };
}
