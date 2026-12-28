'use client';
import { useEffect, useRef, useState } from 'react';
import { DOTA } from '../data/projects';

// Desenlaces y su frecuencia real en 600 carreras simuladas (README del juego, balance BAL-01).
export const OUT = [
  ['Candidato a GOAT', 0.8],
  ['Leyenda de Dota', 5.7],
  ['Superestrella', 5.0],
  ['Campeón', 4.7],
  ['Estrella internacional', 3.3],
  ['Veterano respetado', 11.2],
  ['Journeyman', 11.7],
  ['Profesional regional', 18.5],
  ['Jugador de Tier 3', 25.5],
  ['Promesa que nunca explotó', 13.7],
] as const;
const TOTAL = OUT.reduce((s, [, p]) => s + p, 0);

export function pick() {
  let r = Math.random() * TOTAL;
  return OUT.findIndex(([, p]) => (r -= p) < 0);
}

export default function CareerRoll() {
  const [shown, setShown] = useState<number | null>(null);
  const [rolling, setRolling] = useState(false);
  const [tally, setTally] = useState<number[]>(() => OUT.map(() => 0));
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  useEffect(() => () => clearInterval(timer.current), []);

  const roll = () => {
    if (rolling) return;
    const final = pick();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return land(final);
    setRolling(true);
    let n = 0;
    timer.current = setInterval(() => {
      setShown(Math.floor(Math.random() * OUT.length));
      if (++n > 14) {
        clearInterval(timer.current);
        land(final);
      }
    }, 70);
  };
  const land = (i: number) => {
    setShown(i);
    setRolling(false);
    setTally((t) => t.map((v, j) => (j === i ? v + 1 : v)));
  };

  const runs = tally.reduce((a, b) => a + b, 0);
  const max = Math.max(...OUT.map(([, p]) => p));

  return (
    <div className="hud grid gap-8 p-6 md:grid-cols-[1fr_1.15fr] md:p-8">
      <div>
        <p className="font-pixel text-[12px] text-mute">Prueba el motor</p>
        <h3 className="mt-2 text-2xl font-extrabold">Simula una carrera</h3>
        <p className="mt-2 text-mute">Cada tirada usa la frecuencia real de cada desenlace en {DOTA.careers} carreras simuladas por el juego.</p>
        <div className="mt-6 min-h-[112px] border border-edge bg-night p-5" aria-live="polite">
          {shown === null ? (
            <p className="text-mute">Tu jugador de 16 años espera su primera oportunidad…</p>
          ) : (
            <>
              <p className={`text-[clamp(22px,2.6vw,30px)] font-extrabold leading-tight ${rolling ? 'text-mute' : shown <= 4 ? 'text-go' : ''}`}>
                {OUT[shown][0]}
              </p>
              {!rolling && (
                <p className="mt-1 font-pixel text-[12px] text-mute">
                  Le pasa al {OUT[shown][1].toLocaleString('es-ES')} % de las carreras
                </p>
              )}
            </>
          )}
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <button type="button" onClick={roll} disabled={rolling} className="btn disabled:opacity-60">
            <span className="key">↻</span>
            {runs ? 'Otra carrera' : 'Simular carrera'}
          </button>
          {runs > 0 && <span className="font-pixel text-[12px] text-mute">{runs} {runs === 1 ? 'carrera' : 'carreras'}</span>}
        </div>
      </div>

      <ul className="space-y-1.5 self-center" aria-label="Frecuencia de cada desenlace">
        {OUT.map(([t, p], i) => (
          <li key={t} className="grid grid-cols-[minmax(0,11em)_minmax(0,1fr)] items-center gap-3 text-[14px]">
            <span className={`truncate ${shown === i && !rolling ? 'font-semibold text-ink' : 'text-mute'}`}>{t}</span>
            <span className="relative h-5 bg-ink/5">
              <span style={{ width: `${(p / max) * 100}%` }} className={`absolute inset-y-0 left-0 ${i <= 4 ? 'bg-go/70' : 'bg-ink/20'}`} />
              <span className="absolute inset-y-0 left-1.5 flex items-center font-pixel text-[11px]">{p.toLocaleString('es-ES')} %</span>
              {tally[i] > 0 && (
                <span className="absolute inset-y-0 right-1.5 flex items-center font-pixel text-[11px] text-cyan">×{tally[i]}</span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
