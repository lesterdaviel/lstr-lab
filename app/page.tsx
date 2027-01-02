'use client';
import { useEffect, useState, type ComponentType } from 'react';
import { Identity, QuickLinks } from './ui/Profile';
import { projects } from './data/projects';
import { GameViewer } from './ui/Play';
import Achievements from './ui/achievements/Achievements';
import BusinessCard from './ui/BusinessCard';
import BootScreen from './ui/BootScreen';
import { boot } from './lib/boot';
import { loadEngine } from './lib/engine';

const ANCHORS = ['perfil', 'retail', 'dota-resultados', 'proyectos', 'contacto', 'resultados', 'repeticion', ...projects.map((p) => p.id)];

// WebGL 2 por hardware: three.js lo exige, y con un renderizador por software el edificio iría a tirones.
// El contexto de la comprobación es el que usará el edificio (mismas opciones que three): crear dos costaba 0,1-0,4 s y
// dejaba uno ocupado justo cuando el navegador puede negar el siguiente.
const webgl = () => {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', { alpha: true, depth: true, stencil: false, antialias: true, premultipliedAlpha: true, failIfMajorPerformanceCaveat: true });
    boot.gl = gl;
    return !!gl;
  } catch {
    return false;
  }
};
// Modo ligero automático: pantallas de móvil, movimiento reducido, ahorro de datos o equipo modesto.
const light = () => {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  return (
    matchMedia('(max-width: 760px), (max-height: 480px) and (pointer: coarse), (prefers-reduced-motion: reduce)').matches ||
    !!nav.connection?.saveData ||
    (nav.deviceMemory ?? 8) <= 4 ||
    (nav.hardwareConcurrency || 8) <= 4
  );
};
// La elección manual del edificio vale para el resto de la visita (esta pestaña).
const KEY = 'lstr:modo';
const remembered = () => {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
};

// Decide el modo antes de pedir three.js: quien va al modo ligero no descarga nada del motor 3D.
export default function Home() {
  const [Building, setBuilding] = useState<ComponentType | null>(null);
  useEffect(() => {
    let active = true;
    const go = (to: string) => location.replace(to);
    const section = () => ANCHORS.includes(location.hash.slice(1)) && (go('/portfolio/' + location.hash), true);
    if (section()) return;
    const asked = new URLSearchParams(location.search).get('modo');
    try {
      if (asked === '3d') sessionStorage.setItem(KEY, '3d');
      else if (asked === 'ligero') sessionStorage.removeItem(KEY);
    } catch {}
    const manual = asked === '3d' || (!asked && remembered() === '3d');
    if (asked === 'ligero' || (!manual && light())) return go('/portfolio/');
    // Justo después de recargar el navegador puede negar el contexto una vez: se insiste antes de renunciar al 3D.
    let tries = 0;
    const start = () => {
      if (!active) return;
      if (webgl()) return enter();
      if (++tries > 3) return go('/portfolio/?sin3d=1');
      setTimeout(start, 250 * tries);
    };

    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => motion.matches && !manual && go('/portfolio/');
    addEventListener('hashchange', section);
    motion.addEventListener('change', change);
    // Las descargas salen antes de crear el contexto: crearlo bloquea el hilo (hasta ~1 s con la GPU fría) y las retrasaba.
    loadEngine().catch(() => {}); // si falla, lo gestiona el edificio al pedirlo
    const hero = import('./ui/Hero');
    hero.catch(() => {});
    const enter = () => {
      document.fonts.ready.then(() => boot.set('fonts', 1));
      hero.then((m) => active && setBuilding(() => m.default)).catch(() => active && go('/portfolio/'));
    };
    start();
    return () => {
      active = false;
      removeEventListener('hashchange', section);
      motion.removeEventListener('change', change);
    };
  }, []);
  return (
    <>
      <div className="building-view">
        <header className="overview">
          <h1>Lester Gutiérrez</h1>
          <Identity />
          <QuickLinks scene />
        </header>
        <main className="relative flex min-h-0 flex-1 flex-col">
          {Building && <Building />}
          <BootScreen />
        </main>
      </div>
      <GameViewer />
      <Achievements />
      <BusinessCard />
    </>
  );
}
