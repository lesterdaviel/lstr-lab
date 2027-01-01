'use client';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { ACHIEVEMENTS, RARITY, RARITY_ORDER, byId, type Achievement, type Rarity } from './catalog';
import { ach, sanitize } from './store';
import { chime } from './sound';
import { track } from '../../lib/analytics';
import { CONTACT } from '../../data/contact';
import { ICONS, Medal } from './Medal';
import { Logo } from '../brand/Logo';

const SERVER = sanitize(null);
export const useAch = () => useSyncExternalStore(ach.subscribe, ach.get, () => SERVER);
export const openCollection = (id?: string) => dispatchEvent(new CustomEvent('achievements:open', { detail: id }));
const fmt = (d: string) => new Date(d).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
const TOTAL = ACHIEVEMENTS.length;
const big = (r: Rarity) => r === 'legendary' || r === 'mythic';

// Sistema de logros: opcional del todo. Nada del portfolio depende de él.
export default function Achievements() {
  const s = useAch();
  const count = Object.keys(s.unlocked).length;
  const [queue, setQueue] = useState<{ id: string; n: number }[]>([]);
  const [cine, setCine] = useState<'origin' | 'chosen' | null>(null);
  const dlg = useRef<HTMLDialogElement>(null);
  const [focusId, setFocusId] = useState<string | undefined>();
  const shift = useCallback(() => setQueue((q) => q.slice(1)), []);
  const endCine = useCallback(() => setCine(null), []);

  // Desbloqueos: sonido, aviso en cola y cinemática de los dos grandes secretos.
  useEffect(() => {
    const off = ach.onUnlock((id) => {
      const { prefs } = ach.get();
      if (prefs.sound) chime(byId[id].rarity);
      if (prefs.toasts) setQueue((q) => (q.some((t) => t.id === id) ? q : [...q, { id, n: Object.keys(ach.get().unlocked).length }]));
      if (id === 'origin' || id === 'chosen') setCine(id);
    });
    // Abrir un juego cuenta como «abrir el enlace jugable», no como haber jugado.
    const onPlay = (e: Event) => {
      const src = String((e as CustomEvent<{ src: string }>).detail?.src ?? '');
      if (src.includes('lifesim')) ach.flag('play:lifesim');
      if (src.includes('dota')) ach.flag('play:dota');
    };
    const onOpen = (e: Event) => {
      setFocusId((e as CustomEvent<string | undefined>).detail);
      dlg.current?.showModal();
    };
    addEventListener('play', onPlay);
    addEventListener('achievements:open', onOpen);
    // La sección de contacto cuenta como abierta cuando se ve de verdad en pantalla.
    const c = document.getElementById('contacto');
    const io = c && new IntersectionObserver(([e]) => e.isIntersecting && ach.flag('contact'), { threshold: 0.6 });
    if (c && io) io.observe(c);
    return () => {
      off();
      removeEventListener('play', onPlay);
      removeEventListener('achievements:open', onOpen);
      io?.disconnect();
    };
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => openCollection()}
        aria-label={`Logros ${count}/${TOTAL}`}
        className="ach-top fixed right-3 top-3 z-40 flex min-h-11 items-center gap-2 rounded-[3px] border border-white/12 bg-[#15171c]/72 py-1.5 pl-2 pr-3 text-[12.5px] font-semibold text-[#e9e4da] shadow-[0_8px_24px_-10px_#000c] backdrop-blur-md transition-[background,right,transform] duration-300 hover:bg-[#15171c]/88 active:scale-[0.97]"
      >
        <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="#f2c14e" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          {ICONS.trophy}
        </svg>
        <span className="tabular-nums">
          {count}
          <span className="text-white/75">/{TOTAL}</span>
        </span>
      </button>

      <Toasts queue={queue} done={shift} />
      {cine && <Cinematic kind={cine} close={endCine} />}

      <dialog
        ref={dlg}
        aria-label="Colección de logros"
        onClick={(e) => e.target === dlg.current && dlg.current.close()}
        onClose={() => setFocusId(undefined)}
        className="ach-dialog m-auto h-[min(860px,92svh)] w-[min(980px,94vw)] max-w-none overflow-hidden rounded-[8px] border border-white/10 bg-[#101216]/96 p-0 text-[#e9e4da] shadow-[0_40px_120px_-20px_#000] backdrop:bg-[#07080a]/70 backdrop:backdrop-blur-sm"
      >
        <Collection close={() => dlg.current?.close()} focusId={focusId} />
      </dialog>
    </>
  );
}

// Avisos: de uno en uno, abajo a la derecha, sin robar el foco ni bloquear la escena.
function Toasts({ queue, done }: { queue: { id: string; n: number }[]; done: () => void }) {
  const id = queue[0]?.id;
  const total = queue[0]?.n;
  const [phase, setPhase] = useState<'in' | 'out'>('in');
  const [hold, setHold] = useState(false);
  useEffect(() => {
    if (!id || hold) return;
    setPhase('in');
    const ms = big(byId[id].rarity) ? 5600 : 4600; // ~4 s visibles más la entrada
    const t1 = setTimeout(() => setPhase('out'), ms);
    const t2 = setTimeout(done, ms + 520);
    return () => (clearTimeout(t1), clearTimeout(t2));
  }, [id, hold, done]);
  if (!id) return <div aria-live="polite" className="sr-only" />;
  const a = byId[id];
  const r = RARITY[a.rarity];
  return (
    <div aria-live="polite" className="ach-dock pointer-events-none fixed bottom-4 right-4 z-50 transition-[right,bottom] duration-300">
      <button
        key={id}
        type="button"
        onClick={() => openCollection(id)}
        onMouseEnter={() => setHold(true)}
        onMouseLeave={() => setHold(false)}
        onFocus={() => setHold(true)}
        onBlur={() => setHold(false)}
        data-phase={phase}
        data-big={big(a.rarity) || undefined}
        style={{ ['--glow' as string]: r.glow }}
        className="ach-toast pointer-events-auto relative flex w-[min(360px,calc(100vw-32px))] items-center gap-3.5 overflow-hidden rounded-[6px] border border-white/12 bg-[#15171c]/80 p-3 pr-4 text-left text-[#e9e4da] backdrop-blur-xl"
      >
        <span aria-hidden className="ach-flash absolute -left-6 top-1/2 size-28 -translate-y-1/2 rounded-full" />
        <span className="ach-medal relative shrink-0">
          <Medal rarity={a.rarity} icon={a.icon} size={58} />
        </span>
        <span className="ach-text relative min-w-0">
          <span className="block font-pixel text-[9.5px] uppercase tracking-[0.16em]" style={{ color: r.glow }}>
            Logro desbloqueado · {total}/{TOTAL}
          </span>
          <span className="mt-1 block font-display text-[14px] font-bold uppercase leading-tight tracking-[0.01em]">{a.name}</span>
          <span className="mt-0.5 block text-[12.5px] leading-snug text-white/65">{a.desc}</span>
          <span className="mt-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/40">{r.label}</span>
        </span>
      </button>
    </div>
  );
}

function Collection({ close, focusId }: { close: () => void; focusId?: string }) {
  const s = useAch();
  const [rar, setRar] = useState<Rarity | 'all'>('all');
  const [st, setSt] = useState<'all' | 'on' | 'off'>('all');
  const [sort, setSort] = useState<'cat' | 'date'>('cat');
  const [confirm, setConfirm] = useState(false);
  const [devId, setDevId] = useState(ACHIEVEMENTS[0].id);
  const [isDev, setDev] = useState(false); // tras montar: el servidor no conoce la URL
  useEffect(() => setDev(ach.dev), []);
  const n = Object.keys(s.unlocked).length;
  const pct = Math.round((n / TOTAL) * 100);
  const list = useMemo(() => {
    const l = ACHIEVEMENTS.filter((a) => (rar === 'all' || a.rarity === rar) && (st === 'all' || (st === 'on') === !!s.unlocked[a.id]));
    return sort === 'date' ? [...l].sort((a, b) => (s.unlocked[b.id] ?? '').localeCompare(s.unlocked[a.id] ?? '')) : l;
  }, [rar, st, sort, s.unlocked]);
  useEffect(() => {
    if (focusId) document.getElementById(`ach-${focusId}`)?.scrollIntoView({ block: 'center' });
  }, [focusId]);
  const chip = (on: boolean) => `min-h-8 rounded-[3px] border px-3 text-[12px] font-semibold transition-colors ${on ? 'border-[#e9e4da] bg-[#e9e4da] text-[#101216]' : 'border-white/12 text-white/70 hover:border-white/30'}`;

  return (
    <div className="flex h-full flex-col">
      <header className="relative border-b border-white/8 px-6 pb-5 pt-6 sm:px-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <Logo className="h-3 w-auto text-[#f2c14e]" />
            <h2 className="mt-2.5 font-display text-[clamp(26px,4vw,40px)] font-bold uppercase leading-none tracking-[0.01em]">Achievements</h2>
          </div>
          <button type="button" onClick={close} aria-label="Cerrar colección" className="grid size-10 shrink-0 place-items-center rounded-[3px] border border-white/12 text-[20px] text-white/70 hover:bg-white/8">
            ×
          </button>
        </div>
        <div className="mt-5 flex flex-wrap items-end gap-x-8 gap-y-2">
          <p className="font-display text-[30px] font-bold tabular-nums leading-none">
            {n}
            <span className="text-white/35">/{TOTAL}</span>
          </p>
          <p className="text-[13px] text-white/55">
            <b className="text-[#e9e4da]">{pct} %</b> completado · {n} {n === 1 ? 'logro desbloqueado' : 'logros desbloqueados'}
          </p>
        </div>
        <div className="mt-3 h-[5px] overflow-hidden rounded-full bg-white/8" role="progressbar" aria-valuemin={0} aria-valuemax={TOTAL} aria-valuenow={n} aria-label="Progreso de logros">
          <div className="h-full rounded-full bg-[linear-gradient(90deg,#9aa1ab,#2fbf7a,#4f9dff,#a77bff,#f2c14e)] transition-[width] duration-1000 ease-out" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por rareza">
          <button type="button" aria-pressed={rar === 'all'} className={chip(rar === 'all')} onClick={() => setRar('all')}>
            Todas
          </button>
          {RARITY_ORDER.map((r) => (
            <button key={r} type="button" aria-pressed={rar === r} className={chip(rar === r)} onClick={() => setRar(r)}>
              <span className="mr-1.5 inline-block size-2 rounded-full align-middle" style={{ background: RARITY[r].color }} />
              {RARITY[r].label}
            </button>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {(
            [
              ['all', 'Todos'],
              ['on', 'Desbloqueados'],
              ['off', 'Pendientes'],
            ] as const
          ).map(([k, l]) => (
            <button key={k} type="button" aria-pressed={st === k} className={chip(st === k)} onClick={() => setSt(k)}>
              {l}
            </button>
          ))}
          <label className="ml-auto flex items-center gap-2 text-[12px] text-white/55">
            Orden
            <select value={sort} onChange={(e) => setSort(e.target.value as 'cat' | 'date')} className="min-h-8 rounded-[3px] border border-white/12 bg-[#15171c] px-3 text-[12px] font-semibold text-[#e9e4da]">
              <option value="cat">Catálogo</option>
              <option value="date">Fecha de desbloqueo</option>
            </select>
          </label>
        </div>
      </header>

      <ul className="grid flex-1 auto-rows-min grid-cols-1 gap-2.5 overflow-y-auto overscroll-contain p-4 sm:grid-cols-2 sm:p-6 lg:grid-cols-3">
        {list.map((a) => (
          <Card key={a.id} a={a} date={s.unlocked[a.id]} p={a.progress(s.facts, s.unlocked)} hi={a.id === focusId} />
        ))}
        {!list.length && <li className="col-span-full py-10 text-center text-[13px] text-white/45">Ningún logro con estos filtros.</li>}
      </ul>

      <footer className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/8 px-6 py-3 text-[12.5px] text-white/60 sm:px-8">
        <Toggle on={s.prefs.sound} set={(v) => ach.setPref('sound', v)} label="Sonido" />
        <Toggle on={s.prefs.toasts} set={(v) => ach.setPref('toasts', v)} label="Avisos" />
        <span className="text-white/35">Se guarda solo en este navegador.</span>
        {confirm ? (
          <span className="ml-auto flex flex-wrap items-center gap-2" role="alert">
            <span className="text-[#ffb4a8]">¿Borrar todo tu progreso de logros? No se puede deshacer.</span>
            <button type="button" onClick={() => setConfirm(false)} className="min-h-8 rounded-[3px] border border-white/15 px-3 font-semibold text-white/80">
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => {
                ach.reset();
                setConfirm(false);
              }}
              className="min-h-8 rounded-[3px] bg-[#c2492b] px-3 font-semibold text-white"
            >
              Sí, borrar
            </button>
          </span>
        ) : (
          <button type="button" onClick={() => setConfirm(true)} className="ml-auto min-h-8 rounded-[3px] px-2 text-white/40 underline-offset-2 hover:text-white/70 hover:underline">
            Reiniciar progreso
          </button>
        )}
        {isDev && (
          <span className="flex w-full flex-wrap items-center gap-2 border-t border-dashed border-white/10 pt-2 font-mono text-[11px] text-white/45">
            Pruebas (solo desarrollo, progreso aparte):
            <select value={devId} onChange={(e) => setDevId(e.target.value)} className="rounded border border-white/15 bg-[#15171c] px-1 py-0.5">
              {ACHIEVEMENTS.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.id}
                </option>
              ))}
            </select>
            <button type="button" className="rounded border border-white/15 px-2 py-0.5" onClick={() => ach.debugUnlock(devId)}>
              Desbloquear
            </button>
          </span>
        )}
      </footer>
    </div>
  );
}

function Card({ a, date, p, hi }: { a: Achievement; date?: string; p: [number, number]; hi: boolean }) {
  const r = RARITY[a.rarity];
  const hidden = a.secret && !date;
  return (
    <li
      id={`ach-${a.id}`}
      className={`relative flex gap-3.5 rounded-[6px] border p-3.5 ${date ? 'border-white/12 bg-[linear-gradient(160deg,#1b1e24,#121418)]' : 'border-white/6 bg-[#121418]'} ${hi ? 'ring-2 ring-[#f2c14e]/70' : ''}`}
      style={date ? { boxShadow: `inset 0 1px 0 #ffffff10, 0 0 0 1px ${r.color}22, 0 14px 30px -18px ${r.glow}88` } : undefined}
    >
      <span className="relative h-16 shrink-0 self-start">
        <Medal rarity={a.rarity} icon={a.icon} state={date ? 'on' : hidden ? 'secret' : 'off'} size={64} />
        {!date && !hidden && (
          <svg viewBox="0 0 24 24" className="absolute -bottom-0.5 -right-0.5 size-5 rounded-full bg-[#0c0d10] p-[3px]" fill="none" stroke="#9aa1ab" strokeWidth="2" aria-label="Bloqueado">
            {ICONS.lock}
          </svg>
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em]" style={{ color: hidden ? '#8d929b' : r.color }}>
          {hidden ? 'Logro secreto' : r.label}
        </p>
        <h3 className={`mt-0.5 font-display text-[13px] font-bold uppercase leading-snug tracking-[0.02em] ${date ? '' : 'text-white/75'}`}>{hidden ? '???' : a.name}</h3>
        <p className="mt-1 text-[12.5px] leading-snug text-white/55">{hidden ? 'Hay cosas que solo se descubren explorando.' : date ? a.desc : a.hint}</p>
        {date ? (
          <p className="mt-2 text-[11px] text-white/40">Desbloqueado el {fmt(date)}</p>
        ) : (
          !hidden &&
          p[1] > 1 && (
            <div className="mt-2 flex items-center gap-2 text-[11px] tabular-nums text-white/45">
              <span className="h-1 flex-1 overflow-hidden rounded-full bg-white/8">
                <span className="block h-full rounded-full bg-white/40" style={{ width: `${(p[0] / p[1]) * 100}%` }} />
              </span>
              {a.id === 'architect' ? `${p[0]}°/360°` : `${p[0]}/${p[1]}`}
            </div>
          )
        )}
      </div>
    </li>
  );
}

function Toggle({ on, set, label }: { on: boolean; set: (v: boolean) => void; label: string }) {
  return (
    <label className="flex cursor-pointer items-center gap-2">
      <input type="checkbox" role="switch" checked={on} onChange={(e) => set(e.target.checked)} className="peer sr-only" />
      <span className="relative h-[18px] w-8 rounded-full bg-white/15 transition-colors after:absolute after:left-0.5 after:top-0.5 after:size-[14px] after:rounded-full after:bg-white after:transition-transform peer-checked:bg-[#2fbf7a] peer-checked:after:translate-x-[14px] peer-focus-visible:ring-2 peer-focus-visible:ring-white/60" />
      {label}
    </label>
  );
}

// Las dos cinemáticas: no bloquean la página (solo su tarjeta recibe clics) y se cierran solas.
function Cinematic({ kind, close }: { kind: 'origin' | 'chosen'; close: () => void }) {
  useEffect(() => {
    const t = setTimeout(close, kind === 'origin' ? 5200 : 9000);
    const k = (e: KeyboardEvent) => e.key === 'Escape' && close();
    addEventListener('keydown', k);
    return () => (clearTimeout(t), removeEventListener('keydown', k));
  }, [kind, close]);
  const a = byId[kind];
  return (
    <div className="ach-cine pointer-events-none fixed inset-0 z-[60] grid place-items-center" data-kind={kind} role="status" aria-live="assertive">
      <div className="ach-cine-veil absolute inset-0" />
      <div className="ach-cine-card pointer-events-auto relative flex max-w-[min(520px,90vw)] flex-col items-center text-center text-[#f6efe0]">
        <span className="ach-cine-rays absolute left-1/2 top-[70px] size-[420px]" aria-hidden />
        <Medal rarity={a.rarity} icon={a.icon} size={kind === 'chosen' ? 150 : 132} className="ach-cine-medal relative drop-shadow-[0_0_40px_#ffd76a88]" />
        {kind === 'chosen' ? (
          <>
            <Logo className="ach-cine-logo mt-7 h-[clamp(30px,5.4vw,50px)] w-auto text-[#e6c27a]" />
            <p className="mt-3 font-pixel text-[10.5px] uppercase tracking-[0.28em] text-[#f2c14e]">Mítico</p>
            <p className="mt-3 text-[15px] leading-relaxed text-white/75">{a.desc}</p>
            <p className="mt-4 text-[13px] text-white/55">Se ha abierto una planta nueva en el ascensor: The Founder&apos;s Rooftop.</p>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  close();
                  // Desde el portfolio clásico, la azotea se abre al volver al edificio.
                  if (location.pathname.startsWith('/portfolio')) {
                    sessionStorage.setItem('lstr:open', '5');
                    location.assign('/?modo=3d');
                  } else dispatchEvent(new CustomEvent('lesterlab:rooftop'));
                }}
                className="min-h-11 rounded-[3px] bg-[#e6c27a] px-5 text-[14px] font-medium text-[#111111] transition-colors duration-200 hover:bg-accent"
              >
                Subir a la azotea
              </button>
              <button type="button" onClick={close} className="min-h-11 rounded-[3px] border border-white/25 px-5 text-[14px] font-semibold">
                Más tarde
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="mt-6 font-pixel text-[10.5px] uppercase tracking-[0.28em] text-[#f2c14e]">Legendario · secreto</p>
            <p className="ach-cine-logo mt-2 font-display text-[clamp(22px,4vw,34px)] font-bold uppercase leading-tight">{a.name}</p>
            <p className="mt-2 text-[16px] italic text-white/80">{a.desc}</p>
            <p className="mt-3 text-[12.5px] text-white/50">Junto al retrato hay ahora una placa conmemorativa.</p>
          </>
        )}
      </div>
    </div>
  );
}

// CV: el logro solo cuenta si el archivo existe de verdad y la descarga arranca.
export const CV_URL = CONTACT.cv;
export function downloadCv() {
  // Está en otro dominio, donde `download` no vale: se baja y se guarda desde aquí. Si no llega, se abre el enlace.
  void fetch(CV_URL).then((r) => (r.ok ? r.blob() : null), () => null).then((file) => {
    if (!file) return location.assign(CV_URL);
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: 'Lester-Gutierrez-CV.pdf' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    ach.flag('cv');
    track('cv_download', { via: 'button' });
  });
}
export function CvLink({ className = '' }: { className?: string }) {
  return (
    <a href={CV_URL} onClick={(e) => { e.preventDefault(); downloadCv(); }} className={className}>
      Descargar CV
    </a>
  );
}
