import { blackLightPages, hasBlackLightAccess, ownedForLife } from './black-light-pages.mjs';
import { officialPageSource } from './coloring-pages.js';
import { clearMistSpot, mistPreview } from './safari-mist.js';

const get = id => document.getElementById(id);

export function setupBlackLight({ cloud, getOwner, openPage, exchange }) {
  const dialog = get('black-light');
  const confirm = get('black-light-confirm');
  const approve = get('black-light-approve');
  const cancel = get('black-light-cancel');
  const message = get('black-light-result');
  const shelf = get('black-light-shelf');
  const catalog = get('black-light-pages');
  const preview = get('black-light-preview');
  const thumbnails = new Map();
  const notice = get('black-light-notice');
  const library = get('showcase-pages-list');
  let galleryOpener;
  let accessOwner;
  let revision = 0, access = {}, selected, available = false, eligible = false;

  function button(label, action) {
    const node = document.createElement('button');
    node.type = 'button';
    node.textContent = label;
    node.addEventListener('click', action);
    return node;
  }

  function draw(page, opener) {
    dialog.close();
    openPage({ bookId: page.slug, index: 0 }, opener);
  }

  async function download(page, control) {
    const request = revision;
    const owner = getOwner();
    control.disabled = true;
    try {
      const blob = await cloud.blackLightFile(owner, page.id, 'pdf');
      if (request !== revision || owner !== getOwner()) return;
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = page.id + '.pdf';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    } catch {
      if (request === revision) notice.textContent = 'Couldn’t download the PDF. Reopen Black Light to check your access.';
    } finally { control.disabled = false; }
  }

  function pagePreview(page) {
    if (!hasBlackLightAccess(access[page.id])) return mistPreview(page, officialPageSource(page.slug, 0).key);
    const image = new Image(page.width, page.height);
    image.alt = page.description;
    const owner = getOwner();
    // One authenticated small thumbnail shared by the gallery, library and Draw.
    if (!thumbnails.has(page.id)) {
      thumbnails.set(page.id, cloud.blackLightFile(owner, page.id, 'thumbnail'));
    }
    const thumbnail = thumbnails.get(page.id);
    thumbnail.then(url => {
      if (owner === getOwner() && hasBlackLightAccess(access[page.id])) image.src = url;
    }).catch(() => {
      if (thumbnails.get(page.id) === thumbnail) thumbnails.delete(page.id);
      image.src = page.thumbnail;
    });
    return image;
  }

  function ask(page, action) {
    selected = { page, action };
    const own = action === 'own';
    const renting = hasBlackLightAccess(access[page.id]);
    get('black-light-choice').textContent = page.title;
    clearMistSpot(dialog);
    preview.replaceChildren(pagePreview(page));
    get('black-light-terms').textContent = own
      ? 'Spend 1 Royal Coin to own this page for life on this account? Color and download it anytime.' +
        (renting ? ' Your rental token won’t be refunded.' : '') + ' Neon is sold separately.'
      : 'Spend 1 token to rent this page for one month from today? It won’t renew automatically. Neon is sold separately.';
    approve.textContent = own ? 'Spend 1 Royal Coin' : 'Spend 1 token';
    approve.classList.toggle('royal', own);
    message.textContent = '';
    cancel.disabled = approve.disabled = false;
    confirm.showModal();
  }

  approve.addEventListener('click', async () => {
    if (!selected || approve.disabled) return;
    const owner = getOwner(), request = revision, { page, action } = selected;
    cancel.disabled = approve.disabled = true;
    message.textContent = 'Checking your wallet…';
    try {
      const result = await cloud.blackLightFile(owner, page.id, action);
      if (request !== revision || owner !== getOwner()) return;
      if (result.status === 'insufficient') {
        message.textContent = 'You need ' + (action === 'own' ? '1 Royal Coin' : '1 token') +
          '. Visit Profile → Exchange to check your balance.';
        return;
      }
      const lifetime = ownedForLife(result.ends_at);
      const valid = action === 'own' ? lifetime && ['purchased', 'owned'].includes(result.status)
        : result.status === 'active' || (result.status === 'unlocked' && !lifetime);
      if (!valid || !hasBlackLightAccess(result.ends_at)) {
        throw new Error('Invalid unlock response.');
      }
      access[page.id] = result.ends_at;
      confirm.close();
      render();
      notice.textContent = page.title + (lifetime ? ' is yours for life.' :
        result.status === 'active' ? ' was already unlocked.' : ' is unlocked for one month.');
      void exchange.refresh();
      catalog.querySelector('[data-page="' + page.id + '"] button')?.focus();
    } catch {
      if (request !== revision) return;
      message.textContent = 'Couldn’t confirm the unlock. Reopen Black Light to check your access.';
    } finally { if (request === revision) cancel.disabled = false; }
  });
  confirm.addEventListener('cancel', event => {
    if (cancel.disabled) event.preventDefault();
  });
  confirm.addEventListener('close', () => {
    clearMistSpot(preview);
    preview.replaceChildren();
    selected = undefined;
  });
  dialog.addEventListener('close', () => clearMistSpot(catalog));
  cancel.addEventListener('click', () => confirm.close());
  get('black-light-close').addEventListener('click', () => dialog.close());

  function clearLibrary() {
    library.querySelectorAll('[data-black-light]').forEach(tile => tile.remove());
    get('showcase-pages-count').textContent = library.childElementCount;
  }

  function pageTile(page, label) {
    const tile = button(label, () => draw(page, tile));
    const thumbnail = pagePreview(page);
    thumbnail.alt = '';
    tile.prepend(thumbnail);
    tile.setAttribute('aria-haspopup', 'dialog');
    return tile;
  }

  function render() {
    const tiles = shelf.querySelector('.draw-pages');
    clearMistSpot(catalog);
    catalog.replaceChildren();
    tiles.replaceChildren();
    get('black-light-hint').hidden = blackLightPages.every(page => hasBlackLightAccess(access[page.id]));
    clearLibrary();
    let lastLevel;
    for (const page of blackLightPages) {
      if (lastLevel !== page.level) {
        lastLevel = page.level;
        const heading = document.createElement('h3');
        heading.textContent = page.level;
        catalog.append(heading);
      }
      const card = document.createElement('article');
      card.dataset.page = page.id;
      const image = pagePreview(page);
      const name = document.createElement('h4');
      name.textContent = page.title;
      card.append(image, name);
      const end = access[page.id];
      const owned = ownedForLife(end);
      if (hasBlackLightAccess(end)) {
        const until = document.createElement('small');
        until.textContent = owned ? 'Owned for life' :
          'Until ' + new Date(end).toLocaleString(undefined, {dateStyle:'medium', timeStyle:'short'});
        tiles.append(pageTile(page, page.title + (owned ? ' · Owned for life' : ' · Rented')));
        if (owned) {
          const tile = pageTile(page, page.title);
          tile.dataset.blackLight = page.id;
          library.append(tile);
        }
        card.append(until, button('Color', () => draw(page, galleryOpener)),
          button('Download PDF', event => download(page, event.currentTarget)));
      } else {
        const rent = button('Rent · 1 token', () => ask(page, 'unlock'));
        rent.disabled = !available;
        rent.setAttribute('aria-label', 'Rent ' + page.title + ' for one month for 1 token');
        card.append(rent);
      }
      if (!owned) {
        const buy = button('Own · 1 Royal Coin', () => ask(page, 'own'));
        buy.className = 'royal';
        buy.disabled = !available;
        buy.setAttribute('aria-label', 'Own ' + page.title + ' for life for 1 Royal Coin');
        card.append(buy);
      }
      catalog.append(card);
    }
    get('showcase-pages-count').textContent = library.childElementCount;
    shelf.hidden = !tiles.childElementCount;
  }

  async function refresh() {
    const owner = getOwner(), request = ++revision;
    if (accessOwner !== owner || !eligible) {
      accessOwner = owner;
      access = {};
      thumbnails.clear();
    }
    available = false;
    notice.textContent = 'Checking access…';
    render();
    if (!owner || !eligible) {
      notice.textContent = 'Log in with a 13+ profile to unlock pages.';
      return;
    }
    try {
      const entries = await cloud.blackLightAccess(owner);
      if (request !== revision || owner !== getOwner()) return;
      access = entries || {};
      for (const id of thumbnails.keys()) {
        if (!hasBlackLightAccess(access[id])) thumbnails.delete(id);
      }
      available = true;
      notice.textContent = '';
      render();
    } catch {
      if (request === revision) notice.textContent = 'Unlocks are unavailable right now. Close and reopen to try again.';
    }
  }

  return {
    get eligible() { return eligible; },
    async open(pageId, opener = get('black-light-open')) {
      if (!eligible) return;
      galleryOpener = opener;
      if (!dialog.open) dialog.showModal();
      dialog.scrollTop = 0;
      await refresh();
      if (dialog.open && blackLightPages.some(page => page.id === pageId)) {
        catalog.querySelector('[data-page="' + pageId + '"]')?.scrollIntoView({ block: 'center' });
      }
    },
    setTier(tier) { eligible = ['adventurer','seeker','guide'].includes(tier); },
    visit(destination) {
      if (destination !== 'explore') {
        confirm.close();
        dialog.close();
      }
      if ((destination === 'draw' || destination === 'artist') && eligible) void refresh();
    },
    reset() {
      ++revision;
      eligible = available = false;
      accessOwner = galleryOpener = undefined;
      thumbnails.clear();
      clearMistSpot(dialog);
      clearMistSpot(confirm);
      access = {};
      selected = undefined;
      confirm.close();
      dialog.close();
      shelf.hidden = true;
      clearLibrary();
      shelf.querySelector('.draw-pages').replaceChildren();
      catalog.replaceChildren();
    },
  };
}
