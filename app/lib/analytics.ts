// Analítica local y desacoplada. track() guarda cada evento en sessionStorage (se borra al cerrar la pestaña) y lo pasa
// a los destinos registrados con addSink(). No hay cookies, ni identificadores, ni envíos: hoy no hay ningún destino
// externo. Para conectar más adelante una plataforma respetuosa con la privacidad basta con un addSink() que la llame,
// y solo con la autorización del propietario. En desarrollo (?achdev=1 o ?events=1) cada evento sale por consola y
// window.lstrEvents.list() devuelve el registro de la sesión.
export type EventName =
  | 'page_view' // modo: edificio 3D o perfil profesional
  | 'floor_view' // planta abierta en el edificio
  | 'project_open' // juego abierto en el visor o en otra pestaña
  | 'cv_download'
  | 'contact_click' // correo, tarjeta de visita, vCard
  | 'profile_link' // GitHub, itch.io
  | 'mode_switch' // edificio <-> perfil profesional
  | 'fp_start' // primera persona
  | 'mood_change'
  | 'quality_change' // perfil gráfico elegido o ajustado en vivo
  | 'intro' // presentación cinematográfica: vista u omitida
  | 'scene_ready' // primer fotograma del edificio
  | 'web_vital' // LCP, CLS, INP
  | 'render_error' // pérdida del contexto WebGL
  | 'js_error';

export type LstrEvent = { name: EventName; at: number; t: number; data?: Record<string, string | number | boolean> };
type Sink = (e: LstrEvent) => void;

const KEY = 'lstr:events';
const MAX = 300;
const sinks: Sink[] = [];

export function addSink(s: Sink) {
  sinks.push(s);
  return () => void sinks.splice(sinks.indexOf(s) >>> 0, 1);
}

const debug = () => typeof location !== 'undefined' && /[?&](achdev|events)=1/.test(location.search);

export function list(): LstrEvent[] {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) || '[]');
  } catch {
    return [];
  }
}

export function track(name: EventName, data?: LstrEvent['data']) {
  if (typeof window === 'undefined') return;
  const e: LstrEvent = { name, at: Date.now(), t: Math.round(performance.now()), ...(data && { data }) };
  try {
    sessionStorage.setItem(KEY, JSON.stringify([...list(), e].slice(-MAX)));
  } catch {
    // almacenamiento lleno o bloqueado: el evento sigue llegando a los destinos
  }
  for (const s of sinks) {
    try {
      s(e);
    } catch {
      // un destino roto no puede romper la página
    }
  }
  if (debug()) console.debug('[lstr]', name, data ?? '');
}

if (typeof window !== 'undefined') {
  (window as unknown as { lstrEvents: object }).lstrEvents = {
    list,
    clear: () => sessionStorage.removeItem(KEY),
    count: () => list().reduce<Record<string, number>>((c, e) => ((c[e.name] = (c[e.name] ?? 0) + 1), c), {}),
  };
}
