import { playIntro } from './intro.js';
import { createBookPreview } from './book-preview.js';

export function createWorkspace({ onLogin, onStartPage }) {
  const workspace = document.getElementById('workspace-view');
  const intro = document.getElementById('logo-intro');
  const accountName = document.getElementById('account-name');
  const profileInitial = document.getElementById('profile-initial');
  const guestLogin = document.getElementById('guest-login');
  const homeLogo = document.getElementById('workspace-home');
  const deviceNote = document.getElementById('device-profile-note');
  const buttons = [...workspace.querySelectorAll('[data-destination]')];
  const panels = [...workspace.querySelectorAll('[data-panel]')];
  const bookPreview = createBookPreview();
  let cancelIntro = () => {};
  let signedIn = false;

  function showPanel(destination, focus) {
    for (const button of buttons) {
      if (button.dataset.destination === destination) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
    for (const panel of panels) {
      panel.hidden = panel.dataset.panel !== destination;
      if (panel.hidden) continue;
      const heading = panel.querySelector('h1');
      document.title = `${destination === 'home' ? 'Home' : heading.textContent} · Color Safari`;
      if (focus) {
        window.scrollTo(0, 0);
        heading.focus({ preventScroll: true });
      }
    }
  }

  for (const button of buttons) {
    button.addEventListener('click', () => {
      const destination = button.dataset.destination;
      if (destination === 'profile' && !signedIn) onLogin();
      else showPanel(destination, true);
    });
  }
  guestLogin.addEventListener('click', onLogin);
  homeLogo.addEventListener('click', () => {
    if (signedIn) showPanel('home', true);
    else onStartPage();
  });

  function close() {
    cancelIntro();
    bookPreview.close();
    intro.hidden = true;
    workspace.hidden = true;
    signedIn = false;
    guestLogin.hidden = true;
    deviceNote.hidden = true;
    accountName.textContent = '';
    accountName.hidden = true;
    accountName.style.removeProperty('color');
    profileInitial.textContent = '';
    profileInitial.hidden = true;
  }

  function open(user, { animate = false, focus = false, deviceProfile = false, destination = 'home' } = {}) {
    close();
    signedIn = Boolean(user);
    homeLogo.setAttribute('aria-label', signedIn ? 'Color Safari home' : 'Color Safari start page');
    guestLogin.hidden = signedIn;
    deviceNote.hidden = !signedIn || !deviceProfile;
    const { username, username_color: color } = user?.user_metadata ?? {};
    const name = typeof username === 'string' ? username.trim().slice(0, 40) : '';
    if (name) {
      accountName.textContent = name;
      accountName.hidden = false;
      if (typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)) accountName.style.color = color;
      const initial = Array.from(name)[0].toUpperCase();
      profileInitial.textContent = initial;
      profileInitial.hidden = false;
    }

    function revealWorkspace() {
      intro.hidden = true;
      workspace.hidden = false;
      showPanel(destination, focus || animate || !signedIn);
    }

    if (!animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      revealWorkspace();
      return;
    }

    intro.hidden = false;
    document.title = 'Color Safari';
    window.scrollTo(0, 0);
    intro.querySelector('button').focus({ preventScroll: true });
    cancelIntro = playIntro(intro, revealWorkspace);
  }

  return {
    open,
    close,
    isOpen: () => !workspace.hidden || !intro.hidden,
  };
}
