'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

// Anima la entrada de cada .reveal al hacer scroll. Sin JS todo se ve igual (la clase js la pone esto).
export default function Reveals() {
  const path = usePathname(); // al navegar entre modos, la página nueva trae sus propios .reveal
  useEffect(() => {
    document.documentElement.classList.add('js');
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && (e.target.classList.add('in'), io.unobserve(e.target))),
      { rootMargin: '0px 0px -8% 0px' },
    );
    document.querySelectorAll('.reveal').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [path]);
  return null;
}
