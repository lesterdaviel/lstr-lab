'use client';
// Gráficos SVG propios (sin librerías): ejes discretos, marcas finas, etiquetas directas, tooltip al pasar y tabla accesible.
// Paleta validada (CVD y contraste sobre #FAF9F6): serie 1 #C23D0B, serie 2 #1D6FA3; el gris solo como contexto/comparación.
import { useEffect, useRef, useState, type ReactNode } from 'react';

export const C1 = '#C23D0B';
export const C2 = '#1D6FA3';
export const CTX = '#8F8C86';

export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}
const nice = (max: number, n = 4) => {
  if (max <= 0) return [0, 1];
  const raw = max / n;
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw) ?? raw;
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, k) => k * step);
};

export function TableView({ head, rows, caption }: { head: string[]; rows: (string | number)[][]; caption?: string }) {
  return (
    <details className="mt-3 text-[13px] print:hidden">
      <summary className="cursor-pointer font-mono text-[11px] uppercase tracking-[0.14em] text-mute hover:text-accent-ink">Ver tabla de datos</summary>
      <div className="mt-2 max-h-80 overflow-auto border-t border-edge">
        <table className="w-full border-collapse font-mono text-[12px] tabular-nums">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr>{head.map((h) => <th key={h} scope="col" className="sticky top-0 bg-hud py-1.5 pr-3 text-left font-medium text-mute">{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r, k) => (
              <tr key={k} className="border-t border-edge/70">{r.map((c, j) => <td key={j} className="py-1 pr-3">{c}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export function Legend({ items }: { items: { name: string; color: string; dashed?: boolean }[] }) {
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-1 font-mono text-[11px] text-mute">
      {items.map((s) => (
        <span key={s.name} className="inline-flex items-center gap-2">
          <svg width="18" height="6" aria-hidden><line x1="0" y1="3" x2="18" y2="3" stroke={s.color} strokeWidth="2" strokeDasharray={s.dashed ? '4 3' : undefined} /></svg>
          {s.name}
        </span>
      ))}
    </div>
  );
}

type Series = { name: string; color: string; values: (number | null)[]; dashed?: boolean };
export function LineChart({ labels, series, fmt, height = 240, title }: { labels: string[]; series: Series[]; fmt: (x: number) => string; height?: number; title: string }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const L = 56, R = 16, T = 12, B = 26;
  const n = labels.length;
  const vals = series.flatMap((s) => s.values.map((v) => v ?? 0));
  const pos = nice(Math.max(1, ...vals));
  const step = pos[1] - pos[0], lo = Math.min(0, ...vals);
  const neg = lo < 0 ? Array.from({ length: Math.ceil(-lo / step) }, (_, i) => -(i + 1) * step).reverse() : [];
  const ticks = [...neg, ...pos];
  const top = ticks[ticks.length - 1], bot = ticks[0];
  const iw = Math.max(10, w - L - R), ih = height - T - B;
  const x = (k: number) => L + (n <= 1 ? iw / 2 : (k / (n - 1)) * iw);
  const y = (v: number) => T + ih - ((v - bot) / (top - bot)) * ih;
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 64))));
  const path = (vals: (number | null)[]) => vals.map((v, k) => (v === null ? '' : `${k && vals[k - 1] !== null ? 'L' : 'M'}${x(k).toFixed(1)},${y(v).toFixed(1)}`)).join('');
  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const k = Math.round(((e.clientX - r.left) / r.width) * (n - 1));
    setHover(Math.max(0, Math.min(n - 1, k)));
  };
  return (
    <figure ref={ref} className="relative">
      <figcaption className="sr-only">{title}</figcaption>
      {w > 0 && (
        <svg width={w} height={height} role="img" aria-label={title} className="block overflow-visible">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={L} x2={w - R} y1={y(t)} y2={y(t)} stroke="#D6D3CC" strokeWidth="1" />
              <text x={L - 8} y={y(t) + 4} textAnchor="end" className="fill-mute font-mono text-[10px]">{fmt(t)}</text>
            </g>
          ))}
          {labels.map((l, k) => (k % every === 0 || k === n - 1) && (
            <text key={k} x={x(k)} y={height - 6} textAnchor="middle" className="fill-mute font-mono text-[10px]">{l}</text>
          ))}
          {series.map((s) => (
            <path key={s.name} d={path(s.values)} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeDasharray={s.dashed ? '5 4' : undefined} />
          ))}
          {series.map((s) => s.values.map((v, k) => v !== null && n <= 31 && <circle key={s.name + k} cx={x(k)} cy={y(v)} r="3" fill={s.color} stroke="#FAF9F6" strokeWidth="2" />))}
          {hover !== null && (
            <g pointerEvents="none">
              <line x1={x(hover)} x2={x(hover)} y1={T} y2={T + ih} stroke="#111" strokeOpacity=".25" />
              {series.map((s) => s.values[hover] !== null && <circle key={s.name} cx={x(hover)} cy={y(s.values[hover]!)} r="4.5" fill={s.color} stroke="#FAF9F6" strokeWidth="2" />)}
            </g>
          )}
          <rect x={L} y={T} width={iw} height={ih} fill="transparent" onPointerMove={onMove} onPointerLeave={() => setHover(null)} />
        </svg>
      )}
      {hover !== null && w > 0 && (
        <div className="hud pointer-events-none absolute z-10 min-w-40 px-3 py-2 font-mono text-[11px]" style={{ left: Math.min(x(hover) + 12, w - 180), top: 8 }}>
          <div className="mb-1 text-mute">{labels[hover]}</div>
          {series.map((s) => (
            <div key={s.name} className="flex justify-between gap-4">
              <span className="inline-flex items-center gap-1.5"><span className="inline-block h-0.5 w-3" style={{ background: s.color }} />{s.name}</span>
              <b className="font-medium">{s.values[hover] === null ? 'n/d' : fmt(s.values[hover]!)}</b>
            </div>
          ))}
        </div>
      )}
    </figure>
  );
}

// Barras horizontales con etiqueta, valor y nota. Valores negativos se dibujan hacia la izquierda desde el cero.
export function Bars({ rows, fmt, color = C1, note, label = 'Valor' }: { rows: { key: string; label: ReactNode; value: number; note?: ReactNode; swatch?: string }[]; fmt: (x: number) => string; color?: string; note?: string; label?: string }) {
  const max = Math.max(1e-9, ...rows.map((r) => Math.abs(r.value)));
  const neg = rows.some((r) => r.value < 0);
  return (
    <div role="table" aria-label={label} className="text-[13px]">
      {rows.map((r) => (
        <div role="row" key={r.key} className="group grid grid-cols-[minmax(92px,0.9fr)_minmax(0,2fr)_auto] items-center gap-3 border-t border-edge/70 py-1.5 first:border-t-0">
          <span role="cell" className="flex min-w-0 items-center gap-2 truncate">
            {r.swatch && <span className="inline-block h-3 w-3 shrink-0 rounded-[2px] border border-carbon/20" style={{ background: r.swatch }} />}
            {r.label}
          </span>
          <span role="cell" className="relative h-3" aria-hidden>
            {neg && <span className="absolute inset-y-[-3px] left-1/2 w-px bg-carbon/30" />}
            <span
              className="absolute inset-y-0 rounded-[2px] transition-[width] duration-300 group-hover:opacity-80"
              style={neg
                ? { background: r.value < 0 ? C1 : '#3c3d3f', width: `${(Math.abs(r.value) / max) * 50}%`, [r.value < 0 ? 'right' : 'left']: '50%' }
                : { background: color, width: `${(r.value / max) * 100}%`, left: 0 }}
            />
          </span>
          <span role="cell" className="whitespace-nowrap text-right font-mono text-[12px] tabular-nums">
            {fmt(r.value)}{r.note !== undefined && <span className="ml-2 text-mute">{r.note}</span>}
          </span>
        </div>
      ))}
      {note && <p className="mt-2 text-[12px] text-mute">{note}</p>}
    </div>
  );
}

// Dispersión con cuadrantes (medianas) y selección.
export function Scatter({ pts, mx, my, xLabel, yLabel, fmtX, fmtY, quads, sel, onPick, title }: {
  pts: { k: number; x: number; y: number; label: string; q: number }[]; mx: number; my: number; xLabel: string; yLabel: string;
  fmtX: (x: number) => string; fmtY: (y: number) => string; quads: readonly string[]; sel: number | null; onPick: (k: number) => void; title: string;
}) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const H = 340, L = 52, R = 16, T = 16, B = 38;
  const lx = (v: number) => Math.log10(Math.max(1, v));
  const xs = pts.map((p) => lx(p.x));
  const x0 = Math.min(...xs) - 0.05, x1 = Math.max(...xs) + 0.05;
  const ys = pts.map((p) => p.y);
  const y0 = Math.min(...ys) - 0.01, y1 = Math.max(...ys) + 0.01;
  const iw = Math.max(10, w - L - R), ih = H - T - B;
  const X = (v: number) => L + ((lx(v) - x0) / (x1 - x0)) * iw;
  const Y = (v: number) => T + ih - ((v - y0) / (y1 - y0)) * ih;
  const hp = pts.find((p) => p.k === hover);
  const xt = [10, 30, 100, 300, 1000, 3000].filter((t) => lx(t) >= x0 && lx(t) <= x1);
  return (
    <figure ref={ref} className="relative">
      <figcaption className="sr-only">{title}</figcaption>
      {w > 0 && (
        <svg width={w} height={H} role="img" aria-label={title} className="block">
          <line x1={X(mx)} x2={X(mx)} y1={T} y2={T + ih} stroke="#111" strokeOpacity=".3" strokeDasharray="3 3" />
          <line x1={L} x2={L + iw} y1={Y(my)} y2={Y(my)} stroke="#111" strokeOpacity=".3" strokeDasharray="3 3" />
          {[[L + iw - 4, T + 12, 'end', 0], [L + iw - 4, T + ih - 6, 'end', 1], [L + 4, T + 12, 'start', 2], [L + 4, T + ih - 6, 'start', 3]].map(([x, y, a, q]) => (
            <text key={q as number} x={x as number} y={y as number} textAnchor={a as 'start' | 'end'} className="fill-mute font-mono text-[10px] uppercase tracking-[0.12em]">{quads[q as number]}</text>
          ))}
          {xt.map((t) => <text key={t} x={X(t)} y={H - 20} textAnchor="middle" className="fill-mute font-mono text-[10px]">{fmtX(t)}</text>)}
          <text x={L + iw / 2} y={H - 4} textAnchor="middle" className="fill-mute font-mono text-[10px]">{xLabel} (escala log.) →</text>
          {[y0, my, y1].map((t, k) => <text key={k} x={L - 6} y={Y(t) + 4} textAnchor="end" className="fill-mute font-mono text-[10px]">{fmtY(t)}</text>)}
          <text x={12} y={T + ih / 2} transform={`rotate(-90 12 ${T + ih / 2})`} textAnchor="middle" className="fill-mute font-mono text-[10px]">{yLabel} →</text>
          {pts.map((p) => (
            <circle
              key={p.k} cx={X(p.x)} cy={Y(p.y)} r={p.k === sel ? 7 : 5} fill={p.k === sel ? C1 : p.q === 0 ? '#111' : '#FAF9F6'} stroke={p.k === sel ? '#FAF9F6' : '#111'} strokeWidth={p.k === sel ? 2 : 1.25}
              className="cursor-pointer" tabIndex={0} role="button" aria-label={`${p.label}: ${fmtX(p.x)} uds, margen ${fmtY(p.y)}`}
              onPointerEnter={() => setHover(p.k)} onPointerLeave={() => setHover(null)} onClick={() => onPick(p.k)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onPick(p.k)}
            />
          ))}
        </svg>
      )}
      {hp && (
        <div className="hud pointer-events-none absolute z-10 px-3 py-2 font-mono text-[11px]" style={{ left: Math.min(X(hp.x) + 12, w - 200), top: Math.max(0, Y(hp.y) - 50) }}>
          <b className="font-medium">{hp.label}</b>
          <div>{fmtX(hp.x)} uds · margen {fmtY(hp.y)} · {quads[hp.q]}</div>
        </div>
      )}
    </figure>
  );
}

// Tabla de calor secuencial (un solo tono, de claro a oscuro).
export function Heat({ rows, cols, cells, fmt, title, rowHead }: { rows: string[]; cols: string[]; cells: (number | null)[][]; fmt: (x: number) => string; title: string; rowHead: string }) {
  const max = Math.max(1e-9, ...cells.flat().filter((v): v is number => v !== null));
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-[2px] font-mono text-[11px] tabular-nums" aria-label={title}>
        <thead>
          <tr>
            <th scope="col" className="pr-2 text-left font-medium text-mute">{rowHead}</th>
            {cols.map((c) => <th key={c} scope="col" className="px-1 text-center font-medium text-mute">{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r}>
              <th scope="row" className="whitespace-nowrap pr-2 text-left font-normal">{r}</th>
              {cols.map((_, j) => {
                const v = cells[i]?.[j] ?? null;
                const a = v === null ? 0 : 0.08 + 0.92 * (v / max);
                return (
                  <td key={j} className="h-7 min-w-11 rounded-[2px] px-1 text-center" style={{ background: v === null ? 'transparent' : `rgba(194,61,11,${a.toFixed(3)})`, color: a > 0.55 ? '#FAF9F6' : '#111' }} title={v === null ? '' : `${r} · ${cols[j]}: ${fmt(v)}`}>
                    {v === null ? '' : fmt(v)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Bloques de texto reutilizables.
export function Panel({ title, kicker, children, className = '', aside }: { title: string; kicker?: string; children: ReactNode; className?: string; aside?: ReactNode }) {
  return (
    <section className={`border-t border-carbon pt-4 ${className}`}>
      <header className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          {kicker && <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-mute">{kicker}</p>}
          <h3 className="text-[19px] leading-tight">{title}</h3>
        </div>
        {aside}
      </header>
      {children}
    </section>
  );
}
export function Note({ children }: { children: ReactNode }) {
  return <p className="mt-3 max-w-[72ch] text-[13px] leading-relaxed text-mute">{children}</p>;
}
export function Th({ children, right }: { children: ReactNode; right?: boolean }) {
  return <th scope="col" className={`sticky top-0 bg-bone py-2 pr-3 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-mute ${right ? 'text-right' : 'text-left'}`}>{children}</th>;
}
export function Td({ children, right, className = '' }: { children: ReactNode; right?: boolean; className?: string }) {
  return <td className={`py-1.5 pr-3 align-top ${right ? 'text-right font-mono text-[12px] tabular-nums' : ''} ${className}`}>{children}</td>;
}
export function Grid({ head, rows, right = [], max = 'max-h-[420px]' }: { head: string[]; rows: ReactNode[][]; right?: number[]; max?: string }) {
  return (
    <div className={`overflow-auto ${max}`}>
      <table className="w-full min-w-[560px] border-collapse text-[13px]">
        <thead><tr>{head.map((h, k) => <Th key={h + k} right={right.includes(k)}>{h}</Th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className="border-t border-edge/80 hover:bg-hud">{r.map((c, k) => <Td key={k} right={right.includes(k)}>{c}</Td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
