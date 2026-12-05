import { playIntro } from './intro.js';

export function createWorkspace(onLogin) {
  const workspace = document.getElementById('workspace-view');
  const intro = document.getElementById('logo-intro');
  const accountName = document.getElementById('account-name');
  const profileInitial = document.getElementById('profile-initial');
  const guestLogin = document.getElementById('guest-login');
  const confirmation = document.getElementById('home-confirmation');
  const buttons = [...workspace.querySelectorAll('[data-destination]')];
  const panels = [...workspace.querySelectorAll('[data-panel]')];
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

  function close() {
    cancelIntro();
    intro.hidden = true;
    workspace.hidden = true;
    signedIn = false;
    guestLogin.hidden = true;
    confirmation.hidden = true;
    accountName.textContent = '';
    accountName.hidden = true;
    accountName.style.removeProperty('color');
    profileInitial.textContent = '';
    profileInitial.hidden = true;
  }

  function open(user, { animate = false, awaitingConfirmation = false } = {}) {
    close();
    signedIn = Boolean(user);
    guestLogin.hidden = signedIn;
    confirmation.hidden = signedIn || !awaitingConfirmation;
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

    function revealHome() {
      intro.hidden = true;
      workspace.hidden = false;
      showPanel('home', animate || !signedIn);
    }

    if (!animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      revealHome();
      return;
    }

    intro.hidden = false;
    document.title = 'Color Safari';
    window.scrollTo(0, 0);
    intro.querySelector('button').focus({ preventScroll: true });
    cancelIntro = playIntro(intro, revealHome);
  }

  return {
    open,
    close,
    isOpen: () => !workspace.hidden || !intro.hidden,
    isSignedIn: () => signedIn,
  };
}
