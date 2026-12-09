import { applyUsernameColor, usernameColorForHue, usernameGradient } from './username-color.js';
import { createAgeDial } from './age-dial.js';

const ageTiers = [
  { maxAge: 6, label: 'Kinder', key: 'kinder' },
  { maxAge: 12, label: 'Explorer', key: 'explorer' },
  { maxAge: 17, label: 'Adventurer', key: 'adventurer' },
  { maxAge: Infinity, label: 'Seeker', key: 'seeker' },
];

export function createSignup({ onSubmit, onBack, onOpen, agreementPreview }) {
  const get = id => document.getElementById(id);
  const view = get('signup-view');
  const open = get('signup-open');
  const getStarted = get('get-started');
  const ageForm = get('signup-age-form');
  const ageError = get('age-error');
  const ageDial = createAgeDial(() => { ageError.hidden = true; });
  const ageNext = get('age-continue');
  const check = get('age-check');
  const ageBack = get('age-back');
  const details = get('signup-details-form');
  const tierHeading = get('signup-tier-heading');
  const username = get('signup-username');
  const password = get('signup-password');
  const confirmPassword = get('signup-password-confirm');
  const passwordToggle = get('signup-show-password');
  const hue = get('username-hue');
  hue.style.setProperty('--username-spectrum', usernameGradient);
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
    hue.style.setProperty('--selected-color', color);
    applyUsernameColor(sample, color);
    applyUsernameColor(username, color);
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
    if (check.open) check.close();
    get('age-check-number').textContent = '';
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
    check.querySelector('img').loading = 'eager';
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

    get('age-check-number').textContent = get('age').textContent;
    check.showModal();
  });

  function changeAge() {
    check.close();
    ageDial.focus();
  }
  get('age-change').addEventListener('click', changeAge);
  check.addEventListener('cancel', event => {
    event.preventDefault();
    changeAge();
  });
  get('age-correct').addEventListener('click', () => {
    if (!check.open) return;
    const value = ageDial.read();
    check.close();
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
