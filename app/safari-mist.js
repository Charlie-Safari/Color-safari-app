// A single active spot across every gallery card and purchase dialog.
let active;

export function clearMistSpot(within) {
  if (!active || (within && !within.contains(active.button))) return;
  const { button, image, timer } = active;
  active = undefined;
  clearTimeout(timer);
  image.onload = image.onerror = null;
  image.removeAttribute('src');
  image.remove();
  button.classList.remove('mist-waiting', 'mist-open', 'mist-error');
}

function reveal(button, key, x, y) {
  clearMistSpot();
  button.style.setProperty('--peek-x', x / 10 + '%');
  button.style.setProperty('--peek-y', y / 10 + '%');
  button.classList.add('mist-waiting');
  const image = new Image();
  image.className = 'mist-spot';
  image.alt = '';
  image.draggable = false;
  const request = { button, image };
  active = request;
  image.onload = () => {
    if (active !== request) return;
    clearTimeout(request.timer);
    if (!button.isConnected || document.hidden) return clearMistSpot();
    button.classList.replace('mist-waiting', 'mist-open');
    button.append(image);
    request.timer = setTimeout(clearMistSpot, 2000);
  };
  image.onerror = () => {
    if (active !== request) return;
    clearTimeout(request.timer);
    image.onerror = image.onload = null;
    image.removeAttribute('src');
    button.classList.replace('mist-waiting', 'mist-error');
    request.timer = setTimeout(clearMistSpot, 2000);
  };
  request.timer = setTimeout(image.onerror, 8000);
  image.src = '/api/safari-mist?' + new URLSearchParams({ key, x, y });
}

// The backing image is already blurred. Only a thumbnail fragment loads on tap.
export function mistPreview(page, key) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'safari-mist';
  button.setAttribute('aria-label', 'Peek at ' + page.title + ' for two seconds. Use arrow keys to move the spot.');
  button.style.setProperty('--peek-aspect', page.width / page.height);
  button.style.setProperty('--peek-size', 36 * Math.min(1, page.height / page.width) + '%');
  const base = new Image(page.width, page.height);
  base.className = 'mist-base';
  base.alt = '';
  base.draggable = false;
  base.src = page.thumbnail;
  const hint = document.createElement('span');
  hint.className = 'mist-label';
  hint.setAttribute('aria-hidden', 'true');
  hint.textContent = 'Peek';
  button.append(base, hint);

  let x = 500, y = 500;
  const clamp = n => Math.min(1000, Math.max(0, Math.round(n)));
  button.addEventListener('click', event => {
    if (event.detail) {
      const bounds = button.getBoundingClientRect();
      x = clamp(1000 * (event.clientX - bounds.left) / bounds.width);
      y = clamp(1000 * (event.clientY - bounds.top) / bounds.height);
    }
    reveal(button, key, x, y);
  });
  button.addEventListener('keydown', event => {
    const delta = { ArrowLeft: [-125, 0], ArrowRight: [125, 0], ArrowUp: [0, -125], ArrowDown: [0, 125] }[event.key];
    if (!delta) return;
    event.preventDefault();
    if (event.repeat) return;
    x = clamp(x + delta[0]);
    y = clamp(y + delta[1]);
    reveal(button, key, x, y);
  });
  return button;
}

document.addEventListener('visibilitychange', () => { if (document.hidden) clearMistSpot(); });
window.addEventListener('pagehide', () => clearMistSpot());
