import { ACHIEVEMENTS, type Facts } from './catalog';

// Almacén de logros: solo hechos locales del navegador (sin servidor, cuentas ni identificadores).
// Las vistas y los componentes emiten eventos (visit, inspect, flag, rotate); aquí se deduplican,
// se evalúan las condiciones del catálogo y se guarda todo en localStorage con versión de esquema.
const VERSION = 1;
export type Prefs = { sound: boolean; toasts: boolean };
export type State = { v: number; unlocked: Record<string, string>; facts: Facts; prefs: Prefs };

const blank = (): State => ({ v: VERSION, unlocked: {}, facts: { views: [], inspected: [], rot: 0, flags: [] }, prefs: { sound: true, toasts: true } });
const ids = new Set(ACHIEVEMENTS.map((a) => a.id));
const strs = (x: unknown) => (Array.isArray(x) ? [...new Set(x.filter((s): s is string => typeof s === 'string' && s.length < 80))] : []);

// Acepta datos antiguos o corruptos sin romper: lo que no encaja se descarta.
export function sanitize(raw: unknown): State {
  const s = blank();
  if (!raw || typeof raw !== 'object') return s;
  const r = raw as Partial<State>;
  const f = (r.facts ?? {}) as Partial<Facts>;
  s.facts = { views: strs(f.views), inspected: strs(f.inspected), flags: strs(f.flags), rot: Number.isFinite(f.rot) ? Math.max(0, Math.min(3600, Number(f.rot))) : 0 };
  for (const [k, d] of Object.entries(r.unlocked ?? {})) if (ids.has(k) && typeof d === 'string' && !isNaN(Date.parse(d))) s.unlocked[k] = d;
  if (r.prefs && typeof r.prefs === 'object') s.prefs = { sound: r.prefs.sound !== false, toasts: r.prefs.toasts !== false };
  return s;
}

// Fusión entre pestañas: unión de hechos y la fecha más antigua de cada logro; nunca se pierde progreso.
const merge = (a: State, b: State): State => ({
  v: VERSION,
  unlocked: Object.fromEntries([...new Set([...Object.keys(a.unlocked), ...Object.keys(b.unlocked)])].map((k) => [k, [a.unlocked[k], b.unlocked[k]].filter(Boolean).sort()[0]])),
  facts: { views: strs([...a.facts.views, ...b.facts.views]), inspected: strs([...a.facts.inspected, ...b.facts.inspected]), flags: strs([...a.facts.flags, ...b.facts.flags]), rot: Math.max(a.facts.rot, b.facts.rot) },
  prefs: a.prefs,
});

// Herramientas de prueba: en desarrollo o con ?achdev se usa otra clave, así el progreso real no se toca.
const dev = typeof window !== 'undefined' && (process.env.NODE_ENV !== 'production' || new URLSearchParams(location.search).has('achdev'));
const KEY = dev ? 'lesterlab:achievements:dev' : 'lesterlab:achievements';

const read = (): State | null => {
  try {
    const t = localStorage.getItem(KEY);
    return t ? sanitize(JSON.parse(t)) : null;
  } catch {
    return null; // almacenamiento no disponible o JSON roto: se sigue en memoria
  }
};
const write = (s: State) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {}
};

let state: State = blank();
let loaded = false;
const subs = new Set<() => void>();
const unlockSubs = new Set<(id: string) => void>();
const emit = () => subs.forEach((f) => f());

const load = () => {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  state = read() ?? blank();
  addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    state = read() ?? blank(); // la otra pestaña ya fusionó antes de escribir; un borrado también se respeta
    emit();
  });
};

// Evalúa el catálogo hasta que no cambie nada (EL ELEGIDO depende de los demás). Devuelve los nuevos.
function evaluate(silent = false) {
  const fresh: string[] = [];
  for (let again = true; again; ) {
    again = false;
    for (const a of ACHIEVEMENTS) {
      if (state.unlocked[a.id]) continue;
      const [n, of] = a.progress(state.facts, state.unlocked);
      if (n >= of) {
        state.unlocked = { ...state.unlocked, [a.id]: new Date().toISOString() };
        fresh.push(a.id);
        again = true;
      }
    }
  }
  if (!silent) fresh.forEach((id) => unlockSubs.forEach((f) => f(id)));
  return fresh;
}

function commit(change: (f: Facts) => boolean) {
  load();
  const f = { ...state.facts, views: [...state.facts.views], inspected: [...state.facts.inspected], flags: [...state.facts.flags] };
  if (!change(f)) return; // nada nuevo: sin duplicados ni escrituras
  state = { ...state, facts: f };
  const disk = read();
  if (disk) state = { ...merge(state, disk), prefs: state.prefs };
  evaluate();
  write(state);
  emit();
}
const add = (key: 'views' | 'inspected' | 'flags') => (x: string) => commit((f) => !f[key].includes(x) && !!f[key].push(x));

export const ach = {
  dev,
  get: () => (load(), state),
  subscribe: (f: () => void) => (subs.add(f), () => void subs.delete(f)),
  onUnlock: (f: (id: string) => void) => (unlockSubs.add(f), () => void unlockSubs.delete(f)),
  visit: add('views'),
  inspect: add('inspected'),
  flag: add('flags'),
  // Solo giro manual del visitante, en grados; el vaivén automático no llama aquí.
  rotate: (deg: number) => deg > 0 && state.facts.rot < 360 && commit((f) => ((f.rot = Math.min(360, f.rot + deg)), true)),
  setPref: (k: keyof Prefs, v: boolean) => {
    load();
    state = { ...state, prefs: { ...state.prefs, [k]: v } };
    write(state);
    emit();
  },
  reset: () => {
    state = { ...blank(), prefs: state.prefs };
    write(state);
    emit();
  },
  // Solo pruebas (clave aparte): desbloquea sin cumplir la condición.
  debugUnlock: (id: string) => {
    if (!dev || !ids.has(id) || state.unlocked[id]) return;
    state = { ...state, unlocked: { ...state.unlocked, [id]: new Date().toISOString() } };
    unlockSubs.forEach((f) => f(id));
    evaluate();
    write(state);
    emit();
  },
};
if (dev && typeof window !== 'undefined') (window as unknown as { lesterLab: typeof ach }).lesterLab = ach;
