// Cabecera, pie y bloques de texto comunes a las páginas del laboratorio (componentes de servidor: no envían JS).
import type { ReactNode } from 'react';
import { Logo } from '../../../ui/brand/Logo';

export function LabNav({ here }: { here: 'hub' | 'studio' | 'research' }) {
  const link = (href: string, label: string, short: string, on: boolean) => (
    <a href={href} aria-current={on ? 'page' : undefined} className={`inline-flex min-h-11 items-center px-2 transition-colors hover:text-accent-ink ${on ? 'text-carbon underline decoration-accent-ink decoration-2 underline-offset-[6px]' : 'text-mute'}`}><span className="sm:hidden">{short}</span><span className="hidden sm:inline">{label}</span></a>
  );
  return (
    <header className="border-b border-edge px-5 md:px-8 print:hidden">
      <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-x-6 gap-y-1 py-2">
        <a href="/lab/fashion/" className="inline-flex min-h-11 items-center gap-3" aria-label="LSTR LAB · Fashion & Business Intelligence">
          <Logo className="h-[14px] w-auto" />
          <span className="hidden font-mono text-[11px] uppercase tracking-[0.16em] text-mute sm:inline">Fashion &amp; Business Intelligence</span>
        </a>
        <nav aria-label="Laboratorio" className="-mr-2 flex flex-wrap items-center font-mono text-[12px]">
          {link('/lab/fashion/studio/', '01 · LSTR STUDIO', '01 Studio', here === 'studio')}
          {link('/lab/fashion/research/', '02 · Industry Research', '02 Research', here === 'research')}
          <a href="/portfolio/" className="inline-flex sm:ml-2 min-h-11 items-center px-2 text-mute hover:text-accent-ink">Portfolio ↗</a>
        </nav>
      </div>
    </header>
  );
}

export function LabFooter() {
  return (
    <footer className="mt-24 border-t border-edge px-5 py-8 md:px-8 print:hidden">
      <div className="mx-auto flex max-w-[1320px] flex-wrap justify-between gap-4 font-mono text-[11px] text-mute">
        <span>LSTR LAB · Lester Gutiérrez · Madrid</span>
        <span>LSTR STUDIO es una marca ficticia con datos sintéticos. Industry Research usa solo cifras publicadas por las empresas.</span>
      </div>
    </footer>
  );
}

export function Section({ id, n, title, children, lead }: { id?: string; n?: string; title: string; children: ReactNode; lead?: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6 border-t border-carbon pt-6">
      <div className="grid gap-x-10 gap-y-3 lg:grid-cols-[220px_1fr]">
        <h2 className="text-[22px] font-medium leading-tight tracking-[-0.01em]">
          {n && <span className="mb-1 block font-mono text-[11px] font-normal tracking-[0.12em] text-mute">{n}</span>}
          {title}
        </h2>
        <div className="min-w-0">
          {lead && <div className="mb-6 max-w-[72ch] text-[15px] leading-relaxed text-carbon/85">{lead}</div>}
          {children}
        </div>
      </div>
    </section>
  );
}

export function Sheet({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="divide-y divide-edge border-y border-edge">
      {rows.map(([k, v]) => (
        <div key={k} className="grid gap-x-8 gap-y-1 py-3 sm:grid-cols-[180px_1fr] print:break-inside-avoid">
          <dt className="font-mono text-[11px] uppercase tracking-[0.14em] text-mute sm:pt-0.5">{k}</dt>
          <dd className="max-w-[76ch] text-[14.5px] leading-relaxed">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Tag({ children, real }: { children: ReactNode; real?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2 rounded-[3px] border px-2 py-1 font-mono text-[10.5px] uppercase tracking-[0.14em] ${real ? 'border-carbon text-carbon' : 'border-accent-ink text-accent-ink'}`}>
      <i aria-hidden className={`inline-block h-1.5 w-1.5 rounded-full ${real ? 'bg-carbon' : 'bg-accent-ink'}`} />
      {children}
    </span>
  );
}
