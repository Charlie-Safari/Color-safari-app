// The print order can include covers, introductions and other sheets. Only
// coloring pages enter Draw, pricing, starter access and zero-based save keys.
function roman(number) {
  let result = '';
  for (const [value, symbol] of [
    [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
    [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
  ]) {
    result += symbol.repeat(Math.floor(number / value));
    number %= value;
  }
  return result;
}

export function numberBookPages(sheets, { complete = true } = {}) {
  const pages = [];
  let other = 0;
  const numbered = sheets.map(sheet => {
    if (sheet.colorable === false) return { ...sheet, pageNumber: roman(++other) };
    const page = { ...sheet, pageNumber: pages.length + 1 };
    pages.push(page);
    return page;
  });
  // A sample edition must never set a full-book price from its preview length.
  return { sheets: numbered, pages, totalPages: complete ? pages.length : null };
}

// Standalone artwork and the lock just beyond a preview have no printed sheet.
export function coloringPageNumber(book, index) {
  return book?.pages[index]?.pageNumber ?? index + 1;
}

export function coloringPageCount(book) {
  const count = book.totalPages ?? book.pages.length;
  const label = count === 1 ? 'coloring page' : 'coloring pages';
  return count + ' ' + label + (book.totalPages == null ? ' in this preview' : '');
}
