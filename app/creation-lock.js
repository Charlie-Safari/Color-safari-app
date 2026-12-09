import { avatarPortrait } from './avatar-maker.js';
import { appendPagePrice } from './pricing.js';

// This extra prompt belongs to the artist page. Draw and the private workspace
// still belong to the signed-in artist and retain their existing access rules.
export function createCreationLock({ cloud, getOwner, creations, getOriginals, openDraft, previewSaved }) {
  const get = id => document.getElementById(id);
  const settings = get('artist-settings');
  const setupButton = get('creation-code-open');
  const setup = get('creation-code-form');
  const setupStatus = get('creation-code-status');
  const section = get('showcase-private');
  const form = get('creation-unlock');
  const note = get('private-note');
  const gallery = get('private-gallery');
  const relock = get('private-relock');
  const unavailable = enabled => enabled === false ? 'Coming soon!' : 'Couldn’t check access. Reconnect and try again.';
  let setupGeneration = 0;
  let generation = 0;

  function disable(form, disabled) {
    for (const control of form.elements) control.disabled = disabled;
  }

  function clearSetup(message = '') {
    setupGeneration++;
    setup.reset();
    setup.hidden = true;
    setupButton.disabled = false;
    setupButton.setAttribute('aria-expanded', 'false');
    setupStatus.textContent = message;
  }
  settings.addEventListener('close', () => clearSetup());

  setupButton.addEventListener('click', async () => {
    if (!setup.hidden) return clearSetup();
    const request = ++setupGeneration;
    setupButton.disabled = true;
    setupStatus.textContent = 'Checking…';
    const enabled = await cloud.creationCodesEnabled(getOwner());
    if (request !== setupGeneration || !settings.open) return;
    if (!enabled) return clearSetup(unavailable(enabled));
    setupStatus.textContent = '';
    setup.hidden = false;
    setupButton.disabled = false;
    setupButton.setAttribute('aria-expanded', 'true');
    disable(setup, false);
    get('creation-code').focus();
  });

  setup.addEventListener('submit', async event => {
    event.preventDefault();
    if (setup.hidden || setupButton.disabled) return;
    const code = get('creation-code').value;
    const confirm = get('creation-confirm');
    if (code !== confirm.value) {
      setupStatus.textContent = 'Those codes don’t match. Try again.';
      confirm.value = '';
      confirm.focus();
      return;
    }
    const request = ++setupGeneration;
    disable(setup, true);
    setupButton.disabled = true;
    setupStatus.textContent = 'Saving…';
    try {
      const saved = await cloud.setCreationCode(getOwner(), code);
      if (request === setupGeneration) clearSetup(saved
        ? 'Unlock code saved.' : 'A code may already be set. Existing codes can’t be replaced here.');
    } catch {
      if (request === setupGeneration) clearSetup('Couldn’t save this code. Please try again.');
    }
  });

  function lock() {
    generation++;
    gallery.replaceChildren();
    form.reset();
    disable(form, true);
    form.hidden = false;
    relock.hidden = true;
    get('private-state').textContent = 'Locked';
    note.textContent = '';
  }

  async function prompt() {
    lock();
    if (!section.open) return;
    const request = generation;
    const enabled = await cloud.creationCodesEnabled(getOwner());
    if (request !== generation || !section.open) return;
    disable(form, !enabled);
    note.textContent = enabled ? 'Set your code in Profile settings. Five incorrect attempts pause unlocking for 15 minutes.' : unavailable(enabled);
  }
  section.addEventListener('toggle', prompt);
  relock.addEventListener('click', () => {
    void prompt();
    section.querySelector('summary').focus();
  });

  function original(item) {
    const button = document.createElement('button');
    button.type = 'button';
    const image = new Image();
    image.alt = '';
    image.src = item.art;
    image.loading = 'lazy';
    const title = document.createElement('span');
    title.dir = 'auto';
    title.textContent = item.title || 'Original drawing';
    button.append(image, title);
    appendPagePrice(button, item.bookId, item.page);
    button.addEventListener('click', () => {
      if (item.finishedAt) previewSaved(item, note);
      else openDraft(item, note, button);
    });
    return button;
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const field = get('creation-pin');
    if (field.disabled || !section.open || form.hidden) return;
    const request = ++generation;
    const account = getOwner();
    const current = () => request === generation && section.open && account === getOwner();
    const code = field.value;
    field.value = '';
    disable(form, true);
    note.textContent = 'Opening…';
    try {
      const accepted = await cloud.unlockCreations(account, code);
      if (!current()) return;
      if (!accepted) {
        note.textContent = 'Couldn’t unlock. Check your code or try again later.';
        return;
      }
      const [saved, portraitResult] = await Promise.allSettled([creations.personalCards(), cloud.getAvatar(account)]);
      const pages = saved.value ?? [];
      const avatar = portraitResult.value;
      if (!current()) return;
      gallery.replaceChildren(...getOriginals().map(original), ...pages);
      if (avatar) {
        const portrait = document.createElement('figure');
        portrait.className = 'private-portrait';
        const caption = document.createElement('figcaption');
        caption.textContent = 'My avatar';
        portrait.append(avatarPortrait(avatar), caption);
        gallery.prepend(portrait);
      }
      note.textContent = saved.status === 'rejected' || portraitResult.status === 'rejected'
        ? 'Some personal creations couldn’t load. Lock and reopen to retry.'
        : gallery.childElementCount ? '' : 'Save a blank canvas drawing or name a page in Create to see it here.';
      form.hidden = true;
      relock.hidden = false;
      get('private-state').textContent = 'Open';
      relock.focus({ preventScroll: true });
    } catch {
      if (current()) note.textContent = 'Couldn’t open your creations. Please try again.';
    } finally {
      if (current() && !form.hidden) {
        disable(form, false);
        field.focus({ preventScroll: true });
      }
    }
  });

  return {
    reset() {
      section.open = false;
      lock();
      clearSetup();
    },
  };
}
