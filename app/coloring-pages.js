import { coloringPageNumber, numberBookPages } from './book-numbering.js';
import { blackLightPages } from './black-light-pages.mjs';

const jungleCover = 'assets/jungle-cover.jpg';
export const defaultBookId = 'jungle-safari';

export const collections = {
  ...Object.fromEntries(blackLightPages.map(page => [page.slug, {
    kind: 'standalone', title: 'Black Light', official: true, rental: true,
    exploreOnly: true, pages: [page],
  }])),
  [defaultBookId]: {
    official: true,
    kind: 'book',
    category: 'Adventures',
    cover: jungleCover,
    title: 'Jungle Safari',
    lockedPreview: true,
    ...numberBookPages([
      { title: 'Cover', colorable: false, image: jungleCover },
      {
        slug: 'jungle-hide-and-seek', alwaysFree: true,
        title: 'Jungle hide-and-seek', description: 'Jungle hide-and-seek coloring page',
        image: 'assets/jungle-sample.jpg', fillBoundary: 'assets/jungle-boundaries.png',
        width: 1320, height: 880,
        tags: ['Jungle', 'Butterflies', 'Waterfall', 'Hide and seek', 'Wildlife', 'Hibiscus'],
      },
      {
        slug: 'toucan-by-the-stream', alwaysFree: true,
        title: 'Toucan by the stream', description: 'Toucan by the stream coloring page',
        image: 'assets/canopy-sample.jpg', fillBoundary: 'assets/canopy-boundaries.png',
        width: 1200, height: 800,
        tags: ['Toucan', 'Stream', 'Rainforest', 'Canopy', 'Birds', 'Waterfall'],
      },
    ], { complete: false }),
  },
  'blank-canvas': {
    kind: 'canvas',
    title: 'Blank Canvas',
    lockedPreview: false,
    pages: [{
      title: 'Blank Canvas', alwaysFree: true, description: 'Blank drawing canvas',
      image: 'assets/blank-canvas.svg', width: 1500, height: 1000,
      tags: ['Original artwork', 'Sketch', 'Doodle', 'Illustration', 'Abstract'],
    }],
  },
  'awareness-and-support': {
    official: true,
    kind: 'standalone',
    exploreOnly: true,
    title: 'Awareness and Support',
    lockedPreview: false,
    pages: [{
      slug: 'afghan-women', alwaysFree: true,
      thumbnail: 'assets/afghan-women-thumb.webp',
      title: 'Afghan Women',
      description: 'Afghan Women coloring page. A woman sits beside books and tea, with a city and mountains behind her.',
      image: 'assets/afghan-women.png', fillBoundary: 'assets/afghan-women-boundaries.png',
      width: 1199, height: 1312,
      tags: ['Afghan Women', 'Education', 'Resilience', 'Creativity', 'Hope'],
    }],
  },
};

// Every artist owns the first two coloring pages of each book. Standalone entries
// are published individually. Keep these pages separate from saved artwork.
export function ownedPages(book) {
  if (!book) return [];
  // Keep original page indexes stable. The reader only advances through
  // consecutive included pages until server-verified purchases are supported.
  const firstLocked = book.pages.findIndex((page, index) => {
    if (page.alwaysFree || book.kind === 'canvas') return false;
    if (book.kind === 'book') return index >= 2;
    return book.kind === 'greeting-card' || page.royalCost != null || (page.tokenCost ?? 0) !== 0;
  });
  return firstLocked === -1 ? book.pages : book.pages.slice(0, firstLocked);
}

export function isOfficialPage(bookId, page) {
  const book = collections[bookId];
  return book?.official === true && Number.isInteger(page) && Boolean(book.pages[page]);
}

export function officialPageSource(bookId, index) {
  const book = collections[bookId];
  if (!isOfficialPage(bookId, index)) return null;
  const page = book.pages[index];
  if (typeof page.slug !== 'string' || !/^[a-z0-9-]+$/.test(page.slug)) return null;
  return { bookId, index, book, page, key: bookId + ':' + page.slug };
}

export function officialBookPage(bookId, index) {
  const source = officialPageSource(bookId, index);
  if (source?.book.kind !== 'book') return null;
  return { ...source, free: index < 2 || source.page.alwaysFree === true };
}

// Bonus singles use the ordinary one-token / one-Royal Coin page offer.
// Black Light keeps its own age checks, purchase flow and PDF access.
export function officialOfferPage(bookId, index) {
  const source = officialPageSource(bookId, index);
  if (source?.book.kind === 'standalone' && !source.page.blackLight && !source.page.alwaysFree
      && source.page.tokenCost === 1 && source.page.royalCost === 1) return { ...source, free: false };
  return officialBookPage(bookId, index);
}

export function findOfficialBookPage(key) {
  if (typeof key !== 'string') return null;
  const [bookId, slug] = key.split(':');
  const index = collections[bookId]?.pages?.findIndex(page => page.slug === slug);
  return officialOfferPage(bookId, index);
}

export function findOwnedPage(slug) {
  if (!slug) return;
  for (const [bookId, book] of Object.entries(collections)) {
    const index = ownedPages(book).findIndex(page => page.slug === slug);
    if (index !== -1) return { bookId, index };
  }
}

export function artworkLabel(item) {
  const book = collections[item.bookId ?? defaultBookId];
  if (book?.kind === 'canvas') return 'Original drawing';
  if (item.bookId === 'uploaded-page') return 'Uploaded coloring page';
  if (item.bookId?.startsWith('uploaded-')) return 'My uploaded page';
  const title = item.bookTitle || book?.title || 'Coloring page';
  const page = book?.pages[item.page];
  if (page && book.kind !== 'book' && book.pages.length === 1) return title + ' · ' + page.title;
  return title + ' · Page ' + coloringPageNumber(book, item.page);
}
