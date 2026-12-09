import { coloringPageCount, coloringPageNumber } from './book-numbering.js';
import { appendCoverage } from './levels.js';
import { appendPagePrice } from './pricing.js';
import { collections, defaultBookId, ownedPages } from './coloring-pages.js';

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function thumbnail(src, width, height) {
  const image = new Image(width, height);
  image.alt = '';
  image.loading = 'lazy';
  image.src = src;
  return image;
}

function bookHeading(book) {
  const header = element('header', 'draw-book-header');
  if (book.cover) header.append(thumbnail(book.cover, 1080, 720));
  const title = element('h4', 'jungle-wordmark');
  title.setAttribute('aria-label', book.title);
  for (const word of book.title.split(' ')) {
    const span = element('span');
    span.setAttribute('aria-hidden', 'true');
    for (const letter of word) span.append(element('i', '', letter));
    if (title.childElementCount) title.append(' ');
    title.append(span);
  }
  const details = element('div');
  details.append(title);
  if (book.kind === 'book') details.append(element('small', '', coloringPageCount(book)));
  header.append(details);
  return header;
}

// Only pages an artist can open immediately belong here. The blank sheet
// has its own launcher, and Awareness and Support lives in Explore.
export function renderDrawPages() {
  // The blank sheet and awareness feature use illustrated launchers in the HTML.
  for (const choice of document.querySelectorAll('.blank-launch, .awareness-page')) {
    const target = choice.querySelector('.blank-copy strong, .awareness-page-copy strong');
    appendPagePrice(target, choice.dataset.bookId, Number(choice.dataset.drawPage));
  }
  const categories = new Map();
  const container = document.getElementById('draw-categories');
  for (const [bookId, book] of Object.entries(collections)) {
    if (book.exploreOnly || book.kind === 'canvas') continue;
    const pages = ownedPages(book);
    if (!pages.length) continue;
    const category = book.category || book.title;
    if (!categories.has(category)) {
      const group = element('section', 'draw-category');
      group.append(element('h3', '', category));
      categories.set(category, group);
      container.append(group);
    }
    const section = element('section', 'draw-book');
    section.id = 'draw-' + bookId;
    section.setAttribute('aria-label', book.title);
    if (category !== book.title) section.append(bookHeading(book));
    const choices = element('div', 'draw-pages');
    pages.forEach((page, index) => {
      const choice = element('button');
      choice.type = 'button';
      choice.dataset.bookId = bookId;
      choice.dataset.drawPage = index;
      choice.setAttribute('aria-haspopup', 'dialog');
      choice.append(thumbnail(page.thumbnail || page.image, page.width, page.height));
      const info = element('small');
      if (book.kind === 'book') info.append('Page ' + coloringPageNumber(book, index), element('span', 'page-owned', 'Owned'));
      appendPagePrice(info, bookId, index);
      choice.append(info);
      choice.append(page.title);
      choices.append(choice);
    });
    section.append(choices);
    categories.get(category).append(section);
  }
  container.parentElement.hidden = !categories.size;
}

export function currentProjects({ openDraft, resume }) {
  const list = document.getElementById('current-projects-list');
  const status = document.getElementById('current-projects-status');
  const date = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });

  function project(item, active) {
    const book = collections[item.bookId ?? defaultBookId];
    const page = book.pages[item.page];
    const title = item.title || (item.bookId === 'blank-canvas' ? 'Original drawing' : page.title);
    const button = element('button', 'project-tile');
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
    const name = element('strong', '', title);
    name.dir = 'auto';
    const info = element('small', '', active ? 'Resume' : date.format(item.updated));
    if (book.kind === 'book') info.append(' · Page ' + coloringPageNumber(book, item.page));
    appendPagePrice(info, item.bookId, item.page);
    appendCoverage(info, item);
    button.append(thumbnail(item.art || page.image, page.width, page.height), name, info);
    button.addEventListener('click', () => {
      if (active) resume(item.page, button);
      else openDraft(item, status, button);
    });
    return button;
  }

  function render(items, active, message) {
    // A suspended, unsaved edit takes the place of its earlier cloud copy.
    const projects = active ? [active, ...items.filter(item => item.id !== active.id)] : items;
    const recent = projects.filter(item => {
      const book = collections[item.bookId ?? defaultBookId];
      return !book?.exploreOnly && ownedPages(book)[item.page] &&
        (item === active || (item.kind === 'draft' && !item.finishedAt));
    }).slice(0, 3);
    list.replaceChildren(...recent.map(item => project(item, item === active)));
    status.textContent = message || (recent.length ? '' : 'Your three most recent drawings will appear here.');
  }

  return { render, clear() { list.replaceChildren(); status.textContent = ''; } };
}
