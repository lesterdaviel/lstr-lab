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
  // lawn: fracción de matas de césped 3D alrededor de la cámara.
  high: { dpr: 2, shadow: 2048, lawn: 1, ao: true, aoSamples: 12, bloom: true, vol: true, tex: 1024, probe: 256, samples: 4, city: { mid: 1, far: 1, cars: 12, extras: true, tex: 512 } },
  // Medio sin GTAO: medido, costaba +6 ms (lo mismo que alto). Lo cubren las sombras de contacto y la AO de las texturas.
  medium: { dpr: 1.5, shadow: 2048, lawn: 0.75, ao: false, aoSamples: 6, bloom: true, vol: false, tex: 512, probe: 128, samples: 4, city: { mid: 0.8, far: 0.6, cars: 8, extras: true, tex: 512 } },
  low: { dpr: 1.5, shadow: 1024, lawn: 0.4, ao: false, aoSamples: 0, bloom: false, vol: false, tex: 512, probe: 0, samples: 2, city: { mid: 0.55, far: 0.35, cars: 4, extras: false, tex: 256 } },
} as const;

// Ambientes. Temperaturas de referencia: mañana ~5000 K con sol bajo del este, día 5500 K, hora dorada ~2900 K, hora azul y luna frías.
// sign: encendido del monolito de la entrada (0 apagado … 1 noche).
// El sol (dir) es el mismo para el cielo, la luz directa y las sombras. interior escala las luces de las plantas,
// lamps farolas y rótulos (2700 K), win las ventanas encendidas de la ciudad. La niebla toma el color del horizonte
// para que suelo, ciudad lejana y cielo se fundan sin línea; fogD es su densidad (perspectiva atmosférica).
const MOODS = {
  // Mañana: sol bajo por el este (lado opuesto al ocaso), luz fresca y limpia, sombras largas pero suaves, algo de
  // bruma y el horizonte apenas cálido. Interiores tenues y farolas apagadas.
  morning: {
    zenith: '#5b93d0', horizon: '#ece4d6', ground: '#9a9689', sun: '#ffe6c8', glowCol: '#ffe2bf', sunI: 4.3, dir: [-0.85, 0.5, 0.7], disc: 9, glow: 0.45,
    hemiSky: '#dbe6f2', hemiGround: '#9a917d', hemiI: 0.42, envI: 0.95, exposure: 1.02, interior: 1.6, lamps: 0, sign: 0, win: 0.04, bloom: 0.2, bloomT: 2.4, soft: 2.8, vol: 0.0034,
    cloudLit: '#fffaf2', cloudShade: '#b4bfce', cloud: 0.4, stars: 0, fogD: 0.0048, mtn: '#94a6bf',
    lift: [0, 0.002, 0.006], gain: [1.01, 1, 0.985], sat: 0.94, contrast: 1.05,
  },
  // Día: sol alto y neutro, hormigón gris limpio, cielo azul natural y sombras algo frías con detalle.
  day: {
    zenith: '#4c8bd0', horizon: '#dbe6ec', ground: '#a09d92', sun: '#fff3e4', glowCol: '#fff3dc', sunI: 4.3, dir: [0.62, 0.95, 0.72], disc: 8, glow: 0.25,
    hemiSky: '#dfe9f3', hemiGround: '#a39c88', hemiI: 0.4, envI: 1, exposure: 1, interior: 1.9, lamps: 0.1, sign: 0, win: 0, bloom: 0.16, bloomT: 2.4, soft: 2, vol: 0.001,
    cloudLit: '#ffffff', cloudShade: '#b3bdca', cloud: 0.46, stars: 0, fogD: 0.0042, mtn: '#90a3bb',
    lift: [0, 0.001, 0.004], gain: [1, 1, 1], sat: 0.93, contrast: 1.06,
  },
  // Hora dorada: el dorado vive en el sol y en las altas luces; cielo, ambiente y sombras son azulados. Antes horizonte,
  // suelo y ambiente eran marrones y teñían toda la escena.
  sunset: {
    zenith: '#5b82bd', horizon: '#e6cfc0', ground: '#77757a', sun: '#ffc690', glowCol: '#ffb27a', sunI: 4.7, dir: [1, 0.3, 0.62], disc: 14, glow: 0.95,
    hemiSky: '#b4c4e4', hemiGround: '#6c6a70', hemiI: 0.55, envI: 0.85, exposure: 1.02, interior: 1.7, lamps: 1, sign: 0.25, win: 0.28, bloom: 0.3, bloomT: 2.4, soft: 3.2, vol: 0.0036,
    cloudLit: '#ffd2aa', cloudShade: '#8c84a4', cloud: 0.52, stars: 0, fogD: 0.0044, mtn: '#8a86a6',
    lift: [-0.002, 0.004, 0.016], gain: [1.015, 1, 0.99], sat: 0.86, contrast: 1.07,
  },
  blue: {
    zenith: '#1a3f78', horizon: '#8fa6c4', ground: '#343c48', sun: '#a4bfe6', glowCol: '#f29a6c', sunI: 0.8, dir: [1, 0.35, 0.62], disc: 0, glow: 0.55,
    hemiSky: '#86a4c8', hemiGround: '#3c4048', hemiI: 0.75, envI: 1, exposure: 1.5, interior: 5.2, lamps: 1.8, sign: 0.6, win: 0.85, bloom: 0.2, bloomT: 1.3, soft: 3.5, vol: 0,
    cloudLit: '#d3aab8', cloudShade: '#4a5788', cloud: 0.36, stars: 0.3, fogD: 0.005, mtn: '#43517c',
    lift: [0.002, 0.005, 0.014], gain: [1, 1, 1], sat: 0.84, contrast: 1.06,
  },
  // Noche: la luz de la luna modela los volúmenes con negros legibles; protagonizan el edificio y la calle iluminados.
  night: {
    zenith: '#0c1424', horizon: '#38435a', ground: '#1b1e26', sun: '#b6c5e6', glowCol: '#8c9cc4', sunI: 0.9, dir: [-0.4, 0.9, 0.5], disc: 1.2, glow: 0.08,
    hemiSky: '#62748f', hemiGround: '#2c2f36', hemiI: 0.7, envI: 1, exposure: 1.75, interior: 6.4, lamps: 2.2, sign: 1, win: 1, bloom: 0.18, bloomT: 1.15, soft: 3, vol: 0,
    cloudLit: '#4b5469', cloudShade: '#1a2133', cloud: 0.32, stars: 1, fogD: 0.0058, mtn: '#20283a',
    lift: [0.003, 0.006, 0.014], gain: [1, 1, 1.01], sat: 0.88, contrast: 1.04,
  },
} as const;
const COLORS = ['zenith', 'horizon', 'ground', 'sun', 'glowCol', 'hemiSky', 'hemiGround', 'cloudLit', 'cloudShade', 'mtn'] as const;
const NUMS = ['sunI', 'disc', 'glow', 'hemiI', 'envI', 'exposure', 'interior', 'lamps', 'sign', 'win', 'bloom', 'bloomT', 'soft', 'sat', 'contrast', 'cloud', 'stars', 'fogD', 'vol'] as const;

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
// Luces de interior: el modelo de three trata cada luz como un punto, así que a pocos centímetros de una mesa la intensidad
// tiende a infinito. Aquí toda luz tiene tamaño (~0,35 u) y los focos de techo no alumbran por debajo del forjado de su planta
// (2,2 u bajo la luminaria): sin puntos quemados ni luz que atraviese suelos. Se llama antes de compilar ningún material.
export function softLights(THREE: Three) {
  const C = THREE.ShaderChunk as unknown as Record<string, string>;
  const swap = (a: string, b: string, k = 'lights_pars_begin') => {
    if (C[k].includes(b)) return;
    if (!C[k].includes(a)) return console.warn('softLights: three ha cambiado', a);
    C[k] = C[k].replace(a, b);
  };
  swap('1.0 / max( pow( lightDistance, decayExponent ), 0.01 )', '1.0 / ( pow( lightDistance, decayExponent ) + 0.12 )');
  swap('light.color = spotLight.color * spotAttenuation;', 'light.color = spotLight.color * spotAttenuation * ( 1.0 - smoothstep( 2.2, 2.45, angleCos * lightDistance ) );');
  // Las luminarias reales son líneas de varios metros: su reflejo en madera o piedra es un velo tenue, no la mancha blanca de
  // un punto. En este lugar del shader solo han sumado las lámparas (el sol va después); los metales conservan algo más de brillo.
  const sun = '#if ( NUM_SUN_LIGHTS > 0 ) && defined( RE_Direct )';
  swap(sun, `#ifdef STANDARD
	reflectedLight.directSpecular *= mix( 0.03, 0.3, material.metalness );
#endif

${sun}`, 'lights_fragment_begin');
}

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

  // Un entorno PMREM por ambiente, horneado la primera vez que se usa: la carga solo paga el suyo.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envDome = dome(THREE, 50);
  envScene.add(envDome);
  const envs: Partial<Record<Mood, T.Texture>> = {};
  const env = (m: Mood) => {
    if (!envs[m]) {
      setDome(envDome, params(m));
      envs[m] = pmrem.fromScene(envScene, 0, 0.1, 100).texture;
    }
    return envs[m]!;
  };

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
  const emissive: [T.MeshStandardMaterial, number][] = [[M.ceiling, M.ceiling.emissiveIntensity]];
  const cur = params('sunset');
  let tgt = cur;
  let bloom: { strength: number; threshold: number } | null = null;
  let gradeU: typeof grade.uniforms | null = null;
  let vol: ((c: T.Color, k: number) => void) | null = null;
  const volC = new THREE.Color();
  const WHITE = new THREE.Color(1, 1, 1);
  const probes: Partial<Record<Mood, T.Texture>> = {};
  let mood: Mood = 'sunset';
  let eye = 0; // adaptación del ojo: 0 en la calle o en el diorama, 1 a pie en un interior
  let eyeTo = 0;

  const apply = () => {
    setDome(sky, cur);
    hemi.color.copy(cur.hemiSky);
    hemi.groundColor.copy(cur.hemiGround);
    hemi.intensity = cur.hemiI;
    sun.color.copy(cur.sun);
    sun.intensity = cur.sunI;
    sun.position.copy(sun.target.position).addScaledVector(cur.dir, 35);
    sun.shadow.radius = cur.soft;
    // De día y a pie, bajo techo: entra menos cielo (teñía de azul los negros), pesan más las luminarias y, como dentro hay
    // mucha menos luz que en la calle, el ojo se abre al cruzar el umbral.
    const roofed = eye * (1 - Math.max(0, Math.min(1, (cur.exposure - 1.1) / 0.65)));
    scene.environmentIntensity = cur.envI * (1 - 0.5 * roofed);
    hemi.intensity = cur.hemiI * (1 - 0.5 * roofed);
    renderer.toneMappingExposure = cur.exposure * (1 + 0.55 * roofed);
    fog.color.copy(cur.horizon);
    fog.density = cur.fogD;
    hooks.forEach((h) => h(cur));
    lights.forEach(([l, i]) => (l.intensity = i * cur.interior * ((l as T.Light as T.SpotLight).isSpotLight ? 1 + 0.6 * roofed : 1)));
    emissive.forEach(([m, i]) => (m.emissiveIntensity = i * cur.interior));
    // Las luminarias se ven encendidas, pero no suben con la exposición nocturna: solo quemaban su propio canto.
    M.warm.emissiveIntensity = 1.9 * (Math.min(cur.interior, 1.7) + Math.max(0, cur.interior - 1.7) * 0.2);
    M.deco.emissiveIntensity = 2.4 * Math.min(cur.lamps, 1 + (cur.lamps - 1) * 0.4);
    M.night.value = Math.max(0, Math.min(1, (cur.exposure - 1.1) / 0.65));
    if (bloom) {
      bloom.strength = cur.bloom;
      bloom.threshold = cur.bloomT;
    }
    vol?.(volC.copy(cur.sun).lerp(WHITE, 0.35), cur.vol * cur.sunI);
    if (gradeU) {
      gradeU.lift.value.copy(cur.lift);
      gradeU.gain.value.copy(cur.gain);
      gradeU.sat.value = cur.sat;
      gradeU.contrast.value = cur.contrast;
    }
  };

  return {
    grade,
    sun,
    setVolumetric: (h: typeof vol) => (vol = h),
    // Sonda de reflexión: seis vistas del entorno real (calle, árboles, fachadas y suelo soleado) desde delante de la
    // sede, filtradas con PMREM. Sustituye al cielo desnudo como entorno: el vidrio refleja la ciudad y la luz indirecta
    // trae el rebote del suelo. Se hornea una vez por ambiente, ya con la luz de destino, y se guarda.
    bake(sync: () => void) {
      const size = QUALITY[quality].probe;
      if (!size) return;
      if (!probes[mood]) {
        const keep = {} as P;
        COLORS.forEach((c) => (keep[c] = cur[c].clone()));
        NUMS.forEach((n) => (keep[n] = cur[n]));
        for (const v of ['dir', 'lift', 'gain'] as const) keep[v] = cur[v].clone();
        const put = (p: P) => {
          COLORS.forEach((c) => cur[c].copy(p[c]));
          NUMS.forEach((n) => (cur[n] = p[n]));
          for (const v of ['dir', 'lift', 'gain'] as const) cur[v].copy(p[v]);
          apply();
          sync();
        };
        const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType });
        const cam = new THREE.CubeCamera(0.3, 1000, rt);
        cam.position.set(1.5, 3.2, 9.5);
        scene.environment = env(mood);
        put(tgt);
        renderer.shadowMap.needsUpdate = true;
        cam.update(renderer, scene);
        probes[mood] = pmrem.fromCubemap(rt.texture).texture;
        rt.dispose();
        put(keep);
        renderer.shadowMap.needsUpdate = true;
      }
      scene.environment = probes[mood]!;
    },
    // Tras construir la escena: recoge las luces interiores y engancha bloom y gradación.
    attach(b: typeof bloom, g: typeof grade.uniforms) {
      lights = [];
      scene.traverse((o) => ((o as T.PointLight).isPointLight || (o as T.SpotLight).isSpotLight) && lights.push([o as T.PointLight, (o as T.PointLight).intensity]));
      bloom = b;
      gradeU = g;
      apply();
    },
    // La ciudad engancha aquí sus ventanas, farolas y montañas: siguen el ambiente actual (interpolado).
    on(h: (p: { lamps: number; sign: number; win: number; horizon: T.Color; mtn: T.Color; fogD: number; dir: T.Vector3 }) => void) {
      hooks.push(h);
      h(cur);
    },
    // instant: la hora inicial se aplica de golpe. Sin esto la escena arrancaba en 'sunset' e interpolaba ~4 s hacia
    // la hora elegida: el sol giraba, las sombras barrían el césped y el cielo cambiaba de color nada más cargar.
    setMood(m: Mood, instant = false) {
      tgt = params(m);
      mood = m;
      scene.environment = probes[m] ?? env(m);
      if (!instant) return;
      COLORS.forEach((c) => cur[c].copy(tgt[c]));
      NUMS.forEach((n) => (cur[n] = tgt[n]));
      cur.dir.copy(tgt.dir);
      cur.lift.copy(tgt.lift);
      cur.gain.copy(tgt.gain);
      apply();
    },
    indoors: (on: boolean) => (eyeTo = on ? 1 : 0),
    update(dt: number) {
      const k = 1 - Math.exp(-dt * 2.5);
      eye += (eyeTo - eye) * k;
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
    // Tamaño del mapa de sombras (calidad AUTO): three crea el nuevo en el siguiente refresco.
    shadowSize(n: number) {
      n = Math.max(768, n);
      if (sun.shadow.mapSize.x === n) return;
      sun.shadow.mapSize.set(n, n);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      renderer.shadowMap.needsUpdate = true;
    },
    dispose: () => {
      Object.values(probes).forEach((t) => t.dispose());
      pmrem.dispose();
    },
  };
}

const isPlain = (THREE: Three) => (m: T.MeshStandardMaterial) =>
  m.type === 'MeshStandardMaterial' && !m.transparent && !m.map && !m.normalMap && !m.roughnessMap && !m.alphaTest && !m.vertexColors && !m.flatShading && !m.userData.live && !m.emissiveMap && m.emissive.getHex() === 0 && m.onBeforeCompile === THREE.Material.prototype.onBeforeCompile;

// Compilación adelantada: mientras la CPU construye la escena, la GPU ya enlaza los programas de lo construido. Un shader
// depende del número de luces, así que se compila contra una escena testigo con las mismas que tendrá la definitiva
// (1 sol, 1 ambiente, POINTS puntuales y SPOTS focos). Si el recuento cambiara, solo se perdería el adelanto.
const POINTS = 3;
const SPOTS = 6;
export function makeEarlyCompiler(THREE: Three, renderer: T.WebGLRenderer, scene: T.Scene, camera: T.Camera) {
  const stage = new THREE.Scene();
  stage.fog = scene.fog;
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  stage.add(sun, new THREE.HemisphereLight());
  for (let i = 0; i < POINTS; i++) stage.add(new THREE.PointLight());
  for (let i = 0; i < SPOTS; i++) stage.add(new THREE.SpotLight());
  const dark = stage.clone(); // el mapa de sombras se dibuja sin niebla ni entorno, y eso cambia el programa
  dark.fog = null;
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const plain = isPlain(THREE);
  const seen = new Set<string>();
  const flat = new THREE.MeshStandardMaterial({ vertexColors: true });
  const probe = (g: T.BufferGeometry, m: T.Material) => {
    const o = new THREE.InstancedMesh(g, m, 1);
    o.setColorAt(0, new THREE.Color());
    o.receiveShadow = true;
    return o;
  };
  // Las sombras usan su propio material por variante (recorte, instancias, esqueleto): también se adelanta.
  const flip = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide } as Record<number, T.Side>;
  const run = (o: T.Mesh, m: T.Material, tag: string) => {
    const g = o.geometry.attributes;
    const s = m as T.MeshPhysicalMaterial;
    const key = [tag, m.type, m.customProgramCacheKey(), m.side, m.transparent, m.alphaTest, m.vertexColors, m.alphaToCoverage, !!s.map, !!s.normalMap, !!s.roughnessMap, !!s.metalnessMap, !!s.aoMap, !!s.emissiveMap, !!s.bumpMap, !!s.alphaMap, (s.iridescence ?? 0) > 0, m.type === 'ShaderMaterial' && m.uuid, (s.clearcoat ?? 0) > 0, (s.anisotropy ?? 0) > 0, !!g.uv, !!g.normal, !!g.color, (o as T.InstancedMesh).isInstancedMesh, !!(o as T.InstancedMesh).instanceColor, (o as T.SkinnedMesh).isSkinnedMesh].join('|');
    if (seen.has(key)) return;
    seen.add(key);
    const keep = o.material;
    o.material = m;
    renderer.compile(o, camera, tag === 'd' ? dark : stage);
    o.material = keep;
  };
  const cube = new THREE.BoxGeometry();
  // base: materiales conocidos de antemano; se piden antes de construir nada, para que la GPU no espere a la CPU.
  return (base: T.Material[] = []) => {
    stage.environment = scene.environment;
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(rt);
    const visit = (ob: T.Object3D) => {
      let o = ob as T.Mesh;
      const m = o.material as T.MeshStandardMaterial;
      if (!o.isMesh || !m || Array.isArray(m)) return;
      if (m.isMeshStandardMaterial) o.receiveShadow = true;
      if (o.userData.many) (o = probe(o.geometry, m)), (o.castShadow = true); // acabará instanciado
      const solo = (o as T.InstancedMesh).isInstancedMesh || (o as T.SkinnedMesh).isSkinnedMesh;
      if (solo || !plain(m) || o.userData.dynamic || m.side !== THREE.FrontSide) run(o, m, 'c'); // lo liso y quieto se funde después con color por vértice
      if (o.castShadow && m.visible && m.type !== 'ShaderMaterial') {
        const cut = m.alphaTest > 0 || m.alphaToCoverage;
        run(o, new THREE.MeshDepthMaterial({ side: m.shadowSide ?? flip[m.side], alphaTest: m.alphaToCoverage ? 0.5 : m.alphaTest, map: cut || m.map ? m.map : null }), 'd');
      }
    };
    for (const m of base) {
      const o = new THREE.Mesh(cube, m);
      o.castShadow = !m.transparent;
      visit(o);
    }
    scene.traverseVisible(visit);
    if (!seen.has('flat')) {
      seen.add('flat');
      const g = new THREE.BoxGeometry();
      g.setAttribute('color', g.attributes.normal);
      g.deleteAttribute('uv');
      for (const side of [THREE.FrontSide, THREE.DoubleSide]) {
        const m = flat.clone();
        m.side = side;
        const o = new THREE.Mesh(g, m);
        o.receiveShadow = true;
        renderer.compile(o, camera, stage);
      }
      renderer.compile(probe(new THREE.BoxGeometry().deleteAttribute('uv'), new THREE.MeshStandardMaterial()), camera, stage); // liso instanciado
    }
    renderer.setRenderTarget(prev);
  };
}

// Fusiona por material toda la geometría que no se mueve (paredes, mobiliario, árboles...).
// Lo animado se detecta muestreando las animaciones durante t0 segundos: lo que cambia se queda como estaba.
// Cada fusión cuelga de su raíz (planta, cubierta, terraza o escena) para que abrir plantas siga funcionando.
// pause: cede el hilo entre tandas del muestreo (la página sigue respondiendo mientras se analiza).
export async function mergeStatic(THREE: Three, merge: (g: T.BufferGeometry[]) => T.BufferGeometry | null, scene: T.Object3D, roots: T.Object3D[], anim: ((t: number) => void)[], t0: number, pause: () => Promise<void> = async () => {}) {
  const all: T.Object3D[] = [];
  scene.traverse((o) => all.push(o));
  // Todo lo iluminado recibe sombras: mezclar unos que sí y otros que no duplicaba casi cada programa y partía los lotes.
  all.forEach((o) => ((o as T.Mesh).material as T.MeshStandardMaterial)?.isMeshStandardMaterial && (o.receiveShadow = true));
  // Sin asignar memoria: se comparan ~5000 objetos por muestra, y era lo más lento de construir la escena.
  const base = new Float64Array(all.length * 11);
  all.forEach((o, i) => {
    o.position.toArray(base as unknown as number[], i * 11);
    o.quaternion.toArray(base as unknown as number[], i * 11 + 3);
    o.scale.toArray(base as unknown as number[], i * 11 + 7);
    base[i * 11 + 10] = +o.visible;
  });
  const E = 1e-6;
  const moved = (o: T.Object3D, i: number) => {
    const k = i * 11, p = o.position, q = o.quaternion, s = o.scale;
    return (
      Math.abs(p.x - base[k]) > E || Math.abs(p.y - base[k + 1]) > E || Math.abs(p.z - base[k + 2]) > E ||
      Math.abs(q.x - base[k + 3]) > E || Math.abs(q.y - base[k + 4]) > E || Math.abs(q.z - base[k + 5]) > E || Math.abs(q.w - base[k + 6]) > E ||
      Math.abs(s.x - base[k + 7]) > E || Math.abs(s.y - base[k + 8]) > E || Math.abs(s.z - base[k + 9]) > E || +o.visible !== base[k + 10]
    );
  };
  const moving = new Set<T.Object3D>();
  for (let t = 0; t < t0; t += 0.5) {
    if (t % 4 === 0) await pause();
    anim.forEach((a) => a(t));
    all.forEach((o, i) => !moving.has(o) && moved(o, i) && moving.add(o));
  }
  anim.forEach((a) => a(t0));

  // Los materiales lisos y opacos (sin mapas, sin emisión, sin shader propio) que comparten acabado se funden en uno con
  // el color en los vértices: cientos de grises, negros y lacas distintos pasan a unos pocos lotes por planta.
  const flats = new Map<string, T.MeshStandardMaterial>();
  const plain = isPlain(THREE);
  const flatOf = (m: T.MeshStandardMaterial) => {
    const q = (v: number) => Math.round(v * 12) / 12;
    const k = [q(m.roughness), q(m.metalness), m.side].join('|');
    let f = flats.get(k);
    if (!f) flats.set(k, (f = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: q(m.roughness), metalness: q(m.metalness), side: m.side })));
    return f;
  };
  const rootSet = new Set(roots);
  scene.updateMatrixWorld(true);
  const inv = new THREE.Matrix4();
  const rel = new THREE.Matrix4();
  const groups = new Map<string, { root: T.Object3D; mesh: T.Mesh; material: T.Material; geos: T.BufferGeometry[]; list: T.Mesh[] }>();
  const sites: [T.Mesh, T.Object3D][] = [];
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
    if (root) sites.push([mesh, root]);
  }
  // Lo repetido se instancia: misma geometría y acabado, una sola copia en memoria, con un matiz propio por pieza. Por
  // debajo de MANY vértices ahorrados se funde con el resto, que cuesta menos llamadas de dibujo que instanciarlo.
  const MANY = 12000;
  const shape = new Map<T.BufferGeometry, string>();
  const shapeOf = (g: T.BufferGeometry) => {
    let k = shape.get(g);
    if (k === undefined) {
      // Huella: atributos y una muestra de vértices. Muchas piezas iguales se crean por separado.
      const { position: p, uv } = g.attributes;
      const at: (string | number)[] = [Object.keys(g.attributes).sort().join(), p.count, g.index?.count ?? 0];
      for (let i = 0; i < 9; i++) {
        const v = Math.floor((i * (p.count - 1)) / 8);
        at.push(p.getX(v).toFixed(4), p.getY(v).toFixed(4), p.getZ(v).toFixed(4), uv ? uv.getX(v).toFixed(3) + uv.getY(v).toFixed(3) : '');
      }
      shape.set(g, (k = at.join()));
    }
    return k;
  };
  const same = new Map<string, { root: T.Object3D; list: T.Mesh[] }>();
  for (const [mesh, root] of sites) {
    const m = mesh.material as T.MeshStandardMaterial;
    const mat = plain(m) ? [m.roughness, m.metalness, m.side, m.envMapIntensity].join() : m.uuid;
    const k = [root.id, mat, +mesh.castShadow, mesh.renderOrder, mesh.layers.mask, shapeOf(mesh.geometry)].join('|');
    const e = same.get(k);
    if (e) e.list.push(mesh);
    else same.set(k, { root, list: [mesh] });
  }
  const done = new Set<T.Mesh>();
  let r = 5;
  const tint = () => 0.93 + ((r = (r * 16807) % 2147483647) / 2147483647) * 0.14;
  const paint = new THREE.Color();
  for (const { root, list } of same.values()) {
    const [first] = list;
    const m = first.material as T.MeshStandardMaterial;
    if (!m.isMeshStandardMaterial || (!first.userData.many && (m.transparent || (list.length - 1) * first.geometry.attributes.position.count < MANY))) continue;
    const flat = plain(m);
    let mat = m;
    if (flat) (mat = m.clone()), mat.color.set('#ffffff');
    const im = new THREE.InstancedMesh(first.geometry, mat, list.length);
    inv.copy(root.matrixWorld).invert();
    list.forEach((o, i) => {
      im.setMatrixAt(i, rel.multiplyMatrices(inv, o.matrixWorld));
      im.setColorAt(i, (flat ? paint.copy((o.material as T.MeshStandardMaterial).color) : paint.set('#ffffff')).multiplyScalar(tint()));
      done.add(o);
    });
    im.castShadow = first.castShadow;
    im.receiveShadow = first.receiveShadow;
    im.renderOrder = first.renderOrder;
    im.layers.mask = first.layers.mask;
    root.add(im);
    list.forEach((o) => o.removeFromParent());
  }
  for (const [mesh, root] of sites) {
    if (done.has(mesh)) continue;
    let g = mesh.geometry;
    let material = mesh.material as T.Material;
    if (plain(material as T.MeshStandardMaterial)) {
      const { color } = material as T.MeshStandardMaterial;
      const n = g.attributes.position.count;
      const col = new Float32Array(n * 3);
      for (let i = 0; i < n * 3; i += 3) (col[i] = color.r), (col[i + 1] = color.g), (col[i + 2] = color.b);
      g = new THREE.BufferGeometry();
      g.setAttribute('position', mesh.geometry.attributes.position);
      g.setAttribute('normal', mesh.geometry.attributes.normal);
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.setIndex(mesh.geometry.index);
      material = flatOf(material as T.MeshStandardMaterial);
    }
    const key = [root.id, material.uuid, +mesh.castShadow, +mesh.receiveShadow, mesh.renderOrder, Object.keys(g.attributes).sort().join(), g.index ? 1 : 0].join('|');
    let e = groups.get(key);
    if (!e) groups.set(key, (e = { root, mesh, material, geos: [], list: [] }));
    inv.copy(root.matrixWorld).invert();
    // Solo se copia lo que cambia (posición, normal y tangente): clone() volvía a construir cada caja y cada cilindro.
    const c = new THREE.BufferGeometry();
    for (const [n, a] of Object.entries(g.attributes)) c.setAttribute(n, n === 'position' || n === 'normal' || n === 'tangent' ? a.clone() : a);
    c.setIndex(g.index);
    e.geos.push(c.applyMatrix4(rel.multiplyMatrices(inv, mesh.matrixWorld)));
    e.list.push(mesh);
  }
  let merged = 0;
  for (const e of groups.values()) {
    const geo = e.list.length > 1 ? merge(e.geos) : null;
    e.geos.forEach((g) => g.dispose());
    if (!geo) continue;
    const out = new THREE.Mesh(geo, e.material);
    out.castShadow = e.mesh.castShadow;
    out.receiveShadow = e.mesh.receiveShadow;
    out.renderOrder = e.mesh.renderOrder;
    e.root.add(out);
    e.list.forEach((m) => m.removeFromParent());
    merged += e.list.length;
  }
  return merged;
}
