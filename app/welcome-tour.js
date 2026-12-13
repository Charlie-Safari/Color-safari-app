const steps = [
  { target: '[data-destination="profile"]', text: 'Start here! Open Profile to find your welcome gift.' },
  { target: '#exchange-open', panel: 'profile', text: 'Go here next. Open Exchange to find the Wild Card.' },
  { target: '#wild-card-open', panel: 'exchange', text: 'Click the joker card to claim your welcome gift.' },
  { target: '#wild-card-code', panel: 'code', text: 'Enter Safari, then press 🃏 to claim 15 tokens and 2 Royal Coins.' },
  { target: '[data-destination="draw"]', text: 'Time to draw! Open Draw to see where your pages live.' },
  { target: '#current-projects-heading', panel: 'draw', text: 'Current Projects brings your most recent drawings back to the top.' },
  { target: '.blank-launch', panel: 'draw', text: 'Blank Canvas gives you a clean sheet to draw from scratch.' },
  { target: '#draw-upload', panel: 'draw', text: 'Upload your page lets you bring in a ready-to-color outline.' },
  { target: '#color-this-heading', panel: 'draw', text: 'Color This holds outlines you save from other artists’ posts.' },
  { target: '#my-pages-heading', panel: 'draw', text: 'My Pages keeps your original outlines blank so you can start fresh.' },
  { target: '#available-heading', panel: 'draw', text: 'Available to Draw Now holds pages you can start coloring today.' },
];
const end = steps.length;
const get = id => document.getElementById(id);
const cacheKey = owner => 'color-safari:welcome-tour:' + owner;
function cached(owner) {
  try { return Number(localStorage.getItem(cacheKey(owner))) || 0; } catch { return 0; }
}
function remember(owner, step) {
  try { localStorage.setItem(cacheKey(owner), String(Math.max(step, cached(owner)))); } catch { /* Server progress still works. */ }
}

export function createWelcomeTour({ cloud, navigate }) {
  const bubble = get('welcome-tour');
  const status = get('welcome-tour-text');
  const next = get('welcome-tour-next');
  let owner, step, highlight, request = 0, frame, observing = false;
  const dialogs = [...document.querySelectorAll('dialog')];
  const observer = new MutationObserver(() => schedule());

  function unmark() {
    highlight?.classList.remove('welcome-tour-target');
    highlight = null;
  }
  function hide() {
    unmark();
    if (bubble.hidePopover && bubble.matches(':popover-open')) bubble.hidePopover();
    bubble.hidden = true;
  }
  function listen() {
    if (observing) return;
    observing = true;
    for (const dialog of dialogs) observer.observe(dialog, { attributes: true, attributeFilter: ['open'] });
    for (const panel of document.querySelectorAll('[data-panel], #workspace-view')) {
      observer.observe(panel, { attributes: true, attributeFilter: ['hidden'] });
    }
    window.addEventListener('resize', schedule);
    document.addEventListener('scroll', schedule, true);
  }
  function stop() {
    observer.disconnect();
    window.removeEventListener('resize', schedule);
    document.removeEventListener('scroll', schedule, true);
    observing = false;
    cancelAnimationFrame(frame);
    frame = 0;
    hide();
  }
  function schedule() {
    if (frame || !steps[step]) return;
    frame = requestAnimationFrame(() => { frame = 0; render(); });
  }
  function topDialog() {
    if (get('wild-card-reward').open) return get('wild-card-reward');
    return dialogs.findLast(dialog => dialog.open);
  }
  function render() {
    const spec = steps[step];
    if (!spec || get('workspace-view').hidden || get('signup-loading').open) return hide();
    const dialog = topDialog();
    const anchor = document.querySelector(spec.target);
    const visible = anchor && anchor.getClientRects().length && (!dialog || dialog.contains(anchor));
    const parent = dialog || document.body;
    if (bubble.parentElement !== parent) { hide(); parent.append(bubble); }
    const target = visible ? anchor : null;
    if (target !== highlight) {
      unmark();
      highlight = target;
      if (target) {
        target.classList.add('welcome-tour-target');
        if (!target.closest('.workspace-nav')) target.scrollIntoView({block:'center', behavior:'instant'});
      }
    }
    let text = spec.text;
    if (!visible && dialog) text = 'Close this window to continue the tour.';
    if (status.textContent !== text) status.textContent = text;
    next.hidden = Boolean((step < 5 && visible) || dialog && !visible);
    next.textContent = !visible ? 'Show me' : step === end - 1 ? 'Finish tour' : 'Next';
    bubble.hidden = false;
    if (typeof bubble.showPopover === 'function' && !bubble.matches(':popover-open')) bubble.showPopover();
    const rect = target?.getBoundingClientRect();
    const offset = 12;
    const { width, height } = bubble.getBoundingClientRect();
    const maxY = Math.max(offset, window.innerHeight - height - offset);
    const above = rect && rect.top > height + offset * 2;
    const left = rect ? Math.max(offset, Math.min(rect.left + rect.width/2 - width/2, window.innerWidth - width - offset)) : offset;
    const top = rect ? Math.min(maxY, Math.max(offset, above ? rect.top - height - offset : rect.bottom + offset)) : offset;
    bubble.style.left = left + 'px';
    bubble.style.top = top + 'px';
    bubble.dataset.arrow = rect ? (above ? 'down' : 'up') : '';
    if (rect) bubble.style.setProperty('--arrow-x', Math.max(16, Math.min(width - 26, rect.left + rect.width/2 - left)) + 'px');
  }

  // Server writes are monotonic, including separate devices and out-of-order responses.
  async function sync(account, value) {
    const current = ++request;
    try {
      const saved = await cloud.welcomeTour(account, value);
      if (current !== request || account !== owner) return;
      if (saved === null) { step = undefined; stop(); return; }
      if (!Number.isInteger(saved) || saved < 0 || saved > end) return;
      const best = Math.min(end, Math.max(saved, cached(account)));
      step = best;
      remember(account, best);
      if (best === end) stop();
      else { listen(); render(); }
      if (best > saved) void sync(account, best);
    } catch { /* Retry when connectivity returns or the account opens again. */ }
  }
  function advance(value) {
    if (!owner || !steps[step] || value <= step) return;
    step = value;
    remember(owner, value);
    if (value === end) stop();
    else render();
    void sync(owner, value);
  }
  function setOwner(account) {
    request++;
    stop();
    owner = account;
    step = undefined;
    if (owner && cloud?.welcomeTour) void sync(owner, null);
  }
  function showStep() {
    const panel = steps[step]?.panel;
    if (panel === 'code') {
      navigate('exchange', true);
      get('wild-card-open').click();
    } else if (panel) navigate(panel, true);
    schedule();
  }
  next.addEventListener('click', () => {
    if (!highlight) showStep();
    else if (step >= 5) advance(step + 1);
  });
  get('welcome-tour-end').addEventListener('click', () => advance(end));
  document.addEventListener('click', event => {
    if (step === 0 || step === 1 || step === 2 || step === 4) {
      if (event.target.closest(steps[step].target)) advance(step + 1);
    }
  });
  document.addEventListener('safari-welcome-claimed', event => {
    if (event.detail.owner === owner && step === 3) advance(4);
  });
  get('wild-card-reward').addEventListener('close', () => {
    if (step === 4 && get('artist-settings').open) get('artist-settings').close();
  });
  window.addEventListener('online', () => { if (owner) void sync(owner, null); });
  window.addEventListener('storage', event => {
    if (owner && event.key === cacheKey(owner) && steps[step]) advance(Math.min(end, cached(owner)));
  });
  return { setOwner };
}
