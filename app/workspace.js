import { artworkLabel } from './coloring-pages.js';
import { playIntro } from './intro.js';
import { createBookPreview } from './book-preview.js';
import { createArtistSettings } from './artist-settings.js';
import { createProfileGallery } from './profile-gallery.js';

export function createWorkspace({ onLogin, onStartPage, cloud }) {
  const workspace = document.getElementById('workspace-view');
  const intro = document.getElementById('logo-intro');
  const accountName = document.getElementById('account-name');
  const guestLogin = document.getElementById('guest-login');
  const homeLogo = document.getElementById('workspace-home');
  const emptyFeed = document.getElementById('home-empty-feed');
  const feed = document.getElementById('home-artwork');
  const feedStatus = document.getElementById('home-feed-status');
  const buttons = [...workspace.querySelectorAll('[data-destination]')];
  const panels = [...workspace.querySelectorAll('[data-panel]')];
  let cancelIntro = () => {};
  let signedIn = false;
  let owner;
  let artworkRevision = 0;
  const openedBooks = new Set();
  let draftRequest = 0;
  const artist = createArtistSettings({
    async onSave(preferences) {
      const account = owner;
      const saved = await cloud.saveArtistProfile(account, preferences);
      if (owner === account) {
        artist.setPreferences(saved);
        await refreshArtwork();
      }
    },
  });
  async function previewSaved(item, feedback) {
    const account = owner;
    const request = ++draftRequest;
    feedback.textContent = 'Opening artwork…';
    try {
      const full = await cloud.getArtwork(account, item.id);
      if (account !== owner || request !== draftRequest) return;
      feedback.textContent = '';
      bookPreview.openSaved(full);
    } catch {
      if (account === owner && request === draftRequest) feedback.textContent = 'Your artwork couldn’t load. Try again.';
    }
  }

  const gallery = createProfileGallery({
    previewSaved: item => previewSaved(item, document.getElementById('artist-gallery-status')),
    async openDraft(item) {
      const account = owner;
      const request = ++draftRequest;
      const feedback = document.getElementById('artist-gallery-status');
      feedback.textContent = 'Opening saved picture…';
      try {
        const artwork = await cloud.getDrawing(account, item.id);
        if (request !== draftRequest || account !== owner) return;
        feedback.textContent = '';
        bookPreview.openDraft(artwork);
      } catch {
        if (request === draftRequest && account === owner) feedback.textContent = 'Your picture couldn’t load. Check your connection and try again.';
      }
    },
    goDraw: () => showPanel('draw', true),
    async onChangeArtwork(id, patch) {
      const account = owner;
      await cloud.updateArtworkDetails(account, id, patch);
      if (owner === account) await refreshArtwork();
    },
  });
  const bookPreview = createBookPreview({
    getOwner: () => owner,
    saveArtworks: (account, items) => cloud.saveArtworks(account, items),
    async onBookOpened(bookId) {
      const account = owner;
      if (!account || openedBooks.has(bookId)) return;
      openedBooks.add(bookId);
      try {
        await cloud.recordBookOpened(account, bookId);
      } catch {
        if (account === owner) openedBooks.delete(bookId);
      }
    },
    onHome: () => showPanel('home', true),
    onFinish(bookId) {
      if (bookId === 'awareness-and-support') {
        showPanel('explore', false);
        document.querySelector('.awareness-page').focus();
      } else {
        showPanel('draw', true);
      }
    },
    onArtworkSaved(kind) {
      if (kind === 'post') showPanel('home', true);
      void refreshArtwork(kind);
    },
  });

  function feedCard(item) {
    const card = document.createElement('article');
    const image = document.createElement('img');
    const caption = document.createElement('p');
    const page = artworkLabel(item);
    card.className = 'artwork-card';
    image.src = item.art;
    image.alt = item.title || page;
    image.loading = 'lazy';
    caption.textContent = item.title ? item.title + ' · ' + page : page;
    const name = document.createElement('p');
    name.className = 'username';
    name.style.color = accountName.style.color;
    name.textContent = accountName.textContent;
    card.append(name, image, caption);
    if (item.tags?.length) {
      const tags = document.createElement('p');
      tags.textContent = item.tags.map(tag => '#' + tag).join('  ');
      card.append(tags);
    }
    const preview = document.createElement('button');
    preview.type = 'button';
    preview.className = 'secondary';
    preview.textContent = 'View artwork';
    preview.addEventListener('click', () => previewSaved(item, feedStatus));
    card.append(preview);
    return card;
  }

  async function refreshArtwork(action) {
    const revision = ++artworkRevision;
    try {
      const [items, profile] = await Promise.all([cloud.listArtwork(owner), cloud.getArtistProfile(owner)]);
      if (revision !== artworkRevision) return;
      artist.setPreferences(profile);
      gallery.render(items, profile?.exploredBooks, profile?.earnedCards);
      feed.replaceChildren(...items.filter(item => item.kind === 'post').map(feedCard));
      feed.hidden = !feed.childElementCount;
      emptyFeed.hidden = !feed.hidden;
      feedStatus.textContent = action === 'post' ? 'Posted to Home.' : '';
    } catch {
      if (revision !== artworkRevision) return;
      gallery.failed();
      artist.failed();
      feedStatus.textContent = 'Your posts couldn’t load.';
    }
  }

  function showPanel(destination, focus) {
    draftRequest++;
    if (destination === 'profile' && owner) void refreshArtwork();
    for (const button of buttons) {
      if (button.dataset.destination === destination) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
    for (const panel of panels) {
      panel.hidden = panel.dataset.panel !== destination;
      if (panel.hidden) continue;
      const heading = panel.querySelector('h1');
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
    draftRequest++;
    feed.replaceChildren();
    gallery.reset();
    artist.reset();
    openedBooks.clear();
    emptyFeed.hidden = false;
    feed.hidden = true;
    feedStatus.textContent = '';
    guestLogin.hidden = true;
  }

  function open(user, { animate = false, focus = false, provider, destination = 'home' } = {}) {
    close();
    signedIn = Boolean(user);
    if (user?.id && provider) owner = `${provider}:${user.id}`;
    homeLogo.setAttribute('aria-label', signedIn ? 'Color Safari home' : 'Color Safari start page');
    guestLogin.hidden = signedIn;
    if (user) artist.setUser(user);
    if (owner && destination !== 'profile') void refreshArtwork();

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
    window.scrollTo(0, 0);
    intro.querySelector('button').focus({ preventScroll: true });
    cancelIntro = playIntro(intro, revealWorkspace);
  }

  return {
    open,
    close,
    isOpen: () => !workspace.hidden || !intro.hidden,
    refreshArtwork,
  };
}
