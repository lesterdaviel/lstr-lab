// node scripts/pages.mjs: compila out/ para GitHub Pages, que sirve el sitio bajo /lstr-lab y no en la raíz.
// Next pone el prefijo a /_next; las demás rutas absolutas (imágenes, modelos, juegos, enlaces) se reescriben aquí.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const BASE = '/lstr-lab';
execSync('npm run build', { stdio: 'inherit', env: { ...process.env, NEXT_PUBLIC_BASE: BASE, VERCEL_PROJECT_PRODUCTION_URL: 'lesterdaviel.github.io' + BASE } });
const dirs = fs.readdirSync('public', { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).concat('portfolio').join('|');
// Solo rutas entre comillas o en url(): un =/ o (/ suelto puede ser una expresión regular de three.
const re = new RegExp(`(["'\`]|url\\()/(?=(?:${dirs})[/"'\`\\\\?#]|[?#][a-z])`, 'g');
let n = 0;
for (const f of fs.readdirSync('out', { recursive: true }).map((f) => path.join('out', f))) {
  if (!/\.(html|js|css|txt)$/.test(f)) continue;
  const s = fs.readFileSync(f, 'utf8');
  const r = s.replace(re, (_, q) => (n++, `${q}${BASE}/`));
  if (r !== s) fs.writeFileSync(f, r);
}
fs.writeFileSync('out/.nojekyll', ''); // sin esto Pages descarta _next/
console.log(`${n} rutas con prefijo ${BASE}`);
