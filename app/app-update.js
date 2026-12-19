const buildFormat = /^[a-f0-9]{16}$/;
const updateParameter = 'cs-build';
const buildLabel = build => build.slice(0, 8).toUpperCase();

async function readPublishedBuild() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch('/build-info.json', { cache: 'no-store', signal: controller.signal });
    if (!response.ok) throw new Error('Build check unavailable.');
    const result = await response.json();
    if (typeof result?.build !== 'string' || !buildFormat.test(result.build)) throw new Error('Invalid build.');
    return result.build;
  } finally {
    clearTimeout(timer);
  }
}

export function setupAppUpdate({ prepareUpdate }) {
  const button = document.getElementById('app-version-check');
  const version = document.getElementById('app-version-current');
  const status = document.getElementById('app-version-status');
  const current = document.querySelector('meta[name="color-safari-build"]')?.content ?? '';
  if (!buildFormat.test(current)) {
    version.textContent = 'Development build';
    button.disabled = true;
    return;
  }
  version.textContent = 'Current build ' + buildLabel(current);

  // A one-time query string makes the update a fresh navigation even if the
  // installed app has an older copy of the launch page.
  const opened = new URL(location.href);
  const requested = opened.searchParams.get(updateParameter);
  if (requested !== null) {
    opened.searchParams.delete(updateParameter);
    history.replaceState(history.state, '', opened);
    if (buildFormat.test(requested)) {
      status.textContent = requested === current ? 'Color Safari is up to date.' :
        'This app opened an earlier build. Check for updates to try again.';
    }
  }

  let updateAvailable = false;
  button.addEventListener('click', async () => {
    const updating = updateAvailable;
    let navigating = false;
    button.disabled = true;
    status.textContent = 'Checking for updates…';
    try {
      const published = await readPublishedBuild();
      updateAvailable = published !== current;
      button.textContent = updateAvailable ? 'Update app' : 'Check for updates';
      if (!updateAvailable) {
        status.textContent = 'Color Safari is up to date.';
        return;
      }
      status.textContent = 'Build ' + buildLabel(published) + ' is available.';
      if (!updating) return;

      const blocker = await prepareUpdate();
      if (blocker) {
        status.textContent = blocker;
        return;
      }
      if (!button.closest('dialog')?.open) return;
      const destination = new URL(location.href);
      destination.searchParams.set(updateParameter, published);
      status.textContent = 'Opening the latest version…';
      location.replace(destination.href);
      navigating = true;
    } catch {
      status.textContent = 'Couldn’t check for updates. Try again when you’re connected.';
    } finally {
      if (!navigating) button.disabled = false;
    }
  });
}
