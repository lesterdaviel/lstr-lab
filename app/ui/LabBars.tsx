'use client';
import { useState } from 'react';
import { ARMS, usd } from '../data/projects';

const METRICS = {
  time: { label: 'Tiempo', max: 480, f: (v: number) => `${v} s` },
  cost: { label: 'Coste', max: 1.2, f: usd },
};

export default function LabBars() {
  const [m, setM] = useState<keyof typeof METRICS>('time');
  const metric = METRICS[m];
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-semibold">Mismo ticket (T1), cuatro configuraciones</p>
        <div role="tablist" aria-label="Métrica" className="inline-flex border border-edge">
          {(Object.keys(METRICS) as (keyof typeof METRICS)[]).map((k) => (
            <button
              key={k}
              role="tab"
              aria-selected={m === k}
              onClick={() => setM(k)}
              className={`min-h-11 px-4 text-sm font-semibold ${m === k ? 'bg-ink text-night' : 'text-mute hover:text-ink'}`}
            >
              {METRICS[k].label}
            </button>
          ))}
        </div>
      </div>
      <ul className="mt-6 space-y-4">
        {ARMS.map((a) => (
          <li key={a.name}>
            <p className="flex justify-between gap-3 text-[14px]">
              <span className={a.solo ? 'text-cyan' : ''}>{a.name}</span>
              <span className="font-pixel text-[11px] text-mute">{a.note} · PASS</span>
            </p>
            <span className="mt-1.5 block h-9 bg-ink/5">
              <span
                style={{ width: `${(a[m] / metric.max) * 100}%` }}
                className={`flex h-full items-center whitespace-nowrap px-2.5 font-pixel text-[13px] transition-[width] duration-700 ${a.solo ? 'bg-cyan text-white' : 'bg-go text-white'}`}
              >
                {metric.f(a[m])}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-5 text-[14px] text-mute">
        {m === 'time'
          ? 'Optimizados, los agentes terminan antes, pero sobre todo porque verifican menos: Opus solo ejecuta la batería completa de pruebas al cerrar.'
          : 'Opus solo sigue siendo 2,5 veces más barato que la mejor versión con agentes.'}
      </p>
    </div>
  );
}
