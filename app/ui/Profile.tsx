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

export const projects = [
  {
    id: 'lifesim', name: 'LIFE//SIM', role: 'Diseño del juego y del equipo de agentes', status: 'Jugable',
    tech: 'Phaser 3 · TypeScript · Vite', demo: '/lifesim/', code: github+'/lifesim', action: 'Jugar demo',
    notes: [
      'Convertí el mapa en la interfaz para que cada acción tuviera un lugar en la ciudad.',
      'Descarté resolver los desplazamientos con un menú. Para cambiar de barrio hay que bajar al metro y pagar el billete.',
      'Cuando moverse consume tiempo y dinero, elegir dónde ir cambia el resto de la partida.'
    ]
  },
  {
    id: 'dota', name: 'Dota 2 Career Sim', role: 'Diseño y desarrollo del simulador', status: 'Jugable',
    tech: 'JavaScript · HTML · JSON', demo: '/dota-career-sim/', code: github+'/dota-career-sim', action: 'Jugar demo',
    notes: [
      'Usé una semilla determinista para que los partidos fueran imprevisibles al jugar y reproducibles al cargar.',
      'Descarté volver a tirar los dados al recargar la partida.',
      'Al separar el motor de la interfaz pude comprobar torneos, trofeos y cuentas en cientos de carreras simuladas.'
    ]
  },
  {
    id: 'agentes', name: 'Agentes de IA', role: 'Diseño de roles y del ciclo /autodev', status: 'En uso bajo demanda',
    tech: 'Claude Code · Codex · Opus · Sonnet', demo: '#repeticion', code: '', action: 'Ver repetición',
    notes: [
      'Separé la planificación, la programación y la evaluación con criterios escritos antes de empezar.',
      'Dejé de convocar a todos los especialistas en cada tarea.',
      'En la tarea del metro, la verificación consumió casi todo el tiempo y Gameplay QA quedó bloqueado sin navegador.'
    ]
  },
  {
    id: 'lab', name: 'Laboratorio', role: 'Diseño de pruebas y del corrector oculto', status: 'En investigación',
    tech: 'claude-lab · Opus · Sonnet', demo: '#resultados', code: '', action: 'Ver resultados',
    notes: [
      'Elegí Opus solo por defecto aunque los agentes también superaron todas las pruebas.',
      'Descarté el agente Debugger y un ajuste de permisos porque no mejoraron los resultados.',
      'En estas tareas, Opus solo costó entre 2,5 y 3,5 veces menos que el equipo de agentes.'
    ]
  }
];
export function ProjectBrief({ index, compact = false }: {index:number; compact?:boolean}) {
  const p = projects[index];
  if (!p) return null;
  const path = '/portfolio/#'+p.id;
  return <div className={'brief'+(compact?' compact':'')}>
    <div className="facts">
      <span>{p.role}</span><strong>{p.status}</strong><span>{p.tech}</span>
      <a href={p.demo.startsWith('#') ? '/portfolio/'+p.demo : p.demo} aria-label={p.action+' · '+p.name}>{p.action}</a>
      {p.code && <a href={p.code} target="_blank" rel="noreferrer" aria-label={'Código de '+p.name}>Código</a>}
      <a href={path} aria-label={'Enlace directo a '+p.name}>Enlace directo</a>
    </div>
    <dl>{['Decisión difícil','Qué descarté','Qué aprendí'].map((title,i)=>
      <div key={title}><dt>{title}</dt><dd>{p.notes[i]}</dd></div>)}</dl>
  </div>;
}
