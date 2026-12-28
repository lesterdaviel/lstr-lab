import type * as T from 'three';

type Three = typeof import('three');

// Validación de colocación para desarrollo: se ejecuta una vez al montar la escena (nunca por fotograma) y
// mide la geometría completa de cada objeto (Box3 en coordenadas de mundo, con la pose actual de los esqueletos).
//   inside: volumen útil de la zona (caras interiores de muros y vidrios, techo).
//   floor:  cota del pavimento terminado: detecta patas hundidas y muebles que flotan sin apoyo.
//   solids: piezas que nada debe atravesar (jardineras, fachada, mamparas de vidrio...).
export type Zone = { name: string; objects: T.Object3D[]; inside?: T.Box3; floor?: number; solids?: T.Object3D[] };
export type Issue = { zona: string; problema: string; objeto: string; en: string; cm: number };

const TOL = 0.012; // 2 cm reales: por debajo es contacto, no intersección
const M = 175; // 1 unidad = 1,75 m

const depth = (a: T.Box3, b: T.Box3) =>
  Math.min(Math.min(a.max.x, b.max.x) - Math.max(a.min.x, b.min.x), Math.min(a.max.y, b.max.y) - Math.max(a.min.y, b.min.y), Math.min(a.max.z, b.max.z) - Math.max(a.min.z, b.min.z));
const overlapXZ = (a: T.Box3, b: T.Box3) => Math.min(a.max.x, b.max.x) > Math.max(a.min.x, b.min.x) && Math.min(a.max.z, b.max.z) > Math.max(a.min.z, b.min.z);

export function auditPlacement(THREE: Three, root: T.Object3D, zones: Zone[]): Issue[] {
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const s = o as T.SkinnedMesh;
    if (!s.isSkinnedMesh) return;
    s.skeleton.update();
    s.computeBoundingBox(); // con los huesos en la pose actual
  });
  const boxOf = (o: T.Object3D) => new THREE.Box3().setFromObject(o);
  const meshes = (list: T.Object3D[]) => {
    const out: T.Box3[] = [];
    for (const o of list) o.traverse((m) => (m as T.Mesh).isMesh && m.visible && out.push(boxOf(m)));
    return out.filter((b) => !b.isEmpty());
  };
  const issues: Issue[] = [];
  for (const z of zones) {
    const items = z.objects.map((o) => ({ o, b: boxOf(o) })).filter((i) => !i.b.isEmpty());
    const solids = meshes(z.solids ?? []);
    const seen = new Map<string, T.Object3D>();
    for (const { o, b } of items) {
      if (z.floor !== undefined && b.max.y <= z.floor + 0.005) continue; // pavimentos y alfombras: pasan bajo los muros
      const c = b.getCenter(new THREE.Vector3());
      const push = (problema: string, d: number) =>
        issues.push({ zona: z.name, problema, objeto: o.name || o.userData.what || `${o.type}(${o.children.length})`, en: `${c.x.toFixed(2)}, ${c.y.toFixed(2)}, ${c.z.toFixed(2)}`, cm: Math.round(d * M) });
      const I = z.inside;
      if (I && o.name !== 'árbol') {
        // (las copas de los árboles vuelan sobre barandillas: intencionado; el tronco va en su jardinera)
        const out = Math.max(I.min.x - b.min.x, b.max.x - I.max.x, I.min.z - b.min.z, b.max.z - I.max.z, b.max.y - I.max.y);
        if (out > TOL) push('sale del volumen útil', out);
      }
      if (z.floor !== undefined && b.min.y < z.floor - TOL && b.max.y > z.floor + 0.005) push('hundido en el suelo', z.floor - b.min.y);
      for (const s of solids) {
        const d = depth(b, s);
        if (d > TOL) {
          push('atraviesa un elemento sólido', d);
          break;
        }
      }
      // Sin apoyo: ni en el suelo, ni sobre otra pieza, ni colgado de muro o techo.
      if (I && z.floor !== undefined && b.min.y > z.floor + 0.03) {
        const near = 0.03;
        const wall = 0.05; // rótulos y cuadros con separador
        const hung = b.min.x - I.min.x < wall || I.max.x - b.max.x < wall || b.min.z - I.min.z < wall || I.max.z - b.max.z < wall || I.max.y - b.max.y < 0.08;
        // Apoyado en (o fijado a la cara de) algo que baja más que él, o colgado de algo que le llega desde arriba (cables).
        const held = items.some((j) => j.o !== o && ((j.b.min.y < b.min.y && j.b.clone().expandByScalar(near).intersectsBox(b)) || (overlapXZ(j.b, b) && j.b.max.y > b.max.y && j.b.min.y < b.max.y + near)));
        if (!hung && !held) push('flota sin apoyo', b.min.y - z.floor);
      }
      // Vegetación atravesando mobiliario (macetas: 'planta').
      if (o.name === 'planta')
        for (const j of items) {
          if (j.o === o || (z.floor !== undefined && j.b.max.y <= z.floor + 0.005)) continue;
          const d = depth(b, j.b);
          const jc = j.b.getCenter(new THREE.Vector3());
          if (d > TOL) push(`la planta atraviesa ${j.o.name || j.o.userData.what || j.o.type} (${jc.x.toFixed(2)}, ${jc.y.toFixed(2)}, ${jc.z.toFixed(2)})`, d);
        }
      // Duplicados: mismo tipo de pieza ocupando exactamente el mismo sitio.
      const key = [o.type, o.children.length, (o as T.Mesh).geometry?.uuid ?? '', ...[b.min, b.max].flatMap((v) => [v.x, v.y, v.z].map((n) => n.toFixed(3)))].join('|');
      if (seen.has(key)) push('duplicado', 0);
      else seen.set(key, o);
    }
  }
  return issues;
}
