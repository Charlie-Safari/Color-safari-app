import { dollarPrice, offers, rates, tokenLabel, wheelOdds, wholeBookPrice } from './pricing.js';
import { createWeeklyWheel } from './weekly-wheel.js';
import { createSupplies } from './supplies.js';
import { createUnlocks } from './exchange-unlocks.js';
import { createWildCard } from './wild-card.js';

const get = id => document.getElementById(id);
const number = value => value.toLocaleString('en-US');

function prepareOffers() {
  const dialog = get('exchange-offer');
  const close = get('exchange-offer-close');
  close.addEventListener('click', () => dialog.close());
  for (const card of get('exchange-panel').querySelectorAll('[data-offer]')) {
    const offer = offers[card.dataset.offer];
    const cost = dollarPrice(offer) + (offer.recurring ? ' / month' : ' USD');
    const button = offer.recurring ? card.querySelector('.exchange-buy') : card;
    if (offer.recurring) {
      card.querySelector('h3').textContent = offer.title;
      card.querySelector('.exchange-price').textContent = cost;
      const benefits = [number(offer.tokens) + ' tokens a month'];
      if (offer.royalCoins) benefits.push(offer.royalCoins + ' Royal Coin a month. Royal Coins roll over.');
      if (offer.betterWheelOdds) benefits.push('Better wheel odds! More chances to win 3–5 tokens, up to 20 a month.');
      if (offer.goldStar) benefits.push('Gold star next to your name');
      benefits.push('Bubble lettering for your username');
      const upcoming = benefits.length;
      const daily = (count, kind) => count + ' ' + kind + '-to-page creation' + (count === 1 ? '' : 's') + ' a day';
      benefits.push(daily(offer.dailyPhotos, 'photo'), daily(offer.dailyText, 'text') + ' (' + offer.dailyTotal + ' total)');
      if (offer.extendedPalettes) benefits.push('Extended color palettes');
      if (offer.monthlyCardPdfs) benefits.push(offer.monthlyCardPdfs + ' printable greeting card PDF a month');
      for (const [index, text] of benefits.entries()) {
        if (offer.royalMonthCost && index === upcoming) {
          const label = document.createElement('li');
          label.className = 'plan-future';
          label.textContent = 'Coming soon';
          card.querySelector('ul').append(label);
        }
        const li = document.createElement('li');
        li.textContent = text;
        card.querySelector('ul').append(li);
      }
    } else {
      const price = document.createElement('strong');
      price.textContent = dollarPrice(offer);
      button.append(offer.title, price);
    }
    // No checkout or balance changes from a preview.
    button.setAttribute('aria-label', offer.title + ' · ' + cost + ' · Coming soon');
    button.addEventListener('click', () => {
      get('offer-detail').textContent = offer.title + ' · ' + cost;
      dialog.querySelector('img').src = offer.royalCoins ? 'assets/royal-coin.svg' : 'assets/safari-tokens.svg';
      dialog.showModal();
    });
  }
}

function prepareGuide() {
  for (const [index, chance] of wheelOdds.standard.entries()) {
    const row = get('wheel-odds-body').insertRow();
    row.insertCell().textContent = tokenLabel(index + 1);
    row.insertCell().textContent = chance + '%';
    row.insertCell().textContent = wheelOdds.plus[index] + '%';
  }
  const rows = [
    ['Custom artwork', 'Coming soon. Explorer Basic includes one text-to-page and one photo-to-page creation per day. CS+ includes two of each per day. Extra generations cost ' + tokenLabel(rates.extraCreation) + ' each.'],
    ['Greeting cards', tokenLabel(rates.greetingCard) + ' each'],
    ['Coloring books', tokenLabel(rates.bookPage) + ' per coloring page. Save ' + rates.bookDiscount + '% when you rent a whole book.'],
    ['Art supplies & puzzles', 'Coming soon for coins. Preview palettes, brushes and surfaces here, or open Puzzles in Explore.'],
    ['Weekly episodes', 'Look for new story pages each week when episodes launch.'],
    ['Community & rewards', 'Track your stats and earn trading cards through achievements. Community activities and token milestones are coming soon. Cards can’t be bought.'],
    ['Awareness and Support', 'Most pages will be free or reduced in price. On participating pages, Color Safari will show the dollar amount that goes to the cause before you spend tokens. Color Safari keeps the rest. No contributions are being collected yet.'],
  ];
  for (const [title, description] of rows) {
    const term = document.createElement('dt');
    const detail = document.createElement('dd');
    term.textContent = title;
    detail.textContent = description;
    get('exchange-rates').append(term, detail);
  }
  const pages = get('exchange-pages');
  const total = get('exchange-total');
  pages.addEventListener('input', () => {
    if (pages.value === '' && !pages.validity.badInput) { total.textContent = ''; return; }
    try {
      const quantity = pages.valueAsNumber;
      const discounted = wholeBookPrice(quantity);
      total.textContent = tokenLabel(discounted) + ' for the whole book · Save ' +
        tokenLabel(quantity * rates.bookPage - discounted);
    } catch {
      total.textContent = 'Enter a positive whole number of pages.';
    }
  });
}

export function createExchange({ getOwner, cloud, navigate, refreshProgress }) {
  const panel = get('exchange-panel');
  const balance = get('token-balance');
  const opener = get('exchange-open');
  const promotions = get('exchange-promotions');
  get('promotions-open').addEventListener('click', () => promotions.showModal());
  const dialog = get('exchange-offer');
  let revision = 0;
  let plan;
  let origin;
  let returnToCanvas;
  const back = get('exchange-back');
  let pendingSpin;
  let expirationTimer;
  let destination;
  const wheel = createWeeklyWheel({ spin, refresh });
  const wildCard = createWildCard({ cloud, getOwner, navigate, refresh });
  const royal = get('royal-balance');
  const resetDate = new Intl.DateTimeFormat('en-US', {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
  });
  const unlocks = createUnlocks({
    getOwner, cloud, refresh,
    receive(wallet) {
      revision++;
      render(wallet);
      void refreshProgress();
    },
  });
  const neon = unlocks.neon;
  const supplies = createSupplies({ openNeon: () => neon.open() });
  neon.subscribe(() => supplies.setNeonOwned(neon.owned()));
  prepareOffers();
  prepareGuide();

  function star() {
    const marker = document.createElement('span');
    marker.className = 'cs-plus-star';
    marker.role = 'img';
    marker.title = 'CS+ member';
    marker.setAttribute('aria-label', marker.title);
    marker.textContent = '⭐';
    marker.hidden = plan !== 'cs-plus';
    return marker;
  }
  get('account-name').after(star());
  get('showcase-name').after(star());

  function render(status, unavailable = false) {
    plan = status?.plan;
    for (const id of ['account-name', 'showcase-name']) {
      get(id).classList.toggle('subscriber-name', plan === 'explorer' || plan === 'cs-plus');
    }
    unlocks.sync(status);
    const text = status ? tokenLabel(status.balance_quarters / 4) : unavailable ? '🪙 Unavailable' : '🪙 —';
    balance.textContent = get('exchange-balance').textContent = text;
    balance.setAttribute('aria-label', status ? number(status.balance_quarters / 4) + ' tokens. Open Exchange' : 'Open Exchange');
    const coins = status ? number(status.royal_coins) : '—';
    get('royal-count').textContent = get('exchange-royals').textContent = coins;
    royal.setAttribute('aria-label', status ? coins + ' Royal Coins. Open Exchange' : 'Open Exchange');
    get('exchange-error').hidden = !unavailable;
    const progress = get('wheel-progress');
    progress.hidden = !status;
    progress.textContent = status ? 'You’ve won ' + status.monthly_winnings + ' of 20 tokens this month.' : '';
    get('exchange-intro').textContent = status
      ? 'Use your regular tokens before they reset on ' + resetDate.format(new Date(status.expires_at)) + '.'
      : 'Regular tokens reset each month. Royal Coins carry over.';
    for (const marker of document.querySelectorAll('.cs-plus-star')) marker.hidden = plan !== 'cs-plus';
    if (destination === 'exchange') wheel.render(status);

    clearTimeout(expirationTimer);
    if (status && destination) {
      // Long months exceed the maximum reliable browser timeout. Recheck in a day at most.
      const expiry = Math.min(Date.parse(status.expires_at), Date.parse(status.paid_until) || Infinity);
      const delay = expiry - Date.now() + 500;
      expirationTimer = setTimeout(refresh, Math.min(86400000, Math.max(delay, 60000)));
    }
  }

  async function refresh() {
    const owner = getOwner();
    if (!owner) return;
    const request = ++revision;
    try {
      // A spin started before a Wild card claim may return an older balance.
      if (pendingSpin) await pendingSpin.catch(() => {});
      if (request !== revision || owner !== getOwner()) return;
      const status = await cloud.exchangeStatus(owner);
      if (request === revision && owner === getOwner()) render(status);
    } catch {
      if (request === revision && owner === getOwner()) render(null, true);
    }
  }

  async function spin() {
    const owner = getOwner();
    if (!owner || pendingSpin || destination !== 'exchange') throw new Error('Spin unavailable.');
    const request = ++revision;
    const job = pendingSpin = cloud.spinWheel(owner);
    try {
      const status = await job;
      if (pendingSpin !== job || getOwner() !== owner) throw new Error('Account changed.');
      if (request === revision) render(status);
      return status;
    } finally {
      if (pendingSpin === job) pendingSpin = undefined;
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && ['profile', 'exchange', 'draw', 'explore', 'home', 'artist'].includes(destination)) void refresh();
  });
  get('exchange-retry').addEventListener('click', refresh);
  for (const button of [balance, royal, opener]) {
    button.addEventListener('click', () => {
      if (!getOwner()) return;
      origin = button;
      navigate('exchange', true);
    });
  }
  function leaveMediumPacks() {
    returnToCanvas = undefined;
    panel.classList.remove('medium-preview-only');
    back.textContent = '← Profile';
  }

  back.addEventListener('click', () => {
    if (returnToCanvas) {
      returnToCanvas();
      return;
    }
    navigate('profile', false);
    origin?.focus();
  });

  return {
    star, neon, refresh,
    openMediumPacks(resume, backLabel = 'Back to Canvas') {
      returnToCanvas = resume;
      back.textContent = '← ' + backLabel;
      panel.classList.toggle('medium-preview-only', !getOwner());
      navigate('exchange', true);
      get('supply-paper-heading').focus();
    },
    visit(next) {
      if (next !== destination) unlocks.close();
      if (destination === 'exchange' && next !== 'exchange') {
        leaveMediumPacks();
        wheel.leave();
        supplies.close();
        if (dialog.open) dialog.close();
        if (promotions.open) promotions.close();
      }
      destination = next;
      clearTimeout(expirationTimer);
      if (['exchange', 'profile', 'home', 'artist', 'draw', 'explore'].includes(destination)) void refresh();
    },
    reset() {
      leaveMediumPacks();
      revision++;
      clearTimeout(expirationTimer);
      pendingSpin = destination = origin = undefined;
      wheel.reset();
      unlocks.reset();
      supplies.close();
      wildCard.reset();
      if (promotions.open) promotions.close();
      if (dialog.open) dialog.close();
      for (const fold of panel.querySelectorAll('details')) fold.open = false;
      get('exchange-pages').value = get('exchange-total').textContent = '';
      render(null);
    },
  };
}
