const maximumAge = 120;
const degreesPerYear = 13;

export function createAgeDial(onChange) {
  const get = id => document.getElementById(id);
  const output = get('age');
  const dial = get('age-dial');
  const rim = get('age-rim');
  const sketch = get('age-sketch');
  const previous = get('age-previous');
  const following = get('age-following');
  const ticks = [];
  let age = null;
  let locked = false;
  let drag;
  let wheelTravel = 0;

  for (let offset = -3; offset <= 3; offset += 1) {
    const tick = document.createElement('span');
    const angle = offset * 0.32;
    tick.style.left = `${50 - 39 * Math.cos(angle)}%`;
    tick.style.top = `${50 + 39 * Math.sin(angle)}%`;
    rim.append(tick);
    ticks.push({ tick, offset });
  }

  function render() {
    sketch.hidden = age === null;
    output.textContent = age === null ? '–' : (age === maximumAge ? '120+' : String(age));
    previous.disabled = locked || age === 0;
    following.disabled = locked || age === maximumAge;
    if (age !== null) {
      const scale = .26 + .62 * Math.min(age, 18) / 18 + .12 * Math.max(0, age - 18) / 102;
      sketch.style.setProperty('--figure-scale', scale.toFixed(3));
    }
    for (const { tick, offset } of ticks) {
      const value = (age ?? 0) + offset;
      tick.hidden = value < 0 || value > maximumAge;
      tick.textContent = value === maximumAge ? '120+' : String(value);
      tick.classList.toggle('age-rim-current', age !== null && offset === 0);
    }
  }

  function step(change) {
    if (locked) return;
    const value = age === null && Math.abs(change) === 1 ? 0 : (age ?? 0) + change;
    age = Math.max(0, Math.min(maximumAge, value));
    render();
    onChange();
  }

  function angleAt(event) {
    const { left, top, width, height } = dial.getBoundingClientRect();
    return Math.atan2(event.clientY - top - height / 2, event.clientX - left - width / 2) * 180 / Math.PI;
  }

  previous.addEventListener('click', () => step(-1));
  following.addEventListener('click', () => step(1));
  dial.addEventListener('keydown', event => {
    const changes = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 };
    const change = changes[event.key];
    if (!change || locked) return;
    event.preventDefault();
    step(change);
  });
  dial.addEventListener('wheel', event => {
    if (locked || event.ctrlKey) return;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 20 : event.deltaMode === 2 ? 80 : 1;
    wheelTravel += (event.deltaY || event.deltaX) * unit;
    const steps = Math.trunc(wheelTravel / 38);
    if (steps) {
      step(steps);
      wheelTravel -= steps * 38;
    }
  }, { passive: false });

  dial.addEventListener('pointerdown', event => {
    if (locked || drag || event.button !== 0) return;
    event.preventDefault();
    dial.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, angle: angleAt(event), traveled: 0 };
  });
  dial.addEventListener('pointermove', event => {
    if (locked || drag?.id !== event.pointerId) return;
    const angle = angleAt(event);
    drag.traveled += (angle - drag.angle + 540) % 360 - 180;
    drag.angle = angle;
    const steps = Math.trunc(drag.traveled / degreesPerYear);
    if (steps) {
      step(steps);
      drag.traveled -= steps * degreesPerYear;
    }
  });
  dial.addEventListener('lostpointercapture', event => {
    if (drag?.id === event.pointerId) drag = undefined;
  });

  render();

  return {
    read: () => age,
    focus: () => dial.focus(),
    reset() {
      age = null;
      wheelTravel = 0;
      render();
    },
    setLocked(value) {
      locked = value;
      dial.setAttribute('aria-disabled', String(value));
      render();
    },
  };
}
