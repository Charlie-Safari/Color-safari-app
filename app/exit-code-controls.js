const eligibleTiers = ['kinder', 'explorer'];
const adultAndTeenTiers = ['adventurer', 'seeker'];

export function createExitCodeControls({ getUser, request }) {
  const get = id => document.getElementById(id);
  const settings = get('artist-settings');
  const section = get('exit-code-settings');
  const toggle = get('exit-code-toggle');
  const settingsNote = get('exit-code-settings-status');
  const retry = get('exit-code-retry');
  const dialog = get('exit-code-dialog');
  const form = get('exit-code-form');
  const code = get('exit-code-input');
  const repeat = get('exit-code-repeat');
  const submit = get('exit-code-submit');
  const cancel = get('exit-code-cancel');
  const note = get('exit-code-feedback');
  let generation = 0, statusRequest = 0;
  let active;
  let setting;

  function applies() {
    const user = getUser();
    // Old accounts may have no trusted tier. The server resolves those accounts.
    return Boolean(user?.id && !user.is_anonymous && !adultAndTeenTiers.includes(user.app_metadata?.signup_age_tier));
  }

  function restrictLinkMenu() {
    return applies() && setting !== 'off' && setting !== 'ineligible';
  }

  function display(state, message = '') {
    setting = state;
    const known = state === 'on' || state === 'off';
    const user = getUser();
    const tier = user?.app_metadata?.signup_age_tier ?? user?.user_metadata?.signup_age_tier;
    section.hidden = !applies() || state === 'ineligible' || (!known && !eligibleTiers.includes(tier));
    toggle.disabled = !known;
    toggle.setAttribute('aria-checked', String(state === 'on'));
    get('exit-code-state').textContent = known ? (state === 'on' ? 'On' : 'Off') : state === 'error' ? 'Unavailable' : 'Checking…';
    settingsNote.textContent = message;
    retry.hidden = state !== 'error';
  }

  function current(flow) {
    return active === flow && flow.generation === generation && flow.id === getUser()?.id;
  }

  function finish(flow) {
    if (active !== flow) return;
    active = undefined;
    form.reset();
    note.textContent = '';
    if (dialog.open) dialog.close();
  }

  function cancelFlow() {
    if (!active) return;
    const flow = active;
    finish(flow);
    flow.resolve?.(false);
  }

  function screen(flow, step, message = '') {
    if (!current(flow)) return;
    flow.step = step;
    flow.busy = false;
    const enter = ['enable', 'disable', 'verify'].includes(step);
    code.value = repeat.value = '';
    get('exit-code-field').hidden = code.disabled = !enter;
    get('exit-code-repeat-field').hidden = repeat.disabled = step !== 'enable';
    cancel.disabled = false;
    submit.disabled = step === 'checking';
    submit.hidden = step === 'checking';
    const prompts = {
      enable: ['Turn on exit code?', 'Choose a three-digit code for this artist.', 'Turn on'],
      disable: ['Turn off exit code?', 'Enter your current code. Turning it off clears this artist’s code.', 'Turn off'],
      verify: ['Enter your exit code', flow.description, 'Unlock'],
      continue: ['Ready to continue?', flow.description, 'Continue'],
      checking: ['Checking exit code', flow.description, 'Continue'],
      retry: ['Check exit code', flow.description, 'Try again'],
    };
    const [title, description, button] = prompts[step];
    get('exit-code-title').textContent = title;
    get('exit-code-description').textContent = description;
    submit.textContent = button;
    note.textContent = message;
    if (!dialog.open) dialog.showModal();
    (enter ? code : step === 'checking' ? get('exit-code-title') : submit).focus();
  }

  function perform(flow) {
    if (!current(flow)) return;
    finish(flow);
    // Invoke directly from the final button click for actions that need user activation.
    try { Promise.resolve(flow.continuation()).then(() => flow.resolve(true), flow.reject); }
    catch (error) { flow.reject(error); }
  }

  function allowed(flow) {
    if (flow.needsGesture) screen(flow, 'continue');
    else perform(flow);
  }

  async function checkGuard(flow) {
    // Most off accounts can continue before there is any reason to show a dialog.
    let waiting;
    if (dialog.open) screen(flow, 'checking');
    else waiting = window.setTimeout(() => screen(flow, 'checking'), 240);
    try {
      const result = await request(flow.id, 'status');
      if (!current(flow)) return;
      if (!['off', 'ineligible', 'on'].includes(result)) throw new Error('Invalid status');
      ++statusRequest;
      display(result);
      if (result === 'on') screen(flow, 'verify');
      else if (flow.needsGesture && navigator.userActivation?.isActive) perform(flow);
      else allowed(flow);
    } catch {
      if (current(flow)) screen(flow, 'retry', 'Couldn’t check the exit code. Reconnect and try again.');
    } finally { clearTimeout(waiting); }
  }

  function guard(description, continuation, { needsGesture = false } = {}) {
    if (!applies()) {
      const result = continuation();
      return Promise.resolve(result).then(() => true);
    }
    if (active) return Promise.resolve(false);
    return new Promise((resolve, reject) => {
      const flow = { id: getUser().id, generation, description, continuation, resolve, reject, needsGesture };
      active = flow;
      void checkGuard(flow);
    });
  }

  async function refresh() {
    const user = getUser();
    const version = ++statusRequest;
    if (!applies()) return display('ineligible');
    try {
      const result = await request(user.id, 'status');
      if (version !== statusRequest || user.id !== getUser()?.id) return;
      if (!['on', 'off', 'ineligible'].includes(result)) throw new Error('Invalid status');
      display(result);
    } catch {
      if (version === statusRequest && user.id === getUser()?.id) display('error', 'Couldn’t check the exit code. Please try again.');
    }
  }

  toggle.addEventListener('click', () => {
    if (!applies() || toggle.disabled || active) return;
    const flow = { id: getUser().id, generation };
    active = flow;
    screen(flow, setting === 'on' ? 'disable' : 'enable');
  });
  retry.addEventListener('click', refresh);
  window.addEventListener('focus', () => {
    if (!active && applies()) void refresh();
  });
  new MutationObserver(() => {
    if (settings.open) void refresh();
  }).observe(settings, { attributes: true, attributeFilter: ['open'] });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const flow = active;
    if (!flow || !current(flow) || flow.busy) return;
    const action = flow.step;
    if (action === 'continue') return perform(flow);
    if (action === 'retry') return checkGuard(flow);
    if (!['enable', 'disable', 'verify'].includes(action) || !form.reportValidity()) return;
    if (action === 'enable' && code.value !== repeat.value) {
      note.textContent = 'Those codes don’t match. Enter the same three digits twice.';
      repeat.value = '';
      repeat.focus();
      return;
    }
    const value = code.value;
    flow.busy = true;
    code.value = repeat.value = '';
    code.disabled = repeat.disabled = submit.disabled = true;
    // A settings mutation may already be committing. Don't let Cancel imply it was undone.
    cancel.disabled = action !== 'verify';
    note.textContent = action === 'verify' ? 'Checking…' : 'Saving…';
    try {
      const result = await request(flow.id, action, value);
      if (!current(flow)) return;
      if (result === 'wrong' || result === 'locked') {
        screen(flow, action, result === 'locked' ? 'Too many tries. Please try again later.' : 'That code didn’t match. Try again.');
        return;
      }
      if (action === 'verify' && (result === 'ok' || result === 'off')) return allowed(flow);
      if (action === 'enable' && (result === 'on' || result === 'already_on')) {
        ++statusRequest;
        display('on', result === 'already_on' ? 'An exit code is already set.' : 'Exit code is on.');
      } else if (action === 'disable' && result === 'off') {
        ++statusRequest;
        display('off', 'Exit code cleared.');
      } else {
        throw new Error('Unexpected exit code response');
      }
      finish(flow);
    } catch {
      if (current(flow)) screen(flow, action, 'Couldn’t confirm that request. Reconnect and try again.');
    }
  });
  cancel.addEventListener('click', cancelFlow);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    if (!cancel.disabled) cancelFlow();
  });
  dialog.addEventListener('close', () => { if (!dialog.open) cancelFlow(); });

  function reset() {
    ++generation;
    ++statusRequest;
    cancelFlow();
    display('ineligible');
  }

  function setUser() {
    reset();
    if (applies()) {
      display('loading');
      void refresh();
    }
  }
  return { applies, restrictLinkMenu, guard, setUser, refresh, reset };
}
