'use client';
import { useMemo } from 'react';
import { fashion, fdelta, fk, fnum, fpct, fpp, plan } from '../_model/kpi';
import { Bars, Grid, Note, Panel } from './charts';
import type { ModProps } from './Studio';

type Attr = ReturnType<typeof fashion>['sil'];
function AttrTable({ rows }: { rows: Attr }) {
  return (
    <Grid max="max-h-none" right={[1, 2, 3, 4, 5]} head={['', 'Peso 2024', 'Peso 2025', 'Cambio', 'Crec. ventas', 'Devol. 2025']}
      rows={rows.map((x) => [x.name, fpct(x.s24, 0), fpct(x.s25, 0), <span key="d" className={x.s25 - x.s24 > 0.01 ? 'font-medium' : x.s25 - x.s24 < -0.01 ? 'text-accent-ink' : 'text-mute'}>{fpp(x.s25 - x.s24)}</span>, fdelta(x.growth, 0), fpct(x.ret25, 0)])} />
  );
}

export default function Fashion({ db }: ModProps) {
  const fx = useMemo(() => fashion(db), [db]);
  const pl = useMemo(() => plan(db, fx), [db, fx]);
  const cmp = (pair: typeof fx.collections.ss, title: string) => (
    <Panel kicker={`A igualdad de edad: primeros ${pair[0].days} días desde el lanzamiento`} title={title}>
      <Grid max="max-h-none" right={[1, 2]} head={['', pair[0].code, pair[1].code]} rows={([
        ['Ventas netas', (m) => fk(m.net)], ['Unidades', (m) => fnum(m.units)], ['Margen bruto', (m) => fpct(m.margin)], ['Sell-through', (m) => fpct(m.st, 0)],
        ['Unidades a precio completo', (m) => fpct(m.fullPrice, 0)], ['Devolución', (m) => fpct(m.retRate)], ['Unidades compradas', (m) => fnum(m.buy)],
      ] as [string, (m: (typeof pair)[number]) => string][]).map(([l, g]) => [l, g(pair[0]), g(pair[1])])} />
    </Panel>
  );
  return (
    <div className="space-y-12">
      <p className="max-w-[80ch] border-l-2 border-accent-ink pl-3 text-[13px]">
        <b className="font-medium">Tendencias de los datos simulados de LSTR STUDIO.</b> Muestran cómo se leerían las señales de una marca a partir de sus propias ventas; no describen el mercado real. Los datos reales del sector están en Industry Research y no se mezclan con estos.
      </p>
      <div className="grid gap-12 lg:grid-cols-2">
        <Panel kicker="Color" title="Peso en unidades y rotación por color">
          <Bars label="Peso de cada color en las unidades de 2025" fmt={(v) => fpct(v, 1)} color="#3c3d3f" rows={fx.colors.slice(0, 12).map((c) => ({ key: c.name, label: c.name, swatch: c.hex, value: c.s25, note: `${fpp(c.s25 - c.s24)} · ST ${fpct(c.st, 0)}` }))} />
          <Note>Peso del color en las unidades vendidas de 2025, cambio frente a 2024 (en puntos) y sell-through del color en los dos años. El cambio de peso depende también del surtido ofrecido; la rotación (ST) aísla mejor la preferencia.</Note>
        </Panel>
        <Panel kicker="Categorías" title="Evolución 2024 → 2025">
          <Bars label="Crecimiento de ventas netas por categoría" fmt={(v) => fdelta(v, 0)} rows={[...fx.categories].sort((a, b) => (b.growth ?? 0) - (a.growth ?? 0)).map((c) => ({ key: c.name, label: c.name, value: c.growth ?? 0, note: `${fk(c.net25)} · margen ${fpct(c.m25, 0)}` }))} />
        </Panel>
      </div>
      <div className="grid gap-12 lg:grid-cols-2">
        <Panel kicker="Silueta" title="Siluetas"><AttrTable rows={fx.sil} /></Panel>
        <Panel kicker="Material" title="Materiales"><AttrTable rows={fx.mat} /></Panel>
      </div>
      <div className="grid gap-12 lg:grid-cols-2">
        <Panel kicker="Precio" title="Tramos de precio"><AttrTable rows={fx.price} />
          <Note>Precio de venta sin IVA. Los tramos altos dependen de abrigo y calzado, que también concentran el stock sobrante.</Note>
        </Panel>
        <Panel kicker="Tema" title="Temas de colección"><AttrTable rows={fx.trend} /></Panel>
      </div>
      <div className="grid gap-12 lg:grid-cols-2">
        {cmp(fx.collections.ss, 'Primavera-Verano: SS24 frente a SS25')}
        {cmp(fx.collections.aw, 'Otoño-Invierno: AW24 frente a AW25')}
      </div>
      <div className="grid gap-12 lg:grid-cols-2">
        <Panel kicker="Continuidad" title="Productos emergentes">
          <Grid max="max-h-none" right={[2, 3, 4]} head={['Producto', 'Categoría', 'Uds 2024', 'Uds 2025', 'Cambio']} rows={fx.emerging.map((p) => [p.name, p.cat, fnum(p.u24), fnum(p.u25), fdelta(p.g, 0)])} />
        </Panel>
        <Panel kicker="Continuidad" title="Productos en declive">
          <Grid max="max-h-none" right={[2, 3, 4]} head={['Producto', 'Categoría', 'Uds 2024', 'Uds 2025', 'Cambio']} rows={fx.declining.map((p) => [p.name, p.cat, fnum(p.u24), fnum(p.u25), fdelta(p.g, 0)])} />
          <Note>Solo Essentials: es la única colección vendida los dos años completos y permite comparar sin efecto surtido.</Note>
        </Panel>
      </div>
      <Panel kicker="Propuesta orientativa" title="Plan de la próxima colección: Primavera-Verano 2026">
        <div className="grid gap-10 lg:grid-cols-[1.5fr_1fr]">
          <div>
            <Grid max="max-h-none" right={[1, 2, 3, 4, 5]} head={['Categoría', 'Base SS25 (uds netas)', 'Ajuste', 'Estimación', 'Rango', 'Peso en el mix']}
              rows={pl.rows.map((x) => [x.name, fnum(x.base), fdelta(x.adj, 0), fnum(x.est), `${fnum(x.lo)}–${fnum(x.hi)}`, fpct(x.share, 0)])} />
            <p className="mt-3 font-mono text-[12px]">Demanda total estimada: {fnum(pl.estTot)} uds netas (rango {fnum(pl.lo)}–{fnum(pl.hi)}).</p>
            <Note>Base: unidades netas de la colección SS25. Ajuste: la mitad del crecimiento interanual de la categoría (acotado a ±25 %) y −10 % si su devolución supera el 20 %. Rango asimétrico (−15 % / +10 %): en moda es más caro sobrecomprar que quedarse corto. No es una previsión estadística: es una regla de planificación explícita y revisable.</Note>
          </div>
          <div className="space-y-6 text-[13px] leading-relaxed">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-mute">Categorías prioritarias</p>
              <ul className="mt-1.5 space-y-1">{pl.priority.map((p) => <li key={p.name}><b className="font-medium">{p.name}</b>: crecimiento {fdelta(p.growth, 0)}, margen {fpct(p.margin, 0)}.</li>)}</ul>
            </div>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-mute">Paleta (colores con mayor rotación)</p>
              <div className="mt-2 flex flex-wrap gap-2">{pl.palette.map((c) => (
                <span key={c.name} className="inline-flex items-center gap-1.5 rounded-[3px] border border-edge bg-hud py-1 pl-1 pr-2 font-mono text-[11px]"><i className="inline-block h-5 w-5 rounded-[2px] border border-carbon/15" style={{ background: c.hex }} />{c.name} · {fpct(c.st, 0)}</span>
              ))}</div>
            </div>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-mute">Rangos de precio</p>
              <p className="mt-1.5">Mantener el núcleo en 50–149 € ({fpct(fx.price.filter((p) => p.name === '50–99 €' || p.name === '100–149 €').reduce((x, p) => x + p.s25, 0), 0)} de las unidades de 2025) y limitar los tramos ≥ 150 € a outerwear y calzado con compra en dos fases.</p>
            </div>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-mute">Riesgos</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4">
                {fx.categories.filter((c) => (c.r25 ?? 0) > 0.2).map((c) => <li key={c.name}>{c.name}: devolución del {fpct(c.r25, 0)}; validar patrones nuevos antes de comprar profundidad.</li>)}
                <li>Calzado y sandalias: el sobrestock de 2024–2025 aconseja compra inicial corta y reposición rápida.</li>
                <li>Dependencia del descuento en camisetas: planificar sin la promoción de fin de semana para no inflar la base.</li>
                <li>Previsión basada en una sola temporada comparable (SS25): margen de error alto.</li>
              </ul>
            </div>
          </div>
        </div>
      </Panel>
    </div>
  );
}
