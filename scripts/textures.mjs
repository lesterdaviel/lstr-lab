// Prepara los materiales PBR de la sede a partir de escaneos CC0 de Poly Haven.
//   node scripts/textures.mjs <carpeta con <id>_{col,nor,arm}.jpg de 1K> public/tex
// Cada material sale como <k>-c (albedo), <k>-n (normal GL) y <k>-r (R oclusión, G rugosidad), en 1024 y 512 px.
// El tono medio se lleva al de la paleta del proyecto; juntas y latiguillos del encofrado se dibujan encima.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const sharp = (await import(pathToFileURL(createRequire(process.cwd() + '/x.js').resolve('sharp')).href)).default;
const [src, out] = process.argv.slice(2);
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const raw = (f, w, h, rot = 0) => sharp(f).rotate(rot).resize(w, h, { fit: 'fill' }).removeAlpha().raw().toBuffer();

// Encofrado: panel con junta perimetral y seis latiguillos, en gris (128 = plano).
const formwork = (w, h) => {
  const holes = [0.22, 0.78].flatMap((x) => [1 / 6, 0.5, 5 / 6].map((y) => `<circle cx="${x * w}" cy="${y * h}" r="11" fill="#8a8a8a"/><circle cx="${x * w}" cy="${y * h}" r="8" fill="#2a2a2a"/>`)).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#808080"/><rect x="1.5" y="1.5" width="${w - 3}" height="${h - 3}" fill="none" stroke="#3c3c3c" stroke-width="4"/>${holes}</svg>`;
};
// k: id de Poly Haven, tono medio, contraste, saturación conservada, relieve, tamaño y giro.
const SET = {
  ando: { id: 'brushed_concrete', tone: '#aaa69e', con: 0.75, sat: 0.35, w: 512, h: 1024, over: formwork, rough: [0.72, 0.95] },
  concrete: { id: 'brushed_concrete', tone: '#aeaaa2', con: 0.8, sat: 0.35, rough: [0.7, 0.95] },
  oak: { id: 'laminate_floor_02', tone: '#b08a60', con: 1.15, sat: 0.9, rot: 90, rough: [0.42, 0.66] },
  grass: { id: 'leafy_grass', tone: '#66763f', con: 0.72, sat: 0.55, rough: [0.85, 1] },
  asphalt: { id: 'asphalt_02', tone: '#5c5d5f', con: 0.8, sat: 0.3, rough: [0.78, 0.98] },
  gravel: { id: 'gravel_floor_02', tone: '#a19b90', con: 1, sat: 0.6, rough: [0.85, 1] },
  granite: { id: 'granite_tile_03', tone: '#b3afa7', con: 0.62, sat: 0.35, rough: [0.45, 0.8] },
  tile: { id: 'concrete_pavement_02', tone: '#b9b6af', con: 0.65, sat: 0.4, rough: [0.66, 0.92] },
  brick: { id: 'brick_wall_09', tone: '#a2664d', con: 1, sat: 1, rough: [0.8, 0.98] },
};
for (const s of [1024, 512]) fs.mkdirSync(`${out}/${s}`, { recursive: true });
for (const [k, o] of Object.entries(SET)) {
  const w = o.w ?? 1024, h = o.h ?? 1024, n = w * h;
  const c = await raw(`${src}/${o.id}_col.jpg`, w, h, o.rot), nm = await raw(`${src}/${o.id}_nor.jpg`, w, h, o.rot), arm = await raw(`${src}/${o.id}_arm.jpg`, w, h, o.rot);
  const ov = o.over ? await sharp(Buffer.from(o.over(w, h))).blur(0.8).removeAlpha().raw().toBuffer() : null;
  const m = [0, 0, 0];
  for (let i = 0; i < n * 3; i++) m[i % 3] += c[i] / n;
  // Baja frecuencia: se atenúa para que la repetición no dibuje manchas a distancia.
  const lf = await sharp(await sharp(c, { raw: { width: w, height: h, channels: 3 } }).resize(8, 8, { fit: 'fill' }).toBuffer(), { raw: { width: 8, height: 8, channels: 3 } }).resize(w, h, { fit: 'fill', kernel: 'cubic' }).raw().toBuffer();
  const t = hex(o.tone);
  let rl = 255, rh = 0;
  for (let i = 0; i < n; i++) { rl = Math.min(rl, arm[i * 3 + 1]); rh = Math.max(rh, arm[i * 3 + 1]); }
  const C = Buffer.alloc(n * 3), N = Buffer.alloc(n * 3), R = Buffer.alloc(n * 3);
  for (let i = 0; i < n; i++) {
    const g = ov ? (ov[i * 3] - 128) / 128 : 0;
    const d = [0, 1, 2].map((a) => c[i * 3 + a] - m[a] - (lf[i * 3 + a] - m[a]) * 0.6);
    const l = d[0] * 0.3 + d[1] * 0.59 + d[2] * 0.11;
    for (let a = 0; a < 3; a++) C[i * 3 + a] = Math.max(0, Math.min(255, (t[a] + (l + (d[a] - l) * o.sat) * o.con) * (1 + g * 0.55)));
    let nx = nm[i * 3] / 127.5 - 1, ny = nm[i * 3 + 1] / 127.5 - 1;
    if (o.rot === 90) [nx, ny] = [ny, -nx]; // el giro de la imagen también gira el vector
    if (ov) {
      const x = i % w, y = (i / w) | 0, at = (X, Y) => ov[(((Y + h) % h) * w + ((X + w) % w)) * 3] / 255;
      nx += (at(x - 1, y) - at(x + 1, y)) * 1.6;
      ny += (at(x, y + 1) - at(x, y - 1)) * 1.6;
    }
    const nz = Math.sqrt(Math.max(0.05, 1 - Math.min(0.95, nx * nx + ny * ny)));
    const L = Math.hypot(nx, ny, nz);
    N[i * 3] = (nx / L + 1) * 127.5; N[i * 3 + 1] = (ny / L + 1) * 127.5; N[i * 3 + 2] = (nz / L + 1) * 127.5;
    R[i * 3] = arm[i * 3] * (1 + Math.min(0, g) * 0.6);
    R[i * 3 + 1] = 255 * (o.rough[0] + ((arm[i * 3 + 1] - rl) / Math.max(1, rh - rl)) * (o.rough[1] - o.rough[0]));
  }
  for (const s of [1024, 512]) {
    const W = Math.round((w * s) / 1024), H = Math.round((h * s) / 1024);
    const im = (b) => sharp(b, { raw: { width: w, height: h, channels: 3 } });
    await im(C).resize(W, H).webp({ quality: 78, effort: 6 }).toFile(`${out}/${s}/${k}-c.webp`);
    await im(N).resize(W, H).webp({ quality: 80, effort: 6 }).toFile(`${out}/${s}/${k}-n.webp`);
    await im(R).resize(W >> 1, H >> 1).webp({ quality: 72, effort: 6 }).toFile(`${out}/${s}/${k}-r.webp`);
  }
}
