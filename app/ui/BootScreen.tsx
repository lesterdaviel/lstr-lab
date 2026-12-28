'use client';
import { useSyncExternalStore } from 'react';
import { boot } from '../lib/boot';
import { Logo } from './brand/Logo';

// Pantalla de carga: está en el HTML inicial, antes de que llegue ningún módulo, y siempre ofrece la salida al portfolio.
const start = boot.get();
export default function BootScreen() {
  const { pct, label, over } = useSyncExternalStore(boot.subscribe, boot.get, () => start);
  return (
    <div
      aria-hidden={over}
      inert={over}
      className={`absolute inset-0 z-50 grid place-items-center bg-bone text-carbon transition-[opacity,visibility] duration-300 ease-out ${over ? 'invisible opacity-0' : ''}`}
    >
      <div className="w-[min(72vw,340px)]">
        <Logo className="brand-boot-logo w-full text-carbon" />
        <div role="progressbar" aria-label="Carga del edificio 3D" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-valuetext={`${pct} %, ${label}`} className="mt-6 h-1 bg-carbon/12">
          <div className="h-1 bg-accent" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-3 flex items-baseline justify-between gap-4 font-mono text-[13px] text-mute">
          <span>{label}</span>
          <span className="text-base font-semibold tabular-nums text-carbon">{pct} %</span>
        </p>
        <a href="/portfolio/" className="mt-8 inline-flex min-h-11 items-center rounded-[3px] bg-carbon px-4 text-[14px] font-medium text-bone transition-colors duration-200 hover:bg-accent hover:text-carbon">
          Ver el portfolio sin esperar
        </a>
        <noscript>
          <p className="mt-4 text-[14px]">El edificio 3D necesita JavaScript. El portfolio funciona sin él.</p>
        </noscript>
      </div>
    </div>
  );
}
