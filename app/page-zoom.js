// Canvas, guide picker and reference are coincident, borderless hit surfaces.
export function pagePosition(event, canvas) {
  // Use the browser's hit on the current surface. Local offsets already account
  // for ancestor transforms and do not depend on the fullscreen viewport origin.
  if (event.eventPhase !== Event.NONE && (event.target === canvas ||
      event.target === canvas.parentElement || event.target?.classList?.contains('guide-reference'))) {
    const size = getComputedStyle(canvas);
    return { x: event.offsetX / parseFloat(size.width), y: event.offsetY / parseFloat(size.height) };
  }
  // Coalesced pen samples have no dispatched target. Their client coordinates
  // share a coordinate system with the current painted rectangle.
  const rect = canvas.getBoundingClientRect();
  return { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height };
}

// View coordinates are fractions of the fitted page, so rotation and full screen
// preserve the same part of the artwork without resizing the drawing bitmap.
export function createPageZoom(viewport, { canZoom, cancelInput }) {
  const studio = viewport.closest('dialog');
  const page = viewport.querySelector('.guide-canvas-wrap');
  const buttons = studio.querySelectorAll('[data-page-zoom]');
  const fit = studio.querySelector('#studio-zoom-fit');
  const touches = new Map();
  const maxScale = 6;
  let scale = 1;
  let x = 0;
  let y = 0;
  let pinch;
  let suppressTouches = false;
  let pen;
  let spaceHeld = false;
  let spaceDragged = false;
  let drag;
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

  function updateControls() {
    const percentage = Math.round(scale * 100) + '%';
    if (fit.textContent !== percentage) {
      fit.textContent = percentage;
      fit.setAttribute('aria-label', 'Zoom ' + percentage + '. Fit page');
    }
    fit.disabled = !canZoom() || scale === 1;
    for (const button of buttons) {
      const atLimit = button.dataset.pageZoom === 'in' ? scale >= maxScale : scale <= 1;
      button.disabled = !canZoom() || atLimit;
    }
  }

  function translate(nextX, nextY) {
    x = clamp(nextX, 1 - scale, 0);
    y = clamp(nextY, 1 - scale, 0);
    page.style.transform = scale === 1 ? '' : `translate(${x * 100}%, ${y * 100}%) scale(${scale})`;
  }

  function place(nextScale, anchorX, anchorY, centerX, centerY) {
    scale = clamp(nextScale, 1, maxScale);
    translate(centerX - anchorX * scale, centerY - anchorY * scale);
    updateControls();
  }

  function zoomAt(factor, cx, cy) {
    place(scale * factor, (cx - x) / scale, (cy - y) / scale, cx, cy);
  }

  fit.addEventListener('click', () => {
    if (canZoom() && !touches.size && pen === undefined && !drag) place(1, 0, 0, 0, 0);
  });

  for (const button of buttons) {
    button.addEventListener('click', () => {
      if (canZoom() && !touches.size && pen === undefined && !drag) {
        zoomAt(button.dataset.pageZoom === 'in' ? 1.5 : 1 / 1.5, .5, .5);
      }
    });
  }

  function geometry() {
    const [a, b] = touches.values();
    const box = viewport.getBoundingClientRect();
    return {
      cx: ((a.x + b.x) / 2 - box.left) / box.width,
      cy: ((a.y + b.y) / 2 - box.top) / box.height,
      distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
    };
  }

  function startPinch() {
    const { cx, cy, distance } = geometry();
    pinch = { anchorX: (cx - x) / scale, anchorY: (cy - y) / scale, distance, scale };
  }

  function captureTouches() {
    for (const id of touches.keys()) viewport.setPointerCapture(id);
  }

  function consume(event) {
    if (event.cancelable) event.preventDefault();
    event.stopPropagation();
  }

  function endDrag() {
    if (!drag) return;
    const { id } = drag;
    drag = undefined;
    viewport.classList.remove('is-panning');
    if (viewport.hasPointerCapture(id)) viewport.releasePointerCapture(id);
  }

  function releaseSpace() {
    endDrag();
    spaceHeld = spaceDragged = false;
    viewport.classList.remove('pan-ready');
  }

  document.addEventListener('keydown', event => {
    if (event.code !== 'Space' || event.altKey || event.ctrlKey || event.metaKey || !canZoom()) return;
    // Clicking the canvas or reaching a disabled zoom limit can leave focus on the body.
    if (!studio.open || (event.target !== document.body && !studio.contains(event.target))) return;
    // Keep text entry and native Space activation of buttons available.
    if (event.target.isContentEditable || event.target.closest('textarea, select, input:not([type="range"])')) return;
    spaceHeld = true;
    viewport.classList.add('pan-ready');
    if (spaceDragged || !event.target.closest('button, summary, input, a[href]')) event.preventDefault();
  });
  window.addEventListener('keyup', event => {
    if (event.code !== 'Space' || !spaceHeld) return;
    if (spaceDragged) event.preventDefault();
    releaseSpace();
  }, true);
  window.addEventListener('blur', releaseSpace);
  studio.addEventListener('close', releaseSpace);

  viewport.addEventListener('pointerdown', event => {
    if (!canZoom(event.pointerType !== 'mouse')) return;
    if (event.pointerType === 'mouse' && spaceHeld && event.button === 0 && !touches.size && pen === undefined) {
      const { width, height } = viewport.getBoundingClientRect();
      drag = { id: event.pointerId, clientX: event.clientX, clientY: event.clientY, x, y, width, height };
      spaceDragged = true;
      viewport.setPointerCapture(event.pointerId);
      viewport.classList.add('is-panning');
      consume(event);
      return;
    }
    if (event.pointerType === 'pen') {
      pen = event.pointerId;
      if (touches.size) {
        cancelInput(true);
        captureTouches();
        suppressTouches = true;
        pinch = undefined;
      }
      return;
    }
    if (event.pointerType !== 'touch') return;
    touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pen !== undefined) suppressTouches = true;
    if (touches.size === 2 && pen === undefined) {
      cancelInput(true);
      suppressTouches = true;
      startPinch();
    }
    if (suppressTouches) {
      captureTouches();
      consume(event);
    }
  }, true);

  viewport.addEventListener('pointermove', event => {
    if (drag && event.pointerId === drag.id) {
      translate(drag.x + (event.clientX - drag.clientX) / drag.width, drag.y + (event.clientY - drag.clientY) / drag.height);
      consume(event);
      return;
    }
    if (!touches.has(event.pointerId)) return;
    touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pinch) {
      const { cx, cy, distance } = geometry();
      place(pinch.scale * distance / pinch.distance, pinch.anchorX, pinch.anchorY, cx, cy);
    }
    if (suppressTouches) consume(event);
  }, true);

  function lift(event) {
    if (drag && event.pointerId === drag.id) {
      endDrag();
      consume(event);
      return;
    }
    if (event.pointerId === pen) pen = undefined;
    if (!touches.delete(event.pointerId)) return;
    if (suppressTouches) consume(event);
    if (pinch && touches.size >= 2) startPinch();
    else pinch = undefined;
    if (!touches.size) suppressTouches = false;
  }
  viewport.addEventListener('pointerup', lift, true);
  viewport.addEventListener('pointercancel', lift, true);
  viewport.addEventListener('lostpointercapture', event => {
    // The guide picker captures on the page; a pinch captures on the viewport.
    // Both transfers keep the contact active.
    if (!viewport.hasPointerCapture(event.pointerId) && !page.hasPointerCapture(event.pointerId)) lift(event);
  }, true);

  // Trackpad pinches arrive as finer, Ctrl-modified wheel deltas.
  viewport.addEventListener('wheel', event => {
    if (!canZoom() || touches.size || pen !== undefined || drag || !event.deltaY) return;
    event.preventDefault();
    const box = viewport.getBoundingClientRect();
    const cx = (event.clientX - box.left) / box.width;
    const cy = (event.clientY - box.top) / box.height;
    const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16
      : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? box.height : 1;
    zoomAt(Math.exp(-event.deltaY * unit * (event.ctrlKey ? .01 : .002)), cx, cy);
  }, { passive: false });

  function interruptGesture() {
    releaseSpace();
    cancelInput(false);
    for (const id of touches.keys()) {
      if (viewport.hasPointerCapture(id)) viewport.releasePointerCapture(id);
    }
    touches.clear();
    pinch = undefined;
    pen = undefined;
    suppressTouches = false;
  }

  const orientation = matchMedia('(orientation: landscape)');
  orientation.addEventListener('change', interruptGesture);
  new ResizeObserver(interruptGesture).observe(viewport);

  return {
    updateControls,
    reset() {
      interruptGesture();
      place(1, 0, 0, 0, 0);
    },
  };
}
