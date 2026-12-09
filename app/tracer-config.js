// Tune these thresholds only after testing on real devices and varied photos.
export const TRACE_MAX_SIDE = 1400;
export const PERSON_THRESHOLD = 0.2;
export const KNIFE_THRESHOLD = 0.3;
export const WELCOME_THRESHOLD = 0.5;
export const TRACE_TIMEOUT_MS = 20000;
export const SCREENS = new Set(['tv', 'laptop', 'cell phone']);
export const WELCOME = new Set(['dog','cat','bird','horse','sheep','cow','elephant','bear','zebra','giraffe','car','bicycle','motorcycle','bus','train','truck','boat','airplane','teddy bear','kite','frisbee','sports ball','skateboard','potted plant','banana','apple','orange','broccoli','carrot','sandwich','pizza','donut','cake','hot dog','chair','couch','bench','umbrella','clock','vase','book','bowl','cup']);
export function evaluateDetections(detections) {
  const objects = [];
  for (const d of detections ?? []) for (const c of d.categories ?? []) {
    const label = (c.categoryName ?? '').toLowerCase();
    const score = Number(c.score);
    if (!Number.isFinite(score)) continue;
    if (label === 'person' && score >= PERSON_THRESHOLD) return {status:'person'};
    if (label === 'knife' && score >= KNIFE_THRESHOLD) return {status:'refused'};
    if (score >= PERSON_THRESHOLD) objects.push({ label, score, area: Math.max(0, d.boundingBox?.width ?? 0) * Math.max(0, d.boundingBox?.height ?? 0) });
  }
  objects.sort((a,b) => b.area-a.area || b.score-a.score);
  if (objects.length && SCREENS.has(objects[0].label)) return {status:'refused'};
  const subject = objects.find(x => x.score >= WELCOME_THRESHOLD && WELCOME.has(x.label));
  return subject ? { status:'welcome', subject:subject.label } : {status:'refused'};
}
