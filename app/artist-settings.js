import { applyUsernameColor } from './username-color.js';

const animals = { giraffe: '🦒', lion: '🦁', elephant: '🐘', butterfly: '🦋', frog: '🐸', turtle: '🐢' };
const monthYear = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' });

export function createArtistSettings({ onSave }) {
  const get = id => document.getElementById(id);
  const drawer = get('artist-settings');
  const form = get('artist-form');
  const input = get('artist-display-input');
  const choices = get('artist-avatar-options');
  const submit = form.querySelector('[type=submit]');
  const status = get('artist-form-status');
  const accountName = get('account-name');
  const navAvatar = get('profile-initial');
  let fallbackName = '';
  let avatar = 'giraffe';
  let ready = false;
  let saving = false;
  let generation = 0;

  for (const [value, icon] of Object.entries(animals)) {
    const label = document.createElement('label');
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'artist-avatar';
    radio.value = value;
    const name = value[0].toUpperCase() + value.slice(1);
    radio.setAttribute('aria-label', name);
    label.title = name;
    const picture = document.createElement('span');
    picture.setAttribute('aria-hidden', 'true');
    picture.textContent = icon;
    label.append(radio, picture);
    choices.append(label);
  }

  function fillForm() {
    input.value = accountName.textContent;
    form.elements.namedItem('artist-avatar').value = avatar;
    input.setCustomValidity('');
  }

  function enableForm() {
    for (const field of form.elements) field.disabled = !ready || saving;
  }

  function setPreferences(profile) {
    const wasReady = ready;
    const name = profile?.displayName?.trim() || fallbackName;
    avatar = Object.hasOwn(animals, profile?.avatar) ? profile.avatar : 'giraffe';
    accountName.textContent = name;
    accountName.hidden = !name;
    get('artist-avatar').textContent = animals[avatar];
    navAvatar.textContent = animals[avatar];
    navAvatar.hidden = !name;
    ready = true;
    enableForm();
    if (!wasReady && drawer.open) fillForm();
  }

  function reset() {
    generation++;
    if (drawer.open) drawer.close();
    form.reset();
    status.textContent = '';
    get('workspace-status').textContent = '';
    get('device-profile-note').hidden = true;
    const since = get('artist-since');
    since.textContent = '';
    since.hidden = true;
    accountName.textContent = '';
    accountName.hidden = true;
    applyUsernameColor(accountName, null);
    navAvatar.textContent = get('artist-avatar').textContent = '';
    navAvatar.hidden = true;
    fallbackName = '';
    ready = saving = false;
    enableForm();
  }

  function setUser(user) {
    const metadata = user.user_metadata ?? {};
    const username = typeof metadata.username === 'string' ? metadata.username.trim() : '';
    fallbackName = username.slice(0, 40) || 'Safari artist';
    setPreferences();
    // The owner's edits may still be loading. Keep sign out available in the drawer.
    ready = false;
    enableForm();
    applyUsernameColor(accountName, metadata.username_color);
    const since = get('artist-since');
    const joined = Date.parse(user.created_at);
    if (Number.isFinite(joined)) {
      since.textContent = 'Coloring since ' + monthYear.format(joined);
      since.hidden = false;
    }
    const note = get('device-profile-note');
    note.textContent = username ? 'Sign in on another device with your original username.' : 'You are signed in with your email account.';
    note.hidden = false;
  }

  function open(edit) {
    fillForm();
    if (ready) status.textContent = '';
    drawer.showModal();
    if (edit && ready) input.focus();
  }
  get('artist-edit').addEventListener('click', () => open(true));
  get('artist-settings-open').addEventListener('click', () => open(false));
  get('artist-settings-close').addEventListener('click', () => drawer.close());
  input.addEventListener('input', () => input.setCustomValidity(''));
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!ready || saving) return;
    const displayName = input.value.trim();
    if (!displayName) {
      input.setCustomValidity('Enter a display name.');
      input.reportValidity();
      return;
    }
    const selected = form.elements.namedItem('artist-avatar').value;
    const revision = generation;
    saving = true;
    enableForm();
    status.textContent = 'Saving…';
    try {
      await onSave({ displayName, avatar: selected });
      if (generation === revision) status.textContent = 'Profile saved to your account.';
    } catch {
      if (generation === revision) status.textContent = 'Your profile couldn’t be saved. Try again.';
    } finally {
      if (generation === revision) {
        saving = false;
        enableForm();
        if (drawer.open && document.activeElement === document.body) submit.focus();
      }
    }
  });

  function failed() {
    if (!ready) status.textContent = 'Your profile settings couldn’t load. Reopen Profile to try again.';
  }

  return { reset, setUser, setPreferences, failed };
}
