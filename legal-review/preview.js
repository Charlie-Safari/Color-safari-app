import { isAdultTier } from '../age-tiers.js';
import { createReader } from './reader.js';

export function installPreview({ getUser }) {
  const get = id => document.getElementById(id);
  const dialog = get('signup-agreement-dialog');
  const signup = get('signup-agreement-link');
  const accountTier = () => {
    const user = getUser();
    return user?.app_metadata?.signup_age_tier ?? user?.user_metadata?.signup_age_tier;
  };
  const isAdult = () => isAdultTier(accountTier());
  const preferred = () => accountTier() && !isAdult() ? 'B' : 'A';
  dialog.classList.add('draft-reader');
  dialog.removeAttribute('aria-labelledby');
  dialog.setAttribute('aria-label', 'Color Safari agreement drafts');
  const reader = createReader(dialog, { close: () => dialog.close(), allowPurchases: isAdult });
  dialog.addEventListener('close', () => reader.stop());
  function open(letter) {
    if (!dialog.open) dialog.showModal();
    void reader.open(letter);
  }
  function link(label, parent, letter) {
    const control = document.createElement('button');
    control.className = 'guest-explore review-link';
    control.type = 'button';
    control.textContent = label;
    control.setAttribute('aria-haspopup', 'dialog');
    control.addEventListener('click', () => open(letter ?? preferred()));
    parent.append(control);
    return control;
  }

  // The existing OK control remains a continuation prompt, separate from the draft.
  const acknowledgment = get('signup-ok').closest('label');
  acknowledgment.before(signup);
  signup.querySelector('span').textContent = 'Draft 0.5';
  const note = document.createElement('p');
  note.className = 'field-note';
  note.textContent = 'For review only. Continuing does not accept these terms or give parental consent.';
  signup.after(note);
  link('Agreement drafts', document.querySelector('#account-panel footer'));
  const settings = link('Agreement drafts', get('account-help').parentElement);
  settings.className = 'secondary';
  get('account-help').after(settings);
  const purchase = link('Preview member and purchase terms', get('book-offer-dialog'), 'C');
  get('book-offer-close').before(purchase);
  purchase.hidden = true;
  return {
    open,
    setTier(tier) {
      const young = !isAdultTier(tier);
      signup.firstChild.textContent = young ? 'Young colorers’ agreement' : 'Grown-ups’ agreement';
      note.textContent = young
        ? 'A draft for your grown-up, with a short version for you. Continuing does not give parental consent.'
        : 'For review only. Continuing does not accept these terms.';
    },
    setAccount() { purchase.hidden = !isAdult(); },
  };
}
