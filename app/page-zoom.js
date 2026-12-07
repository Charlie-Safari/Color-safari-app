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
  const page = viewport.querySelector('.guide-canvas-wrap');
  const touches = new Map();
  let scale = 1;
  let x = 0;
  let y = 0;
  let pinch;
  let suppressTouches = false;
  let pen;
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

  function place(nextScale, anchorX, anchorY, centerX, centerY) {
    scale = clamp(nextScale, 1, 6);
    x = clamp(centerX - anchorX * scale, 1 - scale, 0);
    y = clamp(centerY - anchorY * scale, 1 - scale, 0);
    page.style.transform = scale === 1 ? '' : `translate(${x * 100}%, ${y * 100}%) scale(${scale})`;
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

  viewport.addEventListener('pointerdown', event => {
    if (!canZoom()) return;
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
    if (!touches.has(event.pointerId)) return;
    touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pinch) {
      const { cx, cy, distance } = geometry();
      place(pinch.scale * distance / pinch.distance, pinch.anchorX, pinch.anchorY, cx, cy);
    }
    if (suppressTouches) consume(event);
  }, true);

  function lift(event) {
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

  // Chromium and Firefox deliver trackpad pinches as modified wheel events.
  viewport.addEventListener('wheel', event => {
    if (!event.ctrlKey || !canZoom() || touches.size || pen !== undefined) return;
    event.preventDefault();
    const box = viewport.getBoundingClientRect();
    const cx = (event.clientX - box.left) / box.width;
    const cy = (event.clientY - box.top) / box.height;
    place(scale * Math.exp(-event.deltaY * 0.01), (cx - x) / scale, (cy - y) / scale, cx, cy);
  }, { passive: false });

  function interruptGesture() {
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
    reset() {
      interruptGesture();
      place(1, 0, 0, 0, 0);
    },
  };
}
