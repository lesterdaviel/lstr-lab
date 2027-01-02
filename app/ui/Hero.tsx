'use client';
import { useEffect, useRef, useState } from 'react';
import type * as T from 'three';
import { FH, SLAB, size, LOBBY, CORE, LIFT_Z, tree as archTree, buildSite, buildFloorShell, buildRoof, buildCore, buildLobby, type Kit } from './scene/architecture';
import { buildReception, buildRooftop, ROOF, ROOF_TEXT, PORTRAIT } from './scene/reception';
import { ach } from './achievements/store';
import { useAch, downloadCv, openCollection } from './achievements/Achievements';
import { ACHIEVEMENTS, RARITY } from './achievements/catalog';
import { Medal } from './achievements/Medal';
import { ProjectBrief } from './Profile';
import { boot } from '../lib/boot';
import { loadEngine } from '../lib/engine';
import { DISCARDED, GITHUB as GH, LAB, LIFESIM, project } from '../data/projects';
import { AGENTS } from './agents';
import { Logo } from './brand/Logo';
import { makeMaterials } from './scene/materials';
import type { LifesimTable } from './scene/interiors/kit';
import { makePeople } from './scene/people';
import { auditPlacement, type Zone, type Issue } from './scene/audit';
import { createAtmosphere, deviceQuality, isQ, localMood, makeEarlyCompiler, mergeStatic, pickQuality, QUALITY, softLights, type Mood, type Quality } from './scene/render';
import { track } from '../lib/analytics';
import { PROFILE, positioning } from '../data/profile';
import { makeWorld, makeWalker, buildLift, buildBounds, FP, STOPS, type Box, type Input } from './scene/walk';
import { makeFpAudio, type FpAudio } from './scene/fpaudio';
import { buildStreets, buildCity, type City } from './scene/city';
import { makeLawnBlades } from './scene/lawn';
import { makeLoaders } from './scene/loaders';
import { makeCards, shootCards } from './scene/cards';
import { makeVolumetric } from './scene/volumetric';
import { makePlanarFloor } from './scene/planar';
import { openContactCard } from './BusinessCard';
import DotaStats from './DotaStats';

const MOOD_LABELS: [Mood, string][] = [['morning', 'Mañana'], ['day', 'Día'], ['sunset', 'Hora dorada'], ['blue', 'Hora azul'], ['night', 'Noche']];

function MoodIcon({ mood }: { mood: Mood }) {
  return (
    <svg viewBox="0 0 24 24" className="size-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {mood === 'night' ? <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" /> : mood === 'blue' ? <><path d="M3 17h18M6 17a6 6 0 0 1 12 0" /><path d="M8 21h8" /><circle cx="17.5" cy="6.5" r="1" /></> : mood === 'day' ? <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></> : mood === 'morning' ? <><path d="M3 17h18M6 17a6 6 0 0 1 12 0" /><path d="M12 3v6M9.5 5.5 12 3l2.5 2.5" /></> : <><path d="M3 17h18M6 17a6 6 0 0 1 12 0" /><path d="M12 5v3M5.6 8.6l1.6 1.6M18.4 8.6l-1.6 1.6" /></>}
    </svg>
  );
}
const Q_ORDER: (Quality | 'auto')[] = ['auto', 'high', 'medium', 'low'];
const Q_LABELS: Record<Quality | 'auto', string> = { auto: 'Auto', high: 'Ultra', medium: 'Balanced', low: 'Performance' };

// Portada: la sede del estudio, un edificio contemporáneo escalonado de hormigón, vidrio y roble.
// Cada planta es un proyecto, se ve como él y se abre como un cajón. La arquitectura vive en ./scene/.
const play = (src: string, title: string) => () => window.dispatchEvent(new CustomEvent('play', { detail: { src, title } }));
// Las secciones editoriales viven en el portfolio clásico.
const goTo = (id: string) => () => location.assign(`/portfolio/${id}`);
const SECTIONS = ['#lifesim', '#dota', '#agentes', '#lab', '#contacto', '#perfil', '#retail'];
const P = { lifesim: project('lifesim'), dota: project('dota'), agentes: project('agentes'), lab: project('lab') };

type Action = [string, () => void];
// Punto interactivo: solo sobre objetos con contenido real (captura, texto del proyecto o una acción que funciona).
// id: objeto coleccionable para los logros (opcional). kind: ficha especial (retrato o vitrina).
// n: normal de su cara principal (hacia donde se mira) y r: distancia de observación, para la vista de objeto.
type Spot = { id?: string; kind?: 'portrait' | 'cabinet' | 'gameplay' | 'agents' | 'lift' | 'stats' | 'contact'; label: string; at?: [number, number, number]; n?: [number, number, number]; r?: number; title: string; text?: string; img?: string; actions?: Action[] };
type Floor = {
  name: string;
  kicker: string;
  text: string;
  status: string;
  tech: string[];
  role: string;
  shots: [string, string][];
  play?: Action;
  section: Action;
  extra?: Action; // segunda sección del portfolio ligada a la planta
  repo?: string;
  spots: Spot[];
};

// Todo sale del propio sitio (secciones de la página, README de los repos y resultados de claude-lab).
const FLOORS: Floor[] = [
  {
    name: 'LIFE//SIM',
    kicker: 'Planta 01 · la ciudad',
    text: 'Un simulador de vida con vista cenital en el que vives ' + LIFESIM.ages + ': el mapa es el menú. Trabajas, coges el metro, compras y descansas en una ciudad que funciona sola.',
    status: P.lifesim.status,
    tech: P.lifesim.tech.split(' · '),
    role: `Proyecto propio: diseño el juego y el equipo de agentes de IA que lo programa. ${LIFESIM.commits} commits y unas ${LIFESIM.lines.slice(1)} líneas de TypeScript (${LIFESIM.asOf}).`,
    shots: [['/img/plaza-dia.webp', 'La plaza del metro de día'], ['/img/plaza-tarde.webp', 'La plaza al atardecer'], ['/img/plaza-noche.webp', 'La plaza de noche'], ['/img/decathlon-running.webp', 'Dentro del Decathlon']],
    play: ['Jugar LIFE//SIM', play(P.lifesim.demo, 'LIFE//SIM')],
    section: ['Ver el proyecto ↗', goTo('#lifesim')],
    repo: P.lifesim.code,
    spots: [
      // Mesa digital: abre el modo presentación con gameplay real grabado del juego.
      { id: 'lifesim:table', kind: 'gameplay', label: 'LIFE//SIM · Ver gameplay', at: [0.1, 0.72, 0.55], title: 'Mesa digital de LIFE//SIM' },
      { label: 'Captura en pantalla', n: [0, 0, 1], at: [-0.45, 0.8, -1.9], title: 'Captura real: la estación de metro de Vallesco', img: '/img/lifesim/shot-metro.webp' },
    ],
  },
  {
    name: 'Dota 2 Career Sim',
    kicker: 'Planta 02 · el bootcamp',
    text: 'De los 16 años a la retirada: entrenas en el bootcamp, compites y cambias de equipo. Cada partido se decide con azar, pero con contexto.',
    status: P.dota.status,
    tech: P.dota.tech.split(' · '),
    role: 'Proyecto propio de fan, sin afiliación con Valve. La interfaz nunca toca el motor y la partida completa es JSON.',
    shots: [['/img/cover.webp', 'Inicio de carrera'], ['/img/profile.webp', 'Identidad'], ['/img/team.webp', 'Tu equipo'], ['/img/series.webp', 'Series y torneos']],
    play: ['Jugar tu carrera', play(P.dota.demo, 'Dota 2 Career Sim')],
    section: ['Ver el proyecto ↗', goTo('#dota')],
    repo: P.dota.code,
    spots: [
      {
        label: 'Puesto de juego', n: [0, 0, 1], r: 2.2,
        at: [1.0, 0.82, -1.75],
        title: 'Siéntate a jugar',
        text: 'Creas a un aspirante y lo llevas hasta el final: entrenas, compites, recibes ofertas, cambias de equipo y descubres qué legado dejaste.',
        img: '/img/cover.webp',
        actions: [['Jugar tu carrera', play(P.dota.demo, 'Dota 2 Career Sim')]],
      },
      {
        label: 'Pantalla de análisis', n: [1, 0, 0], r: 2.3,
        at: [-2.78, 1.05, -1.47],
        title: 'Azar con contexto',
        text: 'Habilidad, forma, sinergia y moral fijan la probabilidad: un equipo peor puede ganar un mapa, acotado entre el 10 y el 90 %. Cada valor sale de una semilla, así que recargar reproduce lo ocurrido.',
      },
      {
        kind: 'stats',
        label: 'Project Analytics', n: [0, 0, 1], r: 1.7,
        at: [-2.05, 1.07, -2.05],
        title: 'Dota 2 Career Sim · Project Analytics',
        text: 'Resultados reales del juego publicado en itch.io.',
      },
      {
        id: 'dota:trophies',
        label: 'Vitrina de trofeos',
        at: [2.75, 0.95, 0.95], n: [-1, 0, 0],
        title: 'Series y torneos',
        text: 'Ninguna trayectoria está garantizada. Los tests simulan cientos de carreras comprobando contabilidad, trofeos y torneos.',
        img: '/img/series.webp',
      },
    ],
  },
  {
    name: 'Agentes de IA',
    kicker: 'Planta 03 · el taller',
    text: 'Agentes con roles fijos planifican, programan, prueban y evalúan cada cambio de LIFE//SIM. Los robots de esta planta son ellos.',
    status: P.agentes.status,
    tech: P.agentes.tech.split(' · '),
    role: 'Proyecto propio: los roles, los contratos entre agentes y el ciclo /autodev, que funciona en cualquier proyecto.',
    shots: [],
    section: ['Ver a los agentes ↗', goTo('#agentes')],
    spots: [
      {
        label: 'Pizarra de arquitectura', n: [1, 0, 0], r: 2.3,
        at: [-2.54, 1.2, 1.4],
        title: 'Cómo se reparten el trabajo',
        text: 'Uno planifica sin tocar código, otro programa el cambio mínimo y un tercero lo audita contra criterios escritos antes de empezar. Si falla, vuelve al builder con una instrucción concreta, hasta dos rondas.',
      },
      {
        label: 'Servidores',
        at: [-2.25, 1.0, -1.48],
        title: 'Con qué trabajan',
        text: 'Claude Code y Codex. Opus edita el código; Sonnet planifica, juega en el navegador con Chrome DevTools y audita el resultado. Las comprobaciones y pruebas e2e se lanzan con un script propio.',
      },
      { label: 'Videowall', n: [0, 0, 1], r: 2.2, at: [0.55, 1.25, -2.03], title: 'Ver a los agentes trabajar', text: 'En el portfolio clásico, una repetición paso a paso del ciclo completo.', actions: [['Ver la repetición ↗', goTo('#agentes')]] },
    ],
  },
  {
    name: 'Laboratorio',
    kicker: 'Planta 04 · el laboratorio',
    text: 'Aquí se mide si los agentes valen la pena: mismos tickets, corrector oculto y comparación contra Opus trabajando solo. Al fondo, la sala Fashion & Business Intelligence: una marca simulada de principio a fin y un informe con datos reales del sector.',
    status: P.lab.status,
    tech: P.lab.tech.split(' · '),
    role: 'Proyecto propio: diseño las pruebas y el corrector, y mido cada mejora una a una.',
    shots: [],
    section: ['Leer los resultados ↗', goTo('#lab')],
    // Sala nueva del laboratorio (sin quinta planta: no altera las proporciones ni añade geometría).
    extra: ['Fashion & Business Intelligence ↗', () => location.assign('/lab/fashion/')],
    spots: [
      {
        id: 'lab:chart',
        label: 'Gráfica de resultados', n: [0, 0, 1], r: 2.1,
        at: [-0.55, 1.5, -2.04],
        title: 'Lo que salió',
        text: `De ${LAB.before} s a ${LAB.after} s de mediana (${LAB.cut}) sin perder calidad. Aun así, Opus solo cuesta entre ${LAB.cheaper} veces menos, así que trabaja por defecto.`,
        actions: [['Leer los resultados ↗', goTo('#lab')]],
      },
      {
        id: 'lab:board',
        label: 'Pizarra de ideas', n: [0, 0, 1], r: 2.1,
        at: [1.45, 1.3, -2.04],
        title: 'Así se corrige cada ticket',
        text: 'Fallos reales metidos en una copia de LIFE//SIM y un corrector oculto que revisa el resultado, no el camino.',
      },
      {
        id: 'lab:printer',
        label: 'Zona de prototipado',
        at: [1.75, 0.95, -1.86],
        title: '¿Hacen bien el trabajo?',
        text: 'Sí, siempre. Aprobaron el corrector oculto en todas las ejecuciones, sin necesitar ni una ronda de corrección.',
      },
      {
        id: 'lab:table',
        label: 'Mesa de trabajo',
        at: [0.35, 0.8, -0.35],
        title: '¿Qué decidí?',
        text: `Opus solo por defecto y /autodev solo cuando lo pido. ${DISCARDED}`,
      },
    ],
  },
];

// Dos vistas más del edificio: la recepción (planta de acceso) y la azotea secreta de EL ELEGIDO.
// Sus puntos van en coordenadas de la escena.
let openView = (_i: number) => {};
const RY = FLOORS.length * FH + 0.42; // cota de la tarima de la azotea
const RECEPTION: Floor = {
  name: 'Recepción',
  kicker: 'Planta 00 · LSTR LAB',
  text: 'La entrada del edificio: el retrato del fundador, el directorio de plantas y una vitrina con los logros que vas consiguiendo en tu visita.',
  status: 'Abierta a visitantes',
  tech: [],
  role: '',
  shots: [],
  section: ['Contacto ↗', goTo('#contacto')],
  spots: [
    {
      id: 'reception:portrait',
      kind: 'portrait',
      label: 'Retrato del fundador', n: [-1, 0, 0], r: 1.3,
      at: [-3.3, 1.35, (LOBBY.z0 + LOBBY.z1) / 2],
      title: 'Lester Gutiérrez · Fundador',
      text: `${PROFILE.headline}\n${positioning}\n${PROFILE.place} · Fundador de LSTR LAB. Cada planta de este edificio es un proyecto.`,
      actions: [['Descargar CV', downloadCv], ['Contacto ↗', goTo('#contacto')]],
    },
    {
      id: 'reception:directory',
      label: 'Directorio', n: [-1, 0, 0], r: 1.3,
      at: [-3.28, 1.1, -0.1],
      title: 'Directorio de plantas',
      text: 'Un proyecto en cada planta. Elige a cuál subir.',
      actions: FLOORS.map((f, i): Action => [`${String(i + 1).padStart(2, '0')} · ${f.name}`, () => openView(i)]),
    },
    {
      id: 'reception:cards',
      kind: 'contact',
      label: 'Ver mis contactos', n: [0.15, 0.75, 1], r: 1.05,
      at: [-4.5, 0.67, 0.3],
      title: 'Tarjetas de visita',
    },
    {
      id: 'reception:cabinet',
      kind: 'cabinet',
      label: 'Visitor Hall of Fame', n: [-1, 0, 0], r: 1.4,
      at: [-3.42, 0.85, LOBBY.z1 - 0.6],
      title: 'Visitor Hall of Fame',
      text: 'Tu colección en este navegador: cada logro coloca una medalla en su peana.',
    },
  ],
};
const ROOFTOP: Floor = {
  name: "The Founder's Rooftop",
  kicker: 'Azotea secreta',
  text: ROOF_TEXT,
  status: 'Desbloqueada en este navegador',
  tech: [],
  role: '',
  shots: [],
  section: ['Bajar a recepción', () => openView(4)],
  spots: [
    { label: 'Placa del fundador', at: [-3.17, RY + 0.78, ROOF.z + 0.55], title: "The Founder's Rooftop", text: `${ROOF_TEXT}\n\nLester Gutiérrez / Founder — LSTR LAB` },
    { label: 'Escultura del sol', at: [ROOF.x + ROOF.W / 2 - 0.4, RY + 0.62, ROOF.z - 1.15], title: 'El sol dorado', text: 'El mismo sol del primer secreto de recepción, ahora al aire libre.' },
    { label: 'Telescopio', at: [ROOF.x - ROOF.W / 2 + 0.4, RY + 0.6, ROOF.z + ROOF.D / 2 - 0.45], title: 'Madrid a lo lejos', text: 'Vistas estilizadas de la ciudad. Aquí no hay nada que leer: solo descansar.' },
  ],
};
const VIEWS = [...FLOORS, RECEPTION, ROOFTOP];
// Cada planta es un módulo aparte: se descarga y se construye al pedirla (rótulo, cursor encima o ascensor), nunca al entrar.
const PLAN = [() => import('./scene/interiors/lifesim'), () => import('./scene/interiors/dota'), () => import('./scene/interiors/agentes'), () => import('./scene/interiors/lab')];
const VIEW_IDS = ['lifesim', 'dota', 'agents', 'lab', 'reception', 'rooftop'];

const NUM = ['01', '02', '03', '04', '00', 'AZ'];

export default function Hero() {
  const wrap = useRef<HTMLElement>(null);
  const labels = useRef<(HTMLButtonElement | null)[]>([]);
  const spots = useRef<(HTMLButtonElement | null)[]>([]);
  const api = useRef<{
    open: (i: number) => void;
    close: () => void;
    esc: () => void;
    focus: (s: Spot) => void;
    unfocus: () => void;
    reset: () => void;
    hover: (i: number) => void;
    mood: (m: Mood) => void;
    quality: (q: Quality | 'auto') => void;
    present: () => void;
    unpresent: () => void;
    hot: (on: boolean) => void;
    toggle: () => void;
    fp: (on: boolean) => void;
    fpAct: () => void;
    fpClose: () => void;
    fpResume: () => void;
    fpDrag: () => void;
    edge: (on: boolean) => void;
    liftGo: (i: number) => void;
    respawn: () => void;
    cards: (on: boolean) => void;
  } | null>(null);
  // Modo presentación de la mesa de LIFE//SIM: vídeo real bajo demanda, su estado y el halo al pasar por encima.
  const vidRef = useRef<HTMLVideoElement>(null);
  const [present, setPresent] = useState(false);
  const [paused, setPaused] = useState(true);
  const [vidErr, setVidErr] = useState(false);
  const [tableHot, setTableHot] = useState(false);
  const [mood, setMood] = useState<Mood>('sunset');
  const [gq, setGq] = useState<Quality | 'auto'>('auto'); // perfil gráfico elegido a mano (auto = adaptativo)
  const moodRef = useRef(mood);
  moodRef.current = mood;
  const [moodAuto, setMoodAuto] = useState(true); // sin elección guardada, el ambiente sigue la hora local
  const [moodMenu, setMoodMenu] = useState(false);
  const moodBox = useRef<HTMLDivElement>(null);
  const chooseMood = (k: Mood | 'auto') => {
    const auto = k === 'auto';
    const m = auto ? localMood() : k;
    if (auto) localStorage.removeItem('lstr:mood');
    else localStorage.setItem('lstr:mood', m);
    setMoodAuto(auto);
    setMood(m);
    setMoodMenu(false);
    api.current?.mood(m);
    track('mood_change', { mood: m, auto });
    if (m === 'night') ach.flag('night');
  };
  // Con la hora local activa, el ambiente cambia solo (con transición) al pasar de franja durante la visita.
  useEffect(() => {
    if (!moodAuto) return;
    const id = setInterval(() => {
      const m = localMood();
      if (m === moodRef.current) return;
      setMood(m);
      api.current?.mood(m);
    }, 60000);
    return () => clearInterval(id);
  }, [moodAuto]);
  useEffect(() => {
    if (!moodMenu) return;
    const out = (e: PointerEvent) => !moodBox.current?.contains(e.target as Node) && setMoodMenu(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && (e.stopPropagation(), setMoodMenu(false));
    addEventListener('pointerdown', out);
    addEventListener('keydown', esc, true);
    return () => {
      removeEventListener('pointerdown', out);
      removeEventListener('keydown', esc, true);
    };
  }, [moodMenu]);
  const [open, setOpen] = useState(-1);
  const [hover, setHover] = useState(-1);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false); // primer fotograma dibujado (el progreso detallado vive en lib/boot)
  useEffect(() => {
    if (failed) boot.fail();
  }, [failed]);
  const [load, setLoad] = useState<Record<number, number>>({}); // % de cada planta mientras se carga
  const breaks = useRef(0); // pérdidas de contexto de esta visita
  const meter = useRef<HTMLParagraphElement>(null);
  const [gen, setGen] = useState(0); // sube al recuperar el contexto WebGL: la escena se reconstruye entera
  const [focus, setFocus] = useState<Spot | null>(null);
  const focusRef = useRef(focus);
  focusRef.current = focus;
  const [hint, setHint] = useState(true); // indicación inicial: desaparece con la primera interacción
  const [intro, setIntro] = useState(false); // presentación de cámara de la primera visita en curso
  const skipIntro = useRef<(() => void) | null>(null);
  const [sheet, setSheet] = useState(false);
  const achv = useAch();
  const chosen = !!achv.unlocked.chosen;
  const [taps, setTaps] = useState(0); // clics sobre el retrato en su vista de detalle
  // Exploración en primera persona: estado del HUD, ficha abierta, preferencias y joystick táctil.
  const [fpOn, setFpOn] = useState(false);
  const [fpLvl, setFpLvl] = useState('');
  const [fpPrompt, setFpPrompt] = useState('');
  const [fpCard, setFpCard] = useState<Spot | null>(null);
  const fpCardRef = useRef(fpCard);
  fpCardRef.current = fpCard;
  const [fpHelp, setFpHelp] = useState(false);
  const [fpLocked, setFpLocked] = useState(false);
  // Sin captura del ratón: fpReady (ya a la altura de los ojos), fpErr (el navegador la rechazó), fpFree (mirar arrastrando).
  const [fpReady, setFpReady] = useState(false);
  const [fpErr, setFpErr] = useState('');
  const [fpFree, setFpFree] = useState(false);
  // Desplazamiento por bordes (estilo RTS): activado por defecto con ratón; sensibilidad 0,4–2,2.
  const [edge, setEdge] = useState({ on: true, k: 1 });
  const edgePrefs = useRef(edge);
  edgePrefs.current = edge;
  const [edgeMenu, setEdgeMenu] = useState(false);
  const setEdgeP = (p: { on?: boolean; k?: number }) => {
    const n = { ...edgePrefs.current, ...p };
    edgePrefs.current = n;
    setEdge(n);
    localStorage.setItem('lstr:edge', n.on ? '1' : '0');
    localStorage.setItem('lstr:edgek', String(n.k));
    if (p.on !== undefined) api.current?.edge(n.on);
  };
  const [touch, setTouch] = useState(false);
  const [bob, setBob] = useState(true);
  const [sens, setSens] = useState(1);
  const fpPrefs = useRef({ bob, sens });
  fpPrefs.current = { bob, sens };
  const stick = useRef({ x: 0, y: 0, run: false });
  const knob = useRef<HTMLSpanElement>(null);
  const joyId = useRef<number | null>(null);
  useEffect(() => {
    setTouch(matchMedia('(pointer: coarse)').matches);
    setBob(localStorage.getItem('lstr:bob') !== '0');
    const k = Number(localStorage.getItem('lstr:sens'));
    if (k > 0) setSens(k);
    const ek = Number(localStorage.getItem('lstr:edgek'));
    setEdge({ on: localStorage.getItem('lstr:edge') !== '0', k: ek > 0 ? ek : 1 });
  }, []);
  useEffect(() => {
    if (!fpOn) stick.current = { x: 0, y: 0, run: false };
  }, [fpOn]);
  // Panel lateral en pantallas anchas apaisadas; panel inferior desplegable en móvil y tablet vertical.
  const [wide, setWide] = useState(true);
  const wideRef = useRef(wide);
  wideRef.current = wide;
  useEffect(() => {
    document.documentElement.dataset.panel = open >= 0 ? (wide ? 'wide' : 'sheet') : '';
    return () => void delete document.documentElement.dataset.panel;
  }, [open, wide]);
  useEffect(() => {
    const mq = matchMedia('(min-width: 700px) and (orientation: landscape)');
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  useEffect(() => {
    document.documentElement.classList.add('stage');
    const sq = localStorage.getItem('lstr:q');
    if (isQ(sq)) setGq(sq);
    const saved = localStorage.getItem('lstr:mood') as Mood | null;
    const m = saved && MOOD_LABELS.some(([k]) => k === saved) ? saved : localMood();
    moodRef.current = m;
    setMood(m);
    setMoodAuto(m !== saved);
    return () => {
      document.documentElement.classList.remove('stage');
    };
  }, []);

  useEffect(() => {
    let dead = false;
    let cleanup = () => {};
    const CANCEL = new Error('cancel');
    let rendererLost = () => false; // con el contexto perdido, los errores de la construcción los resuelve la recuperación
    (async () => {
      if (SECTIONS.includes(location.hash)) return location.replace(`/portfolio/${location.hash}`);
      const [THREE, { OrbitControls }, { RoundedBoxGeometry }, { EffectComposer }, { RenderPass }, { GTAOPass }, { UnrealBloomPass }, { OutputPass }, { ShaderPass }, { mergeGeometries }, PassKit] = await loadEngine();
      boot.set('modules', 1);
      if (dead) return;
      softLights(THREE);
      const host = wrap.current!;
      // Al recargar, el contexto de la página anterior puede seguir ocupado y el navegador niega uno nuevo durante un
      // instante: se insiste antes de darlo por imposible.
      let made: T.WebGLRenderer | null = null;
      for (let k = 0; k < 4 && !made; k++) {
        try {
          const gl = boot.gl;
          boot.gl = null;
          made = new THREE.WebGLRenderer(gl && !gl.isContextLost() ? { canvas: gl.canvas, context: gl } : { antialias: true, alpha: true });
        } catch {
          await new Promise((r) => setTimeout(r, 300 * (k + 1)));
          if (dead) return;
        }
      }
      if (!made) return setFailed(true);
      const renderer = made;
      const rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      let quality = pickQuality();
      let autoQ = !new URLSearchParams(location.search).has('q') && !isQ(localStorage.getItem('lstr:q'));
      renderer.setPixelRatio(Math.min(devicePixelRatio, QUALITY[quality].dpr));
      // Tamaño definitivo desde el principio: cambiarlo con la GPU ya compilando la dejaba esperando ~0,35 s.
      let sized = '';
      const fit = () => {
        const k = [host.clientWidth, host.clientHeight, renderer.getPixelRatio()].join();
        if (k === sized) return false;
        sized = k;
        renderer.setSize(host.clientWidth, host.clientHeight, false);
        return true;
      };
      fit();
      renderer.capabilities.getMaxAnisotropy(); // se guarda: preguntarlo al subir la primera textura esperaba a la GPU
      renderer.debug.checkShaderErrors = ach.dev; // leer el registro de cada programa bloquea; solo sirve en desarrollo
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.shadowMap.autoUpdate = false; // se actualiza a 30 Hz (el sol apenas se mueve; personas y coches a 30 Hz)
      let shadowT = 0;
      // Khronos PBR Neutral: conserva tono y saturación de los materiales y comprime solo las altas luces.
      // Comparado en la misma vista: ACES quemaba a naranja suelos y reflejos; AgX lavaba el atardecer.
      renderer.toneMapping = THREE.NeutralToneMapping;
      renderer.domElement.className = 'absolute inset-0 h-full w-full touch-none';
      renderer.domElement.setAttribute('aria-hidden', 'true');
      host.prepend(renderer.domElement);
      // Pérdida del contexto WebGL (GPU reiniciada, demasiadas pestañas): se para el bucle y vuelve el velo de carga. Al
      // recuperarlo se reconstruye la escena (el mapa de entorno y los render targets no sobreviven). Si no vuelve en
      // 5 s, o se pierde tres veces, queda la alternativa HTML: nunca el fondo vacío.
      let lost = false;
      let giveUp: ReturnType<typeof setTimeout> | undefined;
      const onLost = (e: Event) => {
        e.preventDefault();
        track('render_error', { kind: 'webglcontextlost' });
        lost = true;
        setOpen(-1);
        setReady(false);
        setLoad({});
        if (++breaks.current > 2) return setFailed(true);
        boot.reopen('Recuperando la escena 3D');
        giveUp = setTimeout(() => setFailed(true), 5000);
      };
      const onRestored = () => {
        clearTimeout(giveUp);
        if (breaks.current > 2) return;
        setFailed(false);
        setHover(-1);
        boot.reopen('Recuperando la escena 3D');
        setGen((g) => g + 1);
      };
      rendererLost = () => lost;
      renderer.domElement.addEventListener('webglcontextlost', onLost);
      renderer.domElement.addEventListener('webglcontextrestored', onRestored);
      // La escena se construye por fases que devuelven el hilo al navegador entre una y otra: la interfaz, los enlaces y
      // el teclado responden desde el primer momento (antes era una sola tarea de ~1,7 s que congelaba la página).
      // Cada pausa cierra una etapa de construcción (10 aquí y 6 en el análisis de la fusión estática): es el avance real.
      const STAGES = 16;
      let stage = 0;
      const pause = async () => {
        boot.set('scene', Math.min(0.98, ++stage / STAGES));
        // El controlador solo avanza el enlace de un programa cuando se le pregunta por él.
        renderer.info.programs?.forEach((p) => (p as unknown as { isReady: () => boolean }).isReady());
        // Mensaje y no temporizador: cede el hilo igual, sin esperar a que la GPU (ocupada enlazando) pinte el velo.
        await new Promise<void>((r) => {
          const { port1, port2 } = new MessageChannel();
          port1.onmessage = () => (port1.close(), r());
          port2.postMessage(0);
        });
        if (!dead) return;
        clearTimeout(giveUp);
        renderer.domElement.removeEventListener('webglcontextlost', onLost);
        renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
        renderer.dispose();
        renderer.forceContextLoss();
        renderer.domElement.remove();
        throw CANCEL;
      };

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 1200);
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.enablePan = false;
      controls.minDistance = 6;
      controls.maxDistance = 40;
      controls.maxPolarAngle = 1.45;
      controls.minAzimuthAngle = -1.2;
      controls.maxAzimuthAngle = 1.2;


      const mats = new Map<string, T.MeshStandardMaterial>();
      const mat = (c: string) => mats.get(c) ?? mats.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: 0.62 })).get(c)!;
      const mesh = (geo: T.BufferGeometry, m: T.Material | T.Material[] | string, x: number, y: number, z: number, p: T.Object3D) => {
        const o = new THREE.Mesh(geo, typeof m === 'string' ? mat(m) : m);
        o.position.set(x, y, z);
        o.castShadow = o.receiveShadow = true;
        p.add(o);
        return o;
      };
      const box = (w: number, h: number, d: number, c: string | T.Material, x: number, z: number, p: T.Object3D, y = 0) =>
        mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(0.045, Math.min(w, h, d) * 0.22)), c, x, y + h / 2, z, p);
      const glow = (c: string, i = 1.4) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i * 2.2 });

      const kit: Kit = { THREE, RBox: RoundedBoxGeometry, M: makeMaterials(THREE, QUALITY[quality].tex), anim: [], merge: (g) => mergeGeometries(g, false) };
      // Con «ahorro de datos» activado se queda la versión procedural: ni texturas escaneadas ni avatares.
      const frugal = !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
      const files = makeLoaders(renderer);
      // Cielo HDR, sol, luz ambiente y ambientes (día, atardecer, noche).
      const atm = createAtmosphere(THREE, renderer, scene, kit.M, quality);
      atm.setMood(moodRef.current, true);
      const early = makeEarlyCompiler(THREE, renderer, scene, camera);
      // Postproceso: GTAO (solo perfil alto), bloom discreto solo para lo que emite (el umbral lo fija cada ambiente), Khronos Neutral + sRGB una sola vez en OutputPass, y gradación.
      const Q = QUALITY[quality];
      const composer = new EffectComposer(
        renderer,
        new THREE.WebGLRenderTarget(1, 1, { samples: Q.samples, type: THREE.HalfFloatType, depthTexture: Q.ao ? new THREE.DepthTexture(1, 1, THREE.FloatType) : null }),
      );
      composer.addPass(new RenderPass(scene, camera));
      // GTAO lee la profundidad que ya deja el render principal y reconstruye las normales a partir de ella:
      // antes volvía a dibujar toda la escena con un material de normales (+700 draw calls por fotograma).
      const ao = Q.ao ? new GTAOPass(scene, camera, 1, 1, { depthTexture: composer.readBuffer.depthTexture! }) : null;
      if (ao) {
        const aoRender = ao.render.bind(ao);
        ao.render = (r, w, rb, ...rest) => {
          // El composer alterna sus dos buffers: se usa la profundidad del que acaba de recibir la escena.
          const d = rb.depthTexture;
          if (d && ao.depthTexture !== d) {
            ao.depthTexture = d;
            ao.gtaoMaterial.uniforms.tDepth.value = d;
            ao.pdMaterial.uniforms.tDepth.value = d;
          }
          aoRender(r, w, rb, ...rest);
        };
        ao.updateGtaoMaterial({ radius: 0.42, distanceExponent: 1.6, thickness: 0.8, scale: 1, samples: Q.aoSamples });
        // La pasada de normales de la AO dibujaba también lo transparente que no escribe profundidad (barandillas y muros
        // de vidrio, manchas de contacto, charcos de luz) como si fuera sólido: la AO se calculaba con las normales del
        // vidrio y se aplicaba a lo que hay detrás (jardineras de las terrazas, macetas de las plantas), que se veía plano,
        // como una sombra, y cambiaba con el ángulo. Aquí esas piezas se ocultan solo durante esa pasada.
        type Vis = { _overrideVisibility: () => void; _visibilityCache: T.Object3D[] };
        const av = ao as unknown as Vis;
        const hideBase = av._overrideVisibility.bind(ao);
        av._overrideVisibility = () => {
          hideBase();
          scene.traverseVisible((o) => {
            const m = (o as T.Mesh).material as T.Material | T.Material[] | undefined;
            if (o.userData.noAO || (m && [m].flat().every((x) => (x.transparent && !x.depthWrite) || !x.colorWrite))) {
              o.visible = false;
              av._visibilityCache.push(o);
            }
          });
        };
        // A media resolución: el filtro de ruido de la propia pasada disuelve la diferencia y cuesta ~4 veces menos.
        const aoSize = ao.setSize.bind(ao);
        ao.setSize = (w, h) => aoSize(Math.ceil(w / 2), Math.ceil(h / 2));
        composer.addPass(ao);
      }
      const vol = Q.vol && ao ? makeVolumetric(THREE, PassKit, camera, atm.sun, () => ao.depthTexture ?? null) : null;
      if (vol) {
        composer.addPass(vol.pass);
        atm.setVolumetric((c, k) => vol.set(c, QUALITY[quality].vol ? k : 0));
      }
      const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.18, 0.25, 2.4);
      // Limita los picos HDR antes del bloom (máx. 8 por canal, conservando el tono) y suaviza el umbral:
      // un reflejo del sol de pocos píxeles ya no se convierte en un halo que tapa la planta entera.
      bloom.materialHighPassFilter.fragmentShader = bloom.materialHighPassFilter.fragmentShader.replace(
        'vec4 texel = texture2D( tDiffuse, vUv );',
        'vec4 texel = texture2D( tDiffuse, vUv ); texel.rgb *= min( 1.0, 8.0 / max( max( texel.r, max( texel.g, texel.b ) ), 1e-4 ) );',
      );
      bloom.materialHighPassFilter.uniforms.smoothWidth.value = 0.5;
      bloom.enabled = Q.bloom;
      composer.addPass(bloom);
      const output = new OutputPass();
      // Con sus opciones ya puestas (las fija al dibujar por primera vez), el programa definitivo también se adelanta.
      Object.assign(output, { _outputColorSpace: renderer.outputColorSpace, _toneMapping: renderer.toneMapping });
      output.material.defines = { SRGB_TRANSFER: '', NEUTRAL_TONE_MAPPING: '' };
      composer.addPass(output);
      const grade = new ShaderPass(atm.grade);
      composer.addPass(grade);
      // Postprocesado: sus programas también se enlazan en paralelo antes del primer fotograma (eran 2,3 s de bloqueo).
      const compilePost = () => {
        const s = new THREE.Scene();
        const last = new THREE.Scene(); // la última pasada va al lienzo, no a una textura: es otro programa
        const g = new THREE.PlaneGeometry(1, 1);
        g.deleteAttribute('normal'); // como el cuadro de las pasadas: el atributo forma parte de la clave del programa
        const seen = new Set<unknown>();
        const add = (v: unknown) => {
          if (Array.isArray(v)) return v.forEach(add);
          if (!(v as T.Material)?.isMaterial || seen.has(v)) return;
          seen.add(v);
          const m = new THREE.Mesh(g, v as T.Material);
          m.frustumCulled = false;
          (v === grade.material ? last : s).add(m);
        };
        composer.passes.forEach((p) => p.enabled && (Object.values(p).forEach(add), (p as unknown as { materials?: T.Material[] }).materials?.forEach(add)));
        const prev = renderer.getRenderTarget();
        renderer.setRenderTarget(composer.readBuffer);
        const done = renderer.compileAsync(s, camera);
        renderer.setRenderTarget(null);
        const screen = renderer.compileAsync(last, camera);
        renderer.setRenderTarget(prev);
        return Promise.all([done, screen]).catch(() => {});
      };
      const postReady = compilePost();
      {
        const { M } = kit;
        early([M.ando(1, 1), M.oak(1, 1), M.ground('grass', 1, 1), M.hedge, M.graphite, M.alu, M.steel, M.pv, M.ceiling, M.darkGlass, M.rail, M.curtain(), M.wash]);
      }
      await pause();
      const tree = (x: number, z: number, s: number, p: T.Object3D, y = 0) => archTree(kit, x, z, s, p, y);
      const site = buildSite(kit, scene);
      atm.on((p) => site.sign(p.sign));
      buildStreets(kit, scene);
      early();
      await pause();

      // Las plantas: cada una es un grupo que sale hacia delante.
      const anim = kit.anim;
      const glassMats: T.MeshPhysicalMaterial[] = [];
      const terraces: T.Group[] = [];
      const decks: (readonly [number, number, number])[] = [];
      const cuts: T.Group[] = [];
      const floors = FLOORS.map((_, f) => {
        const { x, z } = size(f);
        const g = new THREE.Group();
        g.position.set(x, f * FH, z);
        g.userData.floor = f;
        g.userData.z = z;
        scene.add(g);
        const shell = buildFloorShell(kit, g, f, FLOORS.length);
        glassMats.push(shell.glass);
        terraces.push(shell.terrace);
        decks.push(shell.deck);
        g.userData.shellN = g.children.length; // lo que viene después es mobiliario: lo revisa el validador
        shell.terrace.userData.shellN = shell.terrace.children.length;
        cuts.push(shell.cut);
        return g;
      });
      // Cubierta técnica del ático (se levanta como una tapa al abrirlo) y núcleo de escaleras y ascensor.
      const roof = new THREE.Group();
      scene.add(roof);
      buildRoof(kit, roof, FLOORS.length);
      const core = buildCore(kit, scene, FLOORS.length);
      early();
      await pause();

      // Utilidades: pantallas dibujadas en canvas que se refrescan solas, y personas con articulaciones.
      const screen = (w: number, h: number, draw: (c: CanvasRenderingContext2D, t: number) => void, fps = 8, to = anim) => {
        const cv = document.createElement('canvas');
        cv.width = w;
        cv.height = h;
        const c = cv.getContext('2d', { willReadFrequently: true })!;
        const tex = new THREE.CanvasTexture(cv);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        draw(c, 0);
        let last = 0;
        to.push((t) => {
          if (t - last < 1 / fps) return;
          last = t;
          draw(c, t);
          tex.needsUpdate = true;
        });
        return { tex, mat: kit.M.screen(tex) };
      };
      const panel = (w: number, h: number, m: T.Material, x: number, y: number, z: number, p: T.Object3D, ry = 0) => {
        const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
        o.position.set(x, y, z);
        o.rotation.y = ry;
        p.add(o);
        return o;
      };
      // Personajes (módulo people): mallas con esqueleto, tres niveles de detalle y vida ambiental propia.
      const crowd = makePeople(THREE, mergeGeometries, anim, () => camera, quality === 'low' ? 8 : 16, !ach.dev, files.model);
      const { person, stride } = crowd;
      await pause();

      // Interior de cada planta ya cargada (mobiliario, personas y pantallas) y su capa de detalle fino. Los crea need().
      type Floor = { body: T.Group; det: T.Group; anim: ((t: number) => void)[] };
      const bodies: (Floor | undefined)[] = [];
      let shown = -1; // última planta abierta
      let table: LifesimTable | undefined;
      const nLobby = scene.children.length; // recepción: lo que añaden buildLobby y buildReception
      const lobby = buildLobby(kit, scene, crowd);
      const mirror = quality === 'high' ? makePlanarFloor(THREE, renderer, scene, lobby.floor, SLAB) : null;
      // Recepción coleccionable y azotea secreta. Lo que cambia con los logros (medallas, placa, azotea y fachada)
      // queda fuera de la fusión de geometrías para poder mostrarlo u ocultarlo.
      const rec = buildReception(kit, scene);
      rec.medals.visible = false; // su acabado iridiscente tarda ~2 s en compilar y retenía la primera imagen
      early();
      const lobbyObjs = scene.children.slice(nLobby);
      const top = buildRooftop(kit, scene, cuts, FLOORS.length);
      early();
      rec.medals.visible = false;
      rec.hit.visible = top.hit.visible = false; // zonas de clic: no se dibujan, solo reciben el rayo
      top.set(false);
      top.group.visible = true;
      // Vida en la calle (ambientación, no personas reales): peatones por la acera, una conversación en la plaza
      // y alguien descansando en la terraza de la planta baja.
      const walkers = [person(scene, 'walker1'), person(scene, 'walker2'), person(scene, 'walker3')];
      anim.push((t) => walkers.forEach((w, i) => {
        const L = 40;
        const dir = i === 1 ? -1 : 1;
        const x = (((t * (0.5 + i * 0.07) + i * 13) % L) + L) % L - L / 2;
        w.g.position.set(dir * x, 0.05, i === 1 ? 16.1 : 7.45 + i * 0.12);
        w.g.rotation.y = (dir * Math.PI) / 2;
        stride(w, t * (6.2 + i * 0.5) + i, 0.42);
      }));
      const talk = [person(scene, 'talkA'), person(scene, 'talkB')];
      talk.forEach((q) => (q.st.arms = false));
      talk[0].arms[0].rotation.z = -0.1;
      talk[1].arms[1].rotation.z = 0.1;
      talk[0].g.position.set(2.85, 0.02, 4.7);
      talk[0].g.rotation.y = Math.PI / 2 - 0.2;
      talk[1].g.position.set(3.42, 0.02, 4.82);
      talk[1].g.rotation.y = -Math.PI / 2 - 0.2;
      talk[1].arms[0].rotation.x = -0.35;
      talk[1].elbows[0].rotation.x = -1.35;
      mesh(new THREE.CylinderGeometry(0.02, 0.016, 0.055, 10), '#f3efe6', 0.012, -0.19 * talk[1].s, 0.02, talk[1].elbows[0]); // café para llevar
      anim.push((t) => {
        talk[0].head.rotation.y = Math.sin(t * 0.7) * 0.15;
        talk[0].arms[1].rotation.x = -0.25 - Math.max(0, Math.sin(t * 1.3)) * 0.45;
        talk[0].elbows[1].rotation.x = -0.8 - Math.max(0, Math.sin(t * 1.3)) * 0.4;
        talk[1].head.rotation.x = Math.sin(t * 1.1) * 0.05;
        talk[1].head.rotation.y = Math.sin(t * 0.45 + 1) * 0.1;
      });
      await pause();
      // Validación de colocación (solo desarrollo / ?achdev): una pasada en varias fases de las animaciones.
      if (ach.dev) {
        const B = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));
        const zones: Zone[] = floors.flatMap((g, f) => {
          const { W, D } = size(f);
          const p = g.position;
          const zs: Zone[] = [];
          const ter = terraces[f];
          const up = floors[f + 1];
          if (up) {
            const [x0, x1, z1] = decks[f];
            zs.push({ name: `terraza sobre ${String(f + 1).padStart(2, '0')}`, objects: ter.children.slice(ter.userData.shellN), inside: B(p.x + x0, p.y + FH - 0.01, p.z - D / 2, p.x + x1 - 0.06, p.y + FH + 1.5, p.z + z1 - 0.06), floor: p.y + FH + 0.025, solids: [...ter.children.slice(0, ter.userData.shellN), ...up.children.slice(0, up.userData.shellN)] });
          }
          return zs;
        });
        const { x0, x1, z0, z1 } = LOBBY;
        const inLobby = (o: T.Object3D) => {
          const b = new THREE.Box3().setFromObject(o);
          const c = b.getCenter(new THREE.Vector3());
          const s = b.getSize(new THREE.Vector3());
          return c.x > x0 && c.x < x1 && c.z > z0 && c.z < z1 && c.y < LOBBY.H && s.x < (x1 - x0) * 0.8 && s.z < (z1 - z0) * 0.8; // fuera la envolvente
        };
        zones.push(
          { name: 'recepción 00', objects: lobbyObjs.filter(inLobby), inside: B(x0, 0, z0, x1, LOBBY.H - 0.2, z1), floor: SLAB },
          // A la izquierda la azotea acaba en la cara del núcleo (x = -3,2): ahí van la placa y la puerta del ascensor.
          { name: 'azotea R', objects: top.group.children.filter((o) => Math.abs(new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()).z - ROOF.z) < ROOF.D), inside: B(-3.2, RY - 0.01, ROOF.z - ROOF.D / 2 - 0.02, ROOF.x + ROOF.W / 2 + 0.02, RY + 3, ROOF.z + ROOF.D / 2 + 0.02), floor: RY },
        );
        const found = new Map<string, Issue>();
        for (const t of [0, 3, 7.5, 12]) {
          anim.forEach((a) => a(t));
          for (const i of auditPlacement(THREE, scene, zones)) found.set(i.zona + i.problema + i.objeto + i.en, i);
        }
        const list = [...found.values()];
        (window as unknown as { lstrAudit?: Issue[] }).lstrAudit = list;
        if (list.length) console.table(list);
        else console.info('[auditoría] colocación correcta en todas las plantas y terrazas');
      }
      anim.forEach((a) => a(0)); // pose inicial, también con movimiento reducido
      // Primera persona: ascensor funcional, límite del recinto y volúmenes de colisión. Se miden aquí, con todo en
      // su sitio y antes de fusionar geometrías (después ya no quedan objetos sueltos que medir).
      await pause();
      const lift = buildLift(kit, scene);
      const fence = buildBounds(kit, scene);
      early();
      const world = makeWorld(THREE);
      world.fromScene(scene, new Set<T.Object3D>([...crowd.people.map((q) => q.g), rec.hit, top.hit, top.skyline]), top.group);
      fence.forEach(world.add);
      const fpDyn: Box[] = [];
      const peoplePos: number[][] = [];
      let fp = false;
      let audio: FpAudio | null = null;
      // Lo que no se mueve se fusiona por material: de ~5900 a unos cientos de draw calls.
      const T0 = 24;
      await pause();
      await mergeStatic(THREE, (g) => mergeGeometries(g, false), scene, [scene, roof, ...floors, ...cuts, ...terraces, lobby.lid, top.group, top.skyline], anim, T0, pause);
      await pause();
      top.group.visible = false;
      // Distrito urbano: lo cercano ya está; el barrio, el skyline y la sierra se completan por etapas tras el primer fotograma.
      const city: City = buildCity(kit, scene, { quality, atm, crowd, merge: (g) => mergeGeometries(g, false) });
      // El barrio no entra en la primera imagen: se construye y compila aparte y se incorpora cuando está listo.
      scene.remove(city.root);
      let district: 'building' | 'compiling' | 'ready' = 'building';
      let cards: ReturnType<typeof makeCards> | null = null;
      const atlas = files.texture('/tex/plantas.ktx2');
      atlas.catch(() => {}); // sin tarjetas, las plantas sin cargar se ven vacías
      await pause();
      let chosenNow = false;
      let flare = 0; // destello dorado de recepción al descubrir el primer secreto
      const sync = () => {
        const u = ach.get().unlocked;
        rec.sync(u);
        chosenNow = !!u.chosen;
        top.set(chosenNow);
        core.gold(chosenNow);
        if (core.plug) core.plug.visible = !chosenNow;
        lift.setRoof(chosenNow);
        const snd = ach.get().prefs.sound;
        if (fp && snd && !audio) startAudio();
        else audio?.setOn(snd);
      };
      sync();
      const unsub = ach.subscribe(sync);
      const unUnlock = ach.onUnlock((id) => id === 'origin' && (flare = 1));
      const origin = new THREE.Object3D(); // ancla de recepción y azotea: sus puntos ya van en coordenadas de escena
      scene.add(origin);
      const anchors = [...floors, origin, origin];

      const v = new THREE.Vector3();
      // Cámara: máquina de estados exterior → entrando → interior → saliendo.
      // Una sola animación de cámara a la vez: cualquier orden nueva (otra planta, volver, Escape) parte de donde esté.
      type Phase = 'exterior' | 'entering' | 'interior' | 'leaving' | 'fp';
      let phase: Phase = 'exterior';
      let opened = -1;
      let hovered = -1;
      const LIFT = 4.5; // cuánto suben las plantas superiores y el techo de la planta abierta
      const sph = new THREE.Spherical();
      let extD = 30;
      let extFov = 34;
      // Silueta del edificio para encuadrar con medidas reales: cada planta con su terraza, la cubierta, el núcleo y la recepción.
      const hull: T.Vector3[] = [];
      const addBox = (b: T.Box3) => {
        if (b.isEmpty()) return;
        for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) hull.push(new THREE.Vector3(x, y, z));
      };
      [...floors, roof].forEach((o) => addBox(new THREE.Box3().setFromObject(o)));
      addBox(new THREE.Box3(new THREE.Vector3(CORE.x - CORE.w / 2, 0, CORE.z - CORE.d / 2), new THREE.Vector3(CORE.x + CORE.w / 2, FLOORS.length * FH + 1.8, CORE.z + CORE.d / 2)));
      addBox(new THREE.Box3(new THREE.Vector3(LOBBY.x0, 0, LOBBY.z0), new THREE.Vector3(LOBBY.x1, LOBBY.H + 0.3, LOBBY.z1 + 0.5)));
      const hullC = new THREE.Box3().setFromPoints(hull).getCenter(new THREE.Vector3());
      // Zona útil de la pantalla: lo que no tapan la barra superior, los controles inferiores, los rótulos ni el panel del proyecto.
      type Rect = { l: number; r: number; t: number; b: number };
      const usable = (m: 'out' | 'in'): Rect => {
        const w = host.clientWidth;
        const h = host.clientHeight;
        const narrow = w < 640;
        if (m === 'out') {
          const side = narrow ? 22 : Math.min(240, w * 0.16); // rótulos de las plantas a la derecha y de recepción a la izquierda
          return { l: side, r: w - side, t: 64, b: h - (narrow ? 118 : 70) };
        }
        if (wideRef.current) return { l: 16, r: w - Math.min(400, w * 0.42) - 28, t: 64, b: h - 66 };
        return { l: 10, r: w - 10, t: 62, b: h - 200 }; // panel inferior plegado
      };
      const offOf = (u: Rect) => [host.clientWidth / 2 - (u.l + u.r) / 2, host.clientHeight / 2 - (u.t + u.b) / 2];
      const probe = new THREE.PerspectiveCamera();
      const pv = new THREE.Vector3();
      const pr = new THREE.Vector3();
      const pu = new THREE.Vector3();
      // Busca la distancia a la que los puntos ocupan la fracción `fill` de la zona útil y recentra el objetivo en ella.
      const frame = (pts: T.Vector3[], az: number, polar: number, fov: number, u: Rect, fill: number, t0: T.Vector3) => {
        const w = host.clientWidth;
        const h = host.clientHeight;
        Object.assign(probe, { fov, aspect: w / h, near: 0.05, far: 400 });
        const o = offOf(u);
        probe.setViewOffset(w, h, o[0], o[1], w, h);
        probe.updateProjectionMatrix();
        const dir = new THREE.Vector3().setFromSpherical(new THREE.Spherical(1, polar, az));
        const t = t0.clone();
        const place = (d: number) => {
          probe.position.copy(t).addScaledVector(dir, d);
          probe.lookAt(t);
          probe.updateMatrixWorld();
        };
        const span = () => {
          let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
          for (const p of pts) {
            pv.copy(p).applyMatrix4(probe.matrixWorldInverse);
            if (pv.z > -0.06) return null; // detrás de la cámara o pegado a ella
            pv.copy(p).project(probe);
            const x = ((pv.x + 1) / 2) * w;
            const y = ((1 - pv.y) / 2) * h;
            [x0, x1, y0, y1] = [Math.min(x0, x), Math.max(x1, x), Math.min(y0, y), Math.max(y1, y)];
          }
          return { x0, x1, y0, y1 };
        };
        let d = 10;
        for (let it = 0; it < 4; it++) {
          let [lo, hi] = [0.3, 300];
          for (let k = 0; k < 30; k++) {
            const m = (lo + hi) / 2;
            place(m);
            const q = span();
            if (!q || Math.max((q.x1 - q.x0) / (u.r - u.l), (q.y1 - q.y0) / (u.b - u.t)) > fill) lo = m;
            else hi = m;
          }
          d = hi;
          place(d);
          const q = span();
          if (!q) break;
          const wpp = (2 * d * Math.tan(THREE.MathUtils.degToRad(fov / 2))) / h; // unidades por píxel a la distancia del objetivo
          pr.setFromMatrixColumn(probe.matrixWorld, 0);
          pu.setFromMatrixColumn(probe.matrixWorld, 1);
          t.addScaledVector(pr, ((q.x0 + q.x1) / 2 - (u.l + u.r) / 2) * wpp).addScaledVector(pu, -((q.y0 + q.y1) / 2 - (u.t + u.b) / 2) * wpp);
        }
        return { t, d, fov };
      };
      // Vista general: tres cuartos, 30° respecto a la fachada y 19° de elevación; el edificio ocupa ~86 % de la zona útil.
      const EXT = { az: 0.52, polar: 1.24 };
      const overview = () => {
        const k = frame(hull, EXT.az, EXT.polar, host.clientWidth < host.clientHeight ? 38 : 34, usable('out'), 0.86, hullC);
        extD = k.d;
        extFov = k.fov;
        return { pos: k.t.clone().addScaledVector(new THREE.Vector3().setFromSpherical(new THREE.Spherical(1, EXT.polar, EXT.az)), k.d), target: k.t, fov: k.fov };
      };
      const start = overview();
      let userMoved = false;
      // Al volver del portfolio clásico se recupera el encuadre exterior que tenía el visitante.
      let prev: { p: number[]; t: number[] } | null = null;
      try {
        prev = JSON.parse(sessionStorage.getItem('lstr:cam') ?? 'null');
      } catch {}
      // Solo si es un encuadre posible: fuera el objetivo no se desplaza, así que uno lejano (o con huecos) dejaría solo cielo.
      const sane = (a: unknown) => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite);
      if (prev && sane(prev.p) && sane(prev.t) && start.target.distanceTo(new THREE.Vector3(...prev.t)) < 4) {
        camera.position.fromArray(prev.p);
        controls.target.fromArray(prev.t);
        userMoved = true;
      } else {
        camera.position.copy(start.pos);
        controls.target.copy(start.target);
      }
      camera.fov = extFov;
      camera.updateProjectionMatrix();
      let saved: { pos: T.Vector3; target: T.Vector3 } | null = null; // encuadre exterior elegido por el visitante
      let fitD = 8;
      // Nivel 3 (objeto): encuadre de la planta al que vuelve, y centro de la planta, que el límite del objetivo siempre admite.
      let inspecting = false;
      let floorSaved: { t: T.Vector3; s: T.Spherical; fov: number } | null = null;
      let homeT: T.Vector3 | null = null;

      // Gameplay real de LIFE//SIM en la mesa digital: cuatro clips grabados del juego que se encadenan en bucle.
      // Nada se descarga hasta que el visitante abre el modo presentación; solo hay un vídeo y un decodificador.
      const CLIPS = ['gp-1-calle', 'gp-2-metro', 'gp-3-barrio', 'gp-4-noche'].map((n) => `/img/lifesim/${n}.mp4`);
      const vid = vidRef.current!;
      vid.muted = true;
      let vtex: T.VideoTexture | null = null;
      let clip = 0;
      let wantPlay = false; // el visitante quiere verlo: se reanuda solo cuando vuelve a ser visible
      let presenting = false;
      let broken = false;
      let hot = false;
      let back: { t: T.Vector3; s: T.Spherical; fov: number } | null = null;
      const startVideo = () => {
        if (!vtex) {
          vtex = new THREE.VideoTexture(vid);
          vtex.colorSpace = THREE.NoColorSpace; // el shader de la pantalla decodifica el sRGB
          vtex.minFilter = THREE.LinearFilter;
          vtex.magFilter = THREE.NearestFilter;
          vtex.generateMipmaps = false;
          vid.onplaying = () => void (table && (table.scr.map = vtex));
          vid.onplay = vid.onpause = () => setPaused(vid.paused);
          vid.onended = () => {
            clip = (clip + 1) % CLIPS.length;
            vid.src = CLIPS[clip];
            vid.play().catch(() => {});
          };
          // Si el vídeo falla, la mesa conserva el fotograma real del póster y la interfaz lo dice.
          vid.onerror = () => {
            broken = true;
            wantPlay = false;
            if (table) table.scr.map = table.poster;
            setVidErr(true);
            setPaused(true);
          };
          vid.src = CLIPS[0];
        }
        wantPlay = true;
        vid.play().catch(() => setPaused(true));
      };
      // Solo se reproduce con la planta abierta, la portada a la vista, la pestaña visible y sin el juego abierto.
      const gameOpen = () => !!document.querySelector('dialog[open] iframe');
      const syncVideo = () => {
        if (!vtex) return;
        const run = wantPlay && (opened === 0 || (fp && fpLevel === 0)) && visible && !document.hidden && !gameOpen();
        if (run && vid.paused && !broken) vid.play().catch(() => {});
        else if (!run && !vid.paused) vid.pause();
      };
      document.addEventListener('visibilitychange', syncVideo);
      // Encuadre cenital de la pantalla: perpendicular, con su borde superior arriba y entre el 85 y el 95 % del
      // ancho o del alto útil (sin las bandas de título y controles, que nunca la tapan).
      const presentKey = () => {
        const W = host.clientWidth;
        const H = host.clientHeight;
        const band = W < 640 ? 84 : 76;
        const [sw, sh] = table!.size;
        const px = Math.min((W * 0.92) / sw, (H - band * 2) / sh);
        const d = sh / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * ((sh * px) / H));
        return { t: anchors[0].localToWorld(new THREE.Vector3(...table!.at)), s: new THREE.Spherical(d, 1e-4, 0), d };
      };
      const endPresent = () => {
        presenting = false;
        controls.enableRotate = true;
        setPresent(false);
      };

      // Panel del proyecto: a la derecha en escritorio, abajo en móvil. La escena se descentra para que no lo tape.
      const offGoal = () => (presenting || fp ? [0, 0] : offOf(usable(opened < 0 ? 'out' : 'in')));
      const off = [0, 0];
      const applyOffset = (cam: T.PerspectiveCamera, o: number[]) => {
        const w = host.clientWidth;
        const h = host.clientHeight;
        if (Math.abs(o[0]) + Math.abs(o[1]) < 0.5) cam.clearViewOffset();
        else cam.setViewOffset(w, h, o[0], o[1], w, h);
      };

      const limits = (m: 'out' | 'in') => {
        // Fuera: sin atravesar el suelo ni mirar desde arriba del todo, y sin perder el edificio (objetivo fijo, distancia acotada).
        const az = opened >= 0 ? angles(opened)[0] : 0;
        const L = m === 'out' ? [extD * 0.62, extD * 1.35, 0.72, 1.38, -1.2, 1.2] : opened === 4 ? [1.6, fitD * 1.4, 0.3, 1.2, -1.45, 0.2] : [Math.min(2.2, fitD * 0.6), fitD * 1.4, 0.3, 1.15, az - 0.85, az + 1.0];
        [controls.minDistance, controls.maxDistance, controls.minPolarAngle, controls.maxPolarAngle, controls.minAzimuthAngle, controls.maxAzimuthAngle] = L;
        controls.enablePan = m === 'in';
      };
      limits('out');
      // Solo en el entorno de pruebas (?achdev): encuadre libre de la cámara para las capturas de validación.
      if (ach.dev)
        (window as unknown as { lstrCam?: (p: number[], t: number[]) => void }).lstrCam = (p, t) => {
          [controls.minDistance, controls.maxDistance, controls.minPolarAngle, controls.maxPolarAngle, controls.minAzimuthAngle, controls.maxAzimuthAngle] = [0.3, 80, 0, Math.PI, -Infinity, Infinity];
          camera.position.set(p[0], p[1], p[2]);
          controls.target.set(t[0], t[1], t[2]);
          controls.update();
        };
      // Depuración: posición mundial de cada personaje (pies) para encuadrarlo.
      if (ach.dev) (window as unknown as { lstrWho?: (v?: boolean) => unknown }).lstrWho = (v?: boolean) => (v !== undefined && crowd.people.forEach((q) => (q.g.visible = v)), Object.fromEntries(crowd.people.map((q) => [q.id, q.g.getWorldPosition(new THREE.Vector3()).toArray().map((n) => +n.toFixed(3))])));
      if (ach.dev) (window as unknown as { lstrCamInfo?: () => unknown }).lstrCamInfo = () => ({ pos: camera.position.toArray(), target: controls.target.toArray(), fov: camera.fov, fitD, extD, opened, phase, inspecting, tween: !!tween });

      // Centro de la planta y encuadre oblicuo desde arriba que la hace caber entera en la zona libre de pantalla.
      // Caja de cada vista: las cuatro plantas, la recepción (4) y la azotea (5).
      const boxOf = (i: number) => {
        if (i === 4) return { x: (LOBBY.x0 + LOBBY.x1) / 2, z: (LOBBY.z0 + LOBBY.z1) / 2, W: LOBBY.x1 - LOBBY.x0, D: LOBBY.z1 - LOBBY.z0, y: 0 };
        if (i === 5) return { ...ROOF, y: RY - 0.28 };
        const s = size(i);
        return { x: s.x, z: s.z, W: s.W, D: s.D, y: i * FH };
      };
      // Encuadre de cada vista [azimut, polar], en horizontal y en vertical, según su distribución: cada planta se mira desde donde
      // se leen sus piezas principales. La recepción, desde la izquierda y por delante: mostrador, ascensor, rótulo, retrato y espera.
      const VIEW_CAM: [number, number][][] = [
        [[0.5, 0.98], [0.3, 0.84]], // 01 LIFE//SIM: mesa digital, monitores y puestos
        [[0.42, 0.96], [0.28, 0.84]], // 02 Dota: puestos de juego, pantallas y vitrina
        [[0.5, 0.96], [0.3, 0.84]], // 03 agentes: centro de operaciones, servidores y videowall
        [[0.45, 0.96], [0.3, 0.84]], // 04 laboratorio: escritorio, prototipos y pizarras
        [[-0.78, 0.68], [-0.6, 0.6]], // 00 recepción
        [[0.5, 0.9], [0.3, 0.8]], // azotea
      ];
      const angles = (i: number) => VIEW_CAM[i][camera.aspect < 1 ? 1 : 0];
      // Posición de reposo de un punto de la vista i (las plantas pueden estar subiendo o bajando en ese momento).
      const spotPos = (i: number, at: number[]) => {
        const s = boxOf(i);
        return i < 4 ? new THREE.Vector3(s.x + at[0], s.y + at[1], s.z + at[2]) : new THREE.Vector3(at[0], at[1], at[2]);
      };
      // Nivel 2 (planta): la caja de la planta hasta la altura del mobiliario y sus puntos de interés ocupan ~92 % de la zona útil.
      const floorKey = (i: number) => {
        const s = boxOf(i);
        const [az, polar] = angles(i);
        const pts: T.Vector3[] = [];
        for (const x of [-s.W / 2, s.W / 2]) for (const y of [0.1, 1.7]) for (const z of [-s.D / 2, s.D / 2]) pts.push(new THREE.Vector3(s.x + x, s.y + y, s.z + z));
        VIEWS[i].spots.forEach((p) => p.at && pts.push(spotPos(i, p.at)));
        const k = frame(pts, az, polar, camera.aspect < 1 ? 50 : 40, usable('in'), 0.92, new THREE.Vector3(s.x, s.y + 0.8, s.z));
        return { t: k.t, s: new THREE.Spherical(k.d, polar, az), fov: k.fov };
      };
      const curKey = () => ({ t: controls.target.clone(), s: new THREE.Spherical().setFromVector3(v.copy(camera.position).sub(controls.target)), fov: camera.fov });

      type Key = { t: T.Vector3; s: T.Spherical; fov: number };
      let tween: { a: Key; b: Key; k: number; dur: number; then: () => void } | null = null;
      let endIntro: (() => void) | null = null;
      const go = (t: T.Vector3, s: T.Spherical, fov: number, dur: number, then: () => void) => {
        endIntro?.(); // otra orden durante la presentación la da por terminada: si no, «Saltar intro» se quedaba en pantalla
        const a = { t: controls.target.clone(), s: new THREE.Spherical().setFromVector3(v.copy(camera.position).sub(controls.target)), fov: camera.fov };
        const b = { t, s: s.clone(), fov };
        while (b.s.theta - a.s.theta > Math.PI) b.s.theta -= 2 * Math.PI; // gira por el lado corto
        while (a.s.theta - b.s.theta > Math.PI) b.s.theta += 2 * Math.PI;
        tween = { a, b, k: 0, dur: rm ? 0 : dur, then };
        controls.enabled = false;
        controls.autoRotate = false;
      };
      // Presentación opcional: 5 s de cámara desde lo alto hasta el encuadre de inicio. Solo en la primera visita, sin
      // movimiento reducido, sin encuadre guardado ni azotea pedida (?intro=1 la fuerza). Cualquier gesto o el botón
      // «Saltar» la terminan en medio segundo; el avance usa dt, así que dura lo mismo a 30 que a 144 fps.
      let introOn = /[?&]intro=1/.test(location.search) || (!prev && !rm && !ach.dev && !localStorage.getItem('lstr:intro') && !sessionStorage.getItem('lstr:open'));
      let introSkipped = false;
      const introSkip = () => {
        if (!introOn || !tween) return;
        introSkipped = true;
        tween.dur = 0.5 / Math.max(1e-3, 1 - tween.k);
      };
      if (introOn) {
        const endT = controls.target.clone();
        const endS = new THREE.Spherical().setFromVector3(v.copy(camera.position).sub(endT));
        camera.position.copy(endT).add(v.setFromSpherical(new THREE.Spherical(endS.radius * 1.9, endS.phi * 0.6, endS.theta - 0.95)));
        camera.lookAt(endT);
        skipIntro.current = introSkip;
        setIntro(true);
        for (const ev of ['pointerdown', 'wheel', 'keydown', 'touchstart']) addEventListener(ev, introSkip, { passive: true });
        const done = () => {
          endIntro = null;
          introOn = false;
          skipIntro.current = null;
          setIntro(false);
          for (const ev of ['pointerdown', 'wheel', 'keydown', 'touchstart']) removeEventListener(ev, introSkip);
          try {
            localStorage.setItem('lstr:intro', '1');
          } catch {}
          track('intro', { result: introSkipped ? 'skipped' : 'completed' });
        };
        go(endT, endS, camera.fov, 5, done);
        endIntro = () => {
          introSkipped = true;
          done();
        };
      }
      const lightsOf = floors.map((g) => {
        const l: T.PointLight[] = [];
        g.traverse((o) => ((o as T.PointLight).isPointLight || (o as T.SpotLight).isSpotLight) && l.push(o as T.PointLight));
        return l;
      });
      // Las luces puntuales y focos viven en un grupo siempre visible y copian cada fotograma la posición de un ancla
      // en su sitio original; si el ancla está oculta, se apagan. Así el número de luces de la escena no cambia al
      // ocultar plantas o interiores y los shaders no se recompilan (antes, 27 programas y 200-300 ms de congelación
      // al entrar por primera vez en una planta).
      const rig = new THREE.Group();
      const follow: [T.Light, T.Object3D][] = [];
      scene.traverse((o) => {
        if (!(o as T.PointLight).isPointLight && !(o as T.SpotLight).isSpotLight) return;
        const a = new THREE.Object3D();
        a.position.copy(o.position);
        o.parent!.add(a);
        follow.push([o as T.Light, a]);
      });
      follow.forEach(([l]) => rig.add(l));
      scene.add(rig);
      const syncLights = () => {
        for (const [l, a] of follow) {
          a.getWorldPosition(l.position);
          for (let o: T.Object3D | null = a; o; o = o.parent)
            if (!o.visible) {
              l.intensity = 0;
              break;
            }
        }
      };
      const lit = floors.map(() => 1); // intensidad relativa de la luz interior de cada planta
      const fc = floors.map((g) => new THREE.Box3().setFromObject(g).getCenter(new THREE.Vector3()));

      // Al cerrar la tarjeta de visita: la tarjeta vuelve al soporte y la cámara a su encuadre.
      const onContactClose = () => {
        rec.lift(false);
        if (fp) lockOn();
        if (!fp && focusRef.current?.kind === 'contact') api.current?.unfocus();
      };
      addEventListener('contact:close', onContactClose);
      let dwell: ReturnType<typeof setTimeout> | undefined;
      api.current = {
        cards: (on) => rec.lift(on),
        open: (i) => {
          track('floor_view', { view: VIEW_IDS[i] ?? String(i) });
          if (fp) {
            stopFp();
            phase = 'interior';
          }
          if (i === opened && phase !== 'leaving') return; // clics repetidos durante la transición
          if (presenting) endPresent();
          if (phase === 'exterior') saved = { pos: camera.position.clone(), target: controls.target.clone() };
          setHint(false);
          opened = i;
          void need(i); // se construye durante el vuelo de cámara
          phase = 'entering';
          inspecting = false;
          floorSaved = null;
          ach.visit(VIEW_IDS[i]);
          const k = floorKey(i);
          fitD = k.s.radius;
          homeT = k.t.clone();
          go(k.t, k.s, k.fov, 1.2, () => {
            phase = 'interior';
            limits('in');
          });
          setOpen(i);
          setFocus(null);
        },
        close: () => {
          if (fp) return leaveFp();
          if (opened < 0) return;
          if (presenting) endPresent();
          opened = -1;
          phase = 'leaving';
          inspecting = false;
          const p = saved ?? overview();
          go(p.target.clone(), new THREE.Spherical().setFromVector3(p.pos.clone().sub(p.target)), extFov, 1.2, () => {
            phase = 'exterior';
            limits('out');
          });
          setOpen(-1);
          setFocus(null);
        },
        // Volver un nivel: presentación u objeto → planta → edificio. Cada nivel recupera su encuadre anterior.
        esc: () => (fp ? void (fpCardRef.current && setFpCard(null)) : presenting ? api.current!.unpresent() : inspecting || focusRef.current ? api.current!.unfocus() : api.current!.close()),
        // Restablecer el encuadre del nivel actual.
        reset: () => {
          if (fp) return respawn();
          if (presenting) return api.current!.unpresent();
          if (inspecting) return api.current!.unfocus();
          if (opened >= 0) {
            const k = floorKey(opened);
            fitD = k.s.radius;
            homeT = k.t.clone();
            return go(k.t, k.s, k.fov, 0.8, () => limits('in'));
          }
          saved = null;
          userMoved = false;
          sessionStorage.removeItem('lstr:cam');
          const p = overview();
          go(p.target, new THREE.Spherical().setFromVector3(v.copy(p.pos).sub(p.target)), p.fov, 1.2, () => limits('out'));
        },
        // Modo presentación: la cámara sube sobre la mesa y mira la pantalla de frente; la sala se atenúa.
        present: () => {
          if (opened !== 0 || presenting || phase !== 'interior') return;
          if (!table) return void need(0).then(() => table && api.current?.present()); // aún cargando: se abre al terminar
          presenting = true;
          ach.flag('present:lifesim');
          back = inspecting && floorSaved ? floorSaved : curKey();
          inspecting = false;
          api.current!.hot(false);
          setPresent(true);
          setFocus(null);
          startVideo();
          const k = presentKey();
          go(k.t, k.s, camera.fov, 0.9, () => {
            controls.enableRotate = controls.enablePan = false;
            // Solo acercar (para ver el pixel art) sin girar: la pantalla sigue de frente.
            [controls.minDistance, controls.maxDistance, controls.minPolarAngle, controls.maxPolarAngle] = [k.d * 0.45, k.d * 1.02, 0, 0.001];
          });
        },
        unpresent: () => {
          if (!presenting) return;
          endPresent();
          const b = back ?? floorKey(0);
          go(b.t, b.s, b.fov, 0.7, () => limits('in'));
        },
        hot: (on) => {
          hot = on && !presenting;
          setTableHot(hot);
          renderer.domElement.style.cursor = hot ? 'pointer' : '';
        },
        toggle: () => {
          if (!vid.paused) {
            wantPlay = false;
            vid.pause();
          } else startVideo();
        },
        // Nivel 3 (objeto): la cámara se acerca y mira la cara principal del objeto desde su punto de observación.
        focus: (sp) => {
          if (phase !== 'interior' || presenting || !sp.at) return;
          if (!inspecting) floorSaved = curKey();
          inspecting = true;
          const t = spotPos(opened, sp.at);
          const s = sp.n ? new THREE.Spherical().setFromVector3(v.set(sp.n[0], sp.n[1] + 0.42, sp.n[2])) : curKey().s;
          if (!sp.n) s.phi = Math.min(Math.max(s.phi, 0.6), 0.95);
          s.radius = sp.r ?? 1.7;
          go(t, s, camera.fov, 0.7, () => {
            // Girar un poco alrededor del objeto y acercarse, sin pasar al otro lado de la pared.
            [controls.minDistance, controls.maxDistance, controls.minPolarAngle, controls.maxPolarAngle, controls.minAzimuthAngle, controls.maxAzimuthAngle] = [0.5, s.radius * 1.8, 0.15, 1.4, s.theta - 0.75, s.theta + 0.75];
            controls.enablePan = false;
          });
        },
        unfocus: () => {
          setFocus(null);
          if (!inspecting) return;
          inspecting = false;
          const b = floorSaved ?? floorKey(opened);
          go(b.t, b.s, b.fov, 0.7, () => limits('in'));
        },
        hover: (i) => {
          hovered = i;
          setHover(i);
          clearTimeout(dwell);
          if (i >= 0) dwell = setTimeout(() => !dead && void need(i), 120); // pasar de largo no descarga nada
        },
        mood: (m) => {
          atm.setMood(m);
          if (cityDone) atm.bake(syncLights);
        },
        quality: (q) => setManual(q),
        fp: (on) => (on ? enterFp() : fp && leaveFp()),
        fpAct: () => act(),
        fpClose: () => {
          setFpCard(null);
          lockOn();
        },
        fpResume: () => {
          setFpErr('');
          lockOn();
        },
        // Alternativa si el navegador no deja capturar el ratón: mirar arrastrando y clic para interactuar.
        fpDrag: () => {
          free = true;
          setFpFree(true);
          setFpErr('');
        },
        // Con bordes activos el cursor queda siempre visible: sin captura. Al desactivarlos se vuelve a capturar.
        edge: (on) => {
          edgeV.set(0, 0);
          setFpErr('');
          if (on && document.pointerLockElement) document.exitPointerLock();
          else if (!on) lockOn();
        },
        liftGo: (i) => {
          lift.call(i);
          setFpCard(null);
          lockOn();
        },
        respawn: () => respawn(),
      };
      // En el interior el punto de mira no sale de la planta: así la cámara no atraviesa muros ni el núcleo.
      const clampTarget = (t: T.Vector3) => {
        const s = boxOf(opened);
        const m = opened >= 4 ? [0.3, 0.3, 0.35, 0.3] : [1.2, 0.6, 0.9, 0.4];
        const h = homeT ?? t;
        return t.set(
          Math.min(Math.max(t.x, Math.min(h.x, s.x - s.W / 2 + m[0])), Math.max(h.x, s.x + s.W / 2 - m[1])),
          Math.min(Math.max(t.y, Math.min(h.y, s.y + 0.35)), Math.max(h.y, s.y + 1.1)),
          Math.min(Math.max(t.z, Math.min(h.z, s.z - s.D / 2 + m[2])), Math.max(h.z, s.z + s.D / 2 - m[3])),
        );
      };
      openView = (i) => (i !== 5 || chosenNow) && api.current?.open(i);
      // Azotea pedida desde el portfolio clásico (cinemática del logro final).
      if (sessionStorage.getItem('lstr:open') === '5') {
        sessionStorage.removeItem('lstr:open');
        openView(5);
      }
      const onRooftop = () => openView(5);
      addEventListener('lesterlab:rooftop', onRooftop);

      // ---------- Exploración en primera persona ----------
      // Caminar de verdad por el edificio: cápsula con colisiones (./scene/walk), ascensor, puertas automáticas,
      // interacción con lo que hay delante y sonido espacial. La cámara de maqueta queda parada mientras tanto.
      const walker = makeWalker(world, { roofOn: () => chosenNow, dyn: fpDyn, dynGround: lift.dynGround, people: () => peoplePos });
      const keys = new Set<string>();
      const look = [0, 0];
      const inp: Input = { fx: 0, fz: 0, run: false, lookX: 0, lookY: 0 };
      let fpLevel = -2;
      let zoom = false;
      let wasOut = false;
      let inDist = 0;
      let tens = 0;
      let trips = 0;
      let tripBase = 0;
      let stepAcc = 0;
      let pickT = 0;
      let pplT = 0;
      let doorWas = 0;
      let promptNow = '';
      let drag: { id: number; x: number; y: number; d: number } | null = null;
      const coarse = matchMedia('(pointer: coarse)').matches;
      let free = !coarse && !('requestPointerLock' in Element.prototype);
      const edgeOn = () => !coarse && edgePrefs.current.on;
      // Sin captura del ratón: navegador sin Pointer Lock, alternativa elegida o desplazamiento por bordes activo.
      const freeNow = () => free || edgeOn();
      // Con ratón y sin captura (Esc, ficha cerrada con teclado, otra ventana) la exploración queda en pausa.
      const paused = () => !coarse && !freeNow() && !fpCardRef.current && document.pointerLockElement !== renderer.domElement;

      // ---------- Desplazamiento por bordes (RTS) ----------
      // El cursor a menos de 35 px de un borde del lienzo 3D desplaza la vista; la intensidad crece hacia el borde
      // y la velocidad se suaviza con deltaTime. Solo cuenta si el puntero está sobre el lienzo, no sobre la interfaz.
      const EDGE = 35;
      const edgeM = { x: 0, y: 0, on: false };
      const edgeV = new THREE.Vector2();
      const edgeW = new THREE.Vector2();
      const edgeF = new THREE.Vector3();
      const edgeD = new THREE.Vector3();
      const onEdgeMove = (e: PointerEvent) => {
        if (e.pointerType !== 'mouse') return;
        edgeM.on = e.target === renderer.domElement;
        edgeM.x = e.clientX;
        edgeM.y = e.clientY;
      };
      const onEdgeOut = (e: MouseEvent) => {
        if (!e.relatedTarget) edgeM.on = false;
      };
      const edgeOff = () => (edgeM.on = false);
      const edgeWant = (o: T.Vector2) => {
        o.set(0, 0);
        if (!edgeM.on || !edgeOn() || document.querySelector('dialog[open]')) return o;
        const r = renderer.domElement.getBoundingClientRect();
        // Con la ficha del proyecto abierta a la derecha, el borde derecho útil es el de la ficha.
        const b = document.querySelector('[data-edge-bound]')?.getBoundingClientRect();
        const right = b && b.width > 0 && b.left > r.left + r.width / 2 && b.top < r.top + r.height / 2 ? Math.min(r.right, b.left) : r.right;
        const f = (d: number) => {
          const t = Math.min(1, Math.max(0, 1 - d / EDGE));
          return t * t * (3 - 2 * t);
        };
        o.set(f(right - edgeM.x) - f(edgeM.x - r.left), f(edgeM.y - r.top) - f(r.bottom - edgeM.y));
        if (o.lengthSq() > 1) o.normalize(); // esquinas: diagonal normalizada
        return o;
      };
      // Aceleración y frenada suaves, independientes de los FPS. x: derecha, y: delante.
      const edgeStep = (dt: number, allow: boolean) => {
        // Fuera de las zonas frena de forma progresiva; si algo lo bloquea (transición, ficha, proyecto) se detiene en el acto.
        if (!allow) return edgeV.set(0, 0);
        edgeV.lerp(edgeWant(edgeW), 1 - Math.exp(-dt * 6));
        if (edgeV.lengthSq() < 1e-6) edgeV.set(0, 0);
        return edgeV;
      };
      const ent = lobby.entry;
      const flagged = (pre: string) => ach.get().facts.flags.filter((x) => x.startsWith(pre)).length;
      const lvlName = (l: number) => (l < 0 ? 'Exterior' : `${l === 5 ? 'R' : NUM[l]} — ${VIEWS[l].name}`);
      const levelOf = (p: { x: number; y: number; z: number }) => {
        if (lift.inCab(p.x, p.y, p.z)) return STOPS[lift.L.s].view;
        if (p.x > -3.42 && p.x < -3.0 && Math.abs(p.z - LIFT_Z) < 0.36) return fpLevel; // en el umbral del ascensor
        if (p.y > RY - 0.3) return 5;
        const f = Math.floor((p.y + 0.3) / FH);
        if (f >= 0 && f < FLOORS.length && p.x > -3.25) {
          const s = size(f);
          if (Math.abs(p.z - s.z) < s.D / 2 && p.x < s.x + s.W / 2) return f;
        }
        if (p.x > LOBBY.x0 && p.x < LOBBY.x1 && p.z > LOBBY.z0 - 0.3 && p.z < LOBBY.z1 && p.y < 1) return 4;
        return -1;
      };
      // Punto de aparición seguro de cada vista: delante de la entrada, en recepción o junto al ascensor de cada planta.
      const spawnOf = (i: number): [number, number, number, number] =>
        i < 0 ? [ent.cx, 0.05, LOBBY.z1 + 1.45, 0] : i === 4 ? [-4.0, SLAB + 0.03, 1.6, 0] : i === 5 ? [-2.6, RY, LIFT_Z, -Math.PI / 2] : [-2.72, i * FH + 0.17, LIFT_Z, -Math.PI / 2];

      // Objetos con los que se puede interactuar: solo acciones que existen (fichas reales, CV, vídeo, ascensor).
      type It = { p: T.Vector3; r: number; label: () => string; act: () => void; on?: () => boolean };
      const its: It[] = [];
      const lc = (t: string) => (t[1] && t[1] === t[1].toLowerCase() ? t[0].toLowerCase() + t.slice(1) : t);
      const openCard = (sp: Spot) => {
        if (sp.id) ach.inspect(sp.id);
        setTaps(0);
        setFpCard(sp);
        keys.clear();
        if (document.pointerLockElement) document.exitPointerLock();
      };
      VIEWS.forEach((fl, i) =>
        fl.spots.forEach((sp) => {
          if (!sp.at) return;
          const p = spotPos(i, sp.at);
          if (sp.kind === 'gameplay')
            its.push({
              p,
              r: 0.4,
              label: () => (vtex && !vid.paused ? 'Pausar gameplay' : 'Observar gameplay'),
              act: () => {
                ach.inspect(sp.id!);
                ach.flag('present:lifesim');
                if (vtex && !vid.paused) {
                  wantPlay = false;
                  vid.pause();
                } else startVideo();
              },
            });
          else if (sp.kind === 'contact')
            its.push({
              p,
              r: 0.16,
              label: () => 'Ver mis contactos',
              act: () => {
                ach.inspect(sp.id!);
                keys.clear();
                if (document.pointerLockElement) document.exitPointerLock();
                rec.lift(true);
                const c = camera.position;
                const [dx, dy, dz] = [p.x - c.x, p.y - c.y, p.z - c.z];
                const [y0, p0] = [walker.s.yaw, walker.s.pitch];
                const dYaw = ((((Math.atan2(-dx, -dz) - y0) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
                const p1 = Math.atan2(dy, Math.hypot(dx, dz));
                const t0 = performance.now();
                const turn = () => {
                  const k = Math.min(1, (performance.now() - t0) / 450);
                  const e = k * (2 - k);
                  walker.s.yaw = y0 + dYaw * e;
                  walker.s.pitch = p0 + (p1 - p0) * e;
                  if (k < 1) requestAnimationFrame(turn);
                };
                turn();
                setTimeout(openContactCard, 520);
              },
            });
          else its.push({ p, r: sp.kind === 'cabinet' ? 0.4 : 0.22, on: i === 5 ? () => chosenNow : undefined, label: () => (sp.kind === 'portrait' ? 'Examinar retrato' : sp.kind === 'cabinet' ? 'Examinar trofeos' : `Examinar ${lc(sp.label)}`), act: () => openCard(sp) });
        }),
      );
      const hostQ = crowd.people.find((q) => q.id === 'host');
      if (hostQ) its.push({ p: hostQ.g.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 1.0, 0)), r: 0.22, label: () => 'Hablar con recepción', act: () => openCard({ label: 'Recepción', title: 'Recepción · LSTR LAB', text: RECEPTION.text, actions: [['Descargar CV', downloadCv], ['Contacto ↗', goTo('#contacto')]] }) });
      its.push({ p: lobby.pc.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.17, 0)), r: 0.16, label: () => 'Abrir ordenador', act: () => openCard({ label: 'Ordenador', title: 'Ordenador de recepción', text: 'Contacto y currículum de Lester Gutiérrez. El código de los proyectos está en GitHub.', actions: [['Descargar CV', downloadCv], ['Contacto ↗', goTo('#contacto')], ['GitHub ↗', () => window.open(GH, '_blank', 'noopener')]] }) });
      its.push({ p: new THREE.Vector3((LOBBY.x0 + LOBBY.x1) / 2 - 0.02, SLAB + 1.88, LOBBY.z0 + 0.04), r: 0.4, label: () => 'Examinar logotipo', act: () => openCard({ label: 'LSTR LAB', title: 'LSTR LAB · Game Development & AI', text: 'Diseño mundos virtuales, desarrollo videojuegos y exploro nuevas formas de crear con inteligencia artificial.\nMadrid — Est. 2026.' }) });
      its.push({ p: spotPos(2, [0.55, 0.9, -0.6]), r: 0.3, label: () => 'Consultar agentes', act: () => openCard({ kind: 'agents', label: 'Agentes', title: 'El equipo de agentes', text: FLOORS[2].text }) });
      its.push({ p: new THREE.Vector3(3.9, 1.27, 5.9), r: 0.75, label: () => 'Examinar escultura', act: () => openCard({ label: 'Escultura', title: 'Sol geométrico', text: 'Bronce sobre pedestal de granito. Doce rayos alrededor de un disco hexagonal: el mismo sol que acompaña al retrato del fundador en recepción.' }) });
      its.push({ p: new THREE.Vector3(-8.3, 1.25, 5.3), r: 0.55, label: () => 'Examinar monolito', act: () => openCard({ label: 'LSTR LAB', title: 'LSTR LAB · Sede', text: 'Estudio de juegos de simulación y agentes de IA. Cinco plantas: recepción, LIFE//SIM, Dota 2 Career Sim, el equipo de agentes y el laboratorio.' }) });
      lift.landings.forEach((ld) => its.push({ p: ld.call, r: 0.1, on: () => ld.stop !== 5 || chosenNow, label: () => 'Llamar ascensor', act: () => lift.call(ld.stop) }));
      const panelIt: It = { p: new THREE.Vector3(), r: 0.14, on: () => lift.inCab(walker.p.x, walker.p.y, walker.p.z), label: () => 'Usar botonera', act: () => openCard({ kind: 'lift', label: 'Ascensor', title: 'Ascensor · LSTR LAB' }) };
      its.push(panelIt);
      let target: It | null = null;
      // Rayo desde el centro de la pantalla: esfera de cada objeto, a escala humana y sin atravesar paredes ni vidrio.
      const fray = new THREE.Ray();
      const sph2 = new THREE.Sphere();
      const hitP = new THREE.Vector3();
      const pick = () => {
        camera.getWorldDirection(fray.direction);
        fray.origin.copy(camera.position);
        let best: It | null = null;
        let bt = FP.reach;
        for (const it of its) {
          if (it.on && !it.on()) continue;
          if (it.p.distanceToSquared(fray.origin) > (FP.reach + it.r) ** 2) continue;
          if (!fray.intersectSphere(sph2.set(it.p, it.r), hitP)) continue;
          const t = hitP.distanceTo(fray.origin);
          if (t < bt && !world.blocked(fray.origin, it.p, it.r + 0.12, chosenNow)) (best = it), (bt = t);
        }
        return best;
      };
      const act = () => {
        if (fp && !tween && !fpCardRef.current && !paused() && target) target.act();
      };
      // Si la captura no llega (el navegador la bloquea, p. ej. justo después de Esc), se avisa y se ofrece mirar arrastrando.
      const lockFail = () =>
        setTimeout(() => {
          if (fp && !freeNow() && !fpCardRef.current && document.pointerLockElement !== renderer.domElement) setFpErr('El navegador no ha permitido capturar el ratón. Espera un instante y vuelve a intentarlo, o mira arrastrando.');
        }, 300);
      // Captura del ratón, solo desde un gesto del visitante. Pide movimiento sin aceleración del sistema; si no existe, el normal.
      const lockOn = () => {
        if (coarse || freeNow() || !fp || document.pointerLockElement) return;
        const ua = (navigator as Navigator & { userActivation?: { isActive: boolean } }).userActivation;
        if (ua && !ua.isActive) return;
        const el = renderer.domElement;
        const req = (o?: object) => (el.requestPointerLock as (o?: object) => Promise<void> | undefined).call(el, o);
        try {
          req({ unadjustedMovement: true })?.catch?.((e: DOMException) => {
            if (e?.name !== 'NotSupportedError') return lockFail();
            try {
              req()?.catch?.(lockFail);
            } catch {
              lockFail();
            }
          });
        } catch {
          try {
            req();
          } catch {
            lockFail();
          }
        }
      };
      const p3 = (q: T.Vector3) => q.toArray() as [number, number, number];
      const startAudio = () => {
        if (!ach.get().prefs.sound) return;
        audio ??= makeFpAudio({
          servers: p3(spotPos(2, [-2.25, 1.0, -1.48])),
          fans: p3(spotPos(1, FLOORS[1].spots.find((x) => x.label === 'Puesto de juego')?.at ?? [0, 0.8, 0])),
          keys: [-1.65, -0.45, 0.75].map((x) => p3(spotPos(0, [x, 0.92, -1.8]))),
        });
        audio.start();
        audio.setOn(true);
      };
      const liftEv = (e: string, at: T.Vector3) => {
        if (e === 'open' || e === 'close') audio?.door(at);
        else if (e === 'ding') audio?.ding(at);
      };
      const fwdOf = (o: T.Vector3) => o.set(-Math.sin(walker.s.yaw) * Math.cos(walker.s.pitch), Math.sin(walker.s.pitch), -Math.cos(walker.s.yaw) * Math.cos(walker.s.pitch));
      // Entrar: el visitante aparece en un punto libre y la cámara baja hasta sus ojos en un plano de transición.
      const enterFp = () => {
        if (fp) return;
        if (presenting) endPresent();
        const from = opened;
        if (phase === 'exterior') saved = { pos: camera.position.clone(), target: controls.target.clone() };
        setHint(false);
        setFocus(null);
        setFpErr('');
        setFpFree(free);
        inspecting = false;
        floorSaved = null;
        opened = -1;
        setOpen(-1);
        hovered = -1;
        setHover(-1);
        track('fp_start', { from: from ?? 'exterior' });
        fp = true;
        phase = 'fp';
        zoom = false;
        fpLevel = -2;
        wasOut = from < 0;
        tens = flagged('fp:m:');
        inDist = tens * 10;
        tripBase = flagged('fp:trip:');
        trips = lift.L.trips;
        const [x, y, z, yaw] = spawnOf(from);
        walker.place(x, y, z, yaw);
        const eye = new THREE.Vector3(walker.p.x, walker.s.eye, walker.p.z);
        const t = eye.clone().add(fwdOf(new THREE.Vector3()).multiplyScalar(0.6));
        camera.near = 0.04;
        go(t, new THREE.Spherical().setFromVector3(eye.sub(t)), FP.fov, 1.5, () => {
          controls.enabled = false;
          look[0] = look[1] = 0;
          setFpReady(true);
        });
        setFpOn(true);
        startAudio();
        lockOn();
      };
      const stopFp = () => {
        if (!fp) return;
        fp = false;
        zoom = false;
        keys.clear();
        drag = null;
        if (document.pointerLockElement) document.exitPointerLock();
        camera.near = 0.1;
        camera.updateProjectionMatrix();
        controls.target.copy(camera.position).add(camera.getWorldDirection(v));
        controls.enabled = true;
        ent.player = 0;
        target = null;
        promptNow = '';
        setFpOn(false);
        setFpReady(false);
        setFpErr('');
        setFpCard(null);
        setFpPrompt('');
        setFpHelp(false);
        audio?.suspend();
      };
      // Salir: a la vista arquitectónica de la planta donde está el visitante, o al exterior si está fuera.
      const leaveFp = () => {
        const l = fpLevel;
        stopFp();
        if (l >= 0) {
          phase = 'interior';
          api.current!.open(l);
        } else {
          phase = 'leaving';
          const p = saved ?? overview();
          go(p.target.clone(), new THREE.Spherical().setFromVector3(p.pos.clone().sub(p.target)), extFov, 1.3, () => {
            phase = 'exterior';
            limits('out');
          });
        }
      };
      const respawn = () => {
        if (!fp || tween || (lift.L.mode === 'moving' && lift.inCab(walker.p.x, walker.p.y, walker.p.z))) return;
        const [x, y, z, yaw] = spawnOf(fpLevel < -1 ? -1 : fpLevel);
        walker.place(x, y, z, yaw);
      };
      // Teclado (solo con el foco fuera de campos de texto y sin ficha abierta) y ratón con Pointer Lock o arrastre.
      const typing = (e: Event) => {
        const el = e.target as HTMLElement | null;
        return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
      };
      const onKey = (e: KeyboardEvent) => {
        if (typing(e) || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
        if (!fp) {
          if (e.code === 'KeyV' && !e.repeat && !tween && (phase === 'exterior' || phase === 'interior')) enterFp();
          return;
        }
        if (fpCardRef.current) return;
        keys.add(e.code);
        if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
        if (e.repeat) return;
        if (e.code === 'KeyE') act();
        else if (e.code === 'KeyF') zoom = !zoom;
        else if (e.code === 'KeyV') leaveFp();
        else if (e.code === 'KeyR') respawn();
        else if (e.code === 'KeyH') setFpHelp((h) => !h);
      };
      const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);
      const onBlur = () => keys.clear();
      const onLock = () => {
        const on = document.pointerLockElement === renderer.domElement;
        setFpLocked(on);
        if (on) setFpErr('');
        else {
          keys.clear();
          look[0] = look[1] = 0;
        }
      };
      const onLockErr = () => fp && lockFail();
      const onMouse = (e: MouseEvent) => {
        // Descarta los saltos espurios que algunos navegadores emiten al capturar o al cambiar de ventana.
        if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
        if (fp && document.pointerLockElement === renderer.domElement) {
          look[0] += e.movementX;
          look[1] += e.movementY;
        }
      };
      const fpDown = (e: PointerEvent) => {
        if (!fp || tween || fpCardRef.current) return;
        if (document.pointerLockElement === renderer.domElement) {
          if (e.button === 0) act();
          return;
        }
        if (e.pointerType === 'mouse' && !freeNow()) return lockOn();
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY, d: 0 };
      };
      const fpMove = (e: PointerEvent) => {
        if (!drag || e.pointerId !== drag.id || document.pointerLockElement) return;
        const k = e.pointerType === 'touch' ? 1.5 : 1;
        look[0] += (e.clientX - drag.x) * k;
        look[1] += (e.clientY - drag.y) * k;
        drag.d += Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y);
        drag.x = e.clientX;
        drag.y = e.clientY;
      };
      const fpUp = (e: PointerEvent) => {
        if (drag?.id !== e.pointerId) return;
        if (freeNow() && e.pointerType === 'mouse' && drag.d < 6) act();
        drag = null;
      };
      addEventListener('keydown', onKey);
      addEventListener('keyup', onKeyUp);
      addEventListener('blur', onBlur);
      document.addEventListener('pointerlockchange', onLock);
      document.addEventListener('pointerlockerror', onLockErr);
      addEventListener('pointermove', onEdgeMove);
      document.addEventListener('mouseout', onEdgeOut);
      addEventListener('blur', edgeOff);
      document.addEventListener('mousemove', onMouse);
      renderer.domElement.addEventListener('pointerdown', fpDown);
      addEventListener('pointermove', fpMove);
      addEventListener('pointerup', fpUp);
      addEventListener('pointercancel', fpUp);

      // Un paso del visitante: entrada, ascensor, puertas, colisiones, cámara, sonido, logros y objeto apuntado.
      const v3 = new THREE.Vector3();
      const fpStep = (dt: number) => {
        const card = !!fpCardRef.current;
        const has = (c: string) => keys.has(c);
        const st = stick.current;
        const halt = paused();
        inp.fz = (has('KeyW') || has('ArrowUp') ? 1 : 0) - (has('KeyS') || has('ArrowDown') ? 1 : 0) - st.y;
        inp.fx = (has('KeyD') || has('ArrowRight') ? 1 : 0) - (has('KeyA') || has('ArrowLeft') ? 1 : 0) + st.x;
        inp.run = has('ShiftLeft') || has('ShiftRight') || st.run;
        if (halt) inp.fx = inp.fz = 0;
        // Bordes: el visitante se desplaza (lateral/delante) con las mismas colisiones que con WASD.
        const ev = edgeStep(dt, !card && !halt);
        if (ev.x || ev.y) {
          const k = edgePrefs.current.k;
          inp.fx = Math.max(-1, Math.min(1, inp.fx + ev.x * k));
          inp.fz = Math.max(-1, Math.min(1, inp.fz + ev.y * k));
        }
        inp.lookX = card || halt ? 0 : look[0];
        inp.lookY = card || halt ? 0 : look[1];
        look[0] = look[1] = 0;
        const lr = lift.update(dt, walker.p, liftEv);
        walker.s.ride = lr.riding;
        // Puertas de cristal de la entrada: se abren al acercarse y siguen abiertas mientras haya alguien en el umbral.
        const near = walker.p.y < 0.8 && Math.abs(walker.p.z - ent.z) < 0.9 && Math.abs(walker.p.x - ent.cx) < ent.gap + 0.45;
        ent.player += ((near ? 1 : 0) - ent.player) * (1 - Math.exp(-dt * 3.5));
        ent.set(Math.max(ent.visitor, ent.player));
        if (ent.player > 0.06 && doorWas <= 0.06) audio?.door(v3.set(ent.cx, 0.9, ent.z));
        doorWas = ent.player;
        fpDyn.length = 0;
        fpDyn.push(...lift.dyn);
        for (const L of ent.leaves) fpDyn.push({ x0: L.position.x - ent.gap / 2, x1: L.position.x + ent.gap / 2, y0: SLAB, y1: SLAB + 1.5, z0: ent.z - 0.05, z1: ent.z - 0.01, wall: true });
        if ((pplT -= dt) <= 0) {
          pplT = 0.2;
          peoplePos.length = 0;
          for (const q of crowd.people) {
            if (!q.g.visible) continue;
            q.g.getWorldPosition(v3);
            if (Math.abs(v3.x - walker.p.x) < 2.5 && Math.abs(v3.z - walker.p.z) < 2.5 && Math.abs(v3.y - walker.p.y) < 1) peoplePos.push([v3.x, v3.y, v3.z]);
          }
        }
        const sens = 0.0022 * fpPrefs.current.sens * (zoom ? 0.35 : 1) * (coarse ? 1.4 : 1);
        const moved = walker.step(dt, inp, sens, card || zoom);
        if (walker.p.y < -3) walker.place(...spawnOf(-1));
        else if (walker.s.stuck > 1) walker.place(walker.p.x, walker.p.y, walker.p.z, walker.s.yaw);
        // Cámara a la altura de los ojos, con un balanceo casi imperceptible al andar (desactivable en Controles).
        const bobOn = fpPrefs.current.bob && !rm && lr.riding === null;
        const sp = Math.min(1, walker.s.speed / FP.walk);
        if (bobOn && sp > 0.1) walker.s.bob += dt * (6 + 3 * sp);
        camera.position.set(walker.p.x, walker.s.eye + (bobOn ? Math.sin(walker.s.bob * 2) * 0.005 * sp : 0), walker.p.z);
        camera.rotation.set(walker.s.pitch, walker.s.yaw, 0, 'YXZ');
        const fov = zoom ? 30 : FP.fov;
        if (Math.abs(camera.fov - fov) > 0.05) {
          camera.fov += (fov - camera.fov) * (1 - Math.exp(-dt * 10));
          camera.updateProjectionMatrix();
        }
        const lvl = levelOf(walker.p);
        const inCab = lift.inCab(walker.p.x, walker.p.y, walker.p.z);
        stepAcc += moved;
        if (stepAcc > 0.42) {
          stepAcc = 0;
          audio?.step(inCab ? 'metal' : lvl === 5 ? 'deck' : lvl >= 0 && lvl < 4 ? 'wood' : 'stone');
        }
        if (lift.L.target >= 1) void need(lift.L.target - 1);
        if (lvl !== fpLevel) {
          void need(lvl);
          if (lvl === 4 && wasOut) ach.flag('fp:door');
          if (lvl >= 0) {
            ach.flag(`fp:lvl:${VIEW_IDS[lvl]}`);
            ach.visit(VIEW_IDS[lvl]);
          }
          wasOut = lvl < 0;
          fpLevel = lvl;
          setFpLvl(lvlName(lvl));
        }
        if (lvl >= 0) {
          inDist += moved * 1.75;
          const n = Math.min(10, Math.floor(inDist / 10));
          while (tens < n) ach.flag(`fp:m:${++tens * 10}`);
        }
        if (lift.L.trips !== trips) {
          trips = lift.L.trips;
          const n = tripBase + trips;
          if (n <= 5) ach.flag(`fp:trip:${n}`);
        }
        panelIt.p.set(lift.panelAt.x, lift.L.y + 0.72, lift.panelAt.z);
        if ((pickT -= dt) <= 0) {
          pickT = 0.1;
          target = card ? null : pick();
          const pr = zoom ? 'F|Dejar de inspeccionar' : target ? `E|${target.label()}` : '';
          if (pr !== promptNow) {
            promptNow = pr;
            setFpPrompt(pr);
          }
        }
        audio?.update(camera, dt, { inside: lvl >= 0 || inCab, lift: inCab && lift.L.mode === 'moving', floor: lvl, cars: city.near(camera.position.x, camera.position.z) });
      };
      // Solo pruebas (?achdev): acceso al visitante, al ascensor y a las colisiones.
      if (ach.dev) (window as unknown as { lstrFp?: unknown }).lstrFp = { mood: (m: Mood) => (atm.setMood(m, true), atm.bake(syncLights)), renderer, scene, city, atm, walker, lift, world, keys, look, enter: enterFp, leave: leaveFp, act, respawn, level: () => fpLevel, target: () => target?.label() ?? null, ent, its: () => its.map((i) => [i.label(), ...i.p.toArray().map((n) => +n.toFixed(2))]), cam: () => camera.position.toArray(), blocked: (a: number[], b: number[], r: number) => world.blocked(new THREE.Vector3(...a), new THREE.Vector3(...b), r, chosenNow) };

      // Movimiento ambiental: un vaivén lentísimo fuera, que se para en cuanto tocas la escena.
      let idle = 0;
      let sway = 1;
      // Giro manual acumulado (logro ARQUITECTO): solo cuenta mientras el visitante arrastra, nunca el vaivén.
      let dragging = false;
      let lastAz = 0;
      let acc = 0;
      controls.addEventListener('start', () => {
        idle = -1;
        setHint(false);
        if (phase === 'exterior') userMoved = true;
        dragging = true;
        lastAz = controls.getAzimuthalAngle();
      });
      controls.addEventListener('change', () => {
        if (!dragging) return;
        const az = controls.getAzimuthalAngle();
        let d = Math.abs(az - lastAz);
        if (d > Math.PI) d = 2 * Math.PI - d;
        lastAz = az;
        acc += THREE.MathUtils.radToDeg(d);
        if (acc >= 5) ach.rotate(acc), (acc = 0);
      });
      controls.addEventListener('end', () => {
        idle = 0;
        dragging = false;
        if (acc > 0.5) ach.rotate(acc);
        acc = 0;
      });
      // La rueda acerca y aleja dentro de los límites; al llegar al tope deja pasar el scroll a la página.
      const onWheel = (e: WheelEvent) => {
        setHint(false);
        const d = camera.position.distanceTo(controls.target);
        if (!controls.enabled || (e.deltaY > 0 ? d >= controls.maxDistance - 0.05 : d <= controls.minDistance + 0.05)) e.stopPropagation();
      };
      host.addEventListener('wheel', onWheel, { capture: true, passive: true });

      const ray = new THREE.Raycaster();
      const ndc = new THREE.Vector2();
      const floorAt = (e: PointerEvent) => {
        const r = renderer.domElement.getBoundingClientRect();
        ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(ndc, camera);
        for (const hit of ray.intersectObjects([...floors, rec.hit, ...(chosenNow ? [top.hit] : [])], true)) {
          let o: T.Object3D | null = hit.object;
          while (o && o.userData.floor === undefined) o = o.parent;
          if (o) return o.userData.floor as number;
        }
        return -1;
      };
      // Dentro de LIFE//SIM: ¿apunta el ratón o el dedo a la mesa digital?
      const onTable = (e: PointerEvent) => {
        if (phase !== 'interior' || opened !== 0 || presenting || tween) return false;
        const r = renderer.domElement.getBoundingClientRect();
        ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(ndc, camera);
        return !!table && ray.intersectObject(table.hit, false).length > 0;
      };
      let down: [number, number] | null = null;
      const onDown = (e: PointerEvent) => {
        down = [e.clientX, e.clientY];
        setHint(false);
      };
      const onUp = (e: PointerEvent) => {
        if (down && phase === 'exterior' && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) {
          const f = floorAt(e);
          if (f >= 0) api.current!.open(f);
        } else if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6 && onTable(e)) api.current!.present();
        down = null;
      };
      const onMove = (e: PointerEvent) => {
        if (e.pointerType !== 'mouse' || down) return;
        if (phase === 'interior' && opened === 0) {
          const h = onTable(e);
          if (h !== hot) api.current!.hot(h);
          return;
        }
        if (phase !== 'exterior') return;
        const f = floorAt(e);
        if (f !== hovered) {
          api.current!.hover(f);
          renderer.domElement.style.cursor = f >= 0 ? 'pointer' : 'grab';
        }
      };
      renderer.domElement.addEventListener('pointerdown', onDown);
      renderer.domElement.addEventListener('pointerup', onUp);
      renderer.domElement.addEventListener('pointermove', onMove);

      atm.attach(bloom, grade.material.uniforms as typeof atm.grade.uniforms);
      // Calidad adaptativa. Mide el intervalo real entre fotogramas en ventanas de 0,5 s (sin contar transiciones ni
      // tirones sueltos). Si no llega a ~52 fps baja la escala de render un paso; con la escala mínima, un perfil
      // (alto → medio → bajo). Con margen sostenido recupera en orden inverso, sin pasar del perfil inicial. Cada
      // bajada poco después de una subida duplica la espera para volver a subir: no oscila.
      const SCALES = [1, 0.87, 0.75];
      const TIERS: Quality[] = ['low', 'medium', 'high'];
      let topTier = TIERS.indexOf(autoQ ? quality : deviceQuality());
      let si = 0;
      let win = 0;
      let wn = 0;
      let good = 0;
      let cool = 0;
      let upWait = 3;
      let sinceUp = 99;
      // Objetivo: 60 fps en escritorio; en móvil, 30 estables (bajar por debajo de ~32 fps, subir solo con holgura).
      const [slow, fast] = matchMedia('(pointer: coarse)').matches ? [31, 23] : [19, 17.5];
      const applyScale = () => {
        const s = QUALITY[quality];
        const last = si === SCALES.length - 1; // último paso antes de cambiar de perfil: también sombras y césped
        atm.shadowSize(last ? s.shadow / 2 : s.shadow);
        lawn?.density(last ? s.lawn * 0.7 : s.lawn);
        const base = Math.min(devicePixelRatio, s.dpr);
        renderer.setPixelRatio(Math.max(Math.min(0.75, base), base * SCALES[si]));
        resize();
      };
      const setTier = (q: Quality) => {
        if (q !== quality) track('quality_change', { q, auto: autoQ });
        quality = q;
        const s = QUALITY[q];
        if (ao) {
          ao.enabled = s.ao;
          if (s.ao) ao.updateGtaoMaterial({ samples: s.aoSamples });
        }
        bloom.enabled = s.bloom;
        city.setQuality(q);
        si = 0;
        applyScale();
      };
      // Elección manual desde la barra: fija el perfil (sin adaptación) o vuelve al modo automático del dispositivo.
      const setManual = (q: Quality | 'auto') => {
        autoQ = q === 'auto';
        topTier = TIERS.indexOf(autoQ ? deviceQuality() : (q as Quality));
        setTier(TIERS[topTier]);
      };
      const tune = (raw: number) => {
        if (!autoQ || !cityDone || tween || raw > 0.25) return;
        win += raw;
        wn++;
        if (win < 0.5) return;
        const ms = (win / wn) * 1000;
        win = wn = 0;
        cool = Math.max(0, cool - 0.5);
        sinceUp += 0.5;
        if (ms > slow) {
          good = 0;
          if (cool > 0) return;
          cool = 1.5;
          if (sinceUp < 6) upWait = Math.min(upWait * 2, 60);
          if (si < SCALES.length - 1) {
            si++;
            applyScale();
          } else if (quality !== 'low') setTier(TIERS[TIERS.indexOf(quality) - 1]);
        } else if (ms < fast) {
          good += 0.5;
          if (good < upWait || cool > 0) return;
          good = 0;
          sinceUp = 0;
          cool = 1.5;
          if (si > 0) {
            si--;
            applyScale();
          } else if (TIERS.indexOf(quality) < topTier) {
            setTier(TIERS[TIERS.indexOf(quality) + 1]);
            si = SCALES.length - 1; // al recuperar un perfil se entra con la escala baja y se sube por pasos
            applyScale();
          }
        } else good = 0;
      };
      let placed = false;
      const resize = () => {
        if (fit() || !placed) {
          placed = true;
          composer.setPixelRatio(renderer.getPixelRatio());
          composer.setSize(host.clientWidth, host.clientHeight);
        }
        camera.aspect = host.clientWidth / host.clientHeight;
        camera.updateProjectionMatrix();
        // Al cambiar el tamaño se recalcula el encuadre del nivel actual (fuera, solo si el visitante no lo ha movido).
        if (phase === 'exterior' && !tween) {
          const p = overview();
          if (!userMoved) {
            camera.position.copy(p.pos);
            controls.target.copy(p.target);
            camera.fov = p.fov;
            camera.updateProjectionMatrix();
          }
          limits('out');
        }
        clearTimeout(refit);
        refit = setTimeout(() => {
          if (phase !== 'interior' || tween || inspecting || presenting) return;
          const k = floorKey(opened);
          fitD = k.s.radius;
          homeT = k.t.clone();
          go(k.t, k.s, k.fov, 0.5, () => limits('in'));
        }, 180);
      };
      let refit: ReturnType<typeof setTimeout> | undefined;
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(host);
      let visible = true;
      const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
      io.observe(host);

      const v2 = new THREE.Vector3();
      const clock = {
        elapsedTime: 0,
        last: performance.now(),
        getDelta() {
          const now = performance.now();
          const d = (now - this.last) / 1000;
          this.last = now;
          this.elapsedTime += d;
          return d;
        },
      };
      const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
      boot.set('scene', 1);
      let first = true;
      let cityDone = false;
      // Banco de pruebas (solo ?achdev): mide el coste real de cada fotograma sincronizando con la GPU.
      const perf = { on: false, upd: 0, ren: 0, shadow: 'auto' as 'auto' | 'on' | 'off', post: true };
      const px1 = new Uint8Array(4);
      const gpuSync = () => { const gl = renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px1); };
      // Precarga en los ratos libres: compila los shaders y sube las texturas de lo que aún está oculto (interiores,
      // medallas, tapas…), en tandas. Abrir una planta por primera vez ya no congela la imagen.
      // Los programas dependen del destino: sin él, compileAsync preparaba la variante con tone mapping y salida sRGB
      // (la del lienzo), que nunca se usa, y el primer fotograma recompilaba todo de forma síncrona para el composer.
      const compile = (root: T.Object3D = scene) => {
        const prev = renderer.getRenderTarget();
        renderer.setRenderTarget(composer.readBuffer);
        const done = renderer.compileAsync(root, camera, scene);
        renderer.setRenderTarget(prev);
        return done;
      };
      atlas.then(async (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        const c = makeCards(THREE, t);
        await compile(c.root); // su programa, listo antes de aparecer
        if (dead) return t.dispose();
        c.place(floors);
        cards = c;
      }).catch(() => {});
      const warmUp = () => {
        const hidden: T.Object3D[] = [];
        scene.traverse((o) => {
          if (!o.visible) hidden.push(o);
        });
        const idle = (f: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(f, { timeout: 500 }) : setTimeout(f, 50));
        const batch = (i: number) => {
          if (lost || i >= hidden.length) return collectSmall();
          const shown: T.Object3D[] = [];
          for (const h of hidden.slice(i, i + 30))
            for (let o: T.Object3D | null = h; o; o = o.parent)
              if (!o.visible) {
                o.visible = true;
                shown.push(o);
              }
          shown.forEach((o) =>
            o.traverse((m) => {
              for (const mat of [(m as T.Mesh).material ?? []].flat())
                for (const v of Object.values(mat)) if (v?.isTexture && !v.isVideoTexture && !v.isRenderTargetTexture) renderer.initTexture(v);
            }),
          );
          const done = compile();
          shown.forEach((o) => (o.visible = false));
          done.then(() => idle(() => batch(i + 30)));
        };
        idle(() => batch(0));
      };
      // LOD por tamaño en pantalla: las piezas pequeñas (< 1,5 m) que ocupan menos de un píxel no se dibujan (capa 1)
      // y vuelven en cuanto superan ~1,5 px. Se revisa un cuarto de la lista por fotograma.
      const small: T.Mesh[] = [];
      let lawn: ReturnType<typeof makeLawnBlades> | null = null;
      const entSpot = new THREE.Vector3(ent.cx, 1, ent.z);
      const tinyC = new THREE.Vector3();
      let tinyI = 0;
      const collectSmall = (root: T.Object3D = scene) =>
        root.traverse((o) => {
          const m = o as T.Mesh;
          if (!m.isMesh || (m as T.InstancedMesh).isInstancedMesh || (m as T.SkinnedMesh).isSkinnedMesh) return; // las personas llevan su propio LOD (y su geometría va cuantizada: aquí medirían milímetros)
          if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
          if (m.geometry.boundingSphere!.radius * m.matrixWorld.getMaxScaleOnAxis() < 1.5) small.push(m);
        });
      const cullTiny = () => {
        if (!small.length) return;
        const k = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
        for (let j = Math.ceil(small.length / 4); j > 0; j--) {
          const o = small[tinyI++ % small.length];
          const s = o.geometry.boundingSphere!;
          const px = ((s.radius * o.matrixWorld.getMaxScaleOnAxis()) / tinyC.copy(s.center).applyMatrix4(o.matrixWorld).distanceTo(camera.position)) * k;
          const tiny = o.layers.mask === 2;
          if (!tiny && px < 0.5) o.layers.set(1);
          else if (tiny && px > 0.75) o.layers.set(0);
        }
      };
      // Carga de una planta bajo demanda: módulo, construcción, fusión, texturas y shaders. El porcentaje sale de lo que va
      // terminando de verdad. Se monta aparte, en su cota de reposo, y entra en la escena ya preparada: sin tirones.
      const gap = async () => {
        await new Promise<void>((r) => setTimeout(r, 0));
        if (dead || lost) throw CANCEL;
      };
      const textures = (root: T.Object3D) => {
        const set = new Set<T.Texture>();
        root.traverse((o) => {
          for (const m of [(o as T.Mesh).material ?? []].flat()) for (const v of Object.values(m)) if (v?.isTexture && !v.isVideoTexture && !v.isRenderTargetTexture) set.add(v);
        });
        return [...set];
      };
      const buildFloor = async (i: number) => {
        const say = (f: number) => !dead && setLoad((l) => ({ ...l, [i]: Math.round(f * 100) }));
        say(0.01);
        let got = 0;
        const part = <X,>(p: Promise<X>) => p.then((m) => (say(++got * 0.1), m));
        const [{ makeInteriorKit }, { default: build }] = await Promise.all([part(import('./scene/interiors/kit')), part(PLAN[i]())]);
        await gap();
        const { x, z } = size(i);
        const stage = new THREE.Group();
        stage.position.set(x, i * FH, z);
        const body = new THREE.Group();
        const det = new THREE.Group();
        stage.add(body);
        body.add(det);
        stage.updateMatrixWorld(true);
        const own: ((t: number) => void)[] = []; // lo que mueve piezas
        const screens: ((t: number) => void)[] = []; // lo que solo redibuja pantallas: no hay que muestrearlo al fusionar
        const n0 = crowd.people.length;
        const made = build(makeInteriorKit({ THREE, M: kit.M, anim: own, RBox: RoundedBoxGeometry, screen: (w, h, draw, fps) => screen(w, h, draw, fps, screens), people: crowd }, 7 + i), body, det) as LifesimTable | undefined;
        const mine = crowd.people.slice(n0).map((q) => q.g);
        mine.forEach((g) => (g.userData.dynamic = true)); // las personas las mueve su módulo
        say(0.4);
        await gap();
        own.forEach((a) => a(0));
        if (ach.dev) {
          const { W, D } = size(i);
          const y = i * FH;
          const all = [...body.children.filter((o) => o !== det), ...det.children];
          const inside = new THREE.Box3(new THREE.Vector3(x - W / 2 + 0.12, y + SLAB, z - D / 2 + 0.12), new THREE.Vector3(x + W / 2, y + FH - 0.18, z + D / 2));
          const list = auditPlacement(THREE, stage, [{ name: `planta ${String(i + 1).padStart(2, '0')}`, objects: all.filter((o) => o.name !== 'cristal'), inside, floor: y + 0.17, solids: all.filter((o) => o.name === 'cristal') }]);
          ((window as unknown as { lstrAudit?: Issue[] }).lstrAudit ??= []).push(...list);
          if (list.length) console.table(list);
        }
        world.fromScene(stage, new Set<T.Object3D>(made ? [made.hit] : []), origin); // volúmenes de colisión, antes de fusionar
        await mergeStatic(THREE, (g) => mergeGeometries(g, false), stage, [body, det], own, T0, gap);
        say(0.6);
        const tx = textures(body);
        const img = (t: T.Texture) => (t.image as HTMLImageElement | undefined)?.width;
        for (let k = 0; k < 60 && !tx.every(img); k++) {
          await new Promise((r) => setTimeout(r, 50));
          await gap();
          say(0.6 + 0.15 * (tx.filter(img).length / tx.length));
        }
        for (const [k, t] of tx.entries()) {
          renderer.initTexture(t);
          if (k % 4 === 3) {
            say(0.75 + 0.1 * (k / tx.length));
            await gap();
          }
        }
        await compile(stage).catch(() => {});
        await gap();
        if (made) table = made;
        det.visible = false;
        floors[i].add(body);
        bodies[i] = { body, det, anim: [...own, ...screens] };
        if (rm) anim.forEach((a) => a(T0)); // sin animación: las personas nuevas toman su pose una vez
        collectSmall(body);
        say(1);
        performance.mark(`lstr:floor-${i}`);
      };
      const pending: (Promise<void> | undefined)[] = [];
      // Pide una planta (0-3). Repetir la petición no repite el trabajo; si falla, la siguiente vuelve a intentarlo.
      function need(i: number): Promise<void> {
        if (i < 0 || i >= PLAN.length) return Promise.resolve();
        return (pending[i] ??= buildFloor(i).catch((e) => {
          pending[i] = undefined;
          if (e === CANCEL) return;
          console.error(e);
          if (!dead) setLoad((l) => ({ ...l, [i]: -1 }));
        }));
      }
      // Contador visible (?fps): fotogramas, percentil 95, perfil y lo que se dibuja de verdad.
      const metering = /[?&]fps\b/.test(location.search);
      if (metering) renderer.info.autoReset = false;
      const mt: number[] = [];
      let mAt = 0;
      const measure = (raw: number) => {
        mt.push(raw * 1000);
        const { calls, triangles } = renderer.info.render;
        renderer.info.reset();
        if ((mAt += raw) < 0.5 || !meter.current) return;
        mAt = 0;
        const d = mt.splice(0).sort((a, b) => a - b);
        const ms = d.reduce((a, b) => a + b, 0) / d.length;
        meter.current.textContent = `${Math.round(1000 / ms)} fps · p95 ${d[Math.floor(d.length * 0.95)].toFixed(1)} ms · ${autoQ ? 'auto ' : ''}${quality} ×${SCALES[si]} · ${calls} llamadas · ${(triangles / 1e6).toFixed(2)} M tri · plantas ${bodies.filter(Boolean).length}/4`;
      };
      // ¿Se ve algo? Tres fotogramas después del primero se lee una franja del centro: si es un color liso, la GPU no está
      // dibujando el edificio aunque no dé error, y se reconstruye (o se pasa a la alternativa).
      let checked = 0;
      const blank = () => {
        if (phase !== 'exterior' || tween || renderer.domElement.height < 2) return false; // sin tamaño no hay nada que juzgar
        const gl = renderer.getContext();
        const w = renderer.domElement.width >> 1;
        const px = new Uint8Array(w * 4);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.readPixels(w >> 1, renderer.domElement.height >> 1, w, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        let [lo, hi] = [255, 0];
        for (let k = 1; k < px.length; k += 4) (lo = Math.min(lo, px[k])), (hi = Math.max(hi, px[k]));
        renderer.resetState();
        return hi - lo < 8;
      };
      let bad = 0;
      const broken3d = () => {
        renderer.setAnimationLoop(null);
        userMoved = false; // el siguiente intento parte de la vista general, no del encuadre que pudo fallar
        sessionStorage.removeItem('lstr:cam');
        setReady(false);
        setOpen(-1);
        setLoad({});
        if (++breaks.current > 2) return setFailed(true);
        boot.reopen('Recuperando la escena 3D');
        setGen((g) => g + 1);
      };
      const loop = () => {
        try {
          tickFrame();
          bad = 0;
          if (checked < 3 && ++checked === 3 && !lost && blank()) broken3d();
        } catch (e) {
          // Un fotograma fallido se salta; si fallan 30 seguidos, la escena no va a volver sola.
          if (!bad++) console.error(e);
          if (bad > 30) broken3d();
        }
      };
      const tickFrame = () => {
        const tf0 = performance.now();
        const raw = clock.getDelta();
        const dt = Math.min(raw, 0.05);
        syncVideo();
        // Con el juego abierto encima no se dibuja el edificio: nunca dos motores gráficos a la vez.
        if (!visible || lost || gameOpen()) return;
        const kA = rm ? 1 : 1 - Math.exp(-dt * 3.2); // arquitectura
        const kH = rm ? 1 : 1 - Math.exp(-dt * 12); // respuesta inmediata al pasar el ratón
        atm.indoors(fp && fpLevel >= 0 && fpLevel < 5);
        atm.update(rm ? 1 : dt);
        if (flare > 0) {
          flare = Math.max(0, flare - dt * 0.3);
          lobby.lamp.intensity *= 1 + Math.sin(Math.min(1, (1 - flare) * 4) * Math.PI) * 6 + flare * 1.5;
        }
        tune(raw);
        if (metering) measure(raw);

        // Descentrado por el panel.
        const og = offGoal();
        if (Math.abs(og[0] - off[0]) + Math.abs(og[1] - off[1]) > 0.3 || off[0] + off[1] > 0) {
          off[0] += (og[0] - off[0]) * kA;
          off[1] += (og[1] - off[1]) * kA;
          applyOffset(camera, off);
        }
        if (tween) {
          tween.k = tween.dur ? Math.min(1, tween.k + Math.min(raw, 0.25) / tween.dur) : 1; // tiempo real: la transición dura lo mismo a cualquier fps
          const e = ease(tween.k);
          const { a, b } = tween;
          controls.target.lerpVectors(a.t, b.t, e);
          sph.set(Math.exp(Math.log(a.s.radius) * (1 - e) + Math.log(b.s.radius) * e), a.s.phi + (b.s.phi - a.s.phi) * e, a.s.theta + (b.s.theta - a.s.theta) * e);
          camera.position.setFromSpherical(sph).add(controls.target);
          camera.lookAt(controls.target);
          camera.fov = a.fov + (b.fov - a.fov) * e;
          camera.updateProjectionMatrix();
          if (tween.k >= 1) {
            const then = tween.then;
            tween = null;
            controls.enabled = true;
            then();
          }
        } else if (fp) {
          fpStep(dt);
        } else {
          if (phase === 'exterior' && !rm && idle >= 0) {
            idle += dt;
            const az = controls.getAzimuthalAngle();
            if (az > 0.95) sway = -1;
            if (az < -0.15) sway = 1;
            controls.autoRotate = idle > 5;
            controls.autoRotateSpeed = 0.1 * sway;
          } else controls.autoRotate = false;
          controls.dampingFactor = 1 - Math.pow(0.95, dt * 60);
          // Bordes en el interior: cámara y punto de mira se trasladan juntos en el plano del suelo, misma orientación y altura.
          // Se detiene con transiciones, presentación, objeto inspeccionado o un proyecto abierto en un diálogo.
          const ev = edgeStep(dt, phase === 'interior' && !tween && !presenting && !inspecting && !focusRef.current);
          if (ev.x || ev.y) {
            camera.getWorldDirection(edgeF).setY(0).normalize();
            const sp = 2.4 * edgePrefs.current.k * Math.min(1.6, Math.max(0.7, fitD / 6)) * dt;
            edgeD.set(-edgeF.z * ev.x + edgeF.x * ev.y, 0, edgeF.x * ev.x + edgeF.z * ev.y).multiplyScalar(sp);
            camera.position.add(edgeD);
            controls.target.add(edgeD);
          }
          controls.update(dt);
          if (phase === 'interior' && !presenting && !inspecting) {
            v2.copy(controls.target);
            clampTarget(controls.target);
            camera.position.add(v2.subVectors(controls.target, v2));
          }
        }

        // Arquitectura: las plantas de encima y el techo de la abierta suben y desaparecen; el cristal se aclara.
        const inFloor = opened >= 0 && opened < 4;
        roof.position.y += ((inFloor ? LIFT : 0) - roof.position.y) * kA;
        roof.visible = !(inFloor && phase === 'interior' && roof.position.y > LIFT * 0.97);
        lobby.lid.position.y += ((opened === 4 ? LIFT : 0) - lobby.lid.position.y) * kA;
        lobby.lid.visible = !(opened === 4 && phase === 'interior' && lobby.lid.position.y > LIFT * 0.97);
        lobby.glass.opacity += ((opened === 4 ? 0.05 : 0.3) - lobby.glass.opacity) * kH;
        rec.medals.visible = opened === 4 || fp;
        top.skyline.visible = false; // la ciudad real sustituye al skyline estilizado
        if (opened >= 0) shown = opened;
        floors.forEach((g, i) => {
          const up = opened >= 0 && i > opened ? LIFT : 0;
          g.position.y += (i * FH + up - g.position.y) * kA;
          g.visible = !(up && phase === 'interior' && g.position.y - i * FH > LIFT * 0.97);
          const cu = i === opened ? LIFT : 0;
          cuts[i].position.y += (cu - cuts[i].position.y) * kA;
          cuts[i].visible = !(cu && phase === 'interior' && cuts[i].position.y > LIFT * 0.97);
          terraces[i].visible = !inFloor || opened !== i + 1;
          const b = bodies[i];
          if (b) {
            // Solo se dibuja (y se anima) el interior de la planta abierta, también mientras se sale de ella; de las demás
            // basta la tarjeta lejana. Desde fuera, los cuatro interiores sumaban ~350 llamadas de dibujo.
            b.body.visible = fp ? fpLevel < 0 || i === fpLevel : i === opened || (phase === 'leaving' && i === shown);
            b.det.visible = i === opened || (fp && i === fpLevel);
            if (!rm && b.body.visible && g.visible) b.anim.forEach((a) => a(clock.elapsedTime + T0));
          }
          cards?.update(i, !b?.body.visible && !(fp && fpLevel === i), camera.position);
          const any = hovered >= 0 && opened < 0;
          const gm = glassMats[i];
          gm.opacity += ((i === opened ? 0 : any ? (i === hovered ? 0.12 : 0.42) : 0.3) - gm.opacity) * kH;
          lit[i] += ((opened >= 0 ? (i === opened ? (presenting ? 0.45 : 1.25) : 0.8) : any ? (i === hovered ? 1.6 : 0.55) : 1) - lit[i]) * kH;
          const breathe = rm ? 1 : 1 + Math.sin(clock.elapsedTime * 0.31 + i * 1.7) * 0.035; // la luz interior respira, sin parpadeos
          lightsOf[i].forEach((l) => (l.intensity *= lit[i] * breathe));
        });
        if (!rm) anim.forEach((a) => a(clock.elapsedTime + T0));
        if (!first && district === 'building' && !city.step()) {
          district = 'compiling';
          compile(city.root).catch(() => {}).then(() => (district = 'ready'));
        }
        if (district === 'ready' && !cityDone) {
          scene.add(city.root);
          cityDone = true;
          performance.mark('lstr:city-done');
          // Briznas 3D del césped (solar y bulevar): se colocan ya con todo el entorno construido.
          lawn = makeLawnBlades(THREE, renderer, scene, [-33.5, -37.5, 25.5, 75.5]);
          lawn.density(QUALITY[quality].lawn);
          scene.add(lawn.mesh);
          world.prime();
          if (!frugal) crowd.start();
          atm.bake(syncLights);
          warmUp();
        }
        city.update(clock.elapsedTime + T0, rm ? 0 : dt);
        if (table) {
          table.edge.emissiveIntensity += ((hot ? 2.6 : 0) - table.edge.emissiveIntensity) * kH;
          table.exposure.value = renderer.toneMappingExposure;
          table.glass.visible = !presenting; // en presentación, nada entre la cámara y la imagen
        }
        // Sombras enfocadas en la planta abierta (o en la de la primera persona): el mismo mapa cubre ~4× menos área.
        {
          const sf = fp ? fpLevel : phase === 'interior' && opened >= 0 && opened < floors.length ? opened : -1;
          if (sf >= 0 && sf < floors.length) atm.focus(+fc[sf].x.toFixed(2), sf * FH + 1, +fc[sf].z.toFixed(2), 6);
          else atm.focus(-0.5, 3, -0.5, 13);
        }
        shadowT += dt;
        const shadowNow = first || shadowT >= 1 / 31;
        if (shadowNow) shadowT = 0;
        renderer.shadowMap.needsUpdate = perf.shadow === 'on' || (perf.shadow === 'auto' && shadowNow);
        syncLights();
        lawn?.update(camera.position);
        // Plano cercano proporcional a la distancia de órbita (0,1 m en primeros planos, 0,5 m en la vista exterior). Con
        // 0,1 m fijos, la profundidad de 24 bits solo distinguía ~13 mm a 150 m y ~0,4 mm a 25 m: capas de suelo, pantallas y
        // carteles separados unos milímetros parpadeaban de lejos. Con 0,5 m la precisión es 5 veces mayor.
        if (!fp) {
          const nr = Math.min(0.5, Math.max(0.1, camera.position.distanceTo(controls.target) * 0.03));
          if (Math.abs(nr - camera.near) > 0.005) {
            camera.near = nr;
            camera.updateProjectionMatrix();
          }
        }
        cullTiny();
        kit.M.swap();
        mirror?.update(camera, quality === 'high' && !tween && (opened === 4 || (fp && (fpLevel === 4 || (fpLevel < 0 && camera.position.distanceTo(entSpot) < 4)))), dt);
        const tf1 = performance.now();
        if (perf.post) composer.render(dt);
        else renderer.render(scene, camera);
        if (perf.on) {
          gpuSync();
          perf.upd += tf1 - tf0;
          perf.ren += performance.now() - tf1;
        }
        if (first) {
          performance.mark('lstr:first-frame');
          track('scene_ready', { ms: Math.round(performance.now()), quality });
          first = false;
          boot.set('frame', 1);
          setReady(true);
          crowd.wake();
        }

        // Rótulos HTML a la derecha de cada planta, como un directorio de oficinas (recepción, a la izquierda).
        VIEWS.forEach((_, i) => {
          const el = labels.current[i];
          if (!el) return;
          const s = boxOf(i);
          const y = i < 4 ? floors[i].position.y : s.y;
          if (i === 4) v.set(s.x - s.W / 2 - 0.15, FH * 0.55, s.z + s.D / 2).project(camera);
          else v.set(s.x + s.W / 2 + 0.2, y + FH * 0.6, s.z + s.D / 2).project(camera);
          const half = el.offsetWidth / 2 + 8;
          const lead = host.clientWidth < 640 ? 0 : 40; // hueco para la línea de conexión con la fachada
          const side = i === 4 ? -1 : 1;
          const x = Math.min(Math.max(((v.x + 1) / 2) * host.clientWidth + side * (el.offsetWidth / 2 + lead), half), host.clientWidth - half);
          el.style.transform = `translate(${x}px, ${((1 - v.y) / 2) * host.clientHeight}px) translate(-50%, -50%)`;
          const hideL = opened >= 0 || fp;
          el.style.opacity = hideL ? '0' : '1';
          el.style.pointerEvents = hideL ? 'none' : '';
          el.tabIndex = hideL ? -1 : 0;
          el.style.visibility = hideL ? 'hidden' : ''; // invisible también para los lectores de pantalla
        });
        // Puntos interactivos de la planta abierta, pegados a su objeto.
        if (opened >= 0)
          VIEWS[opened].spots.forEach(({ at }, j) => {
            const el = spots.current[j];
            if (!el || !at) return;
            anchors[opened].localToWorld(v.set(...at)).project(camera);
            const hidden = phase !== 'interior' || presenting || tween !== null || v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05;
            el.style.transform = `translate(${((v.x + 1) / 2) * host.clientWidth}px, ${((1 - v.y) / 2) * host.clientHeight}px) translate(-50%, -50%)`;
            el.style.opacity = hidden ? '0' : '1';
            el.tabIndex = hidden ? -1 : 0;
              el.style.pointerEvents = hidden ? 'none' : '';
          });
      };
      performance.mark('lstr:scene-built');
      // Los mapas escaneados se piden con la escena ya construida: llegan mientras la GPU enlaza los programas.
      if (!frugal) kit.M.scan(files.texture);
      if (ach.dev)
        (window as unknown as { lstrPerf?: unknown }).lstrPerf = {
          // n fotogramas seguidos, cada uno esperando a la GPU: ms por fotograma (CPU + GPU), draw calls y triángulos.
          bench(n = 60, o: { shadow?: 'auto' | 'on' | 'off'; post?: boolean } = {}) {
            perf.shadow = o.shadow ?? 'auto';
            perf.post = o.post ?? true;
            gpuSync();
            const ms: number[] = [];
            let calls = 0, tris = 0;
            perf.on = true;
            perf.upd = perf.ren = 0;
            renderer.info.autoReset = false;
            for (let i = 0; i < n; i++) {
              renderer.info.reset();
              const t = performance.now();
              tickFrame();
              ms.push(performance.now() - t);
              calls += renderer.info.render.calls;
              tris += renderer.info.render.triangles;
            }
            renderer.info.autoReset = true;
            perf.on = false;
            perf.shadow = 'auto';
            perf.post = true;
            ms.sort((a, b) => a - b);
            const r = (x: number) => +x.toFixed(2);
            return { ms: r(ms.reduce((a, b) => a + b, 0) / n), p50: r(ms[n >> 1]), p95: r(ms[Math.floor(n * 0.95)]), cpuUpd: r(perf.upd / n), render: r(perf.ren / n), calls: Math.round(calls / n), tris: Math.round(tris / n), geo: renderer.info.memory.geometries, tex: renderer.info.memory.textures, progs: renderer.info.programs?.length, dpr: renderer.getPixelRatio(), px: [renderer.domElement.width, renderer.domElement.height], quality };
          },
          tune, need, bodies, floors, shootCards: () => shootCards(THREE, renderer, bodies.map((b) => b!.body), scene.environment),
          small: () => [small.length, small.filter((o) => o.layers.mask === 2).length],
          q: () => ({ quality, scale: SCALES[si], dpr: renderer.getPixelRatio(), upWait }),
          ao, bloom, composer, setDpr: (d: number) => (renderer.setPixelRatio(d), resize()),
          heap: () => Math.round(((performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0) / 1048576),
          marks: () => performance.getEntriesByType('mark').filter((m) => m.name.startsWith('lstr')).map((m) => [m.name, Math.round(m.startTime)]),
        };


      cleanup = () => {
        renderer.setAnimationLoop(null);
        clearTimeout(giveUp);
        clearTimeout(refit);
        const keep = phase === 'exterior' ? { pos: camera.position, target: controls.target } : saved;
        if (keep && userMoved) sessionStorage.setItem('lstr:cam', JSON.stringify({ p: keep.pos.toArray(), t: keep.target.toArray() }));
        document.removeEventListener('visibilitychange', syncVideo);
        vid.pause();
        vid.removeAttribute('src');
        vid.load();
        vtex?.dispose();
        unsub();
        unUnlock();
        removeEventListener('lesterlab:rooftop', onRooftop);
        removeEventListener('contact:close', onContactClose);
        for (const ev of ['pointerdown', 'wheel', 'keydown', 'touchstart']) removeEventListener(ev, introSkip);
        removeEventListener('keydown', onKey);
        removeEventListener('keyup', onKeyUp);
        removeEventListener('blur', onBlur);
        document.removeEventListener('pointerlockchange', onLock);
        document.removeEventListener('pointerlockerror', onLockErr);
        removeEventListener('pointermove', onEdgeMove);
        document.removeEventListener('mouseout', onEdgeOut);
        removeEventListener('blur', edgeOff);
        document.removeEventListener('mousemove', onMouse);
        renderer.domElement.removeEventListener('pointerdown', fpDown);
        removeEventListener('pointermove', fpMove);
        removeEventListener('pointerup', fpUp);
        removeEventListener('pointercancel', fpUp);
        if (document.pointerLockElement) document.exitPointerLock();
        audio?.suspend();
        openView = () => {};
        ro.disconnect();
        io.disconnect();
        controls.dispose();
        host.removeEventListener('wheel', onWheel, { capture: true });
        composer.dispose();
        mirror?.dispose();
        vol?.pass.dispose();
        atm.dispose();
        files.dispose();
        renderer.domElement.removeEventListener('webglcontextlost', onLost);
        renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
        // Libera geometrías, materiales y texturas (incluidas las pantallas de canvas) antes de soltar el contexto.
        scene.traverse((o) => {
          const m = o as T.Mesh;
          if (!m.isMesh) return;
          m.geometry.dispose();
          [m.material].flat().forEach((x) => {
            Object.values(x).forEach((val) => (val as T.Texture)?.isTexture && (val as T.Texture).dispose());
            x.dispose();
          });
        });
        renderer.dispose();
        if (!lost) renderer.forceContextLoss();
        renderer.domElement.remove();
      };
      // Antes del primer fotograma: shaders compilados en paralelo (KHR_parallel_shader_compile) mientras las texturas
      // de lo visible suben a la GPU en tandas cortas. Sin esto, el primer render lo hacía todo en una tarea de 0,8-1,5 s.
      // Solo lo visible: lo oculto (medallas, detalle de interiores, azotea) lo prepara warmUp después.
      const unseen: [T.Object3D, T.Object3D][] = [];
      scene.traverseVisible((o) => o.children.forEach((c) => !c.visible && unseen.push([o, c])));
      unseen.forEach(([p, c]) => p.remove(c));
      const visibleReady = compile();
      unseen.forEach(([p, c]) => p.add(c));
      const shaders = Promise.all([visibleReady.catch(() => {}), postReady]);
      const progs = renderer.info.programs as unknown as { isReady: () => boolean }[];
      const linked = setInterval(() => boot.set('shaders', progs.filter((p) => p.isReady()).length / Math.max(1, progs.length)), 60);
      const texs = new Set<T.Texture>();
      scene.traverseVisible((o) => {
        for (const m of [(o as T.Mesh).material ?? []].flat())
          for (const v of Object.values(m)) if (v?.isTexture && !v.isVideoTexture && !v.isRenderTargetTexture) texs.add(v);
      });
      let nt = 0;
      let slice = performance.now();
      for (const t of texs) {
        if (dead) return clearInterval(linked);
        renderer.initTexture(t);
        boot.set('textures', nt / texs.size);
        nt++;
        // Cede el hilo por tiempo, no por número: cada cesión cuesta ~5 ms y eran unas 60.
        if (performance.now() - slice > 14) {
          await new Promise<void>((r) => setTimeout(r, 0));
          slice = performance.now();
        }
      }
      boot.set('textures', 1);
      await shaders;
      clearInterval(linked);
      boot.set('shaders', 1);
      if (!dead && !lost) renderer.setAnimationLoop(loop);
    })().catch((e) => {
      if (e === CANCEL) return;
      console.error(e);
      if (!dead && !rendererLost()) setFailed(true); // la alternativa HTML ocupa el sitio del edificio
    });
    return () => {
      dead = true;
      cleanup();
    };
  }, [gen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]') && !document.fullscreenElement) api.current?.esc();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  const z = open >= 0 ? VIEWS[open] : null;
  const pickSpot = (s: Spot) => {
    if (s.id) ach.inspect(s.id);
    if (s.kind === 'gameplay') return api.current?.present();
    if (s.kind === 'contact') {
      api.current?.focus(s);
      api.current?.cards(true);
      setTimeout(openContactCard, 650);
      return;
    }
    setTaps(0);
    setFocus(s);
    setSheet(!s.at); // con cámara al objeto, la hoja queda baja para no taparlo
    if (s.at) api.current?.focus(s);
  };
  const fpPick = (sp: Spot) => {
    if (sp.id) ach.inspect(sp.id);
    setTaps(0);
    setFpCard(sp);
  };
  const detail = (sp: Spot, close: () => void) => (
    <section aria-live="polite" className="mt-4 rounded-[3px] bg-[#111111]/[0.05] p-4">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-[16px] font-bold leading-snug">{sp.title}</h3>
        <button type="button" aria-label="Cerrar detalle" onClick={close} className="-m-1 grid size-8 shrink-0 place-items-center rounded-full text-[18px] hover:bg-[#111111]/10">
          ×
        </button>
      </div>
      {sp.img && <img src={sp.img} alt={sp.title} className="mt-3 max-h-[38svh] w-full rounded-[3px] bg-[#111111]/10 object-contain" />}
      {sp.kind === 'portrait' && (
        <button
          type="button"
          aria-label="Retrato del fundador"
          onClick={() => {
            const n = taps + 1;
            setTaps(n);
            if (n === 5) ach.flag('founder');
          }}
          className="mt-3 block w-full overflow-hidden rounded-[3px] bg-[#111111] transition-[filter,box-shadow] duration-300"
          style={{ filter: `brightness(${1 + Math.min(taps, 5) * 0.07})`, boxShadow: taps ? `0 0 ${taps * 7}px ${taps * 1.5}px #f2c14e99` : undefined }}
        >
          <img src={PORTRAIT} alt="Lester Gutiérrez, fundador" className="mx-auto max-h-[30svh] object-contain" />
        </button>
      )}
      {sp.text && <p className="mt-2 whitespace-pre-line text-[14px] leading-relaxed text-[#3d3e40]">{sp.text}</p>}
      {sp.kind === 'cabinet' && <HallOfFame unlocked={achv.unlocked} />}
      {sp.kind === 'stats' && (
        <div className="mt-3">
          <DotaStats compact />
        </div>
      )}
      {sp.kind === 'agents' && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {AGENTS.map((a) => (
            <button key={a.id} type="button" onClick={() => fpPick({ id: `agent:${a.id}`, label: a.name, title: `${a.name} · ${a.model}`, text: a.text })} className="min-h-9 rounded-[3px] border border-carbon/15 px-3 text-[13px] font-medium transition-colors duration-200 hover:border-accent hover:text-accent-ink">
              {a.name}
            </button>
          ))}
        </div>
      )}
      {sp.kind === 'lift' && (
        <div className="mt-3 grid grid-cols-3 gap-1.5">
          {STOPS.map((st, i) =>
            i === 5 && !chosen ? null : (
              <button key={st.num} type="button" onClick={() => api.current?.liftGo(i)} className={`flex min-h-14 flex-col items-center justify-center rounded-[3px] px-1 text-center transition-colors duration-200 ${i === 5 ? 'bg-bronze text-carbon' : 'bg-carbon text-bone'} hover:bg-accent hover:text-carbon`}>
                <span className="font-mono text-[16px] font-bold leading-none">{st.num}</span>
                <span className="mt-1 text-[11px] leading-tight">{st.name}</span>
              </button>
            ),
          )}
        </div>
      )}
      {sp.actions && (
        <div className="mt-3 flex flex-wrap gap-2">
          {sp.actions.map(([t, fn]) => (
            <button key={t} type="button" onClick={fn} className={btn(true)}>
              {t}
            </button>
          ))}
        </div>
      )}
    </section>
  );
  // Con teclado, el foco acompaña: al abrir una planta va a su título y al volver, a su rótulo. Con ratón o dedo no se mueve.
  const title = useRef<HTMLHeadingElement>(null);
  const kbd = useRef(false);
  const lastOpen = useRef(-1);
  useEffect(() => {
    const on = (e: Event) => (kbd.current = e.type === 'keydown');
    addEventListener('keydown', on, true);
    addEventListener('pointerdown', on, true);
    return () => {
      removeEventListener('keydown', on, true);
      removeEventListener('pointerdown', on, true);
    };
  }, []);
  useEffect(() => {
    const last = lastOpen.current;
    if (open >= 0) lastOpen.current = open;
    if (!kbd.current || fpOn) return;
    // Un instante después: el rótulo vuelve a ser visible (y enfocable) en el siguiente fotograma.
    const id = setTimeout(() => (open >= 0 ? title.current : labels.current[last])?.focus({ preventScroll: true }), 80);
    return () => clearTimeout(id);
  }, [open, fpOn]);
  // Joystick táctil: dirección normalizada; empujado hasta el borde, corre.
  const joy = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    let x = (e.clientX - r.left - r.width / 2) / (r.width / 2 - 14);
    let y = (e.clientY - r.top - r.height / 2) / (r.height / 2 - 14);
    const l = Math.hypot(x, y);
    if (l > 1) (x /= l), (y /= l);
    stick.current = { x, y, run: l > 0.97 };
    if (knob.current) knob.current.style.transform = `translate(${x * 38}px, ${y * 38}px)`;
  };
  const joyEnd = (e: React.PointerEvent) => {
    if (joyId.current !== e.pointerId) return;
    joyId.current = null;
    stick.current = { x: 0, y: 0, run: false };
    if (knob.current) knob.current.style.transform = '';
  };
  const [fpKey, fpLabel] = fpPrompt ? fpPrompt.split('|') : ['', ''];
  const fpFreeUi = fpFree || edge.on;
  // El aviso de controles orienta al entrar y se retira: después queda en H y en el panel de ayuda.
  const [fpHint, setFpHint] = useState(true);
  useEffect(() => {
    if (!fpOn || !fpReady) return;
    setFpHint(true);
    const t = setTimeout(() => setFpHint(false), 8000);
    return () => clearTimeout(t);
  }, [fpOn, fpReady]);
  const fpPaused = fpOn && fpReady && !touch && !fpFreeUi && !fpLocked && !fpCard;
  const ctl = 'inline-flex min-h-11 min-w-11 items-center justify-center rounded-[2px] transition-colors duration-200 hover:bg-carbon hover:text-bone';
  const btn = (primary: boolean) =>
    `inline-flex min-h-11 items-center rounded-[3px] px-5 text-[15px] font-medium transition-colors duration-200 ${primary ? 'bg-carbon text-bone hover:bg-accent hover:text-carbon' : 'border border-carbon/25 hover:border-accent hover:text-accent-ink'}`;
  const pbtn = (primary: boolean) =>
    `inline-flex min-h-11 items-center whitespace-nowrap rounded-[3px] px-3.5 text-[14px] font-medium transition-colors duration-200 disabled:opacity-40 ${primary ? 'bg-accent text-carbon hover:bg-bone' : 'hover:bg-bone/12'}`;
  return (
    <section aria-label="Edificio 3D" inert={!ready && !failed} data-immersive={fpOn || !!z || present} ref={wrap} className={`relative min-h-0 flex-1 w-full cursor-grab overflow-hidden bg-[linear-gradient(#3c4c7a_0%,#c98a68_55%,#544438_100%)] text-[#111111] active:cursor-grabbing`}>
      {VIEWS.map((fl, i) => (i === 5 && !chosen) || failed ? null : (
        <button
          key={fl.name}
          ref={(el) => {
            labels.current[i] = el;
          }}
          type="button"
          onClick={() => api.current?.open(i)}
          aria-label={`${NUM[i]} · ${fl.name}`}
          onMouseEnter={() => api.current?.hover(i)}
          onPointerDown={() => api.current?.hover(i)}
          onMouseLeave={() => api.current?.hover(-1)}
          onFocus={() => api.current?.hover(i)}
          onBlur={() => api.current?.hover(-1)}
          className={`group absolute left-0 top-0 flex items-center gap-2 before:absolute before:inset-x-0 before:-inset-y-[9px] before:content-[''] whitespace-nowrap py-[5px] pl-2 pr-2.5 text-[12.5px] font-medium uppercase tracking-[0.07em] transition-[background-color,color] duration-200 ease-out ${
            hover === i ? 'bg-carbon text-bone' : 'bg-bone/90 text-carbon backdrop-blur-sm'
          }`}
          style={{ opacity: 0 }}
        >
          <span aria-hidden className={`pointer-events-none absolute top-1/2 h-px w-10 transition-[opacity,transform,background-color] duration-200 max-sm:hidden ${i === 4 ? 'left-full origin-left' : 'right-full origin-right'} ${hover === i ? 'bg-accent opacity-100' : 'scale-x-[.8] bg-bone opacity-80 shadow-[0_0_0_.5px_#11111155]'}`}>
            <span className={`absolute -top-[2px] size-[5px] ${hover === i ? 'bg-accent' : 'bg-bone ring-1 ring-carbon/40'} ${i === 4 ? '-right-[2px]' : '-left-[2px]'}`} />
          </span>
          <span aria-hidden className={`size-[5px] shrink-0 transition-colors duration-200 ${hover === i ? 'bg-accent' : i === 5 ? 'bg-bronze' : 'bg-carbon/25'}`} />
          <span className={`font-mono text-[11px] font-medium tabular-nums tracking-normal ${hover === i ? 'text-accent' : i === 5 ? 'text-[#7d6338]' : 'text-carbon/70'}`}>{NUM[i]}</span>
          <span aria-hidden className="h-3 w-px bg-current opacity-20 max-sm:hidden" />
          <span className="max-sm:sr-only">{fl.name}</span>
          {load[i] > 0 && load[i] < 100 && <span aria-hidden className="font-mono text-[11px] tabular-nums">{load[i]} %</span>}
        </button>
      ))}

      <p className="sr-only">{`${positioning}. ${PROFILE.headline} ${PROFILE.place} · Fundador de LSTR LAB. Cada planta de este edificio es un proyecto.`}</p>
      {/* Interfaz mínima: marca arriba a la izquierda y el portfolio clásico arriba a la derecha. */}
      <div aria-hidden={present || failed} className={`pointer-events-none absolute left-3 top-3 z-10 flex min-h-11 flex-col items-start justify-center rounded-[3px] bg-bone/85 px-3.5 py-1.5 backdrop-blur-sm transition-opacity duration-300 ${present || failed ? 'opacity-0' : ''}`}>
        <Logo className="h-[13px] w-auto text-carbon" />
        {/* Información profesional esencial desde el primer pintado, sin esperar a la escena 3D. */}
        {!fpOn && (
          <span aria-hidden className="mt-1 flex flex-col leading-tight max-sm:hidden">
            <span className="font-mono text-[10.5px] font-medium uppercase tracking-[0.07em] text-carbon/70">{positioning}</span>
            <span className="mt-0.5 text-[12.5px] font-medium text-carbon/85">{PROFILE.name}</span>
          </span>
        )}
        {fpOn &&<span className="mt-1 font-mono text-[11.5px] font-medium uppercase tracking-[0.05em] text-carbon/80">{fpLvl}</span>}
      </div>
      <div className={`absolute right-3 top-3 z-40 flex gap-2 ${failed ? 'hidden' : ''}`}>
      {fpOn && (
        <button type="button" onClick={() => api.current?.fp(false)} className="inline-flex min-h-11 items-center whitespace-nowrap rounded-[3px] bg-bone/90 px-4 text-[14px] font-medium text-carbon shadow-[0_8px_24px_-12px_#000a] backdrop-blur-sm transition-colors duration-200 hover:bg-accent">
          <span className="max-sm:hidden">Salir de exploración</span>
          <span className="sm:hidden">Salir</span>
        </button>
      )}
      <a
        href="/portfolio/#perfil"
        className="inline-flex min-h-11 items-center whitespace-nowrap rounded-[3px] bg-carbon px-4 text-[14px] font-medium text-bone shadow-[0_8px_24px_-12px_#000a] transition-colors duration-200 hover:bg-accent hover:text-carbon"
      >
        {fpOn ? (
          <>
            <span className="max-sm:hidden">Ver perfil profesional ↗</span>
            <span className="sm:hidden">Perfil ↗</span>
          </>
        ) : (
          'Modo ligero sin 3D'
        )}
      </a>
      </div>

      {/* Puntos discretos sobre los objetos con contenido real. */}
      {z &&
        z.spots.map((s, j) => (
          <button
            key={`${open}-${s.label}`}
            ref={(el) => {
              spots.current[j] = el;
            }}
            type="button"
            onClick={() => pickSpot(s)}
            onMouseEnter={s.kind === 'gameplay' ? () => api.current?.hot(true) : undefined}
            onMouseLeave={s.kind === 'gameplay' ? () => api.current?.hot(false) : undefined}
            aria-label={s.label}
            style={{ opacity: 0 }}
            className="group absolute left-0 top-0 grid size-11 place-items-center rounded-full transition-opacity duration-300"
          >
            <span className={`grid size-[22px] place-items-center rounded-full border-2 border-white shadow-[0_2px_10px_#11111166] transition-transform group-hover:scale-110 ${focus === s ? 'bg-accent' : 'bg-carbon/80'}`}>
              <span className="size-1.5 rounded-full bg-white" />
            </span>
            {s.kind === 'gameplay' ? (
              <span className={`pointer-events-none absolute left-1/2 top-full mt-1.5 -translate-x-1/2 whitespace-nowrap rounded-[2px] bg-carbon px-2.5 py-1.5 text-left font-mono text-[11.5px] font-medium leading-tight text-bone transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 ${tableHot ? 'opacity-100' : 'opacity-0'}`}>
                <span className="block text-[#3fbf6f]">LIFE//SIM</span>
                <span className="block tracking-[0.06em]">VER GAMEPLAY ▸</span>
              </span>
            ) : (
              <span className="pointer-events-none absolute left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap rounded-[2px] bg-carbon px-2 py-1 font-mono text-[11.5px] font-medium text-bone opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                {s.label}
              </span>
            )}
          </button>
        ))}

      {z && !present && (
        <section
          data-edge-bound
          aria-label={`Proyecto: ${z.name}`}
          className={`absolute flex flex-col bg-hud/95 shadow-[0_12px_40px_#11111130] ring-1 ring-carbon/10 backdrop-blur transition-[opacity,transform] duration-500 starting:opacity-0 ${
            wide
              ? 'bottom-3 right-3 top-[64px] w-[min(400px,42vw)] rounded-[4px] starting:translate-x-6'
              : `inset-x-0 bottom-0 rounded-t-[6px] starting:translate-y-6 ${sheet ? 'max-h-[72svh]' : 'max-h-[192px]'}`
          }`}
        >
          <div className="flex items-center gap-1 border-b border-[#111111]/10 p-2">
            <nav aria-label="Ascensor" className="flex min-w-0 flex-1 gap-0.5 sm:gap-1">
              {[4, 0, 1, 2, 3, ...(chosen ? [5] : [])].map((i) => (
                <button
                  key={i}
                  type="button"
                  aria-current={open === i ? 'true' : undefined}
                  aria-label={VIEWS[i].name}
                  title={VIEWS[i].name}
                  onClick={() => api.current?.open(i)}
                  className={`relative grid h-11 min-w-0 max-w-11 flex-1 place-items-center rounded-[2px] font-mono text-[12.5px] font-medium tabular-nums transition-colors duration-200 ${open === i ? (i === 5 ? 'bg-bronze text-carbon' : 'bg-carbon text-bone') : i === 5 ? 'text-[#7d6338] hover:bg-bronze/15' : 'hover:bg-carbon/6 hover:text-accent-ink'} ${open === i ? 'after:absolute after:inset-x-2 after:bottom-1 after:h-[2px] after:bg-accent' : ''}`}
                >
                  {NUM[i]}
                </button>
              ))}
            </nav>
            {!wide && (
              <button type="button" aria-expanded={sheet} onClick={() => setSheet(!sheet)} className="ml-auto min-h-11 shrink-0 whitespace-nowrap rounded-[3px] px-2.5 text-[13px] font-semibold text-[#3d3e40] hover:bg-[#111111]/5">
                {sheet ? 'Menos ▾' : 'Más ▴'}
              </button>
            )}
            <button type="button" onClick={() => api.current?.esc()} aria-label={focus ? 'Volver a la planta' : 'Volver al edificio'} className={`${wide ? 'ml-auto' : ''} min-h-11 min-w-11 shrink-0 whitespace-nowrap rounded-[3px] px-2.5 text-[13px] font-semibold text-[#3d3e40] hover:bg-[#111111]/5`}>
              ← <span className="max-[430px]:hidden">{focus ? 'Planta' : 'Edificio'}</span> <span className="[@media(pointer:coarse)]:hidden">(Esc)</span>
            </button>
          </div>

          <div className="overflow-y-auto overscroll-contain p-5">
            <p className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-mute">{z.kicker}</p>
            <h2 ref={title} tabIndex={-1} className="mt-1.5 text-[clamp(24px,2.1vw,32px)] font-bold leading-[1.05] tracking-[-0.025em]">{z.name}</h2>
            {open < 4 ? <ProjectBrief index={open} compact/> : (<p className="mt-2.5 inline-flex items-center gap-2 rounded-[2px] border border-carbon/15 px-2 py-1 font-mono text-[11.5px] font-medium uppercase tracking-[0.04em] text-carbon/75">
              <span className="size-1.5 bg-accent" />
              {z.status}
            </p>)}

            {focus && detail(focus, () => api.current?.unfocus())}

            <p className="mt-4 text-[15px] leading-relaxed text-[#3d3e40]">{z.text}</p>
            {open === 2 && (
              <>
                <h3 className="mt-5 text-[12px] font-semibold uppercase tracking-[0.12em] text-[#5a5c5f]">El equipo</h3>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {AGENTS.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => pickSpot({ id: `agent:${a.id}`, label: a.name, title: `${a.name} · ${a.model}`, text: a.text, at: [0.55, 0.9, -0.6] })}
                      className={`min-h-11 rounded-[3px] border px-3 text-[13px] font-medium transition-colors duration-200 ${focus?.id === `agent:${a.id}` ? 'border-carbon bg-carbon text-bone' : 'border-carbon/15 hover:border-accent hover:text-accent-ink'}`}
                    >
                      {a.name}
                    </button>
                  ))}
                </div>
              </>
            )}
            {open >= 4 && z.tech.length > 0 && (
              <>
                <h3 className="mt-5 text-[12px] font-semibold uppercase tracking-[0.12em] text-[#5a5c5f]">Tecnologías</h3>
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {z.tech.map((t) => (
                    <li key={t} className="rounded-[2px] border border-carbon/15 px-2 py-1 font-mono text-[12px]">
                      {t}
                    </li>
                  ))}
                </ul>
              </>
            )}
            {z.role && (
              <>
                <h3 className="mt-5 text-[12px] font-semibold uppercase tracking-[0.12em] text-[#5a5c5f]">Mi participación</h3>
                <p className="mt-1.5 text-[14px] leading-relaxed text-[#3d3e40]">{z.role}</p>
              </>
            )}
            {z.shots.length > 0 && (
              <>
                <h3 className="mt-5 text-[12px] font-semibold uppercase tracking-[0.12em] text-[#5a5c5f]">Capturas reales</h3>
                <div className="mt-2 grid grid-cols-4 gap-1.5">
                  {z.shots.map(([src, cap]) => (
                    <button key={src} type="button" aria-label={`Ver captura: ${cap}`} onClick={() => pickSpot({ label: cap, title: cap, img: src })} className="overflow-hidden rounded-[3px] ring-[#e76f51] hover:ring-2 focus-visible:ring-2">
                      <img src={src} alt="" loading="lazy" className="h-16 w-full object-cover" />
                    </button>
                  ))}
                </div>
              </>
            )}
            <p className="mt-5 text-[13px] text-[#5a5c5f]">
              {z.spots.length} puntos en la escena <span className="inline-block size-2.5 rounded-full border-2 border-white bg-[#111111]/80 align-middle shadow" /> · arrastra para girar
              {wide ? ', clic derecho para desplazarte' : ', dos dedos para acercar'}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {z.play && (
                <button type="button" onClick={z.play[1]} className={btn(true)}>
                  {z.play[0]}
                </button>
              )}
              <button type="button" onClick={z.section[1]} className={btn(false)}>
                {z.section[0]}
              </button>
              {z.extra && (
                <button type="button" onClick={z.extra[1]} className={btn(false)}>
                  {z.extra[0]}
                </button>
              )}
              <button type="button" onClick={() => api.current?.fp(true)} className={btn(false)}>
                Explorar en primera persona
              </button>
              {z.repo && (
                <a href={z.repo} target="_blank" rel="noreferrer" className={btn(false)}>
                  Repositorio ↗
                </a>
              )}
            </div>
          </div>
        </section>
      )}

      {!z && !failed && !fpOn && (
        <p
          aria-hidden={!hint}
          className={`pointer-events-none absolute bottom-[118px] left-1/2 z-10 w-max max-w-[calc(100%-24px)] -translate-x-1/2 rounded-[3px] bg-carbon/80 px-3.5 py-2 text-center text-[13px] font-medium text-bone backdrop-blur-sm transition-opacity duration-500 min-[840px]:bottom-4 ${hint && ready ? '' : 'opacity-0'}`}
        >
          <span className="max-sm:hidden">Arrastra para girar · Selecciona una planta para entrar</span>
          <span className="whitespace-nowrap sm:hidden">Arrastra · toca una planta</span>
        </p>
      )}
      {intro && ready && (
        <button
          type="button"
          onClick={() => skipIntro.current?.()}
          className="absolute bottom-[164px] left-1/2 z-20 min-h-10 -translate-x-1/2 rounded-[3px] bg-carbon/85 px-4 text-[13px] font-medium text-bone backdrop-blur-sm transition-colors hover:bg-carbon min-[840px]:bottom-16"
        >
          Saltar intro
        </button>
      )}
      {present && (
        <div className="pointer-events-none absolute inset-0 z-20">
          <div className="absolute left-3 top-3 rounded-[3px] bg-carbon/85 px-3 py-2 text-bone backdrop-blur sm:left-5 sm:top-4">
            <h2 className="text-[22px] font-bold leading-none tracking-[-0.02em]">LIFE//SIM</h2>
            <p className="mt-1 font-mono text-[11.5px] uppercase tracking-[0.1em] text-bone/70">Urban Life Simulation</p>
          </div>
          <div role="toolbar" aria-label="Controles del gameplay" className="pointer-events-auto absolute inset-x-3 bottom-3 mx-auto flex w-fit max-w-[calc(100%-24px)] flex-wrap items-center justify-center gap-1 rounded-[4px] bg-carbon/90 p-1.5 text-bone backdrop-blur sm:bottom-4">
            <button type="button" autoFocus disabled={vidErr} onClick={() => api.current?.toggle()} className={pbtn(false)}>
              {paused ? '▶ Reproducir' : '❚❚ Pausar'}
            </button>
            <button
              type="button"
              disabled={vidErr}
              onClick={() => {
                const el = vidRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
                if (el?.requestFullscreen) el.requestFullscreen().catch(() => {});
                else el?.webkitEnterFullscreen?.();
              }}
              className={pbtn(false)}
            >
              ⛶ Pantalla completa
            </button>
            <button
              type="button"
              onClick={() => {
                api.current?.unpresent();
                play(P.lifesim.demo, 'LIFE//SIM')();
              }}
              className={pbtn(true)}
            >
              Jugar ahora
            </button>
            <a href="/lifesim/" target="_blank" rel="noreferrer" onClick={() => ach.flag('play:lifesim')} className={pbtn(false)}>
              Abrir en pestaña ↗
            </a>
            <button type="button" onClick={() => api.current?.unpresent()} className={pbtn(false)}>
              ← Volver al estudio
            </button>
            {vidErr && <p className="w-full px-2 pb-1 text-center text-[12.5px] text-bone/75">No se pudo reproducir el vídeo: la pantalla muestra un fotograma real del juego.</p>}
          </div>
        </div>
      )}
      {/* Controles secundarios, abajo a la izquierda: sonido, iluminación y encuadre. */}
      {!z && !failed && !fpOn && ready && (
        <button
          type="button"
          onClick={() => api.current?.fp(true)}
          className="absolute bottom-[64px] right-3 z-10 inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-[3px] bg-carbon px-4 text-[14px] font-medium text-bone shadow-[0_8px_24px_-12px_#000a] transition-colors duration-200 hover:bg-accent hover:text-carbon"
        >
          <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <circle cx="13" cy="4" r="2" />
            <path d="M9 21l2-6 3 2v4M7 12l3-4 4 1 2 4M11 15l1-5" />
          </svg>
          <span className="max-[480px]:hidden">Explorar en primera persona</span>
          <span className="min-[481px]:hidden">Explorar</span>
        </button>
      )}
      {/* Exploración en primera persona: punto de mira, acción contextual, ayuda, ficha y controles táctiles. */}
      {fpOn && (
        <>
          <span aria-hidden className={`pointer-events-none absolute left-1/2 top-1/2 z-20 size-[5px] -translate-x-1/2 -translate-y-1/2 rounded-full ring-1 ring-black/50 transition-colors duration-150 ${fpKey === 'E' ? 'bg-accent' : 'bg-white/85'}`} />
          <span aria-hidden className={`pointer-events-none absolute left-1/2 top-1/2 z-20 size-[20px] -translate-x-1/2 -translate-y-1/2 rounded-full ring-[1.5px] ring-accent/90 transition-[opacity,scale] duration-150 ${fpKey === 'E' && !fpPaused ? 'scale-100 opacity-100' : 'scale-50 opacity-0'}`} />
          {fpPrompt && !fpCard && !fpPaused && !(touch && fpKey === 'E') && (
            <div role="status" className="pointer-events-none absolute inset-x-0 bottom-[20%] z-20 flex flex-wrap justify-center gap-2 px-3">
              <span className="rounded-[3px] bg-carbon/80 px-3 py-1.5 text-[13.5px] font-medium text-bone backdrop-blur-sm">
                <kbd className="mr-2 rounded-[2px] bg-bone px-1.5 font-mono text-[12px] font-semibold text-carbon">{fpKey}</kbd>
                {fpLabel}
              </span>
              {fpKey === 'E' && !touch && (
                <span className="rounded-[3px] bg-carbon/60 px-3 py-1.5 text-[13px] text-bone/85 backdrop-blur-sm">
                  <kbd className="mr-2 rounded-[2px] bg-bone/80 px-1.5 font-mono text-[12px] font-semibold text-carbon">F</kbd>
                  Inspeccionar objeto
                </span>
              )}
            </div>
          )}
          {!touch && fpFreeUi && !fpCard && !fpHelp && fpHint && (
            <p className="pointer-events-none absolute left-1/2 top-[68%] z-20 -translate-x-1/2 whitespace-nowrap rounded-[3px] bg-carbon/70 px-3 py-1.5 text-[12.5px] text-bone backdrop-blur-sm">{edge.on ? 'Cursor a los bordes: moverte · arrastra: mirar · clic: interactuar' : 'Arrastra para mirar · clic: interactuar · H: controles'}</p>
          )}
          {fpPaused && (
            <div role="dialog" aria-label="Exploración en pausa" className="absolute left-1/2 top-1/2 z-30 w-[min(340px,calc(100%-24px))] -translate-x-1/2 -translate-y-1/2 rounded-[4px] bg-carbon/92 p-5 text-bone shadow-[0_12px_40px_#0006] backdrop-blur">
              <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-bone/60">Pausa{fpLvl && ` · ${fpLvl}`}</p>
              <p role={fpErr ? 'alert' : undefined} className="mt-2 text-[13px] leading-relaxed text-bone/80">{fpErr || 'El ratón está libre. Al continuar, la cámara vuelve a seguirlo sin pulsar ningún botón.'}</p>
              <div className="mt-4 flex flex-col gap-2">
                <button type="button" autoFocus onClick={() => api.current?.fpResume()} className="min-h-11 rounded-[3px] bg-bone px-4 text-[14px] font-semibold text-carbon transition-colors duration-200 hover:bg-accent">
                  Continuar explorando
                </button>
                {fpErr && (
                  <button type="button" onClick={() => api.current?.fpDrag()} className="min-h-10 rounded-[3px] bg-white/10 px-4 text-[13.5px] font-medium transition-colors duration-200 hover:bg-white/20">
                    Mirar arrastrando el ratón
                  </button>
                )}
                <button type="button" onClick={() => api.current?.fp(false)} className="min-h-10 rounded-[3px] bg-white/10 px-4 text-[13.5px] font-medium transition-colors duration-200 hover:bg-white/20">
                  Salir a la vista del edificio
                </button>
              </div>
              <p className="mt-3 text-[12px] text-bone/55">H: controles y sensibilidad</p>
            </div>
          )}
          <button type="button" aria-expanded={fpHelp} onClick={() => setFpHelp((h) => !h)} className="absolute bottom-3 left-3 z-20 inline-flex min-h-10 items-center rounded-[3px] bg-carbon/70 px-3 text-[13px] font-medium text-bone backdrop-blur-sm hover:bg-carbon [@media(pointer:coarse)]:bottom-auto [@media(pointer:coarse)]:top-[66px]">
            Controles{!touch && ' (H)'}
          </button>
          {fpHelp && (
            <div className="absolute bottom-16 left-3 z-30 w-[min(330px,calc(100%-24px))] rounded-[4px] bg-carbon/92 p-4 text-[13px] leading-relaxed text-bone shadow-[0_12px_40px_#0006] backdrop-blur [@media(pointer:coarse)]:bottom-auto [@media(pointer:coarse)]:top-[114px]">
              <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-bone/60">Controles</p>
              {touch ? (
                <ul className="mt-2 space-y-0.5">
                  <li>Joystick izquierdo: caminar (al borde, correr)</li>
                  <li>Arrastra en la escena: mirar</li>
                  <li>Botón de acción: interactuar</li>
                  <li>Recolocar: volver a un punto seguro</li>
                </ul>
              ) : (
                <ul className="mt-2 space-y-0.5">
                  <li><b>WASD</b> / flechas: caminar · <b>Mayús</b>: correr</li>
                  <li>{edge.on ? <><b>Cursor en un borde</b>: moverte · <b>arrastrar</b>: mirar</> : <><b>Ratón</b>: mirar · <b>Esc</b>: pausa y soltar el ratón</>}</li>
                  <li><b>E</b> o clic: interactuar · <b>F</b>: inspeccionar</li>
                  <li><b>V</b>: vista arquitectónica · <b>R</b>: punto seguro</li>
                </ul>
              )}
              <div className="mt-3 space-y-2 border-t border-white/10 pt-3">
                <label className="flex items-center justify-between gap-3">
                  Balanceo de la cabeza
                  <input type="checkbox" checked={bob} onChange={(e) => (setBob(e.target.checked), localStorage.setItem('lstr:bob', e.target.checked ? '1' : '0'))} className="size-4 accent-[#e76f51]" />
                </label>
                <label className="flex items-center justify-between gap-3">
                  Sensibilidad
                  <input type="range" min={0.4} max={2.2} step={0.1} value={sens} onChange={(e) => (setSens(+e.target.value), localStorage.setItem('lstr:sens', e.target.value))} className="w-32 accent-[#e76f51]" />
                </label>
                <label className="flex items-center justify-between gap-3">
                  Desplazamiento por bordes
                  <input type="checkbox" checked={edge.on} onChange={(e) => setEdgeP({ on: e.target.checked })} className="size-4 accent-[#e76f51]" />
                </label>
                <label className={`flex items-center justify-between gap-3 ${edge.on ? '' : 'opacity-50'}`}>
                  Velocidad de bordes
                  <input type="range" min={0.4} max={2.2} step={0.1} value={edge.k} disabled={!edge.on} onChange={(e) => setEdgeP({ k: +e.target.value })} className="w-32 accent-[#e76f51]" />
                </label>
                <label className="flex items-center justify-between gap-3">
                  Sonido
                  <input type="checkbox" checked={achv.prefs.sound} onChange={(e) => ach.setPref('sound', e.target.checked)} className="size-4 accent-[#e76f51]" />
                </label>
              </div>
            </div>
          )}
          {fpCard && (
            <div role="dialog" aria-label={fpCard.title} className="absolute left-1/2 top-1/2 z-30 max-h-[82svh] w-[min(440px,calc(100%-24px))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-[4px] bg-hud/95 px-3 pb-3 shadow-[0_12px_40px_#11111140] ring-1 ring-carbon/10 backdrop-blur">
              {detail(fpCard, () => api.current?.fpClose())}
              <p className="mt-2 text-center text-[12px] text-mute">{touch ? 'Cierra la ficha para seguir caminando' : 'Esc o × para seguir caminando'}</p>
            </div>
          )}
          {touch && (
            <>
              <div
                role="presentation"
                onPointerDown={(e) => {
                  joyId.current = e.pointerId;
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {}
                  joy(e);
                }}
                onPointerMove={(e) => joyId.current === e.pointerId && joy(e)}
                onPointerUp={joyEnd}
                onPointerCancel={joyEnd}
                className="absolute bottom-6 left-6 z-20 size-[124px] touch-none rounded-full bg-carbon/25 ring-1 ring-white/35 backdrop-blur-[2px]"
              >
                <span ref={knob} className="pointer-events-none absolute left-1/2 top-1/2 size-12 -translate-x-1/2 -translate-y-1/2 rounded-full bg-bone/70 shadow-[0_2px_10px_#0005]" />
              </div>
              <div className="absolute bottom-[68px] right-3 z-20 flex flex-col items-end gap-2">
                {fpKey === 'E' && !fpCard && (
                  <button type="button" onClick={() => api.current?.fpAct()} className="min-h-14 max-w-[58vw] rounded-full bg-accent/90 px-5 text-[14px] font-semibold text-carbon shadow-[0_6px_20px_#0005]">
                    {fpLabel}
                  </button>
                )}
                <button type="button" onClick={() => api.current?.respawn()} className="min-h-11 rounded-full bg-carbon/55 px-4 text-[13px] font-medium text-bone backdrop-blur">
                  Recolocar
                </button>
              </div>
            </>
          )}
        </>
      )}
      {!failed && !present && !fpOn && (wide || !z) && (
        <div role="toolbar" aria-label="Controles de la escena" className="absolute bottom-3 left-3 z-10 flex gap-0.5 rounded-[3px] border border-carbon/10 bg-bone/85 p-0.5 text-[13px] font-medium text-[#111111] backdrop-blur">
          <button
            type="button"
            aria-pressed={achv.prefs.sound}
            aria-label={achv.prefs.sound ? 'Desactivar sonido' : 'Activar sonido'}
            title={achv.prefs.sound ? 'Desactivar sonido' : 'Activar sonido'}
            onClick={() => ach.setPref('sound', !achv.prefs.sound)}
            className={ctl}
          >
            <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M4 9v6h4l5 4V5L8 9H4z" />
              {achv.prefs.sound ? <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /> : <path d="M17 9l5 6M22 9l-5 6" />}
            </svg>
          </button>
          <div className="relative" ref={moodBox}>
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={moodMenu}
              aria-label={`Iluminación: ${MOOD_LABELS.find(([m]) => m === mood)![1]}${moodAuto ? ' (hora local)' : ''}. Cambiar`}
              title="Iluminación"
              onClick={() => setMoodMenu((o) => !o)}
              className={`${ctl} gap-2 px-3`}
            >
              <MoodIcon mood={mood} />
              <span className="font-mono text-[11.5px] uppercase tracking-[0.04em] max-[380px]:sr-only">{MOOD_LABELS.find(([m]) => m === mood)![1]}</span>
            </button>
            {moodMenu && (
              <div role="menu" aria-label="Iluminación" className="absolute bottom-full left-0 mb-1.5 w-[188px] rounded-[3px] border border-carbon/10 bg-bone/95 p-1 shadow-[0_12px_32px_-12px_#0007] backdrop-blur">
                {([['auto', 'Hora local'], ...MOOD_LABELS] as [Mood | 'auto', string][]).map(([k, label]) => {
                  const on = k === 'auto' ? moodAuto : !moodAuto && k === mood;
                  return (
                    <button
                      key={k}
                      type="button"
                      role="menuitemradio"
                      aria-checked={on}
                      onClick={() => chooseMood(k)}
                      className="flex min-h-10 w-full items-center gap-2.5 rounded-[2px] px-2.5 text-left text-[13px] transition-colors duration-150 hover:bg-carbon hover:text-bone aria-checked:font-semibold"
                    >
                      <span aria-hidden className={`size-1.5 rounded-full ${on ? 'bg-accent' : 'bg-transparent'}`} />
                      {k === 'auto' ? <span className="size-[18px]" aria-hidden /> : <MoodIcon mood={k} />}
                      <span className="flex-1">{label}</span>
                      {k === 'auto' && <span className="font-mono text-[11px] opacity-60">{MOOD_LABELS.find(([m]) => m === localMood())![1]}</span>}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <button
            type="button"
            aria-label={`Calidad gráfica: ${Q_LABELS[gq]}. Cambiar`}
            title="Calidad gráfica (Auto, Ultra, Balanced, Performance)"
            onClick={() => {
              const q = Q_ORDER[(Q_ORDER.indexOf(gq) + 1) % Q_ORDER.length];
              setGq(q);
              if (q === 'auto') localStorage.removeItem('lstr:q');
              else localStorage.setItem('lstr:q', q);
              api.current?.quality(q);
            }}
            className={`${ctl} gap-2 px-3`}
          >
            <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M4 17a8 8 0 1 1 16 0" />
              <path d={gq === 'low' ? 'M12 17 7.5 12.5' : gq === 'medium' ? 'M12 17V10' : gq === 'high' ? 'M12 17l4.5-4.5' : 'M12 17l3-5'} />
            </svg>
            <span className="font-mono text-[11.5px] uppercase tracking-[0.04em] max-[520px]:sr-only">{Q_LABELS[gq]}</span>
          </button>
          {!touch && (
            <div className="relative">
              <button type="button" aria-label="Desplazamiento por bordes" title="Desplazamiento por bordes" aria-expanded={edgeMenu} aria-pressed={edge.on} onClick={() => setEdgeMenu((m) => !m)} className={`${ctl} ${edge.on ? '' : 'opacity-55'}`}>
                <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <rect x="7" y="7" width="10" height="10" rx="1" />
                  <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M10.5 4l1.5-1.5L13.5 4M10.5 20l1.5 1.5 1.5-1.5M4 10.5 2.5 12 4 13.5M20 10.5l1.5 1.5-1.5 1.5" />
                </svg>
              </button>
              {edgeMenu && (
                <div className="absolute bottom-full left-0 mb-2 w-[300px] space-y-2 rounded-[3px] border border-carbon/10 bg-bone/95 p-3 text-[13px] font-medium text-[#111111] shadow-[0_12px_32px_-12px_#0005] backdrop-blur">
                  <label className="flex items-center justify-between gap-3">
                  Desplazamiento por bordes
                  <input type="checkbox" checked={edge.on} onChange={(e) => setEdgeP({ on: e.target.checked })} className="size-4 accent-[#e76f51]" />
                </label>
                <label className={`flex items-center justify-between gap-3 ${edge.on ? '' : 'opacity-50'}`}>
                  Velocidad de bordes
                  <input type="range" min={0.4} max={2.2} step={0.1} value={edge.k} disabled={!edge.on} onChange={(e) => setEdgeP({ k: +e.target.value })} className="w-32 accent-[#e76f51]" />
                </label>
                  <p className="text-[12px] font-normal text-[#111111]/65">Lleva el cursor a un borde para moverte por la planta.</p>
                </div>
              )}
            </div>
          )}
          <button type="button" aria-label="Restablecer cámara" title="Restablecer cámara" onClick={() => api.current?.reset()} className={ctl}>
            <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5" />
              <path d="M4 3.5v5h5" />
            </svg>
          </button>
        </div>
      )}
      {z && load[open] !== undefined && load[open] < 100 && (
        <div role="status" className="pointer-events-none absolute left-1/2 top-[76px] z-20 w-[220px] -translate-x-1/2 rounded-[3px] bg-carbon/85 px-3.5 py-2.5 text-bone backdrop-blur-sm">
          <p className="flex items-baseline justify-between gap-3 text-[13px] font-medium">
            <span>{load[open] < 0 ? 'No se ha podido cargar la planta. Vuelve a entrar para reintentarlo.' : `Cargando ${z.name}`}</span>
            {load[open] >= 0 && <span className="font-mono tabular-nums">{load[open]} %</span>}
          </p>
          {load[open] >= 0 && (
            <div className="mt-2 h-0.5 bg-bone/20">
              <div className="h-0.5 bg-accent" style={{ width: `${load[open]}%` }} />
            </div>
          )}
        </div>
      )}
      <p ref={meter} aria-hidden className="pointer-events-none absolute left-1/2 top-3 z-50 -translate-x-1/2 whitespace-nowrap bg-carbon/85 px-2 font-mono text-[11px] text-bone" />
      {/* Sin WebGL: la misma información en HTML, con acceso a cada proyecto en el portfolio clásico. */}
      {failed && (
        <div className="absolute inset-0 z-20 grid overflow-y-auto bg-bone p-5 [place-items:safe_center]">
          <div className="max-w-[440px]">
            <Logo className="h-4 w-auto" />
            <p className="mt-5 text-[length:var(--text-heading)] font-bold leading-none tracking-[-0.03em]">{PROFILE.name}</p>
            <p className="mt-2 font-medium">{PROFILE.role}</p>
            <p className="mt-3 max-w-[44ch] text-[17px] leading-snug">Diseño mundos virtuales, desarrollo videojuegos y exploro nuevas formas de crear con inteligencia artificial.</p>
            <p className="mt-2 font-mono text-[12px] uppercase tracking-[0.08em] text-mute">Madrid, España · Fundador de LSTR LAB</p>
            <p className="mt-4 text-mute">El navegador no puede mostrar ahora el edificio en 3D. Cada planta es un proyecto: puedes verlos todos aquí.</p>
            <button
              type="button"
              className="mt-3 min-h-11 underline underline-offset-4 hover:text-accent-ink"
              onClick={() => {
                breaks.current = 0;
                boot.reopen('Recuperando la escena 3D');
                setFailed(false);
                setGen((g) => g + 1);
              }}
            >
              Volver a intentar el 3D
            </button>
            <ul className="mt-5 grid gap-1.5">
              {[0, 1, 2, 3, 4].map((i) => (
                <li key={i}>
                  <a href={`/portfolio/${SECTIONS[i]}`} className="flex min-h-11 items-center gap-3 rounded-[3px] border border-carbon/15 px-3 transition-colors duration-200 hover:border-accent hover:text-accent-ink">
                    <span className="font-mono text-[12px] text-mute">{NUM[i]}</span>
                    {VIEWS[i].name}
                  </a>
                </li>
              ))}
            </ul>
            <a href="/portfolio/" className="btn mt-5">
              Ver portfolio clásico ↗
            </a>
          </div>
        </div>
      )}
      {/* Vídeo del gameplay: invisible en la página (se ve en la mesa 3D); solo se muestra en pantalla completa. */}
      <video ref={vidRef} muted playsInline preload="none" aria-hidden tabIndex={-1} className="pointer-events-none fixed left-0 top-0 size-px bg-black opacity-0 [image-rendering:pixelated] [&:fullscreen]:size-full [&:fullscreen]:opacity-100" />
    </section>
  );
}

// La vitrina de recepción vista de cerca: una peana por logro con la medalla o su silueta; al elegir una, su ficha.
function HallOfFame({ unlocked }: { unlocked: Record<string, string> }) {
  const [sel, setSel] = useState<string | null>(null);
  const a = ACHIEVEMENTS.find((x) => x.id === sel);
  const hidden = a?.secret && !unlocked[a.id];
  return (
    <div className="mt-3 rounded-[3px] bg-[#16130f] p-3 text-[#e9e4da] shadow-[inset_0_0_0_1px_#c9a14a44,inset_0_10px_30px_#ffb46b1a]">
      <p className="text-center font-pixel text-[9px] uppercase tracking-[0.24em] text-[#e9d7b0]">Visitor Hall of Fame</p>
      <div className="mt-2 grid grid-cols-5 gap-1.5">
        {ACHIEVEMENTS.map((x) => {
          const on = !!unlocked[x.id];
          return (
            <button
              key={x.id}
              type="button"
              aria-label={on ? x.name : x.secret ? 'Logro secreto' : `${x.name} (pendiente)`}
              aria-pressed={sel === x.id}
              onClick={() => setSel(x.id)}
              className={`grid place-items-center rounded-[3px] border-b-2 border-[#5b3f2c] bg-[#221c16] p-1 ${sel === x.id ? 'ring-2 ring-[#f2c14e]' : ''}`}
            >
              <Medal rarity={x.rarity} icon={x.icon} state={on ? 'on' : x.secret ? 'secret' : 'off'} size={40} className={on ? '' : 'opacity-40'} />
            </button>
          );
        })}
      </div>
      {a ? (
        <div className="mt-3 border-t border-white/10 pt-2.5" aria-live="polite">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em]" style={{ color: hidden ? '#8d929b' : RARITY[a.rarity].color }}>
            {hidden ? 'Logro secreto' : RARITY[a.rarity].label}
          </p>
          <p className="font-display text-[13px] font-bold uppercase">{hidden ? '???' : a.name}</p>
          <p className="mt-0.5 text-[12.5px] text-white/60">{hidden ? 'Hay cosas que solo se descubren explorando.' : unlocked[a.id] ? a.desc : a.hint}</p>
        </div>
      ) : (
        <p className="mt-3 text-center text-[12px] text-white/50">Elige una peana para ver su medalla.</p>
      )}
      <button type="button" onClick={() => openCollection(sel ?? undefined)} className="mt-3 w-full rounded-[3px] border border-white/15 py-2 text-[12.5px] font-semibold hover:bg-white/5">
        Ver la colección completa
      </button>
    </div>
  );
}
