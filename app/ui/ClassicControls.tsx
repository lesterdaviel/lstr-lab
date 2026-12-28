'use client';
import {useEffect,useState} from 'react';
import {projects} from '../data/projects';

const USER=['wheel','touchstart','pointerdown','keydown','hashchange'];

export default function ClassicControls(){
  const [no3d,setNo3d]=useState(false);
  useEffect(()=>setNo3d(new URLSearchParams(location.search).has('sin3d')),[]);
  useEffect(()=>{
    const mq=matchMedia('(prefers-reduced-motion: reduce)');
    const video=document.querySelector<HTMLVideoElement>('video[data-gameplay]');
    const save=!!(navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData;
    const check=()=>{if(mq.matches||save) video?.pause(); else video?.play().catch(()=>{});};
    check();
    const jump=(e:KeyboardEvent)=>{
      if (e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.repeat||document.querySelector('dialog[open]')||
        (e.target instanceof HTMLElement && e.target.closest('input,textarea,select,[contenteditable]'))) return;
      if(/^[1-4]$/.test(e.key)) location.hash=projects[Number(e.key)-1].id;
    };
    const focusSection=()=>{
      const el=document.getElementById(location.hash.slice(1));
      if(!el)return;
      el.tabIndex=-1;
      el.focus({preventScroll:true});
    };
    focusSection();
    addEventListener('hashchange',focusSection);
    addEventListener('keydown',jump);
    mq.addEventListener('change',check);
    return ()=>{removeEventListener('keydown',jump);removeEventListener('hashchange',focusSection);mq.removeEventListener('change',check)};
  },[]);
  // Enlace directo: al cargar, fuentes y componentes cambian la altura de lo que queda por encima y la sección se
  // desplazaba (hasta 78 px en móvil). Se mantiene en su sitio hasta que la página se asienta o el visitante toca algo.
  useEffect(()=>{
    const el=document.getElementById(location.hash.slice(1));
    if(!el)return;
    const hold=()=>el.scrollIntoView({behavior:'instant',block:'start'});
    const ro=new ResizeObserver(hold);
    const stop=()=>{ro.disconnect();clearTimeout(id);for(const e of USER)removeEventListener(e,stop)};
    const id=setTimeout(stop,4000);
    for(const e of USER)addEventListener(e,stop,{passive:true});
    ro.observe(document.body);
    return stop;
  },[]);
  return no3d ? <p role="status" className="no3d">Este navegador o equipo no ofrece WebGL 2 por hardware, así que ves el portfolio sin el edificio 3D. El contenido es el mismo.</p> : null;
}
