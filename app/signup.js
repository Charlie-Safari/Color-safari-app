import { isAdultTier, isChildTier } from './age-tiers.js';
import { applyUsernameColor, usernameColors } from './username-color.js';

export function createSignup({ onSubmit, onBack, onOpen, agreementPreview }) {
  const get = id => document.getElementById(id);
  const view = get('signup-view');
  const open = get('signup-open');
  const getStarted = get('get-started');
  const ageForm = get('signup-age-form');
  const check = get('age-check');
  const ageBack = get('age-back');
  const exitStep = get('signup-exit-step');
  const exitChoice = get('signup-exit-choice');
  const exitEntry = get('signup-exit-entry');
  const exitHeading = get('signup-exit-heading');
  const code = get('signup-exit-code');
  const repeat = get('signup-exit-repeat');
  const details = get('signup-details-form');
  const tierHeading = get('signup-tier-heading');
  const username = get('signup-username');
  const password = get('signup-password');
  const confirmPassword = get('signup-password-confirm');
  const passwordToggle = get('signup-show-password');
  const swatches = get('username-swatches');
  const swatchGrid = swatches.querySelector('.username-swatch-grid');
  for (const [row, shade] of ['Light ', '', 'Dark '].entries()) {
    for (const [name, ...colors] of usernameColors) {
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'usernameColor';
      radio.value = colors[row];
      radio.title = shade ? shade + name.toLowerCase() : name;
      radio.setAttribute('aria-label', radio.title);
      radio.style.setProperty('--swatch', radio.value);
      radio.defaultChecked = name === 'Teal' && row === 1;
      swatchGrid.append(radio);
    }
  }
  const sample = get('username-preview');
  const colorOptions = get('signup-color-options');
  const ok = get('signup-ok');
  const edit = get('signup-edit');
  const finish = get('signup-finish');
  const agreementLink = get('signup-agreement-link');
  const dialog = get('signup-agreement-dialog');

  let tier;
  let fromLanding;
  let pendingChoice;
  let exitCode;

  function resetExitChoice() {
    exitCode = undefined;
    exitEntry.reset();
    repeat.setCustomValidity('');
    exitChoice.querySelector('details').open = false;
  }

  function showExitChoice() {
    resetExitChoice();
    exitChoice.hidden = false;
    exitEntry.hidden = true;
    exitHeading.textContent = 'Grown-ups, turn on an exit code?';
    if (!exitStep.open) exitStep.showModal();
    exitHeading.focus();
  }

  function exitBack() {
    if (!exitEntry.hidden) {
      showExitChoice();
      return;
    }
    resetExitChoice();
    exitStep.close();
    tier = undefined;
    show(ageForm);
  }
  get('signup-exit-back').addEventListener('click', exitBack);
  exitStep.addEventListener('cancel', event => {
    event.preventDefault();
    exitBack();
  });
  get('signup-exit-yes').addEventListener('click', () => {
    exitChoice.hidden = true;
    exitEntry.hidden = false;
    exitHeading.textContent = 'Choose your exit code';
    code.focus();
  });
  get('signup-exit-no').addEventListener('click', () => {
    resetExitChoice();
    exitStep.close();
    show(details);
  });
  for (const field of [code, repeat]) {
    field.addEventListener('input', () => repeat.setCustomValidity(''));
  }
  exitEntry.addEventListener('submit', event => {
    event.preventDefault();
    repeat.setCustomValidity(code.value === repeat.value ? '' : 'Enter the same three digits in both boxes.');
    if (!exitEntry.reportValidity()) return;
    exitCode = code.value;
    exitEntry.reset();
    exitStep.close();
    show(details);
  });

  function show(step) {
    ageForm.hidden = step !== ageForm;
    details.hidden = step !== details;
    step.querySelector('h1').focus();
  }

  function updatePreview() {
    const color = details.elements.usernameColor.value;
    sample.textContent = username.value.trim() || 'Your username';
    applyUsernameColor(sample, color);
    applyUsernameColor(username, color);
  }

  function showPassword(visible) {
    password.type = confirmPassword.type = visible ? 'text' : 'password';
    passwordToggle.textContent = visible ? 'Hide' : 'Show';
    passwordToggle.setAttribute('aria-label', visible ? 'Hide password' : 'Show password');
    passwordToggle.setAttribute('aria-pressed', String(visible));
  }

  function reset() {
    if (check.open) check.close();
    if (exitStep.open) exitStep.close();
    resetExitChoice();
    pendingChoice = undefined;
    tier = undefined;
    view.hidden = true;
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
  edit.addEventListener('click', () => {
    if (isChildTier(tier)) {
      showExitChoice();
      return;
    }
    tier = undefined;
    show(ageForm);
  });

  for (const choice of ageForm.querySelectorAll('[data-age-tier]')) {
    choice.addEventListener('click', () => {
      pendingChoice = choice;
      const name = choice.querySelector('strong').textContent;
      const range = choice.querySelector('strong + span').textContent;
      get('age-check-group').textContent = `${name} (${range})`;
      get('age-check-lions').className = 'lion-pair lion-pair--' + choice.dataset.ageTier;
      check.showModal();
    });
  }

  function changeAge() {
    check.close();
    pendingChoice?.focus();
    pendingChoice = undefined;
  }
  get('age-change').addEventListener('click', changeAge);
  check.addEventListener('cancel', event => {
    event.preventDefault();
    changeAge();
  });
  get('age-correct').addEventListener('click', () => {
    if (!check.open || !pendingChoice) return;
    tier = pendingChoice.dataset.ageTier;
    tierHeading.textContent = pendingChoice.querySelector('strong').textContent + ' account';
    pendingChoice = undefined;
    check.close();
    if (agreementPreview) {
      ok.checked = false;
      agreementPreview.setTier(tier);
    }
    updatePreview();
    if (isChildTier(tier)) showExitChoice();
    else show(details);
  });

  username.addEventListener('input', () => {
    username.setCustomValidity('');
    updatePreview();
  });
  swatches.addEventListener('change', updatePreview);
  passwordToggle.addEventListener('click', () => showPassword(password.type === 'password'));
  for (const field of [password, confirmPassword]) {
    field.addEventListener('input', () => confirmPassword.setCustomValidity(''));
  }
  // Only the private local review build replaces the public document.
  if (agreementPreview) agreementLink.addEventListener('click', event => {
    event.preventDefault();
    agreementPreview.open(isAdultTier(tier) ? 'A' : 'B');
  });

  details.addEventListener('submit', event => {
    event.preventDefault();
    username.setCustomValidity(username.value.trim().length >= 3 ? '' : 'Enter a nickname with at least 3 characters.');
    confirmPassword.setCustomValidity(password.value === confirmPassword.value ? '' : 'The passwords must match.');
    if (!tier || !details.reportValidity()) return;

    const credentials = {
      username: username.value.trim(),
      password: password.value,
      color: details.elements.usernameColor.value,
      tier,
      ...(exitCode === undefined ? {} : { exitCode }),
    };
    password.value = confirmPassword.value = '';
    showPassword(false);
    onSubmit(credentials);
  });

  return {
    reset,
    start: () => openAge(true),
    setBusy(value) {
      for (const control of [getStarted, open, username, password, confirmPassword, passwordToggle, swatches, ok, edit, finish]) {
        control.disabled = value;
      }
      details.setAttribute('aria-busy', String(value));
    },
  };
}
