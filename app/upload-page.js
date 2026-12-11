export function createUploadPage({ getOwner, onUpload, navigate }) {
  const get = id => document.getElementById(id);
  const panel = get('photo-panel');
  const input = get('upload-own-file');
  const upload = get('upload-own-button');
  const drawUpload = get('draw-upload');
  const status = get('upload-own-status');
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

  function show(next, focus) {
    if (reminder.open) reminder.close();
    step = next;
    revision++;
    upload.disabled = false;
    status.textContent = copyStatus.textContent = '';
    get('photo-instructions').open = false;
    for (const section of panel.querySelectorAll('[data-photo-step]')) {
      section.hidden = section.dataset.photoStep !== next;
    }
    back.textContent = next === 'choose' ? '← Explore' : '← Photo Studio';
    back.removeAttribute('aria-label');
    get('photo-save-note').textContent = getOwner()
      ? 'Your page will be saved privately to your account.'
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
    if (!file || !active || step !== 'upload') return;
    const request = ++revision;
    const account = getOwner();
    const isCurrent = () => active && revision === request && account === getOwner();
    upload.disabled = true;
    status.textContent = 'Opening your page…';
    try {
      await onUpload({ file, isCurrent });
      if (isCurrent()) status.textContent = '';
    } catch (error) {
      if (isCurrent()) status.textContent = error?.message || 'Couldn’t open that page. Please try another image.';
    } finally {
      if (isCurrent()) upload.disabled = false;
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
        if (quick) {
          back.textContent = '←';
          back.setAttribute('aria-label', 'Back to Draw');
        }
      }
    },
    reset() {
      active = false;
      input.value = '';
      show('choose', false);
    },
  };
}
