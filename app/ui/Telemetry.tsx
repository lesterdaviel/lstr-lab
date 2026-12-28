'use client';
import { useEffect } from 'react';
import { track } from '../lib/analytics';

// Mide sin tocar cada componente: modo de la página, clics delegados en enlaces, juegos abiertos en el visor,
// Core Web Vitals y errores. Todo queda en local (ver lib/analytics).
export default function Telemetry() {
  useEffect(() => {
    track('page_view', { mode: location.pathname.startsWith('/portfolio') ? 'profile' : 'building' });
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a) return;
      const h = a.getAttribute('href') ?? '';
      if (h.startsWith('mailto:')) track('contact_click', { via: 'email' });
      else if (h.endsWith('.pdf')) track('cv_download', { via: 'link' });
      else if (/github\.com|itch\.io/.test(h)) track('profile_link', { to: new URL(a.href).hostname });
      else if (h.startsWith('/portfolio')) track('mode_switch', { to: 'profile' });
      else if (h === '/' || h.startsWith('/?') || h.startsWith('/#')) track('mode_switch', { to: 'building' });
      else if (/\/(lifesim|dota-career-sim)\//.test(h)) track('project_open', { src: h, via: 'tab' });
    };
    const onPlay = (e: Event) => track('project_open', { src: (e as CustomEvent<{ src: string }>).detail?.src ?? '', via: 'viewer' });
    const onErr = (e: ErrorEvent) => track('js_error', { msg: String(e.message).slice(0, 120) });
    document.addEventListener('click', onClick, true);
    addEventListener('play', onPlay);
    addEventListener('error', onErr);

    // Core Web Vitals con PerformanceObserver: LCP (último candidato), CLS (suma sin interacción) e INP aproximado
    // (la interacción más lenta). Se registran una vez, cuando la pestaña pasa a segundo plano.
    let lcp = 0;
    let cls = 0;
    let inp = 0;
    const obs: PerformanceObserver[] = [];
    const watch = (type: string, cb: (l: PerformanceEntry[]) => void, extra = {}) => {
      try {
        const o = new PerformanceObserver((l) => cb(l.getEntries()));
        o.observe({ type, buffered: true, ...extra } as PerformanceObserverInit);
        obs.push(o);
      } catch {
        // tipo no soportado por el navegador
      }
    };
    watch('largest-contentful-paint', (l) => (lcp = l[l.length - 1]?.startTime ?? lcp));
    watch('layout-shift', (l) =>
      l.forEach((e) => {
        const s = e as PerformanceEntry & { value: number; hadRecentInput: boolean };
        if (!s.hadRecentInput) cls += s.value;
      }),
    );
    watch('event', (l) => l.forEach((e) => (inp = Math.max(inp, e.duration))), { durationThreshold: 40 });
    let sent = false;
    const flush = () => {
      if (sent || document.visibilityState !== 'hidden') return;
      sent = true;
      track('web_vital', { lcp: Math.round(lcp), cls: +cls.toFixed(3), inp: Math.round(inp) });
    };
    document.addEventListener('visibilitychange', flush);
    return () => {
      document.removeEventListener('click', onClick, true);
      removeEventListener('play', onPlay);
      removeEventListener('error', onErr);
      document.removeEventListener('visibilitychange', flush);
      obs.forEach((o) => o.disconnect());
    };
  }, []);
  return null;
}
