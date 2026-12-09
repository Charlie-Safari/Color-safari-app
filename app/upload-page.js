// The page stays private. The drawing service also enforces membership at save.
export function createUploadPage({ cloud, getOwner, onUpload, navigate }) {
  const button = document.getElementById('upload-own-button');
  const input = document.getElementById('upload-own-file');
  const status = document.getElementById('upload-own-status');
  let membership = 'unknown', revision = 0, active = false;

  async function refresh() {
    const account = getOwner();
    const request = ++revision;
    if (!account) {
      membership = 'guest';
      status.textContent = 'Sign in to use this CS+ feature.';
      return;
    }
    membership = 'checking';
    status.textContent = 'Checking your CS+ membership…';
    try {
      const wallet = await cloud.exchangeStatus(account);
      if (request !== revision || account !== getOwner()) return;
      membership = wallet.plan === 'cs-plus' && Date.parse(wallet.paid_until) > Date.now() ? 'active' : 'inactive';
      status.textContent = membership === 'active' ? '' : 'Available with an active CS+ membership.';
    } catch {
      if (request !== revision || account !== getOwner()) return;
      membership = 'error';
      status.textContent = 'Couldn’t check your membership. Tap Upload a page to retry.';
    }
  }

  button.addEventListener('click', () => {
    if (membership === 'active') {
      // Open the native chooser directly in the click handler for iOS Safari.
      input.click();
    } else if (membership === 'inactive') {
      navigate('exchange', true);
    } else if (membership === 'guest') {
      status.textContent = 'Sign in to use this CS+ feature.';
    } else if (membership !== 'checking') {
      void refresh();
    }
  });

  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    input.value = '';
    if (!file || !active) return;
    const account = getOwner();
    if (!account) return;
    button.disabled = true;
    status.textContent = 'Opening your page…';
    try {
      // Recheck after the chooser in case the account or plan changed.
      const wallet = await cloud.exchangeStatus(account);
      if (!active || account !== getOwner()) return;
      if (wallet.plan !== 'cs-plus' || !(Date.parse(wallet.paid_until) > Date.now())) {
        membership = 'inactive';
        status.textContent = 'Available with an active CS+ membership.';
        return;
      }
      await onUpload({ file });
      if (active && account === getOwner()) status.textContent = '';
    } catch (error) {
      if (active && account === getOwner()) status.textContent = error?.message || 'Couldn’t open that page. Please try another image.';
    } finally {
      button.disabled = false;
    }
  });

  return {
    visit(destination) {
      active = destination === 'draw';
      if (active) void refresh();
      else revision++;
    },
    reset() {
      active = false;
      revision++;
      membership = 'unknown';
      input.value = '';
      status.textContent = '';
      button.disabled = false;
    },
  };
}
