import { coloringPageNumber } from './book-numbering.js';
import { officialBookPage } from './coloring-pages.js';

export function createSafariPageOffer({ cloud, getOwner, openPage, refreshWallet }) {
  const dialog = document.getElementById('safari-page-offer');
  const close = document.getElementById('safari-page-close');
  const choices = document.getElementById('safari-page-choices');
  const preview = document.getElementById('safari-page-preview');
  const status = document.getElementById('safari-page-status');
  const buttons = [...choices.querySelectorAll('button')];
  let active;

  function closeOffer() {
    active = null;
    if (dialog.open) dialog.close();
  }

  function openDrawing(request) {
    const { source, opener } = request;
    closeOffer();
    openPage(source, opener);
  }

  async function show(bookId, index, opener, isCurrent) {
    const source = officialBookPage(bookId, index);
    if (!source || !isCurrent()) return;
    if (source.free) {
      openPage(source, opener);
      return;
    }
    const owner = getOwner();
    const request = { owner, source, opener, isCurrent };
    active = request;
    document.getElementById('safari-page-edition').textContent =
      source.book.title + ' · Page ' + coloringPageNumber(source.book, source.index);
    document.getElementById('safari-page-title').textContent = source.page.title;
    preview.hidden = !source.page.thumbnail;
    if (source.page.thumbnail) preview.querySelector('img').src = source.page.thumbnail;
    else preview.querySelector('img').removeAttribute('src');
    choices.hidden = true;
    status.textContent = 'Checking page access…';
    if (!dialog.open) dialog.showModal();
    try {
      const result = await cloud.officialPageFile(owner, source, 'status');
      if (active !== request || owner !== getOwner() || !isCurrent()) return;
      if (result.access === 'owned' || result.access === 'rented') openDrawing(request);
      else if (result.access === 'locked') {
        choices.hidden = false;
        for (const button of buttons) button.disabled = false;
        status.textContent = '';
      } else status.textContent = 'This official page is currently unavailable.';
    } catch {
      if (active === request) status.textContent = owner ? 'This page couldn’t load. Try again from Home.' : 'Sign in to unlock this page.';
    }
  }

  close.addEventListener('click', closeOffer);
  dialog.addEventListener('cancel', () => { active = null; });
  for (const button of buttons) {
    button.addEventListener('click', async () => {
      const request = active;
      if (!request || request.busy || !request.isCurrent()) return;
      request.busy = true;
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
          for (const option of buttons) option.disabled = false;
        }
      }
    });
  }
  return { show, close: closeOffer };
}
