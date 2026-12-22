/* Gaon Militia - Procedural Web Audio Synthesizer (Zero External Audio Files) */

window.GM_AUDIO = (function () {
  let ctx = null;
  let noiseBuf = null;
  let muted = false;
  let jetGain = null;
  let jetSrc = null;
  let streakAudio = null;
  let deathAudio = null;
  let winnerAudio = null;

  function getStreakAudio() {
    if (!streakAudio) {
      const src = location.protocol === "file:" ? "public/streak3.mp3" : "/streak3.mp3";
      streakAudio = new Audio(src);
      streakAudio.preload = "auto";
      streakAudio.volume = 1.0;
    }
    return streakAudio;
  }

  function getDeathAudio() {
    if (!deathAudio) {
      const src = location.protocol === "file:" ? "public/death.mp3" : "/death.mp3";
      deathAudio = new Audio(src);
      deathAudio.preload = "auto";
      deathAudio.volume = 1.0;
    }
    return deathAudio;
  }

  function getWinnerAudio() {
    if (!winnerAudio) {
      const src = location.protocol === "file:" ? "public/winner.mp3" : "/winner.mp3";
      winnerAudio = new Audio(src);
      winnerAudio.preload = "auto";
      winnerAudio.volume = 1.0;
    }
    return winnerAudio;
  }

  function ensure() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      // Create reusable white noise buffer
      const len = ctx.sampleRate * 1.0;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }

  function unlock() {
    ensure();
    try {
      getStreakAudio().load();
      getDeathAudio().load();
      getWinnerAudio().load();
    } catch (_) {}
  }

  function setMuted(m) {
    muted = m;
    if (muted && jetGain && ctx) {
      jetGain.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
    }
  }

  function isMuted() {
    return muted;
  }

  function noiseBurst(dur, freq, type = "lowpass", vol = 0.25, q = 1.0) {
    const c = ensure();
    if (!c || !noiseBuf) return;
    const t = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const filt = c.createBiquadFilter();
    filt.type = type;
    filt.frequency.setValueAtTime(freq, t);
    filt.Q.value = q;
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filt);
    filt.connect(gain);
    gain.connect(c.destination);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  function tone(freq1, freq2, dur, wave = "sawtooth", vol = 0.2) {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq1, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(25, freq2), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function playShot(kind, volScale = 1.0) {
    if (muted) return;
    const v = Math.min(1, Math.max(0.08, volScale));
    switch (kind) {
      case "pistol":
        noiseBurst(0.09, 1900, "bandpass", 0.22 * v, 1.2);
        tone(340, 90, 0.08, "triangle", 0.14 * v);
        break;
      case "magnum":
        noiseBurst(0.18, 1200, "lowpass", 0.34 * v);
        tone(220, 55, 0.16, "sawtooth", 0.22 * v);
        break;
      case "uzi":
      case "smg":
        noiseBurst(0.06, 2600, "bandpass", 0.16 * v, 1.4);
        tone(420, 140, 0.05, "square", 0.07 * v);
        break;
      case "shotgun":
        noiseBurst(0.24, 950, "lowpass", 0.4 * v);
        tone(160, 42, 0.22, "sawtooth", 0.24 * v);
        break;
      case "ak47":
        noiseBurst(0.13, 1500, "lowpass", 0.28 * v);
        tone(210, 65, 0.1, "sawtooth", 0.14 * v);
        break;
      case "m4":
        noiseBurst(0.09, 2200, "bandpass", 0.22 * v, 1.0);
        tone(300, 95, 0.07, "triangle", 0.12 * v);
        break;
      case "sniper":
        noiseBurst(0.32, 1600, "lowpass", 0.45 * v);
        tone(190, 38, 0.3, "sawtooth", 0.26 * v);
        break;
      case "minigun":
        noiseBurst(0.055, 1800, "lowpass", 0.18 * v);
        tone(240, 90, 0.045, "square", 0.08 * v);
        break;
      case "rpg":
        noiseBurst(0.38, 700, "bandpass", 0.32 * v, 0.7);
        tone(140, 60, 0.3, "sawtooth", 0.18 * v);
        break;
      case "flame":
        noiseBurst(0.1, 650, "bandpass", 0.13 * v, 0.8);
        break;
      case "plasma":
        tone(1050, 260, 0.14, "sine", 0.18 * v);
        tone(680, 180, 0.11, "triangle", 0.09 * v);
        break;
      case "gas":
        noiseBurst(0.22, 1100, "bandpass", 0.2 * v, 1.8);
        tone(180, 90, 0.15, "sine", 0.12 * v);
        break;
      default:
        noiseBurst(0.08, 1800, "lowpass", 0.2 * v);
    }
  }

  function playExplosion(volScale = 1.0) {
    const v = Math.min(1, Math.max(0.12, volScale));
    noiseBurst(0.65, 420, "lowpass", 0.55 * v);
    tone(110, 28, 0.55, "sawtooth", 0.35 * v);
  }

  function playMelee() {
    noiseBurst(0.12, 2400, "highpass", 0.2);
    tone(520, 160, 0.11, "triangle", 0.15);
  }

  function playReload() {
    tone(620, 740, 0.06, "square", 0.07);
    setTimeout(() => tone(480, 620, 0.06, "square", 0.07), 130);
  }

  function playPickup() {
    tone(520, 780, 0.09, "triangle", 0.12);
    setTimeout(() => tone(780, 1040, 0.1, "triangle", 0.12), 80);
  }

  function playHit() {
    tone(1100, 700, 0.045, "square", 0.09);
  }

  function playKill() {
    tone(440, 660, 0.1, "triangle", 0.16);
    setTimeout(() => tone(660, 880, 0.16, "triangle", 0.18), 90);
  }

  function playStreak3() {
    if (muted) return;
    try {
      const sa = getStreakAudio();
      sa.currentTime = 0;
      sa.volume = 1.0;
      const p = sa.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch (_) {}
  }

  function playDeath() {
    if (muted) return;
    try {
      const da = getDeathAudio();
      da.currentTime = 0;
      da.volume = 1.0;
      const p = da.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch (_) {}
  }

  function playWinner() {
    if (muted) return;
    try {
      const wa = getWinnerAudio();
      wa.currentTime = 0;
      wa.volume = 1.0;
      const p = wa.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch (_) {}
  }

  function stopWinner() {
    if (!winnerAudio) return;
    try {
      winnerAudio.pause();
      winnerAudio.currentTime = 0;
    } catch (_) {}
  }

  function playCattle(kind = "cow", volScale = 0.8) {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const v = Math.min(1, Math.max(0.08, volScale)) * 0.18;
    const osc = c.createOscillator();
    const osc2 = c.createOscillator();
    const filt = c.createBiquadFilter();
    const gain = c.createGain();
    osc.type = "sawtooth";
    osc2.type = "triangle";

    if (kind === "buffalo") {
      // Deep hilarious bhains groan/moo
      osc.frequency.setValueAtTime(118, t);
      osc.frequency.linearRampToValueAtTime(132, t + 0.18);
      osc.frequency.exponentialRampToValueAtTime(76, t + 0.68);
      osc2.frequency.setValueAtTime(59, t);
      osc2.frequency.exponentialRampToValueAtTime(42, t + 0.68);
      filt.type = "lowpass";
      filt.frequency.setValueAtTime(340, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(v * 1.2, t + 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
    } else {
      // Classic desi cow moo!
      osc.frequency.setValueAtTime(210, t);
      osc.frequency.linearRampToValueAtTime(248, t + 0.14);
      osc.frequency.exponentialRampToValueAtTime(165, t + 0.62);
      osc2.frequency.setValueAtTime(420, t);
      osc2.frequency.exponentialRampToValueAtTime(330, t + 0.62);
      filt.type = "lowpass";
      filt.frequency.setValueAtTime(620, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(v, t + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.66);
    }
    osc.connect(filt);
    osc2.connect(filt);
    filt.connect(gain);
    gain.connect(c.destination);
    osc.start(t);
    osc2.start(t);
    osc.stop(t + 0.74);
    osc2.stop(t + 0.74);
  }

  function updateJetpack(active) {
    if (muted || !active) {
      if (jetGain && ctx) jetGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      return;
    }
    const c = ensure();
    if (!c || !noiseBuf) return;
    if (!jetSrc) {
      jetSrc = c.createBufferSource();
      jetSrc.buffer = noiseBuf;
      jetSrc.loop = true;
      const filt = c.createBiquadFilter();
      filt.type = "bandpass";
      filt.frequency.value = 360;
      filt.Q.value = 0.8;
      jetGain = c.createGain();
      jetGain.gain.value = 0;
      jetSrc.connect(filt);
      filt.connect(jetGain);
      jetGain.connect(c.destination);
      jetSrc.start();
    }
    jetGain.gain.setTargetAtTime(0.08, c.currentTime, 0.04);
  }

  return {
    unlock,
    setMuted,
    isMuted,
    playShot,
    playExplosion,
    playMelee,
    playReload,
    playPickup,
    playHit,
    playKill,
    playStreak3,
    playDeath,
    playWinner,
    stopWinner,
    playCattle,
    updateJetpack,
  };
})();
