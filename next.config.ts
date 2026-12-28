import type { NextConfig } from 'next';

// Sitio estático: los juegos viven como archivos en public/ (lifesim/, dota-career-sim/).
const config: NextConfig = { output: 'export', trailingSlash: true, images: { unoptimized: true } };
export default config;
