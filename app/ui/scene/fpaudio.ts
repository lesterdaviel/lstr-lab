import type * as T from 'three';

// Sonido de la exploración en primera persona, sintetizado con Web Audio (sin archivos): pisadas según el suelo,
// puertas, campanilla y zumbido del ascensor, ambiente de oficina o de calle, ventiladores, servidores y teclados.
// Las fuentes fijas usan audio espacial (HRTF). El contexto solo nace tras el gesto que activa la exploración.
export type Surface = 'wood' | 'stone' | 'metal' | 'deck';
type P3 = [number, number, number];

export function makeFpAudio(spots: { servers: P3; fans: P3; keys: P3[] }) {
  let ctx: AudioContext | null = null;
  let master: GainNode;
  let noise: AudioBuffer;
  let gIn: GainNode;
  let gOut: GainNode;
  let gLift: GainNode;
  let gWind: GainNode;
  let birdT = 2;
  let cars: { g: GainNode; p: PannerNode }[] = [];
  let on = true;
  let keyT = 0;

  const loop = (dest: AudioNode, type: BiquadFilterType, f: number, q: number) => {
    const src = ctx!.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const bq = ctx!.createBiquadFilter();
    bq.type = type;
    bq.frequency.value = f;
    bq.Q.value = q;
    src.connect(bq).connect(dest);
    src.start();
    return bq;
  };
  const pan = (p: P3, ref = 1.2) => {
    const n = ctx!.createPanner();
    n.panningModel = 'HRTF';
    n.distanceModel = 'inverse';
    n.refDistance = ref;
    n.rolloffFactor = 1.6;
    n.positionX.value = p[0];
    n.positionY.value = p[1];
    n.positionZ.value = p[2];
    n.connect(master);
    return n;
  };
  const start = () => {
    if (ctx) return void (ctx.state === 'suspended' && ctx.resume());
    try {
      ctx = new AudioContext();
    } catch {
      return;
    }
    master = ctx.createGain();
    master.gain.value = on ? 0.9 : 0;
    master.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    let b = 0;
    for (let i = 0; i < d.length; i++) {
      b = 0.985 * b + 0.015 * (Math.random() * 2 - 1); // ruido marrón suave para los fondos
      d[i] = Math.random() * 2 - 1;
      if (i % 2) d[i] = d[i] * 0.4 + b * 6;
    }
    gIn = ctx.createGain();
    gIn.gain.value = 0;
    gIn.connect(master);
    loop(gIn, 'lowpass', 190, 0.7); // climatización de oficina
    gOut = ctx.createGain();
    gOut.gain.value = 0;
    gOut.connect(master);
    loop(gOut, 'bandpass', 420, 0.35); // rumor de la ciudad
    loop(gOut, 'lowpass', 120, 0.6); // tráfico lejano: graves continuos
    gWind = ctx.createGain();
    gWind.gain.value = 0;
    gWind.connect(master);
    loop(gWind, 'highpass', 1600, 0.3); // viento en las hojas
    // Coches cercanos: tres fuentes que siguen a los vehículos más próximos (rodadura y motor).
    cars = [0, 1, 2].map(() => {
      const g = ctx!.createGain();
      g.gain.value = 0;
      const p = pan([0, 0, 0], 2.2);
      g.connect(p);
      loop(g, 'lowpass', 300, 0.9);
      loop(g, 'bandpass', 900, 0.7);
      return { g, p };
    });
    const srv = ctx.createGain();
    srv.gain.value = 0.05;
    srv.connect(pan(spots.servers, 0.8));
    loop(srv, 'bandpass', 150, 2.2);
    const hum = ctx.createOscillator();
    hum.frequency.value = 120;
    const hg = ctx.createGain();
    hg.gain.value = 0.012;
    hum.connect(hg).connect(srv);
    hum.start();
    const fan = ctx.createGain();
    fan.gain.value = 0.035;
    fan.connect(pan(spots.fans, 0.9));
    loop(fan, 'bandpass', 900, 0.9);
    gLift = ctx.createGain();
    gLift.gain.value = 0;
    gLift.connect(master);
    loop(gLift, 'lowpass', 110, 1.2);
  };
  // Golpe corto de ruido filtrado: pisadas, teclas y roces de las puertas.
  const burst = (dest: AudioNode, f: number, q: number, dur: number, vol: number, type: BiquadFilterType = 'bandpass', sweep = 0) => {
    if (!ctx) return;
    const t = ctx.currentTime;
    const s = ctx.createBufferSource();
    s.buffer = noise;
    const bq = ctx.createBiquadFilter();
    bq.type = type;
    bq.frequency.setValueAtTime(f, t);
    if (sweep) bq.frequency.exponentialRampToValueAtTime(f * sweep, t + dur);
    bq.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(bq).connect(g).connect(dest);
    s.start(t, Math.random() * 1.5, dur + 0.05);
  };
  const STEP: Record<Surface, [number, number, number, number]> = { wood: [520, 1.1, 0.09, 0.16], stone: [1700, 0.8, 0.06, 0.1], metal: [2600, 6, 0.12, 0.07], deck: [380, 1.4, 0.1, 0.17] };
  return {
    start,
    setOn: (v: boolean) => {
      on = v;
      if (ctx) master.gain.setTargetAtTime(v ? 0.9 : 0, ctx.currentTime, 0.1);
    },
    suspend: () => void ctx?.suspend(),
    step: (s: Surface) => {
      const [f, q, d, v] = STEP[s];
      if (ctx) burst(master, f * (0.9 + Math.random() * 0.2), q, d, v * 0.5);
    },
    door: (p: T.Vector3) => ctx && burst(pan([p.x, p.y, p.z]), 700, 0.6, 0.8, 0.14, 'bandpass', 2.2),
    ding: (p: T.Vector3) => {
      if (!ctx) return;
      const out = pan([p.x, p.y, p.z]);
      [1318.5, 1046.5].forEach((f, i) => {
        const o = ctx!.createOscillator();
        const g = ctx!.createGain();
        const t = ctx!.currentTime + i * 0.28;
        o.frequency.value = f;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.09, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
        o.connect(g).connect(out);
        o.start(t);
        o.stop(t + 1.2);
      });
    },
    // Cada fotograma: oyente en la cámara, mezcla dentro/fuera, zumbido del ascensor y teclados cercanos.
    update: (cam: T.PerspectiveCamera, dt: number, st: { inside: boolean; lift: boolean; floor: number; cars?: { x: number; z: number; v: number }[] }) => {
      if (!ctx) return;
      const l = ctx.listener;
      const t = ctx.currentTime;
      const f = cam.getWorldDirection(cam.position.clone().set(0, 0, 0));
      if (l.positionX) {
        l.positionX.setTargetAtTime(cam.position.x, t, 0.02);
        l.positionY.setTargetAtTime(cam.position.y, t, 0.02);
        l.positionZ.setTargetAtTime(cam.position.z, t, 0.02);
        l.forwardX.setTargetAtTime(f.x, t, 0.02);
        l.forwardY.setTargetAtTime(f.y, t, 0.02);
        l.forwardZ.setTargetAtTime(f.z, t, 0.02);
      } else l.setPosition(cam.position.x, cam.position.y, cam.position.z);
      gIn.gain.setTargetAtTime(st.inside ? 0.05 : 0, t, 0.4);
      gOut.gain.setTargetAtTime(st.inside ? 0.008 : 0.05, t, 0.4);
      gLift.gain.setTargetAtTime(st.lift ? 0.22 : 0, t, 0.25);
      // Viento con rachas lentas, pájaros de vez en cuando y coches que pasan; dentro del edificio casi no se oyen.
      const out = st.inside ? 0.12 : 1;
      gWind.gain.setTargetAtTime((0.012 + Math.max(0, Math.sin(t * 0.21) * Math.sin(t * 0.07)) * 0.03) * out, t, 0.8);
      cars.forEach((c, i) => {
        const q = st.cars?.[i];
        c.g.gain.setTargetAtTime(q ? Math.min(0.5, q.v / 5) * 0.35 * out : 0, t, 0.15);
        if (q) {
          c.p.positionX.setTargetAtTime(q.x, t, 0.05);
          c.p.positionY.setTargetAtTime(0.4, t, 0.05);
          c.p.positionZ.setTargetAtTime(q.z, t, 0.05);
        }
      });
      birdT -= dt;
      if (birdT <= 0 && !st.inside) {
        birdT = 1.5 + Math.random() * 5;
        const a = Math.random() * 6.28;
        const o = pan([cam.position.x + Math.cos(a) * 9, 6 + Math.random() * 4, cam.position.z + Math.sin(a) * 9], 3);
        const n = 2 + Math.floor(Math.random() * 3);
        for (let i = 0; i < n; i++) {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          const t0 = t + i * 0.13;
          const f0 = 2600 + Math.random() * 1400;
          osc.frequency.setValueAtTime(f0, t0);
          osc.frequency.exponentialRampToValueAtTime(f0 * (1.2 + Math.random() * 0.4), t0 + 0.07);
          g.gain.setValueAtTime(0, t0);
          g.gain.linearRampToValueAtTime(0.025, t0 + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.09);
          osc.connect(g).connect(o);
          osc.start(t0);
          osc.stop(t0 + 0.1);
        }
      }
      // Teclados de LIFE//SIM: tecleo irregular de quien está programando, solo en esa planta.
      keyT -= dt;
      if (st.floor === 0 && keyT <= 0) {
        keyT = 0.07 + Math.random() * (Math.random() < 0.15 ? 0.9 : 0.16);
        const k = spots.keys[Math.floor(Math.random() * spots.keys.length)];
        burst(pan(k, 0.5), 3200, 2, 0.025, 0.08, 'highpass');
      }
    },
  };
}
export type FpAudio = ReturnType<typeof makeFpAudio>;
