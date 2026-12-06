export function createBookPreview() {
  const get = id => document.getElementById(id);
  const preview = get('book-preview-dialog');
  const offer = get('book-offer-dialog');
  const openPreview = get('book-preview-open');
  const buyDigital = get('book-buy-digital');
  const buyPaperback = get('book-buy-paperback');
  const offerMessage = get('book-offer-message');
  const pageButtons = [get('book-page-one'), get('book-page-two'), get('book-page-locked')];
  const pageViews = [get('book-page-one-art'), get('book-page-two-art'), get('book-locked-view')];

  function showPage(index) {
    for (const [position, button] of pageButtons.entries()) {
      const selected = position === index;
      button.setAttribute('aria-pressed', String(selected));
      pageViews[position].hidden = !selected;
    }
  }

  for (const [index, button] of pageButtons.entries()) {
    button.addEventListener('click', () => showPage(index));
  }
  openPreview.addEventListener('click', () => {
    showPage(0);
    preview.showModal();
  });
  get('book-preview-close').addEventListener('click', () => preview.close());
  get('book-see-formats').addEventListener('click', () => {
    preview.close();
    buyDigital.focus();
  });

  for (const [button, format] of [[buyDigital, 'digital book'], [buyPaperback, 'paperback']]) {
    button.addEventListener('click', () => {
      offerMessage.textContent = `Buying the Jungle Safari ${format} is coming soon.`;
      offer.showModal();
    });
  }
  get('book-offer-close').addEventListener('click', () => offer.close());

  return {
    close() {
      if (preview.open) preview.close();
      if (offer.open) offer.close();
    },
  };
}
