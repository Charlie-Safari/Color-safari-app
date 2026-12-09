import { wheelOdds } from './pricing.js';

// Interleave twenty 5% slices instead of grouping matching colors. Only the
// server picks and credits a prize. This graphic just shows that result.
const slices = [0, 7, 13, 1, 8, 17, 2, 14, 9, 3, 19, 10, 4, 15, 11, 5, 18, 12, 6, 16];
const colors = ['#ff8072', '#ffd055', '#74e1aa', '#76cafa', '#d59bff'];
const step = 360 / slices.length;
const coins = amount => amount + (amount === 1 ? ' coin' : ' coins');
const resetDate = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
});

function illustration() {
  return `<div class="weekly-art" aria-hidden="true">
    <svg viewBox="-120 -120 240 240" fill="none" stroke="#204838" stroke-width="3" stroke-linejoin="round">
      <circle r="110" cy="4" fill="#b27529"/>
      <circle r="110" fill="#ffce4e"/>
      <circle r="106" stroke="#fff1a6" stroke-width="3"/>
      <circle r="99" fill="#fff4bf"/>
      <g id="weekly-wheel-disc">
        ${slices.map((_, i) => `<g transform="rotate(${i * step})">
          <path d="M0 0 -15.33 -96.8 A98 98 0 0 1 15.33 -96.8 Z" stroke="#284738" stroke-width="1.25"/>
          <path d="M-13 -93 Q0 -95 13 -93" stroke="#fff" opacity=".46" stroke-width="4"/>
          <circle cx="0" cy="-104.5" r="3.3" fill="#fff8d6" stroke="#a36129" stroke-width="1.5"/>
          <text text-anchor="middle" y="-63" fill="#fffdf4" stroke="#22493e" stroke-width="4" paint-order="stroke"></text>
        </g>`).join('')}
      </g>
      <circle r="28" cy="3" fill="#9c571a"/>
      <circle r="28" fill="#ffe56d"/>
      <circle r="22" fill="#ffbf36" stroke="#da7b15" stroke-width="1.7"/>
      <g fill="#9c5115" stroke="none">
        <path d="M-12 9C-13 5-5-3 0-3S13 5 12 9C11 15 5 12 0 12S-11 15-12 9Z"/>
        <ellipse cx="-12" cy="-4" rx="3.3" ry="5" transform="rotate(-28 -12 -4)"/>
        <ellipse cx="-4.4" cy="-10" rx="3.4" ry="5"/>
        <ellipse cx="4.4" cy="-10" rx="3.4" ry="5"/>
        <ellipse cx="12" cy="-4" rx="3.3" ry="5" transform="rotate(28 12 -4)"/>
      </g>
      <path d="M-24 0Q-21-21-4-24" stroke="#fff9bc" stroke-width="3" stroke-linecap="round"/>
      <path d="M-14 -114 Q0 -121 14 -114 L0 -86Z" fill="#ff515b"/>
      <path d="M-8 -112L-2 -99" stroke="#ffccc2" stroke-linecap="round"/>
      <path d="M-102-80q2 13 12 14-10 1-12 14-2-13-12-14 10-1 12-14ZM100 49q2 17 15 18-13 2-15 19-3-17-15-19 12-1 15-18Z" fill="#fff380" stroke-width="2"/>
    </svg>
  </div>`;
}

function celebrate(dialog, reduceMotion, prize) {
  dialog.querySelector('h2').textContent = 'You won ' + coins(prize) + '!';
  dialog.querySelector('img').src = reduceMotion ? 'assets/giraffe-disco.png' : 'assets/giraffe-disco.gif';
  const confetti = dialog.querySelector('.weekly-confetti');
  if (!reduceMotion) {
    for (let i = 0; i < 64; i++) {
      const piece = document.createElement('i');
      piece.style.left = (i * 37 % 100) + '%';
      piece.style.backgroundColor = colors[i % colors.length];
      piece.style.animationDelay = (i % 12) * .09 - .8 + 's';
      piece.style.animationDuration = 2.4 + (i % 9) * .23 + 's';
      confetti.append(piece);
    }
  }
  dialog.showModal();
}

export function createWeeklyWheel({ spin, refresh }) {
  const get = id => document.getElementById(id);
  const host = get('weekly-wheel');
  host.innerHTML = `${illustration()}
    <div class="weekly-copy">
      <h2>Weekly spin</h2>
      <p id="weekly-spin-offer"></p>
      <button type="button" id="weekly-spin" aria-describedby="weekly-spin-status" disabled>
        <span aria-hidden="true">🎡</span> Spin
      </button>
      <p id="weekly-spin-status" role="status" tabindex="-1"></p>
    </div>
    <dialog id="weekly-spin-result" aria-labelledby="weekly-spin-prize" aria-describedby="weekly-spin-credit">
      <div class="weekly-confetti" aria-hidden="true"></div>
      <button id="weekly-spin-close" type="button" aria-label="Close and collect">×</button>
      <div class="weekly-win">
        <img width="320" height="240" alt="Gary the Disco Giraffe dancing under a mirror ball">
        <h2 id="weekly-spin-prize"></h2>
        <p id="weekly-spin-credit">Already added to your regular tokens.</p>
        <button id="weekly-spin-collect" type="button" autofocus>Collect</button>
      </div>
    </dialog>`;
  const disc = get('weekly-wheel-disc');
  const button = get('weekly-spin');
  const status = get('weekly-spin-status');
  const offer = get('weekly-spin-offer');
  const dialog = get('weekly-spin-result');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let current, animation, timer;
  let turn = 0;
  let spinning = false;
  let prizes = [];
  const cruiseSpeed = 0.4; // degrees per millisecond

  // Place the center of a matching wedge at twelve o'clock.
  const angle = prize => prize ? -step * prizes.indexOf(prize) : step / 2;
  function drawWheel(account) {
    const max = Math.max(account?.spin_limit ?? 5, account?.spin_reward ?? 0);
    const odds = account?.plan === 'cs-plus' ? wheelOdds.plus : wheelOdds.standard;
    const labels = odds.flatMap((chance, i) => Array(chance / 5).fill(Math.min(max, i + 1)));
    prizes = slices.map(n => labels[n]);
    [...disc.children].forEach((wedge, i) => {
      wedge.firstElementChild.setAttribute('fill', colors[prizes[i] - 1]);
      wedge.lastElementChild.textContent = prizes[i];
    });
    disc.style.transform = 'rotate(' + angle(account?.spin_reward) + 'deg)';
  }

  function render(account) {
    if (spinning) return;
    current = account;
    clearTimeout(timer);
    drawWheel(account);
    const reward = account?.spin_reward;
    const max = account?.spin_limit ?? 5;
    const range = max === 1 ? '1 coin' : '1–' + max + ' coins';
    button.disabled = !account || Boolean(reward);
    offer.textContent = reward ? 'You won ' + coins(reward) + ' this week!' : 'Win ' + range + ' this week.';
    status.textContent = !account ? 'Check your balance to spin.' : reward
      ? 'Next spin on ' + resetDate.format(new Date(account.next_spin_at)) + '.'
      : 'One free spin per week.';
    if (!account || !host.getClientRects().length) return;
    // The server controls eligibility. This timer only asks for fresh status.
    const wait = Date.parse(account.next_spin_at) - Date.now();
    // A request can cross midnight while the spin animation is playing.
    timer = setTimeout(refresh, wait > 0 ? Math.min(wait + 500, 7 * 86400000) : 60000);
  }

  button.addEventListener('click', async () => {
    if (!current || button.disabled || spinning) return;
    const request = ++turn;
    clearTimeout(timer);
    spinning = true;
    button.disabled = true;
    status.textContent = 'Spinning…';
    // Spin immediately while the server picks and credits the actual prize.
    let startingAngle = angle(current.spin_reward);
    if (!reduced.matches && disc.animate) {
      animation = disc.animate([
        { transform: 'rotate(' + startingAngle + 'deg)' },
        { transform: 'rotate(' + (startingAngle + 360) + 'deg)' },
      ], { duration: 360 / cruiseSpeed, iterations: Infinity, easing: 'linear' });
    }
    try {
      const result = await spin();
      if (request !== turn) return;
      const prize = result.spin_reward;
      if (!Number.isInteger(prize) || prize < 1 || prize > 5) throw new Error('Missing spin result');
      // Freeze the displayed angle before applying changed odds or the cap.
      if (animation) {
        startingAngle += (Number(animation.currentTime) || 0) * cruiseSpeed;
        animation.cancel();
        animation = undefined;
      }
      drawWheel({ ...result, spin_reward: null, spin_limit: Math.max(prize, result.spin_limit) });
      if (!reduced.matches && disc.animate) {
        const target = angle(prize);
        const extra = ((target - startingAngle) % 360 + 360) % 360;
        const distance = 4 * 360 + extra;
        const finalAngle = startingAngle + distance;
        disc.style.transform = 'rotate(' + startingAngle + 'deg)';
        // The initial speed matches the spin above and eases gradually to rest.
        animation = disc.animate([
          { transform: disc.style.transform },
          { transform: 'rotate(' + finalAngle + 'deg)' },
        ], { duration: distance * (1.25 / cruiseSpeed), easing: 'cubic-bezier(.32,.4,.67,1)', fill: 'forwards' });
        await animation.finished;
        if (request !== turn) return;
        disc.style.transform = 'rotate(' + finalAngle + 'deg)';
        animation.cancel();
        animation = undefined;
      }
      spinning = false;
      render(result);
      if (host.getClientRects().length) celebrate(dialog, reduced.matches, prize);
    } catch {
      if (request !== turn) return;
      animation?.cancel();
      animation = undefined;
      spinning = false;
      render(current);
      status.textContent = 'Couldn’t confirm your spin. Try again.';
    }
  });

  // Closing the celebration never performs a second transaction.
  for (const id of ['weekly-spin-collect', 'weekly-spin-close']) {
    get(id).addEventListener('click', () => dialog.close());
  }
  dialog.addEventListener('close', () => {
    dialog.querySelector('img').removeAttribute('src');
    dialog.querySelector('.weekly-confetti').replaceChildren();
    if (host.getClientRects().length) status.focus({ preventScroll: true });
  });

  function leave() {
    turn++;
    spinning = false;
    animation?.cancel();
    animation = undefined;
    clearTimeout(timer);
    if (dialog.open) dialog.close();
    current = undefined;
    button.disabled = true;
  }
  function reset() {
    leave();
    render(null);
    get('weekly-spin-prize').textContent = '';
  }
  reset();
  return { render, reset, leave };
}
