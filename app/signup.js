import { createAgeDial } from './age-dial.js';

const ageTiers = [
  { maxAge: 6, label: 'Kinder', key: 'kinder' },
  { maxAge: 12, label: 'Explorer', key: 'explorer' },
  { maxAge: 17, label: 'Adventurer', key: 'adventurer' },
  { maxAge: Infinity, label: 'Seeker', key: 'seeker' },
];

// Use the selected hue at a readable shade on the light backgrounds.
function usernameColorForHue(hue) {
  for (let lightness = .45; lightness >= .15; lightness -= .01) {
    const c = (1 - Math.abs(2 * lightness - 1)) * .85;
    const x = c * (1 - Math.abs((hue / 60) % 2 - 1));
    const m = lightness - c / 2;
    const sector = Math.floor(hue / 60);
    const rgb = [[c,x,0],[x,c,0],[0,c,x],[0,x,c],[x,0,c],[c,0,x]][sector]
      .map(value => Math.round((value + m) * 255));
    const linear = rgb.map(value => {
      const channel = value / 255;
      return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
    });
    const luminance = .2126 * linear[0] + .7152 * linear[1] + .0722 * linear[2];
    if (1.05 / (luminance + .05) >= 4.8) return '#' + rgb.map(value => value.toString(16).padStart(2, '0')).join('');
  }
  return '#244b38';
}

export function createSignup({ onSubmit, onBack, onOpen, agreementPreview }) {
  const get = id => document.getElementById(id);
  const view = get('signup-view');
  const open = get('signup-open');
  const getStarted = get('get-started');
  const ageForm = get('signup-age-form');
  const ageError = get('age-error');
  const ageDial = createAgeDial(() => { ageError.hidden = true; });
  const ageNext = get('age-continue');
  const ageBack = get('age-back');
  const details = get('signup-details-form');
  const tierHeading = get('signup-tier-heading');
  const username = get('signup-username');
  const password = get('signup-password');
  const confirmPassword = get('signup-password-confirm');
  const passwordToggle = get('signup-show-password');
  const hue = get('username-hue');
  const sample = get('username-preview');
  const colorOptions = get('signup-color-options');
  const ok = get('signup-ok');
  const edit = get('signup-edit');
  const finish = get('signup-finish');
  const agreementLink = get('signup-agreement-link');
  const dialog = get('signup-agreement-dialog');

  let tier;
  let fromLanding;
  let ageTransition;

  function show(step) {
    ageForm.hidden = step !== ageForm;
    details.hidden = step !== details;
    step.querySelector('h1').focus();
  }

  function updatePreview() {
    const selectedHue = Number(hue.value);
    const color = usernameColorForHue(selectedHue);
    const names = ['Red', 'Orange', 'Yellow', 'Lime', 'Green', 'Mint', 'Turquoise', 'Sky blue', 'Blue', 'Violet', 'Magenta', 'Pink'];
    hue.setAttribute('aria-valuetext', names[Math.round(selectedHue / 30) % names.length]);
    sample.textContent = username.value.trim() || 'Your username';
    sample.style.color = color;
    username.style.color = color;
  }

  function showPassword(visible) {
    password.type = confirmPassword.type = visible ? 'text' : 'password';
    passwordToggle.textContent = visible ? 'Hide' : 'Show';
    passwordToggle.setAttribute('aria-label', visible ? 'Hide password' : 'Show password');
    passwordToggle.setAttribute('aria-pressed', String(visible));
  }

  function setAgeLaunching(launching) {
    ageNext.disabled = ageBack.disabled = launching;
    ageDial.setLocked(launching);
    ageForm.classList.toggle('age-launching', launching);
  }

  function reset() {
    window.clearTimeout(ageTransition);
    ageTransition = undefined;
    setAgeLaunching(false);
    tier = undefined;
    view.hidden = true;
    ageError.hidden = true;
    ageDial.reset();
    details.reset();
    colorOptions.open = false;
    username.setCustomValidity('');
    confirmPassword.setCustomValidity('');
    showPassword(false);
    updatePreview();
    if (dialog.open) dialog.close();
  }

  function openAge(startedFromLanding) {
    fromLanding = startedFromLanding;
    onOpen();
    ageBack.textContent = fromLanding ? 'Back' : 'Back to log in';
    view.hidden = false;
    show(ageForm);
  }

  getStarted.addEventListener('click', () => openAge(true));
  open.addEventListener('click', () => openAge(false));
  ageBack.addEventListener('click', () => onBack(fromLanding));
  edit.addEventListener('click', () => show(ageForm));

  ageForm.addEventListener('submit', event => {
    event.preventDefault();
    if (ageTransition !== undefined) return;
    const value = ageDial.read();
    if (value === null) {
      ageError.hidden = false;
      ageDial.focus();
      return;
    }

    tier = ageTiers.find(({ maxAge }) => value <= maxAge);
    if (agreementPreview) {
      ok.checked = false;
      agreementPreview.setTier(tier.key);
    }
    tierHeading.textContent = `${tier.label} account`;
    updatePreview();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      show(details);
      return;
    }

    setAgeLaunching(true);
    ageTransition = window.setTimeout(() => {
      ageTransition = undefined;
      show(details);
      setAgeLaunching(false);
    }, 420);
  });

  username.addEventListener('input', () => {
    username.setCustomValidity('');
    updatePreview();
  });
  hue.addEventListener('input', updatePreview);
  passwordToggle.addEventListener('click', () => showPassword(password.type === 'password'));
  for (const field of [password, confirmPassword]) {
    field.addEventListener('input', () => confirmPassword.setCustomValidity(''));
  }
  agreementLink.addEventListener('click', event => {
    event.preventDefault();
    if (agreementPreview) agreementPreview.open(tier?.key === 'seeker' ? 'A' : 'B');
    else dialog.showModal();
  });

  details.addEventListener('submit', event => {
    event.preventDefault();
    username.setCustomValidity(username.value.trim().length >= 3 ? '' : 'Enter a nickname with at least 3 characters.');
    confirmPassword.setCustomValidity(password.value === confirmPassword.value ? '' : 'The passwords must match.');
    if (!tier || !details.reportValidity()) return;

    const credentials = {
      username: username.value.trim(),
      password: password.value,
      color: usernameColorForHue(Number(hue.value)),
      tier: tier.key,
    };
    password.value = confirmPassword.value = '';
    showPassword(false);
    onSubmit(credentials);
  });

  return {
    reset,
    start: () => openAge(true),
    setBusy(value) {
      for (const control of [getStarted, open, username, password, confirmPassword, passwordToggle, hue, ok, edit, finish]) {
        control.disabled = value;
      }
      details.setAttribute('aria-busy', String(value));
    },
  };
}
