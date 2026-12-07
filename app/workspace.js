import { playIntro } from './intro.js';
import { createBookPreview } from './book-preview.js';
import { listArtwork } from './artwork-store.js';

export function createWorkspace({ onLogin, onStartPage }) {
  const workspace = document.getElementById('workspace-view');
  const intro = document.getElementById('logo-intro');
  const accountName = document.getElementById('account-name');
  const profileInitial = document.getElementById('profile-initial');
  const guestLogin = document.getElementById('guest-login');
  const homeLogo = document.getElementById('workspace-home');
  const deviceNote = document.getElementById('device-profile-note');
  const emptyFeed = document.getElementById('home-empty-feed');
  const feed = document.getElementById('home-artwork');
  const feedStatus = document.getElementById('home-feed-status');
  const drafts = document.getElementById('profile-drafts');
  const draftList = document.getElementById('profile-draft-list');
  const draftStatus = document.getElementById('profile-drafts-status');
  const buttons = [...workspace.querySelectorAll('[data-destination]')];
  const panels = [...workspace.querySelectorAll('[data-panel]')];
  let cancelIntro = () => {};
  let signedIn = false;
  let owner;
  let artworkRevision = 0;
  const bookPreview = createBookPreview({
    getOwner: () => owner,
    onHome: () => showPanel('home', true),
    onFinish: () => showPanel('draw', true),
    onArtworkSaved(kind) {
      if (kind === 'post') showPanel('home', true);
      void refreshArtwork(kind);
    },
  });

  function artworkCard(item) {
    const card = document.createElement('article');
    const image = document.createElement('img');
    const caption = document.createElement('p');
    const page = `Jungle Safari · Page ${item.page + 1}`;
    card.className = 'artwork-card';
    image.src = item.art;
    image.alt = `Colored artwork from page ${item.page + 1} of Jungle Safari`;
    image.loading = 'lazy';
    caption.textContent = page;
    if (item.kind === 'draft') {
      const openDraft = document.createElement('button');
      openDraft.type = 'button';
      openDraft.className = 'secondary';
      openDraft.textContent = 'Open draft';
      openDraft.setAttribute('aria-label', `Open draft, ${page}`);
      openDraft.addEventListener('click', () => bookPreview.openDraft(item));
      card.append(image, caption, openDraft);
    } else {
      const name = accountName.cloneNode(true);
      name.removeAttribute('id');
      card.append(name, image, caption);
    }
    return card;
  }

  async function refreshArtwork(action) {
    const revision = ++artworkRevision;
    try {
      const items = await listArtwork(owner);
      if (revision !== artworkRevision) return;
      feed.replaceChildren(...items.filter(item => item.kind === 'post').map(artworkCard));
      draftList.replaceChildren(...items.filter(item => item.kind === 'draft').map(artworkCard));
      feed.hidden = !feed.childElementCount;
      emptyFeed.hidden = !feed.hidden;
      draftStatus.textContent = draftList.childElementCount ? '' : 'No drafts yet.';
      feedStatus.textContent = action === 'post' ? 'Posted to Home.' : '';
    } catch {
      if (revision !== artworkRevision) return;
      draftStatus.textContent = 'Your drafts couldn’t load.';
      feedStatus.textContent = 'Your posts couldn’t load.';
    }
  }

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
      else {
        showPanel(destination, true);
        if (destination === 'draw') bookPreview.resume();
      }
    });
  }
  guestLogin.addEventListener('click', onLogin);
  homeLogo.addEventListener('click', goHome);

  function goHome() {
    if (signedIn) showPanel('home', true);
    else onStartPage();
  }

  function close() {
    cancelIntro();
    bookPreview.close();
    intro.hidden = true;
    workspace.hidden = true;
    signedIn = false;
    owner = undefined;
    artworkRevision += 1;
    feed.replaceChildren();
    draftList.replaceChildren();
    drafts.open = false;
    emptyFeed.hidden = false;
    feed.hidden = true;
    feedStatus.textContent = '';
    draftStatus.textContent = 'No drafts yet.';
    guestLogin.hidden = true;
    deviceNote.hidden = true;
    accountName.textContent = '';
    accountName.hidden = true;
    accountName.style.removeProperty('color');
    profileInitial.textContent = '';
    profileInitial.hidden = true;
  }

  function open(user, { animate = false, focus = false, provider, destination = 'home' } = {}) {
    close();
    signedIn = Boolean(user);
    if (user?.id && provider) owner = `${provider}:${user.id}`;
    homeLogo.setAttribute('aria-label', signedIn ? 'Color Safari home' : 'Color Safari start page');
    guestLogin.hidden = signedIn;
    deviceNote.hidden = !signedIn || provider !== 'device';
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
    if (owner) void refreshArtwork();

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
