import type * as T from 'three';

type Three = typeof import('three');

// Sombra de contacto: mancha radial precalculada que oscurece el suelo bajo pies y patas, sin luces ni pasadas extra.
// Un único material compartido (se fusiona con el resto del mobiliario estático).
// Color de una luz según su temperatura (cuerpo negro, ajuste de Helland para K < 6600) visto con la cámara balanceada a
// 5000 K, como una foto de interiores nocturna. Sin ese balance, 3000 K sobre madera y hormigón salía naranja.
export const kelvin = (THREE: typeof import('three'), K: number) => {
  const rgb = (k: number) => new THREE.Color().setRGB(1, (99.47 * Math.log(k / 100) - 161.12) / 255, (138.52 * Math.log(k / 100 - 10) - 305.04) / 255, THREE.SRGBColorSpace);
  const [c, w] = [rgb(K), rgb(5000)];
  return c.setRGB(1, Math.min(1, c.g / w.g), Math.min(1, c.b / w.b));
};
let contactMat: T.MeshBasicMaterial | null = null;
export function contactShadow(THREE: Three) {
  if (contactMat) return contactMat;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const x = cv.getContext('2d', { willReadFrequently: true })!;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(0,0,0,0.85)');
  g.addColorStop(0.4, 'rgba(0,0,0,0.5)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  contactMat = new THREE.MeshBasicMaterial({ color: '#000000', map: new THREE.CanvasTexture(cv), transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  return contactMat;
}
type Ctx = CanvasRenderingContext2D;

// Paleta de la sede: hormigón gris cálido, grafito, aluminio oscuro, cristal ahumado, roble y vegetación.
// Las texturas se dibujan en canvas (sin descargas) y la misma imagen sirve de relieve.
// Escala de referencia: 1 unidad = 1,75 m.
export function makeMaterials(THREE: Three, texSize = 0) {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const draw = (w: number, h: number, base: string, fn: (c: Ctx, w: number, h: number) => void) => {
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const c = cv.getContext('2d', { willReadFrequently: true })!; // se lee para derivar el relieve
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    fn(c, w, h);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    return t;
  };
  const grain = (c: Ctx, w: number, h: number, n: number, cols: string[], s: number, a = 0.12) => {
    for (let i = 0; i < n; i++) {
      c.globalAlpha = a * (0.4 + rnd());
      c.fillStyle = cols[i % cols.length];
      const r = s * (0.4 + rnd());
      c.fillRect(rnd() * w, rnd() * h, r, r);
    }
    c.globalAlpha = 1;
  };
  const stains = (c: Ctx, w: number, h: number, n: number, col: string) => {
    for (let i = 0; i < n; i++) {
      const x = rnd() * w;
      const y = rnd() * h;
      const r = (0.15 + rnd() * 0.35) * Math.max(w, h);
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, col);
      g.addColorStop(1, 'transparent');
      c.globalAlpha = 0.05 + rnd() * 0.06;
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    }
    c.globalAlpha = 1;
  };
  const joints = (c: Ctx, w: number, h: number, rows: number, cols: number, col: string, lw = 2, stagger = false) => {
    c.strokeStyle = col;
    c.lineWidth = lw;
    c.beginPath();
    for (let j = 0; j <= rows; j++) {
      c.moveTo(0, (j * h) / rows);
      c.lineTo(w, (j * h) / rows);
    }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i <= cols; i++) {
        const x = ((i + (stagger && j % 2 ? 0.5 : 0)) * w) / cols;
        c.moveTo(x, (j * h) / rows);
        c.lineTo(x, ((j + 1) * h) / rows);
      }
    c.stroke();
  };

  // Tono medio de lo que llega escaneado: con la descarga en marcha basta un canvas mínimo, y el dibujo completo solo se
  // hace si no hay escaneos (ahorro de datos) o si uno falla.
  const full = new Map<T.Texture, () => HTMLCanvasElement>();
  const quick = (w: number, h: number, base: string, fn: (c: Ctx, w: number, h: number) => void) => {
    if (!texSize) return draw(w, h, base, fn);
    const t = draw(32, 32, base, (c) => grain(c, 32, 32, 90, ['#000000', '#ffffff'], 3, 0.05));
    full.set(t, () => draw(w, h, base, fn).image as HTMLCanvasElement);
    return t;
  };
  const TEX = {
    // Hormigón visto de encofrado: un panel de 0,9 × 1,8 m con sus seis berenjenos.
    ando: quick(512, 1024, '#a69f94', (c, w, h) => {
      // Variación natural de tono (lechadas, curado desigual), cálida y fría.
      stains(c, w, h, 10, '#8f887d');
      stains(c, w, h, 6, '#b7b0a4');
      stains(c, w, h, 4, '#9a9a96');
      // Marcas del tablero fenólico: vetas verticales muy tenues.
      for (let i = 0; i < 140; i++) {
        const x = rnd() * w;
        c.strokeStyle = `rgba(${rnd() < 0.5 ? '120,113,103' : '190,184,174'},${0.04 + rnd() * 0.06})`;
        c.lineWidth = 0.6 + rnd() * 1.6;
        c.beginPath();
        c.moveTo(x, 0);
        c.bezierCurveTo(x + rnd() * 6 - 3, h * 0.3, x + rnd() * 6 - 3, h * 0.7, x + rnd() * 4 - 2, h);
        c.stroke();
      }
      grain(c, w, h, 16000, ['#9b9489', '#c9c3b8', '#857d72'], 1.8, 0.1);
      // Microporos (coqueras de aire): puntos oscuros con borde claro, más densos abajo.
      for (let i = 0; i < 1300; i++) {
        const x = rnd() * w;
        const y = Math.pow(rnd(), 0.8) * h;
        const r = 0.5 + rnd() * rnd() * 2.4;
        c.fillStyle = `rgba(214,208,198,${0.25 + rnd() * 0.2})`;
        c.beginPath();
        c.arc(x + 0.5, y + 0.6, r * 1.25, 0, 6.283);
        c.fill();
        c.fillStyle = `rgba(58,53,47,${0.3 + rnd() * 0.35})`;
        c.beginPath();
        c.arc(x, y, r, 0, 6.283);
        c.fill();
      }
      // Juntas entre paneles con la rebaba de lechada irregular a lo largo del borde.
      c.strokeStyle = 'rgba(66,60,53,.55)';
      c.lineWidth = 2.5;
      c.strokeRect(1.25, 1.25, w - 2.5, h - 2.5);
      for (let i = 0; i < 260; i++) {
        const t = rnd();
        const side = Math.floor(rnd() * 4);
        const [x, y] = [[t * w, 3 + rnd() * 5], [t * w, h - 3 - rnd() * 5], [3 + rnd() * 5, t * h], [w - 3 - rnd() * 5, t * h]][side];
        c.fillStyle = rnd() < 0.6 ? `rgba(80,74,66,${0.15 + rnd() * 0.2})` : `rgba(205,199,189,${0.15 + rnd() * 0.2})`;
        c.fillRect(x, y, 1 + rnd() * 4, 1 + rnd() * 4);
      }
      // Latiguillos: cono de 2,5 cm con fondo oscuro, sombra interior y anillo claro de mortero.
      for (const x of [0.22, 0.78])
        for (const y of [1 / 6, 0.5, 5 / 6]) {
          const [cx, cy] = [x * w + rnd() * 2 - 1, y * h + rnd() * 2 - 1];
          const g = c.createRadialGradient(cx, cy, 0.5, cx, cy, 9);
          g.addColorStop(0, 'rgba(34,31,28,.95)');
          g.addColorStop(0.35, 'rgba(58,53,47,.8)');
          g.addColorStop(0.7, 'rgba(120,113,103,.35)');
          g.addColorStop(0.86, 'rgba(206,200,190,.45)');
          g.addColorStop(1, 'transparent');
          c.fillStyle = g;
          c.fillRect(cx - 10, cy - 10, 20, 20);
        }
    }),
    concrete: quick(512, 512, '#a8a196', (c, w, h) => {
      stains(c, w, h, 9, '#958e83');
      stains(c, w, h, 5, '#b9b2a6');
      grain(c, w, h, 14000, ['#a39c91', '#cbc5ba', '#8e877c'], 1.8, 0.12);
      for (let i = 0; i < 260; i++) {
        c.fillStyle = `rgba(70,64,57,${0.15 + rnd() * 0.25})`;
        c.beginPath();
        c.arc(rnd() * w, rnd() * h, 0.4 + rnd() * rnd() * 1.6, 0, 6.283);
        c.fill();
      }
    }),
    oak: quick(512, 512, '#b48a5a', (c, w, h) => {
      const tones = ['#ad8253', '#bc9363', '#a67b4d', '#b88d5d', '#a37a4c', '#c29a6a', '#b0865a'];
      const pw = w / 6;
      for (let i = 0; i < 6; i++) {
        const x0 = i * pw;
        // Dos piezas por tabla con testa desplazada, cada una con su tono.
        const cut = (0.2 + rnd() * 0.6) * h;
        for (const [y0, y1] of [[0, cut], [cut, h]]) {
          c.fillStyle = tones[Math.floor(rnd() * tones.length)];
          c.fillRect(x0, y0, pw, y1 - y0);
          // Veta: líneas casi paralelas, más densas en el duramen; algunas tablas con catedrales.
          const cath = rnd() < 0.45;
          for (let k = 0; k < 26; k++) {
            const gx = x0 + 2 + rnd() * (pw - 4);
            c.strokeStyle = `rgba(${rnd() < 0.7 ? '88,55,28' : '210,170,120'},${0.06 + rnd() * 0.12})`;
            c.lineWidth = 0.5 + rnd() * 1.2;
            c.beginPath();
            c.moveTo(gx, y0);
            c.bezierCurveTo(gx + rnd() * 5 - 2.5, y0 + (y1 - y0) * 0.35, gx + rnd() * 5 - 2.5, y0 + (y1 - y0) * 0.7, gx + rnd() * 3 - 1.5, y1);
            c.stroke();
          }
          if (cath) {
            const cx = x0 + pw / 2 + (rnd() - 0.5) * pw * 0.3;
            const cy = y0 + (y1 - y0) * (0.3 + rnd() * 0.4);
            for (let k = 1; k < 7; k++) {
              c.strokeStyle = `rgba(86,52,26,${0.1 + rnd() * 0.08})`;
              c.lineWidth = 0.8;
              c.beginPath();
              c.ellipse(cx, cy, k * pw * 0.06, k * (y1 - y0) * 0.09, 0, 0, 6.283);
              c.stroke();
            }
          }
          if (rnd() < 0.18) {
            const kx = x0 + pw * (0.25 + rnd() * 0.5);
            const ky = y0 + (y1 - y0) * rnd();
            const g = c.createRadialGradient(kx, ky, 0, kx, ky, 4);
            g.addColorStop(0, 'rgba(60,36,18,.7)');
            g.addColorStop(1, 'transparent');
            c.fillStyle = g;
            c.fillRect(kx - 5, ky - 5, 10, 10);
          }
        }
        c.fillStyle = 'rgba(52,32,16,.6)';
        c.fillRect(x0, cut - 0.75, pw, 1.5);
        // Junta longitudinal: ranura oscura con microbisel claro.
        c.fillStyle = 'rgba(50,30,14,.65)';
        c.fillRect(x0, 0, 1.6, h);
        c.fillStyle = 'rgba(230,200,160,.18)';
        c.fillRect(x0 + 1.6, 0, 1, h);
      }
      grain(c, w, h, 5000, ['#8a5f36', '#d1a879'], 1.2, 0.08);
    }),
    // Césped seamless de 1024 px: cada mancha y cada brizna que toca un borde se dibuja también en el lado opuesto.
    // Antes se cortaban en el borde de la tesela y el césped mostraba una rejilla de líneas que parpadeaba en escorzo.
    grass: quick(256, 256, '#64743f', (c, w, h) => {
      let g = 97;
      const r = () => (g = (g * 16807) % 2147483647) / 2147483647;
      const wrap = (x: number, y: number, m: number, fn: (x: number, y: number) => void) => {
        for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) if (x + dx > -m && x + dx < w + m && y + dy > -m && y + dy < h + m) fn(x + dx, y + dy);
      };
      for (let i = 0; i < 14; i++) {
        const x = r() * w;
        const y = r() * h;
        const rad = (0.08 + r() * 0.16) * w;
        const col = ['58,92,44', '112,122,66', '76,104,52'][i % 3];
        const a = 0.1 + r() * 0.1;
        wrap(x, y, rad, (px, py) => {
          const gr = c.createRadialGradient(px, py, 0, px, py, rad);
          gr.addColorStop(0, `rgba(${col},${a})`);
          gr.addColorStop(1, `rgba(${col},0)`);
          c.fillStyle = gr;
          c.fillRect(px - rad, py - rad, rad * 2, rad * 2);
        });
      }
      // Briznas vistas desde arriba: orientación libre, de oscuras (fondo) a claras (puntas). Se agrupan por
      // color, opacidad y grosor en Path2D: ~50 llamadas a stroke() en vez de una por brizna (carga rápida).
      const cols = ['#2f4527', '#3a542e', '#486539', '#567443', '#66844c', '#789656', '#8aa462', '#9cad6c'];
      const paths = new Map<number, Path2D>();
      for (let i = 0; i < 5000; i++) {
        const x = r() * w;
        const y = r() * h;
        const a = r() * Math.PI * 2;
        const l = 5 + r() * 9;
        const ex = Math.cos(a) * l;
        const ey = Math.sin(a) * l;
        const key = Math.floor(r() * cols.length) * 6 + Math.floor(r() * 3) * 2 + Math.floor(r() * 2);
        const p = paths.get(key) ?? new Path2D();
        paths.set(key, p);
        wrap(x, y, 16, (px, py) => {
          p.moveTo(px, py);
          p.lineTo(px + ex, py + ey);
        });
      }
      c.lineCap = 'round';
      for (const key of [...paths.keys()].sort((a, b) => a - b)) {
        c.strokeStyle = cols[Math.floor(key / 6)];
        c.globalAlpha = 0.3 + Math.floor((key % 6) / 2) * 0.22;
        c.lineWidth = 1.3 + (key % 2) * 1.1;
        c.stroke(paths.get(key)!);
      }
      c.globalAlpha = 1;
    }),
    paving: draw(256, 256, '#c4bdb1', (c, w, h) => {
      grain(c, w, h, 3000, ['#aaa397', '#d6d0c5'], 2.4);
      joints(c, w, h, 4, 2, 'rgba(96,90,82,.5)', 2, true);
    }),
    asphalt: quick(256, 256, '#4b4d51', (c, w, h) => grain(c, w, h, 7000, ['#38393d', '#5f6267', '#76797e'], 2, 0.2)),
    gravel: quick(256, 256, '#8d887f', (c, w, h) => grain(c, w, h, 8000, ['#6d6860', '#aaa59c', '#5c5750', '#c2bdb4'], 3.2, 0.25)),
    stone: draw(256, 256, '#d9d1c3', (c, w, h) => {
      stains(c, w, h, 6, '#bdb3a2');
      grain(c, w, h, 2000, ['#c9c0b0', '#e6dfd3'], 2.2);
      joints(c, w, h, 2, 2, 'rgba(140,130,115,.45)', 1.5);
    }),
    // Horneados con Cycles (scripts/horneado.py): hasta que llegan, su tono medio. Tejido y panel son claros: los tiñe cada mueble.
    carpet: quick(256, 256, '#54585f', (c, w, h) => grain(c, w, h, 8000, ['#454951', '#656a73'], 2, 0.2)),
    fabric: quick(64, 64, '#f0eeea', () => {}),
    panel: quick(64, 64, '#efedea', () => {}),
    bark: quick(64, 64, '#5e4c3d', () => {}),
    // Losas grandes de granito de la plaza: piedra natural con veta, manchas de desgaste y junta fina.
    granite: quick(256, 256, '#b7b1a6', (c, w, h) => {
      stains(c, w, h, 8, '#8f897e');
      grain(c, w, h, 6000, ['#9d978c', '#cfc9be', '#7f7a71', '#e2ddd3'], 1.6, 0.22);
      joints(c, w, h, 2, 1, 'rgba(70,66,60,.6)', 1.5);
    }),
    // Ladrillo visto madrileño: hiladas a soga con llagas de mortero claro y piezas de tono variable.
    brick: quick(256, 256, '#cfc2ab', (c, w, h) => {
      const rows = 16;
      const cols = 4;
      const pal = ['#9b5a3c', '#a8664a', '#8a4e33', '#b3714f', '#94573a'];
      for (let j = 0; j < rows; j++)
        for (let i = -1; i < cols; i++) {
          c.fillStyle = pal[Math.floor(rnd() * pal.length)];
          const x = ((i + (j % 2) * 0.5) * w) / cols;
          c.fillRect(x + 1.5, (j * h) / rows + 1.5, w / cols - 3, h / rows - 3);
        }
      grain(c, w, h, 4000, ['#6e3d28', '#c48a68'], 1.4, 0.15);
      stains(c, w, h, 5, '#5a4a3e');
    }),
    tile: quick(256, 256, '#d7dadc', (c, w, h) => {
      grain(c, w, h, 1500, ['#c3c6ca', '#e8eaec'], 2.4);
      joints(c, w, h, 4, 4, 'rgba(110,116,122,.5)', 1.5);
    }),
  };
  type Kind = keyof typeof TEX;
  const SCALE: Record<Kind, number> = { ando: 1, concrete: 2, oak: 1.1, grass: 2.4, paving: 1.2, asphalt: 4.5, gravel: 1.2, stone: 1.03, carpet: 0.2, fabric: 0.11, panel: 0.28, bark: 0.3, tile: 1.4, granite: 1.8, brick: 1.6 };

  // Mapas PBR derivados de la propia textura (la luminancia hace de altura):
  // normal map por diferencias finitas y un mapa ORM con oclusión en R y rugosidad en G.
  const SCANNED: Kind[] = ['granite', 'ando', 'concrete', 'grass', 'tile', 'asphalt', 'oak', 'gravel', 'brick', 'carpet', 'fabric', 'panel', 'bark'];
  const BAKED: Kind[] = ['carpet', 'fabric', 'panel', 'bark']; // solo en 512: su tesela cubre de 20 a 50 cm
  const derived = new Map<Kind, [T.Texture, T.Texture]>();
  const derive = (k: Kind) => {
    let d = derived.get(k);
    if (d) return d;
    // Los que llegan escaneados arrancan con relieve plano: derivarlo costaba ~0,8 s para usarse unos fotogramas.
    if (SCANNED.includes(k)) {
      const one = (r: number, g: number, b: number) => {
        const cv = document.createElement('canvas');
        cv.width = cv.height = 4;
        const c = cv.getContext('2d', { willReadFrequently: true })!;
        c.fillStyle = `rgb(${r},${g},${b})`;
        c.fillRect(0, 0, 4, 4);
        const t = new THREE.CanvasTexture(cv);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = 8;
        return t;
      };
      derived.set(k, (d = [one(128, 128, 255), one(255, 215, 0)]));
      return d;
    }
    const src = TEX[k].image as HTMLCanvasElement;
    const { width: w, height: h } = src;
    const px = src.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, h).data;
    const L = new Float32Array(w * h);
    let mean = 0;
    for (let i = 0; i < w * h; i++) mean += L[i] = (px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11) / 255;
    mean /= w * h;
    // Desenfoque de caja separable (radio 6 px, con repetición) para quitar la baja frecuencia.
    const R = 6;
    const tmp = new Float32Array(w * h);
    const blur = new Float32Array(w * h);
    // Suma deslizante: coste independiente del radio (la textura de césped es de 1024²).
    for (let y = 0; y < h; y++) {
      let a = 0;
      for (let k = -R; k <= R; k++) a += L[y * w + ((k + w) % w)];
      for (let x = 0; x < w; x++) {
        tmp[y * w + x] = a / (2 * R + 1);
        a += L[y * w + ((x + R + 1) % w)] - L[y * w + ((x - R + w) % w)];
      }
    }
    for (let x = 0; x < w; x++) {
      let a = 0;
      for (let k = -R; k <= R; k++) a += tmp[((k + h) % h) * w + x];
      for (let y = 0; y < h; y++) {
        blur[y * w + x] = a / (2 * R + 1);
        a += tmp[((y + R + 1) % h) * w + x] - tmp[((y - R + h) % h) * w + x];
      }
    }
    const H = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) H[i] = L[i] - blur[i];
    const nrm = new ImageData(w, h);
    const orm = new ImageData(w, h);
    const s = 9;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const dx = (H[y * w + ((x - 1 + w) % w)] - H[y * w + ((x + 1) % w)]) * s;
        const dy = (H[((y + 1) % h) * w + x] - H[((y - 1 + h) % h) * w + x]) * s;
        const inv = 1 / Math.hypot(dx, dy, 1);
        const o = i * 4;
        nrm.data[o] = (dx * inv * 0.5 + 0.5) * 255;
        nrm.data[o + 1] = (dy * inv * 0.5 + 0.5) * 255;
        nrm.data[o + 2] = (inv * 0.5 + 0.5) * 255;
        nrm.data[o + 3] = 255;
        const cav = Math.max(0, -H[i]);
        // Rugosidad: los poros y juntas son más ásperos; las manchas claras de lechada, algo más satinadas.
        orm.data[o] = Math.max(0, 1 - cav * 4) * 255;
        orm.data[o + 1] = Math.min(1, Math.max(0.35, 0.86 - H[i] * 1.2 + (mean - L[i]) * 0.35)) * 255;
        orm.data[o + 3] = 255;
      }
    const tex = (img: ImageData) => {
      const cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      cv.getContext('2d', { willReadFrequently: true })!.putImageData(img, 0, 0);
      const t = new THREE.CanvasTexture(cv);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
      return t;
    };
    derived.set(k, (d = [tex(nrm), tex(orm)]));
    return d;
  };

  // Materiales escaneados (public/tex, CC0 de Poly Haven, scripts/textures.mjs). Los de canvas son el sustituto inmediato
  // de la primera imagen; cuando llega cada mapa se cambia la imagen compartida por todos sus clones, de uno en uno para
  // no provocar tirones. Si uno falla, se queda el dibujado.
  const clones = new Map<T.Texture, T.Texture[]>();
  const ready: (() => void)[] = [];
  // Una textura dibujada pasa a ser la comprimida: mismos datos en la GPU para todos sus clones, cada uno con su repetición.
  const squeeze = (t: T.Texture, z: T.CompressedTexture) => {
    Object.assign(t, { source: z.source, mipmaps: z.mipmaps, format: z.format, type: z.type, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: false, flipY: false, isCompressedTexture: true });
    t.needsUpdate = true;
  };
  const scan = async (load: (url: string) => Promise<T.CompressedTexture>) => {
    await Promise.all(SCANNED.map(async (k) => {
      try {
        const maps = await Promise.all(['c', 'n', 'r'].map((m) => load(`/tex/${BAKED.includes(k) ? 512 : texSize}/${k}-${m}.ktx2`)));
        const [n, r] = derive(k);
        [TEX[k], n, r].forEach((t, i) =>
          ready.push(() => {
            const all = [t, ...(clones.get(t) ?? [])];
            all.forEach((c) => c.dispose()); // otro tamaño: la textura de GPU se reserva de nuevo
            all.forEach((c) => squeeze(c, maps[i]));
          }));
      } catch {
        const redraw = full.get(TEX[k]);
        if (redraw)
          ready.push(() => {
            const all = [TEX[k], ...(clones.get(TEX[k]) ?? [])];
            all.forEach((c) => c.dispose());
            TEX[k].source.data = redraw();
            all.forEach((c) => (c.needsUpdate = true));
          });
      }
    }));
  };

  // Ruido de valor periódico 128² (dos octavas) para la variación macro: una lectura de textura en vez de ruido en el shader.
  const macroMap = (() => {
    const N = 128;
    const oct = (G: number) => {
      const v = Array.from({ length: G * G }, () => rnd());
      const at = (i: number, j: number) => v[((j + G) % G) * G + ((i + G) % G)];
      return (x: number, y: number) => {
        const fx = (x / N) * G;
        const fy = (y / N) * G;
        const i = Math.floor(fx);
        const j = Math.floor(fy);
        const sx = (fx - i) * (fx - i) * (3 - 2 * (fx - i));
        const sy = (fy - j) * (fy - j) * (3 - 2 * (fy - j));
        const a = at(i, j) + (at(i + 1, j) - at(i, j)) * sx;
        const b = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * sx;
        return a + (b - a) * sy;
      };
    };
    const o1 = oct(6);
    const o2 = oct(16);
    const d = new Uint8Array(N * N * 4);
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const n = (o1(x, y) * 0.65 + o2(x, y) * 0.35) * 255;
        d.set([n, n, n, 255], (y * N + x) * 4);
      }
    const t = new THREE.DataTexture(d, N, N);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    // Con mipmaps: leído a alta frecuencia sobre suelos lejanos y rasantes, sin ellos el ruido parpadeaba al girar.
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    return t;
  })();
  // Césped (lawn): antirrepetición, tonos de jardín, claros, franjas de corte y acabado mate. Todo en el mismo shader
  // del suelo, sin pasadas extra: tres lecturas más del ruido macro y una de la propia textura.
  const LAWN_MAP = `#ifdef USE_MAP
vec4 lawnA = texture2D(map, vMapUv);
vec4 lawnB = texture2D(map, mat2(0.8, -0.6, 0.6, 0.8) * vMacro.xz * 0.23 + vec2(0.31, 0.17));
diffuseColor *= mix(lawnA, lawnB, smoothstep(0.3, 0.7, texture2D(macroMap, vMacro.xz * 0.045 + 0.13).r));
#endif`;
  const LAWN_TINT = `
float lt = texture2D(macroMap, vMacro.xz * 0.019 + 0.57).r;
vec3 lawnTint = mix(vec3(0.97, 0.96, 0.76), vec3(0.84, 0.97, 0.8), smoothstep(0.3, 0.5, lt));
diffuseColor.rgb *= mix(lawnTint, vec3(0.9, 1.1, 0.82), smoothstep(0.56, 0.8, lt));
diffuseColor.rgb *= 1.0 - 0.12 * smoothstep(0.6, 0.85, texture2D(macroMap, vMacro.xz * 0.041 + 0.29).r);
float thin = smoothstep(0.72, 0.9, texture2D(macroMap, vMacro.xz * 0.12 + 0.83).r);
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.14, 0.96, 0.72), thin * 0.38);
// Franjas de corte de ~1 m: la brizna peinada se ve más clara a favor y más oscura en contra, así que el brillo
// depende del lado desde el que se mira. Se apagan con la distancia antes de poder producir muaré.
float band = smoothstep(-0.35, 0.35, sin(vMacro.x * 5.2)) * 2.0 - 1.0;
vec2 toCam = cameraPosition.xz - vMacro.xz;
diffuseColor.rgb *= 1.0 + band * (toCam.x / max(length(toCam), 1e-3)) * 0.075 * smoothstep(95.0, 35.0, length(toCam));`;
  // Seto: la misma textura proyectada por caras en coordenadas del mundo (normal de cara por derivadas), sin estirarse
  // en el canto de 36 cm ni a lo largo de 14 m.
  const BOX_MAP = `#ifdef USE_MAP
vec3 bn = abs(normalize(cross(dFdx(vMacro), dFdy(vMacro))));
diffuseColor *= texture2D(map, (bn.y > 0.5 ? vMacro.xz : bn.x > 0.5 ? vMacro.zy : vMacro.xy) * 0.85);
#endif`;
  const night = { value: 0 };
  const macro = (m: T.MeshStandardMaterial, amt: number, dry = 0, lawn = false, box = false) => {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.macroMap = { value: macroMap };
      sh.uniforms.uNight = night;
      sh.uniforms.uAmt = { value: amt }; // uniforme y no constante: un solo programa para todos los materiales
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMacro;').replace(
        '#include <project_vertex>',
        `#include <project_vertex>
{ vec4 mw = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  mw = instanceMatrix * mw;
#endif
  vMacro = (modelMatrix * mw).xyz; }`,
      );
      sh.fragmentShader = sh.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec3 vMacro;
uniform sampler2D macroMap;
uniform float uAmt, uNight;`,
        )
        .replace(
          '#include <map_fragment>',
          `${lawn ? LAWN_MAP : box ? BOX_MAP : '#include <map_fragment>'}
// Proyección que no degenera en suelos ni en muros de ningún eje.
vec2 mu = vec2(vMacro.x + vMacro.z, vMacro.y * 0.8 + (vMacro.x - vMacro.z) * 0.5);
float mcr = texture2D(macroMap, mu * 0.045).r * 0.6 + texture2D(macroMap, mu * 0.2 + 0.37).r * 0.4;
diffuseColor.rgb *= 1.0 + (mcr - 0.5) * uAmt;
${dry ? `float dr = texture2D(macroMap, mu * 0.09 + 0.71).r;
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.3, 1.14, 0.7), smoothstep(0.5, 0.8, dr) * ${dry.toFixed(2)});` : ''}
${lawn ? LAWN_TINT : ''}
${lawn || box ? 'diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)) * vec3(0.86, 0.98, 1.0), uNight * 0.55); // de noche el ojo casi no ve el verde' : ''}`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
roughnessFactor = clamp(roughnessFactor * (1.0 + (0.5 - mcr) * uAmt * 0.8), 0.04, 1.0);`,
        );
      // Mate: sin el reflejo especular del cielo, que en escorzo cubría el césped de una pátina gris.
      if (lawn) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectSpecular *= 0.25;\nreflectedLight.directSpecular *= 0.5;');
    };
    m.customProgramCacheKey = () => `macro|${dry}|${lawn ? 'lawn' : ''}|${box ? 'box' : ''}`;
    return m;
  };
  const cache = new Map<string, T.MeshStandardMaterial>();
  const surf = (k: Kind, rx: number, ry: number, o: { rough?: number; bump?: number; rot?: boolean; macro?: number; dry?: number; lawn?: boolean } = {}) => {
    const key = `${k}|${rx.toFixed(2)}|${ry.toFixed(2)}|${o.rot ?? ''}`;
    let m = cache.get(key);
    if (!m) {
      const [n, r] = derive(k);
      const [map, normalMap, orm] = [TEX[k], n, r].map((t) => {
        const c = t.clone();
        if ((t as T.CompressedTexture).isCompressedTexture) Object.assign(c, { isCompressedTexture: true }); // copy() no lo conserva
        clones.set(t, [...(clones.get(t) ?? []), c]);
        c.repeat.set(rx, ry);
        if (o.rot) {
          c.rotation = Math.PI / 2;
          c.center.set(0.5, 0.5);
        }
        c.needsUpdate = true;
        return c;
      });
      const b = o.bump ?? 1;
      m = macro(new THREE.MeshStandardMaterial({ map, normalMap, normalScale: new THREE.Vector2(b, b), roughnessMap: o.lawn ? null : orm, aoMap: orm, aoMapIntensity: 0.8, roughness: o.rough ?? 0.86 }), o.macro ?? 0.16, o.dry ?? 0, o.lawn);
      cache.set(key, m);
    }
    return m;
  };

  // Desgaste con causa: copia de un material cuyo GLSL modula rugosidad y, apenas, tono según la posición en la escena
  // (vMacro, en unidades) y el ruido macro (mcr). Sin texturas ni mallas nuevas.
  const wear = (src: T.MeshStandardMaterial, key: string, glsl: string) => {
    const m = macro(src.clone(), 0.12);
    const base = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => {
      base.call(m, sh, r);
      sh.fragmentShader = sh.fragmentShader.replace('#include <metalnessmap_fragment>', `{ float grano = texture2D(macroMap, vec2(vMacro.x + vMacro.z, vMacro.y) * 2.6).r;\n${glsl} }\nroughnessFactor = clamp(roughnessFactor, 0.04, 1.0);\n#include <metalnessmap_fragment>`);
    };
    m.customProgramCacheKey = () => `wear|${key}`;
    return m;
  };
  const dyed = new Map<string, T.MeshStandardMaterial>();

  // Cristal: transparencia según el ángulo de visión (Fresnel). De frente deja ver el interior;
  // en escorzo refleja el cielo. Sin transmisión física, que exige otro render de la escena por frame.
  const fresnel = <M extends T.Material>(m: M, k: number, max: number) => {
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <opaque_fragment>',
        `float fres = pow(1.0 - saturate(dot(normal, geometryViewDir)), 4.0);
diffuseColor.a = min(diffuseColor.a * (1.0 + ${k.toFixed(1)} * fres), ${max.toFixed(2)});
#include <opaque_fragment>`,
      );
    };
    m.customProgramCacheKey = () => `fres${k}|${max}`;
    return m;
  };

  // Rótulos: letras sobre fondo transparente con la tipografía de titulares de la página.
  const sign = (text: string, color: string, aspect = 2, glow = 0) => {
    const cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = Math.round(1024 / aspect);
    const c = cv.getContext('2d', { willReadFrequently: true })!;
    const fam = getComputedStyle(document.querySelector('h1') ?? document.body).fontFamily;
    let px = cv.height * 0.8;
    c.font = `800 ${px}px ${fam}`;
    while (c.measureText(text).width > cv.width * 0.94) c.font = `800 ${(px *= 0.92)}px ${fam}`;
    c.fillStyle = color;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, cv.width / 2, cv.height * 0.54);
    const map = new THREE.CanvasTexture(cv);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    return new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, metalness: 0.5, roughness: 0.35, emissive: glow ? color : '#000000', emissiveMap: glow ? map : null, emissiveIntensity: glow });
  };

  // Baño de luz de la torre: proyectores al pie que se apagan poco a poco hacia arriba y un resplandor suave tras el rótulo,
  // en una sola curva continua (sin luces reales).
  const washMap = (() => {
    const cv = document.createElement('canvas');
    cv.width = 64;
    cv.height = 128;
    const c = cv.getContext('2d', { willReadFrequently: true })!;
    const im = c.createImageData(64, 128);
    for (let y = 0; y < 128; y++)
      for (let x = 0; x < 64; x++) {
        const v = 1 - y / 127; // 0 abajo … 1 arriba
        const u = (x / 63) * 2 - 1;
        const foot = Math.min(1, v / 0.07);
        const up = foot * foot * (3 - 2 * foot) * Math.exp(-v * 2.4) * Math.exp(-((u / (0.75 + v * 0.8)) ** 2));
        const a = (up + 0.3 * Math.exp(-(((v - 0.95) / 0.17) ** 2)) * (1 - 0.5 * u * u)) * 255;
        im.data.set([a, a, a, 255], (y * 64 + x) * 4);
      }
    c.putImageData(im, 0, 0);
    return new THREE.CanvasTexture(cv);
  })();
  const std = (color: string, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  return {
    ando: (w: number, h: number) => surf('ando', w / 0.51, h / 1.03, { bump: 0.9, macro: 0.2 }),
    concrete: (w: number, h: number) => surf('concrete', w / SCALE.concrete, h / SCALE.concrete, { bump: 0.5 }),
    oak: (w: number, h: number, rot = false) => surf('oak', w / SCALE.oak, h / SCALE.oak, { rough: 0.52, bump: 0.45, rot, macro: 0.1 }),
    brick: (w: number, h: number) => surf('brick', w / SCALE.brick, h / SCALE.brick, { rough: 0.92, bump: 0.9 }),
    ground: (k: 'grass' | 'paving' | 'asphalt' | 'gravel' | 'stone' | 'carpet' | 'tile' | 'granite', w: number, h: number) =>
      surf(k, w / SCALE[k], h / SCALE[k], {
        // Baldosa de acera y granito de bordillo: exteriores, abujardados. Pulidos (0.3/0.42) devolvían el sol rasante
        // del atardecer como un halo blanco sobre la calle que tapaba la planta superior al entrar en ella.
        rough: { stone: 0.55, tile: 0.68, paving: 0.8, asphalt: 0.9, gravel: 1, grass: 1, carpet: 1, granite: 0.62 }[k],
        bump: k === 'grass' ? 0.4 : k === 'gravel' ? 1 : k === 'tile' || k === 'stone' ? 0.35 : 0.55,
        ...(k === 'grass' ? { macro: 0.3, dry: 0.4, lawn: true } : {}),
      }),
    // Tapicería y panel acústico horneados, teñidos. Se aplican a cajas con UV en unidades de escena (rb del kit).
    cloth: (color: string, k: 'fabric' | 'panel' = 'fabric') => {
      let m = dyed.get(k + color);
      if (!m) {
        m = surf(k, 1 / SCALE[k], 1 / SCALE[k], { rough: 1, bump: k === 'panel' ? 1 : 0.8 }).clone();
        m.color.set(color);
        dyed.set(k + color, m);
      }
      return m;
    },
    wear,
    // Aluminio lacado en grafito: la laca es dieléctrica y satinada. Con metal pulido, los remates horizontales
    // devolvían el sol rasante del atardecer como un destello que quemaba la planta superior.
    graphite: std('#25272b', 0.55, 0.35),
    hedge: macro(new THREE.MeshStandardMaterial({ map: TEX.grass, color: '#b4cc9c', roughness: 1 }), 0.3, 0, false, true),
    // Aluminio anodizado: metal oscuro con la capa de óxido como barniz fino.
    alu: new THREE.MeshPhysicalMaterial({ color: '#3b3e44', roughness: 0.36, metalness: 1, clearcoat: 0.45, clearcoatRoughness: 0.2 }),
    // Acero inoxidable cepillado: reflejo estirado en la dirección del pulido.
    steel: new THREE.MeshPhysicalMaterial({ color: '#aeb3b8', roughness: 0.4, metalness: 1, anisotropy: 0.7 }),
    bark: surf('bark', 1, 4, { rough: 1, bump: 1 }),
    soil: std('#4a3b2d', 1),
    pv: new THREE.MeshPhysicalMaterial({ color: '#16202c', roughness: 0.25, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1 }),
    ceiling: new THREE.MeshStandardMaterial({ color: '#ebe6de', roughness: 0.92, emissive: '#6b6258', emissiveIntensity: 0.55 }),
    // Luminarias lineales de oficina, 4000 K.
    warm: new THREE.MeshStandardMaterial({ color: '#ffe9d2', emissive: kelvin(THREE, 4000), emissiveIntensity: 1.9 }),
    // Luz decorativa (farolas, rótulos), 2700 K.
    deco: new THREE.MeshStandardMaterial({ color: '#ffd9b0', emissive: kelvin(THREE, 2700), emissiveIntensity: 2.4 }),
    leaf: ['#45663a', '#557a42', '#3a5a31', '#61824a', '#4c6c3b'].map((c) => std(c, 0.72)),
    rail: fresnel(new THREE.MeshPhysicalMaterial({ color: '#3d4a4c', transparent: true, opacity: 0.16, roughness: 0.07, envMapIntensity: 1.3, depthWrite: false }), 12, 0.7),
    darkGlass: new THREE.MeshPhysicalMaterial({ color: '#1f272e', roughness: 0.08, metalness: 0.2, envMapIntensity: 1.4, clearcoat: 1, clearcoatRoughness: 0.08 }),
    // Cristal ahumado neutro del muro cortina: uno por planta para poder desvanecerlo al abrirla.
    curtain: () =>
      fresnel(new THREE.MeshPhysicalMaterial({ color: '#26302f', transparent: true, opacity: 0.3, roughness: 0.06, envMapIntensity: 1.4, depthWrite: false, side: THREE.DoubleSide }), 10, 0.85),
    // Pantalla electrónica: vidrio negro brillante que refleja el entorno y emite su imagen.
    screen: (tex: T.Texture) => new THREE.MeshStandardMaterial({ color: '#06080b', roughness: 0.2, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 1.35 }),
    // Multiplica lo que ya hay en el muro (muro × (1 + luz)) en vez de sumar un color plano: conserva la textura del hormigón.
    wash: new THREE.MeshBasicMaterial({ map: washMap, color: '#000000', fog: false, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    sign,
    macro,
    night, // 0 de día … 1 de noche: apaga el verde de césped y setos
    // Descarga de los mapas escaneados y sustitución por fotograma (devuelve true mientras quede algo por subir).
    scan,
    swap: () => ready.shift()?.(),
  };
}

export type Materials = ReturnType<typeof makeMaterials>;
