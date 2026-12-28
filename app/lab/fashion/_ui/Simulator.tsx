'use client';
import { useMemo, useState } from 'react';
import { SIM_BASE, SIM_SCEN, feur, fnum, fpct, simulate, type SimIn } from '../_model/kpi';
import { Grid, Note, Panel } from './charts';
import type { ModProps } from './Studio';

// [clave, etiqueta, mínimo, máximo, paso, unidad, ¿porcentaje?]
const FIELDS: [keyof SimIn, string, number, number, number, string, boolean?][] = [
  ['price', 'Precio de venta (sin IVA)', 20, 400, 1, '€'],
  ['disc', 'Descuento medio', 0, 0.6, 0.01, '%', true],
  ['cost', 'Coste unitario del producto', 5, 200, 1, '€'],
  ['stock', 'Inventario disponible', 0, 20000, 50, 'uds'],
  ['budget', 'Presupuesto de marketing', 0, 100000, 500, '€'],
  ['cac', 'CAC (coste por pedido captado)', 5, 300, 1, '€'],
  ['visits', 'Visitas sin pago (orgánico, directo)', 0, 200000, 1000, 'visitas'],
  ['conv', 'Tasa de conversión de esas visitas', 0.002, 0.08, 0.001, '%', true],
  ['ret', 'Tasa de devolución', 0, 0.6, 0.01, '%', true],
  ['upt', 'Unidades por pedido', 1, 3, 0.05, 'uds'],
  ['handling', 'Coste logístico por devolución', 0, 30, 0.5, '€'],
];

export default function Simulator(_: ModProps) {
  const [x, setX] = useState<SimIn>(SIM_BASE);
  const sc = useMemo(() => Object.entries(SIM_SCEN).map(([name, m]) => {
    const inp = { ...x, conv: x.conv * m.conv, cac: x.cac * m.cac, ret: Math.max(0, Math.min(0.9, x.ret + m.ret)) };
    return { name, inp, out: simulate(inp) };
  }), [x]);
  const base = sc[1].out;
  const set = (k: keyof SimIn, v: number) => setX((p) => ({ ...p, [k]: v }));
  return (
    <div className="space-y-12">
      <p className="max-w-[80ch] border-l-2 border-accent-ink pl-3 text-[13px]">Herramienta de razonamiento, no de predicción: calcula el resultado de una campaña de producto a partir de supuestos que puedes cambiar. Los valores iniciales están en el orden de magnitud de los datos simulados (precio medio de outerwear ligero, CAC medio de pago, conversión online y devolución de 2025).</p>
      <div className="grid gap-12 lg:grid-cols-[1fr_1.3fr]">
        <Panel kicker="Supuestos" title="Entradas" aside={<button type="button" onClick={() => setX(SIM_BASE)} className="font-mono text-[11px] text-accent-ink underline-offset-4 hover:underline">Restablecer</button>}>
          <div className="space-y-3">
            {FIELDS.map(([k, label, min, max, step, unit, pct]) => (
              <label key={k} className="grid grid-cols-[1fr_120px] items-center gap-x-3 gap-y-1">
                <span className="text-[13px]">{label}</span>
                <span className="flex items-center gap-1.5">
                  <input type="number" name={k} min={pct ? min * 100 : min} max={pct ? max * 100 : max} step={pct ? step * 100 : step} value={pct ? +(x[k] * 100).toFixed(2) : x[k]}
                    onChange={(e) => { const v = +e.target.value; if (Number.isFinite(v)) set(k, Math.max(min, Math.min(max, pct ? v / 100 : v))); }}
                    className="h-9 w-full rounded-[3px] border border-carbon/25 bg-hud px-2 text-right font-mono text-[12px] tabular-nums" aria-label={label} />
                  <span className="w-10 font-mono text-[11px] text-mute">{unit}</span>
                </span>
                <input type="range" name={k + "-slider"} min={min} max={max} step={step} value={x[k]} onChange={(e) => set(k, +e.target.value)} className="col-span-2 accent-[#C23D0B]" aria-label={label + ' (deslizador)'} />
              </label>
            ))}
          </div>
        </Panel>
        <div className="space-y-12">
          <Panel kicker="Escenario base" title="Resultado">
            <dl className="grid grid-cols-2 gap-px border border-edge bg-edge sm:grid-cols-3">
              {([
                ['Ingresos netos', feur(base.revenue)], ['Margen bruto', `${feur(base.gross)} · ${fpct(base.margin, 0)}`], ['Beneficio estimado', feur(base.profit)],
                ['Unidades vendidas', `${fnum(base.sold)}${base.lost > 0 ? ` (sin stock: ${fnum(base.lost)})` : ''}`], ['Punto de equilibrio', base.breakEven === null ? 'no se alcanza' : fnum(base.breakEven) + ' uds'], ['Stock restante', fnum(base.remaining) + ' uds'],
                ['Contribución por unidad', feur(base.unitContrib, 2)], ['Rentabilidad', fpct(base.roi, 0)], ['Unidades devueltas', fnum(base.returned)],
              ] as [string, string][]).map(([a, b]) => (
                <div key={a} className="bg-bone p-3">
                  <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-mute">{a}</dt>
                  <dd className={`mt-1 font-mono text-[16px] tabular-nums ${a === 'Beneficio estimado' && base.profit < 0 ? 'text-accent-ink' : ''}`}>{b}</dd>
                </div>
              ))}
            </dl>
          </Panel>
          <Panel kicker="Sensibilidad" title="Tres escenarios">
            <Grid max="max-h-none" right={[1, 2, 3]} head={['', ...sc.map((s) => s.name)]} rows={([
              ['Conversión', (s) => fpct(s.inp.conv, 2)], ['CAC', (s) => feur(s.inp.cac)], ['Devolución', (s) => fpct(s.inp.ret, 0)],
              ['Unidades vendidas', (s) => fnum(s.out.sold)], ['Ingresos netos', (s) => feur(s.out.revenue)], ['Margen bruto', (s) => feur(s.out.gross)],
              ['Beneficio estimado', (s) => feur(s.out.profit)], ['Punto de equilibrio', (s) => (s.out.breakEven === null ? 'no se alcanza' : fnum(s.out.breakEven) + ' uds')], ['Stock restante', (s) => fnum(s.out.remaining)],
            ] as [string, (s: (typeof sc)[number]) => string][]).map(([l, g]) => [l, ...sc.map(g)])} />
            <Note>Conservador: conversión −20 %, CAC +20 %, devolución +3 pp. Optimista: conversión +15 %, CAC −10 %, devolución −2 pp.</Note>
          </Panel>
        </div>
      </div>
      <Panel kicker="Transparencia" title="Fórmulas, supuestos y límites">
        <div className="grid gap-8 text-[13px] leading-relaxed lg:grid-cols-2">
          <ul className="space-y-1.5 font-mono text-[12px]">
            <li>pedidos = presupuesto / CAC + visitas × conversión × (1 + 1,5 × descuento)</li>
            <li>demanda = pedidos × unidades por pedido</li>
            <li>vendidas = mín(demanda, inventario)</li>
            <li>devueltas = vendidas × tasa de devolución (vuelven a stock)</li>
            <li>ingresos netos = (vendidas − devueltas) × precio × (1 − descuento)</li>
            <li>margen bruto = ingresos netos − (vendidas − devueltas) × coste</li>
            <li>beneficio = margen bruto − presupuesto − devueltas × coste logístico</li>
            <li>contribución/ud = precio × (1 − desc.) × (1 − dev.) − coste × (1 − dev.) − dev. × logística</li>
            <li>punto de equilibrio = presupuesto / contribución por unidad</li>
            <li>rentabilidad = beneficio / (presupuesto + vendidas × coste)</li>
          </ul>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>El efecto del descuento sobre la conversión (elasticidad 1,5) es un supuesto, no una medida: en la realidad se estima con tests de precio.</li>
            <li>El CAC se trata como constante: en la práctica crece al aumentar el presupuesto (rendimientos decrecientes).</li>
            <li>El beneficio es de contribución: no incluye alquiler, personal, envíos de venta ni costes fijos.</li>
            <li>No modela canibalización de otros productos ni el valor futuro de los clientes captados.</li>
            <li>Los resultados no son predicciones garantizadas: sirven para comparar decisiones con los mismos supuestos.</li>
          </ul>
        </div>
      </Panel>
    </div>
  );
}
