import { clearMistSpot, mistPreview } from './safari-mist.js';
import { coloringPageNumber } from './book-numbering.js';
import { officialOfferPage } from './coloring-pages.js';

export function createSafariPageOffer({ cloud, getOwner, openPage, refreshWallet }) {
  const dialog = document.getElementById('safari-page-offer');
  const close = document.getElementById('safari-page-close');
  const choices = document.getElementById('safari-page-choices');
  const preview = document.getElementById('safari-page-preview');
  const status = document.getElementById('safari-page-status');
  const browse = document.getElementById('safari-page-browse');
  const previous = document.getElementById('safari-page-prev');
  const next = document.getElementById('safari-page-next');
  const buttons = [...choices.querySelectorAll('button')];
  let active;

  function closeOffer() {
    active = null;
    clearMistSpot(preview);
    preview.replaceChildren();
    if (dialog.open) dialog.close();
  }

  function openDrawing(request) {
    const { source, opener } = request;
    closeOffer();
    openPage(source, opener);
  }

  async function show(bookId, index, opener, isCurrent) {
    const source = officialOfferPage(bookId, index);
    if (!source || !isCurrent()) return;
    if (source.free) {
      closeOffer();
      openPage(source, opener);
      return;
    }
    const owner = getOwner();
    const request = { owner, source, opener, isCurrent };
    active = request;
    browse.inert = false;
    browse.hidden = source.book.kind !== 'book';
    previous.disabled = index === 0;
    next.disabled = index === source.book.pages.length - 1;
    document.getElementById('safari-page-edition').textContent =
      source.book.title + ' · Page ' + coloringPageNumber(source.book, source.index);
    document.getElementById('safari-page-title').textContent = source.page.title;
    clearMistSpot(preview);
    preview.replaceChildren();
    preview.hidden = true;
    function showMist() {
      if (!source.page.thumbnail) return;
      preview.hidden = false;
      const tip = document.createElement('p');
      tip.className = 'mist-hint';
      tip.textContent = 'Tap anywhere to peek for two seconds.';
      preview.append(mistPreview(source.page, source.key), tip);
    }
    choices.hidden = true;
    status.textContent = 'Checking page access…';
    if (!dialog.open) dialog.showModal();
    try {
      const result = await cloud.officialPageFile(owner, source, 'status');
      if (active !== request || owner !== getOwner() || !isCurrent()) return;
      if (result.access === 'owned' || result.access === 'rented') openDrawing(request);
      else if (result.access === 'locked') {
        showMist();
        choices.hidden = false;
        for (const button of buttons) button.disabled = false;
        status.textContent = '';
      } else status.textContent = 'This official page is currently unavailable.';
    } catch {
      if (active !== request || owner !== getOwner() || !isCurrent()) return;
      showMist();
      status.textContent = owner ? 'This page couldn’t load. Reopen it to try again.' : 'Sign in to unlock this page.';
    }
  }

  function turn(delta) {
    if (!active || active.busy) return;
    const { source, opener, isCurrent } = active;
    void show(source.bookId, source.index + delta, opener, isCurrent);
  }
  previous.addEventListener('click', () => turn(-1));
  next.addEventListener('click', () => turn(1));
  close.addEventListener('click', closeOffer);
  dialog.addEventListener('cancel', closeOffer);
  for (const button of buttons) {
    button.addEventListener('click', async () => {
      const request = active;
      if (!request || request.busy || !request.isCurrent()) return;
      request.busy = true;
      browse.inert = true;
      for (const option of buttons) option.disabled = true;
      status.textContent = 'Unlocking your page…';
      try {
        const action = button.dataset.safariPagePay === 'royal' ? 'own' : 'rent';
        const result = await cloud.officialPageFile(request.owner, request.source, action);
        if (getOwner() !== request.owner) return;
        void refreshWallet();
        if (active !== request || !request.isCurrent()) return;
        if (result.access === 'owned' || result.access === 'rented') openDrawing(request);
        else status.textContent = result.insufficient ? 'Your balance is too low for that option.' : 'This page is currently unavailable.';
      } catch {
        if (active === request) status.textContent = 'Couldn’t confirm that unlock. Reopen the page to check access.';
      } finally {
        if (active === request) {
          request.busy = false;
          browse.inert = false;
          for (const option of buttons) option.disabled = false;
        }
      }
    });
  }
  return { show, close: closeOffer };
}
