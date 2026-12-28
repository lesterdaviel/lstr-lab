import type * as T from 'three';
import type { Materials } from './materials';

type Three = typeof import('three');
export type Mood = 'morning' | 'day' | 'sunset' | 'blue' | 'night';

// Ambiente según la hora local del visitante: mañana 7–12, día 12–18, hora dorada 18–21, noche 21–7.
export const localMood = (h = new Date().getHours()): Mood => (h >= 7 && h < 12 ? 'morning' : h >= 12 && h < 18 ? 'day' : h >= 18 && h < 21 ? 'sunset' : 'night');
export type Quality = 'high' | 'medium' | 'low';

// Perfil de calidad: ?q=high|medium|low (o ultra|balanced|performance) lo fuerza; después, la elección manual guardada
// (botón de la barra de controles); si no, se deduce del dispositivo y luego se ajusta en vivo.
export const isQ = (q: unknown): q is Quality => q === 'high' || q === 'medium' || q === 'low';
export function pickQuality(): Quality {
  const raw = new URLSearchParams(location.search).get('q');
  const q = ({ ultra: 'high', balanced: 'medium', performance: 'low' } as Record<string, string>)[raw ?? ''] ?? raw;
  if (isQ(q)) return q;
  const saved = localStorage.getItem('lstr:q');
  return isQ(saved) ? saved : deviceQuality();
}
export function deviceQuality(): Quality {
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  if (matchMedia('(pointer: coarse)').matches || innerWidth < 700 || mem < 4) return 'low';
  return (navigator.hardwareConcurrency ?? 4) >= 8 && innerWidth >= 1100 ? 'high' : 'medium';
}
export const QUALITY = {
  // Ciudad: mid = densidad del barrio intermedio, far = del skyline, cars/bikes = tráfico, extras = gente, pájaros y hojas.
  high: { dpr: 2, shadow: 2048, ao: true, aoSamples: 12, bloom: true, samples: 4, city: { mid: 1, far: 1, cars: 12, extras: true, tex: 512 } },
  // Medio sin GTAO: medido, costaba +6 ms (lo mismo que alto). Lo cubren las sombras de contacto y la AO de las texturas.
  medium: { dpr: 1.5, shadow: 2048, ao: false, aoSamples: 6, bloom: true, samples: 4, city: { mid: 0.8, far: 0.6, cars: 8, extras: true, tex: 512 } },
  low: { dpr: 1.5, shadow: 1024, ao: false, aoSamples: 0, bloom: false, samples: 2, city: { mid: 0.55, far: 0.35, cars: 4, extras: false, tex: 256 } },
} as const;

// Ambientes. Temperaturas de referencia: mañana ~5000 K con sol bajo del este, día 5500 K, hora dorada ~2900 K, hora azul y luna frías.
// El sol (dir) es el mismo para el cielo, la luz directa y las sombras. interior escala las luces de las plantas,
// lamps farolas y rótulos (2700 K), win las ventanas encendidas de la ciudad. La niebla toma el color del horizonte
// para que suelo, ciudad lejana y cielo se fundan sin línea; fogD es su densidad (perspectiva atmosférica).
const MOODS = {
  // Mañana: sol bajo por el este (lado opuesto al ocaso), luz fresca y limpia, sombras largas pero suaves, algo de
  // bruma y el horizonte apenas cálido. Interiores tenues y farolas apagadas.
  morning: {
    zenith: '#4a82c4', horizon: '#e3dccf', ground: '#8a8780', sun: '#ffe9d2', glowCol: '#ffe2bf', sunI: 2.7, dir: [-0.85, 0.5, 0.7], disc: 9, glow: 0.45,
    hemiSky: '#d2e0ef', hemiGround: '#878272', hemiI: 0.6, envI: 0.72, exposure: 0.9, interior: 0.85, lamps: 0, win: 0.04, bloom: 0.09, soft: 2.8,
    cloudLit: '#fffaf2', cloudShade: '#a9b4c4', cloud: 0.36, stars: 0, fogD: 0.0046, mtn: '#8597b1',
    lift: [0, 0.002, 0.006], gain: [1.01, 1, 0.99], sat: 0.96, contrast: 1.03,
  },
  day: {
    zenith: '#3d78bd', horizon: '#cddbe4', ground: '#8f8e86', sun: '#fff1e2', glowCol: '#fff3dc', sunI: 3.1, dir: [0.5, 1.15, 0.75], disc: 8, glow: 0.25,
    hemiSky: '#d4e2f0', hemiGround: '#8a8574', hemiI: 0.55, envI: 0.75, exposure: 0.88, interior: 0.9, lamps: 0.1, win: 0, bloom: 0.08, soft: 2,
    cloudLit: '#ffffff', cloudShade: '#a6b1c0', cloud: 0.42, stars: 0, fogD: 0.004, mtn: '#7f93ad',
    lift: [0, 0, 0], gain: [1, 1, 1], sat: 0.98, contrast: 1.04,
  },
  sunset: {
    zenith: '#58699c', horizon: '#f0bb8c', ground: '#5a5046', sun: '#ffbf80', glowCol: '#ffb070', sunI: 3.3, dir: [1, 0.27, 0.42], disc: 14, glow: 1.15,
    hemiSky: '#b7c1dc', hemiGround: '#64594a', hemiI: 0.55, envI: 0.6, exposure: 0.97, interior: 1.3, lamps: 1, win: 0.28, bloom: 0.18, soft: 3.2,
    cloudLit: '#ffc69a', cloudShade: '#86708a', cloud: 0.5, stars: 0, fogD: 0.0047, mtn: '#7a6f8c',
    lift: [0, 0.004, 0.012], gain: [1.02, 1, 0.98], sat: 0.95, contrast: 1.05,
  },
  blue: {
    zenith: '#122150', horizon: '#6a7aa6', ground: '#262a36', sun: '#8fa4dd', glowCol: '#f08a5a', sunI: 0.45, dir: [1, 0.16, 0.42], disc: 0, glow: 0.55,
    hemiSky: '#5b6fa6', hemiGround: '#262833', hemiI: 0.75, envI: 0.55, exposure: 1.2, interior: 2, lamps: 1.4, win: 0.85, bloom: 0.26, soft: 3.5,
    cloudLit: '#c69aac', cloudShade: '#38426a', cloud: 0.34, stars: 0.35, fogD: 0.0052, mtn: '#2f3a5e',
    lift: [0.002, 0.006, 0.02], gain: [0.98, 1, 1.03], sat: 0.96, contrast: 1.05,
  },
  night: {
    zenith: '#050916', horizon: '#232c4a', ground: '#101117', sun: '#a9bcff', glowCol: '#8aa0e0', sunI: 0.6, dir: [-0.4, 0.9, 0.5], disc: 1.2, glow: 0.08,
    hemiSky: '#3a4a78', hemiGround: '#1a1a20', hemiI: 0.6, envI: 0.6, exposure: 1.35, interior: 2.3, lamps: 1.8, win: 1, bloom: 0.32, soft: 3,
    cloudLit: '#39425f', cloudShade: '#12182a', cloud: 0.3, stars: 1, fogD: 0.0051, mtn: '#141a2c',
    lift: [0.004, 0.008, 0.022], gain: [0.98, 1, 1.04], sat: 0.92, contrast: 1.06,
  },
} as const;
const COLORS = ['zenith', 'horizon', 'ground', 'sun', 'glowCol', 'hemiSky', 'hemiGround', 'cloudLit', 'cloudShade', 'mtn'] as const;
const NUMS = ['sunI', 'disc', 'glow', 'hemiI', 'envI', 'exposure', 'interior', 'lamps', 'win', 'bloom', 'soft', 'sat', 'contrast', 'cloud', 'stars', 'fogD'] as const;

// Cielo procedural en HDR: degradado horizonte-cénit, halo y disco solar, estrellas y una capa de nubes fbm
// proyectada sobre un plano (sin estirarse junto al horizonte), con volumen aparente: el lado hacia el sol se ilumina
// y la base queda en sombra. Las nubes derivan muy despacio. Hace de fondo y, filtrado por PMREM, de entorno.
const SKY_U = ['zenith', 'horizon', 'ground', 'sunColor', 'glowColor', 'cloudLit', 'cloudShade', 'sunDir', 'disc', 'glow', 'cloud', 'stars', 'time'] as const;
const dome = (THREE: Three, r: number) =>
  new THREE.Mesh(
    new THREE.SphereGeometry(r, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: Object.fromEntries(SKY_U.map((k) => [k, { value: k === 'sunDir' ? new THREE.Vector3() : ['disc', 'glow', 'cloud', 'stars', 'time'].includes(k) ? 0 : new THREE.Color() }])),
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z = gl_Position.w; }',
      fragmentShader: `uniform vec3 zenith, horizon, ground, sunColor, glowColor, cloudLit, cloudShade, sunDir; uniform float disc, glow, cloud, stars, time; varying vec3 vW;
float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hs(i), hs(i + vec2(1.0, 0.0)), f.x), mix(hs(i + vec2(0.0, 1.0)), hs(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }
void main(){
  vec3 d = normalize(vW - cameraPosition);
  vec3 c = d.y > 0.0 ? mix(horizon, zenith, pow(smoothstep(0.0, 0.5, d.y), 0.55)) : mix(horizon, ground, smoothstep(0.0, 0.4, -d.y));
  float s = max(dot(d, sunDir), 0.0);
  float band = 1.0 - 0.6 * max(d.y, 0.0);
  c += glowColor * glow * (pow(s, 5.0) * 0.75 + pow(s, 40.0) * 0.5) * band;
  if (d.y > 0.0 && stars > 0.0) {
    vec2 g = d.xz / (d.y + 1.0) * 420.0;
    vec2 cell = floor(g);
    float st = step(0.9968, hs(cell)) * smoothstep(0.45, 0.0, length(fract(g) - 0.5));
    c += vec3(0.85, 0.9, 1.0) * st * stars * smoothstep(0.03, 0.3, d.y) * (0.4 + 0.6 * hs(cell + 3.1));
  }
  float a = 0.0;
  if (d.y > 0.0 && cloud > 0.0) {
    vec2 uv = d.xz / (d.y + 0.1) * 1.3 + vec2(time * 0.004, time * 0.0015);
    float f = fbm(uv) * 0.7 + fbm(uv * 2.3 + 4.0) * 0.35;
    float cov = smoothstep(1.02 - cloud, 1.32 - cloud, f);
    float sh = clamp((f - fbm(uv + sunDir.xz * 0.09) * 0.7 - fbm(uv * 2.3 + 4.0 + sunDir.xz * 0.2) * 0.35) * 4.0 + 0.55, 0.0, 1.0);
    vec3 cc = mix(cloudShade, cloudLit, sh * (1.0 - 0.35 * cov)) + glowColor * glow * pow(s, 4.0) * 0.55 * (1.0 - cov * 0.5);
    a = cov * smoothstep(0.0, 0.18, d.y) * 0.95;
    c = mix(c, cc, a);
  }
  c += sunColor * disc * smoothstep(0.9993, 0.9997, s) * (1.0 - a);
  gl_FragColor = vec4(c, 1.0);
}`,
    }),
  );
export function createAtmosphere(THREE: Three, renderer: T.WebGLRenderer, scene: T.Scene, M: Materials, quality: Quality) {
  type P = Record<(typeof COLORS)[number], T.Color> & Record<(typeof NUMS)[number], number> & { dir: T.Vector3; lift: T.Vector3; gain: T.Vector3 };
  const params = (m: Mood) => {
    const s = MOODS[m];
    const p = { dir: new THREE.Vector3(...s.dir).normalize(), lift: new THREE.Vector3(...s.lift), gain: new THREE.Vector3(...s.gain) } as P;
    COLORS.forEach((k) => (p[k] = new THREE.Color(s[k])));
    NUMS.forEach((k) => (p[k] = s[k]));
    return p;
  };
  const sky = dome(THREE, 900);
  sky.renderOrder = -1;
  sky.frustumCulled = false;
  scene.add(sky);
  const fog = new THREE.FogExp2('#cddbe4', 0.004);
  scene.fog = fog;
  let time = 0;
  const hooks: ((p: P) => void)[] = [];
  const setDome = (mesh: T.Mesh, p: P) => {
    const u = (mesh.material as T.ShaderMaterial).uniforms;
    u.zenith.value.copy(p.zenith);
    u.horizon.value.copy(p.horizon);
    u.ground.value.copy(p.ground);
    u.sunColor.value.copy(p.sun);
    u.glowColor.value.copy(p.glowCol);
    u.cloudLit.value.copy(p.cloudLit);
    u.cloudShade.value.copy(p.cloudShade);
    u.sunDir.value.copy(p.dir);
    u.disc.value = p.disc;
    u.glow.value = p.glow;
    u.cloud.value = p.cloud;
    u.stars.value = p.stars;
  };

  // Un entorno PMREM por ambiente, horneado una vez: cambiar de ambiente no recalcula nada.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envDome = dome(THREE, 50);
  envScene.add(envDome);
  const env = Object.fromEntries(
    (Object.keys(MOODS) as Mood[]).map((m) => {
      setDome(envDome, params(m));
      return [m, pmrem.fromScene(envScene, 0, 0.1, 100).texture];
    }),
  ) as unknown as Record<Mood, T.Texture>;

  const hemi = new THREE.HemisphereLight();
  scene.add(hemi);
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  const sz = QUALITY[quality].shadow;
  sun.shadow.mapSize.set(sz, sz);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 80 });
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.022;
  sun.target.position.set(-0.5, 3, -0.5);
  scene.add(sun, sun.target);

  // Algo más de perspectiva atmosférica en los cuatro ambientes (niebla +12 %): el fondo lejano pierde contraste.
  // Gradación de color en espacio de pantalla, tras el tone mapping: contraste, saturación, lift/gain y viñeta suave.
  const grade = {
    uniforms: { tDiffuse: { value: null }, lift: { value: new THREE.Vector3() }, gain: { value: new THREE.Vector3(1, 1, 1) }, sat: { value: 1 }, contrast: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 lift, gain; uniform float sat, contrast; varying vec2 vUv;
void main(){
  vec4 c = texture2D(tDiffuse, vUv);
  vec3 x = (c.rgb - 0.5) * contrast + 0.5;
  x = mix(vec3(dot(x, vec3(0.2126, 0.7152, 0.0722))), x, sat);
  x = x * gain + lift * (1.0 - x);
  float l = dot(x, vec3(0.2126, 0.7152, 0.0722));
  // Blancos naturales: las altas luces pierden el tinte (nada de blancos amarillos o naranjas quemados).
  x = mix(x, vec3(l), smoothstep(0.8, 1.0, l) * 0.45);
  // Negros con detalle y sombras ligeramente frías: un pie suave levanta lo más profundo hacia el azul.
  x += 0.016 * (1.0 - smoothstep(0.0, 0.2, l)) * vec3(0.8, 0.95, 1.15);
  vec2 q = vUv - 0.5;
  x *= 1.0 - 0.3 * dot(q, q);
  gl_FragColor = vec4(clamp(x, 0.0, 1.0), c.a);
}`,
  };

  let lights: [T.PointLight, number][] = [];
  const emissive: [T.MeshStandardMaterial, number][] = [[M.warm, M.warm.emissiveIntensity], [M.ceiling, M.ceiling.emissiveIntensity]];
  const cur = params('sunset');
  let tgt = cur;
  let bloom: { strength: number } | null = null;
  let gradeU: typeof grade.uniforms | null = null;

  const apply = () => {
    setDome(sky, cur);
    hemi.color.copy(cur.hemiSky);
    hemi.groundColor.copy(cur.hemiGround);
    hemi.intensity = cur.hemiI;
    sun.color.copy(cur.sun);
    sun.intensity = cur.sunI;
    sun.position.copy(sun.target.position).addScaledVector(cur.dir, 35);
    sun.shadow.radius = cur.soft;
    scene.environmentIntensity = cur.envI;
    renderer.toneMappingExposure = cur.exposure;
    fog.color.copy(cur.horizon);
    fog.density = cur.fogD;
    hooks.forEach((h) => h(cur));
    lights.forEach(([l, i]) => (l.intensity = i * cur.interior));
    emissive.forEach(([m, i]) => (m.emissiveIntensity = i * cur.interior));
    M.deco.emissiveIntensity = 2.4 * cur.lamps;
    if (bloom) bloom.strength = cur.bloom;
    if (gradeU) {
      gradeU.lift.value.copy(cur.lift);
      gradeU.gain.value.copy(cur.gain);
      gradeU.sat.value = cur.sat;
      gradeU.contrast.value = cur.contrast;
    }
  };

  return {
    grade,
    // Tras construir la escena: recoge las luces interiores y engancha bloom y gradación.
    attach(b: { strength: number } | null, g: typeof grade.uniforms) {
      lights = [];
      scene.traverse((o) => ((o as T.PointLight).isPointLight || (o as T.SpotLight).isSpotLight) && lights.push([o as T.PointLight, (o as T.PointLight).intensity]));
      bloom = b;
      gradeU = g;
      apply();
    },
    // La ciudad engancha aquí sus ventanas, farolas y montañas: siguen el ambiente actual (interpolado).
    on(h: (p: { lamps: number; win: number; horizon: T.Color; mtn: T.Color; fogD: number; dir: T.Vector3 }) => void) {
      hooks.push(h);
      h(cur);
    },
    // instant: la hora inicial se aplica de golpe. Sin esto la escena arrancaba en 'sunset' e interpolaba ~4 s hacia
    // la hora elegida: el sol giraba, las sombras barrían el césped y el cielo cambiaba de color nada más cargar.
    setMood(m: Mood, instant = false) {
      tgt = params(m);
      scene.environment = env[m];
      if (!instant) return;
      COLORS.forEach((c) => cur[c].copy(tgt[c]));
      NUMS.forEach((n) => (cur[n] = tgt[n]));
      cur.dir.copy(tgt.dir);
      cur.lift.copy(tgt.lift);
      cur.gain.copy(tgt.gain);
      apply();
    },
    update(dt: number) {
      const k = 1 - Math.exp(-dt * 2.5);
      COLORS.forEach((c) => cur[c].lerp(tgt[c], k));
      NUMS.forEach((n) => (cur[n] += (tgt[n] - cur[n]) * k));
      // Al llegar, el sol queda exactamente fijo: la cámara de sombras deja de moverse (sin deriva sub-texel).
      if (cur.dir.distanceToSquared(tgt.dir) < 1e-8) cur.dir.copy(tgt.dir);
      else cur.dir.lerp(tgt.dir, k).normalize();
      cur.lift.lerp(tgt.lift, k);
      cur.gain.lerp(tgt.gain, k);
      time += dt;
      (sky.material as T.ShaderMaterial).uniforms.time.value = time;
      apply();
    },
    // El frustum del sol abarca solo lo que se ve: el edificio (±13) o la planta abierta (±r). Fijo por vista:
    // no sigue a la cámara, así que no hay parpadeo de bordes al orbitar.
    focus(x: number, y: number, z: number, r: number) {
      const c = sun.shadow.camera;
      if (sun.target.position.x === x && sun.target.position.y === y && sun.target.position.z === z && c.right === r) return;
      sun.target.position.set(x, y, z);
      sun.target.updateMatrixWorld();
      Object.assign(c, { left: -r, right: r, top: r, bottom: -r });
      c.updateProjectionMatrix();
      sun.shadow.normalBias = 0.008 + (0.014 * r) / 13;
      sun.position.copy(sun.target.position).addScaledVector(cur.dir, 35);
    },
    dispose: () => pmrem.dispose(),
  };
}

// Fusiona por material toda la geometría que no se mueve (paredes, mobiliario, árboles...).
// Lo animado se detecta muestreando las animaciones durante t0 segundos: lo que cambia se queda como estaba.
// Cada fusión cuelga de su raíz (planta, cubierta, terraza o escena) para que abrir plantas siga funcionando.
// pause: cede el hilo entre tandas del muestreo (la página sigue respondiendo mientras se analiza).
export async function mergeStatic(THREE: Three, merge: (g: T.BufferGeometry[]) => T.BufferGeometry | null, scene: T.Scene, roots: T.Object3D[], anim: ((t: number) => void)[], t0: number, pause: () => Promise<void> = async () => {}) {
  const all: T.Object3D[] = [];
  scene.traverse((o) => all.push(o));
  const st = (o: T.Object3D) => [...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray(), +o.visible];
  const base = all.map(st);
  const moving = new Set<T.Object3D>();
  for (let t = 0; t < t0; t += 0.5) {
    if (t % 4 === 0) await pause();
    anim.forEach((a) => a(t));
    all.forEach((o, i) => !moving.has(o) && st(o).some((v, j) => Math.abs(v - base[i][j]) > 1e-6) && moving.add(o));
  }
  anim.forEach((a) => a(t0));

  const rootSet = new Set(roots);
  scene.updateMatrixWorld(true);
  const inv = new THREE.Matrix4();
  const rel = new THREE.Matrix4();
  const groups = new Map<string, { root: T.Object3D; mesh: T.Mesh; geos: T.BufferGeometry[]; list: T.Mesh[] }>();
  for (const o of all) {
    const mesh = o as T.Mesh;
    if (!mesh.isMesh || (mesh as T.InstancedMesh).isInstancedMesh || (mesh as T.SkinnedMesh).isSkinnedMesh || Array.isArray(mesh.material)) continue;
    if ((mesh.material as T.Material).type === 'ShaderMaterial' || Object.keys(mesh.geometry.morphAttributes).length || mesh.matrixWorld.determinant() < 0) continue;
    let root: T.Object3D | null = null;
    for (let p: T.Object3D | null = mesh; p; p = p.parent) {
      if (moving.has(p) || !p.visible || p.userData.dynamic) break; // dynamic: lo mueve el código (puertas, ascensor)
      if (p !== mesh && rootSet.has(p)) {
        root = p;
        break;
      }
    }
    if (!root) continue;
    const g = mesh.geometry;
    const key = [root.id, (mesh.material as T.Material).uuid, +mesh.castShadow, +mesh.receiveShadow, mesh.renderOrder, Object.keys(g.attributes).sort().join(), g.index ? 1 : 0].join('|');
    let e = groups.get(key);
    if (!e) groups.set(key, (e = { root, mesh, geos: [], list: [] }));
    inv.copy(root.matrixWorld).invert();
    e.geos.push(g.clone().applyMatrix4(rel.multiplyMatrices(inv, mesh.matrixWorld)));
    e.list.push(mesh);
  }
  let merged = 0;
  for (const e of groups.values()) {
    const geo = e.list.length > 1 ? merge(e.geos) : null;
    e.geos.forEach((g) => g.dispose());
    if (!geo) continue;
    const out = new THREE.Mesh(geo, e.mesh.material);
    out.castShadow = e.mesh.castShadow;
    out.receiveShadow = e.mesh.receiveShadow;
    out.renderOrder = e.mesh.renderOrder;
    e.root.add(out);
    e.list.forEach((m) => m.removeFromParent());
    merged += e.list.length;
  }
  return merged;
}
