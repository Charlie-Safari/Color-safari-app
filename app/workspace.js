import { createHowTo } from './how-to.js';
import { createAvatarMaker } from './avatar-maker.js';
import { artistLevel, appendCoverage } from './levels.js';
import { createPostMenu } from './post-menu.js';
import { feedActions } from './feed-actions.js';
import { createExchange } from './exchange.js';
import { renderExploreCategories } from './explore-categories.js';
import { setupCreatePreview } from './create-preview.js';
import { createUploadPage } from './upload-page.js';
import { artworkLabel, collections } from './coloring-pages.js';
import { currentProjects, renderDrawPages } from './draw-library.js';
import { setupStories } from './stories.js';
import { playIntro } from './intro.js';
import { createBookPreview } from './book-preview.js';
import { createArtistPage } from './artist-page.js';
import { createArtistSettings } from './artist-settings.js';
import { createProfileGallery, isHomePost } from './profile-gallery.js';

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
  const renderStories = setupStories();
  const drawPanel = document.getElementById('draw-panel');
  let projectRevision = 0;
  let savedProjects = [];
  let pageOpener;
  let cancelIntro = () => {};
  let signedIn = false;
  let owner;
  let artworkRevision = 0;
  const openedBooks = new Set();
  let draftRequest = 0;
  const exchange = createExchange({ cloud, refreshProgress, getOwner: () => owner, navigate: showPanel });
  const guide = createHowTo();
  const badge = document.getElementById('artist-level');
  let activity, level, progressRevision = 0;
  async function refreshProgress() {
    const account = owner;
    if (!account) return;
    const request = ++progressRevision;
    try {
      const result = await cloud.progress(account);
      if (account !== owner || request !== progressRevision) return;
      level = artistLevel(result);
      activity = result;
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
  // The studio binds all page buttons once, including the owned pages in Draw.
  renderDrawPages();
  const puzzlePreview = renderExploreCategories();
  for (const choice of workspace.querySelectorAll('[data-draw-page]')) {
    choice.addEventListener('click', () => {
      draftRequest++;
      pageOpener = choice;
    });
  }
  const bookPreview = createBookPreview({
    neon: exchange.neon,
    getOwner: () => owner,
    onGuestSave,
    saveArtworks: (account, items) => cloud.saveArtworks(account, items),
    saveUploadedPage: (account, page, draft) => cloud.saveUploadedPage(account, page, draft),
    getUploadedPage: (account, bookId) => cloud.getUploadedPage(account, bookId),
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
      if (kind === 'post') showPanel('home', true);
      if (kind === 'draft' && !drawPanel.hidden) {
        if (!document.getElementById('draw-studio').open) void refreshProjects();
      } else {
        void refreshArtwork(kind);
      }
    },
  });

  const uploads = createUploadPage({ getOwner: () => owner,
    onUpload: bookPreview.openUploaded, navigate: showPanel });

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

  // The feed currently contains the signed-in artist's posts only. A fragment
  // selects an existing view, never authorizes reads for another account.
  function artistUrl(account) {
    const url = new URL(location.href);
    url.searchParams.delete('color');
    url.hash = artistPath(account);
    return url;
  }
  workspace.addEventListener('click', event => {
    const link = event.target.closest('a.artist-link');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (!owner || link.hash !== artistPath(owner)) return;
    returnPanel = link === accountName ? 'profile' : 'home';
    returnLink = link;
    history.pushState({ artistFrom: returnPanel }, '', link.href);
    showPanel('artist', true);
  });

  function backToSource() {
    showPanel(returnPanel, false);
    const author = returnLink?.dataset.postId;
    const focus = returnLink?.isConnected ? returnLink :
      (author && [...feed.querySelectorAll('.artist-link')].find(link => link.dataset.postId === author)) ||
      document.querySelector('#' + returnPanel + '-panel h1');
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
    } else if (!artistPanel.hidden) backToSource();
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

  const postMenu = createPostMenu({
    feed, getOwner: () => owner, cloud,
    onSaved(item, patch) {
      // A confirmed removal should stay off screen even if the next read fails.
      artworkRevision++;
      const card = [...feed.children].find(node => node.dataset.postId === item.id);
      if (!card) return void refreshArtwork();
      let focus;
      if (patch.remove) {
        focus = (card.nextElementSibling ?? card.previousElementSibling)?.querySelector('.feed-menu-toggle');
        card.remove();
        feed.hidden = !feed.childElementCount;
        emptyFeed.hidden = !feed.hidden;
        feedStatus.textContent = 'Post deleted. Your picture is still in Profile → My artwork.';
      } else {
        const replacement = feedCard({
          ...item, revision: item.revision + 1,
          postCaption: patch.caption ?? item.postCaption, postTags: patch.tags ?? item.postTags,
        });
        card.replaceWith(replacement);
        focus = replacement.querySelector('.feed-menu-toggle');
        feedStatus.textContent = patch.tags ? 'Tags updated.' : 'Caption updated.';
      }
      (focus ?? document.getElementById('home-heading')).focus({ preventScroll: true });
    },
    onConflict() { void refreshArtwork('post-changed'); },
  });

  function feedCard(item) {
    const card = document.createElement('article');
    const image = document.createElement('img');
    const caption = document.createElement('p');
    const page = artworkLabel(item);
    card.className = 'artwork-card';
    card.dataset.postId = item.id;
    image.src = item.art;
    image.alt = item.title || page;
    image.loading = 'lazy';
    caption.textContent = page;
    const name = document.createElement('a');
    name.href = artistUrl(item.owner);
    name.dir = 'auto';
    name.dataset.postId = item.id;
    name.className = accountName.className;
    name.style.color = accountName.style.color;
    name.textContent = accountName.textContent;
    const byline = document.createElement('header');
    byline.className = 'feed-byline';
    byline.append(name, exchange.star());
    postMenu.attach(byline, item);
    card.append(byline, image);
    if (item.postCaption) {
      const text = document.createElement('p');
      text.className = 'feed-caption';
      text.dir = 'auto';
      text.textContent = item.postCaption;
      card.append(text);
    }
    card.append(caption);
    if (item.postTags?.length) {
      const tags = document.createElement('p');
      tags.className = 'feed-tags';
      tags.textContent = item.postTags.map(tag => '#' + tag).join('  ');
      card.append(tags);
    }
    const preview = document.createElement('button');
    preview.type = 'button';
    preview.className = 'secondary';
    preview.textContent = 'View artwork';
    preview.addEventListener('click', () => previewSaved(item, feedStatus));
    appendCoverage(caption, item);
    const actions = feedActions({ item, cloud, getOwner: () => owner,
      selected: activity?.reactions?.[item.id], refresh: refreshProgress });
    actions.querySelector('.feed-share').before(preview);
    card.append(actions);
    return card;
  }

  async function refreshArtwork(action) {
    const revision = ++artworkRevision;
    try {
      const [items, profile] = await Promise.all([cloud.listArtwork(owner), cloud.getArtistProfile(owner), refreshProgress()]);
      if (revision !== artworkRevision) return;
      artist.setPreferences(profile);
      gallery.render(items, profile?.exploredBooks, profile?.earnedCards);
      showcase.render(items, profile);
      postMenu.collapse();
      feed.replaceChildren(...items.filter(isHomePost).map(feedCard));
      feed.hidden = !feed.childElementCount;
      emptyFeed.hidden = !feed.hidden;
      feedStatus.textContent = action === 'post' ? 'Posted to Home.' :
        action === 'post-changed' ? 'This post changed on another device. Home is up to date.' : '';
    } catch {
      if (revision !== artworkRevision) return;
      gallery.failed();
      showcase.failed();
      artist.failed();
      feedStatus.textContent = 'Your posts couldn’t load.';
    }
  }

  function showPanel(destination, focus) {
    if (!artistPanel.hidden && destination !== 'artist') {
      showcase.leave();
      if (owner && location.hash === artistPath(owner)) {
        history.replaceState(null, '', location.pathname + location.search);
      }
    }
    if (destination === 'artist') showcase.identity();
    if (destination !== 'home') postMenu.reset();
    if (destination !== 'explore' && puzzlePreview.open) puzzlePreview.close();
    exchange.visit(destination);
    creations.visit(destination);
    uploads.visit(destination);
    pageOpener = undefined;
    draftRequest++;
    if (destination === 'read') renderStories();
    if (destination === 'draw') void refreshProjects();
    else projectRevision++;
    if (owner && (destination === 'profile' || destination === 'artist')) void refreshArtwork();
    const selectedTab = { artist: 'profile', exchange: 'profile', create: 'explore', photo: 'explore', 'draw-upload': 'draw' }[destination] ?? destination;
    for (const button of buttons) {
      if (button.dataset.destination === selectedTab) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
    const visiblePanel = destination === 'draw-upload' ? 'photo' : destination;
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
    guide.reset();
    maker.reset();
    progressRevision++;
    activity = level = undefined;
    badge.hidden = true;
    badge.textContent = '';
    postMenu.reset();
    if (puzzlePreview.open) puzzlePreview.close();
    exchange.reset();
    showcase.reset();
    creations.reset();
    uploads.reset();
    cancelIntro();
    projectRevision++;
    savedProjects = [];
    projects.clear();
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
    if (owner) accountName.href = artistUrl(owner);
    creations.setArtist(owner, user?.app_metadata?.signup_age_tier ?? user?.user_metadata?.signup_age_tier);
  }

  function open(user, { animate = false, focus = false, provider, linkedPage, destination = 'home' } = {}) {
    close();
    setArtist(user, provider);
    if (owner && location.hash === artistPath(owner) && !linkedPage) {
      destination = 'artist';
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
      void refreshArtwork();
    },
    isOpen: () => !workspace.hidden || !intro.hidden,
    refreshArtwork,
  };
}
