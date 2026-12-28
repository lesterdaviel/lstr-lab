'use client';
import { useEffect, useRef, useState } from 'react';

// Repetición de una ejecución real: T1-autodev-2026-12-01T13-35-36 (claude-lab), 649 s comprimidos.
const END = 649;
const STAGES = [
  { id: 'planner', name: 'Planner', model: 'Sonnet · lee', from: 24, to: 54 },
  { id: 'builder', name: 'Builder', model: 'Opus · edita', from: 136, to: 180 },
  { id: 'qa', name: 'Gameplay QA', model: 'Sonnet · navegador', from: 231, to: 238, blocked: true },
  { id: 'checks', name: 'Checks + e2e', model: 'run-checks.mjs', from: 225, to: 540 },
  { id: 'evaluator', name: 'Evaluator', model: 'Sonnet · audita', from: 614, to: 623 },
];
const LOG: [number, string, string?][] = [
  [0, 'ticket T1 · los minutos de viaje en metro salen negativos'],
  [24, 'planner · lee el código y escribe la microtarea con criterios'],
  [54, 'planner · microtarea lista'],
  [136, 'builder · edita src/systems/Transit.ts'],
  [180, 'builder · cambio mínimo + prueba de regresión'],
  [225, 'checks · cadena completa y e2e en marcha'],
  [231, 'gameplay-qa · intenta jugar la zona del metro'],
  [238, 'gameplay-qa · BLOCKED: sin navegador en el laboratorio', 'warn'],
  [540, 'checks · terminados'],
  [614, 'evaluator · audita diff y pruebas'],
  [623, 'evaluator · PASS', 'pass'],
  [649, 'corrector oculto · PASS · 649 s · $1,43', 'pass'],
];

export default function AgentReplay() {
  const [t, setT] = useState(END);
  const [playing, setPlaying] = useState(false);
  const started = useRef(false);
  const box = useRef<HTMLDivElement>(null);

  // Arranca sola la primera vez que se ve (salvo con "reducir movimiento").
  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const stop = () => {if(motion.matches){started.current=true;setPlaying(false);setT(END)}};
    if (motion.matches) return;
    motion.addEventListener('change',stop);
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !started.current) {
        started.current = true;
        setT(0);
        setPlaying(true);
      }
    }, { threshold: 0.4 });
    if (box.current) io.observe(box.current);
    return () => {io.disconnect();motion.removeEventListener('change',stop)};
  }, []);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setT((v) => {
      if (v + 3 >= END) {
        setPlaying(false);
        return END;
      }
      return v + 3;
    }), 50);
    return () => clearInterval(id);
  }, [playing]);

  const state = (s: (typeof STAGES)[number]) => (t < s.from ? 'idle' : t < s.to ? 'run' : s.blocked ? 'blocked' : 'done');
  const shown = LOG.filter(([at]) => at <= t);

  return (
    <div id="repeticion" ref={box} className="hud p-5 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-semibold text-lg">Repetición real · tarea T1 · 649 s · 1,43 $ · <time dateTime="2026-12-01">1 de diciembre de 2026</time></p>
          <p className="mt-2 text-mute">Recreación visual acelerada del registro de /autodev. Los tiempos y el coste corresponden a esta ejecución individual.</p>
          <p className="mt-1 font-pixel text-[28px] text-cyan" aria-live="off">t = {t} s</p>
        </div>
        <button type="button" className="btn" onClick={() => { if(t===END)setT(0); started.current=true; setPlaying(!playing); }}>
          <span className="key">▶</span>{playing ? 'Pausar' : t === END ? 'Repetir ejecución' : 'Continuar'}
        </button>
      </div>

      <div className="mt-5 h-1.5 rounded-full bg-ink/10"><div className="h-full bg-go" style={{ width: `${(t / END) * 100}%` }} /></div>

      <ol className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {STAGES.map((s) => {
          const st = state(s);
          return (
            <li
              key={s.id}
              className={`rounded-xl border p-3 transition-colors ${
                st === 'run' ? 'border-go bg-go/15' : st === 'done' ? 'border-pass/60' : st === 'blocked' ? 'border-ink/40 bg-ink/5' : 'border-edge opacity-60'
              }`}
            >
              <p className="font-pixel text-[11px] text-mute">{s.model}</p>
              <p className="mt-1 font-semibold">{s.name}</p>
              <p className={`mt-1 font-pixel text-[11px] ${st === 'done' ? 'text-pass' : st === 'run' ? 'text-go' : 'text-mute'}`}>
                {st === 'idle' ? 'en espera' : st === 'run' ? 'trabajando…' : st === 'blocked' ? 'BLOCKED' : `${s.to - s.from} s · ok`}
              </p>
            </li>
          );
        })}
      </ol>

      <div className="mt-6 min-h-[220px] overflow-hidden rounded-xl border border-edge bg-night p-4 font-mono text-[13px] leading-relaxed" role="log" aria-live="off" aria-label="Registro de la ejecución">
        <div className="flex min-h-[188px] flex-col justify-end">
          {shown.slice(-9).map(([at, msg, k]) => (
            <p key={at} className={k === 'pass' ? 'text-pass' : k === 'warn' ? 'font-semibold text-ink' : 'text-mute'}>
              <span className="text-cyan">{String(at).padStart(3, '0')}s</span> {msg}
            </p>
          ))}
        </div>
      </div>
      {t === END && (
        <p className="mt-4 text-mute">
          Esta es la versión original. El mismo ticket con Opus solo: <b className="text-cyan">453 s y $0,40</b>. Tras optimizar los agentes, la tarea bajó a{' '}
          <b className="text-go">176 s</b> de mediana. <a href="#lab" className="underline">Ver laboratorio</a>
        </p>
      )}
    </div>
  );
}
