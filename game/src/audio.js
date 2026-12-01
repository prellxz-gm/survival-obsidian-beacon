// audio.js — WebAudio beeps only, no audio files. Lazily created on the
// first user gesture so the page never needs autoplay permission.

export function createAudio() {
  const a = { ctx: null, muted: false };
  a.ensure = function ensureAudio() {
    if (a.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      a.ctx = new AC();
    } catch (e) { a.ctx = null; }
  };
  a.beep = function beep(freq, dur, type, vol) {
    if (!a.ctx || a.muted) return;
    try {
      const o = a.ctx.createOscillator();
      const g = a.ctx.createGain();
      o.type = type || 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(vol || 0.08, a.ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, a.ctx.currentTime + dur);
      o.connect(g); g.connect(a.ctx.destination);
      o.start(); o.stop(a.ctx.currentTime + dur);
    } catch (e) { /* audio is decoration, never fatal */ }
  };
  a.gather = function gatherSound() { a.beep(520, 0.12, 'triangle', 0.09); a.beep(780, 0.1, 'triangle', 0.06); };
  a.swing = function swingSound() { a.beep(220, 0.09, 'sawtooth', 0.05); };
  a.bite = function biteSound() { a.beep(140, 0.16, 'sawtooth', 0.1); a.beep(90, 0.2, 'square', 0.06); };
  a.hurt = function hurtSound() { a.beep(110, 0.25, 'square', 0.08); };
  a.kill = function killSound() { a.beep(660, 0.1, 'triangle', 0.08); a.beep(880, 0.14, 'triangle', 0.08); };
  a.craft = function craftSound() { a.beep(440, 0.1, 'triangle', 0.09); a.beep(660, 0.12, 'triangle', 0.09); };
  a.eat = function eatSound() { a.beep(600, 0.08, 'sine', 0.07); a.beep(500, 0.1, 'sine', 0.07); };
  a.storm = function stormSound() { a.beep(70, 0.8, 'sawtooth', 0.09); a.beep(55, 1.0, 'sawtooth', 0.07); };
  a.win = function winSound() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => a.beep(f, 0.3, 'triangle', 0.09), i * 140)); };
  a.gameOver = function gameOverSound() { [330, 262, 196, 131].forEach((f, i) => setTimeout(() => a.beep(f, 0.4, 'sawtooth', 0.07), i * 180)); };
  return a;
}
