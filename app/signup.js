const ageTiers = [
  { maxAge: 6, label: 'Kinder', key: 'kinder' },
  { maxAge: 12, label: 'Explorer', key: 'explorer' },
  { maxAge: 17, label: 'Adventurer', key: 'adventurer' },
  { maxAge: Infinity, label: 'Seeker', key: 'seeker' },
];
const lastListedAge = 120;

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

export function createSignup({ onSubmit, onContinueAsGuest, onBack, onOpen }) {
  const get = id => document.getElementById(id);
  const view = get('signup-view');
  const open = get('signup-open');
  const ageForm = get('signup-age-form');
  const age = get('age');
  const details = get('signup-details-form');
  const tierHeading = get('signup-tier-heading');
  const agreement = get('signup-agreement-form');
  const username = get('signup-username');
  const password = get('signup-password');
  const passwordRow = get('signup-password-row');
  const passwordToggle = get('signup-show-password');
  const email = get('signup-email');
  const emailRow = get('signup-email-row');
  const parentPermission = get('signup-parent-permission');
  const parentEmail = get('signup-parent-email');
  const parentCheckbox = get('signup-parent-check');
  const detailsNext = get('signup-details-next');
  const hue = get('username-hue');
  const sample = get('username-preview');
  const colorNote = get('username-color-note');
  const ok = get('signup-ok');
  const edit = get('signup-edit');
  const finish = get('signup-finish');
  const agreementLink = get('signup-agreement-link');
  const dialog = get('signup-agreement-dialog');

  let tier;
  let isUnder13 = false;
  let needsParentPrompt = false;

  for (let value = 0; value <= lastListedAge; value += 1) {
    const option = document.createElement('option');
    option.value = String(value);
    option.textContent = value === lastListedAge ? `${value} or older` : option.value;
    age.append(option);
  }

  function show(step) {
    for (const panel of [ageForm, details, agreement]) {
      panel.hidden = panel !== step;
    }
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
    password.type = visible ? 'text' : 'password';
    passwordToggle.textContent = visible ? 'Hide' : 'Show';
    passwordToggle.setAttribute('aria-label', visible ? 'Hide password' : 'Show password');
    passwordToggle.setAttribute('aria-pressed', String(visible));
  }

  function showContactFields() {
    parentPermission.hidden = parentPermission.disabled = !needsParentPrompt;
    emailRow.hidden = email.disabled = isUnder13 || needsParentPrompt;
    detailsNext.textContent = needsParentPrompt ? 'Continue' : 'Next';
  }

  function reset() {
    tier = undefined;
    isUnder13 = false;
    needsParentPrompt = false;
    view.hidden = true;
    ageForm.reset();
    age.setCustomValidity('');
    details.reset();
    agreement.reset();
    username.setCustomValidity('');
    showPassword(false);
    updatePreview();
    if (dialog.open) dialog.close();
  }

  open.addEventListener('click', () => {
    onOpen();
    view.hidden = false;
    show(ageForm);
  });

  age.addEventListener('change', () => age.setCustomValidity(''));
  ageForm.addEventListener('submit', event => {
    event.preventDefault();
    const value = Number(age.value);
    const valid = age.value !== '' && Number.isInteger(value) && value >= 0 && value <= lastListedAge;
    age.setCustomValidity(valid ? '' : 'Choose your age to continue.');
    if (!valid || !ageForm.reportValidity()) return;
    tier = ageTiers.find(({ maxAge }) => value <= maxAge);
    isUnder13 = value < 13;
    needsParentPrompt = !isUnder13 && value < 18;
    tierHeading.textContent = `${tier.label} account`;
    passwordRow.hidden = password.disabled = isUnder13;
    showContactFields();
    finish.textContent = isUnder13 ? 'Continue' : 'Create account';
    colorNote.textContent = isUnder13
      ? 'See how your nickname looks in your favorite color.'
      : 'Your username will appear in this color throughout the app.';
    updatePreview();
    show(details);
  });

  username.addEventListener('input', () => {
    username.setCustomValidity('');
    updatePreview();
  });
  hue.addEventListener('input', updatePreview);
  passwordToggle.addEventListener('click', () => showPassword(password.type === 'password'));

  details.addEventListener('submit', event => {
    event.preventDefault();
    username.setCustomValidity(username.value.trim().length >= 3 ? '' : 'Enter a username with at least 3 characters.');
    if (!tier || !details.reportValidity()) return;
    showPassword(false);
    if (needsParentPrompt) {
      parentEmail.value = '';
      parentCheckbox.checked = false;
      needsParentPrompt = false;
      showContactFields();
      email.focus();
      return;
    }
    show(agreement);
  });

  edit.addEventListener('click', () => show(details));

  agreementLink.addEventListener('click', event => {
    event.preventDefault();
    dialog.showModal();
  });

  agreement.addEventListener('submit', event => {
    event.preventDefault();
    if (!tier || needsParentPrompt || !agreement.reportValidity()) return;
    if (isUnder13) {
      onContinueAsGuest();
      return;
    }
    onSubmit({
      email: email.value.trim(),
      password: password.value,
      options: {
        data: {
          signup_age_tier: tier.key,
          username: username.value.trim(),
          username_color: usernameColorForHue(Number(hue.value)),
        },
        emailRedirectTo: new URL('/', window.location.href).href,
      },
    });
  });

  for (const button of view.querySelectorAll('[data-signup-login]')) {
    button.addEventListener('click', onBack);
  }

  return {
    reset,
    setBusy(value) {
      for (const control of [open, ok, edit, finish]) {
        control.disabled = value;
      }
      agreement.setAttribute('aria-busy', String(value));
    },
  };
}
