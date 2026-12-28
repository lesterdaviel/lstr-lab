'use client';
import { useMemo } from 'react';
import { KPI_DEFS, breakdown, bucketLabel, buckets, comparisons, fdate, fdelta, feur, fk, fnum, fpct, fpp, grainOf, kpis, series, warnings, type Kpis } from '../_model/kpi';
import { Bars, C1, C2, CTX, Legend, LineChart, Panel, TableView } from './charts';
import type { ModProps } from './Studio';

const rel = (a: number | null | undefined, b: number | null | undefined) => (a == null || b == null || !b ? null : a / b - 1);
const diff = (a: number | null | undefined, b: number | null | undefined) => (a == null || b == null ? null : a - b);

type Tile = { id: string; value: string; sub?: string; ly: string | null; prev: string | null; good?: boolean | null };
function KpiCell({ t }: { t: Tile }) {
  const [name, formula, use] = KPI_DEFS[t.id];
  return (
    <div className="border-b border-r border-edge p-4">
      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-mute">{name}</p>
      <p className="mt-1.5 font-mono text-[22px] font-medium leading-none tabular-nums">{t.value}</p>
      {t.sub && <p className="mt-1 font-mono text-[11px] text-mute">{t.sub}</p>}
      <dl className="mt-2.5 grid grid-cols-[auto_1fr] gap-x-2 font-mono text-[11px] tabular-nums">
        <dt className="text-mute">vs año ant.</dt><dd className="text-right">{t.ly ?? 'n/d'}</dd>
        <dt className="text-mute">vs per. ant.</dt><dd className="text-right">{t.prev ?? 'n/d'}</dd>
      </dl>
      <details className="mt-2 text-[12px] leading-snug">
        <summary className="cursor-pointer font-mono text-[10px] uppercase tracking-[0.14em] text-accent-ink">Cómo se calcula</summary>
        <p className="mt-1.5"><b className="font-medium">Fórmula.</b> {formula}</p>
        <p className="mt-1 text-mute"><b className="font-medium text-carbon">Para qué sirve.</b> {use}</p>
      </details>
    </div>
  );
}

export default function Dashboard({ db, f, setF }: ModProps) {
  const r = useMemo(() => {
    const c = comparisons(db, f);
    const k = kpis(db, f);
    const ly = c.ly ? kpis(db, c.ly) : null;
    const pv = c.prev ? kpis(db, c.prev) : null;
    const grain = grainOf(f);
    const b = buckets(f, grain);
    const cur = series(db, f, grain);
    const base = c.ly ?? c.prev;
    const cmp = base ? series(db, base, grain) : null;
    const cats = breakdown(db, f, 'cat');
    const catsLy = c.ly ? breakdown(db, c.ly, 'cat') : null;
    const ch = breakdown(db, f, 'ch');
    return { c, k, ly, pv, grain, b, cur, cmp, cats, catsLy, ch, w: warnings(db, f) };
  }, [db, f]);
  const { k, ly, pv } = r;
  const money = (key: keyof Kpis) => ({ ly: fdelta(rel(k[key] as number, ly?.[key] as number)), prev: fdelta(rel(k[key] as number, pv?.[key] as number)) });
  const rate = (key: keyof Kpis) => ({ ly: fpp(diff(k[key] as number, ly?.[key] as number)), prev: fpp(diff(k[key] as number, pv?.[key] as number)) });
  const tiles: Tile[] = [
    { id: 'gross', value: fk(k.gross), ...money('gross') },
    { id: 'net', value: fk(k.net), ...money('net') },
    { id: 'mom', value: fdelta(rel(k.net, pv?.net)), sub: pv ? `base ${fk(pv.net)} · ${fdate(r.c.prev!.from)} – ${fdate(r.c.prev!.to)}` : 'sin periodo anterior en los datos', ly: null, prev: pv ? fk(pv.net) : null },
    { id: 'yoy', value: fdelta(rel(k.net, ly?.net)), sub: ly ? `base ${fk(ly.net)} · ${fdate(r.c.ly!.from)} – ${fdate(r.c.ly!.to)}` : 'la serie empieza el 1 ene 2024', ly: ly ? fk(ly.net) : null, prev: null },
    { id: 'gp', value: fk(k.gp), ...money('gp') },
    { id: 'margin', value: fpct(k.margin), ...rate('margin') },
    { id: 'units', value: fnum(k.units), ...money('units') },
    { id: 'orders', value: fnum(k.orders), ...money('orders') },
    { id: 'aov', value: feur(k.aov, 2), ...money('aov') },
    { id: 'upt', value: fnum(k.upt, 2), ...money('upt') },
    { id: 'ret', value: fpct(k.retRate), sub: `${fnum(k.retU)} uds · ${fk(k.retV)}`, ...rate('retRate') },
    { id: 'conv', value: fpct(k.conv, 2), sub: k.conv === null ? 'no aplica con este filtro' : `${fnum(k.onlineOrders)} pedidos / ${fnum(k.sessions)} sesiones`, ...rate('conv') },
    { id: 'returning', value: fpct(k.returningShare), sub: `${fnum(k.returning)} de ${fnum(k.buyers)} compradores identificados`, ...rate('returningShare') },
    { id: 'turnover', value: k.turnover === null ? 'n/d' : fnum(k.turnover, 1) + ' ×/año', sub: `stock medio ${fk(k.avgInvV)} a coste`, ...money('turnover') },
    { id: 'sellThrough', value: fpct(k.sellThrough), sub: `${fnum(k.netUnits)} netas / ${fnum(k.startU + k.recv)} disponibles`, ...rate('sellThrough') },
    { id: 'stock', value: fnum(k.stockU) + ' uds', sub: `${fk(k.stockV)} a coste · ${fdate(f.to)}`, ...money('stockU') },
  ];
  const labels = r.b.map(([s, e]) => bucketLabel(s, e, r.grain));
  const cmpName = r.c.ly ? 'Año anterior' : 'Periodo anterior';
  // Lectura para dirección: hechos del periodo y la decisión que sugieren.
  const reading: string[] = [];
  const base = ly ?? pv;
  if (base) {
    const g = rel(k.net, base.net);
    const dc = r.cats.map((m, i) => ({ i, d: m.net - (r.catsLy?.[i].net ?? 0) })).sort((a, b) => b.d - a.d);
    reading.push(`Ventas netas ${fdelta(g)} frente al ${ly ? 'mismo periodo del año anterior' : 'periodo anterior'}${r.catsLy ? `; la categoría que más aporta es ${db.cats[dc[0].i]} (${fk(dc[0].d)}) y la que más resta, ${db.cats[dc[dc.length - 1].i]} (${fk(dc[dc.length - 1].d)})` : ''}.`);
    const dm = diff(k.margin, base.margin);
    if (dm !== null) reading.push(`Margen bruto ${fpct(k.margin)} (${fpp(dm)}); las unidades vendidas con descuento son el ${fpct(k.discShare, 0)} (${fpp(diff(k.discShare, base.discShare))}). ${dm < -0.01 ? 'Decisión: acotar promociones y proteger el precio de las referencias que venden sin descuento.' : 'El precio se sostiene: no hay motivo para ampliar descuentos.'}`);
    const dr = diff(k.retRate, base.retRate);
    if (dr !== null) reading.push(`Devoluciones ${fpct(k.retRate)} de las unidades (${fpp(dr)}). ${dr > 0.01 ? 'Decisión: revisar patrón y guía de tallas de las referencias con más devoluciones (ver Producto).' : 'Sin deterioro relevante.'}`);
  }
  reading.push(`Inventario: ${fnum(k.stockU)} uds (${fk(k.stockV)} a coste) al ${fdate(f.to)}, sell-through ${fpct(k.sellThrough)} y rotación ${k.turnover === null ? 'n/d' : fnum(k.turnover, 1) + ' veces/año'}. Las referencias con exceso o riesgo de rotura están en Producto.`);
  const totCh = r.ch[1].net + r.ch[2].net;
  return (
    <div className="space-y-12">
      {r.w.length > 0 && (
        <ul className="space-y-1 border-l-2 border-accent-ink pl-3 text-[13px]">
          {r.w.map((w) => <li key={w}>{w}</li>)}
        </ul>
      )}
      <section aria-label="Indicadores clave">
        <p className="mb-3 font-mono text-[11px] text-mute">{fdate(f.from)} – {fdate(f.to)} · {fnum(k.days)} días · importes sin IVA</p>
        <div className="grid grid-cols-2 border-l border-t border-edge md:grid-cols-4">
          {tiles.map((t) => <KpiCell key={t.id} t={t} />)}
        </div>
      </section>
      <Panel kicker={`Evolución por ${r.grain}`} title="Ventas netas" aside={<Legend items={[{ name: 'Periodo seleccionado', color: C1 }, ...(r.cmp ? [{ name: cmpName, color: CTX, dashed: true }] : [])]} />}>
        <LineChart title={`Ventas netas por ${r.grain}`} labels={labels} fmt={(x) => fk(x)}
          series={[{ name: 'Periodo seleccionado', color: C1, values: r.cur.map((m) => m.net) }, ...(r.cmp ? [{ name: cmpName, color: CTX, dashed: true, values: labels.map((_, i) => r.cmp![i]?.net ?? null) }] : [])]} />
        {labels.some((l) => l.endsWith('*')) && <p className="mt-1 font-mono text-[11px] text-mute">* mes parcial dentro del periodo</p>}
        <TableView caption="Ventas por tramo" head={['Tramo', 'Ventas brutas', 'Ventas netas', 'Margen', 'Unidades', cmpName + ' (netas)']}
          rows={r.cur.map((m, i) => [labels[i], feur(m.gross), feur(m.net), fpct(m.margin), fnum(m.units), r.cmp?.[i] ? feur(r.cmp[i].net) : 'n/d'])} />
      </Panel>
      <div className="grid gap-12 lg:grid-cols-[1.4fr_1fr]">
        <Panel kicker="Reparto" title="Ventas netas por categoría">
          <Bars label="Ventas netas por categoría" fmt={fk} rows={r.cats.map((m, i) => ({
            key: db.cats[i],
            label: <button type="button" className="truncate text-left hover:text-accent-ink" onClick={() => setF({ ...f, cat: f.cat === i ? -1 : i, prod: -1 })} aria-pressed={f.cat === i}>{db.cats[i]}</button>,
            value: m.net, note: `${fpct(m.net / (k.net || 1), 0)} · ${r.catsLy ? fdelta(rel(m.net, r.catsLy[i].net), 0) : 'n/d'}`,
          })).filter((x) => x.value !== 0)} note="Peso en el total · variación interanual. Pulsa una categoría para filtrar." />
        </Panel>
        <Panel kicker="Canales" title="Tienda frente a online">
          <div className="flex h-3 gap-[2px]" aria-hidden>
            <span style={{ width: `${(r.ch[1].net / (totCh || 1)) * 100}%`, background: C1 }} className="rounded-l-[2px]" />
            <span style={{ width: `${(r.ch[2].net / (totCh || 1)) * 100}%`, background: C2 }} className="rounded-r-[2px]" />
          </div>
          <table className="mt-4 w-full text-[13px]">
            <thead><tr className="font-mono text-[10px] uppercase tracking-[0.12em] text-mute"><th className="pb-2 text-left font-medium">Canal</th><th className="text-right font-medium">Netas</th><th className="text-right font-medium">Peso</th><th className="text-right font-medium">Margen</th><th className="text-right font-medium">Devol.</th></tr></thead>
            <tbody className="font-mono text-[12px] tabular-nums">
              {[1, 2].map((c) => (
                <tr key={c} className="border-t border-edge">
                  <td className="py-1.5 font-sans text-[13px]"><span className="mr-2 inline-block h-2.5 w-2.5 rounded-[2px]" style={{ background: c === 1 ? C1 : C2 }} />{c === 1 ? 'Tienda' : 'Online'}</td>
                  <td className="text-right">{fk(r.ch[c].net)}</td>
                  <td className="text-right">{fpct(r.ch[c].net / (totCh || 1), 0)}</td>
                  <td className="text-right">{fpct(r.ch[c].margin)}</td>
                  <td className="text-right">{fpct(r.ch[c].retRate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-[12px] text-mute">Online devuelve más por la talla; en tienda se prueba antes de comprar.</p>
        </Panel>
      </div>
      <Panel kicker="Para dirección" title="Qué dicen los datos y qué decidir">
        <ol className="max-w-[80ch] list-decimal space-y-2 pl-5 text-[14px] leading-relaxed marker:font-mono marker:text-mute">
          {reading.map((x) => <li key={x}>{x}</li>)}
        </ol>
        <p className="mt-3 text-[12px] text-mute">Lectura generada con reglas fijas sobre los indicadores de arriba. Las alertas detalladas están en LSTR Insights.</p>
      </Panel>
    </div>
  );
}
