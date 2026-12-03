// Screen-flow preview only. No credentials, age, or consent state is persisted.
const $ = id => document.getElementById(id);
const SESSION_KEY = 'color-safari-onboarding-preview-v1';
const USERNAME_COLOR_KEY = 'color-safari-username-color-preview-v1';
const views = ['details', 'age', 'agreement', 'complete'];
let mode = 'signup';
let detailsComplete = false;
let previewProfile = null;

// Use the selected hue at a readable shade on the preview's light backgrounds.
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

function updateUsernamePreview() {
  const hue = Number($('username-hue').value);
  const color = usernameColorForHue(hue);
  const names = ['Red','Orange','Yellow','Lime','Green','Mint','Turquoise','Sky blue','Blue','Violet','Magenta','Pink'];
  $('username-hue').setAttribute('aria-valuetext', names[Math.round(hue / 30) % names.length]);
  $('username-preview').textContent = $('username').value.trim() || 'Your username';
  $('username-preview').style.color = color;
  if (mode === 'signup') $('username').style.color = color;
  else $('username').style.removeProperty('color');
}

function showCompletedUsername(username, color) {
  $('completed-username').textContent = username || 'Your username';
  $('completed-username').style.color = color;
  $('completed-username-row').hidden = false;
}

for (let age = 1; age <= 120; age++) {
  const option = document.createElement('option');
  option.value = String(age);
  option.textContent = String(age);
  $('age').append(option);
}

function showView(name, focus = true) {
  for (const view of views) $(`${view}-view`).hidden = view !== name;
  if (focus) {
    $(`${name}-view`).querySelector('h1').focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
}

function resetPasswordVisibility() {
  $('password').type = 'password';
  $('show-password').textContent = 'Show';
  $('show-password').setAttribute('aria-label', 'Show password');
  $('show-password').setAttribute('aria-pressed', 'false');
}

function setMode(nextMode, focus = false) {
  mode = nextMode;
  const signingUp = mode === 'signup';
  $('details-form').reset();
  $('age-form').reset();
  $('agreement-form').reset();
  detailsComplete = false;
  previewProfile = null;
  resetPasswordVisibility();
  $('signup-mode').setAttribute('aria-pressed', String(signingUp));
  $('login-mode').setAttribute('aria-pressed', String(!signingUp));
  $('email-field').hidden = !signingUp;
  $('username-color-field').hidden = !signingUp;
  $('email').required = signingUp;
  $('email').disabled = !signingUp;
  $('username-label').textContent = signingUp ? 'Username' : 'Username or email';
  $('username').minLength = signingUp ? 3 : 1;
  $('username').placeholder = signingUp ? 'Your explorer name' : 'Your username or email';
  $('password').minLength = signingUp ? 8 : 1;
  $('password-note').textContent = signingUp
    ? 'At least 8 characters. Use a pretend password here.'
    : 'Use any made-up details. This does not check a real account.';
  $('details-next').textContent = signingUp ? 'Next' : 'Log in (preview)';
  $('details-heading').textContent = signingUp ? 'Sign up' : 'Welcome back.';
  $('details-heading').classList.toggle('sr-only', signingUp);
  document.title = `${signingUp ? 'Sign up' : 'Log in'} · Color Safari`;
  updateUsernamePreview();
  updateParentField();
  showView('details', focus);
}

function updateParentField() {
  const age = Number($('age').value);
  const validAge = Number.isInteger(age) && age >= 1 && age <= 120;
  // A listbox can consider its disabled placeholder a selection; validate explicitly.
  $('age').setCustomValidity(validAge ? '' : 'Choose your age to continue.');
  const needsParent = age >= 1 && age < 18;
  $('parent-permission').checked = false;
  $('parent-field').hidden = !needsParent;
  $('parent-permission').required = needsParent;
  $('parent-permission').disabled = !needsParent;
  $('age-announcement').textContent = needsParent ? 'A parent or guardian must check the permission box to continue.' : '';
  // A changed age requires a fresh acknowledgement on the next screen.
  $('agreement-ok').checked = false;
}

function storageMessage(text) {
  $('storage-status').textContent = text;
  $('storage-status').hidden = !text;
}

function finishPreview() {
  try {
    if (previewProfile) localStorage.setItem(USERNAME_COLOR_KEY, previewProfile.color);
    localStorage.setItem(SESSION_KEY, 'complete');
    storageMessage('');
    $('session-note').textContent = "This browser will remember that you've finished the preview until you sign out or clear its storage.";
  } catch {
    $('session-note').textContent = 'You can continue this preview, but this browser is not allowing a remembered session.';
    storageMessage('Storage is unavailable. Reloading may return you to the entrance.');
  }
  $('details-form').reset();
  $('age-form').reset();
  $('agreement-form').reset();
  detailsComplete = false;
  resetPasswordVisibility();
  $('completed-username-row').hidden = true;
  if (previewProfile) showCompletedUsername(previewProfile.username, previewProfile.color);
  showView('complete');
}

$('signup-mode').addEventListener('click', () => setMode('signup'));
$('login-mode').addEventListener('click', () => setMode('login'));
$('username-hue').addEventListener('input', updateUsernamePreview);
$('username').addEventListener('input', updateUsernamePreview);
$('show-password').addEventListener('click', () => {
  const revealing = $('password').type === 'password';
  $('password').type = revealing ? 'text' : 'password';
  $('show-password').textContent = revealing ? 'Hide' : 'Show';
  $('show-password').setAttribute('aria-label', revealing ? 'Hide password' : 'Show password');
  $('show-password').setAttribute('aria-pressed', String(revealing));
});

$('details-form').addEventListener('submit', event => {
  event.preventDefault();
  if (!$('details-form').reportValidity()) return;
  if (mode === 'signup') previewProfile = {
    username: $('username').value.trim(),
    color: usernameColorForHue(Number($('username-hue').value))
  };
  // Clear credential fields immediately; only the preview name/color stay in memory.
  $('details-form').reset();
  resetPasswordVisibility();
  if (mode === 'login') { finishPreview(); return; }
  detailsComplete = true;
  showView('age');
});
$('age').addEventListener('change', updateParentField);
$('age-form').addEventListener('submit', event => {
  event.preventDefault();
  if (!detailsComplete) { setMode('signup', true); return; }
  if (!$('age-form').reportValidity()) return;
  showView('agreement');
});
$('agreement-form').addEventListener('submit', event => {
  event.preventDefault();
  if (!detailsComplete) { setMode('signup', true); return; }
  if (!$('age-form').checkValidity()) { showView('age'); $('age-form').reportValidity(); return; }
  if (!$('agreement-form').reportValidity()) return;
  finishPreview();
});
$('age-back').addEventListener('click', () => setMode('signup', true));
$('agreement-back').addEventListener('click', () => showView('age'));
$('agreement-link').addEventListener('click', event => {
  event.preventDefault();
  $('agreement-dialog').showModal();
});
$('signout').addEventListener('click', () => {
  try { localStorage.removeItem(SESSION_KEY); localStorage.removeItem(USERNAME_COLOR_KEY); storageMessage(''); }
  catch { storageMessage('The preview has closed here, but browser storage could not be cleared. Clear site data before reopening if it returns.'); }
  setMode('login', true);
});
// Sign-out in another tab closes this tab's preview as well.
window.addEventListener('storage', event => {
  if ((event.key === SESSION_KEY && event.newValue !== 'complete') || event.key === null) setMode('login', true);
});

setMode('signup');
try {
  if (localStorage.getItem(SESSION_KEY) === 'complete') {
    const color = localStorage.getItem(USERNAME_COLOR_KEY);
    if (/^#[0-9a-f]{6}$/i.test(color || '')) showCompletedUsername('', color);
    showView('complete', false);
  }
}
catch { storageMessage('Browser storage is unavailable; the preview will not be remembered.'); }
