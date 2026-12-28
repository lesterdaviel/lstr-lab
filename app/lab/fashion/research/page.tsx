import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { CAVEATS, CUR, FIGURES, PERIOD, SOURCES, SRC_ORDER, fig, srcNo, val, type Co, type Metric } from '../_model/research';
import PrintButton from '../_ui/PrintButton';
import { Duo, Sector } from '../_ui/ResearchCharts';
import { LabFooter, LabNav, Section, Sheet, Tag } from '../_ui/Shell';

export const metadata: Metadata = {
  title: 'Industry Research · Inditex vs H&M — LSTR LAB',
  description: 'Informe con datos reales de Inditex, H&M, Mango y Fast Retailing, tomados de sus informes oficiales, con fuente y página para cada cifra.',
};

const n = (v: number, d = 0) => v.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d });
// Cifra publicada con su referencia: valor formateado + [n.º de fuente, página].
function F({ co, fy, m, d }: { co: Co; fy: string; m: Metric; d?: number }) {
  const f = fig(co, fy, m);
  if (!f) return <span className="text-mute">n/p</span>;
  const pct = m === 'gm' || m === 'ebitM' || m.startsWith('growth') || m === 'onlineShare' || m === 'onlineGrowth';
  const money = !pct && m !== 'stores' && m !== 'markets';
  const txt = (f.approx ? '≈ ' : '') + (pct ? `${f.value > 0 && m.startsWith('growth') ? '+' : ''}${n(f.value, d ?? (m === 'gm' || m === 'ebitM' || f.value % 1 ? 1 : 0))} %` : money ? `${n(f.value, d ?? 0)} ${CUR[co]}` : n(f.value));
  return (
    <span className="whitespace-nowrap font-mono text-[0.93em] tabular-nums">
      {txt}
      <sup className="ml-0.5 font-mono text-[9px] text-mute"><a href={`#src-${f.src}`} className="hover:text-accent-ink" title={`${SOURCES[f.src].title}, p. ${f.page}`}>[{srcNo(f.src)}]</a></sup>
    </span>
  );
}
function Calc({ children }: { children: ReactNode }) {
  return <span className="whitespace-nowrap font-mono text-[0.93em] tabular-nums underline decoration-dotted decoration-mute underline-offset-4" title="Cálculo propio a partir de cifras publicadas">{children}</span>;
}
function Block({ facts, view }: { facts: ReactNode; view: ReactNode }) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="print:break-inside-avoid">
        <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.16em] text-mute">Hechos · cifras publicadas</p>
        <div className="space-y-2 text-[14.5px] leading-relaxed">{facts}</div>
      </div>
      <div className="border-l-2 border-accent-ink bg-hud/70 px-4 py-3 print:break-inside-avoid">
        <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.16em] text-accent-ink">Interpretación · análisis propio</p>
        <div className="space-y-2 text-[14.5px] leading-relaxed">{view}</div>
      </div>
    </div>
  );
}
function R({ id, n: num, title, children }: { id: string; n: number; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6 border-t border-edge pt-6">
      <h3 className="mb-5 text-[20px] font-medium tracking-[-0.01em]"><span className="mr-3 font-mono text-[12px] font-normal text-mute">{String(num).padStart(2, '0')}</span>{title}</h3>
      {children}
    </section>
  );
}

const pct = (a: number, b: number) => ((a / b - 1) * 100);
const I = 'Inditex', HM = 'H&M';

export default function ResearchPage() {
  const s = (co: Co, fy: string) => val(co, fy, 'sales')!;
  const iIdx = (s(I, 'FY2025') / s(I, 'FY2022')) * 100, hIdx = (s(HM, 'FY2025') / s(HM, 'FY2022')) * 100;
  const iCagr = (Math.pow(s(I, 'FY2025') / s(I, 'FY2022'), 1 / 3) - 1) * 100, hCagr = (Math.pow(s(HM, 'FY2025') / s(HM, 'FY2022'), 1 / 3) - 1) * 100;
  const ratio = (co: Co, fy: string, m: Metric) => (val(co, fy, m)! / s(co, fy)) * 100;
  const gap = (co: Co, fy: string) => val(co, fy, 'gm')! - val(co, fy, 'ebitM')!;
  const TOC = ['Resumen ejecutivo', 'Pregunta de negocio', 'Metodología', 'Modelo de negocio', 'Evolución comercial', 'Rentabilidad', 'Inventario', 'Distribución', 'Digitalización', 'Posicionamiento', 'Ventajas competitivas', 'Riesgos', 'Conclusiones', 'Fuentes y limitaciones'];
  const ids = ['resumen', 'pregunta', 'metodo', 'modelo', 'evolucion', 'rentabilidad', 'inventario', 'distribucion', 'digital', 'posicionamiento', 'ventajas', 'riesgos', 'conclusiones', 'fuentes'];
  return (
    <>
      <LabNav here="research" />
      <main className="px-5 md:px-8">
        <div className="mx-auto max-w-[1320px]">
          <header className="pb-12 pt-14 md:pt-20">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-[12px] tracking-[0.12em] text-mute">02 —</span>
              <Tag real>Datos reales · fuentes oficiales</Tag>
            </div>
            <h1 className="mt-5 font-display text-[clamp(40px,6.4vw,92px)] font-bold leading-[0.92] tracking-[-0.035em]">INDUSTRY RESEARCH</h1>
            <p className="mt-3 font-display text-[clamp(18px,2vw,26px)] tracking-[-0.01em] text-carbon/80">Real Fashion Market Intelligence</p>
            <p className="mt-6 max-w-[64ch] text-[16px] leading-relaxed text-carbon/85">
              Análisis de cuatro grupos de moda cotizados o con cuentas públicas (Inditex, H&amp;M, Mango y Fast Retailing) a partir de sus informes oficiales. Cada cifra enlaza a su documento, con la página y la fecha de consulta.
              Ningún dato de esta página procede de la simulación del caso 01.
            </p>
          </header>

          <div className="space-y-20">
            <Section n="Ficha del caso" title="Para reclutadores" lead={<p>Un informe comparativo construido solo con información pública verificable, separando lo que dicen las empresas de lo que interpreta el análisis.</p>}>
              <div className="mb-6 flex flex-wrap gap-2 print:hidden">
                <a className="btn" href="#informe">Leer el informe</a>
                <a className="btn btn-ghost" href="#metodo">Metodología</a>
                <a className="btn btn-ghost" href="#fuentes">Fuentes</a>
                <a className="btn btn-ghost" href="/lab/research/fashion_retail_figures.csv" download>Descargar cifras (CSV)</a>
                <PrintButton />
              </div>
              <Sheet rows={[
                ['Contexto', 'Inditex y H&M son los dos mayores grupos europeos de moda de gran distribución. Ambos operan tiendas propias, franquicias y venta online en decenas de mercados, con modelos de aprovisionamiento y de marca distintos.'],
                ['Problema', 'Comparar empresas con ejercicios fiscales, monedas y definiciones contables diferentes sin caer en comparaciones engañosas.'],
                ['Objetivo', 'Responder qué grupo tiene mayor rentabilidad operativa, cuál ha crecido más, en qué se diferencian sus modelos y qué puede aprender de ellos una marca emergente.'],
                ['Dataset', `${FIGURES.length} cifras publicadas de ${SRC_ORDER.length} documentos oficiales (informes de resultados, cuentas anuales, memorias y notas de prensa), ejercicios 2022–2025 (Fast Retailing 2023–2026). Descargable en CSV con fuente, página y fecha de consulta por fila.`],
                ['Metodología', 'Lectura de los documentos originales; extracción de cada cifra con su página; doble comprobación contra la columna comparativa del año siguiente; comparación en márgenes, crecimientos e índices en lugar de importes en monedas distintas; cálculos propios marcados como tales.'],
                ['Herramientas', 'TypeScript para el modelo de datos de las cifras, React y Next.js para el informe, gráficos SVG propios, Node.js (node:test) para comprobar que cada cifra tiene fuente oficial, página y fecha.'],
                ['Análisis', 'Crecimiento publicado y a tipo constante, margen bruto, margen operativo, beneficio neto, existencias, red de tiendas, mercados y venta online.'],
                ['Hallazgos', <ul key="h" className="list-disc space-y-1 pl-5">
                  <li>Inditex obtiene un margen operativo de {n(val(I, 'FY2025', 'ebitM')!, 1)} % frente al {n(val(HM, 'FY2025', 'ebitM')!, 1)} % de H&amp;M en FY2025: unas {n(val(I, 'FY2025', 'ebitM')! / val(HM, 'FY2025', 'ebitM')!, 1)} veces más.</li>
                  <li>Entre FY2022 y FY2025 las ventas de Inditex crecen un {n(pct(s(I, 'FY2025'), s(I, 'FY2022')), 1)} % en euros; las de H&amp;M, un {n(pct(s(HM, 'FY2025'), s(HM, 'FY2022')), 1)} % en coronas.</li>
                  <li>H&amp;M mejora más deprisa su margen operativo (de {n(val(HM, 'FY2022', 'ebitM')!, 1)} % a {n(val(HM, 'FY2025', 'ebitM')!, 1)} %), pero partía de un año con costes extraordinarios.</li>
                  <li>Con cierres de ejercicio distintos, H&amp;M mantiene unas existencias equivalentes al {n(ratio(HM, 'FY2025', 'inv'), 1)} % de sus ventas anuales e Inditex al {n(ratio(I, 'FY2025', 'inv'), 1)} %.</li>
                </ul>],
                ['Decisiones', 'Para una marca emergente: priorizar la venta a precio completo frente al volumen, comprar corto y reaccionar durante la temporada, medir el crecimiento a tipo constante al internacionalizarse y abrir menos tiendas pero más productivas.'],
                ['Limitaciones', 'Ejercicios fiscales no alineados, monedas distintas, definiciones de resultado operativo diferentes, cifras online aproximadas y sin datos de tráfico, precios ni cuotas de mercado. Mango publica notas de prensa, no cuentas auditadas completas.'],
                ['Aprendizajes', 'La comparación honesta entre empresas exige leer las notas metodológicas tanto como las cifras. Los índices y los márgenes permiten comparar sin convertir monedas.'],
              ]} />
            </Section>

            <Section n="Panorama" title="Cuatro grupos, cuatro ejercicios" lead={<p>Tabla interactiva: elige el indicador. Pasa el cursor por una cifra para ver su nota; el número entre corchetes lleva a la fuente.</p>}>
              <Sector />
              <dl className="mt-6 grid gap-x-8 gap-y-2 text-[13px] sm:grid-cols-2">
                {(Object.keys(PERIOD) as Co[]).map((co) => <div key={co}><dt className="inline font-medium">{co}: </dt><dd className="inline text-mute">{PERIOD[co]}.</dd></div>)}
              </dl>
            </Section>

            <section id="informe" className="scroll-mt-6 border-t border-carbon pt-6">
              <div className="grid gap-x-10 gap-y-8 lg:grid-cols-[220px_1fr]">
                <div>
                  <p className="font-mono text-[11px] tracking-[0.12em] text-mute">Informe</p>
                  <nav aria-label="Índice del informe" className="mt-4 hidden lg:sticky lg:top-6 lg:block print:hidden">
                    <ol className="space-y-1 font-mono text-[11.5px]">
                      {TOC.map((t, k) => <li key={t}><a href={`#${ids[k]}`} className="text-mute hover:text-accent-ink">{String(k + 1).padStart(2, '0')} {t}</a></li>)}
                    </ol>
                  </nav>
                </div>
                <div className="min-w-0 space-y-14">
                  <div>
                    <h2 className="font-display text-[clamp(30px,4vw,54px)] font-bold leading-[0.95] tracking-[-0.03em]">INDITEX VS H&amp;M</h2>
                    <p className="mt-2 font-display text-[clamp(17px,1.8vw,22px)] text-carbon/80">Two Different Approaches to Fashion Retail</p>
                    <p className="mt-4 max-w-[70ch] text-[14px] text-mute">Ejercicios FY2022–FY2025. Inditex en millones de euros (febrero–enero); H&amp;M en millones de coronas suecas (diciembre–noviembre). Las cifras subrayadas con puntos son cálculos propios.</p>
                  </div>

                  <R id="resumen" n={1} title="Resumen ejecutivo">
                    <ul className="max-w-[80ch] list-disc space-y-2 pl-5 text-[15px] leading-relaxed">
                      <li><b className="font-medium">Rentabilidad:</b> Inditex es claramente más rentable. Su margen operativo de FY2025 es <F co={I} fy="FY2025" m="ebitM" /> frente a <F co={HM} fy="FY2025" m="ebitM" /> en H&amp;M, y su margen bruto es <Calc>{n(val(I, 'FY2025', 'gm')! - val(HM, 'FY2025', 'gm')!, 1)} pp</Calc> superior.</li>
                      <li><b className="font-medium">Crecimiento:</b> Inditex crece más: índice de ventas <Calc>{n(iIdx, 1)}</Calc> en FY2025 sobre FY2022 = 100, frente a <Calc>{n(hIdx, 1)}</Calc> de H&amp;M. Aun así, su ritmo a tipo constante se ha moderado año tras año, hasta <F co={I} fy="FY2025" m="growthCC" d={1} />.</li>
                      <li><b className="font-medium">Tendencia:</b> H&amp;M recupera margen más deprisa (de <F co={HM} fy="FY2022" m="ebitM" /> a <F co={HM} fy="FY2025" m="ebitM" />) con menos tiendas y menos inventario, pero con ventas prácticamente planas en coronas.</li>
                      <li><b className="font-medium">Modelos:</b> Inditex se apoya en un aprovisionamiento de proximidad que le permite reaccionar dentro de la temporada; H&amp;M gestiona una cartera de marcas diferenciadas y está reduciendo su red de tiendas.</li>
                      <li><b className="font-medium">Lección:</b> el margen procede menos del tamaño que de vender a precio completo con poco inventario. Esa es la palanca que una marca pequeña sí puede controlar.</li>
                    </ul>
                  </R>

                  <R id="pregunta" n={2} title="Pregunta de negocio">
                    <p className="max-w-[78ch] text-[15px] leading-relaxed">¿Qué empresa tiene mayor rentabilidad operativa? ¿Cuál ha crecido más en los últimos ejercicios? ¿Qué diferencias de modelo explican esos resultados? ¿Qué puede aprender de ambas una marca de moda emergente?</p>
                  </R>

                  <R id="metodo" n={3} title="Metodología">
                    <ul className="max-w-[80ch] list-disc space-y-1.5 pl-5 text-[14.5px] leading-relaxed">
                      <li>Fuentes exclusivamente oficiales: informes de resultados anuales, cuentas anuales consolidadas, memorias y notas de prensa publicadas en las webs corporativas.</li>
                      <li>Cada cifra se registró con empresa, ejercicio, moneda, unidad, documento, enlace, página y fecha de consulta, y se comprobó contra el texto del documento. Las de FY2022 y FY2023 se cotejaron además con las columnas comparativas del informe siguiente.</li>
                      <li>Se usan las cifras tal como se publican, sin ajustar extraordinarios. Los márgenes son los publicados por cada empresa.</li>
                      <li>No se convierten monedas. Se comparan márgenes, tasas de crecimiento e índices (FY2022 = 100). Los ratios propios (existencias sobre ventas, peso online calculado) se marcan como tales.</li>
                      <li>Las diferencias de definición (resultado operativo, tiendas, mercados) se documentan en la sección 14 y en cada cifra afectada.</li>
                    </ul>
                  </R>

                  <R id="modelo" n={4} title="Modelo de negocio">
                    <Block
                      facts={<>
                        <p>Inditex opera ocho formatos comerciales<sup className="ml-0.5 font-mono text-[9px] text-mute"><a href="#src-itx25">[{srcNo('itx25')}]</a></sup> (Zara, Zara Home, Lefties, Pull&amp;Bear, Massimo Dutti, Bershka, Stradivarius y Oysho, anexo III) y describe su modelo como flexible, con aprovisionamiento de proximidad dentro de la temporada (p. 6). Cerró FY2025 con <F co={I} fy="FY2025" m="stores" /> tiendas, de las que 1.150 son franquicias.</p>
                        <p>H&amp;M agrupa las marcas H&amp;M, COS, Weekday, &amp; Other Stories, ARKET, Afound, H&amp;M HOME y Sellpy (p. 10), a través de la cual ofrece reventa de segunda mano (memoria 2025, p. 47<sup className="ml-0.5 font-mono text-[9px] text-mute"><a href="#src-hm25a">[{srcNo('hm25a')}]</a></sup>).<sup className="ml-0.5 font-mono text-[9px] text-mute"><a href="#src-hm25">[{srcNo('hm25')}]</a></sup> En 2025 integró Monki en Weekday y cerró todas las tiendas Monki (p. 5). Cerró FY2025 con <F co={HM} fy="FY2025" m="stores" /> tiendas, 253 de ellas de socios franquiciados.</p>
                      </>}
                      view={<>
                        <p>Los dos son grupos multimarca de moda de gran distribución con tienda física, franquicias y online, pero con una lógica distinta: Inditex pone el acento en la velocidad de respuesta de la cadena de suministro; H&amp;M, en una cartera de marcas con posicionamientos de precio y estilo diferenciados.</p>
                        <p>Reaccionar durante la temporada permite comprar menos al principio y reponer lo que funciona, lo que suele traducirse en menos rebajas forzadas. Es una hipótesis coherente con el mayor margen bruto de Inditex, no una relación demostrada con estos datos.</p>
                      </>}
                    />
                  </R>

                  <R id="evolucion" n={5} title="Evolución comercial">
                    <div className="mb-8 grid gap-10 lg:grid-cols-2"><Duo kind="salesIndex" /><Duo kind="growth" /></div>
                    <Block
                      facts={<>
                        <p>Ventas de Inditex: <F co={I} fy="FY2022" m="sales" /> en FY2022 y <F co={I} fy="FY2025" m="sales" /> en FY2025. Crecimiento publicado de <F co={I} fy="FY2023" m="growth" />, <F co={I} fy="FY2024" m="growth" /> y <F co={I} fy="FY2025" m="growth" /> en los tres últimos ejercicios; a tipo constante, <F co={I} fy="FY2023" m="growthCC" />, <F co={I} fy="FY2024" m="growthCC" /> y <F co={I} fy="FY2025" m="growthCC" d={1} />.</p>
                        <p>Ventas de H&amp;M: <F co={HM} fy="FY2022" m="sales" /> en FY2022 y <F co={HM} fy="FY2025" m="sales" /> en FY2025. En coronas, <F co={HM} fy="FY2023" m="growth" />, <F co={HM} fy="FY2024" m="growth" /> y <F co={HM} fy="FY2025" m="growth" />; en monedas locales, <F co={HM} fy="FY2023" m="growthCC" />, <F co={HM} fy="FY2024" m="growthCC" /> y <F co={HM} fy="FY2025" m="growthCC" />. H&amp;M atribuye al refuerzo de la corona un efecto de conversión de unos 7 puntos en el cuarto trimestre de 2025 (p. 3).</p>
                      </>}
                      view={<>
                        <p>Crecimiento anual compuesto FY2022–FY2025: <Calc>{n(iCagr, 1)} %</Calc> para Inditex y <Calc>{n(hCagr, 1)} %</Calc> para H&amp;M, cada una en su moneda. La distancia no se explica solo por el tipo de cambio: en monedas locales H&amp;M apenas varía desde FY2023.</p>
                        <p>Inditex sigue creciendo, pero cada año menos a tipo constante (de 18 % a 7 %). Su desafío ya no es acelerar, sino sostener el crecimiento sin perder margen.</p>
                      </>}
                    />
                  </R>

                  <R id="rentabilidad" n={6} title="Rentabilidad">
                    <div className="mb-8 grid gap-10 lg:grid-cols-2"><Duo kind="ebitM" /><Duo kind="gm" /></div>
                    <Block
                      facts={<>
                        <p>Margen bruto: Inditex <F co={I} fy="FY2022" m="gm" /> → <F co={I} fy="FY2025" m="gm" />; H&amp;M <F co={HM} fy="FY2022" m="gm" /> → <F co={HM} fy="FY2025" m="gm" />.</p>
                        <p>Margen operativo: Inditex <F co={I} fy="FY2022" m="ebitM" /> → <F co={I} fy="FY2025" m="ebitM" /> (EBIT de <F co={I} fy="FY2025" m="ebit" />); H&amp;M <F co={HM} fy="FY2022" m="ebitM" /> → <F co={HM} fy="FY2025" m="ebitM" /> (resultado operativo de <F co={HM} fy="FY2025" m="ebit" />).</p>
                        <p>Beneficio neto atribuible en FY2025: Inditex <F co={I} fy="FY2025" m="net" />; H&amp;M <F co={HM} fy="FY2025" m="net" />.</p>
                      </>}
                      view={<>
                        <p>Inditex tiene mayor rentabilidad operativa en todos los ejercicios analizados. En FY2025 la diferencia de margen operativo es de <Calc>{n(val(I, 'FY2025', 'ebitM')! - val(HM, 'FY2025', 'ebitM')!, 1)} pp</Calc>.</p>
                        <p>Descomposición aproximada: de esos puntos, <Calc>{n(val(I, 'FY2025', 'gm')! - val(HM, 'FY2025', 'gm')!, 1)} pp</Calc> vienen del margen bruto y <Calc>{n(gap(HM, 'FY2025') - gap(I, 'FY2025'), 1)} pp</Calc> de que H&amp;M gasta más en operar en relación con sus ventas (margen bruto menos margen operativo: <Calc>{n(gap(HM, 'FY2025'), 1)} pp</Calc> frente a <Calc>{n(gap(I, 'FY2025'), 1)} pp</Calc>). Con la salvedad de que H&amp;M incluye en su resultado operativo el de sociedades asociadas.</p>
                        <p>Margen neto (beneficio atribuible / ventas): <Calc>{n(ratio(I, 'FY2025', 'net'), 1)} %</Calc> en Inditex y <Calc>{n(ratio(HM, 'FY2025', 'net'), 1)} %</Calc> en H&amp;M.</p>
                      </>}
                    />
                  </R>

                  <R id="inventario" n={7} title="Inventario">
                    <div className="mb-8 max-w-[640px]"><Duo kind="invRatio" /></div>
                    <Block
                      facts={<>
                        <p>Existencias a cierre de Inditex: <F co={I} fy="FY2022" m="inv" /> → <F co={I} fy="FY2025" m="inv" />. H&amp;M: <F co={HM} fy="FY2022" m="inv" /> → <F co={HM} fy="FY2025" m="inv" />.</p>
                      </>}
                      view={<>
                        <p>En proporción a sus ventas, H&amp;M cierra el ejercicio con aproximadamente el doble de existencias que Inditex (<Calc>{n(ratio(HM, 'FY2025', 'inv'), 1)} %</Calc> frente a <Calc>{n(ratio(I, 'FY2025', 'inv'), 1)} %</Calc>). Parte de la diferencia se debe al calendario: H&amp;M cierra el 30 de noviembre, con el stock de Navidad ya en tienda, e Inditex el 31 de enero, tras las rebajas.</p>
                        <p>Aun con esa salvedad, la tendencia es comparable: H&amp;M ha reducido sus existencias un <Calc>{n(-pct(val(HM, 'FY2025', 'inv')!, val(HM, 'FY2022', 'inv')!), 1)} %</Calc> desde FY2022, mientras Inditex las mantiene casi planas (<Calc>{n(pct(val(I, 'FY2025', 'inv')!, val(I, 'FY2022', 'inv')!), 1)} %</Calc>) con un <Calc>{n(pct(s(I, 'FY2025'), s(I, 'FY2022')), 1)} %</Calc> más de ventas.</p>
                      </>}
                    />
                  </R>

                  <R id="distribucion" n={8} title="Distribución">
                    <div className="mb-8 max-w-[640px]"><Duo kind="storesIndex" /></div>
                    <Block
                      facts={<>
                        <p>Tiendas de Inditex: <F co={I} fy="FY2022" m="stores" /> → <F co={I} fy="FY2025" m="stores" />, presente en <F co={I} fy="FY2025" m="markets" /> mercados (tienda u online).</p>
                        <p>Tiendas de H&amp;M: <F co={HM} fy="FY2022" m="stores" /> → <F co={HM} fy="FY2025" m="stores" />, en <F co={HM} fy="FY2025" m="markets" /> mercados contando socios franquiciados.</p>
                      </>}
                      view={<>
                        <p>Ambos reducen su red física (<Calc>{n(pct(val(I, 'FY2025', 'stores')!, val(I, 'FY2022', 'stores')!), 1)} %</Calc> Inditex, <Calc>{n(pct(val(HM, 'FY2025', 'stores')!, val(HM, 'FY2022', 'stores')!), 1)} %</Calc> H&amp;M). Inditex lo hace mientras sus ventas crecen: menos tiendas, más productivas. En H&amp;M, el cierre de tiendas acompaña a unas ventas planas.</p>
                        <p>Los recuentos de mercados no son comparables: Inditex incluye mercados solo online y H&amp;M cuenta presencia propia o franquiciada.</p>
                      </>}
                    />
                  </R>

                  <R id="digital" n={9} title="Digitalización">
                    <Block
                      facts={<>
                        <p>Ventas online de Inditex: <F co={I} fy="FY2022" m="online" />, <F co={I} fy="FY2023" m="online" />, <F co={I} fy="FY2024" m="online" /> y <F co={I} fy="FY2025" m="online" /> (crecimiento de <F co={I} fy="FY2025" m="onlineGrowth" /> en FY2025). Inditex no publica qué porcentaje de sus ventas representan.</p>
                        <p>H&amp;M indica que alrededor del 30 % de sus ventas son online (<F co={HM} fy="FY2025" m="onlineShare" /> en FY2025, «just over»), sin publicar el importe.</p>
                      </>}
                      view={<>
                        <p>Dividiendo las ventas online publicadas (redondeadas) entre las ventas netas, el canal online de Inditex pasa de <Calc>{n(ratio(I, 'FY2022', 'online'), 1)} %</Calc> a <Calc>{n(ratio(I, 'FY2025', 'online'), 1)} %</Calc>. Ambos grupos están en una horquilla similar (un cuarto a un tercio de sus ventas), pero con métricas no homogéneas no se puede afirmar cuál está más digitalizado.</p>
                        <p>El crecimiento online de Inditex se ha frenado (de 16 % en FY2023 a 4,8 % en FY2025), en línea con el total: el canal ya es maduro.</p>
                      </>}
                    />
                  </R>

                  <R id="posicionamiento" n={10} title="Posicionamiento">
                    <Block
                      facts={<>
                        <p>Inditex: ocho formatos con nombre propio que comparten grupo; desde FY2025 el informe separa Lefties de Zara en el recuento de tiendas (anexo III).</p>
                        <p>H&amp;M: la marca H&amp;M y siete marcas o plataformas más; en 2025 Monki se integró en Weekday y la reventa se ofreció en 26 mercados (memoria 2025, p. 47).</p>
                      </>}
                      view={<>
                        <p>Con estos documentos no se puede medir el posicionamiento de precio (no publican precios medios ni cuotas). Ambos cubren varios segmentos de público y precio con marcas distintas. Lo que sí indican los márgenes es que Inditex consigue un precio efectivo relativamente más alto sobre su coste que H&amp;M.</p>
                        <p>La estrategia de H&amp;M de simplificar su cartera (integrar Monki) apunta a concentrar recursos en menos marcas con más escala.</p>
                      </>}
                    />
                  </R>

                  <R id="ventajas" n={11} title="Ventajas competitivas">
                    <div className="grid gap-6 md:grid-cols-2">
                      <div className="border-t-2 border-[#C23D0B] pt-3">
                        <p className="font-medium">Inditex</p>
                        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[14px] leading-relaxed">
                          <li>Margen operativo de dos dígitos y creciente durante cuatro ejercicios.</li>
                          <li>Aprovisionamiento de proximidad y capacidad de reacción dentro de la temporada (según la propia empresa).</li>
                          <li>Inventario contenido en relación con sus ventas.</li>
                          <li>Crecimiento con menos tiendas: mayor productividad por tienda.</li>
                        </ul>
                      </div>
                      <div className="border-t-2 border-[#1D6FA3] pt-3">
                        <p className="font-medium">H&amp;M</p>
                        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[14px] leading-relaxed">
                          <li>Mejora sostenida del margen operativo desde FY2022.</li>
                          <li>Cartera de marcas que cubre segmentos de precio y estilo distintos, incluida la reventa.</li>
                          <li>Reducción de inventario y de tiendas: un negocio más ligero.</li>
                          <li>Peso online cercano al 30 % de las ventas.</li>
                        </ul>
                      </div>
                    </div>
                    <p className="mt-4 text-[12px] text-mute">Interpretación propia a partir de las cifras de las secciones 4 a 9.</p>
                  </R>

                  <R id="riesgos" n={12} title="Riesgos">
                    <div className="grid gap-6 md:grid-cols-2">
                      <div className="border-t-2 border-[#C23D0B] pt-3">
                        <p className="font-medium">Inditex</p>
                        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[14px] leading-relaxed">
                          <li>Desaceleración: el crecimiento a tipo constante baja cada año (18 % → 7 %).</li>
                          <li>Efecto divisa: en FY2025 crece <Calc>{n(val(I, 'FY2025', 'growthCC')! - val(I, 'FY2025', 'growth')!, 1)} pp</Calc> menos en euros que a tipo constante.</li>
                          <li>Canal online con crecimiento ya moderado.</li>
                        </ul>
                      </div>
                      <div className="border-t-2 border-[#1D6FA3] pt-3">
                        <p className="font-medium">H&amp;M</p>
                        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[14px] leading-relaxed">
                          <li>Ventas planas en monedas locales y a la baja en coronas.</li>
                          <li>Exposición a la corona sueca: unos 7 puntos de efecto de conversión negativo en el cuarto trimestre de 2025.</li>
                          <li>La mejora de margen procede del margen bruto y del control de costes; sin crecimiento de ventas, su recorrido es limitado.</li>
                        </ul>
                      </div>
                    </div>
                    <p className="mt-4 text-[12px] text-mute">La guerra en Ucrania afectó a ambos en 2022: Inditex suspendió su actividad en Ucrania y Rusia y registró una provisión de 231 M€; H&amp;M contabilizó 2.591 M SEK de costes no recurrentes por su salida de Rusia y un programa de costes.</p>
                  </R>

                  <R id="conclusiones" n={13} title="Conclusiones">
                    <ol className="max-w-[80ch] list-decimal space-y-2 pl-5 text-[15px] leading-relaxed marker:font-mono marker:text-mute">
                      <li><b className="font-medium">Mayor rentabilidad operativa:</b> Inditex, en todos los ejercicios (<F co={I} fy="FY2025" m="ebitM" /> frente a <F co={HM} fy="FY2025" m="ebitM" /> en FY2025).</li>
                      <li><b className="font-medium">Mayor crecimiento:</b> Inditex (<Calc>+{n(pct(s(I, 'FY2025'), s(I, 'FY2022')), 1)} %</Calc> en tres ejercicios frente a <Calc>+{n(pct(s(HM, 'FY2025'), s(HM, 'FY2022')), 1)} %</Calc> de H&amp;M en su moneda), aunque con tendencia a moderarse.</li>
                      <li><b className="font-medium">Diferencias de modelo:</b> Inditex compite con velocidad de cadena de suministro y menos inventario; H&amp;M, con una cartera de marcas y una reestructuración de costes y tiendas que ya mejora su margen.</li>
                      <li><b className="font-medium">Lecciones para una marca emergente:</b> comprar corto y reponer lo que vende; medir el éxito en margen y venta a precio completo, no solo en ventas; crecer con pocas tiendas muy productivas y online desde el inicio; separar el crecimiento real del efecto divisa al internacionalizarse; documentar las métricas con la misma disciplina que una empresa cotizada.</li>
                    </ol>
                  </R>

                  <R id="fuentes" n={14} title="Fuentes y limitaciones">
                    <h4 className="text-[15px] font-medium">Diferencias que limitan la comparación</h4>
                    <Sheet rows={CAVEATS.map(([k, v]) => [k, v])} />
                    <h4 className="mt-8 text-[15px] font-medium">Datos que no se publican aquí</h4>
                    <ul className="mt-2 max-w-[80ch] list-disc space-y-1 pl-5 text-[13.5px] leading-relaxed text-carbon/85">
                      <li>Inditex no publica el peso porcentual de la venta online ni el porcentaje de aprovisionamiento de proximidad; H&amp;M no publica el importe de la venta online.</li>
                      <li>Mango publica EBITDA, no resultado operativo, y no indica las fechas de su ejercicio ni si su cifra de negocio incluye franquicias.</li>
                      <li>Para Fast Retailing no se han encontrado en los documentos revisados el número de tiendas a cierre, los mercados ni las ventas online del grupo.</li>
                      <li>No se incluyen precios, tráfico, cuotas de mercado ni datos de clientes: no forman parte de las fuentes oficiales consultadas.</li>
                    </ul>
                    <h4 className="mt-8 text-[15px] font-medium">Fuentes ({SRC_ORDER.length})</h4>
                    <ol className="mt-3 space-y-2 text-[13px]">
                      {SRC_ORDER.map((id, k) => {
                        const x = SOURCES[id];
                        const pages = [...new Set(FIGURES.filter((f) => f.src === id).map((f) => f.page))].join(', ');
                        return (
                          <li key={id} id={`src-${id}`} className="grid scroll-mt-6 grid-cols-[32px_1fr] gap-2 border-t border-edge/70 pt-2 target:bg-hud">
                            <span className="font-mono text-mute">[{k + 1}]</span>
                            <span>
                              <b className="font-medium">{x.co}</b> · {x.title}. {x.doc}. Páginas usadas: {pages || '—'}. Consultado el {x.accessed.split('-').reverse().join('/')}.{' '}
                              <a href={x.url} className="break-all text-accent-ink underline-offset-4 hover:underline" rel="noopener noreferrer" target="_blank">{x.url.replace(/^https:\/\//, '')}</a>
                            </span>
                          </li>
                        );
                      })}
                    </ol>
                  </R>
                </div>
              </div>
            </section>
          </div>
        </div>
      </main>
      <LabFooter />
    </>
  );
}
