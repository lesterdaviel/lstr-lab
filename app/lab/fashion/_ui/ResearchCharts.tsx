'use client';
// Gráficos del informe real. Solo cifras publicadas (research.ts); los índices y ratios se rotulan como cálculo propio.
import { useState } from 'react';
import { COS, CUR, METRIC, YEARS, fig, series, srcNo, type Co, type Metric } from '../_model/research';
import { C1, C2, Legend, LineChart, TableView } from './charts';

const n = (v: number, d = 0) => v.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d });
const pc = (v: number | null, d = 1) => (v === null ? 'n/p' : n(v, d) + ' %');
const FY = ['FY2022', 'FY2023', 'FY2024', 'FY2025'];

type Kind = 'salesIndex' | 'gm' | 'ebitM' | 'invRatio' | 'storesIndex' | 'growth';
const DUO: Record<Kind, { title: string; fmt: (x: number) => string; calc?: string; get: (co: Co) => (number | null)[] }> = {
  salesIndex: { title: 'Ventas netas, índice FY2022 = 100', fmt: (x) => n(x, 0), calc: 'Cálculo propio: ventas de cada año / ventas de FY2022 × 100, cada empresa en su moneda.', get: (co) => { const s = series(co, 'sales'); return s.map((v) => (v === null || !s[0] ? null : (v / s[0]) * 100)); } },
  gm: { title: 'Margen bruto publicado (%)', fmt: (x) => pc(x), get: (co) => series(co, 'gm') },
  ebitM: { title: 'Margen operativo publicado (%)', fmt: (x) => pc(x), get: (co) => series(co, 'ebitM') },
  invRatio: { title: 'Existencias a cierre / ventas netas del año (%)', fmt: (x) => pc(x), calc: 'Cálculo propio a partir de cifras publicadas. Ojo: H&M cierra en noviembre (antes de la campaña de Navidad) e Inditex en enero (tras las rebajas).', get: (co) => { const s = series(co, 'sales'), i = series(co, 'inv'); return s.map((v, k) => (v && i[k] !== null ? (i[k]! / v) * 100 : null)); } },
  storesIndex: { title: 'Tiendas a cierre, índice FY2022 = 100', fmt: (x) => n(x, 0), calc: 'Cálculo propio sobre el número de tiendas publicado (incluye franquicias).', get: (co) => { const s = series(co, 'stores'); return s.map((v) => (v === null || !s[0] ? null : (v / s[0]) * 100)); } },
  growth: { title: 'Crecimiento a tipo de cambio constante / monedas locales (%)', fmt: (x) => pc(x), get: (co) => series(co, 'growthCC') },
};

export function Duo({ kind }: { kind: Kind }) {
  const d = DUO[kind];
  const a = d.get('Inditex'), b = d.get('H&M');
  return (
    <figure className="print:break-inside-avoid">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <figcaption className="text-[15px] font-medium">{d.title}</figcaption>
        <Legend items={[{ name: 'Inditex', color: C1 }, { name: 'H&M', color: C2 }]} />
      </div>
      <LineChart title={d.title} labels={FY} fmt={d.fmt} height={220} series={[{ name: 'Inditex', color: C1, values: a }, { name: 'H&M', color: C2, values: b }]} />
      {d.calc && <p className="mt-2 text-[12px] text-mute">{d.calc}</p>}
      <TableView caption={d.title} head={['Ejercicio', 'Inditex', 'H&M']} rows={FY.map((fy, k) => [fy, a[k] === null ? 'n/p' : d.fmt(a[k]!), b[k] === null ? 'n/p' : d.fmt(b[k]!)])} />
    </figure>
  );
}

const SECTOR: Metric[] = ['growth', 'growthCC', 'gm', 'ebitM', 'net', 'onlineShare'];
const fmtFig = (co: Co, m: Metric, v: number) => (METRIC[m].kind === 'pct' ? pc(v, m === 'gm' || m === 'ebitM' || v % 1 ? 1 : 0) : METRIC[m].kind === 'money' ? `${n(v, v < 1000 && v % 1 ? 1 : 0)} ${CUR[co]}` : n(v));

export function Sector() {
  const [m, setM] = useState<Metric>('ebitM');
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-1" role="group" aria-label="Indicador">
        {SECTOR.map((k) => (
          <button key={k} type="button" aria-pressed={k === m} onClick={() => setM(k)} className={`rounded-[3px] border px-2.5 py-1 font-mono text-[11px] ${k === m ? 'border-carbon bg-carbon text-bone' : 'border-carbon/25 hover:border-accent-ink'}`}>
            {METRIC[k].label}
          </button>
        ))}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[620px] border-collapse text-[13.5px]">
          <caption className="sr-only">{METRIC[m].label} por empresa y ejercicio</caption>
          <thead>
            <tr className="font-mono text-[10px] uppercase tracking-[0.12em] text-mute">
              <th scope="col" className="py-2 pr-4 text-left font-medium">Empresa</th>
              {[1, 2, 3, 4].map((k) => <th key={k} scope="col" className="py-2 pr-4 text-right font-medium">Año {k}</th>)}
            </tr>
          </thead>
          <tbody>
            {COS.map((co) => (
              <tr key={co} className="border-t border-edge align-top">
                <th scope="row" className="py-2 pr-4 text-left font-medium">{co}</th>
                {YEARS[co].map((fy) => {
                  const f = fig(co, fy, m);
                  return (
                    <td key={fy} className="py-2 pr-4 text-right font-mono text-[12.5px] tabular-nums">
                      <span className="block text-[10px] text-mute">{fy}</span>
                      {f ? <span title={f.note}>{f.approx ? '≈ ' : ''}{fmtFig(co, m, f.value)}<sup className="ml-0.5 text-[9px] text-mute"><a href={`#src-${f.src}`} className="hover:text-accent-ink">{srcNo(f.src)}</a></sup></span> : <span className="text-mute" title="No publicado en las fuentes revisadas">n/p</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[12px] text-mute">
        n/p: no publicado en las fuentes revisadas. ≈: cifra publicada de forma aproximada. Cada empresa con su propio ejercicio fiscal; «Año 4» es el último ejercicio publicado.
        {m === 'ebitM' && ' Mango no publica resultado operativo (solo EBITDA).'}
        {m === 'net' && ' Importes en la moneda de cada empresa: no son comparables entre sí.'}
      </p>
    </div>
  );
}
