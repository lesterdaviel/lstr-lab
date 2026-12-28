'use client';
import { useMemo } from 'react';
import { customers, feur, fnum, fpct } from '../_model/kpi';
import { Bars, Grid, Heat, Note, Panel, TableView } from './charts';
import type { ModProps } from './Studio';

export default function Customers({ db }: ModProps) {
  const cu = useMemo(() => customers(db), [db]);
  const segs = cu.segs.filter((s) => s.n > 0);
  const maxQ = cu.cohorts.length;
  const srcRows = cu.srcRows.filter((s) => s.n >= 30);
  return (
    <div className="space-y-12">
      <p className="max-w-[80ch] border-l-2 border-accent-ink pl-3 text-[13px]">
        Foto al cierre de los datos (31 dic 2025) sobre {fnum(cu.n)} clientes identificados. El {fpct(cu.anonShare, 0)} de las ventas brutas son tickets de tienda sin tarjeta de cliente: no se pueden atribuir a nadie y quedan fuera de este módulo.
      </p>
      <section className="grid gap-px border border-edge bg-edge sm:grid-cols-2 lg:grid-cols-4" aria-label="Indicadores de clientes">
        {([
          ['Clientes identificados', fnum(cu.n), 'con al menos un pedido'],
          ['Recompra a 180 días', fpct(cu.rep180, 0), 'clientes con 180 días observados'],
          ['Valor histórico medio', feur(cu.avgValue), `mediana ${feur(cu.medValue)} · ventas netas`],
          ['Valor estimado a 3 años', cu.clv?.clv3 ? feur(cu.clv.clv3) : 'n/d', cu.clv ? `margen bruto · ${feur(cu.clv.gp12)} el 1.er año` : ''],
        ] as [string, string, string][]).map(([a, b, c]) => (
          <div key={a} className="bg-bone p-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-mute">{a}</p>
            <p className="mt-1 font-mono text-[22px] tabular-nums">{b}</p>
            <p className="mt-1 text-[12px] text-mute">{c}</p>
          </div>
        ))}
      </section>
      <Panel kicker="Segmentación RFM" title="Segmentos y estrategia">
        <Grid max="max-h-none" right={[1, 2, 3, 4, 5, 6]} head={['Segmento', 'Clientes', 'Peso en valor', 'Valor medio', 'Pedidos', 'Días desde compra', 'Uds rebajadas', 'Estrategia']}
          rows={segs.map((s) => [<b key="n" className="font-medium">{s.name}</b>, `${fnum(s.n)} · ${fpct(s.share, 0)}`, fpct(s.valueShare, 0), feur(s.avgValue), fnum(s.avgOrders, 1), fnum(s.recency), fpct(s.disc, 0), <span key="p" className="block min-w-[260px] text-[12px] leading-snug">{s.play}</span>])} />
        <Note>
          Recencia (R) y valor (M) se puntúan por quintiles; frecuencia (F) en pedidos. Reglas, en este orden: Inactivos = más de 365 días sin comprar; Alto valor = M 5, 3+ pedidos y compra en 180 días;
          Sensibles a promociones = 2+ pedidos y ≥ 60 % de líneas con descuento; Fieles = 3+ pedidos y compra en 180 días; En riesgo = 2+ pedidos y más de 150 días sin comprar; Recientes = primer y único pedido en los últimos 90 días; el resto, Ocasionales.
        </Note>
      </Panel>
      <Panel kicker="Retención" title="Cohortes trimestrales: % que vuelve a comprar">
        <Heat title="Retención por cohorte trimestral" rowHead="Cohorte (clientes)" rows={cu.cohorts.map((c) => `${c.label} (${fnum(c.n)})`)} cols={Array.from({ length: maxQ - 1 }, (_, k) => `+${k + 1}T`)}
          cells={cu.cohorts.map((c) => c.ret.slice(1).concat(Array(maxQ).fill(null)).slice(0, maxQ - 1))} fmt={(v) => fpct(v, 0)} />
        <Note>Cada fila agrupa a los clientes por el trimestre de su primera compra; cada columna, el % que compra de nuevo N trimestres después. Las celdas vacías aún no se han observado.</Note>
      </Panel>
      <div className="grid gap-12 lg:grid-cols-2">
        <Panel kicker="Frecuencia" title="Pedidos por cliente">
          <Bars label="Clientes por número de pedidos" fmt={(v) => fnum(v)} rows={cu.freq.map((v, k) => ({ key: String(k), label: k < 4 ? `${k + 1} pedido${k ? 's' : ''}` : '5 o más', value: v, note: fpct(v / cu.n, 0) }))} />
        </Panel>
        <Panel kicker="Distribución" title="Valor acumulado por cliente">
          <Bars label="Clientes por tramo de valor" fmt={(v) => fnum(v)} color="#3c3d3f" rows={cu.spend.map((v, k) => ({ key: String(k), label: cu.bins[k + 1] === Infinity ? `≥ ${cu.bins[k]} €` : `${cu.bins[k]}–${cu.bins[k + 1]} €`, value: v, note: fpct(v / cu.n, 0) }))} />
        </Panel>
      </div>
      <div className="grid gap-12 lg:grid-cols-2">
        <Panel kicker="Captación" title="Retención y valor por origen">
          <Grid max="max-h-none" right={[1, 2, 3, 4]} head={['Origen', 'Clientes', 'Recompra 180 d', 'Valor medio', 'Valor 3 años']}
            rows={srcRows.sort((a, b) => (b.rep180 ?? 0) - (a.rep180 ?? 0)).map((s) => [s.name, fnum(s.n), fpct(s.rep180, 0), feur(s.avgValue), s.clv?.clv3 ? feur(s.clv.clv3) : 'n/d'])} />
          <Note>Origen = fuente del primer pedido. Valor a 3 años = margen bruto del primer año × (1 + r + r²), con r = % de clientes que vuelve a comprar en su segundo año. Solo con 30+ clientes observados.</Note>
        </Panel>
        <Panel kicker="Canal" title="Comportamiento omnicanal">
          <Grid max="max-h-none" right={[1, 2, 3]} head={['Perfil', 'Clientes', 'Valor medio', 'Pedidos medios']} rows={cu.chRows.map((c) => [c.name, fnum(c.n), feur(c.avgValue), fnum(c.avgOrders, 2)])} />
          <Note>Los clientes que compran en ambos canales acumulan más valor; parte de la diferencia es que han comprado más veces (más oportunidades de cruzar canal).</Note>
        </Panel>
      </div>
      <Panel kicker="Afinidad" title="Peso de cada categoría en el gasto del segmento">
        <Heat title="Afinidad de categoría por segmento" rowHead="Segmento" rows={segs.map((s) => s.name)} cols={db.cats} cells={segs.map((s) => s.cat)} fmt={(v) => fpct(v, 0)} />
        <TableView head={['Segmento', ...db.cats]} rows={segs.map((s) => [s.name, ...s.cat.map((v) => fpct(v, 1))])} />
      </Panel>
      <Panel kicker="Límites" title="Qué no dice este análisis">
        <ul className="max-w-[80ch] list-disc space-y-1.5 pl-5 text-[13px] leading-relaxed">
          <li>Los tickets de tienda sin tarjeta ({fpct(cu.anonShare, 0)} de la venta) no se pueden asignar: el valor de los clientes de tienda está infraestimado.</li>
          <li>El valor a 3 años es una extrapolación simple con dos años de historia, no un modelo probabilístico (BG/NBD, Gamma-Gamma); sirve para comparar orígenes, no para presupuestar.</li>
          <li>Un cliente que cambia de dispositivo o compra sin registrarse cuenta como cliente nuevo: la recompra real puede ser algo mayor.</li>
          <li>Los segmentos son reglas fijas, legibles y revisables; no son clusters estadísticos.</li>
        </ul>
      </Panel>
    </div>
  );
}
