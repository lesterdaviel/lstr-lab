// Datos de contacto públicos del portfolio (autorizados por el propietario). La tarjeta de visita,
// la vCard y el pie de contacto se generan desde aquí; un campo vacío oculta su acción.
import { DOTA_STATS } from './dota-stats';

export const CONTACT = {
  name: 'Lester Gutiérrez',
  given: 'Lester',
  family: 'Gutiérrez',
  role: 'Creative technologist — moda, retail e interactivo', // titular único (web, CV, tarjeta y edificio)
  org: 'LSTR LAB',
  city: 'Madrid',
  country: 'Spain',
  email: '', // retirado a petición del propietario: vacío oculta «Copiar/Enviar correo», la fila y la vCard
  github: 'https://github.com/lesterdaviel',
  itch: DOTA_STATS.url,
  linkedin: '', // sin perfil público confirmado
  cv: 'https://lesterdaviel.github.io/lstr-lab-portfolio/cv/lester-gutierrez-cv.pdf', // el del portfolio: una sola copia que actualizar
};

// URL pública del portfolio: solo cuando el sitio está publicado (nunca localhost), para el QR y la vCard.
export const publicUrl = () => {
  if (typeof location === 'undefined') return '';
  return /^(localhost|127\.|\[::1\]|0\.0\.0\.0)/.test(location.hostname) ? '' : `${location.origin}${process.env.NEXT_PUBLIC_BASE ?? ''}/`;
};

const esc = (s: string) => s.replace(/([\\,;])/g, '\\$1');
export function vcard(url = publicUrl()) {
  const c = CONTACT;
  return [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${esc(c.family)};${esc(c.given)};;;`,
    `FN:${esc(c.name)}`,
    `ORG:${esc(c.org)}`,
    `TITLE:${esc(c.role)}`,
    c.email && `EMAIL;TYPE=INTERNET,WORK:${c.email}`,
    `ADR;TYPE=WORK:;;;${esc(c.city)};;;${esc(c.country)}`,
    url && `URL:${url}`,
    c.github && `URL;TYPE=GitHub:${c.github}`,
    c.itch && `URL;TYPE=itch.io:${c.itch}`,
    c.linkedin && `URL;TYPE=LinkedIn:${c.linkedin}`,
    'END:VCARD',
  ]
    .filter(Boolean)
    .join('\r\n') + '\r\n';
}
