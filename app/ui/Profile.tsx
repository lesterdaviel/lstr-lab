import { CvLink } from './achievements/Achievements';
import { CONTACT } from '../data/contact';
import { projects } from '../data/projects';

// Identidad profesional: un solo texto para el edificio, la cabecera del portfolio y el pie de contacto.
export function Identity() {
  return (
    <div className="identity">
      <p className="id-role">{CONTACT.role}</p>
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
// Ficha de este proyecto (Virtual HQ) en el portfolio principal.
const PORTFOLIO = 'https://lesterdaviel.github.io/lstr-lab-portfolio/es/work/virtual-hq/';
export function QuickLinks({ scene = false }: { scene?: boolean }) {
  const base = scene ? '/portfolio/' : '';
  return <nav className="quick" aria-label="Accesos principales">
    <a href={base+'#proyectos'}>Ver proyectos</a>
    <CvLink />
    <a href={base+'#contacto'}>Contacto</a>
    <a className="back" href={PORTFOLIO}>Volver al portfolio</a>
  </nav>;
}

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
