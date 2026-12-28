import type { Metadata } from 'next';
import { fdelta, fk, fnum, fpct } from './_model/kpi';
import { FIGURES, SRC_ORDER, val } from './_model/research';
import S from './_model/summary.json';
import { LabFooter, LabNav, Tag } from './_ui/Shell';

export const metadata: Metadata = {
  title: 'LSTR LAB / Fashion & Business Intelligence',
  description: 'Laboratorio de inteligencia de negocio aplicada a la moda: una marca simulada de principio a fin y un informe con datos reales de Inditex, H&M, Mango y Fast Retailing.',
};

const n1 = (v: number) => v.toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function Project({ href, num, tag, real, title, sub, question, items, stats }: {
  href: string; num: string; tag: string; real?: boolean; title: string; sub: string; question: string; items: string[]; stats: [string, string][];
}) {
  return (
    <article className="group border-t border-carbon py-10">
      <div className="grid gap-x-12 gap-y-6 lg:grid-cols-[1.25fr_1fr]">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-[12px] tracking-[0.12em] text-mute">{num} —</span>
            <Tag real={real}>{tag}</Tag>
          </div>
          <h2 className="mt-4 font-display text-[clamp(30px,4.2vw,60px)] font-bold leading-[0.95] tracking-[-0.03em]">
            <a href={href} className="transition-colors group-hover:text-accent-ink">{title}</a>
          </h2>
          <p className="mt-2 font-display text-[clamp(16px,1.6vw,21px)] text-carbon/80">{sub}</p>
          <p className="mt-6 max-w-[56ch] text-[15.5px] leading-relaxed"><span className="font-mono text-[11px] uppercase tracking-[0.14em] text-mute">Pregunta · </span>{question}</p>
          <a href={href} className="btn mt-7">Abrir el caso <span aria-hidden>→</span></a>
        </div>
        <div>
          <dl className="grid grid-cols-2 border-l border-t border-edge">
            {stats.map(([a, b]) => (
              <div key={a} className="border-b border-r border-edge p-4">
                <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-mute">{a}</dt>
                <dd className="mt-1.5 font-mono text-[20px] tabular-nums">{b}</dd>
              </div>
            ))}
          </dl>
          <ul className="mt-5 grid gap-x-6 gap-y-1 font-mono text-[12px] text-carbon/80 sm:grid-cols-2">
            {items.map((x) => <li key={x} className="flex gap-2"><span aria-hidden className="text-accent-ink">·</span>{x}</li>)}
          </ul>
        </div>
      </div>
    </article>
  );
}

export default function FashionLab() {
  return (
    <>
      <LabNav here="hub" />
      <main className="px-5 md:px-8">
        <div className="mx-auto max-w-[1320px]">
          <header className="pb-14 pt-14 md:pt-24">
            <p className="font-mono text-[12px] uppercase tracking-[0.16em] text-accent-ink">LSTR LAB</p>
            <h1 className="mt-4 max-w-[14ch] font-display text-[clamp(44px,7.4vw,112px)] font-bold leading-[0.9] tracking-[-0.04em]">Fashion &amp; Business Intelligence</h1>
            <div className="mt-10 grid gap-8 lg:grid-cols-[1.25fr_1fr]">
              <p className="max-w-[58ch] text-[17px] leading-relaxed text-carbon/85">
                Dos casos de análisis de negocio de moda. El primero simula una marca completa para recorrer todo el ciclo de decisión con datos que se pueden auditar línea a línea.
                El segundo compara grupos reales usando solo cifras de sus informes oficiales. Los datos de uno y otro nunca se mezclan.
              </p>
              <p className="self-end font-mono text-[12px] leading-relaxed text-mute">
                Todo funciona en el navegador, sin servidores ni servicios de pago. Cada cifra tiene su fórmula o su fuente.
              </p>
            </div>
          </header>

          <Project href="/lab/fashion/studio/" num="01" tag="Simulación · datos sintéticos" title="LSTR STUDIO" sub="Fashion Business Simulation"
            question="¿Cuál es la situación comercial de la empresa y qué decisiones debería tomar la dirección?"
            stats={[['Ventas netas 2025', fk(S.y25.net)], ['Crecimiento', fdelta(S.y25.net / S.y24.net - 1)], ['Margen bruto', fpct(S.y25.margin)], ['Pedidos · 24 meses', fnum(S.counts.orders)]]}
            items={['Dashboard ejecutivo', 'Producto y merchandising', 'Clientes y RFM', 'Growth y marketing', 'Fashion intelligence', 'Simulador de decisiones', 'LSTR Insights', '13 tablas · CSV y SQL']} />

          <Project href="/lab/fashion/research/" num="02" tag="Datos reales · fuentes oficiales" real title="INDUSTRY RESEARCH" sub="Real Fashion Market Intelligence"
            question="Inditex frente a H&M: ¿quién es más rentable, quién crece más y qué puede aprender una marca emergente?"
            stats={[['Margen operativo Inditex FY2025', n1(val('Inditex', 'FY2025', 'ebitM')!) + ' %'], ['Margen operativo H&M FY2025', n1(val('H&M', 'FY2025', 'ebitM')!) + ' %'], ['Cifras publicadas', fnum(FIGURES.length)], ['Documentos oficiales', fnum(SRC_ORDER.length)]]}
            items={['Inditex · H&M · Mango · Fast Retailing', 'Informe de 14 secciones', 'Hechos separados de interpretación', 'Fuente y página por cifra']} />
        </div>
      </main>
      <LabFooter />
    </>
  );
}
