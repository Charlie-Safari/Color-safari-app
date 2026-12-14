import { blackLightPages } from './black-light-pages.mjs';

const get = id => document.getElementById(id);

export function setupBlackLight({ cloud, getOwner, openPage, exchange }) {
  const dialog = get('black-light');
  const confirm = get('black-light-confirm');
  const approve = get('black-light-approve');
  const cancel = get('black-light-cancel');
  const message = get('black-light-result');
  const shelf = get('black-light-shelf');
  const catalog = get('black-light-pages');
  const notice = get('black-light-notice');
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

  function ask(page) {
    selected = page;
    get('black-light-choice').textContent = page.title;
    get('black-light-preview').src = page.thumbnail;
    message.textContent = '';
    cancel.disabled = approve.disabled = false;
    confirm.showModal();
  }

  approve.addEventListener('click', async () => {
    if (!selected || approve.disabled) return;
    const owner = getOwner(), request = revision, page = selected;
    cancel.disabled = approve.disabled = true;
    message.textContent = 'Checking your wallet…';
    try {
      const result = await cloud.blackLightFile(owner, page.id, 'unlock');
      if (request !== revision || owner !== getOwner()) return;
      if (result.status === 'insufficient') {
        message.textContent = 'You need 1 token. Visit Profile → Exchange to check your balance.';
        return;
      }
      if (!['active', 'unlocked'].includes(result.status) || !Number.isFinite(Date.parse(result.ends_at))) {
        throw new Error('Invalid unlock response.');
      }
      access[page.id] = result.ends_at;
      confirm.close();
      render();
      notice.textContent = page.title + (result.status === 'active' ? ' was already unlocked.' : ' is unlocked for one month.');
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
  cancel.addEventListener('click', () => confirm.close());
  get('black-light-close').addEventListener('click', () => dialog.close());

  function render() {
    const rented = shelf.querySelector('.draw-pages');
    catalog.replaceChildren();
    rented.replaceChildren();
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
      const image = new Image(page.width, page.height);
      image.src = page.thumbnail;
      image.alt = page.description;
      const name = document.createElement('h4');
      name.textContent = page.title;
      card.append(image, name);
      const end = access[page.id];
      if (end && Date.parse(end) > Date.now()) {
        const until = document.createElement('small');
        until.textContent = 'Until ' + new Date(end).toLocaleString(undefined, {dateStyle:'medium', timeStyle:'short'});
        const tile = button(page.title, () => draw(page, tile));
        tile.prepend(image.cloneNode());
        rented.append(tile);
        card.append(until, button('Color', () => draw(page, get('black-light-open'))),
          button('Download PDF', event => download(page, event.currentTarget)));
      } else {
        const buy = button('Unlock · 1 token', () => ask(page));
        buy.disabled = !available;
        buy.setAttribute('aria-label', 'Unlock ' + page.title + ' for 1 token for one month');
        card.append(buy);
      }
      catalog.append(card);
    }
    shelf.hidden = !rented.childElementCount;
  }

  async function refresh() {
    const owner = getOwner(), request = ++revision;
    access = {};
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
      available = true;
      notice.textContent = '';
      render();
    } catch {
      if (request === revision) notice.textContent = 'Unlocks are unavailable right now. Close and reopen to try again.';
    }
  }

  return {
    open() {
      if (!eligible) return;
      dialog.showModal();
      dialog.scrollTop = 0;
      void refresh();
    },
    setTier(tier) { eligible = ['adventurer','seeker','guide'].includes(tier); },
    visit(destination) {
      if (destination !== 'explore') {
        confirm.close();
        dialog.close();
      }
      if (destination === 'draw' && eligible) void refresh();
    },
    reset() {
      ++revision;
      eligible = available = false;
      access = {};
      selected = undefined;
      confirm.close();
      dialog.close();
      shelf.hidden = true;
      shelf.querySelector('.draw-pages').replaceChildren();
      catalog.replaceChildren();
    },
  };
}
