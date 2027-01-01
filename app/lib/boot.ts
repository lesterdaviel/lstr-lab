// Progreso real de la carga del edificio. Cada fase informa de su fracción completada con lo que de verdad ocurre
// (archivos recibidos, etapas de escena construidas, texturas subidas, programas enlazados); aquí solo se ponderan.
// Los pesos son el reparto medido del tiempo en una carga en frío. Sin temporizadores: si algo se para, el número también.
const WEIGHT = { fonts: 5, modules: 15, scene: 40, textures: 10, shaders: 25, frame: 5 };
export type Phase = keyof typeof WEIGHT;
const LABEL: Record<Phase, string> = { fonts: 'Tipografías', modules: 'Módulos y three.js', scene: 'Construyendo la escena', textures: 'Subiendo texturas', shaders: 'Preparando materiales', frame: 'Primer fotograma' };

const done = Object.fromEntries(Object.keys(WEIGHT).map((k) => [k, 0])) as Record<Phase, number>;
let state = { pct: 0, label: LABEL.modules, over: false };
const subs = new Set<() => void>();
const emit = (s: typeof state) => {
  state = s;
  subs.forEach((f) => f());
};

export const boot = {
  gl: null as WebGL2RenderingContext | null, // contexto ya creado por la página, a la espera del edificio
  get: () => state,
  subscribe: (f: () => void) => (subs.add(f), () => void subs.delete(f)),
  set(phase: Phase, fraction: number) {
    if (state.over) return;
    done[phase] = Math.max(done[phase], Math.min(1, fraction)); // nunca retrocede
    const total = (Object.keys(WEIGHT) as Phase[]).reduce((a, k) => a + WEIGHT[k] * done[k], 0);
    const pct = Math.floor(total + 1e-6);
    if (pct >= 100) emit({ pct: 100, label: 'Listo', over: true });
    else if (pct !== state.pct || LABEL[phase] !== state.label) emit({ pct, label: phase === 'fonts' ? state.label : LABEL[phase], over: false });
  },
  // La escena hay que rehacerla (contexto WebGL perdido): vuelve el velo, con su porcentaje desde cero.
  reopen(label: string) {
    (Object.keys(done) as Phase[]).forEach((k) => (done[k] = k === 'fonts' || k === 'modules' ? 1 : 0));
    emit({ pct: 0, label, over: false });
  },
  // El edificio no puede mostrarse: la pantalla de carga deja paso a la alternativa.
  fail: () => emit({ ...state, over: true }),
};
