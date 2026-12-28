'use client';
import { useMemo, useState } from 'react';
import { FUNNEL, customers, fdate, feur, fk, fnum, fpct, funnel, marketing, mlabel, monthlyConv } from '../_model/kpi';
import { Bars, C1, Grid, LineChart, Note, Panel, TableView } from './charts';
import type { ModProps } from './Studio';

export default function Marketing({ db, f }: ModProps) {
  const [src, setSrc] = useState(-1);
  const r = useMemo(() => {
    const mk = marketing(db, f);
    const cu = customers(db);
    return { mk, cu, mc: monthlyConv(db) };
  }, [db, f]);
  const fun = useMemo(() => funnel(db, f, src), [db, f, src]);
  const paid = r.mk.channels.filter((c) => c.spend > 0);
  const drop = fun.slice(0, -1).map((v, k) => ({ k, d: 1 - fun[k + 1] / (v || 1) })).sort((a, b) => b.d - a.d)[0];
  const totSpend = paid.reduce((x, c) => x + c.spend, 0);
  // Reasignación: se recorta la mitad de lo invertido en campañas con contribución negativa y se reparte entre las
  // campañas de contribución positiva y escalables. Estimación ingenua con rendimientos decrecientes (×0,5).
  const losers = r.mk.rows.filter((x) => x.spend > 2000 && x.contrib < 0).sort((a, b) => a.contrib - b.contrib);
  const winners = r.mk.rows.filter((x) => x.spend > 2000 && x.contrib > 0 && (x.contribPerEur ?? 0) > 0.3 && !/BRAND|RET/.test(x.code)).sort((a, b) => (b.contribPerEur ?? 0) - (a.contribPerEur ?? 0)).slice(0, 3);
  const freed = losers.reduce((x, l) => x + l.spend * 0.5, 0);
  const gain = losers.reduce((x, l) => x - 0.5 * l.spend * (l.contribPerEur ?? 0), 0) + (winners.length ? (freed / winners.length) * winners.reduce((x, w) => x + 0.5 * (w.contribPerEur ?? 0), 0) : 0);
  const clvBy = (name: string) => r.cu.srcRows.find((s) => s.name === name)?.clv?.clv3 ?? null;
  return (
    <div className="space-y-12">
      <section className="grid gap-px border border-edge bg-edge sm:grid-cols-2 lg:grid-cols-4" aria-label="Resumen de marketing">
        {([
          ['Inversión', fk(totSpend), `${fdate(f.from)} – ${fdate(f.to)}`],
          ['Ingresos netos atribuidos', fk(paid.reduce((x, c) => x + c.rev, 0)), 'canales de pago y email · último clic'],
          ['Contribución', fk(paid.reduce((x, c) => x + c.contrib, 0)), 'margen bruto atribuido − inversión'],
          ['Clientes nuevos atribuidos', fnum(paid.reduce((x, c) => x + c.newC, 0)), `CAC medio ${feur(totSpend / Math.max(1, paid.reduce((x, c) => x + c.newC, 0)))}`],
        ] as [string, string, string][]).map(([a, b, c]) => (
          <div key={a} className="bg-bone p-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-mute">{a}</p>
            <p className="mt-1 font-mono text-[22px] tabular-nums">{b}</p>
            <p className="mt-1 text-[12px] text-mute">{c}</p>
          </div>
        ))}
      </section>
      <Panel kicker="Canales" title="Rendimiento por canal">
        <Grid max="max-h-none" right={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]} head={['Canal', 'Inversión', 'Impresiones', 'Clics', 'CTR', 'CPC', 'CPM', 'Pedidos', 'CPA', 'CAC', 'ROAS', 'Contribución']}
          rows={r.mk.channels.map((c) => [c.name, feur(c.spend), fnum(c.impr), fnum(c.clicks), fpct(c.ctr, 2), feur(c.cpc, 2), feur(c.cpm, 2), fnum(c.conv), feur(c.cpa, 2), feur(c.cac), c.roas === null ? 'n/d' : fnum(c.roas, 2), <b key="c" className={`font-medium ${c.contrib < 0 ? 'text-accent-ink' : ''}`}>{feur(c.contrib)}</b>])} />
        <Note>Email: «impresiones» son envíos entregados y la inversión es el coste de la plataforma. Orgánico no tiene inversión: su ROAS y CAC no se calculan. Influencer usa códigos de descuento del 15 %.</Note>
      </Panel>
      <div className="grid gap-12 lg:grid-cols-[1.2fr_1fr]">
        <Panel kicker="Campañas" title="Contribución por campaña">
          <Bars label="Contribución por campaña" fmt={(v) => fk(v)} rows={[...r.mk.rows].filter((x) => x.spend > 0).sort((a, b) => b.contrib - a.contrib).map((x) => ({ key: x.code, label: x.name, value: x.contrib, note: 'ROAS ' + (x.roas === null ? 'n/d' : fnum(x.roas, 2)) }))} />
          <Note>Barras a la izquierda (naranja): la campaña no recupera con margen bruto lo invertido. Un ROAS por encima de 1 no basta: con un margen del ~60 %, el punto de equilibrio está en un ROAS de ~1,65.</Note>
        </Panel>
        <Panel kicker="Captación" title="CAC frente al valor del cliente">
          <Grid max="max-h-none" right={[1, 2, 3]} head={['Canal', 'CAC', 'Valor 3 años', 'Ratio']} rows={['Meta Ads', 'Google Ads', 'TikTok Ads', 'Influencer'].map((n) => {
            const c = r.mk.channels.find((x) => x.name === n);
            const v = clvBy(n);
            return [n, feur(c?.cac ?? null), v === null ? 'n/d (pocos datos)' : feur(v), c?.cac && v ? fnum(v / c.cac, 2) + ' ×' : 'n/d'];
          })} />
          <Note>Valor 3 años = margen bruto estimado del cliente según su origen (módulo Clientes). Una ratio menor que 1 indica que captar ese cliente cuesta más de lo que deja; mayor que 1, que una campaña con contribución negativa en la primera compra puede recuperarse con la recompra.</Note>
        </Panel>
      </div>
      <Panel kicker="Detalle" title="Todas las campañas">
        <Grid right={[2, 3, 4, 5, 6, 7, 8, 9, 10, 11]} head={['Campaña', 'Canal', 'Inversión', 'Alcance', 'Clics', 'CTR', 'CPM', 'Pedidos', 'CAC', 'Ingresos', 'ROAS', 'Contribución']}
          rows={r.mk.rows.map((x) => [x.name, x.channel, feur(x.spend), x.reach === null ? 'n/d' : fnum(x.reach), fnum(x.clicks), fpct(x.ctr, 2), feur(x.cpm, 2), fnum(x.conv), feur(x.cac), feur(x.rev), x.roas === null ? 'n/d' : fnum(x.roas, 2), feur(x.contrib)])} />
        <Note>El alcance es una estimación del simulador y solo se muestra con el periodo completo (no es sumable por días).</Note>
      </Panel>
      <div className="grid gap-12 lg:grid-cols-2">
        <Panel kicker="Embudo" title="De la visita a la compra" aside={
          <label className="flex items-center gap-2 font-mono text-[11px] text-mute">Fuente
            <select name="fuente" value={src} onChange={(e) => setSrc(+e.target.value)} className="h-8 rounded-[3px] border border-carbon/25 bg-hud px-1.5 text-[12px] text-carbon">
              <option value={-1}>Todas</option>
              {db.sources.slice(0, 7).map((s, k) => <option key={s} value={k}>{s}</option>)}
            </select>
          </label>}>
          <div className="space-y-2">
            {FUNNEL.map((name, k) => {
              const v = fun[k];
              const next = fun[k + 1];
              return (
                <div key={name}>
                  <div className="flex justify-between text-[13px]"><span>{name}</span><span className="font-mono text-[12px] tabular-nums">{fnum(v)} · {fpct(v / (fun[0] || 1), k ? 2 : 0)}</span></div>
                  <div className="mt-1 h-3 rounded-[2px]" style={{ width: `${Math.max(0.6, (v / (fun[0] || 1)) * 100)}%`, background: k === 4 ? C1 : '#3c3d3f' }} />
                  {next !== undefined && <p className="mt-1 font-mono text-[11px] text-mute">↓ abandono {fpct(1 - next / (v || 1), 1)}</p>}
                </div>
              );
            })}
          </div>
          <Note>Mayor abandono: de «{FUNNEL[drop.k]}» a «{FUNNEL[drop.k + 1]}» ({fpct(drop.d, 0)}). {drop.k === 1 ? 'Ahí actúan fotos, guía de tallas y disponibilidad de la talla buscada.' : drop.k === 0 ? 'Tráfico que no llega a ver producto: revisar la calidad de las audiencias y las páginas de aterrizaje.' : 'Revisar costes de envío, métodos de pago y errores del checkout.'}</Note>
        </Panel>
        <Panel kicker="Conversión mensual" title="Inicios de compra que terminan en pedido">
          <LineChart title="Tasa de finalización del checkout por mes" labels={r.mc.map((m) => mlabel(m.m))} fmt={(x) => fpct(x, 0)} series={[{ name: 'Finalización del checkout', color: C1, values: r.mc.map((m) => m.complete) }]} height={220} />
          <Note>La caída de agosto de 2025 coincide con una incidencia simulada del checkout (4–24 ago). LSTR Insights la detecta comparando cada mes con la media de los tres anteriores.</Note>
          <TableView head={['Mes', 'Sesiones', 'Inicios de compra', 'Pedidos', 'Conversión', 'Finalización']} rows={r.mc.map((m) => [mlabel(m.m), fnum(m.sessions), fnum(m.checkout), fnum(m.purchases), fpct(m.conv, 2), fpct(m.complete, 1)])} />
        </Panel>
      </div>
      <Panel kicker="Recomendación" title="Reasignar presupuesto">
        {losers.length ? (
          <div className="grid gap-8 lg:grid-cols-2">
            <div>
              <p className="text-[14px] leading-relaxed">Recortar a la mitad las {losers.length} campañas con contribución negativa libera <b className="font-medium">{feur(freed)}</b> en el periodo:</p>
              <ul className="mt-2 space-y-1 text-[13px]">{losers.map((l) => <li key={l.code}>− {l.name}: {feur(l.spend * 0.5)} (contribución {feur(l.contrib)})</li>)}</ul>
              <p className="mt-4 text-[14px] leading-relaxed">Destino propuesto, a partes iguales, en campañas rentables que admiten más inversión:</p>
              <ul className="mt-2 space-y-1 text-[13px]">{winners.map((w) => <li key={w.code}>+ {w.name}: {fnum(w.contribPerEur, 2)} € de contribución por euro invertido</li>)}</ul>
            </div>
            <div className="border-l-2 border-accent-ink pl-4 text-[13px] leading-relaxed">
              <p><b className="font-medium">Impacto estimado: {feur(gain)} de contribución.</b> Estimación ingenua: supone que el euro adicional rinde la mitad que el euro medio actual (rendimientos decrecientes) y que el euro recortado deja de aportar lo que aportaba.</p>
              <p className="mt-2">No incluye búsqueda de marca ni retargeting: su volumen depende de la demanda existente y no escala con más presupuesto. Antes de mover todo el presupuesto, validar con un test de incrementalidad (exclusión geográfica o grupo de control).</p>
            </div>
          </div>
        ) : <Note>Ninguna campaña con inversión relevante tiene contribución negativa en el periodo.</Note>}
      </Panel>
      <Panel kicker="Atribución" title="Cómo leer estas cifras">
        <ul className="max-w-[80ch] list-disc space-y-1.5 pl-5 text-[13px] leading-relaxed">
          <li><b className="font-medium">Último clic.</b> Cada pedido online se asigna a la fuente de la sesión en la que se compró. Infravalora los canales que generan descubrimiento (TikTok, influencers, prospección) y sobrevalora los que recogen demanda ya creada (búsqueda de marca, email, retargeting).</li>
          <li><b className="font-medium">Ingresos atribuidos ≠ beneficio.</b> El ROAS usa ingresos netos de devoluciones; la contribución resta el coste de la mercancía y la inversión. Ni siquiera la contribución incluye logística, pagos ni costes fijos.</li>
          <li><b className="font-medium">Atribuido ≠ incremental.</b> Parte de los pedidos atribuidos a email, marca o retargeting habrían llegado igual sin la campaña. Medir el efecto causal requiere experimentos (grupos de control, tests geográficos) o modelos de marketing mix.</li>
        </ul>
      </Panel>
    </div>
  );
}
