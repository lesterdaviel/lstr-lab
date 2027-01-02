import type * as T from 'three';
import { DOTA_STATS } from '../../../data/dota-stats';
import { size } from '../architecture';
import { F, H, CEIL, BACK, type InteriorKit, type Ctx2D } from './kit';
import type { Person } from '../people';

// PLANTA 1 · DOTA 2 CAREER SIM: centro de entrenamiento y análisis
export default function build(k: InteriorKit, g: T.Object3D, det: T.Object3D) {
  const { geo, rb, bx, cy, pl, sp, add, flat, grp, S, glow, P, glassPart, chair, sit, stand, deskHands, desk, monitor, pc, keyboard, mouse, laptop, sofa, plant, partition, framed, THREE, M, anim, c } = k;
  const { W, D } = size(1);
  const crimson = S('#a3162c', 0.55);
  const crimsonFab = S('#7d1626', 0.95);
  const redLed = glow('#ff1f3d', 2.8);

  // Minimapa genérico dibujado (sin recursos del juego original).
  const lane = (l: number, s: number): [number, number] => {
    if (l === 1) return [0.12 + s * 0.76, 0.88 - s * 0.76];
    const a = s < 0.5 ? s * 2 : (s - 0.5) * 2;
    if (l === 0) return s < 0.5 ? [0.12, 0.88 - a * 0.76] : [0.12 + a * 0.76, 0.12];
    return s < 0.5 ? [0.12 + a * 0.76, 0.88] : [0.88, 0.88 - a * 0.76];
  };
  const map = (x: Ctx2D, t: number, x0: number, y0: number, s: number) => {
    const p = (u: number, v: number): [number, number] => [x0 + u * s, y0 + v * s];
    x.fillStyle = '#35502f';
    x.fillRect(x0, y0, s, s);
    x.fillStyle = '#4a3a30';
    x.beginPath();
    x.moveTo(...p(0.2, 0));
    x.lineTo(...p(1, 0));
    x.lineTo(...p(1, 0.8));
    x.fill();
    x.lineCap = 'round';
    x.strokeStyle = '#3d7fc4';
    x.lineWidth = s * 0.06;
    x.beginPath();
    x.moveTo(...p(0.05, 0.1));
    x.lineTo(...p(0.9, 0.95));
    x.stroke();
    x.strokeStyle = '#b8a27a';
    x.lineWidth = s * 0.035;
    for (let l = 0; l < 3; l++) {
      x.beginPath();
      for (const v of [0, 0.5, 1]) x.lineTo(...p(...lane(l, v)));
      x.stroke();
    }
    x.fillStyle = '#5fd16b';
    x.fillRect(...p(0.04, 0.84), s * 0.12, s * 0.12);
    x.fillStyle = '#e0533f';
    x.fillRect(...p(0.84, 0.04), s * 0.12, s * 0.12);
    for (let i = 0; i < 10; i++) {
      const red = i >= 5;
      const [px, py] = p((red ? 0.56 : 0.42) + 0.17 * Math.sin(t * 0.6 + i * 1.3), (red ? 0.42 : 0.58) + 0.14 * Math.cos(t * 0.5 + i * 2));
      x.fillStyle = red ? '#e0533f' : '#5fd16b';
      x.beginPath();
      x.arc(px, py, s * 0.03, 0, Math.PI * 2);
      x.fill();
    }
  };
  const game = c.screen(256, 144, (x, t) => {
    map(x, t, 0, -56, 256);
    x.fillStyle = '#0d0f14';
    x.fillRect(0, 116, 256, 28);
    map(x, t, 4, 100, 40);
    ['#4cc9f0', '#e9c46a', '#d65f8a', '#3ddc84'].forEach((col, i) => {
      x.fillStyle = col;
      x.fillRect(96 + i * 22, 122, 18, 16);
    });
    x.fillStyle = '#3c9d4e';
    x.fillRect(190, 124, 58, 5);
  }, 8);
  // Pantalla panorámica de análisis: minimapa y gráficas de la partida simulada.
  const analysis = c.screen(1024, 410, (x, t) => {
    x.fillStyle = '#0b0d12';
    x.fillRect(0, 0, 1024, 410);
    map(x, t, 16, 16, 378);
    const chart = (x0: number, y0: number, label: string, seedN: number) => {
      x.fillStyle = '#9aa3b2';
      x.font = 'bold 20px system-ui, sans-serif';
      x.fillText(label, x0, y0 - 10);
      x.strokeStyle = '#272c36';
      x.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        x.beginPath();
        x.moveTo(x0, y0 + i * 36);
        x.lineTo(x0 + 580, y0 + i * 36);
        x.stroke();
      }
      [['#5fd16b', 0], ['#e0533f', 1.7]].forEach(([col, ph]) => {
        x.strokeStyle = col as string;
        x.lineWidth = 4;
        x.beginPath();
        for (let i = 0; i <= 29; i++) {
          const v = i / 29;
          x.lineTo(x0 + v * 580, y0 + 144 - v * 110 + Math.sin(i * 0.7 + seedN + (ph as number) + t * 0.3) * 12 - (ph ? 0 : v * 14));
        }
        x.stroke();
      });
    };
    chart(420, 50, 'ORO POR MINUTO', 0);
    chart(420, 250, 'EXPERIENCIA', 2);
  }, 4);
  // Monitor de analítica real (itch.io): las cifras salen de app/data/dota-stats.ts. Se redibuja al cargar las fuentes.
  const fam = (v: string, fb: string) => `${getComputedStyle(document.documentElement).getPropertyValue(v).trim() || fb}, ${fb}`;
  const drawStats = (x: Ctx2D) => {
    const sans = fam('--font-grotesk', 'sans-serif');
    const mono = fam('--font-plex', 'monospace');
    const S = DOTA_STATS;
    x.fillStyle = '#16181c';
    x.fillRect(0, 0, 1024, 512);
    x.fillStyle = '#c0283f';
    x.fillRect(0, 0, 1024, 8);
    x.fillStyle = '#eceae4';
    x.font = `700 44px ${sans}`;
    x.fillText(S.title.toUpperCase(), 40, 74);
    x.fillStyle = '#e0435a';
    x.font = `600 30px ${sans}`;
    x.fillText(S.subtitle.toUpperCase(), 40, 114);
    x.textAlign = 'right';
    x.fillStyle = '#ffffff8c';
    x.font = `500 20px ${mono}`;
    x.fillText(`${S.source.toUpperCase()} · ${S.dateShort}`, 984, 74);
    x.textAlign = 'left';
    x.fillStyle = '#ffffff26';
    x.fillRect(40, 140, 944, 2);
    S.metrics.filter((m) => m.primary).forEach((m, i) => {
      const x0 = 40 + i * 322;
      x.fillStyle = '#c0283f';
      x.fillRect(x0, 172, 5, 160);
      x.fillStyle = '#ffffff99';
      x.font = `500 20px ${mono}`;
      x.fillText(m.label.toUpperCase(), x0 + 22, 200);
      x.fillStyle = '#eceae4';
      x.font = `600 104px ${mono}`;
      x.fillText(m.value, x0 + 18, 310);
    });
    x.fillStyle = '#ffffff1f';
    for (let i = 0; i < 944; i += 14) x.fillRect(40 + i, 366, 7, 2);
    S.metrics.filter((m) => !m.primary).forEach((m, i) => {
      const x0 = 40 + i * 322;
      x.fillStyle = '#ffffff80';
      x.font = `500 18px ${mono}`;
      x.fillText(m.label.toUpperCase(), x0, 408);
      x.fillStyle = '#eceae4';
      x.font = `500 40px ${mono}`;
      x.fillText(m.value, x0, 456);
    });
    x.textAlign = 'right';
    x.fillStyle = '#ffffff66';
    x.font = `400 17px ${mono}`;
    x.fillText('INSTANTÁNEA · NO EN TIEMPO REAL', 984, 456);
    x.textAlign = 'left';
  };
  const board = c.screen(1024, 512, drawStats, 1e-6);
  const fl = (v: string) => getComputedStyle(document.documentElement).getPropertyValue(v).trim() || 'sans-serif';
  void Promise.all(['700 40px ' + fl('--font-grotesk'), '600 40px ' + fl('--font-grotesk'), '500 40px ' + fl('--font-plex'), '600 40px ' + fl('--font-plex')].map((sp) => document.fonts?.load(sp))).catch(() => {}).then(() => {
    drawStats((board.tex.image as HTMLCanvasElement).getContext('2d', { willReadFrequently: true })!);
    board.tex.needsUpdate = true;
  });

  // Sala de análisis acristalada.
  partition(g, -1.15, -2.08, -1.15, 0.4);
  partition(g, -2.83, 0.4, -1.75, 0.4);
  partition(g, -1.3, 0.4, -1.15, 0.4);
  partition(g, -1.75, 0.4, -1.3, 0.4, 1.2);
  // Junto a la puerta del ascensor (z local -0,45 ± 0,37): pantalla más estrecha, a su izquierda.
  add(rb(0.03, 0.51, 1.22, 0.01), P.bezel, g, -W / 2 + 0.135, 1.05, -1.47);
  flat(1.16, 0.465, analysis.mat, g, -W / 2 + 0.152, 1.05, -1.47, Math.PI / 2);
  framed(g, -2.05, 1.3, BACK, 0, 0.9, 0.45, board.mat, P.black);
  desk(g, -2.05, -0.9, Math.PI / 2, 1.0, 0.5, P.black, P.black);
  chair(g, -1.605, -1.2, -Math.PI / 2, 'office', P.fabric);
  chair(g, -1.605, -0.6, -Math.PI / 2, 'office', P.fabric);
  const analyst = sit(g, -1.605, -1.2, -Math.PI / 2, 'dt-analyst', 0.2825, 0.04);
  laptop(det, -1.98, -1.2, Math.PI / 2, game.mat);
  deskHands(analyst, [-1.93, -1.2], null, F + H, [-2.06, F + H + 0.09, -1.2]);

  // Sala de entrenamiento: cinco puestos, monitores gaming, torres, sillas de competición, paneles acústicos.
  const dg = desk(g, 1.0, -1.62, 0, 3.6, 0.44, P.black, P.black, { tray: true, legs: [-0.9, 0.9] });
  add(bx(3.5, 0.012, 0.012), redLed, dg, 0, H - 0.03, 0.214);
  add(bx(3.7, 0.02, 0.02), redLed, g, 1.0, CEIL - 0.04, -2.065);
  add(bx(3.7, 0.015, 0.015), redLed, g, 1.0, F + 0.02, -2.07);
  for (let i = 0; i < 12; i++)
    for (let r = 0; r < 3; r++) add(rb(0.28, 0.28, 0.035, 0.012), M.cloth((i + r) % 3 ? '#3a3d44' : '#8f1f31', 'panel'), g, -0.65 + i * 0.3, 0.98 + r * 0.31, -2.06);
  const players: Person[] = [];
  for (let i = 0; i < 5; i++) {
    const x = -0.44 + i * 0.72;
    monitor(g, x, F + H, -1.74, 0, 0.36, 0.2, game.mat);
    keyboard(det, x - 0.04, -1.5, 0, 0.2);
    mouse(det, x + 0.17, -1.49);
    add(rb(0.2, 0.003, 0.17, 0.002), crimsonFab, det, x + 0.17, F + H + 0.002, -1.5);
    pc(g, x + 0.3, -1.7, 0, '#ff2a3d');
    chair(g, x, -1.175, Math.PI, 'gaming', P.black, crimson);
    const q = sit(g, x, -1.175, Math.PI, `dt-p${i}`, 0.2825, 0.1);
    deskHands(q, [x - 0.04, -1.5], [x + 0.17, -1.49], F + H, [x, F + H + 0.14, -1.74]);
    players.push(q);
  }
  // Foco de la sala: la partida del simulador en una pantalla colgada frente al ascensor, por encima de las cabezas.
  const big = grp(g, W / 2 - 0.16, 1.5, -0.42, -Math.PI / 2);
  add(rb(1.34, 0.77, 0.05, 0.012), P.bezel, big, 0, 0, 0);
  flat(1.28, 0.72, game.mat, big, 0, 0, 0.0265);
  for (const s of [-1, 1]) add(cy(0.008, 0.008, CEIL - 1.885, 8), P.black, big, s * 0.45, (CEIL - 1.5 + 0.385) / 2, 0);
  // Vitrina de trofeos genéricos.
  // Junto al ventanal lateral y mirando a la sala: antes estaba tras la mampara, justo en el eje del ascensor, y tapaba los puestos.
  const tv = grp(g, W / 2 - 0.2, F, 0.95, -Math.PI / 2);
  add(rb(0.6, 0.38, 0.26, 0.01), P.black, tv, 0, 0.19, 0);
  for (const [px, pz] of [[-0.29, -0.12], [0.29, -0.12], [-0.29, 0.12], [0.29, 0.12]]) add(bx(0.015, 0.82, 0.015), P.alu, tv, px, 0.79, pz);
  add(rb(0.6, 0.03, 0.26, 0.008), P.black, tv, 0, 1.215, 0);
  add(bx(0.56, 0.01, 0.01), glow('#fff4e0', 2.4), tv, 0, 1.195, 0.11);
  for (const [w, x0, z0, ry] of [[0.58, 0, 0.125, 0], [0.24, -0.295, 0, Math.PI / 2], [0.24, 0.295, 0, Math.PI / 2]] as const) {
    const o = add(pl(w, 0.82), glassPart, tv, x0, 0.79, z0, 0, ry);
    o.castShadow = false;
  }
  for (const yy of [0.66, 0.93]) add(bx(0.56, 0.008, 0.22), glassPart, tv, 0, yy, 0);
  const cup = geo('cup', () => new THREE.LatheGeometry([[0, 0], [0.025, 0], [0.025, 0.012], [0.007, 0.02], [0.007, 0.05], [0.03, 0.07], [0.036, 0.11], [0.032, 0.115], [0, 0.08]].map(([a, b]) => new THREE.Vector2(a, b)), 20));
  for (const [yy, n] of [[0.38, 3], [0.664, 2], [0.934, 3]] as const)
    for (let i = 0; i < n; i++) {
      const tx = (i - (n - 1) / 2) * 0.17;
      add(rb(0.06, 0.03, 0.06, 0.005), P.black, tv, tx, yy + 0.015, 0);
      const cp = add(cup, P.gold, tv, tx, yy + 0.03, 0);
      cp.scale.setScalar(0.8 + ((i + n) % 3) * 0.2);
    }
  // Zona de descanso del equipo.
  sofa(g, -2.57, 1.14, Math.PI / 2, 1.2, M.cloth('#454951'), M.cloth('#a3162c'));
  const ct = grp(g, -1.95, F, 1.14);
  add(rb(0.4, 0.025, 0.7, 0.008), P.black, ct, 0, 0.22, 0);
  for (const s of [-1, 1]) add(bx(0.36, 0.2, 0.02), P.black, ct, 0, 0.1, s * 0.33);
  const resting = sit(g, -2.5, 0.84, Math.PI / 2, 'dt-rest', 0.24, -0.22);
  const ph = resting.s;
  add(rb(0.035, 0.07, 0.006, 0.003), glow('#8ecae6', 1.2), resting.g, 0.0, 0.645 * ph, 0.2 * ph, -0.6);
  c.people.hold(resting, 0, -0.022 * ph, 0.625 * ph, 0.19 * ph);
  c.people.hold(resting, 1, 0.022 * ph, 0.625 * ph, 0.19 * ph);
  resting.st.pitch = 0.72;
  plant(g, -2.6, 1.97, 1.1, M.graphite);
  plant(g, 2.7, 1.95, 1.0, M.graphite); // la esquina del fondo la ocupan la mesa corrida y la torre del quinto puesto
  add(cy(0.02, 0.018, 0.045, 12), crimson, det, -1.9, F + 0.255, 1.04); // la taza, sobre la mesa baja (no a altura de escritorio)
  const coach = stand(g, 0.4, -0.62, Math.PI / 2, 'dt-coach');
  add(rb(0.12, 0.17, 0.008, 0.004), P.bezel, coach.elbows[0], 0, -0.13 * coach.s, 0.032, 0, 0, 0);
  coach.st.pitch = 0.42;

  anim.push((t) => {
    const cc = Math.cos(t * 0.3);
    coach.g.position.x = 1.0 + Math.sin(t * 0.3) * 1.35;
    coach.g.rotation.y = cc > 0 ? Math.PI / 2 : -Math.PI / 2;
    c.people.stride(coach, t * 6, 0.35 * Math.abs(cc));
    coach.arms[0].rotation.set(-0.4, 0, -0.14);
    coach.elbows[0].rotation.x = -1.25;
  });
}
