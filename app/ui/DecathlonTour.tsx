'use client';
import { useState } from 'react';

// Capturas reales de LIFE//SIM y reglas de README.md («Empleo en Decathlon»).
const STOPS = [
  {
    tab: 'Comprar',
    img: '/img/decathlon-cesta.webp',
    alt: 'Cesta en la caja 1 del Decathlon: chaqueta cortavientos 19,99 € y gorra de running 6,99 €',
    title: 'Una tienda que se recorre entera',
    text: 'Secciones con su cartel, prendas con precio, cesta y cajas con o sin dependiente. Si no te llega el saldo, no pagas.',
  },
  {
    tab: 'Preguntar',
    img: '/img/decathlon-running.webp',
    alt: 'Diálogo con el dependiente de la sección de running',
    title: 'Cada sección tiene quien te atiende',
    text: 'El dependiente de running pregunta cuántos kilómetros haces antes de aconsejarte. Cada sección tiene sus propias respuestas.',
  },
  {
    tab: 'Trabajar',
    img: '/img/decathlon-cajas.webp',
    alt: 'Zona de cajas del Decathlon con empleados de uniforme azul a las 16:53',
    title: 'Y también se puede trabajar aquí',
    text: 'Firmas con Marta y fichas a tu hora. Dependiente: lunes, miércoles y viernes de 10 a 16 por 60 €. Con cuatro buenos turnos llega el ascenso a responsable de montaña. Con tres faltas, se acaba el contrato.',
  },
];

export default function DecathlonTour() {
  const [i, setI] = useState(0);
  const s = STOPS[i];
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1.4fr_1fr]">
      <figure className="hud overflow-hidden">
        <img src={s.img} alt={s.alt} width={958} height={888} loading="lazy" className="block w-full [image-rendering:pixelated]" />
      </figure>
      <div>
        <div role="tablist" aria-label="Partes del Decathlon" className="flex gap-2">
          {STOPS.map((t, k) => (
            <button
              key={t.tab}
              role="tab"
              aria-selected={i === k}
              onClick={() => setI(k)}
              className={`flex min-h-11 items-center gap-2 border px-3 text-sm font-semibold ${i === k ? 'border-ink bg-ink text-night' : 'border-edge text-mute hover:text-ink'}`}
            >
              <span className="font-pixel text-[11px]">{k + 1}</span>
              {t.tab}
            </button>
          ))}
        </div>
        <h4 className="mt-6 text-2xl font-extrabold">{s.title}</h4>
        <p className="mt-3 text-lg text-mute">{s.text}</p>
        <button type="button" onClick={() => setI((i + 1) % STOPS.length)} className="mt-6 flex min-h-11 items-center gap-2 text-[14px] text-mute hover:text-ink">
          <span className="key">E</span> Siguiente
        </button>
      </div>
    </div>
  );
}
