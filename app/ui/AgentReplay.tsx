'use client';
import { useEffect, useRef, useState } from 'react';
import { LAB, RUN, SOLO, usd } from '../data/projects';

// Recreación acelerada de una ejecución real (RUN, en data/projects): los instantes salen de su registro. No es en vivo.
const END = RUN.seconds;
const STEP = 3; // segundos del registro por cada TICK
const TICK = 50; // ms
const SPEED = (STEP * 1000) / TICK;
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
  [END, `corrector oculto · PASS · ${END} s · ${usd(RUN.cost)}`, 'pass'],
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
      if (v + STEP >= END) {
        setPlaying(false);
        return END;
      }
      return v + STEP;
    }), TICK);
    return () => clearInterval(id);
  }, [playing]);

  const toggle = () => {
    started.current = true; // a partir de aquí manda el visitante: ya no arranca sola
    if (!playing && t === END) setT(0);
    setPlaying(!playing);
  };
  const restart = () => {
    started.current = true;
    setT(0);
    setPlaying(true);
  };

  const state = (s: (typeof STAGES)[number]) => (t < s.from ? 'idle' : t < s.to ? 'run' : s.blocked ? 'blocked' : 'done');
  const shown = LOG.filter(([at]) => at <= t);

  return (
    <div id="repeticion" ref={box} className="hud p-5 md:p-8">
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-5">
        <div>
          <p className="text-[clamp(20px,2vw,26px)] font-semibold leading-tight">Repetición real · Tarea {RUN.task}</p>
          <p className="mt-2 font-mono text-[15px]">
            {RUN.seconds} s · {usd(RUN.cost)} · <time dateTime={RUN.iso}>{RUN.date}</time>
          </p>
          <p className="mt-3 max-w-[58ch] text-mute">
            Recreación visual acelerada de una ejecución real. Los tiempos y costes corresponden al registro original{' '}
            <span className="break-all font-mono text-[13px]">{RUN.id}</span>.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn" onClick={toggle}>{playing ? 'Pausar' : t === END || t === 0 ? 'Reproducir' : 'Continuar'}</button>
          <button type="button" className="btn btn-ghost" onClick={restart}>Reiniciar</button>
        </div>
      </div>

      <p className="mt-6 flex flex-wrap items-baseline justify-between gap-x-6 font-mono text-[13px] text-mute">
        <span><b className="text-[26px] font-semibold tabular-nums text-ink">{t} s</b> de {END} s del registro</span>
        <span>Velocidad ×{SPEED}</span>
      </p>
      <div role="progressbar" aria-label="Avance de la repetición" aria-valuemin={0} aria-valuemax={END} aria-valuenow={t} className="mt-2 h-1.5 bg-ink/10">
        <div className="h-full bg-go" style={{ width: `${(t / END) * 100}%` }} />
      </div>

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
      <div className="mt-5 max-w-[72ch] text-mute">
        <p>
          <b className="text-ink">Una ejecución no es una mediana.</b> Estos {END} s son una sola ejecución en modo BALANCED. Las medianas del{' '}
          <a href="#resultados" className="underline underline-offset-4">laboratorio</a> ({LAB.before} → {LAB.after} s) salen de tres ejecuciones por versión en
          modo ECO, así que no se comparan directamente con esta.
        </p>
        <p className="mt-2">El mismo ticket con Opus solo, también una única ejecución: {SOLO.seconds} s y {usd(SOLO.cost)}.</p>
      </div>
    </div>
  );
}
