import { collections, ownedPages } from './coloring-pages.js';
import { appendPagePrice } from './pricing.js';

// The library can grow independently. A category without a published,
// unavailable page shows Coming soon instead of a fictional release.
const categories = [
  ['Stories', 'stories'], ['Animals', 'animals'], ['Puzzles', 'puzzles'],
  ['Places', 'places'], ['Holidays', 'holidays'], ['Spiritual', 'spiritual'],
  ['Heritage', 'heritage'], ['Adventures', 'adventures'], ['Party', 'party'],
  ['Greeting Cards', 'greeting-cards'],
];

export function renderExploreCategories() {
  const container = document.getElementById('explore-categories');
  for (const [title, icon] of categories) {
    const card = document.createElement('section');
    card.className = 'explore-category';
    const heading = document.createElement('h2');
    heading.textContent = title;
    const art = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    art.setAttribute('viewBox', '0 0 280 230');
    art.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', 'assets/collection-trails.svg#' + icon);
    art.append(use);
    card.append(art, heading);
    const unavailable = [];
    for (const [bookId, book] of Object.entries(collections)) {
      if (book.kind === 'canvas' || book.exploreOnly || (book.category || book.title) !== title) continue;
      const owned = ownedPages(book);
      for (const [index, page] of book.pages.entries()) {
        if (owned[index]) continue;
        unavailable.push({bookId, index, page});
      }
    }
    if (!unavailable.length) {
      const empty = document.createElement('p');
      empty.textContent = 'Coming soon';
      card.append(empty);
    } else {
      for (const {bookId, index, page} of unavailable) {
        const row = document.createElement('p');
        row.textContent = page.title + ' · Coming soon';
        appendPagePrice(row, bookId, index);
        card.append(row);
      }
    }
    container.append(card);
  }
  const supportTitle = document.querySelector('.awareness-page-copy strong');
  appendPagePrice(supportTitle, 'awareness-and-support', 0);
}
