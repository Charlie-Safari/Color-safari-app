import { collections, defaultBookId } from './coloring-pages.js';

// Preview quotes only. Store USD in cents and token balances in quarters.
// Any future checkout must resolve the offer and verify payment on the server.
export const offers = {
  'tokens-15': { title: '15 tokens', cents: 199, tokens: 15, recurring: false },
  'royal-1': { title: '1 Royal Coin', cents: 100, royalCoins: 1, recurring: false },
  'royal-10': { title: '10 Royal Coins', cents: 1000, royalCoins: 10, recurring: false },
  'tokens-100': { title: '100 tokens', cents: 1000, tokens: 100, recurring: false },
  explorer: { title: 'Explorer Basic', cents: 199, tokens: 20, recurring: true,
    dailyPhotos: 1, dailyText: 1, dailyTotal: 2 },
  'cs-plus': { title: 'CS+', cents: 999, tokens: 150, royalCoins: 1, royalMonthCost: 10, recurring: true,
    dailyPhotos: 2, dailyText: 2, dailyTotal: 4, monthlyCardPdfs: 1, extendedPalettes: true, goldStar: true, betterWheelOdds: true },
};
// Display only. The database chooses the result and enforces monthly limits.
export const wheelOdds = {
  standard: [35, 30, 20, 10, 5],
  plus: [5, 10, 20, 30, 35],
};

export const rates = {
  neonTokens: 15, neonRoyals: 1, signup: 10, extraCreation: 4, greetingCard: 10, bookPage: 1, bookDiscount: 25,
};
const standard = { dailyPhotos: 1, dailyText: 1, dailyTotal: 1 };
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const count = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
export const dollarPrice = offer => usd.format(offer.cents / 100);
export const tokenLabel = amount => '🪙 ' + count.format(amount);

export function wholeBookPrice(pageCount) {
  if (!Number.isSafeInteger(pageCount) || pageCount <= 0 || pageCount > Number.MAX_SAFE_INTEGER / 100) {
    throw new RangeError('A book needs a positive whole number of pages.');
  }
  return pageCount * rates.bookPage * (100 - rates.bookDiscount) / 100;
}

export function bookQuote(book) {
  const cost = book.totalPages ? tokenLabel(wholeBookPrice(book.totalPages)) : tokenLabel(rates.bookPage) + ' per coloring page';
  return 'One-month rental · ' + cost + ' · ' + rates.bookDiscount + '% off the whole book';
}

// Only completed generations count. Today's included slots must come from
// account records once a real generation provider is connected.
export function generationPrice(plan, source, { photo = 0, text = 0 } = {}) {
  const allowance = plan === 'standard' ? standard : offers[plan];
  if (!allowance?.recurring && allowance !== standard) throw new RangeError('Unknown membership');
  if (!['text', 'photo'].includes(source) ||
      ![photo, text].every(value => Number.isSafeInteger(value) && value >= 0)) {
    throw new RangeError('Invalid generation usage');
  }
  const inSource = source === 'photo' ? photo < allowance.dailyPhotos : text < allowance.dailyText;
  // Extra paid work in one medium must never consume the other medium's slots.
  const included = Math.min(photo, allowance.dailyPhotos) + Math.min(text, allowance.dailyText);
  return inSource && included < allowance.dailyTotal ? 0 : rates.extraCreation;
}

export function catalogPrice(book, index) {
  if (!book || !Number.isInteger(index) || index < 0 || !book.pages[index]) return null;
  const page = book.pages[index];
  if (page.alwaysFree || book.kind === 'canvas' || (book.kind === 'book' && index < 2)) return 0;
  // A Royal price by itself denotes an exclusive edition.
  if (page.royalCost != null && page.tokenCost == null) return null;
  if (book.kind === 'book') return rates.bookPage;
  if (book.kind === 'greeting-card') return rates.greetingCard;
  // Support pages default to no charge.
  const amount = page.tokenCost ?? 0;
  if (!Number.isSafeInteger(amount * 4) || typeof amount !== 'number' || amount < 0) {
    throw new RangeError('Invalid page price');
  }
  if (amount === 0 && page.royalCost != null) throw new RangeError('Conflicting page prices');
  return amount;
}

// Quote only the options configured by the publisher. Free pages take priority.
export function pageQuote(book, index) {
  const page = book?.pages[index];
  if (!page) return '';
  const rental = catalogPrice(book, index);
  if (rental === 0) return '';
  const parts = [];
  if (rental != null) parts.push('Rent for one month · ' + tokenLabel(rental));
  if (page.royalCost != null) {
    const price = page.royalCost;
    if (!Number.isSafeInteger(price) || price < 1) throw new RangeError('Invalid Royal price');
    parts.push('Buy for life · ' + count.format(price) + (price === 1 ? ' Royal Coin' : ' Royal Coins'));
  }
  if (page.cause) {
    const { name, centsPerToken } = page.cause;
    const cents = rental * centsPerToken;
    if (typeof name !== 'string' || !name.trim() || !Number.isSafeInteger(centsPerToken) ||
        !Number.isSafeInteger(cents) || cents < 1) throw new RangeError('Invalid support allocation');
    parts.push('Color Safari gives ' + dollarPrice({ cents }) + ' to ' + name.trim() + ' per rental and keeps the rest.');
  }
  return parts.join(' · ');
}
export function pagePrice(bookId = defaultBookId, index) {
  return catalogPrice(collections[bookId], index);
}

export function tokenBadge(amount) {
  const badge = document.createElement('span');
  badge.className = 'token-price';
  badge.textContent = tokenLabel(amount);
  badge.setAttribute('role', 'img');
  badge.setAttribute('aria-label', amount === 1 ? '1 token' : count.format(amount) + ' tokens');
  return badge;
}
export function appendPagePrice(node, bookId, index) {
  const amount = pagePrice(bookId, index);
  if (amount != null) node.append(' ', tokenBadge(amount));
}
