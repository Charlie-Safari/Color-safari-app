import { coloringPageNumber } from './book-numbering.js';
import { appendPagePrice, bookQuote } from './pricing.js';
import { collections, ownedPages } from './coloring-pages.js';
import { artistStats } from './profile-gallery.js';
import { createCreationLock } from './creation-lock.js';

const cards = [
  { id: 'disco-giraffe-0001', title: 'Disco Giraffe #0001',
    image: 'assets/disco-giraffe-0001.webp', achievement: 'First finished drawing' },
];
const get = id => document.getElementById(id);

function cardCarousel() {
  const previous = get('card-prev');
  const next = get('card-next');
  const zoom = get('card-zoom');
  const caption = get('card-caption');
  const dialog = get('card-dialog');
  const image = zoom.querySelector('img');
  let collection = [];
  let index = 0;
  function display() {
    const card = collection[index];
    previous.disabled = next.disabled = collection.length < 2;
    zoom.disabled = !card;
    image.hidden = !card;
    zoom.querySelector('span').hidden = Boolean(card);
    if (!card) {
      image.removeAttribute('src');
      caption.textContent = 'Finish your first drawing to earn Disco Giraffe #0001.';
      return;
    }
    image.src = card.image;
    image.alt = card.title;
    zoom.setAttribute('aria-label', 'Enlarge ' + card.title);
    caption.textContent = card.title + ' · ' + (index + 1) + ' of ' + collection.length;
  }
  function move(delta) {
    if (collection.length < 2) return;
    index = (index + delta + collection.length) % collection.length;
    display();
  }
  previous.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  zoom.closest('.card-stage').addEventListener('keydown', event => {
    if (event.key === 'ArrowRight') move(1);
    if (event.key === 'ArrowLeft') move(-1);
  });
  zoom.addEventListener('click', () => {
    get('card-dialog-title').textContent = collection[index].title;
    dialog.querySelector('img').src = collection[index].image;
    dialog.showModal();
  });
  dialog.querySelector('button').addEventListener('click', () => dialog.close());
  return earned => {
    collection = cards.filter(card => earned?.includes(card.id));
    index = Math.min(index, Math.max(0, collection.length - 1));
    display();
    const awards = get('showcase-awards');
    awards.replaceChildren();
    get('showcase-card-count').textContent = earned ? collection.length : '—';
    if (!earned) {
      caption.textContent = awards.textContent = 'Collection unavailable.';
    } else if (!collection.length) {
      awards.textContent = 'Your first finished drawing will earn a spot here.';
    } else {
      for (const card of collection) {
        const row = document.createElement('p');
        const title = document.createElement('strong');
        title.textContent = card.achievement;
        row.append(title, ' · ' + card.title);
        awards.append(row);
      }
    }
  };
}

function library(openPage) {
  const dialog = get('showcase-book');
  const status = dialog.querySelector('p');
  const coverCaption = document.createElement('small');
  dialog.querySelector('img').before(coverCaption);
  const buy = dialog.querySelector('.primary');
  buy.addEventListener('click', () => { status.textContent = 'Coming soon! Rent for one month with tokens or buy lifetime access with Royal Coins.'; });
  dialog.querySelector('.secondary').addEventListener('click', () => dialog.close());
  const books = Object.entries(collections).filter(([, book]) => book.kind === 'book');
  function bookLink([id, book]) {
    const link = document.createElement('a');
    link.textContent = book.title + ' →';
    link.href = book.purchaseUrl || '#book/' + id;
    if (!book.purchaseUrl) {
      link.setAttribute('aria-haspopup', 'dialog');
      link.addEventListener('click', event => {
        event.preventDefault();
        get('showcase-book-title').textContent = book.title;
        dialog.querySelector('img').src = book.cover;
        const cover = book.sheets?.find(sheet => sheet.colorable === false && sheet.image === book.cover);
        coverCaption.textContent = cover ? cover.title + ' · ' + cover.pageNumber : '';
        coverCaption.hidden = !cover;
        get('showcase-book-quote').textContent = bookQuote(book);
        status.textContent = '';
        dialog.showModal();
      });
    }
    return link;
  }
  const list = get('showcase-books-list');
  const pages = get('showcase-pages-list');
  for (const [bookId, book] of books) {
    ownedPages(book).forEach((page, index) => {
      const link = document.createElement('a');
      const image = new Image(page.width, page.height);
      image.src = page.thumbnail || page.image;
      image.alt = '';
      image.loading = 'lazy';
      link.href = '?color=' + encodeURIComponent(page.slug);
      link.append(image, 'Page ' + coloringPageNumber(book, index) + ' · ' + page.title);
      appendPagePrice(link, bookId, index);
      link.setAttribute('aria-haspopup', 'dialog');
      link.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        openPage({ bookId, index }, link);
      });
      pages.append(link);
    });
  }
  get('showcase-pages-count').textContent = pages.childElementCount;
  // A book visit or the two starter pages never grant a full book.
  return (ownedBookIds = []) => {
    const owned = books.filter(([id]) => ownedBookIds.includes(id));
    get('showcase-books-count').textContent = owned.length;
    list.replaceChildren(...owned.map(bookLink));
    if (!owned.length) {
      const empty = document.createElement('p');
      empty.textContent = 'No full books owned yet.';
      list.append(empty, ...books.map(bookLink));
    }
  };
}

export function createArtistPage(options) {
  const panel = get('artist-panel');
  const name = get('showcase-name');
  const message = get('showcase-message');
  const renderCards = cardCarousel();
  const renderLibrary = library(options.openPage);
  let originals = [];
  const lock = createCreationLock({ ...options, getOriginals: () => originals });
  function identity() {
    const source = get('account-name');
    name.textContent = source.textContent;
    name.style.color = source.style.color;
    name.classList.toggle('username-outline', source.classList.contains('username-outline'));
    get('showcase-avatar').textContent = get('artist-avatar').textContent;
    get('showcase-since').textContent = get('artist-since').textContent;
  }
  function render(items, profile) {
    identity();
    message.textContent = '';
    const stats = artistStats(items, profile?.exploredBooks);
    get('showcase-finished').textContent = stats.pages;
    get('showcase-explored').textContent = stats.books;
    get('showcase-saved').textContent = stats.saved;
    get('showcase-posts').textContent = stats.posts;
    renderCards(profile?.earnedCards);
    renderLibrary(profile?.ownedBookIds);
    originals = items.filter(item => item.bookId === 'blank-canvas' && item.kind === 'draft');
  }
  function leave() {
    for (const details of panel.querySelectorAll('details')) details.open = false;
    for (const dialog of panel.querySelectorAll('dialog[open]')) dialog.close();
    lock.reset();
  }
  function clear() {
    originals = [];
    for (const value of panel.querySelectorAll('dd')) value.textContent = '—';
    renderCards(null);
    renderLibrary();
  }
  clear();
  return {
    render, identity, leave,
    failed() {
      clear();
      message.textContent = 'Couldn’t load this artist’s collection. Reopen the profile to try again.';
    },
    reset() {
      leave();
      clear();
      name.textContent = message.textContent = get('showcase-avatar').textContent = get('showcase-since').textContent = '';
    },
  };
}
