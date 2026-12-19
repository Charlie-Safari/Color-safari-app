// The wheel displays a server-awarded prize. The odds table describes the
// probabilities for each plan, independently of the size of each panel.
const colors = ['#ff8072', '#ffd055', '#74e1aa', '#76cafa', '#d59bff'];
const fiveWidth = 18;
const rampTime = 450;
const cruiseSpeed = .56; // Degrees per millisecond.
const restAngle = -fiveWidth / 2;
const tokens = amount => amount + (amount === 1 ? ' token' : ' tokens');
const royals = amount => amount + (amount === 1 ? ' Royal Coin' : ' Royal Coins');
const resetDate = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
});

// Angles increase clockwise from the stationary pointer at twelve o’clock.
function wedge(prize) {
  const wide = (360 - fiveWidth) / 4;
  const width = prize === 5 ? fiveWidth : wide;
  const center = prize === 5 ? 0 : fiveWidth / 2 + (prize - .5) * wide;
  return { width, center };
}

function sector(prize) {
  const { width, center } = wedge(prize);
  const half = width * Math.PI / 360;
  const x = 98 * Math.sin(half);
  const y = -98 * Math.cos(half);
  return `<g transform="rotate(${center})" fill="${colors[prize - 1]}" stroke-width="1.8">
    <path d="M0 0 L${-x} ${y} A98 98 0 0 1 ${x} ${y} Z"/>
    <text text-anchor="middle" y="${prize === 5 ? -68 : -53}" font-size="${prize === 5 ? 19 : 38}"
      fill="#fffdf4" stroke="#22493e" stroke-width="5" paint-order="stroke">${prize}</text>
  </g>`;
}

function illustration() {
  const svg = '<svg viewBox="-120 -120 240 240" fill="none" stroke="#204838" stroke-width="3" stroke-linejoin="round">';
  return `<div class="weekly-art" aria-hidden="true">
    ${svg}
      <circle r="110" cy="4" fill="#b27529"/>
      <circle r="110" fill="#ffce4e"/>
      <circle r="106" stroke="#fff1a6" stroke-width="3"/>
      <circle r="99" fill="#fff4bf"/>
      ${Array.from({ length: 20 }, (_, i) => `<circle transform="rotate(${i * 18})" cy="-104.5" r="3.3" fill="#fff8d6" stroke="#a36129" stroke-width="1.5"/>`).join('')}
    </svg>
    <div class="weekly-rotor">${svg}<g id="weekly-wheel-disc">${colors.map((_, i) => sector(i + 1)).join('')}</g></svg></div>
    ${svg}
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

function celebrate(dialog, reduceMotion, result) {
  const bonus = result.royal_spin_reward;
  const royal = dialog.querySelector('#weekly-royal-prize');
  const progress = dialog.querySelector('#weekly-royal-progress');
  dialog.querySelector('h2').textContent = 'You won ' + tokens(result.spin_reward) + '!';
  royal.hidden = !bonus;
  royal.textContent = bonus ? '+ ' + royals(bonus) : '';
  progress.hidden = result.royal_coins !== 8;
  progress.textContent = progress.hidden ? '' : '2 Royal Coins away from a month of CS+.';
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
      <details class="weekly-prize-rules" hidden>
        <summary>Prize Rules</summary>
        <p>One free spin per week. The wheel awards regular tokens and can also award Royal Coins. Royal Coin winnings are capped at 8 per four-week cycle. A skipped week’s reward expires with that spin.</p>
        <ul>
          <li>10% of cycles shuffle 5, 1, 1 and 1 Royal Coins.</li>
          <li>20% shuffle 4, 2, 1 and 1 Royal Coins.</li>
          <li>70% shuffle 2, 1, 1 and 0 Royal Coins.</li>
        </ul>
        <p>The cycle odds are the same for every membership. Royal Coins carry over in your wallet.</p>
      </details>
    </div>
    <dialog id="weekly-spin-result" aria-labelledby="weekly-spin-prize" aria-describedby="weekly-spin-credit">
      <div class="weekly-confetti" aria-hidden="true"></div>
      <button id="weekly-spin-close" type="button" aria-label="Close and collect">×</button>
      <div class="weekly-win">
        <img width="320" height="240" alt="The disco giraffe dancing under a mirror ball">
        <h2 id="weekly-spin-prize"></h2>
        <p id="weekly-royal-prize" class="weekly-royal-prize" hidden></p>
        <p id="weekly-spin-credit">Prizes are already in your wallet.</p>
        <p id="weekly-royal-progress" hidden></p>
        <button id="weekly-spin-collect" type="button" autofocus>Collect</button>
      </div>
    </dialog>`;
  const rotor = host.querySelector('.weekly-rotor');
  const button = get('weekly-spin');
  const status = get('weekly-spin-status');
  const offer = get('weekly-spin-offer');
  const dialog = get('weekly-spin-result');
  const rules = host.querySelector('.weekly-prize-rules');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let current, frame, timer;
  let turn = 0;
  let spinning = false;

  // The rotor is a square HTML layer. Its pivot is independent of the painted
  // SVG bounds, and the hub, rim and pointer stay on stationary layers.
  function rotate(degrees) {
    rotor.style.transform = `rotate(${degrees % 360}deg)`;
  }

  function angle(prize) {
    return prize ? -wedge(prize).center : restAngle;
  }

  function render(account) {
    if (spinning) return;
    current = account;
    clearTimeout(timer);
    rotate(angle(account?.spin_reward));
    const reward = account?.spin_reward;
    const max = account?.spin_limit ?? 5;
    const range = max === 1 ? '1 token' : '1–' + max + ' tokens';
    const bonus = account?.royal_spin_reward;
    rules.hidden = !account?.royal_cycle_end;
    button.disabled = !account || Boolean(reward);
    offer.textContent = reward ? 'You won ' + tokens(reward) + (bonus ? ' and ' + royals(bonus) : '') + ' this week!'
      : 'Win ' + range + (rules.hidden ? ' this week.' : ' and a chance at Royal Coins.');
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
    const started = performance.now();
    let result, brake;

    function finish() {
      spinning = false;
      render(result);
      if (host.getClientRects().length) celebrate(dialog, reduced.matches, result);
    }

    function advance(now) {
      if (request !== turn) return;
      if (reduced.matches) {
        if (result) finish();
        return;
      }
      const elapsed = Math.max(0, now - started);
      if (elapsed < rampTime) {
        // Ease into the same speed used while waiting for the server.
        rotate(restAngle + cruiseSpeed * elapsed * elapsed / (2 * rampTime));
      } else if (!result) {
        rotate(restAngle + cruiseSpeed * (elapsed - rampTime / 2));
      } else {
        if (!brake) {
          const start = restAngle + cruiseSpeed * (elapsed - rampTime / 2);
          const extra = ((angle(result.spin_reward) - start) % 360 + 360) % 360;
          const distance = 3 * 360 + extra;
          brake = { start, distance, elapsed, duration: 2 * distance / cruiseSpeed };
        }
        const t = (elapsed - brake.elapsed) / brake.duration;
        if (t >= 1) return finish();
        // Integrated smoothstep keeps velocity continuous and coasts to zero.
        rotate(brake.start + brake.distance * (2 * t - 2 * t ** 3 + t ** 4));
      }
      frame = requestAnimationFrame(advance);
    }

    if (!reduced.matches) frame = requestAnimationFrame(advance);
    try {
      const response = await spin();
      if (request !== turn) return;
      const prize = response.spin_reward;
      if (!Number.isInteger(prize) || prize < 1 || prize > 5) throw new Error('Missing spin result');
      result = response;
      // Restart the frame loop if the motion preference changed during the request.
      cancelAnimationFrame(frame);
      if (reduced.matches) finish();
      else frame = requestAnimationFrame(advance);
    } catch {
      if (request !== turn) return;
      cancelAnimationFrame(frame);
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
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    if (dialog.open) dialog.close();
    rules.open = false;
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
