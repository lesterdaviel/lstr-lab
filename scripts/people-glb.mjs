// Convierte avatares de Microsoft Rocketbox (MIT) en GLB ligeros con el esqueleto de 17 huesos de app/ui/scene/people.ts.
//   node scripts/people-glb.mjs <carpeta con <Avatar>/<Avatar>.fbx + *.tga> public/models/people
// Requiere three, sharp y tga-js resolubles (solo se usa al regenerar recursos; no forma parte del sitio).
// Cada vértice pasa de la pose A de Rocketbox a la de reposo del proyecto (brazos rectos hacia abajo) y sus pesos se
// agrupan en los 17 huesos: las poses, el IK y las animaciones existentes mueven al personaje sin retargeting.
globalThis.window = globalThis;
globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }) };
const fs = await import('node:fs');
const { createRequire } = await import('node:module');
const { pathToFileURL } = await import('node:url');
const req = createRequire(process.cwd() + '/x.js');
const load = async (m) => import(pathToFileURL(req.resolve(m).replace('three.cjs', 'three.module.js')).href);
const THREE = await load('three');
const { FBXLoader } = await load('three/examples/jsm/loaders/FBXLoader.js');
const { mergeVertices } = await load('three/examples/jsm/utils/BufferGeometryUtils.js');
const sharp = (await load('sharp')).default;
const TGA = ((t) => t.default ?? t)((await load('tga-js')).default);

const [src, out] = process.argv.slice(2);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// Medidas de people.ts (altura total = 1).
const HIP = 0.505, THIGH = 0.236, SHIN = 0.225, SHY = 0.798, UPPER = 0.172, FORE = 0.148, HEAD = 0.872, EYE = 0.9304;
const tga = async (f) => {
  const t = new TGA();
  t.load(new Uint8Array(fs.readFileSync(f)));
  const { width: w, height: h } = t.header;
  const im = t.getImageData({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
  return sharp(Buffer.from(im.data.buffer), { raw: { width: w, height: h, channels: 4 } });
};

async function convert(name, variant) {
  const dir = `${src}/${name}/`;
  const b = fs.readFileSync(`${dir}${name}.fbx`);
  const root = new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '');
  root.updateMatrixWorld(true);
  let mesh;
  root.traverse((o) => o.isSkinnedMesh && /hipoly/i.test(o.name) && (mesh = o));
  if (!mesh) root.traverse((o) => o.isSkinnedMesh && (mesh ??= o));
  const J = {};
  mesh.skeleton.bones.forEach((x) => (J[x.name.replace(/^Bip\d+_?/, '')] = x.getWorldPosition(V())));
  const k = EYE / J.LEye.y; // escala uniforme: los ojos quedan a la altura del hueso de los ojos
  const N = (n) => J[n].clone().multiplyScalar(k);
  const shx = Math.min(0.112, Math.abs(N('L_UpperArm').x));
  const hx = Math.abs(N('L_Thigh').x);
  // Afín de cada hueso destino: giro mínimo del segmento + escala a lo largo + traslación.
  const seg = (p0, p1, q0, q1) => {
    const a = p1.clone().sub(p0), c = q1.clone().sub(q0);
    const q = new THREE.Quaternion().setFromUnitVectors(a.clone().normalize(), c.clone().normalize());
    const s = c.length() / a.length(), d = c.clone().normalize();
    const S = new THREE.Matrix4().set(1 + (s - 1) * d.x * d.x, (s - 1) * d.x * d.y, (s - 1) * d.x * d.z, 0, (s - 1) * d.x * d.y, 1 + (s - 1) * d.y * d.y, (s - 1) * d.y * d.z, 0, (s - 1) * d.x * d.z, (s - 1) * d.y * d.z, 1 + (s - 1) * d.z * d.z, 0, 0, 0, 0, 1);
    return new THREE.Matrix4().makeTranslation(q0).multiply(S).multiply(new THREE.Matrix4().makeRotationFromQuaternion(q)).multiply(new THREE.Matrix4().makeTranslation(p0.clone().negate()));
  };
  const T = (dx, dy, dz) => new THREE.Matrix4().makeTranslation(dx, dy, dz);
  const A = Array(17).fill(null);
  A[0] = T(0, HIP - N('L_Thigh').y, 0);
  A[1] = A[2] = A[3] = A[4] = T(0, 0, 0);
  const pivots = [[0, 0, 0], [0, 0.57, 0], [0, 0.7, 0], [0, HEAD, -0.006], [0, EYE, 0]];
  // Lado 0 del proyecto = −x (derecha del personaje, que mira a +z).
  ['R', 'L'].forEach((s, i) => {
    const x = i ? 1 : -1, o = 5 + i * 3, l = 11 + i * 3;
    const S0 = V(x * shx, SHY, -0.004), E = V(x * shx, SHY - UPPER, -0.004), H = V(x * shx, SHY - UPPER - FORE, -0.004);
    A[o] = seg(N(s + '_UpperArm'), N(s + '_Forearm'), S0, E);
    A[o + 1] = seg(N(s + '_Forearm'), N(s + '_Hand'), E, H);
    // Mano: mismo giro que el antebrazo, sin escalar.
    const r = new THREE.Quaternion().setFromUnitVectors(N(s + '_Hand').sub(N(s + '_Forearm')).normalize(), V(0, -1, 0));
    A[o + 2] = T(H.x, H.y, H.z).multiply(new THREE.Matrix4().makeRotationFromQuaternion(r)).multiply(T(...N(s + '_Hand').negate().toArray()));
    const P = V(x * hx, HIP, 0), K = V(x * hx, HIP - THIGH, 0), F = V(x * hx, HIP - THIGH - SHIN, 0);
    A[l] = seg(N(s + '_Thigh'), N(s + '_Calf'), P, K);
    A[l + 1] = seg(N(s + '_Calf'), N(s + '_Foot'), K, F);
    A[l + 2] = T(F.x - N(s + '_Foot').x, 0, F.z - N(s + '_Foot').z);
    [[o, S0], [o + 1, E], [o + 2, H], [l, P], [l + 1, K], [l + 2, F]].forEach(([j, p]) => (pivots[j] = p.toArray()));
  });
  const target = (n) => {
    const m = n.match(/^([LR])_(\w+)/);
    if (m) {
      const i = m[1] === 'L' ? 1 : 0, p = m[2];
      if (/^Clavicle/.test(p)) return [[2, 1]];
      if (/^UpperArm/.test(p)) return [[5 + i * 3, 1]];
      if (/^Forearm/.test(p)) return [[6 + i * 3, 1]];
      if (/^(Hand|Finger)/.test(p)) return [[7 + i * 3, 1]];
      if (/^Thigh/.test(p)) return [[11 + i * 3, 1]];
      if (/^Calf/.test(p)) return [[12 + i * 3, 1]];
      if (/^(Foot|Toe)/.test(p)) return [[13 + i * 3, 1]];
    }
    if (n === '' || n === 'Pelvis') return [[0, 1]];
    if (n === 'Spine') return [[0, 0.5], [1, 0.5]];
    if (n === 'Spine1') return [[1, 1]];
    if (n === 'Spine2') return [[2, 1]];
    if (n === 'Neck') return [[2, 0.5], [3, 0.5]];
    return [[3, 1]];
  };
  const map = mesh.skeleton.bones.map((x) => target(x.name.replace(/^Bip\d+_?/, '')));
  const g = mesh.geometry, P = g.attributes.position, Nn = g.attributes.normal, UV = g.attributes.uv, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight;
  const mats = [mesh.material].flat();
  const M = new THREE.Matrix4().makeScale(k, k, k).multiply(mesh.matrixWorld);
  const NM = new THREE.Matrix3().getNormalMatrix(M);
  const n = P.count, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), ji = new Uint16Array(n * 4), jw = new Float32Array(n * 4);
  const slot = new Uint8Array(n);
  (g.groups.length ? g.groups : [{ start: 0, count: n, materialIndex: 0 }]).forEach((r) => slot.fill(/opac/i.test(mats[r.materialIndex].name) ? 2 : /head/i.test(mats[r.materialIndex].name) ? 1 : 0, r.start, r.start + r.count));
  // Atlas 1536×1024: cuerpo (1024²) + cabeza (512²) + pelo/pestañas con alfa (512²).
  const CELL = [[0, 0, 2 / 3, 1], [2 / 3, 0, 1 / 3, 0.5], [2 / 3, 0.5, 1 / 3, 0.5]];
  let oob = 0;
  for (let i = 0; i < n; i++) {
    const p0 = V().fromBufferAttribute(P, i).applyMatrix4(M), n0 = V().fromBufferAttribute(Nn, i).applyMatrix3(NM).normalize();
    const w = new Map();
    for (let c = 0; c < 4; c++) {
      const ww = SW.getComponent(i, c);
      if (ww > 0) for (const [j, f] of map[SI.getComponent(i, c)]) w.set(j, (w.get(j) ?? 0) + ww * f);
    }
    if (!w.size) w.set(0, 1); // algún vértice de la pelvis viene sin pesos en el FBX: sin esto se iba al origen
    const e = [...w].sort((a, z) => z[1] - a[1]).slice(0, 4);
    const tot = e.reduce((a, x) => a + x[1], 0) || 1;
    const p = V(), nn = V();
    e.forEach(([j, ww], c) => {
      p.addScaledVector(p0.clone().applyMatrix4(A[j]), ww / tot);
      nn.addScaledVector(n0.clone().transformDirection(A[j]), ww / tot);
      ji[i * 4 + c] = j;
      jw[i * 4 + c] = ww / tot;
    });
    p.toArray(pos, i * 3);
    nn.normalize().toArray(nor, i * 3);
    let u = UV.getX(i), v = 1 - UV.getY(i);
    if (u < -0.001 || u > 1.001 || v < -0.001 || v > 1.001) oob++;
    u -= Math.floor(u === 1 ? 0 : u); v -= Math.floor(v === 1 ? 0 : v);
    const [cx, cy, cw, ch] = CELL[slot[i]];
    const pad = 0.002;
    uv[i * 2] = cx + (pad + u * (1 - 2 * pad)) * cw;
    uv[i * 2 + 1] = cy + (pad + v * (1 - 2 * pad)) * ch;
  }
  let geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(ji, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(jw, 4));
  geo = mergeVertices(geo, 1e-4);
  // Ninguna arista puede medir más de 15 cm: delata vértices perdidos o mal asignados.
  let edge = 0;
  for (let i = 0; i < geo.index.count; i += 3)
    for (let a = 0; a < 3; a++) edge = Math.max(edge, V().fromBufferAttribute(geo.attributes.position, geo.index.getX(i + a)).distanceTo(V().fromBufferAttribute(geo.attributes.position, geo.index.getX(i + ((a + 1) % 3)))));
  if (edge > 0.15) throw new Error(`${name}: arista de ${edge.toFixed(3)}`);
  // Suelo en y = 0.
  geo.computeBoundingBox();
  const minY = geo.boundingBox.min.y;

  const tex = fs.readdirSync(dir).filter((f) => f.endsWith('.tga'));
  const find = (re) => tex.find((f) => re.test(f));
  const get = async (re, w, h) => (find(re) ? await (await tga(dir + find(re))).resize(w, h, { kernel: 'lanczos3' }).ensureAlpha().raw().toBuffer() : null);
  const atlas = async (kind, W, H) => {
    const u = W / 3;
    const parts = [[await get(new RegExp(`body_${kind}`), 2 * u, H), 0, 0, 2 * u, H], [await get(new RegExp(`head_${kind}`), u, H / 2), 2 * u, 0, u, H / 2], kind === 'color' ? [await get(/opacity_color/, u, H / 2), 2 * u, H / 2, u, H / 2] : null].filter((x) => x?.[0]);
    parts.forEach((x, i) => {
      if (i < 2 || kind !== 'color') for (let j = 3; j < x[0].length; j += 4) x[0][j] = 255;
      if (kind === 'color' && variant && i === 0) variant(x[0]);
    });
    return sharp({ create: { width: W, height: H, channels: 4, background: kind === 'color' ? { r: 60, g: 45, b: 35, alpha: 0 } : { r: 128, g: 128, b: 255, alpha: 1 } } }).composite(parts.map(([d, left, top, width, height]) => ({ input: d, raw: { width, height, channels: 4 }, left, top })));
  };
  const color = await (await atlas('color', 1536, 1024)).webp({ quality: 80, alphaQuality: 80, effort: 6 }).toBuffer();
  const normal = await (await atlas('normal', 768, 512)).removeAlpha().webp({ quality: 82, effort: 6 }).toBuffer();

  // ---------- GLB (KHR_mesh_quantization + EXT_texture_webp) ----------
  const c = geo.attributes.position.count;
  const qp = new Int16Array(c * 4), qn = new Int8Array(c * 4), qu = new Uint16Array(c * 2), qj = new Uint8Array(c * 4), qw = new Uint8Array(c * 4);
  const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9];
  for (let i = 0; i < c; i++) {
    for (let a = 0; a < 3; a++) {
      const q = Math.round((geo.attributes.position.array[i * 3 + a] - (a === 1 ? minY : 0)) * 16383);
      if (Math.abs(q) > 32767) throw new Error(`${name}: vértice fuera de rango`); // desbordar un int16 lo manda al otro extremo
      qp[i * 4 + a] = q;
      lo[a] = Math.min(lo[a], qp[i * 4 + a]);
      hi[a] = Math.max(hi[a], qp[i * 4 + a]);
      qn[i * 4 + a] = Math.round(geo.attributes.normal.array[i * 3 + a] * 127);
    }
    for (let a = 0; a < 2; a++) qu[i * 2 + a] = Math.round(geo.attributes.uv.array[i * 2 + a] * 65535);
    let r = 255;
    for (let a = 3; a >= 0; a--) {
      qj[i * 4 + a] = geo.attributes.skinIndex.array[i * 4 + a];
      const w = a ? Math.round(geo.attributes.skinWeight.array[i * 4 + a] * 255) : r;
      qw[i * 4 + a] = w;
      r -= w;
    }
  }
  const idx = new Uint16Array(geo.index.array);
  const ibm = new Float32Array(17 * 16);
  // Las posiciones van a mitad de escala (hay cabezas por encima de 1,0); las matrices de enlace la deshacen.
  pivots.forEach((p, i) => T(-p[0], -p[1], -p[2]).multiply(new THREE.Matrix4().makeScale(32767 / 16383, 32767 / 16383, 32767 / 16383)).toArray(ibm, i * 16));
  const views = [], chunks = [];
  let off = 0;
  const view = (a, target) => {
    const d = Buffer.from(a.buffer ?? a, a.byteOffset ?? 0, a.byteLength ?? a.length);
    views.push({ buffer: 0, byteOffset: off, byteLength: d.length, ...(target ? { target } : {}) });
    const pad = Buffer.alloc((4 - (d.length % 4)) % 4);
    chunks.push(d, pad);
    off += d.length + pad.length;
    return views.length - 1;
  };
  const vp = view(qp, 34962), vn = view(qn, 34962), vu = view(qu, 34962), vj = view(qj, 34962), vw = view(qw, 34962), vi = view(idx, 34963), vb = view(ibm), vc = view(color), vm = view(normal);
  views[vp].byteStride = 8;
  views[vn].byteStride = 4;
  const PAR = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15];
  const NAMES = ['root', 'spine', 'chest', 'head', 'eyes', 'arm.R', 'elbow.R', 'hand.R', 'arm.L', 'elbow.L', 'hand.L', 'leg.R', 'knee.R', 'foot.R', 'leg.L', 'knee.L', 'foot.L'];
  const json = {
    asset: { version: '2.0', generator: 'lstr people-glb', copyright: 'Microsoft Rocketbox Avatar Library (MIT)' },
    extensionsUsed: ['KHR_mesh_quantization', 'EXT_texture_webp'], extensionsRequired: ['KHR_mesh_quantization', 'EXT_texture_webp'],
    scene: 0, scenes: [{ nodes: [0, 1] }],
    nodes: [{ mesh: 0, skin: 0, name }, ...PAR.map((p, i) => ({ name: NAMES[i], translation: pivots[i].map((x, a) => +(x - (p < 0 ? 0 : pivots[p][a])).toFixed(5)), ...(PAR.some((q) => q === i) ? { children: PAR.flatMap((q, m) => (q === i ? [m + 1] : [])) } : {}) }))],
    skins: [{ joints: PAR.map((_, i) => i + 1), inverseBindMatrices: 6 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2, JOINTS_0: 3, WEIGHTS_0: 4 }, indices: 5, material: 0 }] }],
    materials: [{ alphaMode: 'MASK', alphaCutoff: 0.45, pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.78, baseColorTexture: { index: 0 } }, normalTexture: { index: 1 } }],
    textures: [{ extensions: { EXT_texture_webp: { source: 0 } } }, { extensions: { EXT_texture_webp: { source: 1 } } }],
    images: [{ bufferView: vc, mimeType: 'image/webp' }, { bufferView: vm, mimeType: 'image/webp' }],
    accessors: [
      { bufferView: vp, componentType: 5122, normalized: true, count: c, type: 'VEC3', min: lo.map((x) => Math.max(x / 32767, -1)), max: hi.map((x) => x / 32767) },
      { bufferView: vn, componentType: 5120, normalized: true, count: c, type: 'VEC3' },
      { bufferView: vu, componentType: 5123, normalized: true, count: c, type: 'VEC2' },
      { bufferView: vj, componentType: 5121, count: c, type: 'VEC4' },
      { bufferView: vw, componentType: 5121, normalized: true, count: c, type: 'VEC4' },
      { bufferView: vi, componentType: 5123, count: idx.length, type: 'SCALAR' },
      { bufferView: vb, componentType: 5126, count: 17, type: 'MAT4' },
    ],
    bufferViews: views, buffers: [{ byteLength: off }],
  };
  let js = Buffer.from(JSON.stringify(json));
  js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 32)]);
  const bin = Buffer.concat(chunks);
  const h = Buffer.alloc(20), h2 = Buffer.alloc(8);
  h.write('glTF', 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + bin.length, 8); h.writeUInt32LE(js.length, 12); h.write('JSON', 16);
  h2.writeUInt32LE(bin.length, 0); h2.write('BIN\0', 4);
  const id = name.replace('Business_Male_', 'bm').replace('Business_Female_', 'bf').replace('Female_Adult_', 'f').replace('Male_Adult_', 'm') + (variant ? 'r' : '');
  fs.writeFileSync(`${out}/${id}.glb`, Buffer.concat([h, js, h2, bin]));
  console.log(id, 'tri', idx.length / 3, 'vert', c, 'KB', ((28 + js.length + bin.length) / 1024) | 0, 'atlas', (color.length / 1024) | 0, 'uv fuera', oob, 'minY', minY.toFixed(4), 'hombro', shx.toFixed(3), 'cadera', hx.toFixed(3));
}
fs.mkdirSync(out, { recursive: true });
for (const d of fs.readdirSync(src)) await convert(d);
// Camiseta verde → rojo del equipo (planta de Dota 2 Career Sim).
if (fs.existsSync(`${src}/Female_Adult_17`))
  await convert('Female_Adult_17', (d) => {
    for (let i = 0; i < d.length; i += 4) {
      const [r, g, b] = [d[i], d[i + 1], d[i + 2]];
      if (g > r + 14 && g >= b) [d[i], d[i + 1], d[i + 2]] = [Math.min(255, g * 0.82), r * 0.22, b * 0.3];
    }
  });
