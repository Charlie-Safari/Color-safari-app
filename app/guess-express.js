const colors = {
  ink: '#232039', cherry: '#dd3655', amber: '#ef920c',
  fern: '#278555', ocean: '#216bd1', violet: '#8b42c8', neon: '#d33fff',
};
const verifiedTiers = new Set(['adventurer', 'seeker', 'guide']);
const entryActions = ['open_lobby', 'join_open', 'join_locked'];

export function createGuessExpress({ panel, request, onBack, onLogin }) {
  const ui = Object.fromEntries([...panel.querySelectorAll('[data-guess]')]
    .map(element => [element.dataset.guess, element]));
  const swatches = [...panel.querySelectorAll('[data-ink]')];
  const neon = swatches.find(button => button.dataset.ink === 'neon');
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
  let brush = 'ink';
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

  function selectBrush(value) {
    brush = value;
    for (const button of swatches) {
      button.setAttribute('aria-pressed', String(button.dataset.ink === brush));
    }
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
    selectBrush('ink');
    redraw();
    ui.answer.value = '';
    ui.code.value = '';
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
      clearBubble();
    }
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
    const displayed = String(seconds);
    if (ui.seconds.textContent !== displayed) ui.seconds.textContent = displayed;
    ui.clock.classList.toggle('is-low', seconds <= 10);
  }

  function write(element, text) {
    if (element.textContent !== text) element.textContent = text;
  }

  function canPlayOnline() {
    return Boolean(request && verifiedTiers.has(artist?.app_metadata?.signup_age_tier));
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
      count.textContent = '1/2 players';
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
      : 'Online play requires a Color Safari account with a confirmed age group of 13 or older.');
    ui.room.hidden = lobby;
    ui.clock.hidden = state?.phase !== 'drawing';
    if (lobby) return;

    const { phase, round, drawing, prompt, match_over: matchOver, next_drawer: nextDrawer } = state;
    const roundNumber = round ? (round - 1) % 6 + 1 : 1;
    const playing = phase === 'drawing';
    const canDraw = playing && drawing;
    const canGuess = playing && !drawing;
    const answered = phase === 'solved';
    const waiting = phase === 'waiting';
    const locked = state.lobby_mode === 'locked' || state.lobby_mode === 'legacy';
    const canLock = waiting && state.host;
    ui['room-identity'].hidden = !waiting && phase !== 'ready';
    write(ui['room-title'], state.lobby_title ?? 'Lobby');
    write(ui['room-count'], waiting ? '1/2 players' : '2/2 players');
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
    ui.entry.hidden = !canGuess;
    neon.hidden = !state.neon;
    if (!state.neon && brush === 'neon') selectBrush('ink');
    ui.start.hidden = phase === 'waiting' || playing || !nextDrawer;
    write(ui.start, matchOver ? 'Play again' : round ? 'Start next round' : 'Start round');
    write(ui['round-number'], phase === 'waiting' ? '' : 'Round ' + roundNumber + ' of 6');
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
      write(ui['round-note'], drawing ? 'Keep letters and numbers off the canvas.' : 'Type as many guesses as you need.');
    } else {
      const answer = answered ? 'Correct! ' + prompt + '.' : 'Time’s up! It was ' + prompt + '.';
      if (matchOver) {
        const difference = state.your_score - state.their_score;
        write(ui['round-title'], difference > 0 ? 'You win!' : difference < 0 ? 'Your partner wins!' : 'It’s a tie!');
        write(ui['round-note'], answer + (nextDrawer ? ' Ready for a rematch?' : ' Your partner can start a rematch.'));
      } else {
        write(ui['round-title'], answer);
        write(ui['round-note'], nextDrawer ? 'Your turn to draw.' : 'Your partner draws next.');
      }
    }
    showClock();
    updateUndo();
  }

  function applyState(next, action) {
    if (next.phase === 'closed') {
      leaveLocally();
      message(action === 'leave' ? 'You left the lobby.' : 'Your partner left the lobby.');
      if (visible) ui.create.focus();
      return;
    }
    const newRound = next.round !== state?.round || next.code !== code;
    const roundStarted = next.phase === 'drawing' && (newRound || state?.phase !== 'drawing');
    const presentStart = next.next_drawer && ['ready', 'solved', 'timeout'].includes(next.phase)
      && (newRound || state?.phase !== next.phase);
    remember(next.code);
    deadline = performance.now() + next.remaining_ms;
    if (newRound) {
      marks = [];
      seq = 0;
      clearBubble();
      ui.answer.value = '';
      if (action === 'state') commands = commands.filter(command => command.action === 'leave');
    }
    state = next;
    if (state.phase !== 'drawing') {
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
    if (next.result === 'wait') message('Give the last guess a moment.');
    else if (next.result === 'miss') message('Try another guess.');
    else if (action !== 'state' && action !== 'ink') message();
    if (visible && document.hasFocus()) {
      if (action === 'open_lobby' && next.phase === 'waiting') {
        ui['round-title'].focus({ preventScroll: true });
      } else if (roundStarted) {
        ui['round-title'].focus({ preventScroll: true });
        ui.round.scrollIntoView({ block: 'start', behavior: 'instant' });
      } else if (presentStart) ui.start.focus({ preventScroll: true });
    }
  }

  function leaveLocally() {
    remember(undefined);
    state = undefined;
    stroke = undefined;
    marks = [];
    seq = 0;
    commands = [];
    clearBubble();
    redraw();
    lobbies = undefined;
    renderLobbies();
    render();
  }

  function schedule(delay) {
    clearTimeout(syncTimer);
    if (!visible || inFlight || !canPlayOnline()) return;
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
        if (action === 'lobby_list') {
          if (JSON.stringify(data.lobbies) !== JSON.stringify(lobbies)) {
            lobbies = data.lobbies;
            renderLobbies();
          }
        } else {
          applyState(data, action);
          if (action === 'guess' && ui.answer.value.trim() === args.word) ui.answer.value = '';
        }
      }
    } catch {
      if (inFlight !== flight) return;
      failed = true;
      // A lost reply can be retried safely with the same server-checked batch ID.
      if (command && ['ink', 'leave'].includes(command.action)) commands.unshift(command);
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
    ui.create.disabled = entering;
    ui.join.querySelector('button').disabled = entering;
    for (const button of lobbyButtons) button.disabled = entering;
    ui.lock.disabled = ui.generate.disabled = pending.has('set_lobby_lock') || pending.has('leave');
    ui.start.disabled = pending.has('start') || pending.has('leave');
    ui.leave.disabled = pending.has('leave');
    ui.entry.querySelector('button').disabled = pending.has('guess') || pending.has('leave');
  }

  function submit(action, args) {
    const queued = [inFlight?.action, ...commands.map(command => command.action)];
    if (entryActions.includes(action) && (code || queued.some(candidate => entryActions.includes(candidate)))) return;
    if (queued.includes(action)) return;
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
    context.save();
    context.lineWidth = mark.size;
    context.lineCap = context.lineJoin = 'round';
    context.strokeStyle = context.fillStyle = colors[mark.brush];
    if (mark.brush === 'neon') {
      context.shadowBlur = 10;
      context.shadowColor = colors.neon;
    }
    context.beginPath();
    context.moveTo(dots[0][0] * width, dots[0][1] * height);
    if (dots.length === 1) {
      context.arc(dots[0][0] * width, dots[0][1] * height, mark.size / 2, 0, Math.PI * 2);
      context.fill();
    } else {
      for (const [x, y] of dots.slice(1)) context.lineTo(x * width, y * height);
      context.stroke();
    }
    context.restore();
  }

  function allMarks() {
    const saved = new Set(marks.map(mark => mark.batch));
    const local = commands
      .filter(command => command.action === 'ink' && !saved.has(command.args.batch))
      .map(command => command.args);
    if (inFlight?.ink && !saved.has(inFlight.ink.batch)) local.unshift(inFlight.ink);
    return [...marks, ...local, ...(stroke ? [stroke] : [])];
  }

  function redraw() {
    context.clearRect(0, 0, canvas.width, canvas.height);
    const paths = allMarks();
    const undone = new Set(paths.filter(mark => mark.brush === 'undo').map(mark => mark.stroke));
    for (const mark of paths) if (!undone.has(mark.stroke)) draw(mark);
  }

  function lastStroke() {
    const paths = allMarks();
    const undone = new Set(paths.filter(mark => mark.brush === 'undo').map(mark => mark.stroke));
    return paths.findLast(mark => mark.brush !== 'undo' && !undone.has(mark.stroke))?.stroke;
  }

  function updateUndo() {
    ui.undo.disabled = !lastStroke();
  }

  function flushStroke() {
    if (!stroke?.points.length) return;
    if (stroke.points.length === 1 && stroke.sent) return;
    const points = stroke.points.splice(0);
    const { brush, size, stroke: id } = stroke;
    stroke.points.push(points.at(-1));
    stroke.sent = true;
    nextInkAt = performance.now() + 135;
    commands.push({ action: 'ink', args: { brush, size, stroke: id, batch: crypto.randomUUID(), points }, round: state.round });
  }

  function finishStroke() {
    if (!stroke) return;
    const pointer = stroke.pointer;
    flushStroke();
    stroke = undefined;
    if (canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
    updateUndo();
    schedule(0);
  }

  canvas.addEventListener('pointerdown', event => {
    if (!canDraw() || stroke || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    stroke = {
      pointer: event.pointerId, stroke: crypto.randomUUID(), brush,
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
    draw({ ...stroke, points: [previous, next] });
    if (stroke.points.length >= 60) {
      flushStroke();
      schedule(0);
    }
  });

  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(name, event => { if (stroke?.pointer === event.pointerId) finishStroke(); });
  }

  for (const button of swatches) button.addEventListener('click', () => selectBrush(button.dataset.ink));
  ui.undo.addEventListener('click', () => {
    if (!canDraw()) return;
    finishStroke();
    const undo = lastStroke();
    if (!undo) return;
    push('ink', { brush: 'undo', stroke: undo, batch: crypto.randomUUID() });
    redraw();
    updateUndo();
  });

  ui.back.addEventListener('click', onBack);
  ui.login.addEventListener('click', onLogin);
  ui.create.addEventListener('click', () => submit('open_lobby'));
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
  ui.start.addEventListener('click', () => submit('start'));
  ui.leave.addEventListener('click', () => {
    finishStroke();
    commands = [];
    submit('leave');
  });
  ui.entry.addEventListener('submit', event => {
    event.preventDefault();
    const word = ui.answer.value.trim();
    if (!word || state?.phase !== 'drawing' || state.drawing || performance.now() >= deadline) return;
    submit('guess', { word });
  });

  render();
  return { setArtist, visit };
}
