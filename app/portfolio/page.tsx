import AgentReplay from '../ui/AgentReplay';
import CareerRoll from '../ui/CareerRoll';
import type { Metadata } from 'next';
import DecathlonTour from '../ui/DecathlonTour';
import LabBars from '../ui/LabBars';
import { GameViewer, PlayButton } from '../ui/Play';
import Achievements, { CvLink } from '../ui/achievements/Achievements';
import { Logo } from '../ui/brand/Logo';
import BusinessCard, { ContactCardButton } from '../ui/BusinessCard';
import DotaStats from '../ui/DotaStats';
import { CONTACT } from '../data/contact';
import { DOTA_STATS } from '../data/dota-stats';
import { PROFILE, positioning, type Entry } from '../data/profile';

const GH = CONTACT.github;

// Cifras de los repos (git, README, scripts/) y de claude-lab/results/baseline.md.
const TICKER = ['Phaser 3', 'TypeScript', 'Vite', '199 scripts de verificación', '333 commits', 'Next.js', 'Claude Code', 'Codex', 'Opus + Sonnet', 'Chrome DevTools', '600 carreras simuladas', 'semilla determinista'];

const LIFESIM = [
  ['El mapa es la interfaz', 'Para estudiar vas al centro de estudios. Para cambiar de barrio bajas al metro y pagas el billete.'],
  ['Recursos que se agotan', 'Tiempo, dinero y energía tienen coste de oportunidad: cada partida acaba en una vida distinta.'],
  ['Una ciudad que vive', 'Barrios unidos por metro, día y noche, clima, vecinos con horarios, empleo, estudios y relaciones.'],
  ['Teclado y móvil', 'Joystick táctil analógico y un botón de acción que dice qué hará según lo que tengas cerca.'],
];

const DOTA_RULES = [
  ['Azar con contexto', 'Habilidad, forma, sinergia y moral fijan la probabilidad. Un equipo peor puede ganar un mapa, acotado entre el 10 y el 90 %.'],
  ['Semilla determinista', 'Cada valor sale de (semilla, cursor). Recargar reproduce lo ocurrido: no se puede refrescar para volver a tirar los dados.'],
  ['Potencial oculto', 'Tu techo nunca se muestra. Sólo llegan informes de scouting con ruido, que se afinan con los años.'],
];

const SPECIALISTS = [
  ['Gameplay QA', 'Juega una zona en el navegador y da pasos para reproducir cada fallo.'],
  ['Visual QA', 'Compara capturas con la biblia de arte del proyecto.'],
  ['Optimizer', 'Mide FPS, memoria y tamaño del bundle. Propone, no aplica.'],
];

// Conclusiones de claude-lab/results (baseline, fases 03–06 y catalogo.md).
const VERDICT = [
  ['¿Hacen bien el trabajo?', 'Sí, siempre.', 'Aprobaron el corrector oculto en todas las ejecuciones, sin necesitar ni una ronda de corrección.', true],
  ['¿Mejor que Opus solo?', 'No, en estas tareas.', 'Opus solo también lo aprobó todo y cuesta entre 2,5 y 3,5 veces menos.', false],
  ['¿Se pueden mejorar?', 'Sí: la mitad de tiempo.', 'Con cambios medidos uno a uno, de 347 s a 176 s de mediana (−49 %) sin perder calidad.', true],
  ['¿Qué decidí?', 'Opus solo por defecto.', '/autodev sólo cuando lo pido. Lo que no mejoró nada se descartó: un agente Debugger y un ajuste de permisos.', false],
] as const;

function Head({ n, tag, title, children }: { n: string; tag: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="reveal max-w-[60rem]">
      <p className="flex items-center gap-3 font-pixel text-[13px] text-mute">
        <span className="key text-ink">{n}</span>
        {tag}
      </p>
      <h2 className="mt-4 text-[clamp(32px,5.2vw,64px)] font-bold leading-[1.02]">{title}</h2>
      {children && <p className="mt-5 max-w-[42em] text-lg text-mute">{children}</p>}
    </div>
  );
}

const band = 'px-[max(5vw,16px)] py-[clamp(64px,10vw,128px)]';

// Trayectoria, formación y certificaciones: salen de data/profile y no se pintan mientras estén vacías.
function Entries({ title, items }: { title: string; items: Entry[] }) {
  if (!items.length) return null;
  return (
    <div className="mt-10">
      <h3 className="text-lg font-bold">{title}</h3>
      <ol className="mt-4 border-l border-edge">
        {items.map((e) => (
          <li key={`${e.title}${e.period}`} className="relative pb-5 pl-5">
            <span aria-hidden className="absolute -left-[4.5px] top-2 size-2 rounded-full bg-accent" />
            <p className="font-mono text-[12px] text-mute">{e.period}</p>
            <p className="font-bold">
              {e.title} · {e.org}
            </p>
            {e.text && <p className="text-mute">{e.text}</p>}
          </li>
        ))}
      </ol>
    </div>
  );
}

export const metadata: Metadata = { title: 'Portfolio · Lester Gutiérrez — LSTR LAB' };

export default function Portfolio() {
  return (
    <>
      <a
        href="/"
        className="fixed left-3 top-3 z-40 inline-flex min-h-11 items-center rounded-[3px] bg-carbon px-4 text-[14px] font-medium text-bone shadow-[0_8px_24px_-12px_#000a] transition-colors duration-200 hover:bg-accent hover:text-carbon"
      >
        ← Volver al edificio 3D
      </a>

      <header className="px-[max(5vw,16px)] pb-[clamp(48px,7vw,96px)] pt-[clamp(96px,12vw,160px)]">
        <div className="mx-auto max-w-[1240px]">
          <Logo className="h-[clamp(14px,1.25vw,18px)] w-auto" />
          <h1 className="mt-6 font-display text-[length:var(--text-hero)] font-bold leading-[0.94] tracking-[-0.035em]">Lester Gutiérrez</h1>
          <p className="mt-5 font-mono text-[clamp(12px,1.1vw,14px)] font-medium uppercase tracking-[0.1em] text-accent-ink">{positioning}</p>
          <p className="mt-6 max-w-[32ch] text-pretty font-display text-[clamp(20px,2.3vw,28px)] font-normal leading-[1.3] tracking-[-0.01em] text-ink/85">Diseño mundos virtuales, desarrollo videojuegos y exploro nuevas formas de crear con inteligencia artificial.</p>
          <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[12.5px] uppercase tracking-[0.08em] text-mute">
            <span>Madrid, España</span>
            <span aria-hidden className="h-3 w-px bg-edge" />
            <span>Fundador de LSTR LAB</span>
          </p>
          <nav aria-label="Proyectos" className="mt-8 flex flex-wrap gap-2 font-mono text-[13px]">
            {[['#perfil', 'Perfil'], ['#lifesim', '01 · LIFE//SIM'], ['#dota', '02 · Dota 2 Career Sim'], ['#agentes', '03 · Agentes de IA'], ['#lab', '04 · Laboratorio'], ['#retail', '05 · Fashion & Business Intelligence'], ['#contacto', 'Contacto']].map(([h, t]) => (
              <a key={h} href={h} className="inline-flex min-h-11 items-center rounded-[3px] border border-carbon/20 px-3 transition-colors duration-200 hover:border-accent hover:text-accent-ink">
                {t}
              </a>
            ))}
          </nav>
          <div className="mt-6 flex flex-wrap gap-2">
            <CvLink className="btn" />
          </div>
        </div>
      </header>

      <main>
        <div className="overflow-hidden border-y border-edge bg-deep py-4" aria-hidden>
          <div className="marquee flex w-max gap-10 font-pixel text-[14px] text-mute">
            {[...TICKER, ...TICKER].map((t, i) => (
              <span key={i} className="flex items-center gap-10">{t}<span className="text-go">◆</span></span>
            ))}
          </div>
        </div>

        <section id="perfil" className={`${band} scroll-mt-4`}>
          <div className="mx-auto max-w-[1240px]">
            <Head n="0" tag={`Perfil profesional · ${PROFILE.place}`} title="Quién soy y qué puedo aportar">
              {PROFILE.summary}
            </Head>
            <div className="mt-12 grid gap-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
              <div className="reveal">
                <h3 className="text-lg font-bold">Qué puedo aportar</h3>
                <dl className="mt-4 grid gap-px overflow-hidden rounded-[4px] border border-edge bg-edge sm:grid-cols-2">
                  {PROFILE.capabilities.map(([t, d]) => (
                    <div key={t} className="bg-bone p-5">
                      <dt className="font-bold">{t}</dt>
                      <dd className="mt-1.5 text-[15px] text-mute">{d}</dd>
                    </div>
                  ))}
                </dl>
                <Entries title="Experiencia" items={PROFILE.experience} />
                <Entries title="Formación" items={PROFILE.education} />
                <Entries title="Certificaciones" items={PROFILE.certifications} />
              </div>
              <div className="reveal">
                <h3 className="text-lg font-bold">Herramientas de estos proyectos</h3>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {PROFILE.tools.map((t) => (
                    <li key={t} className="rounded-[3px] border border-carbon/15 px-3 py-1.5 font-mono text-[13px]">{t}</li>
                  ))}
                </ul>
                <h3 className="mt-10 text-lg font-bold">CV y contacto</h3>
                <div className="mt-4 flex flex-wrap gap-2">
                  <CvLink className="btn" />
                  <ContactCardButton className="btn btn-ghost" />
                  <a href={GH} target="_blank" rel="noreferrer" className="btn btn-ghost">GitHub ↗</a>
                  <a href={CONTACT.itch} target="_blank" rel="noreferrer" className="btn btn-ghost">itch.io ↗</a>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="lifesim" className={band}>
          <div className="mx-auto max-w-[1240px]">
            <Head n="1" tag="Simulador de vida · Phaser 3 · TypeScript" title="LIFE//SIM: una ciudad entera donde el mapa es el menú">
              Un simulador de vida con vista cenital. Texturas, edificios y personajes se dibujan por código desde una paleta propia.
            </Head>

            <div className="mt-12 grid items-start gap-10 lg:grid-cols-[1.35fr_1fr]">
              <figure className="reveal hud p-2">
                <video
                  className="pixel aspect-video w-full bg-night"
                  src="/img/lifesim-noche.mp4"
                  poster="/img/lifesim-video-poster.png"
                  autoPlay
                  muted
                  loop
                  playsInline
                  preload="metadata"
                  aria-label="Partida real de LIFE//SIM: la plaza del metro de noche con vecinos caminando"
                />
                <figcaption className="flex justify-between px-2 pb-1 pt-3 font-pixel text-[12px] text-mute">
                  <span>Partida real · sábado 22:30</span>
                  <span className="text-go">● REC</span>
                </figcaption>
              </figure>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-1">
                {LIFESIM.map(([t, d]) => (
                  <div key={t} className="reveal border-t border-edge pt-4">
                    <h3 className="text-lg font-bold">{t}</h3>
                    <p className="mt-1 text-mute">{d}</p>
                  </div>
                ))}
              </div>
            </div>

            <dl className="reveal mt-14 grid grid-cols-2 gap-6 border-t border-edge pt-8 md:grid-cols-4">
              {[['333', 'commits'], ['~120.000', 'líneas de TypeScript'], ['199', 'scripts de verificación'], ['368', 'archivos de código']].map(([n, t]) => (
                <div key={t}>
                  <dt className="sr-only">{t}</dt>
                  <dd className="font-display text-[clamp(30px,4vw,48px)] font-bold leading-none text-go">{n}</dd>
                  <dd className="mt-2 text-mute">{t}</dd>
                </div>
              ))}
            </dl>

            <div className="reveal mt-20">
              <p className="font-pixel text-[12px] text-mute">Polígono Norte · en tren desde el centro</p>
              <h3 className="mt-2 font-display text-[clamp(28px,3.6vw,44px)] font-bold leading-tight">Un Decathlon donde comprar, preguntar y trabajar</h3>
              <div className="mt-8">
                <DecathlonTour />
              </div>
              <p className="mt-6 text-[13px] text-mute">Decathlon es una marca de su propietario. Este proyecto no tiene relación con ella.</p>
            </div>

            <div className="reveal mt-10 flex flex-wrap gap-3">
              <PlayButton src="/lifesim/" title="LIFE//SIM">Jugar aquí mismo</PlayButton>
              <a href={`${GH}/lifesim`} target="_blank" rel="noreferrer" className="btn btn-ghost">Ver el código ↗</a>
            </div>
          </div>
        </section>

        <section id="dota" className={`${band} bg-deep`}>
          <div className="mx-auto max-w-[1240px]">
            <Head n="2" tag="Simulador de carrera · JavaScript sin dependencias" title="Dota 2 Career Sim: de los 16 años a la retirada">
              Creas a un aspirante y lo llevas hasta el final: entrenas, compites, recibes ofertas, cambias de equipo y descubres qué legado dejaste. Ninguna trayectoria está garantizada.
            </Head>

            <div className="mt-14 grid grid-cols-2 gap-5 pb-6 md:grid-cols-4">
              {[['cover', 'Inicio de carrera'], ['profile', 'Identidad'], ['team', 'Tu equipo'], ['series', 'Series y torneos']].map(([f, c]) => (
                <figure key={f} className="tilt relative">
                  <img src={`/img/${f}.webp`} alt={`Dota 2 Career Sim: ${c}`} width={416} height={900} loading="lazy" className="w-full rounded-[22px] border border-edge shadow-2xl shadow-ink/20" />
                  <figcaption className="mt-3 text-center font-pixel text-[12px] text-mute">{c}</figcaption>
                </figure>
              ))}
            </div>

            <div className="mt-14 grid gap-8 md:grid-cols-3">
              {DOTA_RULES.map(([t, d]) => (
                <div key={t} className="reveal border-t border-edge pt-4">
                  <h3 className="text-lg font-bold">{t}</h3>
                  <p className="mt-1 text-mute">{d}</p>
                </div>
              ))}
            </div>

            <div className="reveal mt-14">
              <CareerRoll />
            </div>

            <div id="dota-resultados" className="reveal mt-16 grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
              <div>
                <p className="font-mono text-[12px] font-medium uppercase tracking-[0.1em] text-mute">Resultados del proyecto</p>
                <h3 className="mt-3 text-[clamp(24px,3vw,34px)] font-bold leading-[1.08]">Publicado en itch.io</h3>
                <p className="mt-4 max-w-[42ch] text-mute">
                  Dota 2 Career Sim es un simulador de carrera de esports publicado en itch.io que permite construir una trayectoria profesional dentro del ecosistema competitivo de Dota 2.
                </p>
                <a href={DOTA_STATS.url} target="_blank" rel="noreferrer" className="btn mt-6 uppercase tracking-[0.04em]">
                  Jugar en itch.io ↗
                </a>
              </div>
              <DotaStats />
            </div>

            <p className="reveal mt-10 max-w-[46em] text-mute">
              Un único HTML de unas 29.800 líneas con más de 40 módulos. La interfaz nunca toca el motor, la partida completa es JSON y los tests simulan
              cientos de carreras comprobando contabilidad, trofeos y torneos.
            </p>
            <div className="reveal mt-8 flex flex-wrap gap-3">
              <PlayButton src="/dota-career-sim/" title="Dota 2 Career Sim">Jugar aquí mismo</PlayButton>
              <a href={`${GH}/dota-career-sim`} target="_blank" rel="noreferrer" className="btn btn-ghost">Ver el código ↗</a>
            </div>
            <p className="mt-6 text-[13px] text-mute">Proyecto de fan sin afiliación con Valve. Dota 2 es una marca de Valve Corporation.</p>
          </div>
        </section>

        <section id="agentes" className={band}>
          <div className="mx-auto max-w-[1240px]">
            <Head n="3" tag="Agentes de IA · Claude Code y Codex" title="Un equipo de agentes con roles fijos construye LIFE//SIM">
              Uno planifica sin tocar código, otro programa el cambio mínimo y un tercero lo audita contra criterios escritos antes de empezar. Si falla, vuelve
              al builder con una instrucción concreta, hasta dos rondas. Con /autodev el mismo ciclo funciona en cualquier proyecto.
            </Head>
            <div className="reveal mt-12">
              <AgentReplay />
            </div>
            <div className="mt-12 grid gap-8 md:grid-cols-3">
              {SPECIALISTS.map(([n, d]) => (
                <div key={n} className="reveal border-t border-edge pt-4">
                  <h3 className="text-lg font-bold">{n}</h3>
                  <p className="mt-1 text-mute">{d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="lab" className={`${band} bg-deep`}>
          <div className="mx-auto max-w-[1240px]">
            <Head n="4" tag="Laboratorio · claude-lab · diciembre de 2026" title="¿Funcionan los agentes? Sí, pero no siempre compensan">
              No me fío de la impresión: puse a prueba a mis propios agentes contra Opus trabajando solo, con fallos reales metidos en una copia de LIFE//SIM
              y un corrector oculto que revisa el resultado, no el camino.
            </Head>

            <dl className="mt-12 grid border-l border-t border-edge sm:grid-cols-2">
              {VERDICT.map(([q, a, d, good]) => (
                <div key={q} className="reveal border-b border-r border-edge bg-hud p-6">
                  <dt className="font-pixel text-[12px] text-mute">{q}</dt>
                  <dd className={`mt-2 font-display text-[clamp(22px,2.6vw,30px)] font-bold leading-tight ${good ? 'text-pass' : 'text-go'}`}>{a}</dd>
                  <dd className="mt-2 text-mute">{d}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-14 grid gap-12 lg:grid-cols-2">
              <div className="reveal space-y-4 text-lg text-mute">
                <h3 className="text-2xl font-bold text-ink">Cómo los mejoré</h3>
                <p>
                  La primera medida mostró el problema: los agentes acertaban, pero tardaban más y costaban 3,5 veces más. La repetición de arriba enseña por qué:
                  casi todo el tiempo se iba en verificar, y un especialista quedaba bloqueado sin aportar nada.
                </p>
                <p>
                  Cambié una cosa cada vez y la medí: contratos más claros entre agentes, especialistas sólo cuando hacen falta y un cierre más ligero en tareas pequeñas.
                  Resultado: la mitad de tiempo, con todas las ejecuciones aprobadas.
                </p>
                <p className="text-ink">
                  Aun así, Opus solo es más barato. Por eso trabaja por defecto y /autodev queda para cuando lo pido. Falta medir tareas grandes, como interfaz o cambios
                  que tocan muchos sistemas, donde repartir el trabajo podría compensar.
                </p>
                <p className="text-[14px]">Muestras pequeñas (1 a 3 ejecuciones por versión). Coste a precio de lista de la API.</p>
              </div>
              <div className="reveal">
                <LabBars />
              </div>
            </div>
          </div>
        </section>

        <section id="retail" className={band}>
          <div className="mx-auto max-w-[1240px]">
            <Head n="5" tag="LSTR LAB · Fashion & Business Intelligence" title="Fashion & Business Intelligence">
              Dos casos de análisis de negocio de moda, cada uno con su propia página: una marca simulada de principio a fin y un informe con datos reales del sector. Los datos de uno y otro nunca se mezclan.
            </Head>
            <ol aria-label="Casos de estudio" className="reveal mt-10 grid gap-px overflow-hidden rounded-[4px] border border-edge bg-edge md:grid-cols-2">
              {[
                ['01', 'Simulación · datos sintéticos', 'LSTR STUDIO', 'Fashion Business Simulation', 'Marca ficticia de moda masculina en Madrid con 24 meses de datos: dashboard ejecutivo, producto, clientes, marketing, fashion intelligence, simulador de decisiones y motor de alertas. CSV y SQL descargables.', '/lab/fashion/studio/'],
                ['02', 'Datos reales · fuentes oficiales', 'INDUSTRY RESEARCH', 'Inditex vs H&M', 'Informe de 14 secciones con cifras de los informes oficiales de Inditex, H&M, Mango y Fast Retailing: fuente y página por cifra, hechos separados de interpretación.', '/lab/fashion/research/'],
              ].map(([num, tag, title, sub, text, href]) => (
                <li key={num} className="bg-bone">
                  <a href={href} className="group flex h-full flex-col p-6 transition-colors hover:bg-hud">
                    <p className="flex justify-between gap-3 font-mono text-[12px] uppercase tracking-[0.06em] text-mute">
                      <span>{num}</span>
                      <span className="text-accent-ink">{tag}</span>
                    </p>
                    <p className="mt-3 font-display text-[26px] font-bold leading-none tracking-[-0.02em] group-hover:text-accent-ink">{title}</p>
                    <p className="mt-1 font-mono text-[13px] text-mute">{sub}</p>
                    <p className="mt-4 text-[14.5px] text-carbon/85">{text}</p>
                    <span className="mt-auto pt-5 font-mono text-[13px] text-accent-ink">Abrir el caso →</span>
                  </a>
                </li>
              ))}
            </ol>
            <p className="reveal mt-6"><a href="/lab/fashion/" className="btn btn-ghost">Entrar en el laboratorio ↗</a></p>
          </div>
        </section>
      </main>

      <footer id="contacto" aria-label="Contacto" className="scroll-mt-4 border-t border-edge px-[max(5vw,16px)] py-14">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-end justify-between gap-8">
          <div>
            <p className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-mute">Contacto</p>
            <p className="mt-2 font-display text-[clamp(28px,4vw,44px)] font-bold leading-none tracking-[-0.03em]">Lester Gutiérrez</p>
            <p className="mt-3 max-w-[40ch] text-mute">{PROFILE.headline}</p>
            <p className="mt-2 font-mono text-[12px] uppercase tracking-[0.08em] text-mute">Madrid, España · Fundador de LSTR LAB</p>
            <p className="mt-4 font-mono text-[14px]">
              <a href={`mailto:${CONTACT.email}`} className="underline decoration-edge underline-offset-4 hover:text-accent-ink">{CONTACT.email}</a>
            </p>
            <p className="mt-6 flex items-center gap-3 font-mono text-[12px] text-mute">
              <Logo className="h-3.5 w-auto text-ink" />
              <span aria-hidden className="h-3 w-px bg-edge" />
              Estudio independiente de Lester Gutiérrez
            </p>
            <p className="mt-4 hidden font-pixel text-[12px] text-mute sm:block">Pulsa <span className="key">1</span>–<span className="key">4</span> para moverte por la página</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ContactCardButton className="btn" />
            <CvLink className="btn btn-ghost" />
            <a href={CONTACT.itch} target="_blank" rel="noreferrer" className="btn btn-ghost">itch.io ↗</a>
            <a href={GH} target="_blank" rel="noreferrer" className="btn btn-ghost">GitHub ↗</a>
          </div>
        </div>
      </footer>

      <GameViewer />
      <Achievements />
      <BusinessCard />
    </>
  );
}
