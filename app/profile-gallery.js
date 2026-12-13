import { artistCredit } from './artwork-credit.js';
import { artworkLabel as pageLabel, collections, defaultBookId } from './coloring-pages.js';

const bookIdOf = item => item.bookId ?? defaultBookId;
const pageKey = item => collections[bookIdOf(item)]?.kind === 'canvas'
  ? 'original:' + item.id : bookIdOf(item) + ':' + item.page;
const shortDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
const emptyMessages = {
  'my-pages': 'Your colored versions of your own uploaded pages appear here.',
  'color-this': 'Finish or post a page you saved from another artist to see it here.',
  'in-progress': 'Your unfinished pictures will appear here.',
  completed: 'Pictures you mark finished will appear here.',
  favorites: 'Star a picture to save it here.',
};

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function artworkHeading(item) {
  return element('h3', item.title || item.originalTitle || pageLabel(item));
}

function artworkImage(item, className) {
  const image = element('img', '', className);
  image.src = item.art;
  image.alt = item.title || item.originalTitle || pageLabel(item);
  image.loading = 'lazy';
  return image;
}

function actionButton(text, action, className = 'secondary') {
  const button = element('button', text, className);
  button.type = 'button';
  button.addEventListener('click', action);
  return button;
}

// A removed post remains a viewable, full-resolution picture in Gallery.
export function isHomePost(item) {
  return item.kind === 'post' && !item.removedAt;
}

export function artistStats(artwork, exploredBooks = []) {
  const finished = artwork.filter(item => item.finishedAt).sort((a, b) => a.finishedAt - b.finishedAt);
  const explored = new Set([...exploredBooks, ...artwork.map(bookIdOf)]);
  return {
    finished,
    pages: new Set(finished.map(pageKey)).size,
    books: [...explored].filter(id => collections[id]?.kind === 'book').length,
    saved: new Set(artwork.map(pageKey)).size,
    posts: artwork.filter(isHomePost).length,
  };
}

export function createProfileGallery({ openDraft, previewSaved, goDraw, onChangeArtwork, onError }) {
  const get = id => document.getElementById('artist-' + id);
  const continuation = get('continue');
  const filters = get('filters').querySelectorAll('[data-art-filter]');
  const gallery = get('gallery');
  const status = get('gallery-status');
  const stats = get('stats');
  let filter = 'in-progress';
  let artwork = [];
  let generation = 0;
  let available = false;

  function showContinuation(item) {
    const copy = element('div', '', 'artist-resume-copy');
    if (item) {
      copy.append(artworkHeading(item), actionButton('Resume', () => openDraft(item), 'primary'));
      continuation.replaceChildren(artworkImage(item, 'artist-resume-preview'), copy);
    } else {
      copy.append(element('p', 'Save a picture while coloring to pick it up here.'),
        actionButton('Choose a page', goDraw));
      continuation.replaceChildren(copy);
    }
  }

  function changeButton(label, item, field, patch) {
    const button = actionButton(label, async () => {
      const atClick = generation;
      const hadFocus = document.activeElement === button;
      button.disabled = true;
      try {
        await onChangeArtwork(item.id, patch());
        if (atClick !== generation || !hadFocus || document.activeElement !== document.body) return;
        const card = [...gallery.children].find(node => node.dataset.artworkId === item.id);
        const target = card?.querySelector('[data-action="' + field + '"]') ??
          [...filters].find(node => node.dataset.artFilter === filter);
        target?.focus({ preventScroll: true });
      } catch {
        if (atClick !== generation) return;
        const message = 'Your artwork change couldn’t be saved. Try again.';
        status.textContent = message;
        onError?.(message);
      } finally {
        button.disabled = false;
      }
    });
    button.dataset.action = field;
    return button;
  }

  function card(item) {
    const article = element('article', '', 'artwork-card artist-art-card');
    article.dataset.artworkId = item.id;
    const actions = element('div', '', 'artist-art-actions');
    if (item.kind === 'draft' && !item.finishedAt) {
      actions.append(actionButton('Resume', () => openDraft(item)));
    }
    if (item.kind === 'post' || item.finishedAt) {
      actions.append(actionButton('View artwork', () => previewSaved(item)));
    }
    const finish = changeButton(item.finishedAt ? 'Move to in progress' : 'Mark finished', item, 'finished',
      () => ({ finishedAt: item.finishedAt ? null : Date.now() }));
    const star = changeButton('Favorite', item, 'favorite', () => ({ favorite: !item.favorite }));
    const icon = element('span', item.favorite ? '★ ' : '☆ ');
    icon.setAttribute('aria-hidden', 'true');
    star.prepend(icon);
    star.setAttribute('aria-pressed', String(Boolean(item.favorite)));
    actions.append(finish, star);
    article.append(artworkImage(item), artworkHeading(item));
    if (item.isRemix || (item.originalTitle && item.title && item.title !== item.originalTitle)) {
      const credit = item.originalTitle || 'Original coloring page';
      const byline = element('p', 'Original: ' + credit, 'artist-art-source');
      if (item.isRemix && item.originalAuthorName) {
        byline.append(' by ', artistCredit(item.originalAuthorName, item.originalOwner, item.originalAuthorColor, null, item.originalAuthorSubscriber));
      }
      article.append(byline);
    }
    if (item.tags?.length) article.append(element('p', item.tags.map(tag => '#' + tag).join('  ')));
    article.append(
      element('small', isHomePost(item) ? 'Posted to Home' : 'Saved to your account', 'artist-art-source'), actions);
    return article;
  }

  function showGallery() {
    for (const button of filters) button.setAttribute('aria-pressed', String(button.dataset.artFilter === filter));
    if (!available) return;
    const matches = artwork.filter(item => {
      if (filter === 'my-pages') return Boolean(item.originalOwner) && !item.isRemix;
      if (filter === 'color-this') return item.isRemix && (Boolean(item.finishedAt) || item.kind === 'post');
      if (filter === 'favorites') return item.favorite;
      if (filter === 'completed') return item.finishedAt;
      return !item.finishedAt;
    });
    gallery.replaceChildren(...matches.map(card));
    status.textContent = matches.length ? '' : emptyMessages[filter];
  }

  for (const button of filters) {
    button.addEventListener('click', () => {
      filter = button.dataset.artFilter;
      showGallery();
    });
  }

  function showStats(exploredBooks) {
    const { finished, pages, books, saved } = artistStats(artwork, exploredBooks);
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime();
    const thisMonth = finished.filter(item => item.finishedAt >= monthStart && item.finishedAt < monthEnd);
    get('stat-pages').textContent = pages;
    get('stat-books').textContent = books;
    get('stat-saved').textContent = saved;
    get('stat-favorites').textContent = artwork.filter(item => item.favorite).length;
    get('stat-month').textContent = new Set(thisMonth.map(pageKey)).size;
    const first = finished[0];
    get('stat-first').textContent = first ? pageLabel(first) + ' · ' + shortDate.format(first.finishedAt) : 'No finished pictures yet';
    const latest = artwork[0];
    let recent = 'No artwork saved yet';
    if (latest) {
      const lastFinish = finished.at(-1);
      if (lastFinish && lastFinish.finishedAt >= latest.updated) {
        recent = 'Finished ' + pageLabel(lastFinish) + ' · ' + shortDate.format(lastFinish.finishedAt);
      } else {
        recent = (isHomePost(latest) ? 'Posted ' : 'Saved ') + pageLabel(latest) + ' · ' + shortDate.format(latest.updated);
      }
    }
    get('stat-recent').textContent = recent;
  }

  function showTradingCard(earned, unavailable = false) {
    get('card-front').hidden = !earned;
    get('card-back').hidden = earned;
    const status = get('card-status');
    if (unavailable) status.textContent = 'Your collection couldn’t load. Reopen Profile to try again.';
    else if (earned) status.textContent = 'Earned for your first finished drawing. Tap the card to see it full size.';
    else status.textContent = 'Mark your first drawing finished in Gallery to earn this card.';
  }

  function render(items, exploredBooks = [], earnedCards) {
    showTradingCard(earnedCards?.includes('disco-giraffe-0001') ?? false, earnedCards == null);
    artwork = items.filter(item => item.kind === 'draft' || item.kind === 'post').sort((a, b) => b.updated - a.updated);
    available = true;
    showContinuation(artwork.find(item => item.kind === 'draft' && !item.finishedAt));
    showGallery();
    showStats(exploredBooks);
  }

  function clear() {
    generation++;
    available = false;
    get('card-front').hidden = true;
    get('card-back').hidden = false;
    get('card-status').textContent = 'Opening your collection…';
    artwork = [];
    continuation.replaceChildren();
    gallery.replaceChildren();
    status.textContent = '';
    for (const field of ['pages', 'books', 'saved', 'favorites', 'month', 'first', 'recent']) {
      get('stat-' + field).textContent = '—';
    }
  }

  function reset() {
    clear();
    filter = 'in-progress';
    stats.open = false;
    showGallery();
  }

  function failed() {
    clear();
    showTradingCard(false, true);
    status.textContent = 'Your saved artwork couldn’t load. Reopen Profile to try again.';
  }

  return { render, reset, failed };
}
