import { isColoringLineArt } from './line-art.js';
import { recognizeOfficialOriginal } from './official-source-check.js';

async function prepareUpload(file) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
    throw new Error('Choose a PNG, JPEG or WebP image up to 10 MB.');
  }
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  try {
    if (bitmap.width * bitmap.height > 40000000) throw new Error('Image dimensions are too large.');
    const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
    const width = canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    const height = canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);
    const colorableTemplate = isColoringLineArt(context.getImageData(0, 0, width, height));
    const image = canvas.toDataURL('image/png');
    if (image.length > 8 * 1024 * 1024) throw new Error('This image is too large.');
    return { id: crypto.randomUUID(), image, width, height, colorableTemplate };
  } finally {
    bitmap.close();
    canvas.width = canvas.height = 0;
  }
}

export function createUploadPage({ getOwner, onUpload, onOfficialPage, navigate }) {
  const get = id => document.getElementById(id);
  const panel = get('photo-panel');
  const input = get('upload-own-file');
  const upload = get('upload-own-button');
  const drawUpload = get('draw-upload');
  const status = get('upload-own-status');
  const title = get('upload-page-title');
  const preview = get('upload-original-preview');
  const save = get('upload-page-save');
  const replace = get('upload-page-replace');
  const titleStatus = get('upload-title-status');
  const prompt = get('photo-prompt');
  const copyStatus = get('photo-copy-status');
  const back = get('photo-back');
  const reminder = get('photo-reminder');
  const proceed = get('photo-continue');
  const coverSlider = get('custom-book-slider');
  const coverArt = get('custom-book-art');
  function revealCover() {
    const color = coverSlider.valueAsNumber;
    coverArt.style.setProperty('--line-art', (100 - color) + '%');
    coverSlider.setAttribute('aria-valuetext', color + '% color');
  }
  coverSlider.addEventListener('input', revealCover);
  revealCover();

  let active = false, step = 'choose', revision = 0;
  let pending;

  function setSaving(saving) {
    save.disabled = replace.disabled = title.disabled = saving;
    back.disabled = saving;
  }

  function show(next, focus) {
    if (reminder.open) reminder.close();
    step = next;
    revision++;
    upload.disabled = false;
    setSaving(false);
    titleStatus.textContent = '';
    if (next !== 'title') {
      pending = undefined;
      preview.removeAttribute('src');
      title.value = '';
    }
    status.textContent = copyStatus.textContent = '';
    get('photo-instructions').open = false;
    for (const section of panel.querySelectorAll('[data-photo-step]')) {
      section.hidden = section.dataset.photoStep !== next;
    }
    back.textContent = next === 'choose' ? '← Explore' : '← Photo Studio';
    back.removeAttribute('aria-label');
    if (panel.classList.contains('quick-upload')) {
      back.textContent = '←';
      back.setAttribute('aria-label', 'Back to Draw');
    }
    if (next === 'title') {
      save.textContent = getOwner() ? 'Save to My Pages' : 'Start coloring';
      get('upload-title-note').textContent = getOwner()
        ? 'This title stays with your original outline. You can name each colored version when you post.'
        : 'Guest pages last for this visit. You can print or download your drawing.';
    }
    get('photo-save-note').textContent = getOwner()
      ? 'Choose your image, then give the original a title.'
      : 'As a guest, you can print or download your drawing to keep it.';
    if (focus) {
      const heading = panel.querySelector('[data-photo-step]:not([hidden]) h2') || get('photo-heading');
      heading.focus();
    }
  }

  drawUpload.addEventListener('click', () => {
    navigate('draw-upload', false);
    window.scrollTo(0, 0);
    upload.focus({ preventScroll: true });
    input.click();
  });
  get('explore-photo').addEventListener('click', () => navigate('photo', true));
  for (const button of panel.querySelectorAll('[data-photo-to]')) {
    button.addEventListener('click', () => show(button.dataset.photoTo, true));
  }
  back.addEventListener('click', () => {
    if (panel.classList.contains('quick-upload')) {
      navigate('draw', false);
      drawUpload.focus();
    } else if (step === 'choose') {
      navigate('explore', true);
    } else {
      show('choose', true);
    }
  });

  async function copyPrompt() {
    const request = revision;
    try {
      await navigator.clipboard.writeText(prompt.value);
      if (request === revision) copyStatus.textContent = 'Instructions copied. Choose your AI below.';
    } catch {
      if (request !== revision) return;
      get('photo-instructions').open = true;
      prompt.focus();
      prompt.select();
      copyStatus.textContent = 'Select Copy on the highlighted instructions, then paste them into your chosen AI.';
    }
  }

  get('photo-copy').addEventListener('click', copyPrompt);
  for (const button of panel.querySelectorAll('[data-provider-url]')) {
    button.addEventListener('click', () => {
      const provider = button.textContent.trim();
      proceed.href = button.dataset.providerUrl;
      proceed.textContent = 'Open ' + provider + ' ↗';
      get('photo-provider-note').textContent = provider === 'Claude'
        ? 'Claude is for adults. It can use its file tools to make a PNG.'
        : 'Under 13? Ask a parent or guardian to do this step. If you’re under 18, get their permission.';
      reminder.showModal();
    });
  }
  proceed.addEventListener('click', () => reminder.close());
  upload.addEventListener('click', () => input.click());
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    input.value = '';
    if (!file || !active || (step !== 'upload' && step !== 'title')) return;
    const request = ++revision;
    const account = getOwner();
    const isCurrent = () => active && revision === request && account === getOwner();
    upload.disabled = true;
    setSaving(true);
    const feedback = step === 'title' ? titleStatus : status;
    feedback.textContent = 'Preparing preview…';
    try {
      const official = await recognizeOfficialOriginal(file);
      if (!isCurrent()) return;
      if (official) {
        feedback.textContent = 'This is an official Color Safari page. Open it from the catalog to color it.';
        onOfficialPage?.(official, upload, isCurrent);
        return;
      }
      const page = await prepareUpload(file);
      if (!isCurrent()) return;
      pending = page;
      title.value = '';
      preview.src = page.image;
      show('title', true);
      title.focus();
    } catch (error) {
      if (isCurrent()) feedback.textContent = error?.message || 'Couldn’t open that page. Please try another image.';
    } finally {
      if (isCurrent()) {
        upload.disabled = false;
        setSaving(false);
      }
    }
  });

  replace.addEventListener('click', () => input.click());
  get('upload-title-form').addEventListener('submit', async event => {
    event.preventDefault();
    if (!pending || !active || step !== 'title' || save.disabled) return;
    const name = title.value.trim();
    if (!name) {
      titleStatus.textContent = 'Give your page a title first.';
      title.focus();
      return;
    }
    const account = getOwner();
    const request = revision;
    const isCurrent = () => active && revision === request && account === getOwner();
    setSaving(true);
    titleStatus.textContent = account ? 'Saving your original…' : 'Opening your page…';
    try {
      await onUpload({ page: { ...pending, title: name }, isCurrent });
      if (isCurrent()) show('upload', false);
    } catch (error) {
      if (isCurrent()) titleStatus.textContent = error?.message || 'Couldn’t open your page. Please try again.';
    } finally {
      if (isCurrent()) setSaving(false);
    }
  });

  return {
    visit(destination) {
      const quick = destination === 'draw-upload';
      active = quick || destination === 'photo';
      panel.classList.toggle('quick-upload', quick);
      show(quick ? 'upload' : 'choose', false);
      if (active) {
        upload.querySelector('img').src = 'assets/create-teleporter.svg' + (quick ? '#upload-plus' : '');
      }
    },
    reset() {
      active = false;
      input.value = '';
      show('choose', false);
    },
  };
}
