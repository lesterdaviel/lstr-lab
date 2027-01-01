import type * as T from 'three';
import { FH, SLAB, size } from './architecture';

// Tarjetas lejanas: lo que se ve a través del cristal de una planta cuyo interior aún no se ha cargado (o no se dibuja).
// Son tres cortes del mobiliario real por cada eje, capturados del propio interior (scripts/ktx2.mjs, modo cards) en un atlas.
const N = 3; // cortes por eje
const PAD = 0.14; // los cortes no tocan muros ni cristal
// Celda del atlas (4 columnas = plantas, 6 filas = 3 cortes de frente y 3 de lado) y su plano en coordenadas de planta.
const cell = (f: number, axis: 0 | 1, k: number) => {
  const { W, D } = size(f);
  const [w, d] = axis ? [D - PAD * 2, W - PAD * 2] : [W - PAD * 2, D - PAD * 2];
  return { u: f / 4, v: 1 - (axis * N + k + 1) / (N * 2), w, d, y0: SLAB, h: FH - SLAB - 0.18, at: -d / 2 + ((k + 0.5) * d) / N, step: d / N };
};

export function makeCards(THREE: typeof T, map: T.Texture) {
  const mat = new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, roughness: 0.9, side: THREE.DoubleSide });
  const root = new THREE.Group();
  let floors: T.Group[] = [];
  const sets = [0, 1, 2, 3].map((f) =>
    ([0, 1] as const).map((axis) => {
      const set = new THREE.Group();
      for (let k = 0; k < N; k++) {
        const c = cell(f, axis, k);
        const geo = new THREE.PlaneGeometry(c.w, c.h);
        const uv = geo.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, c.u + uv.getX(i) / 4, c.v + uv.getY(i) / (N * 2));
        const m = new THREE.Mesh(geo, mat);
        m.receiveShadow = true;
        m.position.set(axis ? c.at : 0, c.y0 + c.h / 2, axis ? 0 : c.at);
        m.rotation.y = axis ? Math.PI / 2 : 0;
        set.add(m);
      }
      root.add(set);
      return set;
    }),
  );
  return {
    root,
    place(to: T.Group[]) {
      floors = to;
      sets.forEach((s, f) => to[f].add(...s));
    },
    // Muestra los cortes del eje que mira a la cámara; el otro se vería de canto.
    update(f: number, on: boolean, cam: T.Vector3) {
      const p = floors[f].position;
      const side = Math.abs(cam.x - p.x) > Math.abs(cam.z - p.z) * 1.6;
      sets[f][0].visible = on && !side;
      sets[f][1].visible = on && side;
    },
  };
}

// Captura del atlas (solo desarrollo): dibuja cada corte del interior ya construido, sin perspectiva y con luz neutra.
export function shootCards(THREE: typeof T, renderer: T.WebGLRenderer, bodies: T.Object3D[], env: T.Texture | null) {
  const [cw, ch] = [512, 192];
  const cv = document.createElement('canvas');
  cv.width = cw * 4;
  cv.height = ch * N * 2;
  const c = cv.getContext('2d')!;
  const rt = new THREE.WebGLRenderTarget(cw, ch, { type: THREE.FloatType, samples: 4 });
  const px = new Float32Array(cw * ch * 4);
  const keep = [renderer.getRenderTarget(), renderer.getClearAlpha()] as const;
  renderer.setClearAlpha(0);
  bodies.forEach((body, f) => {
    const scene = new THREE.Scene();
    scene.environment = env;
    scene.environmentIntensity = 0.7;
    scene.add(new THREE.HemisphereLight('#ffffff', '#b8b2a8', 2.2));
    const home = body.parent!;
    scene.add(body);
    body.updateMatrixWorld(true);
    for (const axis of [0, 1] as const)
      for (let k = 0; k < N; k++) {
        const s = cell(f, axis, k);
        const cam = new THREE.OrthographicCamera(-s.w / 2, s.w / 2, s.h / 2, -s.h / 2, 0, s.step);
        const at = s.at + s.step / 2;
        cam.position.set(axis ? at : 0, s.y0 + s.h / 2, axis ? 0 : at);
        cam.rotation.y = axis ? Math.PI / 2 : 0;
        renderer.setRenderTarget(rt);
        renderer.clear();
        renderer.render(scene, cam);
        renderer.readRenderTargetPixels(rt, 0, 0, cw, ch, px);
        const im = new ImageData(cw, ch);
        for (let y = 0; y < ch; y++)
          for (let x = 0; x < cw; x++) {
            const i = (y * cw + x) * 4;
            const j = ((ch - 1 - y) * cw + x) * 4;
            const a = Math.min(1, px[i + 3]);
            for (let q = 0; q < 3; q++) im.data[j + q] = 255 * Math.min(1, Math.max(0, px[i + q] / Math.max(a, 1e-3))) ** (1 / 2.2);
            im.data[j + 3] = a * 255;
          }
        c.putImageData(im, f * cw, (axis * N + k) * ch);
      }
    home.add(body);
  });
  renderer.setRenderTarget(keep[0]);
  renderer.setClearAlpha(keep[1]);
  rt.dispose();
  return cv.toDataURL('image/png');
}
