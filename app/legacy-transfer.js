import { getArtistProfile, listArtwork } from './artwork-store.js';
import { verifyLegacyAccount } from './device-accounts.js';

export async function importArchive(cloud, owner, localOwner) {
  const [items, profile] = await Promise.all([listArtwork(localOwner), getArtistProfile(localOwner)]);
  if (!items.length && !profile) return;
  let sourceId = localOwner;
  if (localOwner.startsWith('supabase:')) {
    // Older email accounts used the same local owner key independently on each device.
    const key = 'color-safari-archive-id';
    let device = localStorage.getItem(key);
    if (!device) {
      device = crypto.randomUUID();
      localStorage.setItem(key, device);
    }
    sourceId += ':' + device;
  }
  await cloud.importLegacy(owner, items, profile, sourceId);
  return true;
}

export function createLegacyTransfer({ cloud, getOwner, onImported }) {
  const form = document.getElementById('legacy-import-form');
  const status = document.getElementById('legacy-import-status');
  const password = document.getElementById('legacy-password');
  const username = document.getElementById('legacy-username');
  const submit = form.querySelector('[type=submit]');
  let revision = 0;

  function reset() {
    revision++;
    form.reset();
    form.hidden = true;
    status.textContent = '';
    submit.disabled = false;
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const owner = getOwner();
    if (!owner || submit.disabled || !form.reportValidity()) return;
    const current = revision;
    submit.disabled = true;
    status.textContent = 'Importing your earlier artwork…';
    try {
      const proof = verifyLegacyAccount(username.value, password.value);
      password.value = '';
      const previous = await proof;
      if (current !== revision || owner !== getOwner()) return;
      await importArchive(cloud, owner, 'device:' + previous.id);
      if (current !== revision || owner !== getOwner()) return;
      await onImported();
      if (current === revision) status.textContent = 'Transfer complete. Your saved work is available in this account.';
    } catch (error) {
      if (current === revision) status.textContent = ['invalid_credentials', 'invalid_username'].includes(error.code)
        ? 'Check the username and password for the earlier account on this browser.'
        : 'The transfer couldn’t finish. Your original work is still here. Try again.';
    } finally {
      if (current === revision) submit.disabled = false;
    }
  });
  return { reset, show: () => { form.hidden = false; } };
}
