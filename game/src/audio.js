// Lantern Cup Soccer — tiny WebAudio effects, synthesised on the spot:
// a kick thump, a referee's whistle and a goal cheer. No audio files,
// no network. Everything is guarded: in a headless screenshot run there
// is no gesture and no sound, and the game must not care.

export function createAudio() {
  let ctx = null;
  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      return null;
    }
    return ctx;
  }
  function tone(freq, dur, type, gain, when = 0) {
    const ac = ensure();
    if (!ac) return;
    try {
      const t = ac.currentTime + when;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch {
      // Sound is garnish; a failure here never stops the game.
    }
  }
  return {
    kick() {
      tone(150, 0.09, 'sine', 0.25);
      tone(70, 0.12, 'triangle', 0.2);
    },
    whistle(long = false) {
      tone(2200, long ? 0.5 : 0.18, 'square', 0.08);
      if (long) tone(2200, 0.5, 'square', 0.08, 0.55);
    },
    goal() {
      tone(523, 0.14, 'triangle', 0.2);
      tone(659, 0.14, 'triangle', 0.2, 0.12);
      tone(784, 0.3, 'triangle', 0.22, 0.24);
      tone(2200, 0.4, 'square', 0.05, 0.1);
    },
  };
}
