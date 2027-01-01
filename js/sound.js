/*
 * Score and sound effects, synthesised live with Web Audio. No audio files.
 *
 * The music is a chant in the Hijaz mode over a drone. It follows the simulation:
 * calm while you read, war drums and hoofbeats while messengers ride, then a verdict.
 */
(function (root) {
  'use strict';

  const STEP = 60 / 92 / 4; // one sixteenth note at 92 bpm
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

  // [midi note or 0 for a rest, length in sixteenths]. Every phrase lasts two bars.
  const CHANT = [
    [[57, 6], [58, 2], [57, 4], [55, 4], [54, 10], [0, 6]],
    [[55, 4], [57, 4], [58, 2], [57, 2], [55, 4], [54, 4], [51, 4], [50, 8]],
    [[0, 32]],
    [[62, 8], [60, 4], [58, 4], [57, 10], [0, 6]],
    [[54, 4], [55, 4], [57, 8], [55, 2], [54, 2], [51, 4], [50, 8]],
    [[0, 32]],
  ];
  const OUD = [50, 0, 57, 0, 58, 57, 0, 54, 55, 0, 54, 51, 0, 50, 0, 0];
  const WAR_OUD = [50, 50, 62, 50, 51, 50, 57, 50, 54, 50, 57, 55, 54, 51, 50, 51];
  const MODE = [74, 75, 78, 79, 81, 82, 84, 86];

  function createBand(ctx) {
    const master = ctx.createGain();
    master.gain.value = 0.8;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 8;
    const trim = ctx.createGain(); // leaves headroom for drum transients the limiter lets through
    trim.gain.value = 0.72;
    master.connect(limiter).connect(trim).connect(ctx.destination);

    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const grain = noise.getChannelData(0);
    for (let i = 0; i < grain.length; i++) grain[i] = Math.random() * 2 - 1;

    // A domed church: three seconds of decaying noise as the impulse response.
    const dome = ctx.createConvolver();
    const impulse = ctx.createBuffer(2, ctx.sampleRate * 3, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = impulse.getChannelData(c);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3.5;
    }
    dome.buffer = impulse;
    const wet = ctx.createGain();
    wet.gain.value = 0.35;
    dome.connect(wet).connect(master);

    function output(level, t, attack, hold, release, echo) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level, t + attack);
      g.gain.setValueAtTime(level, t + attack + hold);
      g.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + release);
      g.connect(master);
      if (echo) {
        const send = ctx.createGain();
        send.gain.value = echo;
        g.connect(send).connect(dome);
      }
      return g;
    }

    function tone(type, from, to, t, length, out, glide = length) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(from, t);
      if (to !== from) o.frequency.exponentialRampToValueAtTime(to, t + glide);
      o.connect(out);
      o.start(t);
      o.stop(t + length);
      return o;
    }

    function hiss(kind, freq, q, t, length, out) {
      const s = ctx.createBufferSource();
      s.buffer = noise;
      const f = ctx.createBiquadFilter();
      f.type = kind;
      f.frequency.value = freq;
      f.Q.value = q;
      s.connect(f).connect(out);
      s.start(t, Math.random() * 0.5);
      s.stop(t + length);
    }

    /** Sung "ah": detuned saws through the formants of a male voice. */
    function voice(midi, t, length, level, from = midi) {
      const out = output(level, t, 0.14, Math.max(0.05, length - 0.3), 0.5, 1);
      const mouth = ctx.createGain();
      for (const [freq, q, gain] of [[650, 6, 1], [1080, 9, 0.5], [2650, 12, 0.16]]) {
        const f = ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.value = freq;
        f.Q.value = q;
        const g = ctx.createGain();
        g.gain.value = gain;
        mouth.connect(f).connect(g).connect(out);
      }
      const vibrato = ctx.createOscillator();
      vibrato.frequency.value = 5.1;
      const depth = ctx.createGain();
      depth.gain.setValueAtTime(0, t);
      depth.gain.linearRampToValueAtTime(14, t + 0.5);
      vibrato.connect(depth);
      vibrato.start(t);
      vibrato.stop(t + length + 0.6);
      for (const cents of [-9, 0, 8]) {
        const o = tone('sawtooth', hz(from), hz(midi), t, length + 0.6, mouth, 0.12);
        o.detune.value = cents;
        depth.connect(o.detune);
      }
    }

    function drum(t, level, low = 52) {
      tone('sine', low * 2.6, low, t, 0.6, output(level, t, 0.002, 0.02, 0.5, 0.25), 0.09);
      hiss('lowpass', 900, 0.7, t, 0.06, output(level * 0.5, t, 0.001, 0, 0.05, 0));
    }
    const rim = (t, level) => hiss('bandpass', 2300, 1.6, t, 0.12, output(level, t, 0.001, 0, 0.09, 0.3));
    const hoof = (t, level) => hiss('bandpass', 620 + Math.random() * 240, 5, t, 0.1, output(level, t, 0.001, 0, 0.06, 0.1));
    function pluck(midi, t, level) {
      const out = output(level, t, 0.003, 0, 0.55, 0.35);
      tone('triangle', hz(midi), hz(midi), t, 0.6, out);
      tone('sawtooth', hz(midi) * 1.003, hz(midi) * 1.003, t, 0.09, output(level * 0.3, t, 0.002, 0, 0.08, 0));
    }
    function bell(midi, t, level, length = 3) {
      for (const [ratio, part] of [[1, 1], [2.01, 0.5], [2.98, 0.28], [4.2, 0.14]]) {
        tone('sine', hz(midi) * ratio, hz(midi) * ratio, t, length, output(level * part, t, 0.003, 0, length / ratio ** 0.5, 0.6));
      }
    }
    function horn(midi, t, length, level) {
      const out = output(level, t, 0.07, length, 0.35, 0.7);
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(350, t);
      f.frequency.linearRampToValueAtTime(1500, t + 0.16);
      f.connect(out);
      for (const d of [0.997, 1.003]) tone('sawtooth', hz(midi) * d, hz(midi) * d, t, length + 0.5, f);
    }
    function steel(t, level) {
      hiss('highpass', 4200, 0.8, t, 0.5, output(level * 0.5, t, 0.03, 0, 0.35, 0.5));
      for (const f of [2217, 3361, 5123]) tone('sine', f, f * 1.01, t, 0.9, output(level * 0.25, t + 0.04, 0.004, 0, 0.7, 0.6));
    }

    /** Schedule one sixteenth of music. mood: calm | ride | march */
    function step(n, t, mood) {
      const beat = n % 16;
      const bar = Math.floor(n / 16);
      const phrase = CHANT[Math.floor(bar / 2) % CHANT.length];
      const calm = mood === 'calm';

      if (n % 32 === 0) {
        voice(38, t, STEP * 33, 0.34);
        voice(45, t, STEP * 33, 0.16);
      }
      let at = 0;
      phrase.forEach(([midi, length], i) => {
        if (midi && at === n % 32) voice(midi, t, length * STEP, calm ? 0.3 : 0.4, phrase[i - 1]?.[0] || midi);
        at += length;
      });

      if (calm) {
        if (beat === 0) drum(t, 0.3);
        if (beat === 6 || beat === 12) rim(t, 0.07);
        if (!phrase[0][0] && OUD[beat]) pluck(OUD[beat], t, 0.16);
        return;
      }
      if ([0, 3, 6, 10].includes(beat)) drum(t, beat ? 0.5 : 0.75);
      if (beat === 4 || beat === 12) rim(t, 0.34);
      else if (beat % 2 === 1) rim(t, 0.07);
      if (beat === 0 || beat === 10) tone('sine', hz(beat ? 27 : 26) * 1.5, hz(beat ? 27 : 26), t, 0.9, output(0.5, t, 0.005, 0.25, 0.5, 0), 0.12);
      pluck(WAR_OUD[beat], t, beat % 4 ? 0.1 : 0.17);
      if (mood === 'ride') {
        if (beat % 4 !== 3) hoof(t, beat % 4 ? 0.26 : 0.4);
      } else if (beat % 4 === 0) drum(t, 0.55, 70);
    }

    const cues = {
      tap: (t) => { hiss('bandpass', 1900, 4, t, 0.05, output(1.4, t, 0.001, 0, 0.04, 0.1)); },
      tile: (t) => bell(MODE[Math.floor(Math.random() * MODE.length)], t, 0.05, 1.2),
      attack: (t) => { horn(50, t, 0.1, 0.15); horn(57, t + 0.15, 0.3, 0.17); },
      retreat: (t) => { horn(57, t, 0.1, 0.13); horn(51, t + 0.15, 0.3, 0.14); },
      round: (t) => { horn(50, t, 0.12, 0.13); horn(50, t + 0.2, 0.08, 0.13); horn(57, t + 0.34, 0.45, 0.15); },
      march: (t) => { for (let i = 0; i < 6; i++) drum(t + i * 0.09, 0.2 + i * 0.1, 64); },
      betray: (t) => { steel(t, 0.3); voice(51, t + 0.05, 0.6, 0.2, 50); voice(50, t + 0.05, 0.6, 0.2); },
      pardon: (t) => { bell(69, t, 0.1, 1.6); bell(74, t + 0.12, 0.1, 2); },
      reveal: (t) => { drum(t, 0.7, 42); voice(50, t, 2.2, 0.25); voice(51, t + 0.3, 1.9, 0.22); },
      victory: (t) => {
        drum(t, 0.9);
        [50, 54, 57, 62, 66].forEach((m, i) => voice(m, t + i * 0.13, 3.2 - i * 0.13, 0.26));
        [62, 69, 74, 78, 81].forEach((m, i) => bell(m, t + 0.1 + i * 0.16, 0.13, 3.5));
      },
      withdraw: (t) => { horn(57, t, 0.35, 0.13); horn(55, t + 0.5, 0.35, 0.13); horn(50, t + 1, 1, 0.14); bell(62, t + 1, 0.1, 3); },
      ruin: (t) => {
        drum(t, 1, 36);
        drum(t + 0.28, 0.8, 32);
        steel(t, 0.35);
        [38, 39, 44, 50].forEach((m) => voice(m - 1, t + 0.05, 2.6, 0.24, m + 2));
      },
    };
    return { step, cue: (name, t) => cues[name](t), master };
  }

  // ------------------------------------------------------------ playback
  const KEY = 'byzantine-sound';
  let wanted = true;
  try {
    wanted = localStorage.getItem(KEY) !== 'off';
  } catch { /* storage may be blocked */ }
  let ctx;
  let band;
  let mood = 'calm';
  let count = 0;
  let next = 0;
  let button;
  const cueAt = {};

  const live = () => ctx && ctx.state === 'running' && wanted && !document.hidden;

  function schedule() {
    if (!live()) return;
    if (next < ctx.currentTime) next = ctx.currentTime + 0.06;
    while (next < ctx.currentTime + 0.18) {
      band.step(count++, next, mood);
      next += STEP;
    }
  }

  function sync() {
    if (button) {
      button.setAttribute('aria-pressed', String(wanted));
      button.querySelector('span').textContent = wanted ? 'Sound on' : 'Sound off';
    }
    if (!ctx) return;
    const change = wanted && !document.hidden ? ctx.resume() : ctx.suspend();
    change.catch(() => {});
  }

  /** Browsers only allow audio after a click or key press. */
  function wake() {
    if (ctx || !wanted) return;
    const Context = root.AudioContext || root.webkitAudioContext;
    if (!Context) return;
    ctx = new Context();
    band = createBand(ctx);
    setInterval(schedule, 40);
    sync();
  }

  const Sound = {
    STEP,
    createBand,
    mood(name) { mood = name; },
    cue(name, gap = 0) {
      if (!live() || ctx.currentTime - (cueAt[name] ?? -9) < gap) return;
      cueAt[name] = ctx.currentTime;
      band.cue(name, ctx.currentTime + 0.01);
    },
    mount(element) {
      button = element;
      button.addEventListener('click', () => {
        wanted = !wanted;
        try {
          localStorage.setItem(KEY, wanted ? 'on' : 'off');
        } catch { /* storage may be blocked */ }
        wake();
        sync();
      });
      const first = (e) => { if (!button.contains(e.target)) wake(); };
      document.addEventListener('click', first, true);
      document.addEventListener('keydown', first, true);
      document.addEventListener('visibilitychange', sync);
      document.addEventListener('click', (e) => { if (e.target.closest('button, a, summary')) Sound.cue('tap'); });
      sync();
    },
  };
  root.Sound = Sound;
})(window);
