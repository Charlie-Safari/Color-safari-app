const size = 1254;
const rowSplit = 613;
const pencilHome = [687, 178];
const upperStroke = [[78, 540], [192, 413], [308, 342], [430, 512], [530, 423], [625, 397], [720, 498], [834, 405], [950, 504], [1070, 400], [1185, 457]];
const lowerStroke = [[72, 885], [192, 718], [304, 836], [420, 791], [514, 868], [615, 735], [717, 867], [808, 752], [919, 858], [1025, 773], [1131, 836], [1194, 908]];

// The yellow letter shares its green outline with adjacent letters. This outline
// extracts the original pencil art and also masks its place until it settles.
const pencilOutline = `M 687 178 C 710 176 721 211 731 250 C 738 278 746 302 742 322
  C 736 356 728 394 722 432 C 716 471 710 505 713 524
  C 714 532 717 535 725 538 C 741 543 745 568 736 587
  C 726 609 707 624 679 626 C 646 628 617 615 605 591
  C 592 564 591 528 590 487 C 590 438 593 380 596 338
  C 598 303 598 287 607 270 C 619 245 648 202 672 183
  C 677 180 681 179 687 178 Z`;

const step = (from, to, progress) => from + (to - from) * progress;
const ease = t => t * t * (3 - 2 * t);

function between(from, to, progress) {
  return [step(from[0], to[0], progress), step(from[1], to[1], progress)];
}

function tracePosition(points, progress) {
  const offset = progress * (points.length - 1);
  const index = Math.min(points.length - 2, Math.floor(offset));
  const t = offset - index;
  return [step(points[index][0], points[index + 1][0], t), step(points[index][1], points[index + 1][1], ease(t))];
}

function frameAt(time) {
  const upperStart = upperStroke[0];
  const upperEnd = upperStroke.at(-1);
  const lowerStart = lowerStroke[0];
  const lowerEnd = lowerStroke.at(-1);
  const drawingAngle = -Math.PI + 0.32;
  const drawingScale = 0.47;

  if (time < 190) {
    const p = ease(time / 190);
    return { tip: between(pencilHome, upperStart, p), scale: step(0.78, drawingScale, p), angle: p * drawingAngle, upper: 0, lower: 0 };
  }
  if (time < 945) {
    const tip = tracePosition(upperStroke, (time - 190) / 755);
    return { tip, scale: drawingScale, angle: drawingAngle, upper: tip[0], lower: 0 };
  }
  if (time < 1150) {
    const p = ease((time - 945) / 205);
    const tip = between(upperEnd, lowerStart, p);
    tip[1] -= 190 * Math.sin(Math.PI * p);
    return { tip, scale: drawingScale, angle: drawingAngle + 0.28 * Math.sin(Math.PI * p), upper: size, lower: 0 };
  }
  if (time < 1820) {
    const tip = tracePosition(lowerStroke, (time - 1150) / 670);
    return { tip, scale: drawingScale, angle: drawingAngle, upper: size, lower: tip[0] };
  }

  const p = ease(Math.min(1, (time - 1820) / 340));
  const tip = between(lowerEnd, pencilHome, p);
  tip[0] += 48 * Math.sin(Math.PI * p);
  return { tip, scale: step(drawingScale, 1, p), angle: step(drawingAngle, -2 * Math.PI, p), upper: size, lower: size };
}

export function playIntro(element, onFinish) {
  const canvas = element.querySelector('canvas');
  const logo = element.querySelector('[data-intro-logo]');
  const skip = element.querySelector('[data-intro-skip]');
  const home = element.querySelector('[data-intro-home]');
  const ctx = canvas.getContext('2d');
  let active = true;
  let frame;
  let loadTimeout;

  function cancel() {
    active = false;
    cancelAnimationFrame(frame);
    clearTimeout(loadTimeout);
    skip.removeEventListener('click', finish);
    home.removeEventListener('click', finish);
  }

  function finish() {
    if (!active) return;
    cancel();
    onFinish();
  }

  skip.addEventListener('click', finish);
  home.addEventListener('click', finish);
  ctx?.clearRect(0, 0, size, size);
  if (!ctx || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    queueMicrotask(finish);
    return cancel;
  }

  const pencil = new Path2D(pencilOutline);
  let start;

  function draw(now) {
    if (!active) return;
    start ??= now;
    const elapsed = now - start;
    ctx.clearRect(0, 0, size, size);

    if (elapsed >= 2160) {
      ctx.drawImage(logo, 0, 0);
    } else {
      const { tip, scale, angle, upper, lower } = frameAt(elapsed);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, upper, rowSplit);
      ctx.rect(0, rowSplit, lower, size - rowSplit);
      ctx.clip();
      ctx.drawImage(logo, 0, 0);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fill(pencil);
      ctx.restore();

      ctx.save();
      ctx.translate(tip[0], tip[1]);
      ctx.rotate(angle);
      ctx.scale(scale, scale);
      ctx.translate(-pencilHome[0], -pencilHome[1]);
      ctx.clip(pencil);
      ctx.drawImage(logo, 0, 0);
      ctx.restore();
    }

    if (elapsed >= 2340) finish();
    else frame = requestAnimationFrame(draw);
  }

  loadTimeout = setTimeout(finish, 750);
  logo.decode().then(() => {
    if (!active) return;
    clearTimeout(loadTimeout);
    frame = requestAnimationFrame(draw);
  }, finish);
  return cancel;
}
