'use client';
import { useMemo, useState } from 'react';
import { QUADS, abc, fdate, feur, fk, fnum, fpct, iso, kpis, productRows, quadrant, recommendations, sizeColor, type PRow } from '../_model/kpi';
import { Bars, C1, C2, Grid, Note, Panel, Scatter, TableView } from './charts';
import type { ModProps } from './Studio';

const cover = (r: PRow) => (r.cover === null ? 'n/d' : r.cover === Infinity ? 'sin ventas' : fnum(r.cover, 1) + ' sem');
const ACTION_TONE: Record<string, string> = { Reponer: 'text-accent-ink', 'Revisar producto': 'text-accent-ink', 'Revisar surtido': 'text-carbon', 'Proteger del descuento': 'text-carbon', 'Dar visibilidad': 'text-carbon' };

export default function Product({ db, f }: ModProps) {
  const [sel, setSel] = useState<number | null>(null);
  const [act, setAct] = useState('Todas');
  const r = useMemo(() => {
    const rows = productRows(db, f);
    const recs = recommendations(db, f, rows);
    const cats = db.cats.map((_, k) => kpis(db, { ...f, cat: f.cat >= 0 && f.cat !== k ? -2 : k }));
    const colls = db.colls.map((_, k) => kpis(db, { ...f, coll: f.coll >= 0 && f.coll !== k ? -2 : k }));
    return { rows, a: abc(rows), q: quadrant(rows), recs, cats, colls, sc: sizeColor(db, f) };
  }, [db, f]);
  const { rows } = r;
  if (!rows.length) return <p className="py-12 text-[14px]">No hay productos con ventas ni stock para este filtro.</p>;
  const by = (key: (x: PRow) => number, n = 8, dir = -1) => [...rows].sort((a, b) => dir * (key(a) - key(b))).slice(0, n);
  const selRow = rows.find((x) => x.k === sel) ?? null;
  const recs = r.recs.filter((x) => act === 'Todas' || x.action === act);
  const actions = ['Todas', ...new Set(r.recs.map((x) => x.action))];
  const worst = [...rows].filter((x) => x.startU + x.recv >= 30).sort((a, b) => (a.sellThrough ?? 0) - (b.sellThrough ?? 0)).slice(0, 8);
  const sizeIdx = db.sizes.map((s, k) => k).filter((k) => r.sc.avail[k] > 0 || r.sc.sold[k] > 0);
  const totSold = sizeIdx.reduce((x, k) => x + r.sc.sold[k], 0), totAv = sizeIdx.reduce((x, k) => x + r.sc.avail[k], 0);
  const maxShare = Math.max(1e-9, ...sizeIdx.map((k) => Math.max(r.sc.sold[k] / (totSold || 1), r.sc.avail[k] / (totAv || 1))));
  const colorIdx = db.colors.map((c, k) => k).filter((k) => r.sc.availC[k] > 0).sort((a, b) => r.sc.soldC[b] / r.sc.availC[b] - r.sc.soldC[a] / r.sc.availC[a]);
  return (
    <div className="space-y-12">
      <section className="grid gap-px border border-edge bg-edge sm:grid-cols-3" aria-label="Clasificación ABC">
        {(['A', 'B', 'C'] as const).map((c) => (
          <div key={c} className="bg-bone p-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-mute">Clase {c}</p>
            <p className="mt-1 font-mono text-[22px] tabular-nums">{fnum(r.a[c].n)} refs · {fpct(r.a[c].share, 0)}</p>
            <p className="mt-1 text-[12px] text-mute">{fpct(r.a[c].refShare, 0)} de las referencias generan el {fpct(r.a[c].share, 0)} de las ventas netas.</p>
          </div>
        ))}
      </section>
      <div className="grid gap-12 lg:grid-cols-[1.5fr_1fr]">
        <Panel kicker="Matriz interactiva" title="Demanda × margen">
          <Scatter title="Unidades vendidas frente a margen bruto por producto" pts={r.q.pts.map((p) => ({ k: p.k, x: p.units, y: p.margin!, label: p.name, q: p.q }))} mx={r.q.mu} my={r.q.mm}
            xLabel="Unidades vendidas" yLabel="Margen bruto" fmtX={(x) => fnum(x)} fmtY={(y) => fpct(y, 0)} quads={QUADS} sel={sel} onPick={setSel} />
          <Note>Las líneas discontinuas son las medianas del filtro. Punto relleno: Estrellas. Pulsa un punto para ver su ficha.</Note>
        </Panel>
        <Panel kicker="Ficha" title={selRow ? selRow.name : 'Selecciona un producto'}>
          {selRow ? (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-[13px]">
              {([
                ['SKU', selRow.sku], ['Categoría', db.cats[selRow.cat]], ['Colección', db.colls[selRow.coll].label], ['Cuadrante', QUADS[r.q.pts.find((p) => p.k === selRow.k)?.q ?? 3]],
                ['PVP / coste', `${feur(selRow.price)} / ${feur(selRow.cost, 2)}`], ['Ventas netas', feur(selRow.net)], ['Unidades', fnum(selRow.units)], ['Margen bruto', fpct(selRow.margin)],
                ['Uds con descuento', fpct(selRow.discShare, 0)], ['Devolución', fpct(selRow.retRate)], ['Sell-through', fpct(selRow.sellThrough, 0)], ['Stock al cierre', `${fnum(selRow.stockEnd)} uds`],
                ['Ritmo (8 sem.)', `${fnum(selRow.weekly, 1)} uds/sem`], ['Cobertura', cover(selRow)], ['Días-variante agotados', fpct(selRow.oos, 0)], ['Clase ABC', r.a.cls.get(selRow.k) ?? '—'],
              ] as [string, string][]).map(([a, b]) => (
                <div key={a} className="border-t border-edge pt-1.5"><dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-mute">{a}</dt><dd className="font-mono text-[12px] tabular-nums">{b}</dd></div>
              ))}
              <div className="col-span-2 mt-2 space-y-1.5">
                {r.recs.filter((x) => x.k === selRow.k).map((x) => <p key={x.action} className="text-[13px]"><b className="font-medium">{x.action}.</b> {x.why}</p>)}
              </div>
            </dl>
          ) : <Note>La ficha muestra todos los indicadores del producto y las recomendaciones que le aplican.</Note>}
        </Panel>
      </div>
      <Panel kicker={`${r.recs.length} recomendaciones · reglas transparentes`} title="Qué hacer con cada referencia" aside={
        <div className="flex flex-wrap gap-1" role="group" aria-label="Filtrar por acción">
          {actions.map((a) => <button key={a} type="button" aria-pressed={a === act} onClick={() => setAct(a)} className={`rounded-[3px] border px-2 py-1 font-mono text-[11px] ${a === act ? 'border-carbon bg-carbon text-bone' : 'border-carbon/25 hover:border-accent-ink'}`}>{a}</button>)}
        </div>}>
        <Grid head={['Acción', 'Producto', 'Por qué']} rows={recs.slice(0, 30).map((x) => [<span key="a" className={`whitespace-nowrap font-medium ${ACTION_TONE[x.action]}`}>{x.action}</span>, <button key="b" type="button" className="text-left hover:text-accent-ink" onClick={() => setSel(x.k)}>{x.name}</button>, x.why])} />
        <Note>Reponer: continuidad o temporada viva con cobertura &lt; 4 semanas y roturas. Proteger del descuento: demanda y margen sobre la mediana con &lt; 25 % de unidades rebajadas. Dar visibilidad: buen margen, poca demanda y &gt; 16 semanas de stock. Revisar producto: devolución &gt; 22 % y muy por encima de su categoría. Revisar surtido: temporada cerrada con sell-through &lt; 70 % o &gt; 30 semanas de cobertura.</Note>
      </Panel>
      <div className="grid gap-12 lg:grid-cols-3">
        <Panel kicker="Ranking" title="Más vendidos">
          <Bars label="Más vendidos" fmt={fk} rows={by((x) => x.net).map((x) => ({ key: x.sku, label: x.name, value: x.net, note: fnum(x.units) + ' uds' }))} />
        </Panel>
        <Panel kicker="Ranking" title="Más beneficio bruto">
          <Bars label="Más beneficio bruto" fmt={fk} rows={by((x) => x.gp).map((x) => ({ key: x.sku, label: x.name, value: x.gp, note: fpct(x.margin, 0) }))} />
        </Panel>
        <Panel kicker="Ranking" title="Peor sell-through">
          <Bars label="Peor sell-through" fmt={(v) => fpct(v, 0)} color="#3c3d3f" rows={worst.map((x) => ({ key: x.sku, label: x.name, value: x.sellThrough ?? 0, note: fnum(x.stockEnd) + ' en stock' }))} />
        </Panel>
      </div>
      <div className="grid gap-12 lg:grid-cols-2">
        <Panel kicker="Inventario" title="Sell-through por categoría">
          <Bars label="Sell-through por categoría" fmt={(v) => fpct(v, 0)} rows={r.cats.map((k, i) => ({ key: db.cats[i], label: db.cats[i], value: k.sellThrough ?? 0, note: `${fnum(k.stockU)} uds · ${fk(k.stockV)}` })).filter((x, i) => r.cats[i].startU + r.cats[i].recv > 0)} />
          <Note>Vendidas netas de devoluciones / (stock inicial + recepciones) en el periodo; a la derecha, stock y valor a coste al cierre.</Note>
        </Panel>
        <Panel kicker="Inventario" title="Cobertura: exceso y riesgo de rotura">
          <Grid max="max-h-[340px]" right={[1, 2, 3]} head={['Producto', 'Stock', 'Ritmo/sem', 'Cobertura', 'Estado']} rows={[...rows].filter((x) => x.stockEnd > 0 || x.active).sort((a, b) => (b.cover === Infinity ? 1e9 : b.cover ?? 0) - (a.cover === Infinity ? 1e9 : a.cover ?? 0)).map((x) => [
            x.name, fnum(x.stockEnd), fnum(x.weekly, 1), cover(x),
            !x.active && x.stockEnd > 0 ? 'Remanente' : x.cover !== null && x.cover > 26 ? 'Exceso' : x.active && x.cover !== null && x.cover < 4 ? <b key="r" className="font-medium text-accent-ink">Riesgo de rotura</b> : 'Correcto',
          ])} />
          <Note>Cobertura = stock al cierre / ritmo de venta neta de las últimas 8 semanas del periodo. Remanente: temporada cerrada con stock (no hay outlet en la simulación).</Note>
        </Panel>
      </div>
      <div className="grid gap-12 lg:grid-cols-2">
        <Panel kicker="Precio" title="Dependencia del descuento">
          <Bars label="Unidades vendidas con descuento" fmt={(v) => fpct(v, 0)} rows={[...rows].filter((x) => x.units >= 30).sort((a, b) => (b.discShare ?? 0) - (a.discShare ?? 0)).slice(0, 10).map((x) => ({ key: x.sku, label: x.name, value: x.discShare ?? 0, note: 'desc. medio ' + fpct(x.disc, 0) }))} />
          <Note>% de unidades vendidas con algún descuento y descuento medio sobre PVP. Una referencia que solo vende rebajada tiene un problema de precio o de compra.</Note>
        </Panel>
        <Panel kicker="Colecciones" title="Rendimiento por colección">
          <Grid right={[1, 2, 3, 4, 5]} head={['Colección', 'Netas', 'Margen', 'Sell-through', 'A precio completo', 'Devol.']} rows={r.colls.map((k, i) => ({ k, i })).filter(({ k }) => k.units > 0).map(({ k, i }) => [db.colls[i].label, fk(k.net), fpct(k.margin), fpct(k.sellThrough, 0), fpct(k.discShare === null ? null : 1 - k.discShare, 0), fpct(k.retRate)])} />
          <Note>Las colecciones de temporada se compran una sola vez antes del lanzamiento; Essentials se repone cada semana.</Note>
        </Panel>
      </div>
      <div className="grid gap-12 lg:grid-cols-2">
        <Panel kicker="Tallas" title="Curva de tallas: venta frente a disponible">
          <div className="space-y-1.5">
            {sizeIdx.map((k) => {
              const s = r.sc.sold[k] / (totSold || 1), a = r.sc.avail[k] / (totAv || 1);
              return (
                <div key={k} className="grid grid-cols-[36px_1fr_120px] items-center gap-3 text-[12px]">
                  <span className="font-mono">{db.sizes[k]}</span>
                  <span className="space-y-[2px]" aria-hidden>
                    <span className="block h-2 rounded-[2px]" style={{ width: `${(s / maxShare) * 100}%`, background: C1 }} />
                    <span className="block h-2 rounded-[2px]" style={{ width: `${(a / maxShare) * 100}%`, background: C2 }} />
                  </span>
                  <span className="text-right font-mono tabular-nums">{fpct(s, 0)} / {fpct(a, 0)} · {fpct(r.sc.oos[k], 0)}</span>
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex gap-5 font-mono text-[11px] text-mute">
            <span><i className="mr-1.5 inline-block h-2 w-3 rounded-[2px] align-middle" style={{ background: C1 }} />% de unidades vendidas</span>
            <span><i className="mr-1.5 inline-block h-2 w-3 rounded-[2px] align-middle" style={{ background: C2 }} />% de unidades disponibles</span>
          </div>
          <Note>Tercer valor: % de días-variante agotados en esa talla. Si una talla vende más de lo que se compra (L, XL), se agota antes y deja demanda sin servir.</Note>
          <TableView head={['Talla', 'Vendidas', 'Disponibles', '% días agotada']} rows={sizeIdx.map((k) => [db.sizes[k], fnum(r.sc.sold[k]), fnum(r.sc.avail[k]), fpct(r.sc.oos[k], 1)])} />
        </Panel>
        <Panel kicker="Colores" title="Sell-through por color">
          <Bars label="Sell-through por color" fmt={(v) => fpct(v, 0)} color="#3c3d3f" rows={colorIdx.slice(0, 12).map((k) => ({ key: db.colors[k], label: db.colors[k], swatch: db.hex[k], value: r.sc.soldC[k] / r.sc.availC[k], note: fnum(r.sc.soldC[k]) + ' uds' }))} />
          <Note>Unidades vendidas / unidades disponibles del color en el periodo (stock inicial + recepciones). Negro y azul marino rotan más rápido que los tonos de temporada.</Note>
        </Panel>
      </div>
      <Panel kicker={`${rows.length} referencias en el filtro`} title="Catálogo y resultados por referencia">
        <Grid max="max-h-[520px]" right={[5, 6, 7, 8, 9, 10, 11]} head={['SKU', 'Producto', 'Categoría', 'Colección', 'Colores · tallas', 'PVP', 'Coste', 'Margen unit.', 'Uds vendidas', 'Devueltas', 'Desc. medio', 'Stock']}
          rows={rows.map((x) => {
            const p = db.products[x.k];
            const sizes = [...new Set(db.variants.s.filter((_, v) => db.variants.p[v] === x.k).map((s) => db.sizes[s]))];
            return [x.sku, <button key="n" type="button" className="text-left hover:text-accent-ink" onClick={() => setSel(x.k)}>{x.name}</button>, db.cats[x.cat], `${db.colls[x.coll].code} · ${db.colls[x.coll].season}`,
              `${p.colors.map((c) => db.colors[c]).join(', ')} · ${sizes.length > 1 ? sizes[0] + '–' + sizes[sizes.length - 1] : sizes[0]}`, feur(p.price), feur(p.cost, 2), fpct(1 - p.cost / p.price, 0), fnum(x.units), fnum(x.retU), fpct(x.disc, 0), fnum(x.stockEnd)];
          })} />
        <Note>Lanzamiento de cada colección: {db.colls.map((c) => `${c.code} ${fdate(c.launch)}`).join(' · ')}. Datos del filtro activo ({iso(f.from)} → {iso(f.to)}).</Note>
      </Panel>
    </div>
  );
}
