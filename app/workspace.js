import { createProfileActivity } from './profile-activity.js';
import { createWelcomeTour } from './welcome-tour.js';
import { createColorThisShelf } from './color-this-shelf.js';
import { createGuessExpress } from './guess-express.js';
import { createHowTo } from './how-to.js';
import { createAvatarMaker } from './avatar-maker.js';
import { artistLevel } from './levels.js';
import { createHomeFeed } from './home-feed.js';
import { createSafariPageOffer } from './safari-page-offer.js';
import { createExchange } from './exchange.js';
import { setupExploreCategories } from './explore-categories.js';
import { setupBlackLight } from './black-light.js';
import { setupCreatePreview } from './create-preview.js';
import { createUploadPage } from './upload-page.js';
import { collections, findOfficialBookPage, officialOfferPage } from './coloring-pages.js';
import { createMyPagesShelf, currentProjects, renderDrawPages } from './draw-library.js';
import { setupStories } from './stories.js';
import { playIntro } from './intro.js';
import { createBookPreview } from './book-preview.js';
import { createArtistPage } from './artist-page.js';
import { createArtistSettings } from './artist-settings.js';
import { createProfileGallery } from './profile-gallery.js';

export function createWorkspace({ onLogin, onStartPage, onGuestSave, cloud, guessExpressRequest }) {
  const workspace = document.getElementById('workspace-view');
  const intro = document.getElementById('logo-intro');
  const creations = setupCreatePreview(document.getElementById('create-panel'), cloud, showPanel);
  const accountName = document.getElementById('account-name');
  const guestLogin = document.getElementById('guest-login');
  const homeLogo = document.getElementById('workspace-home');
  const homePanel = document.getElementById('home-panel');
  const buttons = [...workspace.querySelectorAll('[data-destination]')];
  const panels = [...workspace.querySelectorAll('[data-panel]')];
  const renderStories = setupStories();
  const drawPanel = document.getElementById('draw-panel');
  let projectRevision = 0;
  let savedProjects = [];
  let pageOpener;
  let cancelIntro = () => {};
  let signedIn = false;
  let owner, currentNameColor;
  let artworkRevision = 0;
  const openedBooks = new Set();
  let draftRequest = 0;
  const exchange = createExchange({ cloud, refreshProgress, getOwner: () => owner, navigate: showPanel });
  const guide = createHowTo();
  const welcomeTour = createWelcomeTour({ cloud, navigate: showPanel });
  const badge = document.getElementById('artist-level');
  let level, progressRevision = 0;
  async function refreshProgress() {
    const account = owner;
    if (!account) return;
    const request = ++progressRevision;
    try {
      const result = await cloud.progress(account);
      if (account !== owner || request !== progressRevision) return;
      level = artistLevel(result);
      badge.textContent = (level.prestige ? '🏅 Prestige ' + level.prestige + ' · ' : '') +
        'Level ' + level.level + ' · ' + level.points.toLocaleString() + ' points';
      badge.hidden = false;
    } catch {
      if (request === progressRevision && !level) badge.hidden = true;
    }
  }
  const maker = createAvatarMaker({
    getOwner: () => owner, getLevel: () => level,
    async load(account) {
      const [portrait] = await Promise.all([cloud.getAvatar(account), refreshProgress()]);
      return portrait;
    },
    save: (account, avatar) => cloud.saveAvatar(account, avatar),
  });
  document.getElementById('avatar-create').addEventListener('click', maker.open);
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
  function withOwnByline(item) {
    return { ...item, authorName: accountName.textContent, authorColor: currentNameColor,
      authorSubscriber: accountName.classList.contains('subscriber-name') };
  }
  async function previewSaved(item, feedback) {
    const account = owner;
    const request = ++draftRequest;
    feedback.textContent = 'Opening artwork…';
    try {
      const full = await cloud.getArtwork(account, item.id);
      if (account !== owner || request !== draftRequest) return;
      feedback.textContent = '';
      bookPreview.openSaved(withOwnByline(full));
    } catch {
      if (account === owner && request === draftRequest) feedback.textContent = 'Your artwork couldn’t load. Try again.';
    }
  }

  async function openDraft(item, feedback, opener) {
    const account = owner;
    const request = ++draftRequest;
    feedback.textContent = 'Opening saved picture…';
    try {
      const artwork = await cloud.getDrawing(account, item.id);
      if (request !== draftRequest || account !== owner) return;
      feedback.textContent = '';
      pageOpener = opener;
      await bookPreview.openDraft(artwork, () => request === draftRequest && account === owner);
    } catch {
      if (request === draftRequest && account === owner) feedback.textContent = 'Your picture couldn’t load. Check your connection and try again.';
    }
  }

  const projects = currentProjects({
    openDraft,
    async removeProject(item) {
      const account = owner;
      await bookPreview.discardProject(item, () => cloud.deleteProject(account, item.id, item.revision));
      if (owner !== account) return;
      savedProjects = savedProjects.filter(project => project.id !== item.id);
      await Promise.all([refreshProjects(), account ? refreshArtwork() : Promise.resolve()]);
    },
    resume(page, opener) {
      draftRequest++;
      pageOpener = opener;
      bookPreview.resume(page);
    },
  });
  const gallery = createProfileGallery({
    previewSaved: item => previewSaved(item, document.getElementById('artist-gallery-status')),
    openDraft: item => openDraft(item, document.getElementById('artist-gallery-status')),
    goDraw: () => showPanel('draw', true),
    async onChangeArtwork(id, patch) {
      const account = owner;
      await cloud.updateArtworkDetails(account, id, patch);
      if (owner === account) await refreshArtwork();
    },
  });
  const activity = createProfileActivity({
    cloud, getOwner: () => owner, onDeleted: refreshArtwork,
    async openPost(account, id, isCurrent) {
      const artwork = await cloud.getArtwork(account, id);
      const post = await cloud.getFeedPost(account, artwork);
      if (isCurrent()) bookPreview.openPublished(withOwnByline(post));
    },
  });
  // The studio binds all page buttons once, including the owned pages in Draw.
  renderDrawPages();
  const blackLight = setupBlackLight({
    cloud, getOwner: () => owner, exchange,
    openPage(page, opener) {
      draftRequest++;
      pageOpener = opener;
      bookPreview.openOwnedPage(page);
    },
  });
  const explore = setupExploreCategories(blackLight.open, () => showPanel('stories', true));
  document.getElementById('stories-back').addEventListener('click', () => {
    showPanel('explore');
    document.getElementById('stories-open')?.focus();
  });
  const guessLink = document.getElementById('guess-express-open');
  const guessExpress = createGuessExpress({
    panel: document.getElementById('guess-express-panel'),
    request: guessExpressRequest, onLogin,
    onBack() {
      showPanel('games');
      guessLink.focus();
    },
  });
  guessLink.addEventListener('click', () => showPanel('guess-express', true));
  const puzzlesLink = document.getElementById('game-puzzles-open');
  puzzlesLink.addEventListener('click', () => showPanel('game-puzzles', true));
  document.getElementById('game-puzzles-back').addEventListener('click', () => {
    showPanel('games');
    puzzlesLink.focus();
  });
  const learningLink = document.getElementById('game-learning-open');
  learningLink.addEventListener('click', () => showPanel('game-learning', true));
  document.getElementById('game-learning-back').addEventListener('click', () => {
    showPanel('games');
    learningLink.focus();
  });
  document.getElementById('game-learning-editions').addEventListener('click', () => {
    showPanel('explore');
    document.getElementById('explore-editions-heading').focus();
  });
  for (const choice of workspace.querySelectorAll('[data-draw-page]')) {
    choice.addEventListener('click', () => {
      draftRequest++;
      pageOpener = choice;
    });
  }
  const bookPreview = createBookPreview({
    neon: exchange.neon,
    getRentalImage: (account, id) => cloud.blackLightFile(account, id, 'png'),
    onPageOffer: (bookId, index, isCurrent) => safariPageOffer.show(bookId, index, pageOpener, isCurrent),
    getOfficialImage: (account, source) => cloud.officialPageFile(account, source, 'png'),
    authorUrl: artistUrl,
    getOwner: () => owner,
    onGuestSave,
    saveArtworks: (account, items, allowTemplate) => cloud.saveArtworks(account, items, allowTemplate),
    saveUploadedPage: (account, page, draft) => cloud.saveUploadedPage(account, page, draft),
    getUploadedPage: (account, bookId, options) => cloud.getUploadedPage(account, bookId, options),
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
    onMediumPacks(bookId) {
      const source = panels.find(panel => !panel.hidden)?.dataset.panel ?? 'draw';
      const opener = pageOpener;
      exchange.openMediumPacks(() => {
        showPanel(source, false);
        pageOpener = opener;
        bookPreview.resume();
      }, bookId === 'blank-canvas' ? 'Back to Canvas' : 'Back to Coloring');
    },
    onTraceFinish: () => showPanel(document.getElementById('photo-panel').classList.contains('quick-upload') ? 'draw' : 'photo', true),
    onFinish(bookId) {
      const opener = pageOpener;
      pageOpener = undefined;
      if (opener?.isConnected) {
        opener.focus();
        if (!drawPanel.hidden) void refreshProjects();
      } else {
        showPanel(collections[bookId]?.exploreOnly ? 'explore' : 'draw', true);
      }
    },
    onArtworkSaved(kind) {
      if (kind === 'post') {
        showPanel('home', true, 'Posted to Home.');
        void refreshProgress();
        return;
      }
      if (kind === 'draft' && !drawPanel.hidden) {
        if (!document.getElementById('draw-studio').open) void refreshProjects();
      } else {
        void refreshArtwork();
      }
    },
  });

  const uploads = createUploadPage({ getOwner: () => owner,
    onUpload: bookPreview.openUploaded, navigate: showPanel,
    onOfficialPage(source, opener, isCurrent) {
      if (officialOfferPage(source.bookId, source.index)) void safariPageOffer.show(source.bookId, source.index, opener, isCurrent);
      else if (source.page.blackLight) void blackLight.open(source.page.id);
      else {
        pageOpener = opener;
        bookPreview.openOwnedPage(source);
      }
    },
  });

  const artistPanel = document.getElementById('artist-panel');
  const back = document.getElementById('showcase-back');
  const showcase = createArtistPage({
    cloud, creations, getOwner: () => owner, openDraft, previewSaved,
    openPage(page, opener) {
      draftRequest++;
      pageOpener = opener;
      bookPreview.openOwnedPage(page);
    },
  });
  let returnPanel = 'profile';
  let returnLink;
  function artistPath(account) {
    return '#artist/' + encodeURIComponent(account.slice('supabase:'.length));
  }

  function artistUrl(account) {
    const url = new URL(location.href);
    url.searchParams.delete('color');
    url.hash = artistPath(account);
    return url;
  }
  function linkedArtist() {
    return /^#artist\/([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})$/i.exec(location.hash)?.[1] ?? null;
  }
  function followArtistLink(event) {
    const link = event.target.closest('a.artist-link');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (!owner) return;
    returnPanel = link === accountName ? 'profile' : 'home';
    const preview = document.getElementById('studio-post-dialog');
    if (preview.open && preview.contains(link)) preview.close();
    returnLink = link;
    history.pushState({ artistFrom: returnPanel }, '', link.href);
    showPanel(link.hash === artistPath(owner) ? 'artist' : 'shared-artist', true);
  }
  workspace.addEventListener('click', followArtistLink);
  const artworkPreview = document.getElementById('studio-post-dialog');
  if (!workspace.contains(artworkPreview)) artworkPreview.addEventListener('click', followArtistLink);

  function backToSource() {
    showPanel(returnPanel, false);
    const focus = returnLink?.isConnected ? returnLink : document.querySelector('#' + returnPanel + '-panel h1');
    focus.focus();
    returnLink = undefined;
  }
  back.addEventListener('click', () => {
    if (history.state?.artistFrom) history.back();
    else backToSource();
  });
  window.addEventListener('popstate', () => {
    if (!owner || workspace.hidden) return;
    if (location.hash === artistPath(owner)) {
      returnPanel = history.state?.artistFrom === 'home' ? 'home' : 'profile';
      showPanel('artist', true);
    } else if (linkedArtist()) showPanel('shared-artist', true);
    else if (!artistPanel.hidden || !homePanel.hidden) backToSource();
  });

  async function refreshProjects() {
    const request = ++projectRevision;
    const active = bookPreview.activeProject();
    projects.render(savedProjects, active, owner && !savedProjects.length && !active ? 'Opening projects…' : '');
    if (!owner) return;
    try {
      const items = await cloud.listCurrentProjects(owner);
      if (request !== projectRevision) return;
      savedProjects = items;
      projects.render(items, bookPreview.activeProject());
    } catch {
      if (request === projectRevision) projects.render(savedProjects, active, 'Couldn’t refresh your projects. Reopen Draw to try again.');
    }
  }

  const myPages = createMyPagesShelf({
    getOwner: () => owner,
    listPages: account => cloud.listUploadedPages(account),
    async openPage(id, opener, isCurrent) {
      const request = ++draftRequest;
      const account = owner;
      pageOpener = opener;
      await bookPreview.openLibraryPage('uploaded-' + id, {
        isCurrent: () => request === draftRequest && owner === account && !drawPanel.hidden && isCurrent(),
      });
    },
  });

  const colorThis = createColorThisShelf({
    getOwner: () => owner,
    listPages: account => cloud.listColorThis(account),
    removePage: (account, id) => cloud.removeColorThis(account, id),
    async openPage(id, opener) {
      const request = ++draftRequest;
      const account = owner;
      pageOpener = opener;
      await bookPreview.openLibraryPage('uploaded-' + id, {
        fromColorThis: true, isCurrent: () => request === draftRequest && owner === account && !drawPanel.hidden,
      });
    },
  });

  const safariPageOffer = createSafariPageOffer({
    cloud, getOwner: () => owner, refreshWallet: exchange.refresh,
    openPage(source, opener) {
      draftRequest++;
      pageOpener = opener;
      bookPreview.openOwnedPage(source);
    },
  });
  const officialShelf = document.getElementById('safari-pages-shelf');
  const officialTiles = officialShelf.querySelector('.draw-pages');
  let officialShelfRevision = 0;

  async function refreshOfficialShelf() {
    const account = owner;
    const request = ++officialShelfRevision;
    officialShelf.hidden = true;
    officialTiles.replaceChildren();
    if (!account) return;
    try {
      const unlocks = await cloud.listOfficialUnlocks(account);
      if (request !== officialShelfRevision || account !== owner || drawPanel.hidden) return;
      for (const unlock of unlocks) {
        const source = findOfficialBookPage(unlock.page_key);
        if (!source || source.free) continue;
        const tile = document.createElement('button');
        tile.type = 'button';
        tile.setAttribute('aria-haspopup', 'dialog');
        if (source.page.thumbnail) {
          const image = new Image(source.page.width, source.page.height);
          cloud.officialPageFile(account, source, 'thumbnail').then(url => {
            if (account === owner && request === officialShelfRevision) image.src = url;
          }).catch(() => { image.remove(); });
          image.alt = '';
          image.loading = 'lazy';
          tile.append(image);
        }
        const hint = document.createElement('small');
        hint.textContent = source.book.title + ' · ' + (unlock.ends_at === 'infinity' ? 'Owned for life' : 'Rented');
        tile.append(hint, source.page.title);
        tile.addEventListener('click', () => {
          safariPageOffer.show(source.bookId, source.index, tile,
            () => !drawPanel.hidden && owner === account && tile.isConnected);
        });
        officialTiles.append(tile);
      }
      officialShelf.hidden = !officialTiles.childElementCount;
    } catch { /* The shelf appears when verified unlocks are available. */ }
  }

  const home = createHomeFeed({
    cloud, getOwner: () => owner, authorUrl: artistUrl, openArtwork: bookPreview.openPublished,
    refreshProgress, goHome: () => showPanel('home', true), openSafariPage: safariPageOffer.show,
    blackLight,
    async colorTemplate(item, opener, isCurrent) {
      const account = owner;
      if (!account || !isCurrent()) return;
      if (item.owner === account || (item.originalOwner === account && item.ownOriginalId)) {
        const request = ++draftRequest;
        const stillOpen = () => request === draftRequest && account === owner && isCurrent();
        let bookId;
        if (item.owner === account) {
          bookId = await cloud.getOwnPostSource(account, item.id);
        } else {
          const current = await cloud.getFeedPost(account, item);
          if (!current.allowTemplate || !current.ownOriginalId) throw new Error('This page is no longer shared.');
          bookId = 'uploaded-' + current.ownOriginalId;
        }
        if (!stillOpen()) return;
        pageOpener = opener;
        await bookPreview.openLibraryPage(bookId, {isCurrent: stillOpen});
        return;
      }
      await cloud.saveColorThis(account, item);
      if (owner === account && isCurrent()) colorThis.added();
    },
  });

  const uploadedSelection = new Set();
  async function refreshUploadedLibrary(account, revision) {
    const host = document.getElementById('uploaded-library');
    const status = document.getElementById('uploaded-library-status');
    const pages = await cloud.listUploadedPages(account);
    if (account !== owner || revision !== artworkRevision) return;
    host.replaceChildren();
    const available = new Set(pages.map(page => page.id));
    for (const id of uploadedSelection) if (!available.has(id)) uploadedSelection.delete(id);
    const update = () => { status.textContent = uploadedSelection.size + ' / 40 pages selected'; };
    for (const [index, page] of pages.entries()) {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = uploadedSelection.has(page.id);
      const pageTitle = page.title || 'Page ' + (index + 1);
      input.setAttribute('aria-label', 'Select ' + pageTitle);
      const image = document.createElement('img');
      image.src = page.image;
      image.alt = '';
      image.loading = 'lazy';
      const text = document.createElement('span');
      text.textContent = pageTitle;
      input.addEventListener('change', () => {
        if (input.checked && uploadedSelection.size >= 40) {
          input.checked = false;
          status.textContent = 'You can select up to 40 pages.';
          return;
        }
        if (input.checked) uploadedSelection.add(page.id);
        else uploadedSelection.delete(page.id);
        update();
      });
      label.append(input, image, text);
      const color = document.createElement('button');
      color.type = 'button';
      color.textContent = 'Color';
      color.addEventListener('click', async () => {
        color.disabled = true;
        try { await bookPreview.openLibraryPage('uploaded-' + page.id); }
        catch (error) { status.textContent = error.message || 'Couldn’t open this page.'; }
        finally { color.disabled = false; }
      });
      const card = document.createElement('div');
      card.append(label, color);
      host.append(card);
    }
    update();
  }

  document.getElementById('order-uploaded-book').addEventListener('click', () => {
    document.getElementById('order-uploaded-status').textContent = uploadedSelection.size === 40
      ? 'Custom book ordering is coming soon.'
      : 'Select 40 pages to create a custom book. Ordering is coming soon.';
  });

  async function refreshArtwork() {
    const revision = ++artworkRevision;
    try {
      const [items, profile] = await Promise.all([cloud.listArtwork(owner), cloud.getArtistProfile(owner), refreshProgress()]);
      if (revision !== artworkRevision) return;
      if (!document.getElementById('profile-panel').hidden) {
        void refreshUploadedLibrary(owner, revision).catch(() => {
          if (revision === artworkRevision) document.getElementById('uploaded-library-status').textContent = 'Couldn’t load your coloring pages. Reopen Profile to try again.';
        });
      }
      artist.setPreferences(profile);
      gallery.render(items, profile?.exploredBooks, profile?.earnedCards);
      showcase.render(items, profile);
    } catch {
      if (revision !== artworkRevision) return;
      gallery.failed();
      showcase.failed();
      artist.failed();
    }
  }

  function showPanel(destination, focus, notice = '') {
    if (destination !== 'profile') activity.reset();
    if (linkedArtist() && destination !== 'artist' && destination !== 'shared-artist') {
      history.replaceState(null, '', location.pathname + location.search);
    }
    if (!artistPanel.hidden && destination !== 'artist') {
      showcase.leave();
    }
    if (destination === 'artist') showcase.identity();
    if (destination === 'home' || destination === 'shared-artist') {
      home.open(destination === 'shared-artist' ? linkedArtist() : null, notice);
    } else {
      home.clear();
      safariPageOffer.close();
    }
    if (destination !== 'explore' && explore.puzzle.open) explore.puzzle.close();
    guessExpress.visit(destination === 'guess-express');
    exchange.visit(destination);
    blackLight.visit(destination);
    creations.visit(destination);
    uploads.visit(destination);
    pageOpener = undefined;
    draftRequest++;
    if (destination === 'stories') renderStories();
    if (destination === 'draw') {
      void refreshProjects();
      void colorThis.visit();
      void myPages.visit();
      void refreshOfficialShelf();
    } else {
      projectRevision++;
      officialShelfRevision++;
    }
    if (owner && (destination === 'profile' || destination === 'artist')) void refreshArtwork();
    const selectedTab = { 'shared-artist': 'home', artist: 'profile', exchange: 'profile', create: 'explore', photo: 'explore', stories: 'explore', 'draw-upload': 'draw', 'game-puzzles': 'games', 'game-learning': 'games', 'guess-express': 'games' }[destination] ?? destination;
    for (const button of buttons) {
      if (button.dataset.destination === selectedTab) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
    const visiblePanel = { 'draw-upload': 'photo', 'shared-artist': 'home' }[destination] ?? destination;
    for (const panel of panels) {
      panel.hidden = panel.dataset.panel !== visiblePanel;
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
      else showPanel(destination, true);
    });
  }
  guestLogin.addEventListener('click', onLogin);
  homeLogo.addEventListener('click', goHome);

  function goHome() {
    if (signedIn) showPanel('home', true);
    else onStartPage();
  }

  function close() {
    returnPanel = 'profile';
    returnLink = undefined;
    accountName.removeAttribute('href');
    activity.reset();
    guide.reset();
    welcomeTour.setOwner(null);
    maker.reset();
    progressRevision++;
    level = undefined;
    badge.hidden = true;
    badge.textContent = '';
    home.clear();
    safariPageOffer.close();
    officialShelfRevision++;
    officialTiles.replaceChildren();
    officialShelf.hidden = true;
    if (explore.puzzle.open) explore.puzzle.close();
    guessExpress.setArtist(null);
    exchange.reset();
    blackLight.reset();
    showcase.reset();
    creations.reset();
    uploads.reset();
    cancelIntro();
    projectRevision++;
    savedProjects = [];
    projects.clear();
    colorThis.clear();
    myPages.reset();
    uploadedSelection.clear();
    document.getElementById('uploaded-library').replaceChildren();
    document.getElementById('uploaded-library-status').textContent = '';
    bookPreview.close();
    intro.hidden = true;
    workspace.hidden = true;
    signedIn = false;
    owner = undefined;
    artworkRevision += 1;
    draftRequest++;
    gallery.reset();
    artist.reset();
    openedBooks.clear();
    guestLogin.hidden = true;
  }

  function setArtist(user, provider) {
    signedIn = Boolean(user);
    currentNameColor = user?.user_metadata?.username_color;
    if (user?.id && provider) owner = `${provider}:${user.id}`;
    guessExpress.setArtist(user);
    welcomeTour.setOwner(owner);
    homeLogo.setAttribute('aria-label', signedIn ? 'Color Safari home' : 'Color Safari start page');
    guestLogin.hidden = signedIn;
    if (user) artist.setUser(user);
    if (owner) accountName.href = artistUrl(owner);
    const ageTier = user?.app_metadata?.signup_age_tier ?? user?.user_metadata?.signup_age_tier;
    explore.setTier(ageTier);
    blackLight.setTier(ageTier);
    creations.setArtist(owner, ageTier);
  }

  function open(user, { animate = false, focus = false, provider, linkedPage, destination = 'home' } = {}) {
    close();
    setArtist(user, provider);
    if (owner && linkedArtist() && !linkedPage) {
      destination = location.hash === artistPath(owner) ? 'artist' : 'shared-artist';
      returnPanel = history.state?.artistFrom === 'home' ? 'home' : 'profile';
    }
    if (owner && destination !== 'profile' && destination !== 'artist') void refreshArtwork();

    function revealWorkspace() {
      intro.hidden = true;
      workspace.hidden = false;
      showPanel(destination, focus || animate || !signedIn);
      if (linkedPage) bookPreview.openOwnedPage(linkedPage);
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
      if (!homePanel.hidden) home.open(null);
      void refreshArtwork();
    },
    isOpen: () => !workspace.hidden || !intro.hidden,
    prepareUpdate: bookPreview.prepareUpdate,
    refreshArtwork,
  };
}
