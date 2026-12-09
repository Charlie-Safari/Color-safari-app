import { loadingSound } from './gary-music.js';
const dinerImage = 'assets/coming-soon-diner.png';

export function setupCreatePreview(panel, cloud, navigate, { onTrace } = {}) {
  const get = id => document.getElementById(id);
  const start = get('create-start');
  const prompt = get('create-prompt');
  const loading = get('create-loading');
  const confirm = get('create-confirm');
  loadingSound.bind(get('create-loading-sound'), 'create');
  const result = get('create-result');
  const notice = panel.querySelector('.create-notice');
  const title = get('creation-title');
  const save = get('creation-add');
  const status = get('creation-status');
  const catalogue = get('creation-catalogue');
  const shelfHeading = get('creation-shelf-heading');
  const libraryNote = get('creation-library-note');
  const viewer = get('creation-viewer');
  // Every current Create preview uses the same no-charge sample.
  let timer, active, owner, pageId;
  let revision = 0;
  let temporaryPages = [];
  let tracerInstance;
  let tracerRequest = 0;
  const tracerFile = get('tracer-file');
  const tracerStatus = get('tracer-status');
  const photo = get('create-photo');

  function invalidateTracer() {
    tracerRequest++;
    tracerStatus.textContent = '';
    tracerFile.value = '';
    tracerInstance?.close();
    tracerInstance = undefined;
  }

  function clearNotice() {
    clearTimeout(timer);
    active?.classList.remove('create-shake');
    active = undefined;
    notice.textContent = '';
  }

  function show(step, focus) {
    clearNotice();
    if (step !== loading) loadingSound.stop('create');
    for (const view of [start, loading, result]) view.hidden = view !== step;
    if (focus) {
      window.scrollTo(0, 0);
      focus.focus({ preventScroll: true });
    }
  }

  // The prompt is never read or sent anywhere. Every preview uses the same image.
  get('create-magic').addEventListener('click', () => confirm.showModal());
  get('create-confirm-cancel').addEventListener('click', () => confirm.close());
  get('create-confirm-preview').addEventListener('click', () => {
    confirm.close();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    loading.querySelector('img').src = reduced ? 'assets/giraffe-disco.png' : 'assets/giraffe-disco.gif';
    get('create-diner').src = dinerImage;
    title.value = status.textContent = '';
    pageId = undefined;
    show(loading, loading.querySelector('p'));
    loadingSound.start('create');
    timer = setTimeout(() => show(result, result.querySelector('h2')), 5000);
  });
  get('create-back').addEventListener('click', () => show(start, panel.querySelector('h1')));

  function comingSoon(target) {
    clearNotice();
    active = target;
    const box = target.getBoundingClientRect();
    const area = panel.getBoundingClientRect();
    notice.style.left = (box.left + box.width / 2 - area.left) + 'px';
    notice.style.top = (box.top - area.top + 12) + 'px';
    notice.textContent = 'Coming soon!';
    target.classList.add('create-shake');
    timer = setTimeout(clearNotice, 2200);
  }

  photo.addEventListener('click', () => {
    tracerStatus.textContent = '';
    // Click synchronously while the user's gesture is active on iOS.
    tracerFile.click();
  });
  tracerFile.addEventListener('change', async () => {
    let file = tracerFile.files?.[0];
    tracerFile.value = '';
    if (!file) return;
    const request = ++tracerRequest;
    try {
      const { openPhotoTracer } = await import('./photo-tracer.js');
      if (tracerRequest !== request || panel.hidden) return;
      const localFile = file;
      file = undefined;
      tracerInstance = await openPhotoTracer({
        file: localFile,
        async onTrace(result) {
          if (tracerRequest !== request || panel.hidden) { result?.release?.(); return false; }
          try {
            if (!await onTrace(result)) {
              result?.release?.();
              tracerStatus.textContent = 'Finish your current drawing before opening this page.';
              return false;
            }
            return true;
          }
          catch { result?.release?.(); tracerStatus.textContent = 'The tracer’s helpers are napping. Please try again in a little while.'; return false; }
        },
        onClose() { if (tracerRequest === request) tracerInstance = undefined; },
      });
      if (tracerRequest !== request) { tracerInstance?.close(); tracerInstance = undefined; }
    } catch {
      if (tracerRequest === request) tracerStatus.textContent = 'The tracer’s helpers are napping. Please try again in a little while.';
    } finally { file = undefined; }
  });
  const tags = result.querySelector('[data-soon]');
  tags.addEventListener('click', () => comingSoon(tags));
  panel.addEventListener('dragover', event => event.preventDefault());
  panel.addEventListener('drop', event => {
    event.preventDefault();
    comingSoon(start.hidden ? tags : photo);
  });

  function busy(value) {
    save.disabled = title.disabled = get('create-back').disabled = value;
    save.textContent = value ? 'Saving…' : 'Save to Draw';
  }

  get('creation-form').addEventListener('submit', async event => {
    event.preventDefault();
    if (save.disabled || result.hidden) return;
    if (!title.value.trim()) {
      status.textContent = 'Give your page a title first.';
      title.focus();
      return;
    }
    const request = revision;
    pageId ??= crypto.randomUUID();
    const item = { id: pageId, title: title.value.trim() };
    busy(true);
    status.textContent = '';
    try {
      if (owner) await cloud.saveDinerPage(owner, item);
      else temporaryPages.unshift(item);
      if (request === revision) {
        navigate('draw', false);
        shelfHeading.focus({ preventScroll: true });
        shelfHeading.scrollIntoView({ block: 'start' });
      }
    } catch {
      if (request === revision) status.textContent = 'Your page couldn’t be saved. Please try again.';
    } finally {
      if (request === revision) busy(false);
    }
  });

  function card(item) {
    const button = document.createElement('button');
    button.type = 'button';
    const image = new Image(1536, 1024);
    image.loading = 'lazy';
    image.alt = '';
    image.src = dinerImage;
    const caption = document.createElement('span');
    caption.dir = 'auto';
    caption.textContent = item.title;
    button.append(image, caption);
    button.addEventListener('click', () => {
      get('creation-page-title').textContent = item.title;
      viewer.querySelector('img').src = dinerImage;
      viewer.querySelector('button').textContent = catalogue.contains(button) ? 'Back to Draw' : 'Back to profile';
      viewer.showModal();
    });
    return button;
  }

  viewer.addEventListener('close', () => { get('creation-page-title').textContent = ''; });
  viewer.querySelector('button').addEventListener('click', () => viewer.close());
  get('creation-new').addEventListener('click', () => navigate('create', true));

  async function personalCards() {
    // Keep the same age-tier and temporary-page behavior in both views.
    const items = owner ? await cloud.listDinerPages(owner) : temporaryPages;
    return items.map(card);
  }

  async function refreshLibrary(request) {
    libraryNote.textContent = 'Opening your pages…';
    try {
      const cards = await personalCards();
      if (request !== revision) return;
      catalogue.replaceChildren(...cards);
      libraryNote.textContent = !cards.length ? 'Pages you name in Create will appear here.'
        : owner ? 'Private to your account.' : 'Preview pages last for this visit only.';
      // The saved card may have arrived after the first scroll to the empty shelf.
      if (document.activeElement === shelfHeading) shelfHeading.scrollIntoView({ block: 'start' });
    } catch {
      if (request === revision) libraryNote.textContent = 'Your pages couldn’t load. Open Draw again to retry.';
    }
  }

  function visit(destination) {
    if (confirm.open) confirm.close();
    invalidateTracer();
    revision++;
    show(start);
    busy(false);
    if (viewer.open) viewer.close();
    catalogue.replaceChildren();
    prompt.value = title.value = status.textContent = get('creation-page-title').textContent = '';
    if (destination === 'draw') void refreshLibrary(revision);
  }

  function reset() {
    visit();
    owner = undefined;
    temporaryPages = [];
    libraryNote.textContent = '';
  }

  return {
    visit, reset, personalCards,
    setArtist(account, tier) {
      reset();
      if (tier !== 'kinder' && tier !== 'explorer') owner = account;
      get('creation-note').textContent = owner
        ? 'Private to you in Draw → User Creations.'
        : 'Preview only. This page disappears when you leave or reload.';
    },
  };
}
