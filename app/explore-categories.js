import { collections, ownedPages } from './coloring-pages.js';
import { appendPagePrice } from './pricing.js';

const categories = {
  stories: ['Stories'],
  animals: ['Animals'],
  puzzles: ['Puzzles'],
  places: ['Places'],
  holidays: ['Holidays'],
  spiritual: ['Spiritual'],
  heritage: ['Heritage'],
  adventures: ['Adventures'],
  party: ['Party'],
  'greeting-cards': ['Greeting Cards'],
  'mental-health': ['Mental Health', 'Quiet scenes and patterns to color at your own pace.'],
  fantasy: ['Fantasy', 'Live-action roleplay, enchanted forests, and the legends of Merlin.'],
  'under-the-sea': ['Under the Sea', 'Meet mermaids and explore life beneath the waves.'],
  'color-your-memories': ['Color Your Memories', 'Write down a memory and bring it to life in color.'],
  dinosaurs: ['Dinosaurs'],
  space: ['Space'],
  nature: ['Nature'],
  anime: ['Anime'],
  gif: ['GIF', 'Retro pixel art.'],
  'sci-fi': ['Sci-Fi'],
  'black-light': ['Black Light'],
  retro: ['Retro', 'Color your way through the decades.'],
};

// Each line is one row. Awareness and Support has its own full-width collection.
const layouts = {
  kinder: [
    'under-the-sea', 'fantasy',
    'puzzles', 'stories',
    'animals', 'dinosaurs',
    'space', 'nature',
    'places', 'adventures',
    'holidays', 'greeting-cards',
    'create', 'photo',
  ],
  explorer: [
    'create', 'photo',
    'puzzles', 'stories',
    'animals', 'dinosaurs',
    'nature', 'heritage',
    'under-the-sea', 'fantasy',
    'anime', 'gif',
    'space', 'sci-fi',
    'places', 'adventures',
    'holidays', 'greeting-cards',
  ],
  adventurer: [
    'create', 'photo',
    'animals', 'fantasy',
    'anime', 'gif',
    'party', 'puzzles',
    'stories', 'mental-health',
    'space', 'sci-fi',
    'nature', 'black-light',
    'adventures', 'under-the-sea',
    'heritage', 'places',
    'holidays', 'spiritual',
    'greeting-cards', 'color-your-memories',
    'dinosaurs', 'retro',
    'awareness-and-support',
  ],
  seeker: [
    'create', 'photo',
    'puzzles', 'mental-health',
    'party', 'black-light',
    'animals', 'fantasy',
    'holidays', 'places',
    'space', 'sci-fi',
    'greeting-cards', 'color-your-memories',
    'adventures', 'stories',
    'under-the-sea', 'nature',
    'anime', 'gif',
    'heritage', 'spiritual',
    'dinosaurs', 'retro',
    'awareness-and-support',
  ],
  guide: [
    'greeting-cards', 'holidays',
    'mental-health', 'color-your-memories',
    'puzzles', 'animals',
    'retro', 'dinosaurs',
    'nature', 'places',
    'heritage', 'spiritual',
    'adventures', 'stories',
    'space', 'sci-fi',
    'fantasy', 'under-the-sea',
    'party', 'black-light',
    'anime', 'gif',
    'create', 'photo',
    'awareness-and-support',
  ],
};

export function exploreLayout(tier) {
  return Object.hasOwn(layouts, tier) ? layouts[tier] : layouts.kinder;
}

function addDecades(card) {
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = 'Preview the decades';
  const list = document.createElement('dl');
  for (const [era, scene] of [
    ['1960s', '1969 · Apollo 11 Moon landing'],
    ['1970s', 'Saturday at the roller rink'],
    ['Across the decades', 'Vintage coloring books'],
  ]) {
    const term = document.createElement('dt');
    term.textContent = era;
    const description = document.createElement('dd');
    description.textContent = scene;
    list.append(term, description);
  }
  details.append(summary, list);
  card.append(details);
}

function categoryCard(id, puzzlePreview, openBlackLight, openStories) {
  const [title, description] = categories[id];
  const card = document.createElement('section');
  card.className = 'explore-category';
  card.dataset.category = id;
  const heading = document.createElement('h2');
  heading.textContent = title;
  const art = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  art.setAttribute('viewBox', '0 0 280 230');
  art.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', 'assets/collection-trails.svg#' + id);
  art.append(use);
  card.append(art, heading);
  if (id === 'stories') {
    card.classList.add('stories-entry');
    const button = document.createElement('button');
    button.type = 'button';
    button.id = 'stories-open';
    button.setAttribute('aria-controls', 'stories-panel');
    button.textContent = title;
    button.addEventListener('click', openStories);
    heading.replaceChildren(button);
    return card;
  }
  if (id === 'black-light') {
    card.classList.add('puzzle-entry', 'black-light-entry');
    const button = document.createElement('button');
    button.type = 'button';
    button.id = 'black-light-open';
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-controls', 'black-light');
    button.textContent = title;
    button.addEventListener('click', openBlackLight);
    heading.replaceChildren(button);
    const summary = document.createElement('p');
    summary.textContent = '10 pages · Each costs 1 token for a month or 1 Royal Coin for life.';
    card.append(summary);
    return card;
  }

  if (description) {
    const summary = document.createElement('p');
    summary.textContent = description;
    card.append(summary);
  }

  const unavailable = [];
  for (const [bookId, book] of Object.entries(collections)) {
    if (book.kind === 'canvas' || book.exploreOnly || (book.category || book.title) !== title) continue;
    const owned = ownedPages(book);
    for (const [index, page] of book.pages.entries()) {
      if (!owned[index]) unavailable.push({ bookId, index, page });
    }
  }
  if (!unavailable.length) {
    const empty = document.createElement('p');
    empty.className = 'category-status';
    empty.textContent = 'Coming soon';
    card.append(empty);
    if (id === 'puzzles') {
      card.classList.add('puzzle-entry');
      empty.id = 'puzzle-entry-status';
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = title;
      button.setAttribute('aria-haspopup', 'dialog');
      button.setAttribute('aria-controls', puzzlePreview.id);
      button.setAttribute('aria-describedby', empty.id);
      heading.replaceChildren(button);
      button.addEventListener('click', () => {
        puzzlePreview.querySelectorAll('details').forEach((item, index) => {
          item.open = index === 0;
        });
        puzzlePreview.showModal();
        puzzlePreview.scrollTop = 0;
      });
    }
  } else {
    for (const { bookId, index, page } of unavailable) {
      const row = document.createElement('p');
      row.textContent = page.title + ' · Coming soon';
      appendPagePrice(row, bookId, index);
      card.append(row);
    }
  }
  if (id === 'retro') addDecades(card);
  return card;
}

export function setupExploreCategories(openBlackLight, openStories) {
  const grid = document.getElementById('explore-categories');
  const singles = document.getElementById('explore-single-pages');
  const emptySingles = document.getElementById('explore-single-pages-empty');
  const puzzle = document.getElementById('puzzle-preview');
  const support = document.getElementById('explore-support');
  // Keep these exact button nodes. Each studio binds its click handler once.
  const launchers = {
    create: document.getElementById('explore-create'),
    photo: document.getElementById('explore-photo'),
  };
  appendPagePrice(support.querySelector('.awareness-page-copy strong'), 'awareness-and-support', 0);
  let currentLayout;
  function setTier(tier) {
    const layout = exploreLayout(tier);
    if (layout === currentLayout) return;
    currentLayout = layout;
    if (puzzle.open) puzzle.close();
    grid.dataset.tier = Object.hasOwn(layouts, tier) ? tier : 'kinder';
    grid.replaceChildren(...layout
      .filter(id => id !== 'awareness-and-support' && id !== 'black-light')
      .map(id => launchers[id] || categoryCard(id, puzzle, openBlackLight, openStories)));
    const separate = layout.includes('black-light')
      ? [categoryCard('black-light', puzzle, openBlackLight, openStories)]
      : [];
    singles.replaceChildren(...separate, support);
    support.hidden = !layout.includes('awareness-and-support');
    emptySingles.hidden = separate.length > 0 || !support.hidden;
  }
  return { puzzle, setTier };
}
