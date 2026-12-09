import { offers, rates } from './pricing.js';

const plus = offers['cs-plus'];
const date = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });
const when = iso => date.format(new Date(iso));
const amount = n => n.toLocaleString('en-US');
const tokenPrice = rates.neonTokens + ' tokens';
const royalPrice = rates.neonRoyals + ' Royal Coin';
const monthPrice = plus.royalMonthCost + ' Royal Coins';

export function createUnlocks({ getOwner, cloud, receive, refresh }) {
  const month = document.getElementById('redeem-plus');
  const active = document.getElementById('plus-active');
  const dialog = document.createElement('dialog');
  dialog.id = 'exchange-unlock';
  dialog.setAttribute('aria-labelledby', 'unlock-title');
  dialog.setAttribute('aria-describedby', 'unlock-description unlock-note');
  dialog.innerHTML = `
    <div class="unlock-art">
      <img alt="">
      <button type="button" id="unlock-close" aria-label="Close" autofocus>×</button>
    </div>
    <div class="unlock-body">
      <h2 id="unlock-title"></h2>
      <p id="unlock-description"></p>
      <p id="unlock-note"></p>
      <div id="unlock-balances"></div>
      <div id="unlock-choices" role="group" aria-label="Choose how to pay">
        <button type="button" data-pay="tokens">${tokenPrice}</button>
        <button type="button" data-pay="royal">${royalPrice}</button>
      </div>
      <p id="unlock-status" role="status"></p>
      <button type="button" class="primary" id="unlock-confirm"></button>
    </div>`;
  document.body.append(dialog);
  const find = selector => dialog.querySelector(selector);
  const title = find('h2');
  const description = find('#unlock-description');
  const note = find('#unlock-note');
  const balance = find('#unlock-balances');
  const choices = find('#unlock-choices');
  const submit = find('#unlock-confirm');
  const message = find('#unlock-status');
  const subscribers = new Set();
  let neonOwner;
  let view;
  function owned() { return !!neonOwner && neonOwner === getOwner(); }
  function setOwner(owner) {
    if (neonOwner === owner) return;
    neonOwner = owner;
    for (const listener of subscribers) listener();
  }

  function sync(wallet) {
    // A slow wallet read, or a temporary network failure, cannot revoke Neon.
    if (wallet?.neon_owned) setOwner(getOwner());
    const current = wallet?.plan === 'cs-plus' && Number.isFinite(Date.parse(wallet.paid_until));
    active.hidden = !current;
    active.textContent = current ? 'Active until ' + when(wallet.paid_until) + '. No automatic renewal.' : '';
    month.textContent = current ? 'View CS+ month' : '1 month for ' + monthPrice;
  }

  function close() {
    view = undefined;
    if (dialog.open) dialog.close();
  }

  function showWallet(wallet) {
    const coins = amount(wallet.royal_coins) + (wallet.royal_coins === 1 ? ' Royal Coin' : ' Royal Coins');
    balance.textContent = amount(wallet.balance_quarters / 4) + ' tokens  ·  ' + coins;
    balance.hidden = false;
  }

  function alreadyUnlocked(state, wallet) {
    if (state.isNeon ? !wallet.neon_owned : wallet.plan === 'standard') return false;
    choices.hidden = true;
    submit.disabled = false;
    state.action = 'done';
    if (state.isNeon) {
      title.textContent = 'Neon is yours!';
      description.textContent = 'Open Brushes and select Neon beside Highlight. Your brush stays with this account on every device.';
      note.textContent = '';
      submit.textContent = state.use ? 'Use Neon' : 'Done';
    } else {
      const name = wallet.plan === 'cs-plus' ? 'CS+' : 'Explorer Basic';
      title.textContent = name + ' is active';
      description.textContent = 'Your month ends ' + when(wallet.paid_until) + '. You can start another month after that.';
      note.textContent = 'No automatic renewal.';
      submit.textContent = 'Done';
    }
    message.textContent = '';
    return true;
  }

  function offer(state, wallet) {
    showWallet(wallet);
    if (alreadyUnlocked(state, wallet)) return;
    const enoughTokens = wallet.balance_quarters >= rates.neonTokens * 4;
    const enoughCoins = wallet.royal_coins >= (state.isNeon ? rates.neonRoyals : plus.royalMonthCost);
    state.currency = undefined;
    state.action = 'buy';
    choices.hidden = !state.isNeon;
    if (state.isNeon) {
      for (const button of choices.children) {
        button.setAttribute('aria-pressed', 'false');
        button.disabled = button.dataset.pay === 'tokens' ? !enoughTokens : !enoughCoins;
      }
      submit.disabled = true;
      submit.textContent = 'Unlock Neon';
      message.textContent = enoughTokens || enoughCoins ? 'Choose how to pay.' : 'You need ' + tokenPrice + ' or ' + royalPrice + '.';
    } else {
      submit.disabled = !enoughCoins;
      submit.textContent = 'Spend ' + monthPrice;
      message.textContent = enoughCoins ? 'No automatic renewal.' : 'You need ' + monthPrice + ' to start a month.';
      note.textContent = 'Use your tokens before the reset on ' + when(wallet.expires_at) +
        '. Royal Coins roll over. AI creations, extended palettes and the greeting card PDF are coming soon.';
    }
  }

  function current(state) { return view === state && state.account === getOwner() && dialog.open; }

  async function check(state, afterSpend = false) {
    state.action = 'checking';
    submit.disabled = true;
    submit.textContent = 'Checking…';
    message.textContent = 'Checking your balance…';
    try {
      const wallet = await cloud.exchangeStatus(state.account);
      if (!current(state)) return;
      if (typeof wallet.neon_owned !== 'boolean' || !('paid_until' in wallet)) throw new Error('Unavailable');
      sync(wallet);
      offer(state, wallet);
      if (afterSpend && state.action === 'buy') message.textContent = 'Purchase unconfirmed. Check your balance before trying again.';
    } catch {
      if (!current(state)) return;
      state.action = 'retry';
      submit.disabled = false;
      submit.textContent = 'Check again';
      message.textContent = 'We couldn’t confirm your balance. Check again before spending.';
    }
  }

  function open(isNeon, use) {
    if (dialog.open) return;
    const state = view = { account: getOwner(), isNeon, use };
    dialog.className = isNeon ? 'unlock-neon' : 'unlock-plus';
    find('img').src = 'assets/' + (isNeon ? 'supply-neon' : 'royal-coin') + '.svg';
    title.textContent = isNeon ? 'Unlock Neon' : 'One month of CS+';
    description.textContent = isNeon
      ? 'Draw a glowing line in your chosen color. Pay once and keep Neon on every device you sign in to.'
      : 'Spend ' + monthPrice + ' for one month. Get ' + plus.tokens + ' tokens and ' + plus.royalCoins +
        ' Royal Coin now, plus a gold star and better weekly wheel odds.';
    note.textContent = message.textContent = '';
    choices.hidden = balance.hidden = true;
    if (!state.account) {
      state.action = 'done';
      submit.disabled = false;
      submit.textContent = 'Back to drawing';
      message.textContent = 'Sign in to use your tokens or Royal Coins.';
    }
    dialog.showModal();
    dialog.scrollTop = 0;
    if (state.account) void check(state);
  }

  for (const button of choices.children) {
    button.addEventListener('click', () => {
      if (view?.action !== 'buy' || !view.isNeon || button.disabled) return;
      view.currency = button.dataset.pay;
      for (const option of choices.children) option.setAttribute('aria-pressed', String(option === button));
      submit.textContent = 'Spend ' + (view.currency === 'tokens' ? tokenPrice : royalPrice);
      submit.disabled = false;
      message.textContent = 'Permanent unlock for this account.';
    });
  }
  submit.addEventListener('click', async () => {
    const state = view;
    if (!state || !current(state)) return;
    if (state.action === 'done') {
      close();
      if (state.isNeon && owned()) state.use?.();
      return;
    }
    if (state.action === 'retry') return check(state);
    if (state.action !== 'buy' || (state.isNeon && !state.currency)) return;
    state.action = 'pending';
    choices.hidden = true;
    submit.disabled = true;
    submit.textContent = 'Confirming…';
    message.textContent = 'Updating your balance…';
    try {
      const result = state.isNeon
        ? await cloud.buyNeon(state.account, state.currency)
        : await cloud.redeemPlus(state.account);
      if (!current(state)) {
        if (state.account === getOwner()) void refresh();
        return;
      }
      receive(result.wallet);
      offer(state, result.wallet);
      if (result.status === 'purchased') {
        message.textContent = state.isNeon
          ? 'Spent ' + (state.currency === 'tokens' ? tokenPrice : royalPrice) + '.'
          : 'Spent ' + monthPrice + '. Added ' + plus.tokens + ' tokens and ' + plus.royalCoins + ' Royal Coin.';
      } else if (result.status === 'insufficient') {
        message.textContent = 'Your balance changed. Nothing was spent.';
      }
    } catch {
      // A lost reply can arrive after a committed purchase. Recheck before retrying.
      if (current(state)) await check(state, true);
      if (state.account === getOwner()) void refresh();
    }
  });
  find('#unlock-close').addEventListener('click', close);
  dialog.addEventListener('cancel', () => { view = undefined; });
  month.addEventListener('click', () => open(false));
  return {
    neon: { owned, subscribe: fn => subscribers.add(fn), open: use => open(true, use) },
    sync, close,
    reset() { close(); setOwner(undefined); },
  };
}
