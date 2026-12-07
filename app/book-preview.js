import { createDrawEngine } from './draw-engine.js';
import { createDrawingGuides } from './drawing-guides.js';
import { createStudioPalettes } from './studio-palettes.js';
import { createFullScreenStudio } from './full-screen.js';

const freePages = [
  { image: 'assets/jungle-sample.jpg', description: 'Jungle hide-and-seek coloring page' },
  { image: 'assets/canopy-sample.jpg', description: 'Toucan by the stream coloring page' },
];

export function createBookPreview({ saveArtworks, getOwner, onArtworkSaved, onBookOpened, onHome, onFinish }) {
  const get = id => document.getElementById(id);
  const studio = get('draw-studio');
  const closeStudio = get('studio-close');
  const paper = get('studio-paper');
  const canvas = get('studio-canvas');
  const locked = get('studio-locked');
  const tools = get('studio-tools');
  const status = get('studio-status');
  const retry = get('studio-retry');
  const pageNumber = get('studio-page-number');
  const previous = get('studio-previous');
  const next = get('studio-next');
  const undo = get('studio-undo');
  const fullScreenUndo = get('studio-fullscreen-undo');
  const refresh = get('studio-refresh');
  const refreshDialog = get('studio-refresh-dialog');
  const share = get('studio-share');
  const directSave = get('studio-save-direct');
  const draftStatus = get('studio-draft-status');
  const exitDialog = get('studio-exit-dialog');
  const exitStatus = get('studio-exit-status');
  const exitSave = get('studio-exit-save');
  const exitWipe = get('studio-exit-wipe');
  const exitCancel = get('studio-exit-cancel');
  const home = get('studio-home');
  const postDialog = get('studio-post-dialog');
  const postClose = get('studio-post-close');
  const postArt = get('studio-post-art');
  const postCaption = get('studio-post-caption');
  const postStatus = get('studio-post-status');
  const postEdit = get('studio-post-edit');
  const postSend = get('studio-post-send');
  const draftSave = get('studio-save-draft');
  const offer = get('book-offer-dialog');
  const offerMessage = get('book-offer-message');

  let index = 0;
  let pageRequest = 0;
  let ready = false;
  let activePointer;
  let composer;
  let session;
  let writing = false;
  let nextDraft;

  const engine = createDrawEngine(canvas, { onChange: updateControls });
  const current = { color: '#df554a' };
  const palettes = createStudioPalettes(get('studio-palettes'), { onColor: color => selectColor(color, false) });
  const fullScreen = createFullScreenStudio(studio, {
    onColor: selectColor,
    onTool(option, value) { current[option] = value; },
    finishStroke,
  });
  const guides = createDrawingGuides(studio, { onColor: selectColor, finishStroke });
  const enterFullScreen = get('studio-fullscreen');
  selectColor(current.color);

  function selectColor(color, syncPalette = true) {
    current.color = color;
    if (syncPalette) palettes.setColor(color);
    fullScreen.setColor(color);
    guides.setColor(color);
  }

  function updateControls() {
    enterFullScreen.disabled = refresh.disabled = share.disabled = directSave.disabled = writing || !ready || activePointer !== undefined;
    exitSave.disabled = writing || !ready || !getOwner();
    closeStudio.disabled = home.disabled = exitWipe.disabled = exitCancel.disabled = writing;
    previous.disabled = writing || index === 0;
    next.disabled = writing || index === freePages.length;
    fullScreenUndo.disabled = undo.disabled = share.disabled || !engine.canUndo();
  }

  function markChanged() {
    session.changed.add(index);
    draftStatus.textContent = '';
  }

  function finishStroke() {
    if (activePointer === undefined) return;
    const pointer = activePointer;
    activePointer = undefined;
    engine.endStroke();
    markChanged();
    if (canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
    updateControls();
  }

  async function showPage(target, draft) {
    finishStroke();
    const request = ++pageRequest;
    index = target;
    if (freePages[index]) session.page = index;
    draftStatus.textContent = '';
    ready = false;
    pageNumber.textContent = `Page ${index + 1}`;
    const page = freePages[index];
    paper.hidden = !page;
    tools.hidden = !page;
    locked.hidden = Boolean(page);
    guides.setPage(null);
    canvas.hidden = true;
    if (retry) retry.hidden = true;
    updateControls();
    if (!page) {
      if (document.activeElement === next) get('studio-unlock').focus();
      return;
    }
    if (previous.disabled && document.activeElement === previous) next.focus();

    status.textContent = 'Opening page…';
    status.hidden = false;
    canvas.setAttribute('aria-label', page.description);
    try {
      const loaded = await engine.loadPage(page.image);
      if (request !== pageRequest || !loaded) return;
      if (draft) {
        const restored = await engine.restore(draft.drawing);
        if (request !== pageRequest || !restored) return;
        session.draftIds.set(target, { id: draft.id, revision: draft.revision });
      }
      ready = true;
      canvas.hidden = false;
      guides.setPage(page.image);
      onBookOpened('jungle-safari');
      status.hidden = true;
      updateControls();
    } catch {
      if (request !== pageRequest) return;
      status.textContent = draft ? 'This saved picture couldn’t load.' : 'This page couldn’t load.';
      if (retry) retry.hidden = Boolean(draft);
    }
  }

  function point(event) {
    const bounds = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - bounds.left) * canvas.width / bounds.width,
      y: (event.clientY - bounds.top) * canvas.height / bounds.height,
      pressure: event.pointerType === 'pen' && event.pressure > 0 ? event.pressure : undefined,
    };
  }

  canvas.addEventListener('pointerdown', event => {
    if (!ready || writing || activePointer !== undefined || !event.isPrimary || event.button !== 0) return;
    if (current.mode === 'fill') {
      if (engine.fill(point(event), current.color, current.brush)) markChanged();
      return;
    }
    if (!engine.startStroke(point(event), current.color, current.brush, current.mode)) return;
    activePointer = event.pointerId;
    canvas.setPointerCapture(activePointer);
    updateControls();
  });
  canvas.addEventListener('pointermove', event => {
    if (event.pointerId !== activePointer) return;
    const samples = event.getCoalescedEvents?.() ?? [];
    for (const sample of samples.length ? samples : [event]) engine.moveStroke(point(sample));
  });
  canvas.addEventListener('pointerup', event => {
    if (event.pointerId === activePointer) {
      engine.moveStroke(point(event));
      finishStroke();
    }
  });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(type, event => {
      if (event.pointerId === activePointer) finishStroke();
    });
  }

  function openPage(target, draft) {
    if (!session) session = { page: target, draftIds: new Map(), changed: new Set() };
    if (!studio.open) studio.showModal();
    void showPage(target, draft);
    closeStudio.focus();
  }

  function resume() {
    if (!session || studio.open) return;
    studio.showModal();
    if (index !== session.page) void showPage(session.page);
    closeStudio.focus();
  }

  function openDraft(draft) {
    const open = session?.draftIds.get(draft.page);
    if (open?.id === draft.id && (session.changed.has(draft.page) || open.revision === draft.revision)) {
      openPage(draft.page);
    } else if (session?.changed.has(draft.page)) {
      // Replacing this page from a draft would overwrite the current edits.
      resume();
      requestExit(draft);
    } else {
      openPage(draft.page, draft);
    }
  }

  function showOffer(message) {
    offerMessage.textContent = message;
    offer.showModal();
  }

  function setComposerBusy(busy) {
    for (const button of [postClose, postEdit, postSend, draftSave]) button.disabled = busy;
  }

  function openComposer() {
    if (!ready) return;
    const drawing = engine.snapshot();
    if (!drawing) return;
    composer = { ...drawing, postId: crypto.randomUUID() };
    postArt.src = drawing.art;
    postCaption.textContent = `Jungle Safari · Page ${index + 1}`;
    postStatus.textContent = getOwner() ? '' : 'Log in to post or save your progress.';
    setComposerBusy(false);
    postDialog.showModal();
  }

  function requestExit(draft) {
    if (writing || exitDialog.open) return;
    finishStroke();
    nextDraft = draft;
    if (!freePages[index]) void showPage(session.page);
    exitStatus.textContent = !getOwner() ? 'Log in to save your progress.'
      : session.changed.size > 1 ? 'Save your edited pages or wipe the unsaved changes.' : '';
    updateControls();
    exitDialog.showModal();
  }

  function resetSession() {
    fullScreen.leave(false);
    finishStroke();
    guides.reset();
    palettes.reset();
    selectColor('#df554a', false);
    pageRequest += 1;
    ready = false;
    writing = false;
    composer = undefined;
    session = undefined;
    nextDraft = undefined;
    for (const dialog of [exitDialog, postDialog, refreshDialog, offer, studio]) {
      if (dialog.open) dialog.close();
    }
    engine.reset();
    draftStatus.textContent = '';
  }

  function finishSession() {
    const draft = nextDraft;
    resetSession();
    onFinish();
    if (draft) openDraft(draft);
  }

  async function submit(kind, source) {
    const feedback = source === 'exit' ? exitStatus : source === 'studio' ? draftStatus : postStatus;
    const owner = getOwner();
    if (!owner) {
      feedback.textContent = 'Log in to post or save your progress.';
      return;
    }
    if (!session || !ready || writing) return;
    const active = session;
    const pages = source === 'exit' ? new Set([...active.changed, index]) : [index];
    writing = true;
    updateControls();
    setComposerBusy(true);
    feedback.textContent = kind === 'draft' ? 'Saving…' : 'Posting…';
    try {
      const items = Array.from(pages, page => {
        const drawing = source === 'composer' ? composer : engine.snapshot(freePages[page].image);
        if (!drawing) throw new Error('The artwork is unavailable.');
        const item = { kind, bookId: 'jungle-safari', page, art: drawing.art };
        if (kind === 'draft') {
          if (!active.draftIds.has(page)) active.draftIds.set(page, { id: crypto.randomUUID() });
          Object.assign(item, active.draftIds.get(page));
          item.drawing = { ink: drawing.ink, fills: drawing.fills };
        } else {
          item.id = composer.postId;
        }
        return item;
      });
      const saved = await saveArtworks(owner, items);
      if (active !== session || owner !== getOwner()) return;
      if (kind === 'draft') {
        for (const record of saved) {
          active.draftIds.set(record.page, { id: record.id, revision: record.revision });
          active.changed.delete(record.page);
        }
        feedback.textContent = saved.some(record => record.forked)
          ? 'Saved a separate version. This picture was also edited on another device.'
          : 'Progress saved to your account.';
      } else {
        postDialog.close();
        studio.close();
      }
      onArtworkSaved(kind);
      if (source === 'exit') finishSession();
    } catch {
      if (active === session) feedback.textContent = kind === 'draft'
        ? 'Your progress couldn’t be saved. Try again.'
        : 'This post couldn’t be saved. Try again.';
    } finally {
      if (active === session) {
        writing = false;
        setComposerBusy(false);
        updateControls();
      }
    }
  }

  get('book-preview-open').addEventListener('click', () => openPage(0));
  for (const choice of document.querySelectorAll('[data-draw-page]')) {
    choice.addEventListener('click', () => openPage(Number(choice.dataset.drawPage)));
  }
  closeStudio.addEventListener('click', () => requestExit());
  studio.addEventListener('cancel', event => {
    event.preventDefault();
    if (fullScreen.isActive()) fullScreen.leave();
    else requestExit();
  });
  home.addEventListener('click', () => {
    finishStroke();
    studio.close();
    onHome();
  });
  exitCancel.addEventListener('click', () => exitDialog.close());
  exitDialog.addEventListener('cancel', event => {
    if (writing) event.preventDefault();
  });
  exitSave.addEventListener('click', () => { void submit('draft', 'exit'); });
  exitWipe.addEventListener('click', finishSession);
  directSave.addEventListener('click', () => { void submit('draft', 'studio'); });
  previous.addEventListener('click', () => { if (index > 0) void showPage(index - 1); });
  next.addEventListener('click', () => { if (index < freePages.length) void showPage(index + 1); });
  function undoLastEdit() {
    if (ready && !writing && activePointer === undefined && engine.undo()) markChanged();
  }
  undo.addEventListener('click', undoLastEdit);
  fullScreenUndo.addEventListener('click', undoLastEdit);
  refresh.addEventListener('click', () => refreshDialog.showModal());
  get('studio-keep-color').addEventListener('click', () => refreshDialog.close());
  get('studio-clear-color').addEventListener('click', () => {
    if (ready) {
      engine.clear();
      markChanged();
    }
    refreshDialog.close();
  });
  share.addEventListener('click', openComposer);
  postClose.addEventListener('click', () => postDialog.close());
  postDialog.addEventListener('cancel', event => {
    if (postClose.disabled) event.preventDefault();
  });
  postDialog.addEventListener('close', () => {
    if (postDialog.open) return;
    composer = undefined;
    postArt.removeAttribute('src');
  });
  postEdit.addEventListener('click', () => { postStatus.textContent = 'Coming soon.'; });
  postSend.addEventListener('click', () => { void submit('post', 'composer'); });
  draftSave.addEventListener('click', () => { void submit('draft', 'composer'); });
  retry?.addEventListener('click', () => { void showPage(index); });
  get('studio-back-to-free').addEventListener('click', () => {
    void showPage(freePages.length - 1);
    next.focus();
  });
  get('studio-unlock').addEventListener('click', () => showOffer('Unlocking the full Jungle Safari book is coming soon.'));

  for (const [id, format] of [['book-buy-digital', 'digital book'], ['book-buy-paperback', 'paperback']]) {
    get(id).addEventListener('click', () => showOffer(`Buying the Jungle Safari ${format} is coming soon.`));
  }
  get('book-offer-close').addEventListener('click', () => offer.close());

  return { openDraft, resume, close: resetSession };
}
