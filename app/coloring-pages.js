export const defaultBookId = 'jungle-safari';

export const collections = {
  [defaultBookId]: {
    title: 'Jungle Safari',
    lockedPreview: true,
    pages: [
      {
        title: 'Jungle hide-and-seek', description: 'Jungle hide-and-seek coloring page',
        image: 'assets/jungle-sample.jpg', fillBoundary: 'assets/jungle-boundaries.png',
        width: 1320, height: 880,
        tags: ['Jungle', 'Butterflies', 'Waterfall', 'Hide and seek', 'Wildlife', 'Hibiscus'],
      },
      {
        title: 'Toucan by the stream', description: 'Toucan by the stream coloring page',
        image: 'assets/canopy-sample.jpg', fillBoundary: 'assets/canopy-boundaries.png',
        width: 1200, height: 800,
        tags: ['Toucan', 'Stream', 'Rainforest', 'Canopy', 'Birds', 'Waterfall'],
      },
    ],
  },
  'awareness-and-support': {
    title: 'Awareness and Support',
    lockedPreview: false,
    pages: [{
      title: 'Afghan Women',
      description: 'Afghan Women coloring page. A woman sits beside books and tea, with a city and mountains behind her.',
      image: 'assets/afghan-women.png', fillBoundary: 'assets/afghan-women-boundaries.png',
      width: 1199, height: 1312,
      tags: ['Afghan Women', 'Education', 'Resilience', 'Creativity', 'Hope'],
    }],
  },
};

export function artworkLabel(item) {
  const book = collections[item.bookId ?? defaultBookId];
  const title = item.bookTitle || book?.title || 'Coloring page';
  const page = book?.pages[item.page];
  return page && book.pages.length === 1 ? title + ' · ' + page.title : title + ' · Page ' + (item.page + 1);
}
