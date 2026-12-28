import { AGENTS } from '../agents';

// Catálogo central de logros. Para añadir uno basta con una entrada aquí: el almacén, las notificaciones,
// la colección y la vitrina de recepción lo leen todo de esta lista.
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic';
export type Icon = 'building' | 'sun' | 'folder' | 'city' | 'people' | 'trophy' | 'gamepad' | 'network' | 'flask' | 'moon' | 'compass' | 'goldBuilding' | 'briefcase' | 'inspect' | 'laurel';

// Hechos que registra el almacén (sin duplicados): vistas visitadas, objetos inspeccionados, giro manual y banderas.
export type Facts = { views: string[]; inspected: string[]; rot: number; flags: string[] };

export type Achievement = {
  id: string;
  name: string;
  desc: string;
  hint: string; // pista para los pendientes (los secretos no la muestran)
  icon: Icon;
  rarity: Rarity;
  secret?: boolean;
  reward: string; // recompensa visual
  progress: (f: Facts, unlocked: Record<string, string>) => [number, number];
};

// Las rarezas son categorías editoriales de diseño, no porcentajes de jugadores.
export const RARITY: Record<Rarity, { label: string; finish: string; color: string; glow: string }> = {
  common: { label: 'Común', finish: 'Acero cepillado', color: '#c9ced6', glow: '#dfe3ea' },
  uncommon: { label: 'Poco común', finish: 'Esmalte oscuro', color: '#2fbf7a', glow: '#38d98c' },
  rare: { label: 'Raro', finish: 'Cristal azul', color: '#4f9dff', glow: '#6fb2ff' },
  epic: { label: 'Épico', finish: 'Metal iridiscente', color: '#a77bff', glow: '#c39bff' },
  legendary: { label: 'Legendario', finish: 'Oro pulido', color: '#f2c14e', glow: '#ffd76a' },
  mythic: { label: 'Mítico', finish: 'Medallón grabado', color: '#e8e2d0', glow: '#ffe7a3' },
};
export const RARITY_ORDER: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];

// Objetos de recepción marcados como coleccionables (INSPECTOR DE HACIENDA) y vistas que cuentan como plantas.
export const RECEPTION_ITEMS = ['reception:portrait', 'reception:directory', 'reception:cards', 'reception:cabinet'];
export const FLOOR_VIEWS = ['reception', 'lifesim', 'dota', 'agents', 'lab'];
export const LAB_GOAL = 3;
// Exploración en primera persona: las cinco plantas cuentan por separado de las vistas de maqueta.
export const FP_LEVELS = ['reception', 'lifesim', 'dota', 'agents', 'lab'].map((v) => `fp:lvl:${v}`);
export const FP_TRIPS = 5;
export const FP_METERS = 100;
// Los 14 logros originales: la azotea secreta (EL ELEGIDO) sigue pidiendo exactamente lo mismo que antes.
const CORE_IDS = ['welcome', 'origin', 'hr', 'vallesco', 'anotherlife', 'ti', 'ranked', 'singularity', 'scientist', 'night', 'architect', 'shareholder', 'recruiter', 'inspector'];
const steps = (a: string[], pre: string) => a.filter((x) => x.startsWith(pre)).length;

const has = (a: string[], x: string) => (a.includes(x) ? 1 : 0);
const count = (a: string[], xs: readonly string[]) => xs.filter((x) => a.includes(x)).length;
const one = (ok: number): [number, number] => [ok, 1];

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'welcome', name: 'Bienvenido a LSTR LAB', desc: 'Toda gran historia comienza en recepción.', hint: 'Entra en recepción.', icon: 'building', rarity: 'common', reward: 'Medallón de acero en la vitrina', progress: (f) => one(has(f.views, 'reception')) },
  { id: 'origin', name: 'El origen del universo', desc: 'Y entonces se hizo la luz.', hint: '', icon: 'sun', rarity: 'legendary', secret: true, reward: 'Placa conmemorativa junto al retrato', progress: (f) => one(has(f.flags, 'founder')) },
  { id: 'hr', name: 'Recursos humanos', desc: 'Parece que alguien está contratando.', hint: 'Descarga el CV.', icon: 'folder', rarity: 'rare', reward: 'Medallón de cristal azul', progress: (f) => one(has(f.flags, 'cv')) },
  { id: 'vallesco', name: 'Ciudadano de Vallesco', desc: 'Ya tienes un lugar donde vivir.', hint: 'Inspecciona la mesa digital de LIFE//SIM y abre su modo presentación.', icon: 'city', rarity: 'uncommon', reward: 'Medallón esmaltado', progress: (f) => one(has(f.flags, 'present:lifesim') || has(f.inspected, 'lifesim:model')) }, // la maqueta antigua sigue contando
  { id: 'anotherlife', name: 'Una vida no es suficiente', desc: 'Has decidido comenzar otra vida.', hint: 'Pulsa JUGAR AHORA en la mesa de LIFE//SIM.', icon: 'people', rarity: 'rare', reward: 'Medallón de cristal azul', progress: (f) => one(has(f.flags, 'play:lifesim')) },
  { id: 'ti', name: 'The International', desc: 'Todo campeón empezó siendo un desconocido.', hint: 'Inspecciona la vitrina de trofeos del bootcamp.', icon: 'trophy', rarity: 'epic', reward: 'Medallón iridiscente', progress: (f) => one(has(f.inspected, 'dota:trophies')) },
  { id: 'ranked', name: 'Un ranked más', desc: 'La última y me voy.', hint: 'Abre Dota 2 Career Sim para jugar.', icon: 'gamepad', rarity: 'rare', reward: 'Medallón de cristal azul', progress: (f) => one(has(f.flags, 'play:dota')) },
  { id: 'singularity', name: 'La singularidad', desc: 'Ellos también te están estudiando.', hint: 'Conoce a cada agente en la planta de agentes.', icon: 'network', rarity: 'epic', reward: 'Medallón iridiscente', progress: (f) => [count(f.inspected, AGENTS.map((a) => `agent:${a.id}`)), AGENTS.length] },
  { id: 'scientist', name: 'Científico loco', desc: 'Esto probablemente no debería mezclarse.', hint: `Examina ${LAB_GOAL} elementos distintos del laboratorio.`, icon: 'flask', rarity: 'rare', reward: 'Medallón de cristal azul', progress: (f) => [Math.min(LAB_GOAL, f.inspected.filter((x) => x.startsWith('lab:')).length), LAB_GOAL] },
  { id: 'night', name: 'Turno de noche', desc: 'Aquí tampoco se respetan los horarios.', hint: 'Enciende la iluminación de noche.', icon: 'moon', rarity: 'uncommon', reward: 'Medallón esmaltado', progress: (f) => one(has(f.flags, 'night')) },
  { id: 'architect', name: 'Arquitecto', desc: 'Necesitabas comprobar que tenía parte trasera.', hint: 'Gira tú mismo el edificio hasta sumar 360°.', icon: 'compass', rarity: 'uncommon', reward: 'Medallón esmaltado', progress: (f) => [Math.min(360, Math.floor(f.rot)), 360] },
  { id: 'shareholder', name: 'Accionista mayoritario', desc: 'A estas alturas, el edificio prácticamente es tuyo.', hint: 'Visita las cinco plantas, recepción incluida.', icon: 'goldBuilding', rarity: 'epic', reward: 'Medallón iridiscente', progress: (f) => [count(f.views, FLOOR_VIEWS), FLOOR_VIEWS.length] },
  { id: 'recruiter', name: 'El reclutador', desc: 'Tenemos que hablar de las condiciones.', hint: 'Consulta el perfil del fundador, descarga el CV y abre la sección de contacto.', icon: 'briefcase', rarity: 'rare', reward: 'Medallón de cristal azul', progress: (f) => [has(f.inspected, 'reception:portrait') + has(f.flags, 'cv') + has(f.flags, 'contact'), 3] },
  { id: 'inspector', name: 'Inspector de Hacienda', desc: 'Ha revisado hasta el último documento.', hint: '', icon: 'inspect', rarity: 'legendary', secret: true, reward: 'Medallón de oro', progress: (f) => [count(f.inspected, RECEPTION_ITEMS), RECEPTION_ITEMS.length] },
  { id: 'chosen', name: 'El elegido', desc: 'Has explorado hasta el último rincón de LSTR LAB. Mis respetos.', hint: '', icon: 'laurel', rarity: 'mythic', secret: true, reward: "The Founder's Rooftop", progress: (_, u) => [CORE_IDS.filter((id) => u[id]).length, CORE_IDS.length] },
  { id: 'hired', name: 'Nuevo fichaje', desc: 'Primer día en LSTR LAB.', hint: 'Entra caminando por la puerta principal en primera persona.', icon: 'briefcase', rarity: 'common', reward: 'Medallón de acero en la vitrina', progress: (f) => one(has(f.flags, 'fp:door')) },
  { id: 'unsupervised', name: 'Sin supervisión', desc: '¿Quién le ha dado acceso a todo el edificio?', hint: 'Recorre las cinco plantas en primera persona, recepción incluida.', icon: 'compass', rarity: 'rare', reward: 'Medallón de cristal azul', progress: (f) => [count(f.flags, FP_LEVELS), FP_LEVELS.length] },
  { id: 'liftman', name: 'El ascensorista', desc: 'Ya conoces mejor el ascensor que la empresa.', hint: `Completa ${FP_TRIPS} viajes en ascensor.`, icon: 'building', rarity: 'uncommon', reward: 'Medallón esmaltado', progress: (f) => [Math.min(FP_TRIPS, steps(f.flags, 'fp:trip:')), FP_TRIPS] },
  { id: 'tourist', name: 'Turista corporativo', desc: 'Podrías haber abierto el portfolio clásico.', hint: `Camina ${FP_METERS} metros dentro del edificio.`, icon: 'city', rarity: 'epic', reward: 'Medallón iridiscente', progress: (f) => [Math.min(FP_METERS, steps(f.flags, 'fp:m:') * 10), FP_METERS] },
];
export const byId = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a])) as Record<string, Achievement>;
