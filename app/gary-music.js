// A self-contained, deterministic five-second arcade groove. Playback can
// be refused by the browser until an artist interacts with the page.
export function createGaryMusic(AudioEngine = globalThis.AudioContext || globalThis.webkitAudioContext, onPlaying = () => {}) {
  let context, gestures;

  function stop() {
    gestures?.abort();
    gestures = undefined;
    const previous = context;
    context = undefined;
    if (previous && previous.state !== 'closed') {
      previous.onstatechange = null;
      try { previous.close().catch(() => {}); } catch { /* Sound is optional. */ }
    }
  }

  function start() {
    stop();
    if (!AudioEngine) return;
    try {
      const audio = context = new AudioEngine();
      audio.onstatechange = () => {
        if (context === audio) onPlaying(audio.state === 'running');
      };
      const t0 = audio.currentTime + 0.035;
      const master = audio.createGain();
      master.gain.setValueAtTime(0.16, t0);
      master.gain.setValueAtTime(0.16, t0 + 4.7);
      master.gain.linearRampToValueAtTime(0, t0 + 5);
      master.connect(audio.destination);

      function note(type, frequency, at, length, volume, slide) {
        const tone = audio.createOscillator();
        const amp = audio.createGain();
        const begin = t0 + at;
        tone.type = type;
        tone.frequency.setValueAtTime(frequency, begin);
        if (slide) tone.frequency.exponentialRampToValueAtTime(slide, begin + length);
        amp.gain.setValueAtTime(0.0001, begin);
        amp.gain.exponentialRampToValueAtTime(volume, begin + 0.008);
        amp.gain.exponentialRampToValueAtTime(0.0001, begin + length);
        tone.connect(amp);
        amp.connect(master);
        tone.start(begin);
        tone.stop(begin + length + 0.01);
      }

      // Ten 120 BPM beats with a synthetic kick, bass wobbles and bright
      // eight-bit notes. No external audio assets or network are needed.
      const melody = [659.25, 783.99, 987.77, 783.99, 587.33, 739.99, 880, 739.99,
                      659.25, 783.99, 1046.5, 987.77, 880, 783.99, 739.99, 659.25,
                      587.33, 739.99, 880, 987.77];
      const bass = [82.41, 82.41, 98, 98, 73.42, 73.42, 82.41, 82.41, 73.42, 98];
      for (let beat = 0; beat < 10; beat++) {
        const at = beat * 0.5;
        note('sine', 150, at, 0.16, 0.75, 48);
        note('sawtooth', bass[beat], at + 0.025, 0.18, 0.22, bass[beat] * 0.76);
        note('square', melody[beat * 2], at + 0.075, 0.12, 0.10);
        note('square', melody[beat * 2 + 1], at + 0.325, 0.12, 0.09);
        if (beat % 2 === 1) {
          note('triangle', 190, at, 0.09, 0.25, 70);
          note('square', 1900, at, 0.035, 0.055, 450);
        }
        note('square', 5000, at + 0.25, 0.025, 0.025, 1200);
      }
      // resume() may stay pending while autoplay is blocked; we never wait
      // for it, and stop() closes the context when the loading screen ends.
      if (audio.state !== 'running') {
        const resume = () => {
          if (context === audio && audio.state !== 'running') void audio.resume().catch(() => {});
        };
        // A first visit can begin before any user gesture. Retry inside the
        // gesture while this loader is visible, then discard listeners on exit.
        gestures = new AbortController();
        const options = { signal: gestures.signal, capture: true };
        for (const event of ['click', 'keydown']) document.addEventListener(event, resume, options);
        resume();
      }
      return audio.state === 'running';
    } catch {
      stop();
    }
  }

  return { start, stop };
}

// A device preference is available before any artist is signed in.
// The switch reports the preference even when a browser blocks autoplay.
export function createLoadingSound(engine) {
  const key = 'color-safari.loading-sound';
  let enabled = true, owner = null;
  try { enabled = localStorage.getItem(key) !== 'off'; } catch { /* Session only. */ }
  const music = createGaryMusic(engine);

  function start(source) {
    owner = source;
    if (enabled) music.start();
  }
  function stop(source) {
    if (owner !== source) return;
    owner = null;
    music.stop();
  }
  function bind(button, state) {
    function update(value) {
      button.setAttribute('aria-checked', String(value));
      state.textContent = value ? 'On' : 'Off';
      if (enabled === value) return;
      enabled = value;
      if (owner) {
        if (enabled) music.start();
        else music.stop();
      }
    }
    button.addEventListener('click', () => {
      update(!enabled);
      try { localStorage.setItem(key, enabled ? 'on' : 'off'); } catch { /* Session only. */ }
    });
    window.addEventListener('storage', event => {
      if (event.key === key || event.key === null) update(event.newValue !== 'off');
    });
    update(enabled);
  }
  return { start, stop, bind };
}

export const loadingSound = createLoadingSound();
