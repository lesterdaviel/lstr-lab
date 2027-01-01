'use client';
import { useEffect, useRef, useState } from 'react';
import qrcode from 'qrcode-generator';
import { CONTACT, publicUrl, vcard } from '../data/contact';
import { ach } from './achievements/store';
import { downloadCv } from './achievements/Achievements';
import { Logo } from './brand/Logo';
import { track } from '../lib/analytics';

// Tarjeta de visita interactiva: versión HTML accesible (texto seleccionable, acciones reales) que sirve tanto
// a las tarjetas del mostrador de recepción en 3D como al portfolio clásico. Se abre con openContactCard().
export const openContactCard = () => {
  track('contact_click', { via: 'card' });
  dispatchEvent(new Event('contact:open'));
};

const host = (u: string) => u.replace(/^https?:\/\//, '').replace(/\/$/, '');

function Qr({ text }: { text: string }) {
  const q = qrcode(0, 'M');
  q.addData(text);
  q.make();
  const n = q.getModuleCount();
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`;
  return (
    <svg viewBox={`0 0 ${n + 8} ${n + 8}`} role="img" aria-label={`Código QR: ${text}`} className="size-full" shapeRendering="crispEdges">
      <rect width={n + 8} height={n + 8} fill="#F2F0EA" />
      <path d={d} fill="#111111" />
    </svg>
  );
}

export default function BusinessCard() {
  const dlg = useRef<HTMLDialogElement>(null);
  const [rot, setRot] = useState(0); // grados de giro sobre el eje vertical (0 anverso, 180 reverso)
  const [tilt, setTilt] = useState([0, 0]);
  const [drag, setDrag] = useState<{ x: number; r: number } | null>(null);
  const [msg, setMsg] = useState('');
  const [url, setUrl] = useState('');
  const [shown, setShown] = useState(false);
  const [inBuilding, setInBuilding] = useState(true);

  useEffect(() => {
    const open = () => {
      setUrl(publicUrl());
      setInBuilding(location.pathname === (process.env.NEXT_PUBLIC_BASE ?? '') + '/');
      setRot(0);
      setMsg('');
      dlg.current?.showModal();
      requestAnimationFrame(() => setShown(true));
      ach.flag('contact'); // consulta de la sección de contacto (sin datos del visitante)
    };
    addEventListener('contact:open', open);
    return () => removeEventListener('contact:open', open);
  }, []);

  const close = () => dlg.current?.close();
  const back = Math.round(rot / 180) % 2 !== 0;
  const say = (t: string) => {
    setMsg(t);
    setTimeout(() => setMsg((m) => (m === t ? '' : m)), 2400);
  };
  const copy = async () => {
    // API del portapapeles con respaldo clásico (algunos navegadores la bloquean o la dejan pendiente).
    const legacy = () => {
      const t = Object.assign(document.createElement('textarea'), { value: CONTACT.email });
      dlg.current!.append(t);
      t.select();
      const ok = document.execCommand('copy');
      t.remove();
      return ok;
    };
    const ok = await Promise.race([navigator.clipboard?.writeText(CONTACT.email).then(() => true, legacy), new Promise<boolean>((r) => setTimeout(() => r(legacy()), 700))]).catch(legacy);
    say(ok ? 'Correo copiado al portapapeles' : `Copia el correo: ${CONTACT.email}`);
  };
  const saveVcf = () => {
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([vcard(url)], { type: 'text/vcard;charset=utf-8' })), download: 'lester-gutierrez.vcf' });
    a.click();
    track('contact_click', { via: 'vcard' });
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    say('Contacto guardado (.vcf)');
  };
  const ext = (u: string) => {
    track('profile_link', { to: new URL(u).hostname });
    window.open(u, '_blank', 'noopener');
  };

  const rows: [string, string, string][] = [
    CONTACT.email && ['Email', CONTACT.email, `mailto:${CONTACT.email}`],
    CONTACT.linkedin && ['LinkedIn', host(CONTACT.linkedin), CONTACT.linkedin],
    CONTACT.github && ['GitHub', host(CONTACT.github), CONTACT.github],
    CONTACT.itch && ['itch.io', host(CONTACT.itch).split('/')[0], CONTACT.itch],
    url && ['Portfolio', host(url), url],
  ].filter(Boolean) as [string, string, string][];

  const actions: [string, () => void, boolean?][] = [
    ...(CONTACT.email ? ([['Copiar correo', copy, true], ['Enviar correo', () => (track('contact_click', { via: 'email' }), (location.href = `mailto:${CONTACT.email}`))]] as [string, () => void, boolean?][]) : []),
    ...(CONTACT.linkedin ? ([['LinkedIn ↗', () => ext(CONTACT.linkedin)]] as [string, () => void][]) : []),
    ...(CONTACT.github ? ([['GitHub ↗', () => ext(CONTACT.github)]] as [string, () => void][]) : []),
    ...(CONTACT.itch ? ([['itch.io ↗', () => ext(CONTACT.itch)]] as [string, () => void][]) : []),
    ['Descargar CV ↓', downloadCv],
    ['Guardar contacto (.vcf)', saveVcf],
  ];

  const face = 'absolute inset-0 overflow-hidden rounded-[10px] [backface-visibility:hidden] select-text';
  const grain =
    "bg-[#141416] [background-image:radial-gradient(120%_90%_at_20%_0%,#ffffff0d,transparent_60%),url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence baseFrequency='.9' numOctaves='2'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .05 0'/%3E%3C/filter%3E%3Crect width='120' height='120' filter='url(%23n)'/%3E%3C/svg%3E\")]";

  return (
    <dialog
      ref={dlg}
      aria-label={`Tarjeta de visita de ${CONTACT.name}`}
      onClose={() => {
        setShown(false);
        dispatchEvent(new Event('contact:close'));
      }}
      onClick={(e) => e.target === dlg.current && close()}
      className="m-auto max-h-none max-w-none overflow-visible bg-transparent p-0 text-bone backdrop:bg-carbon/55 backdrop:backdrop-blur-[3px]"
    >
      <div className="flex w-[min(560px,calc(100vw-24px))] flex-col items-center gap-5 py-4">
        <p className="font-mono text-[11.5px] uppercase tracking-[0.14em] text-bone/70">
          {back ? 'Reverso' : 'Anverso'} · arrastra o pulsa «Voltear» para girarla
        </p>

        {/* Tarjeta: proporción real 85 × 55 mm, cartulina negra mate, giro 3D y un reflejo discreto que sigue al cursor. */}
        <div className="w-full [perspective:1400px]">
          <div
            role="group"
            aria-roledescription="tarjeta"
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest('a')) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              setDrag({ x: e.clientX, r: rot });
            }}
            onPointerMove={(e) => {
              const b = e.currentTarget.getBoundingClientRect();
              setTilt([((e.clientY - b.top) / b.height - 0.5) * -8, ((e.clientX - b.left) / b.width - 0.5) * 10]);
              if (drag) setRot(drag.r + (e.clientX - drag.x) * 0.6);
            }}
            onPointerUp={() => {
              if (drag) setRot(Math.round(rot / 180) * 180);
              setDrag(null);
            }}
            onPointerLeave={() => !drag && setTilt([0, 0])}
            className="relative aspect-[85/55] w-full touch-pan-y cursor-grab [transform-style:preserve-3d] active:cursor-grabbing"
            style={{
              transform: `translateY(${shown ? 0 : 60}px) rotateX(${(shown ? 0 : 58) + tilt[0]}deg) rotateY(${rot + tilt[1]}deg) scale(${shown ? 1 : 0.55})`,
              opacity: shown ? 1 : 0,
              transition: drag ? 'none' : 'transform 650ms cubic-bezier(.2,.8,.2,1), opacity 300ms ease-out',
            }}
          >
            {/* Grosor visible del papel de alto gramaje. */}
            <div aria-hidden className="absolute inset-0 rounded-[10px] bg-[#2a2a2d] [transform:translateZ(-2px)]" />
            <div aria-hidden className="absolute inset-0 rounded-[10px] bg-[#1c1c1f] [transform:translateZ(-1px)]" />

            <section aria-label="Anverso" className={`${face} ${grain} shadow-[0_30px_60px_-20px_#000c,inset_0_0_0_1px_#ffffff14]`}>
              <div className="flex h-full flex-col justify-between p-[7%]">
                <div className="flex items-start justify-between">
                  <Logo className="h-[clamp(14px,4.2vw,22px)] w-auto text-bone [filter:drop-shadow(0_1px_0_#ffffff26)_drop-shadow(0_-1px_0_#000)]" />
                  <span aria-hidden className="mt-1 h-px w-[22%] bg-gradient-to-r from-[#d7d9dd] via-[#8d9095] to-[#d7d9dd]" />
                </div>
                <div>
                  <p className="font-display text-[clamp(20px,5.4vw,30px)] font-bold leading-none tracking-[-0.02em]">{CONTACT.name}</p>
                  <p className="mt-2 font-mono text-[clamp(10.5px,2.5vw,13px)] uppercase tracking-[0.12em] text-[#c9ccd1]">{CONTACT.role}</p>
                  <p className="mt-4 flex items-center gap-2 font-mono text-[clamp(10px,2.3vw,12px)] tracking-[0.08em] text-bone/65">
                    <span aria-hidden className="size-1.5 rotate-45 bg-[#b49a70]" />
                    {CONTACT.city}, {CONTACT.country}
                  </p>
                </div>
              </div>
            </section>

            <section aria-label="Reverso" className={`${face} ${grain} [transform:translateZ(-3px)_rotateY(180deg)] shadow-[0_30px_60px_-20px_#000c,inset_0_0_0_1px_#ffffff14]`}>
              <div className="flex h-full gap-[5%] p-[6%]">
                <div className="flex min-w-0 flex-1 flex-col justify-between">
                  <p className="font-mono text-[clamp(9px,2vw,11px)] uppercase tracking-[0.16em] text-[#b49a70]">{CONTACT.org} · Contacto</p>
                  <dl className="grid gap-[clamp(4px,1.2vw,8px)]">
                    {rows.map(([k, v, href]) => (
                      <div key={k} className="min-w-0">
                        <dt className="font-mono text-[clamp(8.5px,1.9vw,10.5px)] uppercase tracking-[0.12em] text-bone/45">{k}</dt>
                        <dd className="truncate font-mono text-[clamp(10px,2.4vw,13px)] text-bone">
                          <a href={href} target={href.startsWith('mailto:') ? undefined : '_blank'} rel="noreferrer" className="underline-offset-2 hover:text-[#e3c79a] hover:underline">
                            {v}
                          </a>
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
                {url && (
                  <div className="flex w-[30%] shrink-0 flex-col items-center justify-center gap-1.5">
                    <div className="aspect-square w-full overflow-hidden rounded-[4px] ring-1 ring-[#d7d9dd]/60">
                      <Qr text={url} />
                    </div>
                    <span className="font-mono text-[clamp(8px,1.8vw,10px)] uppercase tracking-[0.12em] text-bone/55">Escanéame</span>
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>

        <p role="status" aria-live="polite" className="min-h-5 font-mono text-[12.5px] text-[#e3c79a]">
          {msg}
        </p>

        <div className="flex flex-wrap justify-center gap-2">
          {actions.map(([t, f, primary]) => (
            <button
              key={t}
              type="button"
              onClick={f}
              autoFocus={primary}
              className={`min-h-11 rounded-[3px] px-4 text-[14px] font-medium transition-colors duration-200 ${primary ? 'bg-bone text-carbon hover:bg-accent' : 'bg-carbon/80 text-bone ring-1 ring-bone/20 hover:bg-accent hover:text-carbon'}`}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setRot((r) => Math.round(r / 180) * 180 + 180)} className="min-h-11 rounded-[3px] bg-carbon/80 px-4 text-[14px] font-medium text-bone ring-1 ring-bone/35 transition-colors duration-200 hover:bg-bone hover:text-carbon">
            Voltear tarjeta ⟲
          </button>
          <button type="button" onClick={close} className="min-h-11 rounded-[3px] bg-carbon/80 px-4 text-[14px] font-medium text-bone ring-1 ring-bone/35 transition-colors duration-200 hover:bg-bone hover:text-carbon">
            {inBuilding ? 'Volver a recepción' : 'Cerrar'}
          </button>
        </div>
      </div>
    </dialog>
  );
}

// Botón del portfolio clásico que abre la misma tarjeta (sin depender de la escena 3D).
export function ContactCardButton({ className = '' }: { className?: string }) {
  return (
    <button type="button" onClick={openContactCard} className={className}>
      Ver tarjeta de visita
    </button>
  );
}
