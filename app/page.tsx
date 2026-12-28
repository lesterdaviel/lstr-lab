'use client';
import { useEffect, useState, type ComponentType } from 'react';
import { QuickLinks, availability, role, projects } from './ui/Profile';
import { GameViewer } from './ui/Play';
import Achievements from './ui/achievements/Achievements';
import BusinessCard from './ui/BusinessCard';

export default function Home() {
  const [Building, setBuilding] = useState<ComponentType | null>(null);
  useEffect(() => {
    let active = true;
    const nav = navigator as Navigator & {deviceMemory?:number;connection?:{saveData?:boolean}};
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const anchors = ['perfil','retail','dota-resultados','proyectos','contacto','resultados','repeticion',...projects.map(p=>p.id)];
    const section = () => {
      if (!anchors.includes(location.hash.slice(1))) return false;
      location.replace('/portfolio/'+location.hash);
      return true;
    };
    if (section()) return;
    const mode = new URLSearchParams(location.search).get('modo');
    const lite = matchMedia('(max-width: 760px), (max-height: 480px) and (pointer: coarse)').matches ||
      motion.matches || nav.connection?.saveData || (nav.deviceMemory ?? 8) <= 4 || (nav.hardwareConcurrency || 8) <= 4;
    if (mode === 'ligero' || (mode !== '3d' && lite)) {
      location.replace('/portfolio/');
      return;
    }
    const change = () => { if (motion.matches) location.replace('/portfolio/'); };
    addEventListener('hashchange',section);
    motion.addEventListener('change',change);
    import('./ui/Hero').then(m=>{if(active)setBuilding(()=>m.default)}).catch(()=>{if(active) location.replace('/portfolio/')});
    return ()=>{active=false; removeEventListener('hashchange',section); motion.removeEventListener('change',change)};
  },[]);
  return <>
    <div className="building-view">
      <div className="overview">
        <div><h1>Lester Gutiérrez</h1><p>{role} <span>{availability}</span></p></div>
        <QuickLinks scene />
      </div>
      {Building ? <Building/> : <div className="boot-placeholder"><p role="status">Cargando el edificio · 0%</p><a href="/portfolio/">Modo ligero sin 3D</a></div>}
    </div>
    <GameViewer/><Achievements/><BusinessCard/>
  </>;
}
