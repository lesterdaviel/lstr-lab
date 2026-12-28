// Resultados reales de Dota 2 Career Sim en itch.io, facilitados por el propietario.
// Para actualizar las cifras basta con editar este archivo: la pantalla 3D de la planta 02,
// su vista ampliada y la sección «Resultados del proyecto» del portfolio clásico se generan desde aquí.
// No es un dato en tiempo real: es una instantánea con fecha de referencia.

export type Metric = { label: string; value: string; note?: string; primary?: boolean };

export const DOTA_STATS = {
  title: 'Dota 2 Career Sim',
  subtitle: 'Project Analytics',
  source: 'itch.io Analytics',
  date: '21 de diciembre de 2026',
  dateShort: '21/12/2026',
  // Página pública del juego (nunca el panel privado de itch.io).
  url: 'https://pirri17.itch.io/dota-2-career-sim-build-your-career-leave-your-legacy',
  metrics: [
    { label: 'Visualizaciones', value: '769', note: 'Visitas a la página del juego', primary: true },
    { label: 'Partidas en navegador', value: '389', note: 'Sesiones iniciadas; no son jugadores únicos', primary: true },
    { label: 'Descargas', value: '17', note: 'Descargas del juego desde itch.io', primary: true },
    { label: 'Impresiones · 7 días', value: '286', note: 'Apariciones en listados de itch.io' },
    { label: 'CTR · 7 días', value: '5,94 %', note: 'Clics sobre impresiones' },
  ] as Metric[],
};
