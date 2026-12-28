'use client';
import {useEffect} from 'react';
import {projects} from '../data/projects';

export default function ClassicControls(){
  useEffect(()=>{
    const mq=matchMedia('(prefers-reduced-motion: reduce)');
    const video=document.querySelector<HTMLVideoElement>('video[data-gameplay]');
    const check=()=>{if(mq.matches) video?.pause(); else video?.play().catch(()=>{});};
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
  return null;
}
