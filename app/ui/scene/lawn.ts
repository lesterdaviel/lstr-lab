import type * as T from 'three';

type Three = typeof import('three');

// Briznas 3D junto a la cámara (primera persona y vistas a ras de suelo); a media y larga distancia manda el material.
// - Dónde: una vista cenital del entorno, renderizada una sola vez, marca los texeles cuyo material visible desde arriba
//   es césped a ras de suelo. Caminos, plazas, jardineras, mobiliario, copas de árbol y edificios quedan fuera solos.
// - Cuánto: un único InstancedMesh con un cupo fijo de matas que se recoloca alrededor de la cámara cuando ésta se
//   desplaza. Un draw call, sin sombra propia, y con la cámara alta (vista aérea) ni siquiera se dibuja.
// - Transición: las matas se hunden con la distancia (NEAR → FAR) y su normal mira al cielo, así que se iluminan igual
//   que el césped texturizado que tienen debajo y no hay corte visible.
const NEAR = 6;
const FAR = 11;
const STEP = 0.26; // separación media entre matas (u)
const MAX = 6000;

const isLawn = (m: T.Material) => !!m.customProgramCacheKey && m.customProgramCacheKey().includes('|lawn|');

export function makeLawnBlades(THREE: Three, renderer: T.WebGLRenderer, scene: T.Scene, area: readonly [number, number, number, number]) {
  const [x0, z0, x1, z1] = area;
  const W = Math.round((x1 - x0) / 0.1);
  const H = Math.round((z1 - z0) / 0.1);

  // Máscara cenital: blanco = césped a y≈0, gris = césped a y≈0,03 (bulevar), negro = cualquier otra cosa.
  const lawnMask = new THREE.MeshBasicMaterial({ fog: false });
  lawnMask.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vY;').replace(
      '#include <project_vertex>',
      `#include <project_vertex>
{ vec4 w = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  w = instanceMatrix * w;
#endif
  vY = (modelMatrix * w).y; }`,
    );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vY;')
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4(vec3(vY < 0.015 ? 1.0 : vY < 0.1 ? 0.5 : 0.0), 1.0);');
  };
  const black = new THREE.MeshBasicMaterial({ color: 0x000000, fog: false });
  const swapped: [T.Mesh, T.Material | T.Material[]][] = [];
  const hidden: T.Object3D[] = [];
  scene.traverse((o) => {
    const m = o as T.Mesh;
    if (!o.visible) return;
    if (!m.isMesh) {
      if ((o as T.Points).isPoints || (o as T.Line).isLine || (o as T.Sprite).isSprite) {
        o.visible = false;
        hidden.push(o);
      }
      return;
    }
    swapped.push([m, m.material]);
    m.material = Array.isArray(m.material) ? m.material.map((x) => (isLawn(x) ? lawnMask : black)) : isLawn(m.material) ? lawnMask : black;
  });
  const cam = new THREE.OrthographicCamera(-(x1 - x0) / 2, (x1 - x0) / 2, (z1 - z0) / 2, -(z1 - z0) / 2, 1, 120);
  cam.position.set((x0 + x1) / 2, 60, (z0 + z1) / 2);
  cam.rotation.x = -Math.PI / 2; // mirando hacia abajo: arriba de la imagen = −z, derecha = +x
  cam.updateMatrixWorld();
  const rt = new THREE.WebGLRenderTarget(W, H);
  const bg = scene.background;
  const prevRt = renderer.getRenderTarget();
  const cc = renderer.getClearColor(new THREE.Color());
  const ca = renderer.getClearAlpha();
  const sm = [renderer.shadowMap.autoUpdate, renderer.shadowMap.needsUpdate];
  scene.background = null;
  renderer.shadowMap.autoUpdate = renderer.shadowMap.needsUpdate = false;
  renderer.setRenderTarget(rt);
  renderer.setClearColor(0x000000, 1);
  renderer.clear();
  renderer.render(scene, cam);
  const px = new Uint8Array(W * H * 4);
  renderer.readRenderTargetPixels(rt, 0, 0, W, H, px);
  renderer.setRenderTarget(prevRt);
  renderer.setClearColor(cc, ca);
  [renderer.shadowMap.autoUpdate, renderer.shadowMap.needsUpdate] = sm;
  scene.background = bg;
  swapped.forEach(([m, mat]) => (m.material = mat));
  hidden.forEach((o) => (o.visible = true));
  rt.dispose();
  lawnMask.dispose();
  black.dispose();

  // Matas: rejilla con jitter sobre la máscara, con claros (menor densidad) de baja frecuencia.
  let seed = 23;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const mats: number[] = [];
  const cols: number[] = [];
  const xz: number[] = [];
  const mtx = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const v = new THREE.Vector3();
  const s = new THREE.Vector3();
  const tint = [new THREE.Color('#d9dcc0'), new THREE.Color('#c8dcc0'), new THREE.Color('#e4f2cf')];
  const c = new THREE.Color();
  for (let z = z0; z < z1; z += STEP)
    for (let x = x0; x < x1; x += STEP) {
      const px_ = x + rnd() * STEP;
      const pz_ = z + rnd() * STEP;
      const i = Math.floor(((px_ - x0) / (x1 - x0)) * W);
      const j = Math.floor(((z1 - pz_) / (z1 - z0)) * H);
      if (i < 0 || j < 0 || i >= W || j >= H) continue;
      const g = px[(j * W + i) * 4];
      if (g < 64) continue;
      const dense = 0.5 + 0.5 * Math.sin(px_ * 0.83 + 1.7) * Math.sin(pz_ * 0.61 + 0.4);
      if (rnd() > 0.45 + 0.55 * dense) continue;
      const k = 0.75 + rnd() * 0.6;
      mtx.compose(v.set(px_, g > 192 ? 0 : 0.03, pz_), q.setFromAxisAngle(up, rnd() * Math.PI * 2), s.set(k, k * (0.8 + rnd() * 0.5), k));
      mats.push(...mtx.elements);
      c.copy(tint[Math.floor(rnd() * 3)]).multiplyScalar(0.92 + rnd() * 0.16);
      cols.push(c.r, c.g, c.b);
      xz.push(px_, pz_);
    }
  const M = new Float32Array(mats);
  const C = new Float32Array(cols);
  const P = new Float32Array(xz);
  const count = P.length / 2;

  // Mata de 9 briznas, un triángulo cada una: base oscura y punta clara (color por vértice, multiplicado por el tono
  // de la instancia). 4–9 cm de alto, como un césped recién cortado.
  const pos: number[] = [];
  const col: number[] = [];
  const base = new THREE.Color('#3b5229');
  const tipA = new THREE.Color('#7f9a52');
  const tipB = new THREE.Color('#9db066');
  for (let b = 0; b < 9; b++) {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * 0.09;
    const bx = Math.cos(a) * r;
    const bz = Math.sin(a) * r;
    const o = rnd() * Math.PI;
    const w = 0.011 + rnd() * 0.008;
    const h = 0.025 + rnd() * 0.028;
    const ox = (Math.cos(o) * w) / 2;
    const oz = (Math.sin(o) * w) / 2;
    pos.push(bx - ox, 0, bz - oz, bx + ox, 0, bz + oz, bx + (rnd() - 0.5) * 0.03, h, bz + (rnd() - 0.5) * 0.03);
    const t = c.copy(tipA).lerp(tipB, rnd());
    col.push(base.r, base.g, base.b, base.r, base.g, base.b, t.r, t.g, t.b);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
{ vec3 o = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  float g = smoothstep(${FAR.toFixed(1)}, ${NEAR.toFixed(1)}, distance(o, cameraPosition));
  transformed.y *= g;
  transformed.xz *= 0.5 + 0.5 * g; }`,
    );
    // Normal al cielo en las dos caras: la brizna se ilumina como el suelo que la rodea.
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);');
  };
  mat.customProgramCacheKey = () => 'lawnBlades';
  const mesh = new THREE.InstancedMesh(geo, mat, Math.min(MAX, count));
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.min(MAX, count) * 3), 3);
  mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.userData.noAO = true;
  mesh.visible = false;

  const last = new THREE.Vector2(Infinity, Infinity);
  let dens = 1;
  const R2 = (FAR + 0.8) ** 2;
  return {
    mesh,
    count,
    // Densidad (0-1): la calidad AUTO quita matas repartidas por igual, sin dejar calvas.
    density(d: number) {
      if (d !== dens) (dens = d), last.set(Infinity, Infinity);
    },
    update(cp: T.Vector3) {
      const on = cp.y < 7 && cp.x > x0 - FAR && cp.x < x1 + FAR && cp.z > z0 - FAR && cp.z < z1 + FAR;
      mesh.visible = on;
      if (!on || (Math.abs(cp.x - last.x) < 0.7 && Math.abs(cp.z - last.y) < 0.7)) return;
      last.set(cp.x, cp.z);
      const im = mesh.instanceMatrix.array as Float32Array;
      const ic = mesh.instanceColor!.array as Float32Array;
      let n = 0;
      for (let i = 0; i < count && n < im.length / 16; i++) {
        if ((i * 0.618034) % 1 > dens) continue;
        const dx = P[i * 2] - cp.x;
        const dz = P[i * 2 + 1] - cp.z;
        if (dx * dx + dz * dz > R2) continue;
        im.set(M.subarray(i * 16, i * 16 + 16), n * 16);
        ic.set(C.subarray(i * 3, i * 3 + 3), n * 3);
        n++;
      }
      mesh.count = n;
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0, n * 16);
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.clearUpdateRanges();
      mesh.instanceColor!.addUpdateRange(0, n * 3);
      mesh.instanceColor!.needsUpdate = true;
    },
  };
}
