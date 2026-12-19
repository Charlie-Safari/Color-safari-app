import { TRACE_MAX_SIDE, TRACE_TIMEOUT_MS } from './tracer-config.js';
import { recognizeOfficialOriginal } from './official-source-check.js';

// OpenCV is served by this app and image pixels stay in memory.
let cvPromise;
function openCV() {
  if (!cvPromise) cvPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const timer = setTimeout(() => reject(new Error('unavailable')), TRACE_TIMEOUT_MS);
    script.src = '/assets/tracer/opencv.js';
    script.onload = () => {
      try {
        const cv = window.cv;
        const ready = value => {
          if (!value?.Mat) { clearTimeout(timer); reject(new Error('unavailable')); return; }
          clearTimeout(timer);
          // The Emscripten module is thenable and resolves to itself. Wrapping it
          // prevents Promise resolution from recursively assimilating it.
          resolve({ cv: value });
        };
        if (cv?.Mat) ready(cv);
        else if (typeof cv?.then === 'function') cv.then(ready);
        else throw new Error('unavailable');
      } catch { clearTimeout(timer); reject(new Error('unavailable')); }
    };
    script.onerror = () => { clearTimeout(timer); reject(new Error('unavailable')); };
    document.head.append(script);
  }).catch(error => { cvPromise = undefined; throw error; });
  return cvPromise;
}

function trace(cv, canvas, strength) {
  const allocations = [];
  const own = value => { allocations.push(value); return value; };
  try {
    const src = own(cv.imread(canvas));
    const gray = own(new cv.Mat()), smooth = own(new cv.Mat()), edges = own(new cv.Mat());
    const closed = own(new cv.Mat()), thick = own(new cv.Mat()), filtered = own(new cv.Mat());
    cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
    cv.bilateralFilter(gray, smooth, 7, 48, 48, cv.BORDER_DEFAULT);
    const threshold = Math.round(160 - Number(strength) * 1.15);
    cv.Canny(smooth, edges, threshold * .45, threshold);
    const kernel = own(cv.getStructuringElement(cv.MORPH_ELLIPSE, new cv.Size(3,3)));
    cv.morphologyEx(edges, closed, cv.MORPH_CLOSE, kernel);
    const labels = own(new cv.Mat()), stats = own(new cv.Mat()), centers = own(new cv.Mat());
    const n = cv.connectedComponentsWithStats(closed, labels, stats, centers, 8, cv.CV_32S);
    const min = Math.max(5, Math.round(32 - Number(strength) * .27));
    const kept = new Uint8Array(n);
    for (let i=1;i<n;i++) if (stats.intAt(i, cv.CC_STAT_AREA) >= min) kept[i] = 1;
    filtered.create(closed.rows, closed.cols, cv.CV_8UC1);
    for (let i=0;i<labels.data32S.length;i++) filtered.data[i] = kept[labels.data32S[i]] ? 255 : 0;
    cv.dilate(filtered, thick, kernel);
    const inverse = own(new cv.Mat());
    cv.bitwise_not(thick, inverse);
    const output = document.createElement('canvas');
    output.width = canvas.width; output.height = canvas.height;
    cv.imshow(output, inverse);
    return output;
  } finally { for (const value of allocations.reverse()) value.delete(); }
}

export function openPhotoTracer({ file, onTrace, onClose, onOfficialPage }) {
  let sourceFile = file, source, output, cancelled = false, busy = false;
  file = null;
  const dialog = document.createElement('dialog');
  dialog.className = 'photo-tracer';
  dialog.setAttribute('aria-labelledby','photo-tracer-title');
  dialog.innerHTML = `<h2 id="photo-tracer-title">Photo tracer</h2>
    <p role="status" id="photo-tracer-status">Drawing your lines…</p>
    <canvas id="photo-tracer-preview" hidden></canvas>
    <label id="photo-tracer-controls" hidden>Fewer lines <input type="range" min="0" max="100" value="50"> More lines</label>
    <div class="photo-tracer-actions"><button type="button" id="photo-tracer-cancel">Close</button>
    <button type="button" id="photo-tracer-use" disabled>Open in Draw</button></div>`;
  document.body.append(dialog);
  const status = dialog.querySelector('#photo-tracer-status'), preview = dialog.querySelector('canvas');
  const controls = dialog.querySelector('#photo-tracer-controls'), slider = dialog.querySelector('input');
  const use = dialog.querySelector('#photo-tracer-use');
  function wipe(canvas) { if (canvas) {canvas.getContext('2d')?.clearRect(0,0,canvas.width,canvas.height);canvas.width=canvas.height=0;} }
  function close() {
    if (cancelled) return;
    cancelled=true; sourceFile=null;
    wipe(source); wipe(output); wipe(preview); source=output=null;
    if (dialog.open) dialog.close();
    dialog.remove();
    onClose?.();
  }
  dialog.querySelector('#photo-tracer-cancel').onclick=close;
  dialog.addEventListener('cancel', event => {event.preventDefault();close();});
  slider.addEventListener('input', () => { if (!busy) void redraw(); });
  async function redraw() {
    if (cancelled || !source || busy) return;
    busy=true; use.disabled=true;
    try {
      const { cv } = await openCV();
      if (cancelled) return;
      wipe(output);
      output=trace(cv, source, slider.value);
      preview.width=output.width;preview.height=output.height;
      preview.getContext('2d').drawImage(output,0,0);
      preview.hidden=false; controls.hidden=false; use.disabled=false;
      status.textContent='Your lines are ready.';
    } catch (error) {
      if (cancelled) return;
      status.textContent='Couldn’t trace that picture. Please try another image.';
      wipe(source); wipe(output); wipe(preview);
      source=output=null; preview.hidden=true; controls.hidden=true; use.disabled=true;
    } finally {busy=false;}
  }
  use.addEventListener('click', async () => {
    if (!output || busy || cancelled) return;
    busy=true;use.disabled=true;
    try {
      if (cancelled) throw new Error('closed');
      const data=output.toDataURL('image/png');
      const w=output.width,h=output.height;
      const accepted = await onTrace({image:data,width:w,height:h,release:close});
      if (accepted === false) throw new Error('closed');
      close();
    } catch { if (!cancelled) {wipe(source);wipe(output);wipe(preview);source=output=null;preview.hidden=true;controls.hidden=true;status.textContent='The tracer’s helpers are napping. Please try again in a little while.';use.disabled=true;} }
    finally {busy=false;}
  });
  dialog.showModal();
  void (async () => {
    let bitmap;
    try {
      if (cancelled) throw new Error('closed');
      const official = await recognizeOfficialOriginal(sourceFile);
      if (cancelled) return;
      if (official) {
        if (onOfficialPage) { close(); onOfficialPage(official); }
        else status.textContent = 'This is an official Color Safari page. Open it from the catalog to color it.';
        return;
      }
      bitmap=await createImageBitmap(sourceFile);sourceFile=null;
      if (cancelled) return;
      const scale=Math.min(1,TRACE_MAX_SIDE/Math.max(bitmap.width,bitmap.height));
      source=document.createElement('canvas');source.width=Math.max(1,Math.round(bitmap.width*scale));source.height=Math.max(1,Math.round(bitmap.height*scale));
      source.getContext('2d').drawImage(bitmap,0,0,source.width,source.height);bitmap.close();bitmap=null;
      status.textContent='Drawing your lines…';
      await redraw();
    } catch { if (!cancelled) {status.textContent='The tracer’s helpers are napping. Please try again in a little while.';wipe(source);source=null;} }
    finally {bitmap?.close();sourceFile=null;}
  })();
  return { close };
}
