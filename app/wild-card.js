const get = id => document.getElementById(id);
const messages = {
  already_claimed: 'You’ve already claimed this code.',
  invalid: 'Check the code and try again.',
  ineligible: 'This welcome code is for new accounts.',
  expired: 'All the rewards for this code have been claimed.',
  rate_limited: 'Too many attempts. Wait a little before trying again.',
};

export function createWildCard({ cloud, getOwner, navigate, refresh }) {
  const drawer = get('artist-settings');
  const form = get('wild-card-form');
  const field = get('wild-card-code');
  const submit = get('wild-card-submit');
  const status = get('wild-card-status');
  const reward = get('wild-card-reward');
  const tokens = get('wild-card-tokens');
  const royals = get('wild-card-royals');
  const remaining = get('wild-card-remaining');
  const message = get('wild-card-message');
  let generation = 0;

  function busy(pending) {
    field.readOnly = pending;
    submit.disabled = pending;
    form.setAttribute('aria-busy', String(pending));
  }

  function celebrate(result) {
    tokens.textContent = '+' + result.tokens.toLocaleString('en-US') + ' tokens';
    royals.parentElement.hidden = result.royal_coins === 0;
    royals.textContent = result.royal_coins ? '+' + result.royal_coins.toLocaleString('en-US') + ' Royal Coins' : '';
    remaining.textContent = result.remaining == null ? ''
      : result.remaining + (result.remaining === 1 ? ' use left.' : ' uses left.');
    message.textContent = '';
    if (result.message === 'private') message.textContent = 'Please don’t share this code!';
    if (result.message === 'share' && result.remaining > 0) {
      message.textContent = 'Hurry and share this code before it runs out!';
    }
    // Keep the receipt in Settings if the artist moved on while the request was running.
    if (drawer.open && !document.querySelector('dialog[open]:not(#artist-settings)')) {
      status.textContent = '';
      reward.showModal();
    } else {
      status.textContent = ['Claimed!', tokens.textContent, royals.textContent, remaining.textContent, message.textContent].join(' ');
    }
  }

  get('wild-card-open').addEventListener('click', () => {
    if (!getOwner()) return;
    navigate('profile', true);
    get('artist-settings-open').click();
    field.focus({ preventScroll: true });
    form.scrollIntoView({ block: 'center' });
  });
  get('wild-card-close').addEventListener('click', () => reward.close());
  reward.addEventListener('close', () => {
    if (drawer.open) submit.focus({ preventScroll: true });
  });
  drawer.addEventListener('close', () => { field.value = ''; });
  field.addEventListener('input', () => { status.textContent = ''; });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled || !drawer.open) return;
    const owner = getOwner();
    const code = field.value.trim();
    if (!owner) {
      status.textContent = 'Sign in to claim your reward.';
      return;
    }
    if (!code) {
      status.textContent = 'Enter your access code.';
      field.focus();
      return;
    }
    const request = ++generation;
    const current = () => request === generation && owner === getOwner();
    busy(true);
    status.textContent = 'Checking your code…';
    try {
      const result = await cloud.redeemWildCard(owner, code);
      if (!current()) return;
      if (result.status === 'claimed') {
        field.value = '';
        celebrate(result);
        void refresh();
      } else {
        status.textContent = messages[result.status] ?? 'Couldn’t check this code. Try again.';
        if (result.status === 'already_claimed') void refresh();
      }
      if (code.toLowerCase() === 'safari' && ['claimed', 'already_claimed'].includes(result.status)) {
        document.dispatchEvent(new CustomEvent('safari-welcome-claimed', { detail: { owner } }));
      }
    } catch {
      if (!current()) return;
      status.textContent = 'Couldn’t confirm your reward. Check your balance or try the same code again.';
      void refresh();
    } finally {
      if (current()) busy(false);
    }
  });

  return {
    reset() {
      generation++;
      busy(false);
      if (reward.open) reward.close();
      form.reset();
      status.textContent = tokens.textContent = royals.textContent = remaining.textContent = message.textContent = '';
    },
  };
}
