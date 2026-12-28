'use client';
import { useMemo, useState } from 'react';
import { feur, insights } from '../_model/kpi';
import { Note, Panel } from './charts';
import type { ModProps } from './Studio';

export default function Insights({ db }: ModProps) {
  const all = useMemo(() => insights(db), [db]);
  const [kind, setKind] = useState('Todas');
  const kinds = ['Todas', ...new Set(all.map((i) => i.kind))];
  const list = all.filter((i) => kind === 'Todas' || i.kind === kind);
  return (
    <div className="space-y-10">
      <p className="max-w-[80ch] border-l-2 border-accent-ink pl-3 text-[13px]">
        <b className="font-medium">LSTR Insights es un motor de reglas, no un modelo de IA generativa.</b> Cada alerta sale de una condición fija sobre los indicadores (umbral, comparación interanual o media móvil) y muestra los datos que la disparan. Las explicaciones son hipótesis a comprobar, no conclusiones.
      </p>
      <div className="flex flex-wrap gap-1" role="group" aria-label="Filtrar por tipo">
        {kinds.map((k) => <button key={k} type="button" aria-pressed={k === kind} onClick={() => setKind(k)} className={`rounded-[3px] border px-2.5 py-1 font-mono text-[11px] ${k === kind ? 'border-carbon bg-carbon text-bone' : 'border-carbon/25 hover:border-accent-ink'}`}>{k}</button>)}
      </div>
      <ol className="space-y-8">
        {list.map((i) => (
          <li key={i.id} className="grid gap-6 border-t border-carbon pt-4 lg:grid-cols-[1fr_1.4fr]">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-mute">
                <span className={i.priority === 'Alta' ? 'text-accent-ink' : ''}>Prioridad {i.priority.toLowerCase()}</span> · {i.kind}
              </p>
              <h3 className="mt-1 text-[19px] leading-tight">{i.title}</h3>
              <p className="mt-2 text-[14px] leading-relaxed">{i.what}</p>
              <p className="mt-2 font-mono text-[11px] text-mute">Impacto estimado: {feur(i.impact)}</p>
            </div>
            <dl className="grid gap-4 text-[13px] leading-relaxed sm:grid-cols-2">
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-mute">Evidencia</dt>
                <dd><ul className="mt-1 space-y-1 font-mono text-[12px]">{i.evidence.map((e) => <li key={e}>{e}</li>)}</ul></dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-mute">Posibles explicaciones</dt>
                <dd><ul className="mt-1 list-disc space-y-1 pl-4">{i.why.map((e) => <li key={e}>{e}</li>)}</ul></dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-mute">Acción recomendada</dt>
                <dd className="mt-1">{i.action}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-mute">KPI a vigilar</dt>
                <dd className="mt-1">{i.kpi}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ol>
      <Panel kicker="Cómo funciona" title="Reglas y arquitectura">
        <div className="grid gap-8 text-[13px] leading-relaxed lg:grid-cols-2">
          <ul className="list-disc space-y-1.5 pl-5">
            <li><b className="font-medium">Caída de ventas:</b> la finalización del checkout de un mes cae más de un 15 % frente a la media de los tres meses anteriores.</li>
            <li><b className="font-medium">Devoluciones al alza:</b> la tasa de una categoría sube más de 2,5 pp interanual (con 200+ uds).</li>
            <li><b className="font-medium">Pérdida de margen:</b> el margen cae más de 1,5 pp o las unidades rebajadas suben más de 15 pp.</li>
            <li><b className="font-medium">Exceso de inventario:</b> temporada cerrada con sell-through &lt; 70 % o más de 30 semanas de cobertura.</li>
            <li><b className="font-medium">Riesgo de rotura:</b> cobertura &lt; 4 semanas con roturas, o &gt; 12 % de días-variante agotados.</li>
            <li><b className="font-medium">Campaña deficitaria:</b> contribución negativa con más de 3.000 € invertidos.</li>
            <li><b className="font-medium">Categoría en crecimiento:</b> crece 10 pp más que el total.</li>
            <li><b className="font-medium">Baja retención:</b> recompra a 180 días por origen &lt; 60 % de la media.</li>
          </ul>
          <div className="space-y-2">
            <p>La prioridad se asigna por el impacto económico estimado de cada alerta (alta &gt; 15.000 €, media &gt; 4.000 €).</p>
            <p>Cada alerta es un objeto estructurado (tipo, evidencia numérica, hipótesis, acción, KPI). Esa estructura permite conectar en el futuro un modelo de lenguaje que redacte o priorice las alertas desde un servidor propio, sin exponer claves en el navegador ni generar costes mientras no se active. Hoy no hay ningún modelo conectado.</p>
          </div>
        </div>
        <Note>Las reglas se ejecutan en el navegador sobre el dataset completo, en menos de 100 ms, y las mismas reglas se comprueban en las pruebas automáticas.</Note>
      </Panel>
    </div>
  );
}
