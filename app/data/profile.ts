// Fuente única del perfil profesional. La usan el edificio 3D (marca, recepción) y el perfil profesional (/portfolio),
// así los dos modos no se contradicen. Solo información verificada: el CV (public/cv) y el contenido de los proyectos.
// experience, education y certifications están vacíos porque el CV no los recoge: cada bloque vacío se oculta y se
// muestra solo cuando el propietario lo rellene aquí. No se inventan títulos, empresas ni fechas.
import { CONTACT } from './contact';
import { LAB } from './projects';

export type Entry = { title: string; org: string; period: string; text?: string };

export const PROFILE = {
  brand: 'LSTR LAB',
  positioning: ['AI', 'Fashion', 'Retail', 'Data', 'Interactive Experiences'],
  name: CONTACT.name,
  role: CONTACT.role,
  place: 'Madrid, España',
  headline: 'Diseño mundos virtuales, desarrollo videojuegos y exploro nuevas formas de crear con inteligencia artificial.',
  // Perfil del CV, literal.
  summary:
    'Hago juegos de simulación y el equipo de agentes de IA que los programa. Diseño los juegos, los roles de los agentes, los contratos entre ellos y las pruebas que miden si una mejora vale la pena.',
  // Lo que demuestran los proyectos publicados (CV y portfolio), sin niveles ni años inventados.
  capabilities: [
    ['Juegos de simulación', 'Diseño de sistemas, economía de recursos y azar con contexto: LIFE//SIM y Dota 2 Career Sim, jugables en el navegador.'],
    ['Equipos de agentes de IA', 'Roles fijos, contratos entre agentes y el ciclo /autodev que planifica, programa, prueba y evalúa cada cambio.'],
    ['Evaluación y medición', `Pruebas con corrector oculto y cambios medidos uno a uno: de ${LAB.before} s a ${LAB.after} s de mediana sin perder calidad.`],
    ['Experiencias interactivas', 'Este edificio: una escena 3D en tiempo real, con navegación por plantas y exploración en primera persona.'],
  ] as [string, string][],
  tools: ['TypeScript', 'JavaScript', 'Phaser 3', 'Vite', 'Next.js', 'three.js', 'Claude Code', 'Codex', 'Opus + Sonnet', 'Chrome DevTools'],
  experience: [] as Entry[],
  education: [] as Entry[],
  certifications: [] as Entry[],
  contact: CONTACT,
};

export const positioning = PROFILE.positioning.join(' · ');
