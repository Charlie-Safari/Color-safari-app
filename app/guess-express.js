import { isChildTier, isTeenOrAdultTier } from './age-tiers.js';
import { markNib } from './materials.js';
import { createRainbowStroke, markRainbowNib } from './rainbow-stroke.js';

const colors = {
  ink: '#232039', cherry: '#dd3655', amber: '#ef920c',
  fern: '#278555', ocean: '#216bd1', violet: '#8b42c8', neon: '#d33fff',
};
const brushStyles = {
  pencil: { width: .70, opacity: .76 },
  paint: { width: 1.65, opacity: .98 },
  watercolor: { width: 2.5, opacity: .26 },
  pen: { width: 1, opacity: 1 },
  crayon: { width: 1.45, opacity: .76 },
  eraser: { width: 2.6, opacity: 1 },
};
const lobbyDifficultyByAgeTier = new Map([
  ['kinder', 'easy'],
  ['explorer', 'medium'],
  ['adventurer', 'hard'],
  ['seeker', 'advanced'],
  ['guide', 'ultimate'],
]);
const entryActions = ['open_lobby', 'join_open', 'join_locked', 'join_random'];
const matchActions = ['rematch', 'find_adventure', 'leave'];
const guessFeedback = new Map([
  ['flagged', 'That type of language can get your account suspended.'],
  ['blocked', 'That message was blocked. Please keep it friendly.'],
  ['contact', 'Keep contact details, links, and social handles out of guesses.'],
  ['empty', 'Enter a guess.'],
  ['too_long', 'Keep guesses to 60 characters.'],
  ['wait', 'Give the last guess a moment.'],
  ['miss', 'Try another guess.'],
  ['private_miss', 'Try another guess. Only game words appear on the shared board.'],
]);

export function createGuessExpress({ panel, request, onBack, onLogin }) {
  const ui = Object.fromEntries([...panel.querySelectorAll('[data-guess]')]
    .map(element => [element.dataset.guess, element]));
  const difficultyLabels = new Map([...ui.difficulty.options].map(option => [option.value, option.textContent.trim()]));
  const lobbyDetails = (difficulty, count) => {
    const label = difficultyLabels.get(difficulty) ?? difficultyLabels.get('easy');
    return label + ' · ' + count + '/2 players';
  };
  const swatches = [...panel.querySelectorAll('[data-ink]')];
  const neon = swatches.find(button => button.dataset.ink === 'neon');
  const materialButtons = [...panel.querySelectorAll('[data-guess-brush]')];
  const canvas = ui.canvas;
  const context = canvas.getContext('2d');
  let artist, code, state, inFlight, stroke;
  let visible = false;
  let lobbies;
  let lobbyButtons = [];
  let commands = [];
  let marks = [];
  let seq = 0;
  let deadline = 0;
  let pigment = 'ink';
  let material = 'pen';
  let rainbowInk = true;
  let blackLight = false;
  let daylightTools, lightNoteTimer;
  let nextInkAt = 0;
  let syncTimer, clockTimer, bubbleTimer, bubbleSeq;

  function remember(room) {
    code = room;
    try {
      if (!artist) return;
      const key = 'safari:guess-express:' + artist.id;
      if (room) sessionStorage.setItem(key, room);
      else sessionStorage.removeItem(key);
    } catch {
      // The current room still works if browser storage is unavailable.
    }
  }

  function message(text = '') {
    if (ui.status.textContent !== text) ui.status.textContent = text;
  }

  function showGuessFeedback(result) {
    ui.flag.hidden = result !== 'flagged';
    ui.feedback.textContent = guessFeedback.get(result) ?? '';
  }

  function selectPigment(value) {
    pigment = value;
    for (const button of swatches) {
      button.setAttribute('aria-pressed', String(button.dataset.ink === pigment));
    }
  }

  function showBrushSelection() {
    for (const button of materialButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.guessBrush === material));
    }
    ui.rainbow.disabled = material === 'eraser';
    ui.rainbow.setAttribute('aria-pressed', String(rainbowInk && material !== 'eraser'));
  }

  function hideLightNote() {
    clearTimeout(lightNoteTimer);
    ui['light-note'].hidden = true;
  }

  function resetDrawingTools() {
    hideLightNote();
    daylightTools = undefined;
    selectPigment('ink');
    material = 'pen';
    rainbowInk = true;
    showBrushSelection();
  }

  function syncLighting(enabled) {
    if (enabled === blackLight) return;
    blackLight = enabled;
    ui.board.classList.toggle('is-black-light', enabled);
    ui.light.setAttribute('aria-checked', String(enabled));
    const ink = swatches.find(button => button.dataset.ink === 'ink');
    ink.style.setProperty('--swatch', enabled ? '#fff' : colors.ink);
    ink.setAttribute('aria-label', enabled ? 'Ink white' : 'Ink black');

    if (enabled && state?.drawing && state.neon) {
      daylightTools = { pigment, material, rainbowInk };
      if (material === 'eraser') material = 'pen';
      selectPigment('neon');
      rainbowInk = true;
    } else if (!enabled && daylightTools) {
      selectPigment(daylightTools.pigment);
      material = daylightTools.material;
      rainbowInk = daylightTools.rainbowInk;
      daylightTools = undefined;
    }
    showBrushSelection();
  }

  function resetLobbyDifficulty() {
    const ageTier = artist?.app_metadata?.signup_age_tier;
    ui.difficulty.value = lobbyDifficultyByAgeTier.get(ageTier) ?? 'easy';
  }

  function setArtist(user) {
    visit(false);
    inFlight?.controller.abort();
    inFlight = null;
    artist = user;
    code = undefined;
    state = undefined;
    commands = [];
    stroke = undefined;
    marks = [];
    seq = 0;
    clearBubble();
    hideDefinition();
    resetDrawingTools();
    redraw();
    ui.answer.value = '';
    showGuessFeedback();
    ui.code.value = '';
    resetLobbyDifficulty();
    lobbies = undefined;
    renderLobbies();
    if (user) {
      try { code = sessionStorage.getItem('safari:guess-express:' + user.id) || undefined; }
      catch { /* Browser storage is optional. */ }
    }
    message();
    updateControls();
    render();
  }

  function visit(open) {
    if (visible === open) return;
    if (open) {
      visible = true;
      render();
      clockTimer = setInterval(showClock, 100);
      schedule(0);
    } else {
      finishStroke();
      visible = false;
      clearTimeout(syncTimer);
      clearInterval(clockTimer);
      hideLightNote();
      clearBubble();
      hideDefinition();
    }
  }

  function hideDefinition() {
    ui['definition-popup'].hidden = true;
    ui['definition-text'].textContent = '';
    ui.definition.setAttribute('aria-expanded', 'false');
  }

  function closeDefinition() {
    hideDefinition();
    ui.definition.focus({ preventScroll: true });
  }

  function showDefinition(data) {
    if (!canDraw() || data.code !== code || data.round !== state.round || state.difficulty !== 'hard') return;
    ui['definition-popup'].hidden = false;
    ui['definition-text'].textContent = data.definition;
    ui.definition.setAttribute('aria-expanded', 'true');
    ui['definition-close'].focus({ preventScroll: true });
  }

  function clearBubble() {
    clearTimeout(bubbleTimer);
    ui.bubble.hidden = true;
    ui.bubble.textContent = '';
    bubbleSeq = undefined;
  }

  function showBubble(guess) {
    if (!guess || guess.seq === bubbleSeq) return;
    clearBubble();
    bubbleSeq = guess.seq;
    ui.bubble.textContent = guess.correct ? guess.word + ' ✓' : guess.word || 'New guess';
    ui.bubble.classList.toggle('is-correct', guess.correct);
    ui.bubble.hidden = false;
    bubbleTimer = setTimeout(() => { ui.bubble.hidden = true; }, 2700);
  }

  function showClock() {
    if (state?.phase !== 'drawing') return;
    const seconds = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
    const displayed = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    write(ui.countdown, displayed);
    ui.clock.classList.toggle('is-low', seconds <= 10);
  }

  function write(element, text) {
    if (element.textContent !== text) element.textContent = text;
  }

  function canPlayOnline() {
    const ageTier = artist?.app_metadata?.signup_age_tier;
    return Boolean(request && !artist?.is_anonymous && (isTeenOrAdultTier(ageTier)
      || (isChildTier(ageTier) && artist.app_metadata.guess_express_parent_permission === true)));
  }

  function renderLobbies() {
    const focusedLobby = document.activeElement?.dataset.lobbyId;
    lobbyButtons = [];
    const rows = (lobbies ?? []).map(lobby => {
      const row = document.createElement('li');
      const details = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = lobby.title;
      const count = document.createElement('span');
      count.textContent = lobbyDetails(lobby.difficulty, 1);
      details.append(title, count);
      const join = document.createElement('button');
      join.className = 'secondary';
      join.type = 'button';
      join.textContent = lobby.yours ? 'Resume' : 'Join';
      join.setAttribute('aria-label', join.textContent + ' ' + lobby.title + ' lobby');
      join.dataset.lobbyId = lobby.id;
      join.addEventListener('click', () => submit('join_open', { code: lobby.id }));
      row.append(details, join);
      lobbyButtons.push(join);
      return row;
    });
    ui['lobby-list'].replaceChildren(...rows);
    ui['lobby-empty'].hidden = rows.length > 0;
    write(ui['lobby-empty'], lobbies ? 'No open lobbies yet. Create one to get started.' : 'Looking for open lobbies…');
    if (focusedLobby && visible) {
      const button = lobbyButtons.find(candidate => candidate.dataset.lobbyId === focusedLobby);
      (button ?? ui.create).focus({ preventScroll: true });
    }
    updateControls();
  }

  function renderHints(canGuess) {
    const hasHints = canGuess && Number.isInteger(state.hints_used);
    ui.hints.hidden = !hasHints;
    if (!hasHints) return;
    const score = state.hints_used & 2 ? 0.5 : state.hints_used & 1 ? 1 : 2;
    const showHint = (element, value) => {
      element.hidden = !value;
      write(element, value ?? '');
    };
    showHint(ui['hint-letters'], state.hint_letters);
    showHint(ui['hint-word'], state.hint_word);
    write(ui['hint-score'], score + (score === 1 ? ' point available' : ' points available'));
  }

  function render() {
    const eligible = canPlayOnline();
    const lobby = !code || !state;
    ui.lobby.hidden = !lobby;
    ui['lobby-actions'].hidden = !eligible || Boolean(code);
    ui['open-lobbies'].hidden = !eligible || Boolean(code);
    ui.access.hidden = eligible && !code;
    ui.login.hidden = eligible || Boolean(artist);
    write(ui.access, !request ? 'Online play is unavailable right now.'
      : !artist ? 'Log in to start or join a lobby.'
      : eligible ? 'Reopening your lobby…'
      : isChildTier(artist.app_metadata?.signup_age_tier)
        ? 'Kinder and Explorer online play requires verified permission from a grown-up.'
        : 'Online play requires a Color Safari account with a confirmed age group.');
    ui.room.hidden = lobby;
    ui.clock.hidden = state?.phase !== 'drawing';
    if (lobby) return;

    const { phase, round, drawing, prompt, match_over: matchOver, next_drawer: nextDrawer } = state;
    const matchTurn = round ? (round - 1) % 6 + 1 : 1;
    const roundNumber = Math.ceil(matchTurn / 2);
    const turnInRound = matchTurn % 2 || 2;
    const playing = phase === 'drawing';
    const canDraw = playing && drawing;
    const canGuess = playing && !drawing;
    const answered = phase === 'solved';
    const waiting = phase === 'waiting';
    const locked = state.lobby_mode === 'locked' || state.lobby_mode === 'legacy';
    const canLock = waiting && state.host;
    ui['room-identity'].hidden = !waiting && phase !== 'ready';
    write(ui['room-title'], state.lobby_title ?? 'Lobby');
    write(ui['room-count'], lobbyDetails(state.difficulty, waiting ? 1 : 2));
    ui.lock.hidden = !canLock;
    ui.lock.setAttribute('aria-checked', String(locked));
    ui.invite.hidden = !canLock || !state.lobby_pin;
    write(ui['invite-code'], state.lobby_pin ?? '');
    ui.generate.hidden = !canLock || state.lobby_mode !== 'legacy';
    write(ui['your-score'], String(state.your_score));
    write(ui['their-score'], String(state.their_score));
    ui.board.hidden = round === 0;
    ui.board.classList.toggle('is-drawing', canDraw);
    ui.tools.hidden = !canDraw;
    ui.definition.hidden = !canDraw || state.difficulty !== 'hard';
    if (ui.definition.hidden && !ui['definition-popup'].hidden) hideDefinition();
    ui.entry.hidden = !canGuess;
    renderHints(canGuess);
    ui.brushes.hidden = !state.brush_tools;
    ui['light-control'].hidden = !state.black_light_tools;
    if (!canDraw || state.neon) hideLightNote();
    neon.hidden = !state.neon;
    if (!state.neon && pigment === 'neon') selectPigment('ink');
    ui.start.hidden = waiting || playing || matchOver || !nextDrawer;
    ui['match-actions'].hidden = !matchOver;
    ui.rematch.hidden = Boolean(state.partnerLeft);
    write(ui.start, round === 0 ? 'Start round' : turnInRound === 2 ? 'Start next round' : 'Start next turn');
    write(ui['round-number'], waiting ? '' : 'Round ' + roundNumber);
    const yourTurn = phase === 'ready' ? nextDrawer : drawing;
    const turnName = state.drawer_name === 'Safari artist' && yourTurn
      ? artist?.user_metadata?.username : state.drawer_name;
    write(ui['turn-name'], waiting || matchOver ? ''
      : turnName ? turnName + '’s Turn' : yourTurn ? 'Your Turn' : 'Partner’s Turn');
    if (phase === 'waiting') {
      write(ui['round-title'], 'Waiting for your partner');
      const instructions = state.lobby_mode === 'legacy' ? 'Generate a new code to invite someone.'
        : locked ? 'Only a player with your lobby code can join.'
        : 'Your lobby appears in Open lobbies.';
      write(ui['round-note'], instructions);
    } else if (phase === 'ready') {
      write(ui['round-title'], nextDrawer ? 'You’re drawing first' : 'You’re guessing first');
      write(ui['round-note'], nextDrawer ? 'The clock starts when you’re ready.' : 'Your partner will start the round.');
    } else if (playing) {
      write(ui['round-title'], drawing ? 'Draw: ' + prompt : 'What are they drawing?');
      write(ui['round-note'], drawing ? 'Keep letters and numbers off the canvas.'
        : state.vocabulary_only ? 'Only game words appear on the shared board.' : 'Type as many guesses as you need.');
    } else {
      const answer = answered ? 'Correct! ' + prompt + '.' : 'Time’s up! It was ' + prompt + '.';
      if (matchOver) {
        const difference = state.your_score - state.their_score;
        write(ui['round-title'], difference > 0 ? 'You win!' : difference < 0 ? 'Your partner wins!' : 'It’s a tie!');
        write(ui['round-note'], answer);
      } else {
        write(ui['round-title'], answer);
        write(ui['round-note'], nextDrawer ? 'Your turn to draw.' : 'Your partner draws next.');
      }
    }
    showClock();
    updateDrawingControls();
  }

  function applyState(next, action) {
    if (next.phase === 'closed') {
      if (state?.match_over && ['state', 'rematch'].includes(action)) {
        state.partnerLeft = true;
        render();
        message('Your partner left the lobby.');
        if (visible) ui['find-adventure'].focus({ preventScroll: true });
        return;
      }
      leaveLocally();
      message(action === 'leave' ? 'You left the lobby.' : 'Your partner left the lobby.');
      if (visible) ui.create.focus();
      return;
    }
    const newRound = next.round !== state?.round || next.code !== code;
    const roundStarted = next.phase === 'drawing' && (newRound || state?.phase !== 'drawing');
    const presentResult = next.match_over && !state?.match_over;
    const presentStart = !next.match_over && next.next_drawer && ['ready', 'solved', 'timeout'].includes(next.phase)
      && (newRound || state?.phase !== next.phase);
    remember(next.code);
    deadline = performance.now() + next.remaining_ms;
    if (newRound) {
      marks = [];
      seq = 0;
      clearBubble();
      hideDefinition();
      ui.answer.value = '';
      showGuessFeedback();
      if (action === 'state') commands = commands.filter(command => ['leave', 'find_adventure'].includes(command.action));
    }
    state = next;
    if (newRound) {
      syncLighting(false);
      resetDrawingTools();
    }
    if (newRound || state.phase !== 'drawing') {
      const pointer = stroke?.pointer;
      stroke = undefined;
      if (pointer !== undefined && canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
      commands = commands.filter(command => command.action !== 'ink');
    }
    if (next.ink.length) {
      marks.push(...next.ink);
      seq = next.ink.at(-1).seq;
    }
    if (newRound || next.ink.length || action === 'ink' || state.phase !== 'drawing') redraw();
    if (visible) showBubble(next.guess);
    render();
    if (action === 'guess') showGuessFeedback(next.result);
    if (action !== 'state' && action !== 'ink') message();
    if (visible && document.hasFocus()) {
      if (action === 'open_lobby' && next.phase === 'waiting') {
        ui['round-title'].focus({ preventScroll: true });
      } else if (roundStarted) {
        ui['round-title'].focus({ preventScroll: true });
        ui.round.scrollIntoView({ block: 'start', behavior: 'instant' });
      } else if (presentResult) ui.rematch.focus({ preventScroll: true });
      else if (presentStart) ui.start.focus({ preventScroll: true });
    }
  }

  function leaveLocally() {
    remember(undefined);
    resetLobbyDifficulty();
    showGuessFeedback();
    state = undefined;
    stroke = undefined;
    marks = [];
    seq = 0;
    commands = [];
    resetDrawingTools();
    clearBubble();
    hideDefinition();
    redraw();
    lobbies = undefined;
    renderLobbies();
    render();
  }

  function schedule(delay) {
    clearTimeout(syncTimer);
    if (!visible || inFlight || !canPlayOnline() || (state?.partnerLeft && !commands.length)) return;
    syncTimer = setTimeout(run, delay);
  }

  function push(action, args = {}) {
    commands.push({ action, args, round: state?.round });
    schedule(0);
  }

  async function run() {
    if (!visible || inFlight) return;
    if (stroke && stroke.points.length && performance.now() >= nextInkAt) flushStroke();
    const command = commands.shift();
    const action = command?.action ?? (code ? 'state' : 'lobby_list');
    const args = { code, round: command?.round ?? state?.round, since: seq, ...command?.args };
    const controller = new AbortController();
    const flight = { controller, action, ink: action === 'ink' ? args : null };
    inFlight = flight;
    const timeout = setTimeout(() => controller.abort(), 8000);
    let failed = false;
    try {
      const { data, error } = await request(action, args, controller.signal);
      if (inFlight !== flight) return;
      if (error || !data) throw new Error('Request failed');
      if (data.error) {
        if (data.gone && code && !entryActions.includes(action)) leaveLocally();
        else if (action === 'ink') {
          flight.ink = null;
          redraw();
        }
        message(data.error);
      } else {
        if (['Reconnecting to the lobby…', 'Couldn’t reach Guess Express. Retrying…'].includes(ui.status.textContent)) message();
        if (data.no_open_lobby) {
          if (action === 'find_adventure') {
            leaveLocally();
            if (visible) ui.random.focus({ preventScroll: true });
            message('No open lobbies with another player right now.');
          } else message('No open lobbies to join right now.');
        } else if (action === 'definition') {
          showDefinition(data);
          message();
        } else if (action === 'lobby_list') {
          if (JSON.stringify(data.lobbies) !== JSON.stringify(lobbies)) {
            lobbies = data.lobbies;
            renderLobbies();
          }
        } else {
          applyState(data, action);
          if (action === 'guess' && data.result !== 'wait' && ui.answer.value.trim() === args.word) ui.answer.value = '';
        }
      }
    } catch {
      if (inFlight !== flight) return;
      failed = true;
      // The server can reconcile drawing retries and rediscover a seat claimed by a lost response.
      if (command && ['ink', 'hint', 'leave', 'join_random', 'rematch', 'find_adventure'].includes(command.action)) {
        commands.unshift(command);
      }
      message(code ? 'Reconnecting to the lobby…' : 'Couldn’t reach Guess Express. Retrying…');
    } finally {
      clearTimeout(timeout);
      if (inFlight === flight) {
        inFlight = null;
        updateControls();
        const drawingDelay = stroke && stroke.points.length > 1 ? Math.max(0, nextInkAt - performance.now()) : 330;
        if (failed) schedule(code ? 900 : 2400);
        else if (commands.length) schedule(0);
        else if (state?.phase === 'drawing') schedule(drawingDelay);
        else schedule(code ? 950 : 2300);
      }
    }
  }

  function updateControls() {
    const pending = new Set(commands.filter(command => command.action !== 'ink').map(command => command.action));
    if (inFlight) pending.add(inFlight.action);
    const entering = entryActions.some(action => pending.has(action));
    ui.create.disabled = ui.difficulty.disabled = ui.random.disabled = entering;
    ui.join.querySelector('button').disabled = entering;
    for (const button of lobbyButtons) button.disabled = entering;
    ui.lock.disabled = ui.generate.disabled = pending.has('set_lobby_lock') || pending.has('leave');
    ui.definition.disabled = pending.has('definition');
    ui.start.disabled = pending.has('start') || pending.has('leave');
    const choosing = matchActions.some(action => pending.has(action));
    ui.leave.disabled = ui.rematch.disabled = ui['find-adventure'].disabled = choosing;
    ui.entry.querySelector('button').disabled = pending.has('guess') || pending.has('leave');
    const hintBusy = pending.has('hint') || pending.has('guess') || pending.has('leave');
    ui['hint-one'].disabled = hintBusy || Boolean(state?.hints_used & 1);
    ui['hint-two'].disabled = hintBusy || Boolean(state?.hints_used & 2);
  }

  function submit(action, args) {
    const queued = [inFlight?.action, ...commands.map(command => command.action)];
    if (entryActions.includes(action) && (code || queued.some(candidate => entryActions.includes(candidate)))) return;
    if (queued.includes(action) || (matchActions.includes(action) && queued.some(candidate => matchActions.includes(candidate)))) return;
    push(action, args);
    updateControls();
  }

  function canDraw() {
    return visible && state?.phase === 'drawing' && state.drawing && performance.now() < deadline;
  }

  function point(event) {
    const bounds = canvas.getBoundingClientRect();
    const normalize = value => Math.max(0, Math.min(1000, Math.round(value * 1000)));
    return [normalize((event.clientX - bounds.left) / bounds.width), normalize((event.clientY - bounds.top) / bounds.height)];
  }

  function draw(mark) {
    const dots = mark.points;
    if (!dots?.length) return;
    const width = canvas.width / 1000;
    const height = canvas.height / 1000;
    const nib = mark.material ?? 'pen';
    const style = brushStyles[nib] ?? brushStyles.pen;
    const size = mark.size * style.width;

    context.save();
    context.lineCap = context.lineJoin = 'round';
    // Black outlines stay readable when the drawer changes the lighting mid-sketch.
    context.strokeStyle = context.fillStyle = blackLight && mark.brush === 'ink'
      ? '#fff' : colors[mark.brush] ?? colors.ink;
    context.globalAlpha = style.opacity;
    if (nib === 'eraser') context.globalCompositeOperation = 'destination-out';
    else if (mark.brush === 'neon') {
      context.shadowBlur = 10;
      context.shadowColor = colors.neon;
    }

    const rainbow = mark.rainbow && nib !== 'eraser' ? createRainbowStroke(canvas.width, mark.offset) : null;
    let previous;
    for (const [x, y] of dots) {
      const tip = { x: x * width, y: y * height, size };
      if (previous || !mark.continued) {
        if (rainbow) markRainbowNib(context, nib, previous, tip, rainbow, mark.brush === 'neon');
        else markNib(context, nib, previous, tip);
      }
      previous = tip;
    }
    context.restore();
  }

  function allMarks() {
    const saved = new Set(marks.map(mark => mark.batch));
    const local = commands
      .filter(command => command.action === 'ink' && !saved.has(command.args.batch))
      .map(command => command.args);
    const sending = inFlight?.ink;
    if (sending && state?.phase === 'drawing' && sending.round === state.round && !saved.has(sending.batch)) {
      local.unshift(sending);
    }
    return [...marks, ...local, ...(stroke ? [stroke] : [])];
  }

  function visibleMarks(events = allMarks()) {
    // Lighting shares the ordered stream, but never counts as a drawing or an undo step.
    const paths = events.filter(mark => mark.brush !== 'black_light');
    const undone = new Set(paths.filter(mark => mark.brush === 'undo').map(mark => mark.stroke));
    const live = paths.filter(mark => mark.brush !== 'undo' && !undone.has(mark.stroke));
    const lastWipe = live.findLastIndex(mark => mark.brush === 'wipe');
    // Keep the wipe as an undoable action while hiding the strokes before it.
    return lastWipe < 0 ? live : live.slice(lastWipe);
  }

  function redraw() {
    const events = allMarks();
    syncLighting(events.findLast(mark => mark.brush === 'black_light')?.enabled ?? false);
    context.clearRect(0, 0, canvas.width, canvas.height);
    for (const mark of visibleMarks(events)) draw(mark);
  }

  function updateDrawingControls() {
    const history = visibleMarks();
    ui.undo.disabled = !history.length;
    ui.wipe.disabled = !history.some(mark => mark.brush !== 'wipe');
  }

  function flushStroke() {
    if (!stroke?.points.length) return;
    if (stroke.points.length === 1 && stroke.sent) return;
    const points = stroke.points.splice(0);
    const { brush, material, rainbow, size, offset, continued, stroke: id } = stroke;
    const batch = {
      brush, material, rainbow, size, continued, points,
      offset: Math.round(offset * 1000) / 1000, stroke: id, batch: crypto.randomUUID(),
    };
    commands.push({ action: 'ink', args: batch, round: state.round });
    stroke.points.push(points.at(-1));
    stroke.offset = stroke.distance;
    stroke.sent = stroke.continued = true;
    nextInkAt = performance.now() + 135;
  }

  function finishStroke() {
    if (!stroke) return;
    const pointer = stroke.pointer;
    flushStroke();
    stroke = undefined;
    if (canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
    updateDrawingControls();
    schedule(0);
  }

  canvas.addEventListener('pointerdown', event => {
    if (!canDraw() || stroke || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    stroke = {
      pointer: event.pointerId, stroke: crypto.randomUUID(), brush: pigment, material,
      rainbow: rainbowInk && material !== 'eraser', offset: 0, distance: 0, continued: false,
      size: Number(ui.size.value), points: [point(event)],
    };
    nextInkAt = performance.now() + 135;
    draw(stroke);
    schedule(135);
  });

  canvas.addEventListener('pointermove', event => {
    if (stroke?.pointer !== event.pointerId || !canDraw()) return;
    const previous = stroke.points.at(-1);
    const next = point(event);
    if (next[0] === previous[0] && next[1] === previous[1]) return;
    stroke.points.push(next);
    draw({ ...stroke, offset: stroke.distance, continued: true, points: [previous, next] });
    if (stroke.rainbow) {
      stroke.distance += Math.hypot((next[0] - previous[0]) * canvas.width / 1000,
        (next[1] - previous[1]) * canvas.height / 1000);
    }
    if (stroke.points.length >= 60) {
      flushStroke();
      schedule(0);
    }
  });

  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(name, event => { if (stroke?.pointer === event.pointerId) finishStroke(); });
  }

  ui.light.addEventListener('click', () => {
    if (!canDraw() || !state.black_light_tools) return;
    if (!state.neon) {
      clearTimeout(lightNoteTimer);
      ui['light-note'].hidden = false;
      lightNoteTimer = setTimeout(hideLightNote, 6000);
      return;
    }
    finishStroke();
    push('ink', { brush: 'black_light', enabled: !blackLight, stroke: crypto.randomUUID(), batch: crypto.randomUUID() });
    redraw();
  });
  ui.light.addEventListener('blur', hideLightNote);
  ui.light.addEventListener('keydown', event => {
    if (event.key === 'Escape') hideLightNote();
  });
  for (const button of swatches) button.addEventListener('click', () => {
    selectPigment(button.dataset.ink);
    rainbowInk = false;
    showBrushSelection();
  });
  for (const button of materialButtons) {
    button.addEventListener('click', () => {
      material = button.dataset.guessBrush;
      showBrushSelection();
    });
  }
  ui.rainbow.addEventListener('click', () => {
    rainbowInk = !rainbowInk;
    showBrushSelection();
  });
  ui.undo.addEventListener('click', () => {
    if (!canDraw()) return;
    finishStroke();
    const undo = visibleMarks().at(-1)?.stroke;
    if (!undo) return;
    push('ink', { brush: 'undo', stroke: undo, batch: crypto.randomUUID() });
    redraw();
    updateDrawingControls();
  });

  ui.wipe.addEventListener('click', () => {
    if (!canDraw()) return;
    finishStroke();
    if (ui.wipe.disabled) return;
    push('ink', { brush: 'wipe', stroke: crypto.randomUUID(), batch: crypto.randomUUID() });
    redraw();
    updateDrawingControls();
  });

  ui.back.addEventListener('click', onBack);
  ui.login.addEventListener('click', onLogin);
  ui['create-form'].addEventListener('submit', event => {
    event.preventDefault();
    submit('open_lobby', { difficulty: ui.difficulty.value });
  });
  ui.join.addEventListener('submit', event => {
    event.preventDefault();
    const entered = ui.code.value.trim().toUpperCase();
    if (!/^[A-Z0-9]{5}$/.test(entered)) {
      message('Enter the five-character lobby code.');
      ui.code.focus();
      return;
    }
    submit('join_locked', { code: entered });
  });
  ui.lock.addEventListener('click', () => submit('set_lobby_lock', { locked: ui.lock.getAttribute('aria-checked') === 'false' }));
  ui.generate.addEventListener('click', () => submit('set_lobby_lock', { locked: true }));
  ui.copy.addEventListener('click', async () => {
    const invite = state?.lobby_pin;
    if (!invite) return;
    try {
      await navigator.clipboard.writeText(invite);
      message('Lobby code copied.');
    } catch {
      message('Select the lobby code to copy it.');
    }
  });
  ui.definition.addEventListener('click', () => {
    if (!canDraw() || state.difficulty !== 'hard') return;
    if (ui['definition-popup'].hidden) submit('definition');
    else closeDefinition();
  });
  ui['definition-close'].addEventListener('click', closeDefinition);
  panel.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || ui['definition-popup'].hidden) return;
    event.preventDefault();
    closeDefinition();
  });
  ui.random.addEventListener('click', () => submit('join_random'));
  ui.start.addEventListener('click', () => submit('start'));
  ui.rematch.addEventListener('click', () => submit('rematch'));
  ui['find-adventure'].addEventListener('click', () => submit('find_adventure'));
  ui.leave.addEventListener('click', () => {
    finishStroke();
    commands = [];
    submit('leave');
  });
  for (const [key, hint] of [['hint-one', 1], ['hint-two', 2]]) {
    ui[key].addEventListener('click', () => {
      if (state?.phase !== 'drawing' || state.drawing || performance.now() >= deadline
          || !Number.isInteger(state.hints_used) || (state.hints_used & hint) !== 0) return;
      submit('hint', { hint });
    });
  }
  ui.entry.addEventListener('submit', event => {
    event.preventDefault();
    const word = ui.answer.value.trim();
    if (!word || state?.phase !== 'drawing' || state.drawing || performance.now() >= deadline) return;
    submit('guess', { word });
  });

  render();
  return { setArtist, visit };
}
