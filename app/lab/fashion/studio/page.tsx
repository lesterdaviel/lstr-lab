import type { Metadata } from 'next';
import { HYPOTHESES } from '../_model/gen';
import { KPI_DEFS, fdelta, fk, fnum, fpct } from '../_model/kpi';
import { TABLES } from '../_model/dictionary';
import S from '../_model/summary.json';
import PrintButton from '../_ui/PrintButton';
import { LabFooter, LabNav, Section, Sheet, Tag } from '../_ui/Shell';
import Studio from '../_ui/Studio';

export const metadata: Metadata = {
  title: 'LSTR STUDIO · Fashion Business Simulation — LSTR LAB',
  description: 'Caso de business intelligence de moda sobre una marca ficticia con 24 meses de datos sintéticos: dashboard ejecutivo, producto, clientes, marketing, fashion intelligence, simulador y motor de alertas.',
};

const kb = (b: number) => (b >= 1048576 ? `${(b / 1048576).toLocaleString('es-ES', { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const ROWS: Record<string, number> = {
  products: S.counts.products, product_variants: S.counts.variants, customers: S.counts.customers, orders: S.counts.orders, order_items: S.counts.items, returns: S.counts.returns,
  inventory_movements: S.counts.moves, inventory: S.counts.snapshots, marketing_campaigns: S.counts.campaigns, marketing_spend: S.counts.spendRows, web_traffic: S.counts.trafficRows, calendar: S.counts.days, sales_channels: 2,
};
const TESTS = [
  'Claves foráneas e identificadores únicos en las 13 tablas (SQLite con foreign_keys = ON).',
  'Determinismo: la misma semilla produce exactamente los mismos datos.',
  'Ventas coherentes con pedidos, precios, descuentos y márgenes; primer pedido y fecha de alta del cliente.',
  'Devoluciones: nunca más unidades ni más importe que la línea vendida, y siempre posteriores a la venta.',
  'Inventario: nunca negativo y cada foto mensual igual a la suma de movimientos.',
  'Ventas mensuales, AOV, UPT y devolución por año y canal: SQL = dashboard.',
  'ABC, sell-through, stock, campañas, embudo, RFM, retención y descuentos: SQL = dashboard.',
  'Filtros: las partes (canal, categoría, colección) suman el total.',
  'Comparaciones con periodo y año anterior; tasas acotadas y sin divisiones por cero.',
  'LSTR Insights detecta los problemas sembrados en el generador.',
  'Separación: los datos simulados no contienen nombres de empresas reales; cada cifra real tiene fuente oficial.',
];

export default function StudioPage() {
  const y24 = S.y24, y25 = S.y25;
  const high = S.insights.filter((i) => i.priority === 'Alta');
  const med = S.insights.filter((i) => i.priority !== 'Alta').slice(0, 4);
  return (
    <>
      <LabNav here="studio" />
      <main className="px-5 md:px-8">
        <div className="mx-auto max-w-[1320px]">
          <header className="pb-12 pt-14 md:pt-20">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-[12px] tracking-[0.12em] text-mute">01 —</span>
              <Tag>Simulación · datos sintéticos</Tag>
            </div>
            <h1 className="mt-5 font-display text-[clamp(40px,6.4vw,92px)] font-bold leading-[0.92] tracking-[-0.035em]">LSTR STUDIO</h1>
            <p className="mt-3 font-display text-[clamp(18px,2vw,26px)] tracking-[-0.01em] text-carbon/80">Fashion Business Simulation</p>
            <p className="mt-6 max-w-[64ch] text-[16px] leading-relaxed text-carbon/85">
              Marca ficticia de moda masculina contemporánea con sede en Madrid. Precio premium accesible, cliente de 20 a 40 años, una tienda propia y venta online.
              Veinticuatro meses de operaciones simuladas para responder a una pregunta de dirección:{' '}
              <b className="font-medium">¿cuál es la situación comercial de la empresa y qué decisiones debería tomar?</b>
            </p>
            <dl className="mt-10 grid grid-cols-2 border-l border-t border-edge sm:grid-cols-3 lg:grid-cols-6">
              {([
                ['Ventas netas 2025', fk(y25.net)], ['Crecimiento', fdelta(y25.net / y24.net - 1)], ['Margen bruto', fpct(y25.margin)],
                ['Pedidos 2025', fnum(y25.orders)], ['Clientes', fnum(S.counts.customers)], ['Referencias', fnum(S.counts.products)],
              ] as [string, string][]).map(([a, b]) => (
                <div key={a} className="border-b border-r border-edge p-4">
                  <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-mute">{a}</dt>
                  <dd className="mt-1.5 font-mono text-[22px] tabular-nums">{b}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-2 font-mono text-[11px] text-mute">Cifras simuladas, calculadas a partir de las transacciones del dataset. No corresponden a ninguna empresa real.</p>
          </header>

          <div className="space-y-20">
            <Section n="Ficha del caso" title="Para reclutadores" lead={<p>Resumen del caso en una página. Todo lo que aparece aquí se puede comprobar en el explorador interactivo, en la metodología y en los datos descargables.</p>}>
              <div className="mb-6 flex flex-wrap gap-2 print:hidden">
                <a className="btn" href="#explorar">Explorar dashboard</a>
                <a className="btn btn-ghost" href="#metodologia">Metodología</a>
                <a className="btn btn-ghost" href="#hipotesis">Hipótesis y fuentes</a>
                <a className="btn btn-ghost" href="#datos">Descargar dataset</a>
                <a className="btn btn-ghost" href="/lab/data/queries.sql" download>Consultas SQL</a>
                <PrintButton />
              </div>
              <Sheet rows={[
                ['Contexto', 'LSTR STUDIO es una marca inventada para este caso: no existe, no tiene clientes reales y sus datos son sintéticos. Su posicionamiento toma como referencia el espacio de marcas como COS, ARKET, Lemaire, Our Legacy o A.P.C., pero su identidad, nombre y productos son propios.'],
                ['Problema', 'Tras dos años de actividad, la dirección necesita saber si el crecimiento es sano: qué productos y categorías lo sostienen, dónde se pierde margen, cuánto stock está inmovilizado, qué clientes vuelven y qué inversión en marketing es rentable.'],
                ['Objetivo', 'Construir un sistema de análisis completo, de la base de datos al cuadro de mando, que responda con cifras trazables y recomendaciones justificadas.'],
                ['Dataset', `${fnum(S.counts.products)} referencias, ${fnum(S.counts.variants)} variantes, ${fnum(S.counts.customers)} clientes, ${fnum(S.counts.orders)} pedidos, ${fnum(S.counts.items)} líneas de pedido, ${fnum(S.counts.returns)} devoluciones, ${fnum(S.counts.moves)} movimientos de inventario y ${S.counts.campaigns} campañas. 13 tablas relacionales, 24 meses (2024–2025), semilla ${S.seed}.`],
                ['Metodología', 'Generador determinista con comportamientos realistas y problemas sembrados a propósito → tablas relacionales exportadas a CSV → KPI calculados solo a partir de transacciones → validación cruzada con SQL en pruebas automáticas → análisis por módulos y motor de reglas para las alertas.'],
                ['Herramientas', 'TypeScript, React y Next.js (exportación estática), gráficos SVG propios sin librerías, Node.js para el generador y las pruebas (node:test), SQLite (node:sqlite) y SQL para validar los indicadores.'],
                ['Análisis', 'Dashboard ejecutivo con comparaciones; producto y merchandising (ABC, sell-through, cobertura, tallas y colores, matriz demanda × margen); clientes (RFM, cohortes, valor estimado); marketing (CTR, CPA, CAC, ROAS, contribución, embudo); fashion intelligence; simulador de decisiones; LSTR Insights.'],
                ['Hallazgos', <ul key="h" className="list-disc space-y-1 pl-5">{[...high, ...med].map((i) => <li key={i.title}>{i.title}.</li>)}</ul>],
                ['Decisiones', <ul key="d" className="list-disc space-y-1 pl-5">
                  <li>Recortar las {S.deficit.length} campañas de 2025 con contribución negativa y mover ese presupuesto a campañas rentables, validándolo antes con un test de incrementalidad.</li>
                  <li>Comprar calzado y abrigo de temporada en dos fases: compra inicial corta y reposición según venta real.</li>
                  <li>Reponer antes las referencias de continuidad que se agotan y ajustar la curva de compra hacia las tallas L y XL.</li>
                  <li>Revisar el patrón del Wide Leg Jean y la guía de tallas online antes de volver a comprar denim.</li>
                  <li>Reducir la dependencia del descuento en camisetas y revisar el checkout tras la incidencia de agosto de 2025.</li>
                </ul>],
                ['Limitaciones', 'Los patrones los decide el generador y el análisis los recupera: el caso demuestra método, no resultados reales. Atribución de último clic. Valor de cliente por extrapolación simple. El margen no incluye logística ni costes fijos. No hay fotografía de producto porque no hay imágenes con licencia.'],
                ['Aprendizajes', 'Separar generación, cálculo y presentación permite comprobar cada KPI con SQL. Escribir la fórmula de cada indicador junto a la cifra evita lecturas ambiguas. Una métrica atribuida (ROAS) engaña si no se lee junto al margen y la recompra.'],
              ]} />
            </Section>

            <section className="print:hidden" aria-label="Explorador interactivo">
              <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2 border-t border-carbon pt-6">
                <h2 className="text-[22px] font-medium tracking-[-0.01em]">Explorador interactivo</h2>
                <p className="font-mono text-[11px] text-mute">Los datos se descargan al abrir esta página y se calculan en el navegador.</p>
              </div>
              <Studio />
            </section>

            <Section id="metodologia" n="Metodología" title="Cómo se calcula cada cifra" lead={
              <p>Ningún KPI se guarda precalculado: todos salen de las tablas de pedidos, líneas, devoluciones, inventario y marketing, con el mismo código en el navegador y en las pruebas. Las pruebas comparan ese código con consultas SQL independientes sobre los CSV.</p>
            }>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-[13.5px]">
                  <thead>
                    <tr className="font-mono text-[10px] uppercase tracking-[0.12em] text-mute">
                      <th scope="col" className="py-2 pr-4 text-left font-medium">Indicador</th><th scope="col" className="py-2 pr-4 text-left font-medium">Fórmula</th><th scope="col" className="py-2 text-left font-medium">Uso comercial</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.values(KPI_DEFS).map(([n, f, u]) => (
                      <tr key={n} className="border-t border-edge align-top print:break-inside-avoid">
                        <th scope="row" className="py-2 pr-4 text-left font-medium">{n}</th><td className="py-2 pr-4">{f}</td><td className="py-2 text-mute">{u}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <h3 className="mt-10 text-[17px] font-medium">Pruebas automáticas</h3>
              <ol className="mt-3 max-w-[80ch] list-decimal space-y-1 pl-5 text-[14px] marker:font-mono marker:text-mute">{TESTS.map((t) => <li key={t}>{t}</li>)}</ol>
              <p className="mt-3 font-mono text-[11px] text-mute">npm run lab:data · npm run lab:test</p>
            </Section>

            <Section id="hipotesis" n="Hipótesis" title="Supuestos del generador" lead={
              <p>Al ser una simulación, no hay fuentes externas: estas son las reglas con las que se generaron los datos. Incluyen problemas sembrados a propósito (compras erróneas, un patrón defectuoso, campañas que pierden dinero, una incidencia en el checkout) para comprobar que el análisis los encuentra.</p>
            }>
              <Sheet rows={HYPOTHESES.map(([k, v]) => [k, v])} />
            </Section>

            <Section id="datos" n="Datos" title="Dataset y diccionario" lead={
              <p>Modelo relacional de 13 tablas. Cada CSV se puede cargar en una base de datos con el esquema SQL; las consultas de ejemplo reproducen las cifras del dashboard.</p>
            }>
              <div className="mb-6 flex flex-wrap gap-2">
                <a className="btn btn-ghost" href="/lab/data/schema.sql" download>schema.sql</a>
                <a className="btn btn-ghost" href="/lab/data/queries.sql" download>queries.sql · 11 consultas</a>
                <a className="btn btn-ghost" href="/lab/data/csv/data_dictionary.csv" download>Diccionario de datos (CSV)</a>
              </div>
              <ul className="divide-y divide-edge border-y border-edge">
                {TABLES.map((t) => (
                  <li key={t.name} className="flex items-baseline gap-4 py-3">
                    <details className="min-w-0 flex-1">
                      <summary className="grid cursor-pointer grid-cols-[1fr_auto] items-baseline gap-x-6 gap-y-1 sm:grid-cols-[200px_1fr_auto]">
                        <span className="font-mono text-[13px]">{t.name}</span>
                        <span className="hidden text-[13.5px] text-mute sm:block">{t.desc}</span>
                        <span className="font-mono text-[11px] tabular-nums text-mute">{fnum(ROWS[t.name] ?? 0)} filas · {kb((S.csv as Record<string, number>)[t.name + '.csv'] ?? 0)}</span>
                      </summary>
                      <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[520px] border-collapse text-[13px]">
                        <tbody>
                          {t.cols.map(([c, ty, d, k]) => (
                            <tr key={c} className="border-t border-edge/70 align-top">
                              <td className="py-1 pr-4 font-mono text-[12px]">{c}</td><td className="py-1 pr-4 font-mono text-[11px] text-mute">{ty}</td><td className="py-1 pr-4">{d}</td><td className="py-1 font-mono text-[11px] text-mute">{k ?? ''}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table></div>
                    </details>
                    <a className="shrink-0 font-mono text-[12px] text-accent-ink underline-offset-4 hover:underline" href={`/lab/data/csv/${t.name}.csv`} download aria-label={`Descargar ${t.name}.csv`}>CSV ↓</a>
                  </li>
                ))}
              </ul>
            </Section>
          </div>
        </div>
      </main>
      <LabFooter />
    </>
  );
}
