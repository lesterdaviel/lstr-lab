'use client';
// LSTR STUDIO: carga el dataset solo al abrir el caso (una vez por sesión) y monta cada módulo bajo demanda.
import dynamic from 'next/dynamic';
import { useEffect, useMemo, useState } from 'react';
import { DATA_BYTES, DATA_URL } from '../_model/manifest';
import { ALL, MONTHS, MSTART, decode, dayOf, iso, type DB, type Filter } from '../_model/kpi';

let pending: Promise<DB> | null = null;
let report: (pct: number) => void = () => {};
// Progreso real: bytes recibidos frente al tamaño del archivo (DATA_BYTES, sin comprimir, igual que lo que entrega el stream).
const loadDB = (onPct: (pct: number) => void) => {
  report = onPct;
  return (pending ??= fetch(DATA_URL)
    .then(async (r) => {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const reader = r.body?.getReader();
      if (!reader) return r.json();
      const parts: Uint8Array[] = [];
      for (let got = 0; ; ) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value);
        got += value.length;
        report(Math.min(99, Math.floor((got * 100) / DATA_BYTES)));
      }
      return JSON.parse(await new Blob(parts as BlobPart[]).text());
    })
    .then(decode)
    .catch((e) => {
      pending = null;
      throw e;
    }));
};

export type ModProps = { db: DB; f: Filter; setF: (f: Filter) => void };
const Loading = () => <p className="py-16 font-mono text-[12px] text-mute">Calculando…</p>;
const TABS = [
  { id: 'dashboard', label: 'Dashboard', C: dynamic(() => import('./Dashboard'), { loading: Loading }), filters: 'all' },
  { id: 'producto', label: 'Producto', C: dynamic(() => import('./Product'), { loading: Loading }), filters: 'all' },
  { id: 'clientes', label: 'Clientes', C: dynamic(() => import('./Customers'), { loading: Loading }), filters: 'none' },
  { id: 'marketing', label: 'Marketing', C: dynamic(() => import('./Marketing'), { loading: Loading }), filters: 'period' },
  { id: 'moda', label: 'Fashion intelligence', C: dynamic(() => import('./Fashion'), { loading: Loading }), filters: 'none' },
  { id: 'simulador', label: 'Simulador', C: dynamic(() => import('./Simulator'), { loading: Loading }), filters: 'none' },
  { id: 'insights', label: 'LSTR Insights', C: dynamic(() => import('./Insights'), { loading: Loading }), filters: 'none' },
] as const;

// Periodos predefinidos: todo, años, trimestres, meses o personalizado.
const PERIODS: [string, string, number, number][] = [
  ['all', 'Todo (24 meses)', 0, 730],
  ['y2025', 'Año 2025', 366, 730],
  ['y2024', 'Año 2024', 0, 365],
  ...[2025, 2024].flatMap((y) => [4, 3, 2, 1].map((q): [string, string, number, number] => {
    const m = (y - 2024) * 12 + (q - 1) * 3;
    return [`q${y}-${q}`, `T${q} ${y}`, MSTART[m], MSTART[m + 3] - 1];
  })),
  ...Array.from({ length: 24 }, (_, k): [string, string, number, number] => {
    const m = 23 - k;
    return [`m${m}`, `${MONTHS[m % 12]} ${m < 12 ? 2024 : 2025}`, MSTART[m], MSTART[m + 1] - 1];
  }),
];
const periodKey = (f: Filter) => PERIODS.find((p) => p[2] === f.from && p[3] === f.to)?.[0] ?? 'custom';

function Sel({ label, value, onChange, children, disabled, wide }: { label: string; value: string | number; onChange: (v: string) => void; children: React.ReactNode; disabled?: boolean; wide?: boolean }) {
  return (
    <label className={`flex min-w-0 flex-col gap-1 ${wide ? 'col-span-2 md:col-span-1' : ''}`}>
      <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-mute">{label}</span>
      <select name={label} disabled={disabled} value={value} onChange={(e) => onChange(e.target.value)} className="h-10 min-w-0 rounded-[3px] border border-carbon/25 bg-hud px-2 text-[13px] disabled:opacity-40">
        {children}
      </select>
    </label>
  );
}

function Filters({ db, f, setF, mode }: { db: DB; f: Filter; setF: (f: Filter) => void; mode: string }) {
  const pk = periodKey(f);
  const prods = db.products.map((p, k) => ({ ...p, k })).filter((p) => (f.cat < 0 || p.cat === f.cat) && (f.coll < 0 || p.coll === f.coll));
  const setDate = (key: 'from' | 'to', v: string) => {
    if (!v) return;
    const d = Math.max(0, Math.min(db.D - 1, dayOf(v)));
    const n = { ...f, [key]: d };
    if (n.from > n.to) n[key === 'from' ? 'to' : 'from'] = d;
    setF(n);
  };
  return (
    <div className="z-20 -mx-5 mb-8 md:sticky md:top-0 border-b border-edge bg-bone/95 px-5 py-3 backdrop-blur-[2px] print:static md:-mx-8 md:px-8">
      <div className={`grid gap-3 ${mode === 'all' ? 'grid-cols-2 md:grid-cols-[1.3fr_repeat(4,1fr)_1.4fr]' : 'grid-cols-2 md:grid-cols-[1.3fr_1fr_1fr_3fr]'}`}>
        <Sel wide label="Periodo" value={pk} onChange={(v) => {
          if (v === 'custom') return setF({ ...f });
          const p = PERIODS.find((x) => x[0] === v)!;
          setF({ ...f, from: p[2], to: p[3] });
        }}>
          {PERIODS.map((p) => <option key={p[0]} value={p[0]}>{p[1]}</option>)}
          <option value="custom">Personalizado</option>
        </Sel>
        <label className="flex flex-col gap-1">
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-mute">Desde</span>
          <input type="date" name="desde" min={iso(0)} max={iso(db.D - 1)} value={iso(f.from)} onChange={(e) => setDate('from', e.target.value)} className="h-10 rounded-[3px] border border-carbon/25 bg-hud px-2 font-mono text-[12px]" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-mute">Hasta</span>
          <input type="date" name="hasta" min={iso(0)} max={iso(db.D - 1)} value={iso(f.to)} onChange={(e) => setDate('to', e.target.value)} className="h-10 rounded-[3px] border border-carbon/25 bg-hud px-2 font-mono text-[12px]" />
        </label>
        {mode === 'all' ? (
          <>
            <Sel label="Canal" value={f.ch} onChange={(v) => setF({ ...f, ch: +v })}>
              <option value={0}>Todos</option><option value={1}>Tienda</option><option value={2}>Online</option>
            </Sel>
            <Sel label="Categoría" value={f.cat} onChange={(v) => setF({ ...f, cat: +v, prod: -1 })}>
              <option value={-1}>Todas</option>
              {db.cats.map((c, k) => <option key={c} value={k}>{c}</option>)}
            </Sel>
            <div className="col-span-2 grid grid-cols-2 gap-3 md:col-span-1">
              <Sel label="Colección" value={f.coll} onChange={(v) => setF({ ...f, coll: +v, prod: -1 })}>
                <option value={-1}>Todas</option>
                {db.colls.map((c, k) => <option key={c.code} value={k}>{c.code}</option>)}
              </Sel>
              <Sel label="Producto" value={f.prod} onChange={(v) => setF({ ...f, prod: +v })}>
                <option value={-1}>Todos</option>
                {prods.map((p) => <option key={p.sku} value={p.k}>{p.name}</option>)}
              </Sel>
            </div>
          </>
        ) : (
          <p className="col-span-2 self-end pb-2 text-[12px] text-mute md:col-span-1">Este módulo solo usa el periodo. Canal, categoría y producto se aplican en Dashboard y Producto.</p>
        )}
      </div>
      {(f.ch || f.cat >= 0 || f.coll >= 0 || f.prod >= 0 || pk !== 'y2025') && (
        <button type="button" onClick={() => setF({ ...ALL(db), from: 366 })} className="mt-2 font-mono text-[11px] text-accent-ink underline-offset-4 hover:underline">Restablecer filtros</button>
      )}
    </div>
  );
}

export default function Studio() {
  const [db, setDb] = useState<DB | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tab, setTab] = useState<string>('dashboard');
  const [f, setF] = useState<Filter | null>(null);
  const [pct, setPct] = useState(0);
  const load = () => {
    setErr(null);
    loadDB(setPct).then((d) => {
      setDb(d);
      setF((x) => x ?? { ...ALL(d), from: 366 }); // por defecto, año 2025 frente a 2024
    }, (e) => setErr(String(e.message ?? e)));
  };
  useEffect(() => {
    const h = location.hash.slice(1);
    if (TABS.some((t) => t.id === h)) setTab(h);
    load();
  }, []);
  const pick = (id: string) => {
    setTab(id);
    history.replaceState(null, '', '#' + id);
  };
  const T = useMemo(() => TABS.find((t) => t.id === tab) ?? TABS[0], [tab]);
  return (
    <div id="explorar" className="scroll-mt-4">
      <div role="tablist" aria-label="Módulos del caso" className="-mx-5 flex gap-1 overflow-x-auto border-b border-carbon px-5 md:-mx-8 md:px-8 print:hidden">
        {TABS.map((t) => (
          <button key={t.id} role="tab" type="button" aria-selected={t.id === tab} onClick={() => pick(t.id)}
            className={`whitespace-nowrap border-b-2 px-3 pb-2.5 pt-3 text-[14px] transition-colors ${t.id === tab ? 'border-accent-ink font-medium text-carbon' : 'border-transparent text-mute hover:text-carbon'}`}>
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" aria-label={T.label} className="pt-6">
        {err ? (
          <div className="py-12">
            <p className="text-[14px]">No se pudo cargar el dataset ({err}).</p>
            <button type="button" className="btn btn-ghost mt-4" onClick={load}>Reintentar</button>
          </div>
        ) : !db || !f ? (
          <p className="py-16 font-mono text-[12px] text-mute">Cargando dataset sintético: <span className="tabular-nums">{pct} %</span> de {Math.round(DATA_BYTES / 1024)} KB</p>
        ) : (
          <>
            {T.filters !== 'none' && <Filters db={db} f={f} setF={setF} mode={T.filters} />}
            <T.C db={db} f={f} setF={setF} />
          </>
        )}
      </div>
    </div>
  );
}
