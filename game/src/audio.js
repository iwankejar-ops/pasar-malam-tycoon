// Pasar Malam Tycoon — tiny WebAudio synth: every sound is generated, no files.
let ctx = null;
let muted = false;

export function setMuted(m) {
  muted = m;
}
export function isMuted() {
  return muted;
}

function ac() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return null;
    }
  }
  if (ctx && ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq, dur, type, vol, when = 0, slideTo = null) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + when;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol || 0.12, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

export const sfx = {
  click() { tone(660, 0.07, 'triangle', 0.08); },
  coin() { tone(988, 0.09, 'sine', 0.12); tone(1319, 0.14, 'sine', 0.1, 0.07); },
  build() { tone(220, 0.12, 'square', 0.07); tone(330, 0.12, 'square', 0.07, 0.09); tone(440, 0.18, 'square', 0.08, 0.18); },
  pop() { tone(520, 0.06, 'sine', 0.09, 0, 880); },
  angry() { tone(196, 0.18, 'sawtooth', 0.06, 0, 130); },
  dayEnd() { tone(523, 0.12, 'triangle', 0.1); tone(659, 0.12, 'triangle', 0.1, 0.11); tone(784, 0.22, 'triangle', 0.11, 0.22); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, 'triangle', 0.11, i * 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.22, 'triangle', 0.09, i * 0.15)); },
};
