import { CvLink } from './achievements/Achievements';

// Identidad profesional: un solo texto para el edificio, la cabecera del portfolio y el pie de contacto.
export function Identity() {
  return (
    <div className="identity">
      <p className="id-role">Diseñador de sistemas y desarrollador de juegos de simulación y agentes de IA.</p>
      <div className="id-open">
        <p className="id-seek">Busco empleo, proyectos freelance y colaboraciones.</p>
        <p className="id-meta">
          <span>Madrid y remoto · Disponibilidad inmediata</span>
          <span>Español e inglés</span>
        </p>
      </div>
    </div>
  );
}
export const ages = '18–70 años';
export const github = 'https://github.com/lesterdaviel';

export function QuickLinks({ scene = false }: { scene?: boolean }) {
  const base = scene ? '/portfolio/' : '';
  return <nav className="quick" aria-label="Accesos principales">
    <a href={base+'#proyectos'}>Ver proyectos</a>
    <CvLink />
    <a href={base+'#contacto'}>Contacto</a>
  </nav>;
}

// Fichas de proyecto. Cada decisión está respaldada por el README y los documentos de su repositorio o por
// claude-lab/results (baseline, fases 04 y 06, catálogo); si no hay fuente, no se escribe.
export const projects = [
  {
    id: 'lifesim', name: 'LIFE//SIM', role: 'Diseño del juego y del equipo de agentes', status: 'Jugable',
    tech: 'Phaser 3 · TypeScript · Vite', demo: '/lifesim/', code: github+'/lifesim', action: 'Jugar demo',
    notes: [
      'Hacer del mapa la interfaz de una ciudad simulada: para estudiar, trabajar o descansar hay que ir al sitio, y cambiar de barrio exige bajar al metro y pagar el billete.',
      'React y los recursos gráficos externos. El HUD es HTML y CSS, y todas las texturas se dibujan por código desde una paleta propia.',
      'Con tiempo, dinero y energía limitados, ir a un sitio es dejar de ir a otro. La acción depende de lo que tengas cerca, igual con teclado que en móvil.',
    ]
  },
  {
    id: 'dota', name: 'Dota 2 Career Sim', role: 'Diseño y desarrollo del simulador', status: 'Jugable',
    tech: 'JavaScript · HTML · JSON', demo: '/dota-career-sim/', code: github+'/dota-career-sim', action: 'Jugar demo',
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
      'El cuello de botella era la verificación, no el razonamiento: ejecutar las pruebas ocupaba la mayor parte del tiempo.',
    ]
  },
  {
    id: 'lab', name: 'Laboratorio', role: 'Diseño de pruebas y del corrector oculto', status: 'En investigación',
    tech: 'claude-lab · Opus · Sonnet', demo: '#resultados', code: '', action: 'Ver resultados',
    notes: [
      'Dejar a Opus solo por defecto. En las tareas evaluadas también superó el corrector oculto y costó entre 2,5 y 3,5 veces menos que mis agentes.',
      'Crear un agente Debugger, porque ninguna medida mostró un fallo de diagnóstico que resolver, y un ajuste de permisos que no mejoró nada.',
      'Medir los cambios uno a uno bajó la mediana de 347 a 176 s (−49 %) sin perder calidad. Son tres ejecuciones por versión en una tarea: orienta, no demuestra.',
    ]
  }
];
export function ProjectBrief({ index, compact = false }: {index:number; compact?:boolean}) {
  const p = projects[index];
  if (!p) return null;
  const path = '/portfolio/#'+p.id;
  return (
    <div className={'brief' + (compact ? ' compact' : '')}>
      <dl className="facts">
        <div className="f-role"><dt>Mi participación</dt><dd>{p.role}</dd></div>
        <div><dt>Estado</dt><dd><strong>{p.status}</strong></dd></div>
        <div><dt>Tecnologías</dt><dd>{p.tech}</dd></div>
        <div className="f-links">
          <dt>Acceso</dt>
          <dd>
            <a href={p.demo.startsWith('#') ? '/portfolio/' + p.demo : p.demo} aria-label={p.action + ' · ' + p.name}>{p.action}</a>
            {p.code && <a href={p.code} target="_blank" rel="noreferrer" aria-label={'Código fuente de ' + p.name}>Código fuente</a>}
            <a href={path} aria-label={'Enlace directo a ' + p.name}>Enlace directo</a>
          </dd>
        </div>
      </dl>
      <dl className="notes">
        {['Decisión difícil', 'Qué descarté', 'Qué aprendí'].map((title, i) => (
          <div key={title}><dt>{title}</dt><dd>{p.notes[i]}</dd></div>
        ))}
      </dl>
    </div>
  );
}
