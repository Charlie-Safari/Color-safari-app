import { coloringPageCount, coloringPageNumber } from './book-numbering.js';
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
  if (book.kind === 'book') {
    details.append(element('small', '', coloringPageCount(book)));
    const availability = element('p', 'official-book-options', 'Official Color Safari · Amazon book and digital book purchase coming soon');
    if (book.amazonUrl) {
      const link = element('a', '', 'Find the book on Amazon');
      link.href = book.amazonUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      availability.replaceChildren('Official Color Safari · ', link);
    }
    details.append(availability);
  }
  header.append(details);
  return header;
}

// Only pages an artist can open immediately belong here. The blank sheet
// has its own launcher, and Awareness and Support lives in Explore.
export function renderDrawPages() {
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
      if (book?.kind === 'book') info.append('Page ' + coloringPageNumber(book, index), element('span', 'page-owned', 'Owned'));
      choice.append(info);
      choice.append(page.title);
      choices.append(choice);
    });
    section.append(choices);
    categories.get(category).append(section);
  }
  container.parentElement.hidden = !categories.size;
}

// The shelf always loads the artist's original paper, even when a working
// drawing on the same page is already saved in Current Projects.
export function createMyPagesShelf({getOwner, listPages, openPage}) {
  const list = document.getElementById('my-pages-list');
  const status = document.getElementById('my-pages-status');
  let revision = 0;

  function pageCard(page, account) {
    const card = element('li');
    const button = element('button', 'project-tile');
    const title = page.title || 'Untitled coloring page';
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-label', 'Color ' + title);
    const label = element('strong', '', title);
    label.dir = 'auto';
    button.append(thumbnail(page.image, page.width, page.height), label);
    button.addEventListener('click', async () => {
      const isCurrent = () => account === getOwner() && button.isConnected && !document.getElementById('draw-panel').hidden;
      if (!isCurrent()) return;
      button.disabled = true;
      try {
        await openPage(page.id, button, isCurrent);
      } catch {
        if (isCurrent()) status.textContent = 'Couldn’t open this page. Try again.';
      } finally { button.disabled = false; }
    });
    card.append(button);
    return card;
  }

  async function visit() {
    const account = getOwner();
    const request = ++revision;
    if (!account) {
      list.replaceChildren();
      status.textContent = 'Log in to save your original pages.';
      return;
    }
    status.textContent = list.childElementCount ? '' : 'Opening your pages…';
    try {
      const pages = await listPages(account);
      if (request !== revision || getOwner() !== account) return;
      list.replaceChildren(...pages.map(page => pageCard(page, account)));
      status.textContent = pages.length ? '' : 'Use Upload your page to save an original here.';
    } catch {
      if (request === revision && getOwner() === account) status.textContent = 'Couldn’t load your pages. Reopen Draw to try again.';
    }
  }

  function reset() {
    revision++;
    list.replaceChildren();
    status.textContent = '';
  }

  return {visit, reset};
}

export function currentProjects({ openDraft, resume, removeProject }) {
  const list = document.getElementById('current-projects-list');
  const status = document.getElementById('current-projects-status');
  const date = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
  const confirmation = document.createElement('dialog');
  confirmation.className = 'delete-project-dialog';
  confirmation.setAttribute('aria-labelledby', 'delete-project-heading');
  confirmation.innerHTML = `<h2 id="delete-project-heading">Delete this project?</h2>
    <p>This removes the saved draft and its unfinished changes. Your posts and other artwork stay.</p>
    <p class="delete-project-status" role="status"></p>
    <div class="delete-project-actions"><button type="button" class="secondary" data-cancel>Cancel</button>
    <button type="button" class="primary" data-delete>Delete project</button></div>`;
  document.body.append(confirmation);
  const cancel = confirmation.querySelector('[data-cancel]');
  const remove = confirmation.querySelector('[data-delete]');
  const feedback = confirmation.querySelector('.delete-project-status');
  let target;
  cancel.addEventListener('click', () => confirmation.close());
  confirmation.addEventListener('cancel', event => { if (remove.disabled) event.preventDefault(); });
  confirmation.addEventListener('close', () => { target = undefined; });
  remove.addEventListener('click', async () => {
    if (!target || remove.disabled) return;
    const chosen = target;
    remove.disabled = cancel.disabled = true;
    feedback.textContent = 'Deleting…';
    try {
      await removeProject(chosen);
      confirmation.close();
      status.textContent = 'Project deleted.';
    } catch (error) {
      feedback.textContent = error.message || 'Could not delete this project. Try again.';
    } finally {
      remove.disabled = cancel.disabled = false;
    }
  });


  function project(item, active) {
    const book = collections[item.bookId ?? defaultBookId];
    const uploaded = item.bookId?.startsWith('uploaded-');
    const page = book?.pages[item.page] ?? (uploaded ? { title: 'My uploaded page', image: item.art, width: 1, height: 1 } : undefined);
    const title = item.title || (item.bookId === 'blank-canvas' ? 'Original drawing' : page.title);
    const button = element('button', 'project-tile');
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
    const name = element('strong', '', title);
    name.dir = 'auto';
    const info = element('small', '', active ? 'Resume' : date.format(item.updated));
    if (book?.kind === 'book') info.append(' · Page ' + coloringPageNumber(book, item.page));
    button.append(thumbnail(item.art || page.image, page.width, page.height), name, info);
    button.addEventListener('click', () => {
      if (active) resume(item.page, button);
      else openDraft(item, status, button);
    });
    const card = element('div', 'project-card');
    const deleteButton = element('button', 'project-delete', 'Delete');
    deleteButton.type = 'button';
    deleteButton.setAttribute('aria-label', 'Delete ' + title);
    deleteButton.addEventListener('click', () => {
      target = item;
      feedback.textContent = '';
      confirmation.showModal();
      cancel.focus();
    });
    card.append(button, deleteButton);
    return card;
  }

  function render(items, active, message) {
    // A suspended, unsaved edit takes the place of its earlier cloud copy.
    const projects = active ? [active, ...items.filter(item => item.id !== active.id)] : items;
    const recent = projects.filter(item => {
      const book = collections[item.bookId ?? defaultBookId];
      const uploaded = item.bookId?.startsWith('uploaded-') && item.page === 0;
      return !book?.exploreOnly && (ownedPages(book)[item.page] || uploaded) &&
        (item === active || (item.kind === 'draft' && !item.finishedAt));
    }).slice(0, 3);
    list.replaceChildren(...recent.map(item => project(item, item === active)));
    status.textContent = message || (recent.length ? '' : 'Your three most recent drawings will appear here.');
  }

  return { render, clear() { if (confirmation.open) confirmation.close(); list.replaceChildren(); status.textContent = ''; } };
}
