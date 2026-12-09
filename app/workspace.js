import { setupCreatePreview } from './create-preview.js';
import { artworkLabel, collections, findFreePage } from './coloring-pages.js';
import { createCollectionFollows } from './collection-follows.js';
import { playIntro } from './intro.js';
import { createBookPreview } from './book-preview.js';
import { createArtistSettings } from './artist-settings.js';
import { createProfileGallery } from './profile-gallery.js';

function renderDrawPages() {
  const draw = document.getElementById('draw-panel');
  for (const [bookId, book] of Object.entries(collections)) {
    const pages = document.createElement('div');
    pages.className = 'draw-pages';
    pages.setAttribute('role', 'group');
    pages.setAttribute('aria-label', 'Choose a coloring page');
    book.pages.forEach((page, index) => {
      if (!page.freeSlug) return;
      const choice = document.createElement('button');
      choice.type = 'button';
      choice.dataset.bookId = bookId;
      choice.dataset.drawPage = index;
      choice.setAttribute('aria-haspopup', 'dialog');
      const image = document.createElement('img');
      image.alt = '';
      image.loading = 'lazy';
      image.width = page.width;
      image.height = page.height;
      image.src = page.thumbnail || page.image;
      if (book.kind === 'book') {
        const number = document.createElement('small');
        number.textContent = 'Page ' + (index + 1);
        choice.append(image, number, page.title);
      } else {
        choice.append(image, page.title);
      }
      pages.append(choice);
    });

    // Keep the illustrated Jungle Safari header and give new collections a text heading.
    let section = document.getElementById('draw-' + bookId);
    if (!pages.childElementCount) {
      if (section) section.hidden = true;
      continue;
    }
    if (!section) {
      section = document.createElement('section');
      section.className = 'draw-book';
      section.id = 'draw-' + bookId;
      const heading = document.createElement('h2');
      heading.id = section.id + '-title';
      heading.textContent = book.title;
      section.setAttribute('aria-labelledby', heading.id);
      section.append(heading);
      draw.append(section);
    }
    section.classList.toggle('draw-standalone', book.kind === 'standalone');
    section.append(pages);
  }
}

export function createWorkspace({ onLogin, onStartPage, onGuestSave, cloud }) {
  const workspace = document.getElementById('workspace-view');
  const intro = document.getElementById('logo-intro');
  const creations = setupCreatePreview(document.getElementById('create-panel'), cloud, showPanel);
  const accountName = document.getElementById('account-name');
  const guestLogin = document.getElementById('guest-login');
  const homeLogo = document.getElementById('workspace-home');
  const emptyFeed = document.getElementById('home-empty-feed');
  const feed = document.getElementById('home-artwork');
  const feedStatus = document.getElementById('home-feed-status');
  const buttons = [...workspace.querySelectorAll('[data-destination]')];
  const panels = [...workspace.querySelectorAll('[data-panel]')];
  const collectionDetail = document.getElementById('collection-detail');
  const tryPage = document.getElementById('collection-try');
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
  // The studio binds all page buttons once, including the free pages in Draw.
  renderDrawPages();
  let pageOpener;
  for (const choice of workspace.querySelectorAll('[data-draw-page]')) {
    choice.addEventListener('click', () => { pageOpener = choice; });
  }
  const bookPreview = createBookPreview({
    getOwner: () => owner,
    onGuestSave,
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
    onFinish() {
      if (pageOpener) {
        pageOpener.focus();
        pageOpener = undefined;
      } else {
        showPanel('draw', true);
      }
    },
    onArtworkSaved(kind) {
      if (kind === 'post') showPanel('home', true);
      void refreshArtwork(kind);
    },
  });

  const follows = createCollectionFollows({
    cloud,
    onOpen(page, button) {
      pageOpener = button;
      bookPreview.openFreePage(page);
    },
  });
  document.getElementById('collection-close').addEventListener('click', () => collectionDetail.close());
  for (const trail of workspace.querySelectorAll('[data-try-page]')) {
    trail.addEventListener('click', () => {
      follows.show(trail.dataset.collection);
      const page = findFreePage(trail.dataset.tryPage);
      document.getElementById('collection-art').replaceChildren(trail.querySelector('svg').cloneNode(true));
      document.getElementById('collection-name').textContent = trail.querySelector('strong').textContent;
      document.getElementById('collection-prompt').textContent = trail.dataset.prompt;
      tryPage.hidden = !page;
      if (page) {
        tryPage.textContent = 'Color ' + collections[page.bookId].pages[page.index].title;
        tryPage.onclick = () => {
          collectionDetail.close();
          pageOpener = trail;
          bookPreview.openFreePage(page);
        };
      }
      collectionDetail.showModal();
      collectionDetail.scrollTop = 0;
    });
  }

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
    name.className = accountName.className;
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
    creations.visit(destination);
    pageOpener = undefined;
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
    creations.reset();
    cancelIntro();
    collectionDetail.close();
    follows.setOwner();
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

  function setArtist(user, provider) {
    signedIn = Boolean(user);
    if (user?.id && provider) owner = `${provider}:${user.id}`;
    homeLogo.setAttribute('aria-label', signedIn ? 'Color Safari home' : 'Color Safari start page');
    guestLogin.hidden = signedIn;
    if (user) artist.setUser(user);
    follows.setOwner(owner);
    creations.setArtist(owner, user?.app_metadata?.signup_age_tier ?? user?.user_metadata?.signup_age_tier);
  }

  function open(user, { animate = false, focus = false, provider, linkedPage, destination = 'home' } = {}) {
    close();
    setArtist(user, provider);
    if (owner && destination !== 'profile') void refreshArtwork();

    function revealWorkspace() {
      intro.hidden = true;
      workspace.hidden = false;
      showPanel(destination, focus || animate || !signedIn);
      if (linkedPage) bookPreview.openFreePage(linkedPage);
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
    signInGuest(user, provider) {
      setArtist(user, provider);
      void refreshArtwork();
    },
    isOpen: () => !workspace.hidden || !intro.hidden,
    refreshArtwork,
  };
}
