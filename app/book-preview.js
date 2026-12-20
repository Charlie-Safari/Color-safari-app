import { artworkCredit } from './artwork-credit.js';
import { coloringPageNumber } from './book-numbering.js';
import { createArtDetails } from './art-details.js';
import { connectArtworkExports, printLocalTrace, downloadLocalTrace } from './artwork-export.js';
import { createPageZoom, pagePosition } from './page-zoom.js';
import { canvasMedia, createDrawEngine } from './draw-engine.js';
import { upcomingSurfaces } from './supplies.js';
import { createDrawingGuides } from './drawing-guides.js';
import { createStudioPalettes } from './studio-palettes.js';
import { createFullScreenStudio } from './full-screen.js';
import { collections, defaultBookId, artworkLabel, isOfficialPage, officialOfferPage, officialPageSource, ownedPages } from './coloring-pages.js';

export function createBookPreview({ saveArtworks, saveUploadedPage, getUploadedPage, getRentalImage, getOfficialImage, onPageOffer, getOwner, authorUrl, neon, foilPreview = false, onGuestSave, onArtworkSaved, onBookOpened, onHome, onMediumPacks, onFinish, onTraceFinish = onHome }) {
  const get = id => document.getElementById(id);
  const traceKey = '__private_trace__';
  const studio = get('draw-studio');
  const closeStudio = get('studio-close');
  const heading = get('studio-title');
  const paper = get('studio-paper');
  const canvas = get('studio-canvas');
  const locked = get('studio-locked');
  const tools = get('studio-tools');
  const mediumControl = studio.querySelector('.studio-medium');
  const mediumSelect = mediumControl.querySelector('select');
  const freeMedia = document.createElement('optgroup');
  freeMedia.label = 'Free';
  for (const [id, { name }] of Object.entries(canvasMedia)) {
    freeMedia.append(new Option(name, id));
  }
  const comingMedia = document.createElement('optgroup');
  comingMedia.label = 'Coming soon';
  comingMedia.disabled = true;
  for (const { id, name } of upcomingSurfaces) comingMedia.append(new Option(name, id));
  mediumSelect.append(freeMedia, comingMedia);
  const miniMedium = mediumControl.cloneNode(true);
  get('studio-mini-menu').prepend(miniMedium);
  const mediumControls = [mediumControl, miniMedium];
  const mediumSelects = mediumControls.map(control => control.querySelector('select'));
  const rainbowButtons = studio.querySelectorAll('[data-rainbow-ink]');
  const foilPack = studio.querySelector('[data-foil-pack]');
  const foilButtons = foilPack.querySelectorAll('button[data-foil-finish]');
  foilPack.hidden = !foilPreview;
  const toolsToggle = get('studio-tools-toggle');
  const status = get('studio-status');
  const retry = get('studio-retry');
  const pageNumber = get('studio-page-number');
  const previous = get('studio-previous');
  const next = get('studio-next');
  const inverted = get('studio-inverted');
  const invertedHint = get('studio-inverted-hint');
  const undo = get('studio-undo');
  const fullScreenUndo = get('studio-fullscreen-undo');
  const refresh = get('studio-refresh');
  const refreshDialog = get('studio-refresh-dialog');
  const share = get('studio-share');
  const directSave = get('studio-save-direct');
  const draftStatus = get('studio-draft-status');
  const autosaveStatus = get('studio-autosave-status');
  const studioLayout = studio.querySelector('.studio-layout');
  const exitDialog = get('studio-exit-dialog');
  const exitStatus = get('studio-exit-status');
  const exitSave = get('studio-exit-save');
  const exitWipe = get('studio-exit-wipe');
  const exitCancel = get('studio-exit-cancel');
  const home = get('studio-home');
  const postDialog = get('studio-post-dialog');
  const postClose = get('studio-post-close');
  const coverageDialog = get('post-coverage-dialog');
  const postArt = get('studio-post-art');
  const colorThis = get('art-color-this');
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
  let activeTouch = false;
  let pendingFill;
  let colorPicking = false;
  let composer;
  let session;
  let writing = false;
  let autosaving = false;
  let autosaveTimer;
  let noticeTimer;
  let pendingOpen;
  let uploadRequest = 0;

  const details = createArtDetails(get, metadata => {
    if (!composer || composer.saved || !session) return;
    session.details.set(index, metadata);
    markChanged();
  });
  connectArtworkExports({
    getArtwork: () => composer && { art: composer.art, bookId: composer.bookId, page: composer.page, title: details.value().title },
    status: postStatus,
  });

  const engine = createDrawEngine(canvas, { onChange: updateControls });
  const current = { color: '#df554a', rainbow: false, foil: null };
  const palettes = createStudioPalettes(get('studio-palettes'), { onColor: color => selectColor(color, false) });
  const fullScreen = createFullScreenStudio(studio, {
    onColor: selectColor,
    onTool(option, value) {
      if (value === 'neon') {
        if (!neon?.owned()) {
          const active = session;
          const owner = getOwner();
          neon?.open(() => {
            if (active === session && studio.open && owner === getOwner() && neon.owned()) fullScreen.setMode('neon');
          });
          return false;
        }
        if (current.brush === 'eraser') fullScreen.setBrush('pen');
      }
      if (value === 'eraser' && current.mode === 'neon') fullScreen.setMode('draw');
      if (value === 'fill' || value === 'eraser') setRainbowInk(false);
      if (option === 'brush' || value !== 'fill') selectFoil(null);
      setColorPicking(false);
      current[option] = value;
    },
    finishStroke,
  });
  function updateNeonAccess() {
    const locked = !neon?.owned();
    for (const button of studio.querySelectorAll('[data-studio-mode="neon"], [data-mini-mode="neon"]')) {
      button.classList.toggle('is-locked', locked);
      button.title = locked ? 'Unlock Neon' : 'Neon';
      button.setAttribute('aria-label', button.title);
    }
    if (locked && current.mode === 'neon') fullScreen.setMode('draw');
    if (locked && session?.previousTools?.mode === 'neon') session.previousTools.mode = 'draw';
  }
  neon?.subscribe(updateNeonAccess);
  updateNeonAccess();
  const guides = createDrawingGuides(studio, { onColor: selectColor, finishStroke });
  const zoom = createPageZoom(studio.querySelector('.studio-viewport'), {
    canZoom: (trackTouchOrPen = false) => ready && !writing && (trackTouchOrPen || activePointer === undefined),
    cancelInput(touchOnly) {
      if (!touchOnly || activeTouch) finishStroke(true);
      guides.cancelPick();
    },
  });
  const enterFullScreen = get('studio-fullscreen');
  selectColor(current.color);

  function setRainbowInk(active) {
    if (current.rainbow === active) return;
    current.rainbow = active;
    for (const button of rainbowButtons) button.setAttribute('aria-pressed', String(active));
  }

  function selectFoil(finish) {
    if (finish === current.foil) return;
    current.foil = finish;
    for (const button of foilButtons) {
      button.setAttribute('aria-pressed', String(finish === 'foil-' + button.dataset.foilFinish));
    }
  }

  if (foilPreview) {
    for (const button of foilButtons) {
      button.addEventListener('click', () => {
        if (!ready || writing || activePointer !== undefined) return;
        const finish = 'foil-' + button.dataset.foilFinish;
        guides.cancelPick();
        if (current.brush === 'eraser') fullScreen.setBrush('pen');
        fullScreen.setMode('fill');
        selectFoil(current.foil === finish ? null : finish);
      });
    }
  }

  for (const button of rainbowButtons) {
    button.addEventListener('click', () => {
      finishStroke();
      setColorPicking(false);
      guides.cancelPick();
      if (!current.rainbow) {
        if (current.brush === 'eraser') fullScreen.setBrush('pen');
        if (current.mode === 'fill') fullScreen.setMode('draw');
      }
      setRainbowInk(!current.rainbow);
    });
  }

  function selectColor(color, syncPalette = true) {
    setRainbowInk(false);
    selectFoil(null);
    current.color = color;
    for (const indicator of studio.querySelectorAll('[data-current-color]')) {
      indicator.style.setProperty('--current-color', color);
      indicator.setAttribute('aria-label', 'Current color ' + color);
      indicator.title = 'Current color ' + color;
    }
    if (syncPalette) palettes.setColor(color);
    fullScreen.setColor(color);
    guides.setColor(color);
  }

  function setColorPicking(active) {
    colorPicking = active;
    studio.classList.toggle('color-wand-active', active);
    for (const button of studio.querySelectorAll('[data-color-wand]')) {
      button.setAttribute('aria-pressed', String(active));
      button.title = active ? 'Cancel color picker' : 'Pick a color from the page';
      const label = button.querySelector('span');
      if (label) label.textContent = active ? 'Cancel pick' : 'Pick color';
      button.setAttribute('aria-label', button.title);
    }
  }
  for (const button of studio.querySelectorAll('[data-color-wand]')) {
    button.addEventListener('click', () => {
      if (!ready || writing) return;
      finishStroke();
      guides.cancelPick();
      setColorPicking(!colorPicking);
    });
  }

  function updateControls() {
    zoom.updateControls();
    for (const button of studio.querySelectorAll('[data-color-wand]')) button.disabled = writing || !ready;
    for (const button of rainbowButtons) button.disabled = writing || !ready || activePointer !== undefined;
    for (const button of foilButtons) button.disabled = writing || !ready || activePointer !== undefined;
    enterFullScreen.disabled = refresh.disabled = share.disabled = writing || !ready || activePointer !== undefined;
    for (const select of mediumSelects) select.disabled = share.disabled;
    inverted.disabled = share.disabled;
    if (inverted.getAttribute('aria-checked') !== String(engine.inverted)) {
      inverted.setAttribute('aria-checked', String(engine.inverted));
      invertedHint.textContent = engine.inverted ? 'Color black areas' : 'Color white lines';
    }
    directSave.disabled = share.disabled || autosaving;
    share.hidden = Boolean(session?.privateTrace);
    directSave.hidden = Boolean(session?.privateTrace);
    get('trace-exports').hidden = !session?.privateTrace;
    get('trace-print').disabled = get('trace-download').disabled = !ready || writing;
    draftSave.disabled = writing || autosaving;
    const publishable = canPost();
    postEdit.hidden = postSend.hidden = !publishable;
    postSend.disabled = draftSave.disabled || !publishable;
    exitSave.disabled = writing || !session?.changed.size;
    closeStudio.disabled = home.disabled = exitWipe.disabled = exitCancel.disabled = writing;
    previous.disabled = writing || index === 0;
    const book = collections[session?.bookId ?? defaultBookId];
    const count = book.kind === 'book' && book.official ? book.pages.length : ownedPages(book).length;
    const lastPage = book.lockedPreview || count < book.pages.length ? count : count - 1;
    next.disabled = writing || book.rental || index >= lastPage;
    fullScreenUndo.disabled = undo.disabled = share.disabled || !engine.canUndo();
  }

  function markChanged() {
    // A response can acknowledge only the edits included in its snapshot.
    session.changed.set(index, (session.changed.get(index) ?? 0) + 1);
    draftStatus.textContent = '';
    if (!autosaving) showAutosaveStatus('');
    scheduleAutosave();
  }

  function showAutosaveStatus(message, duration) {
    clearTimeout(noticeTimer);
    autosaveStatus.textContent = message;
    if (duration) noticeTimer = setTimeout(() => { autosaveStatus.textContent = ''; }, duration);
  }

  function canAutosave() {
    return !session?.privateTrace && getOwner() && session?.changed.size && !exitDialog.open && !autosaving && !writing;
  }

  function scheduleAutosave() {
    clearTimeout(autosaveTimer);
    if (canAutosave()) autosaveTimer = setTimeout(autosave, 2000);
  }

  function autosave() {
    if (!canAutosave()) return;
    if (activePointer !== undefined) {
      scheduleAutosave();
      return;
    }
    void submit('draft', 'auto');
  }

  function finishStroke(cancel = false) {
    if (activePointer === undefined) return;
    const pointer = activePointer;
    activePointer = undefined;
    activeTouch = false;
    if (pendingFill) {
      pendingFill = undefined;
    } else if (cancel) {
      engine.cancelStroke();
    } else {
      engine.endStroke();
      markChanged();
    }
    if (canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
    updateControls();
  }

  function showTitle(title) {
    heading.textContent = heading.title = title;
  }

  const toolPanels = tools.querySelectorAll('[data-panel-choice]');
  function showToolPanel(name, expanded = true) {
    tools.dataset.panel = name;
    for (const tab of toolPanels) {
      tab.setAttribute('aria-pressed', String(expanded && tab.dataset.panelChoice === name));
    }
    toolsToggle.setAttribute('aria-expanded', String(expanded));
    toolsToggle.setAttribute('aria-label', expanded ? 'Hide tools' : 'Show tools');
    get('studio-tool-drawer').scrollTop = 0;
  }
  for (const tab of toolPanels) {
    tab.addEventListener('click', () => showToolPanel(tab.dataset.panelChoice));
  }

  // The short landscape rail has tabs, but no separate collapse button.
  const landscapeTools = matchMedia('(min-width: 546px) and (max-height: 600px) and (orientation: landscape)');
  landscapeTools.addEventListener('change', event => {
    if (event.matches && studio.open) showToolPanel(tools.dataset.panel);
  });

  async function showPage(target, draft) {
    setColorPicking(false);
    finishStroke();
    zoom.reset();
    const request = ++pageRequest;
    index = target;
    const book = collections[session.bookId];
    const official = officialOfferPage(session.bookId, index);
    const paid = official && !official.free;
    const page = book.rental || paid ? book.pages[index] : ownedPages(book)[index];
    if (page) session.page = index;
    showTitle(book.kind === 'book' ? book.title : book.pages[0].title);
    const source = officialPageSource(session.bookId, index);
    const seal = get('studio-official-seal');
    seal.hidden = !source;
    seal.title = source?.key ?? '';
    const blankCanvas = book.kind === 'canvas';
    const allowMedia = Boolean(page && !page.blackLight && (blankCanvas || book.kind === 'book'));
    for (const control of mediumControls) control.hidden = !allowMedia;
    for (const select of mediumSelects) select.value = blankCanvas ? 'cream' : 'paper-white';
    const single = book.kind === 'canvas' || Boolean(book.rental) || (paid && book.kind === 'standalone');
    studio.querySelector('.studio-pages').hidden = single;
    inverted.hidden = !page?.blackLight;
    draftStatus.textContent = '';
    ready = false;
    previous.hidden = next.hidden = pageNumber.hidden = single;
    pageNumber.textContent = `Page ${coloringPageNumber(book, index)}`;
    paper.hidden = !page;
    tools.hidden = !page;
    locked.hidden = Boolean(page);
    guides.setPage(null);
    if (tools.dataset.panel === 'guides') showToolPanel('palette');
    canvas.hidden = true;
    if (retry) retry.hidden = true;
    updateControls();
    if (!page) {
      get('studio-lock-title').textContent = 'The rest of ' + book.title;
      get('studio-back-to-page').textContent = 'Back to page ' + coloringPageNumber(book, session.page);
      if (document.activeElement === next) get('studio-unlock').focus();
      return;
    }
    if (previous.disabled && document.activeElement === previous) next.focus();

    status.textContent = 'Opening page…';
    status.hidden = false;
    canvas.setAttribute('aria-label', page.description);
    try {
      if (book.rental || paid) {
        const owner = getOwner();
        const image = await (paid ? getOfficialImage(owner, official) : getRentalImage(owner, page.id));
        if (request !== pageRequest || !owner || owner !== getOwner()) return;
        page.image = image;
      }
      const loaded = await engine.loadPage(page.image, page.fillBoundary, blankCanvas,
        isOfficialPage(session.bookId, target), page.blackLight, { allowMedia });
      if (request !== pageRequest || !loaded) return;
      if (draft) {
        const restored = await engine.restore(draft.drawing);
        if (request !== pageRequest || !restored) return;
        session.draftIds.set(target, { id: draft.id, revision: draft.revision });
        const metadata = { title: draft.title ?? '', tags: draft.tags ?? [] };
        session.details.set(target, metadata);
        session.savedDetails.set(target, metadata);
      }
      for (const select of mediumSelects) select.value = engine.medium;
      studio.style.setProperty('--studio-page-ratio', String(canvas.width / canvas.height));
      ready = true;
      canvas.hidden = false;
      guides.setPage(page.image);
      if (book.kind !== 'canvas' && !session.privateTrace && !session.privateUpload) onBookOpened(session.bookId);
      status.hidden = true;
      updateControls();
    } catch (error) {
      if (request !== pageRequest) return;
      status.textContent = book.rental && error.cause === 403
        ? 'Unlock this page in Explore → Black Light to keep coloring. Saved artwork stays in your Gallery.'
        : paid && error.cause === 403 ? 'Unlock this page to keep coloring. Saved artwork stays in your Gallery.'
        : draft ? 'This saved picture couldn’t load.' : 'This page couldn’t load.';
      if (retry) retry.hidden = Boolean(draft);
    }
  }

  function point(event) {
    const position = pagePosition(event, canvas);
    return {
      x: position.x * canvas.width,
      y: position.y * canvas.height,
      pressure: event.pointerType === 'pen' && event.pressure > 0 ? event.pressure : undefined,
    };
  }

  canvas.parentElement.addEventListener('pointerdown', event => {
    if (!colorPicking || !ready || writing || !event.isPrimary || event.button !== 0) return;
    const reference = canvas.parentElement.querySelector('.guide-reference');
    if (event.target !== canvas && event.target !== reference) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const location = pagePosition(event, canvas);
    const x = Math.floor(location.x * canvas.width);
    const y = Math.floor(location.y * canvas.height);
    if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) return;
    try {
      let context = canvas.getContext('2d');
      if (event.target === reference) {
        const source = document.createElement('canvas');
        source.width = canvas.width;
        source.height = canvas.height;
        context = source.getContext('2d');
        context.drawImage(reference, 0, 0, source.width, source.height);
      }
      const pixel = context.getImageData(x, y, 1, 1).data;
      const hex = '#' + [...pixel.slice(0, 3)].map(value => value.toString(16).padStart(2, '0')).join('');
      selectColor(hex);
      setColorPicking(false);
    } catch {
      status.textContent = 'Couldn’t pick this color. Try another spot.';
      status.hidden = false;
      setColorPicking(false);
    }
  }, true);

  canvas.addEventListener('pointerdown', event => {
    if (!ready || writing || activePointer !== undefined || !event.isPrimary || event.button !== 0) return;
    if (current.mode === 'fill') {
      const brush = current.foil ?? current.brush;
      if (event.pointerType !== 'touch') {
        if (engine.fill(point(event), current.color, brush)) markChanged();
        return;
      }
      // A second finger can still turn this tap into a pinch.
      pendingFill = { color: current.color, brush };
    } else if (!engine.startStroke(point(event), current.color, current.brush, current.mode, { rainbow: current.rainbow })) return;
    activeTouch = event.pointerType === 'touch';
    activePointer = event.pointerId;
    canvas.setPointerCapture(activePointer);
    updateControls();
  });
  canvas.addEventListener('pointermove', event => {
    if (event.pointerId !== activePointer || pendingFill) return;
    const samples = event.getCoalescedEvents?.() ?? [];
    for (const sample of samples.length ? samples : [event]) engine.moveStroke(point(sample));
  });
  canvas.addEventListener('pointerup', event => {
    if (event.pointerId === activePointer) {
      if (pendingFill) {
        const radius = Math.min(12, 3 * canvas.width / canvas.getBoundingClientRect().width);
        if (engine.fill(point(event), pendingFill.color, pendingFill.brush, radius)) markChanged();
      } else {
        engine.moveStroke(point(event));
      }
      finishStroke();
    }
  });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(type, event => {
      if (event.pointerId === activePointer) finishStroke(true);
    });
  }

  function openPage(target, draft, bookId = defaultBookId) {
    const book = collections[bookId];
    const official = officialOfferPage(bookId, target);
    if (!(book?.rental || (official && !official.free) ? book.pages[target] : ownedPages(book)[target])) throw new Error('This coloring page is unavailable.');
    const blank = collections[bookId].kind === 'canvas';
    // Originals share a white background but must never share a draft ID or ink.
    if (session && (session.bookId !== bookId || blank || book.rental)) {
      if (session.changed.size) {
        resume();
        requestExit({ target, draft, bookId });
        return;
      }
      resetSession();
    }
    if (!session) session = { bookId, page: target, privateUpload: bookId.startsWith('uploaded-'), draftIds: new Map(), details: new Map(), savedDetails: new Map(), changed: new Map() };
    if (blank) {
      session.previousTools = { mode: current.mode, brush: current.brush };
      fullScreen.setMode('draw');
      fullScreen.setBrush('watercolor');
      setRainbowInk(true);
    }
    if (!studio.open) studio.showModal();
    void showPage(target, draft);
    closeStudio.focus();
  }

  function activeProject() {
    if (session?.privateTrace || !session?.changed.size) return;
    const { bookId, changed, draftIds, details } = session;
    const page = changed.has(session.page) ? session.page : [...changed.keys()].at(-1);
    const image = collections[bookId].pages[page].image;
    const art = engine.preview(image);
    if (art) return { bookId, page, id: draftIds.get(page)?.id, revision: draftIds.get(page)?.revision, title: details.get(page)?.title, art };
  }

  function resume(page = session?.page) {
    if (!session || studio.open) return;
    studio.showModal();
    if (index !== page || !ready) void showPage(page);
    closeStudio.focus();
  }

  async function discardProject(item, remove) {
    const samePage = session && session.bookId === (item.bookId ?? defaultBookId) &&
      (session.draftIds.get(item.page)?.id === item.id || (!item.id && session.changed.has(item.page)));
    const activeSession = session;
    if (samePage && (writing || autosaving)) throw new Error('Still saving. Try again in a moment.');
    if (samePage) {
      writing = true;
      clearTimeout(autosaveTimer);
    }
    try {
      if (item.id) await remove();
      if (samePage && session === activeSession) {
        session.changed.delete(item.page);
        session.draftIds.delete(item.page);
        session.details.delete(item.page);
        session.savedDetails.delete(item.page);
        engine.forget(collections[session.bookId].pages[item.page].image);
        if (index === item.page) ready = false;
      }
    } finally {
      if (samePage && session === activeSession) { writing = false; scheduleAutosave(); }
    }
  }

  async function openDraft(draft, isCurrent = () => true) {
    const bookId = draft.bookId ?? defaultBookId;
    if (bookId.startsWith('uploaded-') && collections[bookId]?.uploadedOwner !== getOwner()) {
      const owner = getOwner(), request = uploadRequest;
      const page = await getUploadedPage(owner, bookId, {projectId: draft.id});
      if (!isCurrent()) return;
      if (!owner || owner !== getOwner() || request !== uploadRequest) throw new Error('Account changed.');
      registerUploadedPage(bookId, page, owner);
    }
    const sameBook = session?.bookId === bookId;
    const open = sameBook ? session.draftIds.get(draft.page) : null;
    if (open?.id === draft.id && (session.changed.has(draft.page) || open.revision === draft.revision)) {
      resume(draft.page);
    } else if (sameBook && session.changed.has(draft.page)) {
      // Replacing this page from a draft would overwrite the current edits.
      resume();
      requestExit({ target: draft.page, draft, bookId });
    } else {
      openPage(draft.page, draft, bookId);
    }
  }

  function showOffer(message) {
    offerMessage.textContent = message;
    offer.showModal();
  }

  function canPost() {
    return Boolean(getOwner() && session && !session.privateTrace && composer && !composer.saved);
  }

  function setComposerBusy(busy) {
    for (const button of [postClose, postEdit, draftSave, get('art-title-input'), get('art-tags-open'), get('post-allow-template')]) button.disabled = busy;
    get('art-tags').inert = busy;
  }

  function openComposer() {
    if (!ready || session?.privateTrace) return;
    const drawing = engine.snapshot();
    if (!drawing) return;
    showArtwork({ ...drawing, ...session.details.get(index), bookId: session.bookId, page: index, postId: crypto.randomUUID() }, false);
  }

  function showArtwork(item, saved, recolor) {
    composer = { ...item, saved, recolor };
    colorThis.hidden = !recolor;
    colorThis.disabled = false;
    const shared = get('post-template-option');
    shared.hidden = saved || !collections[item.bookId]?.colorableTemplate;
    get('post-allow-template').checked = true;
    if (!saved) postDialog.append(autosaveStatus);
    const book = collections[item.bookId ?? defaultBookId];
    const source = book?.pages[item.page];
    const credit = saved ? item : book?.original;
    composer.originalTitle = credit?.originalTitle;
    const creditBox = get('art-original-credit');
    creditBox.hidden = !credit?.originalTitle;
    creditBox.replaceChildren(...(credit?.originalTitle ? [artworkCredit(credit, saved ? authorUrl : undefined)] : []));
    get('art-title-label').textContent = credit?.originalTitle ? 'Version title' : 'Artwork title';
    get('art-title-input').placeholder = credit?.originalTitle ? 'Name your version' : 'Name your artwork';
    if (source?.width && source.height) postDialog.style.setProperty('--artwork-ratio', String(source.width / source.height));
    else postDialog.style.removeProperty('--artwork-ratio');
    postArt.src = item.art;
    const label = item.bookId === 'uploaded-page' ? 'Uploaded coloring page' : artworkLabel(item);
    postCaption.textContent = credit?.originalTitle || (saved && item.title ? item.title + ' · ' + label : label);
    postArt.alt = item.title || 'Artwork from ' + label;
    postDialog.classList.toggle('is-saved-artwork', saved);
    postClose.setAttribute('aria-label', saved ? 'Close artwork preview' : 'Back to drawing');
    draftSave.hidden = saved;
    postStatus.textContent = saved || getOwner() ? '' : 'Log in to post or save your progress.';
    details.load(item, !saved);
    setComposerBusy(false);
    updateControls();
    postDialog.showModal();
    postDialog.scrollTop = 0;
  }

  function hasChanges(page, drawing) {
    // An Undo, eraser, or reverted title can leave an edited page exactly as saved.
    const current = session.details.get(page);
    const saved = session.savedDetails.get(page);
    return (current?.title ?? '') !== (saved?.title ?? '')
      || JSON.stringify(current?.tags ?? []) !== JSON.stringify(saved?.tags ?? [])
      || engine.hasUnsavedDrawing(collections[session.bookId].pages[page].image, drawing);
  }

  function requestExit(destination) {
    if (writing || exitDialog.open) return;
    if (session?.privateTrace) {
      resetSession();
      onTraceFinish();
      return;
    }
    finishStroke();
    clearTimeout(autosaveTimer);
    pendingOpen = destination;
    if (autosaving) {
      // Wait for the server before offering to discard any remaining edits.
      writing = true;
      updateControls();
      return;
    }
    for (const page of session.changed.keys()) {
      if (!hasChanges(page)) session.changed.delete(page);
    }
    if (session.changed.size === 0) {
      finishSession();
      return;
    }
    if (!collections[session.bookId].rental && !officialOfferPage(session.bookId, index)
        && !ownedPages(collections[session.bookId])[index]) void showPage(session.page);
    exitStatus.textContent = !getOwner() ? 'Log in or create an account to save your progress.'
      : session.changed.size > 1 ? 'Save your edited pages or wipe the unsaved changes.' : '';
    updateControls();
    exitDialog.showModal();
  }

  function resetSession() {
    setColorPicking(false);
    fullScreen.leave(false);
    finishStroke();
    zoom.reset();
    guides.reset();
    palettes.reset();
    selectColor('#df554a', false);
    pageRequest += 1;
    ready = false;
    writing = false;
    autosaving = false;
    clearTimeout(autosaveTimer);
    showAutosaveStatus('');
    for (const feedback of [autosaveStatus, draftStatus, exitStatus, postStatus]) feedback.classList.remove('is-saving');
    details.close();
    composer = undefined;
    if (session?.previousTools) {
      fullScreen.setMode(session.previousTools.mode);
      fullScreen.setBrush(session.previousTools.brush);
    }
    const releaseTrace = session?.privateTrace && session.releaseTrace;
    const book = collections[session?.bookId];
    if (book?.rental) delete book.pages[0].image;
    else if (book?.official) {
      book.pages.forEach((page, index) => {
        if (officialOfferPage(session.bookId, index)?.free === false) delete page.image;
      });
    }
    if (session?.privateUpload) delete collections[session.bookId];
    session = undefined;
    delete collections[traceKey];
    pendingOpen = undefined;
    for (const dialog of [coverageDialog, exitDialog, postDialog, refreshDialog, offer, studio]) {
      if (dialog.open) dialog.close();
    }
    engine.reset();
    if (releaseTrace) {
      try { releaseTrace(); } catch { /* Still finish clearing studio state. */ }
    }
    share.hidden = directSave.hidden = false;
    get('trace-exports').hidden = true;
    draftStatus.textContent = '';
  }

  function finishSession() {
    const destination = pendingOpen;
    const bookId = session.bookId;
    resetSession();
    if (destination) openPage(destination.target, destination.draft, destination.bookId);
    else onFinish(bookId);
  }

  async function submit(kind, source) {
    const automatic = source === 'auto';
    const feedback = { auto: autosaveStatus, exit: exitStatus, studio: draftStatus, composer: postStatus, beforePost: postStatus }[source];
    const owner = getOwner();
    if (!session || session.privateTrace || writing || autosaving || (!automatic && source !== 'exit' && !ready)) return;
    if (kind === 'post' && (!postDialog.open || !canPost())) return;
    if (kind === 'post' && isOfficialPage(composer.bookId, composer.page)) {
      if (!Number.isInteger(composer.coverage)) {
        feedback.textContent = 'Reopen the drawing and try posting again.';
        return;
      }
      if (composer.coverage < 90) {
        coverageDialog.showModal();
        return;
      }
    }
    const active = session;
    if (!owner) {
      if (kind === 'draft') {
        onGuestSave(() => {
          if (active !== session || !getOwner()) return;
          if (collections[active.bookId].kind !== 'canvas') onBookOpened(active.bookId);
          void submit(kind, source);
        });
      } else {
        feedback.textContent = 'Log in to post your artwork.';
      }
      return;
    }
    if (kind === 'post' && composer.originalTitle && !details.value().title) {
      feedback.textContent = 'Give your version a title before posting.';
      get('art-title-input').focus();
      return;
    }
    const needsSourceDraft = active.privateUpload && !active.draftIds.get(index)?.revision;
    if (kind === 'post' && (active.changed.size || needsSourceDraft)) {
      // Publication returns to Home. Keep editable layers saved before letting another page open.
      const preview = composer;
      const saved = await submit('draft', 'beforePost');
      if (!saved || session !== active || composer !== preview || !postDialog.open || owner !== getOwner()) return;
      if (active.changed.size) {
        feedback.textContent = 'Your drawing changed while saving. Please try posting again.';
        return;
      }
    }
    clearTimeout(autosaveTimer);
    showAutosaveStatus('');
    draftStatus.textContent = '';
    const revisions = new Map(active.changed);
    const pages = automatic || source === 'exit' || source === 'beforePost' ? [...revisions.keys()] : [index];
    if (source === 'beforePost' && !pages.includes(index) && needsSourceDraft) pages.push(index);
    autosaving = automatic;
    writing = !automatic;
    updateControls();
    if (!automatic) setComposerBusy(true);
    feedback.classList.add('is-saving');
    feedback.textContent = kind === 'draft' ? 'Saving…' : 'Posting…';
    let succeeded = false;
    try {
      const items = [];
      for (const page of pages) {
        const drawing = source === 'composer' ? composer : engine.snapshot(collections[active.bookId].pages[page].image);
        if (!drawing) throw new Error('The artwork is unavailable.');
        if (automatic && !hasChanges(page, drawing)) {
          active.changed.delete(page);
          continue;
        }
        const item = { kind, bookId: active.bookId, page, art: drawing.art, ...active.details.get(page) };
        if (isOfficialPage(active.bookId, page)) item.coverage = drawing.coverage;
        if (kind === 'draft') {
          if (!active.draftIds.has(page)) active.draftIds.set(page, { id: crypto.randomUUID() });
          Object.assign(item, active.draftIds.get(page));
          item.drawing = {
            ink: drawing.ink, fills: drawing.fills,
            ...(drawing.medium && { medium: drawing.medium }),
          };
        } else {
          item.id = composer.postId;
          if (active.privateUpload) item.sourceDraftId = active.draftIds.get(page)?.id;
        }
        items.push(item);
      }
      if (!items.length) {
        feedback.textContent = '';
        return;
      }
      const shareOriginal = kind === 'post' && !get('post-template-option').hidden && get('post-allow-template').checked;
      const saved = await saveArtworks(owner, items, shareOriginal);
      if (active !== session || owner !== getOwner()) return;
      succeeded = true;
      if (kind === 'draft') {
        for (const record of saved) {
          active.draftIds.set(record.page, { id: record.id, revision: record.revision });
          const sent = items.find(item => item.page === record.page);
          engine.markDrawingSaved(collections[active.bookId].pages[record.page].image, sent.drawing);
          active.savedDetails.set(record.page, { title: sent.title, tags: sent.tags });
          if (active.changed.get(record.page) === revisions.get(record.page)) active.changed.delete(record.page);
        }
        const forked = saved.some(record => record.forked);
        const separateCopy = 'Saved a separate version. This picture was also edited on another device.';
        if (automatic) {
          if (forked) showAutosaveStatus(separateCopy, 6000);
          else if (active.changed.size) showAutosaveStatus('');
          else showAutosaveStatus('Saved', 1600);
        } else {
          feedback.textContent = forked ? separateCopy : 'Progress saved to your account.';
        }
      } else {
        postDialog.close();
        studio.close();
      }
      // Profile fetches fresh artwork when opened. Avoid downloading every
      // thumbnail after each pause while Draw is still covering the gallery.
      if (!automatic || !studio.open) onArtworkSaved(kind);
      if (source === 'exit') finishSession();
    } catch {
      if (active !== session || owner !== getOwner()) return;
      if (automatic) {
        showAutosaveStatus('Couldn’t save. Try Save progress.', 6000);
        draftStatus.textContent = 'Your progress couldn’t be saved. Try again.';
      } else {
        feedback.textContent = kind === 'draft' ? 'Your progress couldn’t be saved. Try again.' : 'This post couldn’t be saved. Try again.';
      }
    } finally {
      if (active === session) {
        feedback.classList.remove('is-saving');
        const waitingToExit = autosaving && writing;
        autosaving = false;
        writing = false;
        if (!automatic) setComposerBusy(false);
        updateControls();
        if (waitingToExit) requestExit(pendingOpen);
        else if (succeeded || [...active.changed].some(([page, edit]) => edit !== revisions.get(page))) scheduleAutosave();
      }
    }
    return succeeded;
  }

  for (const choice of document.querySelectorAll('[data-draw-page]')) {
    choice.addEventListener('click', () => openPage(Number(choice.dataset.drawPage), undefined, choice.dataset.bookId));
  }
  for (const select of mediumSelects) {
    select.addEventListener('change', () => {
      if (ready && !writing && engine.setMedium(select.value) &&
          (autosaving || engine.hasUnsavedDrawing(collections[session.bookId].pages[index].image))) markChanged();
      for (const other of mediumSelects) other.value = engine.medium;
    });
  }
  for (const control of mediumControls) {
    control.querySelector('a').addEventListener('click', event => {
      event.preventDefault();
      if (writing || !onMediumPacks) return;
      finishStroke();
      autosave();
      fullScreen.leave(false);
      studio.close();
      onMediumPacks(session.bookId);
    });
  }
  closeStudio.addEventListener('click', () => requestExit());
  studio.addEventListener('cancel', event => {
    event.preventDefault();
    if (fullScreen.isActive()) fullScreen.leave();
    else requestExit();
  });
  home.addEventListener('click', () => {
    if (session?.privateTrace) { resetSession(); onHome(); return; }
    finishStroke();
    autosave();
    zoom.reset();
    studio.close();
    onHome();
  });
  exitCancel.addEventListener('click', () => exitDialog.close());
  exitDialog.addEventListener('close', scheduleAutosave);
  window.addEventListener('online', scheduleAutosave);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) autosave();
  });
  exitDialog.addEventListener('cancel', event => {
    if (writing) event.preventDefault();
  });
  exitSave.addEventListener('click', () => { void submit('draft', 'exit'); });
  exitWipe.addEventListener('click', finishSession);
  toolsToggle.addEventListener('click', () => {
    showToolPanel(tools.dataset.panel, toolsToggle.getAttribute('aria-expanded') !== 'true');
  });
  studio.addEventListener('close', () => {
    setColorPicking(false);
    showToolPanel('palette');
  });
  directSave.addEventListener('click', () => { void submit('draft', 'studio'); });
  function turnPage(target) {
    const current = session;
    const source = officialOfferPage(current.bookId, target);
    if (source && !source.free && onPageOffer) {
      onPageOffer(current.bookId, target, () => session === current && studio.open);
    } else void showPage(target);
  }
  previous.addEventListener('click', () => { if (index > 0) turnPage(index - 1); });
  next.addEventListener('click', () => { if (!next.disabled) turnPage(index + 1); });
  function undoLastEdit() {
    if (ready && !writing && activePointer === undefined && engine.undo()) markChanged();
  }
  undo.addEventListener('click', undoLastEdit);
  fullScreenUndo.addEventListener('click', undoLastEdit);
  inverted.addEventListener('click', () => {
    if (inverted.hidden || inverted.disabled) return;
    setColorPicking(false);
    guides.cancelPick();
    if (engine.toggleInverted()) markChanged();
  });
  const washNote = get('studio-refresh-note');
  const defaultWashNote = washNote.textContent;
  refresh.addEventListener('click', () => {
    washNote.textContent = inverted.hidden ? defaultWashNote :
      'This clears only the ' + (engine.inverted ? 'black areas' : 'white lines') + '. Your other version stays safe.';
    refreshDialog.showModal();
  });
  get('studio-keep-color').addEventListener('click', () => refreshDialog.close());
  get('studio-clear-color').addEventListener('click', () => {
    if (ready) {
      engine.clear();
      markChanged();
    }
    refreshDialog.close();
  });
  async function exportTrace(print) {
    if (!session?.privateTrace || !ready || writing) return;
    try {
      const art = engine.snapshot()?.art;
      if (!art) throw new Error('No picture');
      if (print) await printLocalTrace(art, draftStatus);
      else downloadLocalTrace(art);
    } catch { draftStatus.textContent = 'Could not export this picture. Please try again.'; }
  }
  get('trace-print').addEventListener('click', () => { void exportTrace(true); });
  get('trace-download').addEventListener('click', () => { void exportTrace(false); });
  share.addEventListener('click', openComposer);
  colorThis.addEventListener('click', async () => {
    const active = composer;
    if (!active?.recolor || colorThis.disabled) return;
    const isCurrent = () => composer === active && postDialog.open;
    colorThis.disabled = true;
    postStatus.textContent = '';
    try {
      await active.recolor(isCurrent);
      if (isCurrent() && (active.ownOriginalId || active.owner === getOwner())) postDialog.close();
    } catch {
      if (isCurrent()) postStatus.textContent = 'This coloring page couldn’t open. Refresh Home and try again.';
    } finally {
      if (isCurrent()) colorThis.disabled = false;
    }
  });
  postClose.addEventListener('click', () => postDialog.close());
  postDialog.addEventListener('cancel', event => {
    if (postClose.disabled) event.preventDefault();
  });
  postDialog.addEventListener('close', () => {
    if (postDialog.open) return;
    studioLayout.prepend(autosaveStatus);
    composer = undefined;
    details.close();
    details.load({}, false);
    postCaption.textContent = '';
    postArt.removeAttribute('src');
  });
  postEdit.addEventListener('click', () => { postStatus.textContent = 'Coming soon.'; });
  postSend.addEventListener('click', () => { void submit('post', 'composer'); });
  draftSave.addEventListener('click', () => { void submit('draft', 'composer'); });
  retry?.addEventListener('click', () => { void showPage(index); });
  get('studio-back-to-page').addEventListener('click', () => {
    void showPage(session.page);
    next.focus();
  });
  get('studio-unlock').addEventListener('click', () => showOffer('Unlocking the full ' + collections[session.bookId].title + ' book is coming soon.'));

  get('book-offer-close').addEventListener('click', () => offer.close());

  function registerUploadedPage(bookId, source, owner) {
    const { image, width, height } = source;
    if (typeof image !== 'string' || !image.startsWith('data:image/png;base64,') ||
        !Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width > 1400 || height > 1400) throw new Error('Invalid page.');
    const title = source.original_title || source.color_this_title || (source.color_this_post ? 'Saved coloring page' : 'My uploaded coloring page');
    const original = {
      originalTitle: source.original_title, originalAuthorName: source.original_author_name,
      originalOwner: source.original_owner_id ? 'supabase:' + source.original_owner_id : undefined,
      originalAuthorColor: source.original_author_color, originalAuthorSubscriber: source.original_author_subscriber === true,
      isRemix: source.is_remix === true,
    };
    collections[bookId] = { kind: 'standalone', title, original, uploadedOwner: owner,
      colorableTemplate: source.colorable_template === true, lockedPreview: false,
      pages: [{ image, fillBoundary: image, width, height, alwaysFree: true,
        title, description: title, private_only: true }] };
  }

  async function openUploaded({page, isCurrent = () => true} = {}) {
    const owner = getOwner(), request = ++uploadRequest;
    const currentUpload = () => owner === getOwner() && request === uploadRequest && isCurrent();
    if (!currentUpload()) return false;
    if (writing || autosaving || session?.changed.size) throw new Error('Save or close your current drawing first.');
    const { id, image, width, height, title, colorableTemplate } = page;
    const bookId = 'uploaded-' + id;
    let firstDraft;
    if (owner) {
      // Persist the unpainted source and an empty, independently editable draft together.
      // Retrying the same preview reuses both IDs, even after a lost response.
      const layers = document.createElement('canvas');
      layers.width = width;
      layers.height = height;
      const clear = layers.toDataURL('image/png');
      const draft = { id, kind: 'draft', bookId, page: 0, art: image, title: '', tags: [], drawing: { ink: clear, fills: clear } };
      [firstDraft] = await saveUploadedPage(owner, page, draft);
      if (!currentUpload()) return false;
      if (!firstDraft?.id || !Number.isInteger(firstDraft.revision)) throw new Error('Couldn’t confirm your page was saved. Try again.');
      onArtworkSaved('draft');
    }
    if (writing || autosaving || session?.changed.size) throw new Error('Save or close your current drawing first.');
    if (session) resetSession();
    registerUploadedPage(bookId, { image, width, height, original_title: title, original_author_name: owner ? 'you' : undefined,
      colorable_template: colorableTemplate }, owner);
    session = { bookId, page: 0, privateUpload: true, privateTrace: !owner,
      draftIds: new Map(), details: new Map(), savedDetails: new Map(), changed: new Map() };
    // A retry can find a first draft already edited on a different device. Open a fresh version in that case.
    if (firstDraft?.revision === 1) session.draftIds.set(0, { id: firstDraft.id, revision: firstDraft.revision });
    const active = session;
    try {
      studio.showModal();
      await showPage(0);
      if (active !== session || !ready || !currentUpload()) throw new Error('This page could not open.');
      closeStudio.focus();
      return true;
    } catch (error) { if (session === active) resetSession(); throw error; }
  }

  function clearPrivateUploads() {
    uploadRequest++;
    for (const bookId of Object.keys(collections)) if (bookId.startsWith('uploaded-')) delete collections[bookId];
  }

  return {
    openUploaded,
    clearPrivateUploads,
    async prepareUpdate() {
      if (writing || autosaving || activePointer !== undefined) {
        return 'Finish drawing and let it save, then try the update again.';
      }
      if (canAutosave()) await submit('draft', 'auto');
      if (session?.changed.size || writing || autosaving || activePointer !== undefined) {
        return 'Save or download your current drawing before updating.';
      }
      return null;
    },
    async openLibraryPage(bookId, {fromColorThis = false, isCurrent = () => true} = {}) {
      const owner = getOwner();
      if (!owner) throw new Error('Log in to open this page.');
      const page = await getUploadedPage(owner, bookId, {fromColorThis});
      if (!isCurrent()) return;
      if (owner !== getOwner()) throw new Error('Account changed.');
      if (writing || autosaving || session?.changed.size) throw new Error('Save or close your current drawing first.');
      if (session) resetSession();
      registerUploadedPage(bookId, page, owner);
      openPage(0, undefined, bookId);
    },
    openTrace({ image, width, height, release } = {}) {
      // Only a local, already-traced PNG can enter this private session.
      if (writing || autosaving || (session && session.changed.size) || typeof image !== 'string' ||
          image.length > 16000000 || !image.startsWith('data:image/png;base64,') ||
          !Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 ||
          width > 1400 || height > 1400 || typeof release !== 'function') return false;
      if (session) resetSession();
      collections[traceKey] = { kind: 'standalone', title: 'My traced page', lockedPreview: false,
        pages: [{ image, fillBoundary: image, width, height, alwaysFree: true, title: 'My traced page',
          description: 'Your private traced coloring page', origin: 'trace', private_only: true }] };
      session = { bookId: traceKey, page: 0, privateTrace: true, releaseTrace: release,
        draftIds: new Map(), details: new Map(), savedDetails: new Map(), changed: new Map() };
      try {
        studio.showModal();
        void showPage(0);
        closeStudio.focus();
        return true;
      } catch (error) { resetSession(); throw error; }
    },
    openOwnedPage: ({ bookId, index }) => openPage(index, undefined, bookId),
    openDraft,
    openSaved: item => showArtwork(item, true),
    openPublished: (item, recolor) => showArtwork({ ...item, title: item.postCaption, tags: item.postTags }, true, recolor),
    resume,
    activeProject,
    discardProject,
    close() { resetSession(); clearPrivateUploads(); },
  };
}
