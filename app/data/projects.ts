// Fuente única de los datos de proyecto que comparten el edificio 3D y el portfolio clásico: cifras, estados,
// tecnologías, enlaces y resultados. Se cambia aquí y se actualiza en los dos modos.
// Son instantáneas con fecha, no estadísticas en directo.
import { CONTACT } from './contact';

export const GITHUB = CONTACT.github;

// Repositorio de LIFE//SIM.
export const LIFESIM = { ages: 'desde los 18 años', commits: '333', lines: '~120.000', checks: '199', files: '368', asOf: 'diciembre de 2026' };
export const LIFESIM_FIGURES: [string, string][] = [[LIFESIM.commits, 'commits'], [LIFESIM.lines, 'líneas de TypeScript'], [LIFESIM.checks, 'scripts de verificación']];

export const DOTA = { htmlLines: '29.800', modules: '40', careers: 600 };

export const usd = (v: number) => `${v.toFixed(2).replace('.', ',')} $`;

// Ejecución individual que recrea la repetición: claude-lab/runs/<id> (summary.json: 648,8 s y 1,4294 $; modo BALANCED).
export const RUN = { id: 'T1-autodev-2026-12-01T13-35-36', task: 'T1', seconds: 649, cost: 1.43, date: '1 de diciembre de 2026', iso: '2026-12-01' };
// El mismo ticket con Opus solo (baseline.md), también una única ejecución.
export const SOLO = { seconds: 453, cost: 0.4 };

// Experimento: tarea T1 en modo ECO, medianas de 3 ejecuciones por versión (fase06-matriz.md y catalogo.md).
// Todas aprobaron el corrector oculto. No son comparables directamente con RUN, que es otro modo y una sola ejecución.
export const ARMS = [
  { name: 'Agentes · versión original', short: 'Agentes (original)', time: 347, cost: 1.13, note: 'mediana de 3' },
  { name: 'Agentes · contratos optimizados', short: 'Contratos optimizados', time: 219, cost: 0.98, note: 'mediana de 3' },
  { name: 'Agentes · + cierre ligero', short: '+ cierre ligero', time: 176, cost: 1.1, note: 'mediana de 3' },
  { name: 'Opus solo, sin agentes', short: 'Opus solo (1 ejecución)', time: SOLO.seconds, cost: SOLO.cost, note: '1 ejecución', solo: true },
];
const [first, , last] = ARMS;
export const LAB = { before: first.time, after: last.time, cut: `−${Math.round((1 - last.time / first.time) * 100)} %`, cheaper: '2,5 y 3,5' };
// Lo que se decidió no hacer (fases 04 y 06): el Debugger no llegó a crearse.
export const DISCARDED = 'Un ajuste de permisos se descartó porque no mejoró nada, y un agente Debugger no llegó a crearse: ninguna medida mostró que hiciera falta.';

// Fichas de proyecto. Cada decisión está respaldada por el README y los documentos de su repositorio o por
// claude-lab/results (baseline, fases 04 y 06, catálogo); si no hay fuente, no se escribe.
export const projects = [
  {
    id: 'lifesim', name: 'LIFE//SIM', role: 'Diseño del juego y del equipo de agentes', status: 'Jugable',
    tech: 'Phaser 3 · TypeScript · Vite', demo: '/lifesim/', code: `${GITHUB}/lifesim`, action: 'Jugar demo',
    notes: [
      'Hacer del mapa la interfaz de una ciudad simulada: para estudiar, trabajar o descansar hay que ir al sitio, y cambiar de barrio exige bajar al metro y pagar el billete.',
      'React y los recursos gráficos externos. El HUD es HTML y CSS, y todas las texturas se dibujan por código desde una paleta propia.',
      'Con tiempo, dinero y energía limitados, ir a un sitio es dejar de ir a otro. La acción depende de lo que tengas cerca, igual con teclado que en móvil.',
    ]
  },
  {
    id: 'dota', name: 'Dota 2 Career Sim', role: 'Diseño y desarrollo del simulador', status: 'Jugable',
    tech: 'JavaScript · HTML · JSON', demo: '/dota-career-sim/', code: `${GITHUB}/dota-career-sim`, action: 'Jugar demo',
    notes: [
      'Que el azar contara sin ser arbitrario: habilidad, forma, sinergia y moral fijan la probabilidad de cada mapa, acotada entre el 10 y el 90 %.',
      'Un generador con estado propio. Cada valor sale de la semilla y un cursor guardados con la partida, así que recargar no vuelve a tirar los dados.',
      'Como la interfaz no toca el motor, los tests pueden simular cientos de carreras y comprobar contabilidad, trofeos y torneos.',
    ]
  },
  {
    id: 'agentes', name: 'Agentes de IA', role: 'Diseño de roles y del ciclo /autodev', status: 'En uso bajo demanda',
    tech: 'Claude Code · Codex · Opus · Sonnet', demo: '#repeticion', code: '', action: 'Ver repetición',
    notes: [
      'Separar responsabilidades: Planner no toca código, Builder aplica el cambio mínimo y Evaluator lo audita con criterios de aceptación escritos antes de empezar.',
      'Convocar a los especialistas por sistema. Gameplay QA quedó bloqueado sin navegador en las primeras pruebas; llamarlos solo cuando hacen falta no bajó la calidad.',
      'El cuello de botella era la verificación, no el razonamiento: la cadena de pruebas dominaba la duración de cada ejecución.',
    ]
  },
  {
    id: 'lab', name: 'Laboratorio', role: 'Diseño de pruebas y del corrector oculto', status: 'En investigación',
    tech: 'claude-lab · Opus · Sonnet', demo: '#resultados', code: '', action: 'Ver resultados',
    notes: [
      `Dejar a Opus solo por defecto. En las tareas evaluadas también superó el corrector oculto y costó entre ${LAB.cheaper} veces menos que mis agentes.`,
      'Crear un agente Debugger, porque ninguna medida mostró un fallo de diagnóstico que resolver, y un ajuste de permisos que no mejoró nada.',
      `Medir los cambios uno a uno bajó la mediana de ${LAB.before} a ${LAB.after} s (${LAB.cut}) sin perder calidad. Son tres ejecuciones por versión en una tarea: orienta, no demuestra.`,
    ]
  }
];
export const project = (id: string) => projects.find((p) => p.id === id)!;
