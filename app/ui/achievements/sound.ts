import type { Rarity } from './catalog';

// Sonidos originales sintetizados con Web Audio (sin archivos). El contexto solo se crea tras un gesto
// del visitante: los logros nacen siempre de una interacción, nunca hay reproducción automática al cargar.
let ctx: AudioContext | null = null;
type N = [freq: number, at: number, dur: number, type?: OscillatorType, vol?: number];

const SCORE: Record<Rarity, N[]> = {
  common: [[1318.5, 0, 0.9, 'sine', 0.8], [2637, 0, 0.5, 'sine', 0.18]],
  uncommon: [[987.8, 0, 0.5], [1318.5, 0.12, 0.9]],
  rare: [1046.5, 1318.5, 1568, 1975.5].map((f, i): N => [f, i * 0.035, 1.3, 'triangle', 0.5]),
  epic: [[523.3, 0, 0.5, 'triangle'], [659.3, 0.11, 0.5, 'triangle'], [784, 0.22, 0.5, 'triangle'], [1046.5, 0.33, 1.4, 'triangle'], [1568, 0.33, 1.4, 'sine', 0.35]],
  legendary: [[392, 0, 0.18, 'sawtooth', 0.35], [523.3, 0.16, 0.18, 'sawtooth', 0.35], [659.3, 0.32, 0.18, 'sawtooth', 0.35], [784, 0.48, 1.3, 'sawtooth', 0.4], [1568, 0.48, 1.3, 'sine', 0.3], [2093, 0.62, 1, 'sine', 0.15]],
  mythic: [[130.8, 0, 3.2, 'sine', 0.6], [196, 0.05, 3.2, 'sine', 0.45], [329.6, 0.1, 3.1, 'triangle', 0.3], [784, 0.5, 1.6, 'sine', 0.35], [1046.5, 0.95, 1.6, 'sine', 0.35], [1318.5, 1.4, 2.2, 'sine', 0.35], [1568, 1.4, 2.2, 'sine', 0.2]],
};

export function chime(r: Rarity) {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    const t0 = ctx.currentTime + 0.02;
    const out = ctx.createGain();
    out.gain.value = 0.11; // volumen discreto
    const lp = ctx.createBiquadFilter();
    lp.frequency.value = r === 'legendary' ? 2600 : 7000;
    out.connect(lp).connect(ctx.destination);
    for (const [f, at, dur, type = 'sine', vol = 0.6] of SCORE[r]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.value = f;
      const s = t0 + at;
      const atk = r === 'mythic' && f < 400 ? 0.6 : 0.008;
      g.gain.setValueAtTime(0, s);
      g.gain.linearRampToValueAtTime(vol, s + atk);
      g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
      o.connect(g).connect(out);
      o.start(s);
      o.stop(s + dur + 0.05);
    }
  } catch {} // sin Web Audio: el logro se muestra igual, en silencio
}
