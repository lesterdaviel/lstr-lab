import type { NextConfig } from 'next';

// Sitio estático: los juegos viven como archivos en public/ (lifesim/, dota-career-sim/).
// NEXT_PUBLIC_BASE solo lo pone scripts/pages.mjs (GitHub Pages sirve el sitio bajo /lstr-lab).
const config: NextConfig = { output: 'export', trailingSlash: true, images: { unoptimized: true }, basePath: process.env.NEXT_PUBLIC_BASE || undefined };
export default config;
