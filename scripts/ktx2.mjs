// Comprime a KTX2 (Basis ETC1S, con mipmaps) las texturas de public/tex y las de los avatares, y aplica meshopt a su geometría.
//   node scripts/ktx2.mjs tex [1024|512 [material]]      → public/tex/<tamaño>/<k>-<c|n|r>.ktx2
//   node scripts/ktx2.mjs glb <carpeta de GLB originales> public/models/people [id]
//   node scripts/ktx2.mjs cards <atlas.png>                 → public/tex/plantas.ktx2 (tarjetas lejanas; el PNG sale de
//                                                            lstrPerf.shootCards() con las cuatro plantas cargadas y ?achdev)
//   node scripts/ktx2.mjs bake <carpeta>                   → public/tex/512/{carpet,fabric,panel,bark}-<c|n|r>.ktx2 (mapas de horneado.py)
// Requiere ktx2-encoder (npm i --no-save ktx2-encoder; solo para regenerar recursos, no forma parte del sitio).
// ETC1S y no UASTC: a igualdad de vista pesa entre 4 y 10 veces menos y en la GPU ocupa lo mismo o la mitad.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const from = (dir, m) => import(pathToFileURL(createRequire(dir + '/x.js').resolve(m)).href);
const sharp = (await from(process.cwd(), 'sharp')).default;
const { encodeToKTX2 } = await import(pathToFileURL(`${process.env.KTX2_DIR ?? process.cwd() + '/node_modules/ktx2-encoder'}/dist/node/index.js`).href);
const imageDecoder = async (b) => {
  const { data, info } = await sharp(b).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data), width: info.width, height: info.height };
};
// Lados múltiplos de 4 (bloques). flip: las texturas de la escena se guardan boca abajo, como las sube WebGL.
const ktx = (buf, { srgb, normal = false, flip = false, q = 160 }) =>
  encodeToKTX2(new Uint8Array(buf), { isUASTC: false, qualityLevel: q, compressionLevel: 2, generateMipmap: true, isNormalMap: normal, isPerceptual: srgb, isSetKTX2SRGBTransferFunc: srgb, isYFlip: flip, imageDecoder });
const [mode, ...a] = process.argv.slice(2);
if (mode === 'cards') {
  fs.writeFileSync('public/tex/plantas.ktx2', await ktx(fs.readFileSync(a[0]), { srgb: true, flip: true, q: 200 }));
  process.exit(0);
}
if (mode === 'bake') {
  for (const [from, k] of Object.entries({ moqueta: 'carpet', tejido: 'fabric', panel: 'panel', corteza: 'bark' }))
    for (const [suffix, m] of Object.entries({ basecolor: 'c', normal: 'n', orm: 'r' }))
      fs.writeFileSync(`public/tex/512/${k}-${m}.ktx2`, await ktx(fs.readFileSync(`${a[0]}/${from}_${suffix}.png`), { srgb: m === 'c', normal: m === 'n', flip: true }));
  process.exit(0);
}
if (mode === 'tex')
  for (const s of a[0] ? [a[0]] : ['1024', '512'])
    for (const f of fs.readdirSync(`public/tex/${s}`).filter((f) => f.endsWith('.webp') && (!a[1] || f.startsWith(a[1] + '-')))) {
      const src = `public/tex/${s}/${f}`;
      fs.writeFileSync(src.replace('.webp', '.ktx2'), await ktx(fs.readFileSync(src), { srgb: f.includes('-c.'), normal: f.includes('-n.'), flip: true }));
    }
else {
  const { MeshoptEncoder: E } = await from(process.cwd(), 'meshoptimizer');
  await E.ready;
  const [src, out, only] = a;
  for (const f of fs.readdirSync(src).filter((f) => f.endsWith('.glb') && (!only || f === only + '.glb'))) {
    const b = fs.readFileSync(`${src}/${f}`);
    const n = b.readUInt32LE(12);
    const j = JSON.parse(b.subarray(20, 20 + n));
    const bin = b.subarray(28 + n);
    const cut = (v) => bin.subarray(v.byteOffset, v.byteOffset + v.byteLength);
    const chunks = [];
    let off = 0;
    let raw = 0;
    const put = (d) => {
      const at = off;
      const pad = (4 - (d.length % 4)) % 4;
      chunks.push(Buffer.from(d), Buffer.alloc(pad));
      off += d.length + pad;
      return at;
    };
    const acc = (v) => j.accessors.find((x) => x.bufferView === v);
    const im = new Map(j.images.map((x, i) => [x.bufferView, i]));
    for (const [i, v] of j.bufferViews.entries()) {
      const d = cut(v);
      if (im.has(i)) {
        const k = await ktx(d, { srgb: im.get(i) === 0, normal: im.get(i) === 1, q: im.get(i) === 0 ? 110 : 60 });
        Object.assign(v, { byteOffset: put(k), byteLength: k.length });
      } else if (v.target) {
        const { count } = acc(i);
        const tri = v.target === 34963;
        const size = v.byteLength / count;
        const e = tri ? E.encodeIndexBuffer(d, count, size) : E.encodeVertexBuffer(d, count, size);
        v.extensions = { EXT_meshopt_compression: { buffer: 0, byteOffset: put(e), byteLength: e.length, byteStride: size, count, mode: tri ? 'TRIANGLES' : 'ATTRIBUTES' } };
        Object.assign(v, { buffer: 1, byteOffset: raw });
        raw += v.byteLength + ((4 - (v.byteLength % 4)) % 4);
      } else v.byteOffset = put(d);
    }
    j.images.forEach((x) => (x.mimeType = 'image/ktx2'));
    j.textures = j.textures.map((_, i) => ({ extensions: { KHR_texture_basisu: { source: i } } }));
    j.extensionsUsed = j.extensionsRequired = ['KHR_mesh_quantization', 'KHR_texture_basisu', 'EXT_meshopt_compression'];
    j.buffers = [{ byteLength: off }, { byteLength: raw, extensions: { EXT_meshopt_compression: { fallback: true } } }];
    let js = Buffer.from(JSON.stringify(j));
    js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 32)]);
    const h = Buffer.alloc(20);
    const h2 = Buffer.alloc(8);
    h.write('glTF', 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + off, 8); h.writeUInt32LE(js.length, 12); h.write('JSON', 16);
    h2.writeUInt32LE(off, 0); h2.write('BIN\0', 4);
    fs.writeFileSync(`${out}/${f}`, Buffer.concat([h, js, h2, ...chunks]));
    console.log(f, (b.length / 1024) | 0, '→', ((28 + js.length + off) / 1024) | 0, 'KB');
  }
}
process.exit(0);
