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
const webgl = () => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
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
    if (!webgl()) return go('/portfolio/?sin3d=1');

    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => motion.matches && !manual && go('/portfolio/');
    addEventListener('hashchange', section);
    motion.addEventListener('change', change);
    document.fonts.ready.then(() => boot.set('fonts', 1));
    loadEngine().catch(() => {}); // si falla, lo gestiona el edificio al pedirlo
    import('./ui/Hero').then((m) => active && setBuilding(() => m.default)).catch(() => active && go('/portfolio/'));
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
