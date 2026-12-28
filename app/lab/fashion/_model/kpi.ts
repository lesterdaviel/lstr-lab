// LSTR STUDIO · analítica. Funciones puras sobre el dataset compacto: el navegador, el script de datos y las pruebas usan
// exactamente las mismas. Ningún KPI viene guardado en los datos: todos se calculan aquí a partir de pedidos, líneas,
// devoluciones, recepciones de mercancía, inversión publicitaria y tráfico web. Sin imports en tiempo de ejecución.

export const DAY0 = Date.UTC(2024, 0, 1);
export const iso = (d: number) => new Date(DAY0 + d * 864e5).toISOString().slice(0, 10);
export const dayOf = (s: string) => Math.round((Date.parse(s + 'T00:00:00Z') - DAY0) / 864e5);
export const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const MSTART = Array.from({ length: 25 }, (_, m) => Math.round((Date.UTC(2024, m, 1) - DAY0) / 864e5)); // 0 … 731
export const monthOf = (d: number) => {
  let m = 0;
  while (m < 24 && MSTART[m + 1] <= d) m++;
  return m;
};
export const fdate = (d: number) => {
  const t = new Date(DAY0 + d * 864e5);
  return `${t.getUTCDate()} ${MONTHS[t.getUTCMonth()]} ${t.getUTCFullYear()}`;
};
export const mlabel = (m: number) => `${MONTHS[m % 12]} ${m < 12 ? 24 : 25}`;
const div = (a: number, b: number) => (b ? a / b : null); // división segura: null = no calculable

// ---------- Formato (es-ES) ----------
const nf0 = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const fnum = (x: number | null, d = 0) => (x === null || !isFinite(x) ? 'n/d' : (d === 2 ? nf2 : d === 1 ? nf1 : nf0).format(x));
export const feur = (x: number | null, d = 0) => (x === null || !isFinite(x) ? 'n/d' : fnum(x, d) + ' €');
export const fk = (x: number | null) =>
  x === null || !isFinite(x) ? 'n/d' : Math.abs(x) >= 1e6 ? fnum(x / 1e6, 2) + ' M€' : Math.abs(x) >= 1e4 ? fnum(x / 1e3, 1) + ' k€' : feur(x);
export const fpct = (x: number | null, d = 1) => (x === null || !isFinite(x) ? 'n/d' : fnum(x * 100, d) + ' %');
export const fdelta = (x: number | null, d = 1) => (x === null || !isFinite(x) ? 'n/d' : (x > 0 ? '+' : x < 0 ? '−' : '±') + fnum(Math.abs(x * 100), d) + ' %');
export const fpp = (x: number | null) => (x === null || !isFinite(x) ? 'n/d' : (x > 0 ? '+' : x < 0 ? '−' : '±') + fnum(Math.abs(x * 100), 1) + ' pp');

// ---------- Dataset compacto (lo escribe scripts/lab-data.mjs) ----------
export type Coll = { code: string; label: string; season: string; launch: number; end: number | null };
export type RawProduct = { sku: string; name: string; cat: number; coll: number; sil: string; mat: string; trend: string; price: number; cost: number; colors: number[] };
export type Campaign = { code: string; name: string; channel: string; src: number; objective: string; start: number; end: number; budget: number; reach: number | null };
export type Raw = {
  v: number; seed: number; days: number;
  cats: string[]; colls: Coll[]; colors: string[]; hex: string[]; sizes: string[]; sources: string[]; reasons: string[]; channels: string[];
  products: RawProduct[];
  variants: { p: number[]; c: number[]; s: number[] };
  orders: { day: number[]; ch: number[]; cust: number[]; src: number[]; camp: number[]; first: number[] }; // day: delta
  items: { o: number[]; v: number[]; q: number[]; d: number[] }; // o: delta
  returns: { i: number[]; day: number[]; r: number[]; k: number[] }; // i: delta
  receipts: { day: number[]; v: number[]; q: number[] }; // day: delta desde -1 (stock inicial)
  campaigns: Campaign[];
  spend: { c: number[]; day: number[]; eur: number[]; impr: number[]; clicks: number[] }; // day: delta; eur en céntimos
  web: { sessions: number[]; views: number[]; atc: number[]; checkout: number[]; purchases: number[] }; // [fuente * days + día]
};
const undelta = (a: number[], start = 0) => {
  const out = new Array<number>(a.length);
  let x = start;
  for (let k = 0; k < a.length; k++) out[k] = x += a[k];
  return out;
};

export type DB = ReturnType<typeof decode>;
export function decode(raw: Raw) {
  const D = raw.days;
  const nP = raw.products.length;
  const nV = raw.variants.p.length;
  const oDay = undelta(raw.orders.day);
  const nO = oDay.length;
  const iO = undelta(raw.items.o);
  const nI = iO.length;
  const P = raw.products;
  const iP = new Int16Array(nI), iDay = new Int16Array(nI), iCh = new Uint8Array(nI), iRet = new Int16Array(nI).fill(-1), iRes = new Uint8Array(nI);
  const iNet = new Float64Array(nI), iCost = new Float64Array(nI), iFull = new Float64Array(nI);
  for (let i = 0; i < nI; i++) {
    const p = raw.variants.p[raw.items.v[i]];
    const pr = P[p];
    const q = raw.items.q[i];
    iP[i] = p;
    iDay[i] = oDay[iO[i]];
    iCh[i] = raw.orders.ch[iO[i]];
    iNet[i] = (Math.round(pr.price * (1 - raw.items.d[i] / 100) * 100) * q) / 100; // mismo redondeo que el generador
    iCost[i] = Math.round(pr.cost * q * 100) / 100;
    iFull[i] = pr.price * q;
  }
  const rI = undelta(raw.returns.i);
  rI.forEach((i, k) => {
    iRet[i] = raw.returns.day[k];
    iRes[i] = raw.returns.k[k];
  });
  // Stock diario por variante: índice d+1 = cierre del día d; índice 0 = stock inicial (31-12-2023).
  const W = D + 1;
  const vStock = new Int32Array(nV * W);
  const recvP = new Int32Array(nP * W);
  const rDay = undelta(raw.receipts.day, -1);
  rDay.forEach((d, k) => {
    const v = raw.receipts.v[k];
    vStock[v * W + d + 1] += raw.receipts.q[k];
    if (d >= 0) recvP[raw.variants.p[v] * W + d + 1] += raw.receipts.q[k];
  });
  for (let i = 0; i < nI; i++) {
    const v = raw.items.v[i];
    vStock[v * W + iDay[i] + 1] -= raw.items.q[i];
    if (iRet[i] >= 0 && iRes[i]) vStock[v * W + iRet[i] + 1] += raw.items.q[i];
  }
  const pStock = new Int32Array(nP * W);
  for (let v = 0; v < nV; v++) {
    const p = raw.variants.p[v];
    let s = 0;
    for (let d = 0; d < W; d++) {
      s += vStock[v * W + d];
      vStock[v * W + d] = s;
      pStock[p * W + d] += s;
    }
  }
  const pLaunch = P.map((p) => raw.colls[p.coll].launch);
  const pEnd = P.map((p) => raw.colls[p.coll].end ?? D - 1);
  return { ...raw, D, W, nP, nV, nO, nI, oDay, iO, iP, iDay, iCh, iRet, iRes, iNet, iCost, iFull, vStock, pStock, recvP, pLaunch, pEnd };
}

// ---------- Filtros ----------
export type Filter = { from: number; to: number; ch: number; cat: number; coll: number; prod: number }; // ch 0 = todos, 1 tienda, 2 online; -1 = todos
export const ALL = (db: DB): Filter => ({ from: 0, to: db.D - 1, ch: 0, cat: -1, coll: -1, prod: -1 });
export const productFiltered = (f: Filter) => f.cat >= 0 || f.coll >= 0 || f.prod >= 0;
export function pmask(db: DB, f: Filter) {
  const m = new Uint8Array(db.nP);
  db.products.forEach((p, k) => (m[k] = (f.cat < 0 || p.cat === f.cat) && (f.coll < 0 || p.coll === f.coll) && (f.prod < 0 || k === f.prod) ? 1 : 0));
  return m;
}
const inF = (db: DB, f: Filter, m: Uint8Array, i: number) => db.iDay[i] >= f.from && db.iDay[i] <= f.to && (!f.ch || db.iCh[i] === f.ch) && m[db.iP[i]] === 1;

// Periodos de comparación: anterior equivalente (meses completos → los N meses previos; si no, los N días previos) y año anterior.
const addYears = (d: number, y: number) => {
  const t = new Date(DAY0 + d * 864e5);
  return Math.round((Date.UTC(t.getUTCFullYear() + y, t.getUTCMonth(), Math.min(t.getUTCDate(), t.getUTCMonth() === 1 ? 28 : 31)) - DAY0) / 864e5);
};
export function comparisons(db: DB, f: Filter) {
  const len = f.to - f.from + 1;
  const ms = MSTART.indexOf(f.from);
  const me = MSTART.indexOf(f.to + 1);
  let prev: Filter | null;
  if (ms >= 0 && me > ms) {
    const n = me - ms;
    prev = ms - n >= 0 ? { ...f, from: MSTART[ms - n], to: MSTART[ms] - 1 } : null;
  } else prev = f.from - len >= 0 ? { ...f, from: f.from - len, to: f.from - 1 } : null;
  const lyFrom = addYears(f.from, -1);
  const ly = lyFrom >= 0 ? { ...f, from: lyFrom, to: addYears(f.to, -1) } : null;
  return { prev, ly };
}
export function warnings(db: DB, f: Filter) {
  const w: string[] = [];
  const c = comparisons(db, f);
  if (!c.ly) w.push('Sin comparación interanual: la serie empieza el 1 ene 2024.');
  if (!c.prev) w.push('Sin periodo anterior equivalente dentro de los datos.');
  if (f.to > db.D - 31) w.push('Periodo abierto: las devoluciones de las ventas de los últimos 30 días (hasta el 31 dic 2025) aún pueden llegar; ventas netas y tasa de devolución son provisionales.');
  if (MSTART.indexOf(f.from) < 0 || MSTART.indexOf(f.to + 1) < 0) w.push('El periodo no coincide con meses completos: los meses de los extremos del gráfico son parciales.');
  if (f.ch) w.push('El stock es común a tienda y online: los indicadores de inventario no se filtran por canal.');
  return w;
}

// ---------- Acumulador genérico por clave ----------
export type Acc = { gross: Float64Array; full: Float64Array; cost: Float64Array; units: Int32Array; discU: Int32Array; retU: Int32Array; retV: Float64Array; retCost: Float64Array; resU: Int32Array; lines: Int32Array };
export function accumulate(db: DB, f: Filter, key: (i: number) => number, n: number): Acc {
  const a: Acc = {
    gross: new Float64Array(n), full: new Float64Array(n), cost: new Float64Array(n), units: new Int32Array(n), discU: new Int32Array(n),
    retU: new Int32Array(n), retV: new Float64Array(n), retCost: new Float64Array(n), resU: new Int32Array(n), lines: new Int32Array(n),
  };
  const m = pmask(db, f);
  for (let i = 0; i < db.nI; i++) {
    if (!inF(db, f, m, i)) continue;
    const k = key(i);
    if (k < 0) continue;
    const q = db.items.q[i];
    a.gross[k] += db.iNet[i];
    a.full[k] += db.iFull[i];
    a.cost[k] += db.iCost[i];
    a.units[k] += q;
    a.lines[k]++;
    if (db.items.d[i]) a.discU[k] += q;
    if (db.iRet[i] >= 0) {
      a.retU[k] += q;
      a.retV[k] += db.iNet[i];
      if (db.iRes[i]) {
        a.retCost[k] += db.iCost[i];
        a.resU[k] += q;
      }
    }
  }
  return a;
}
// Medidas derivadas de un acumulador (definiciones en KPI_DEFS).
export function measures(a: Acc, k: number) {
  const net = a.gross[k] - a.retV[k];
  const cogs = a.cost[k] - a.retCost[k];
  const gp = net - cogs;
  return {
    gross: a.gross[k], net, cogs, gp, margin: div(gp, net), units: a.units[k], netUnits: a.units[k] - a.retU[k], retU: a.retU[k], retV: a.retV[k],
    retRate: div(a.retU[k], a.units[k]), retRateV: div(a.retV[k], a.gross[k]), disc: div(a.full[k] - a.gross[k], a.full[k]), discShare: div(a.discU[k], a.units[k]),
  };
}
export type M = ReturnType<typeof measures>;

// ---------- KPI del cuadro de mando ----------
export function kpis(db: DB, f: Filter) {
  const m = pmask(db, f);
  const a = accumulate(db, f, () => 0, 1);
  const base = measures(a, 0);
  const seenO = new Uint8Array(db.nO);
  const buyer = new Map<number, number>(); // cliente → 1 nuevo / 2 recurrente (si tiene algún pedido no-primero en el periodo)
  let orders = 0;
  for (let i = 0; i < db.nI; i++) {
    if (!inF(db, f, m, i)) continue;
    const o = db.iO[i];
    if (seenO[o]) continue;
    seenO[o] = 1;
    orders++;
    const c = db.orders.cust[o];
    if (c) buyer.set(c, Math.max(buyer.get(c) ?? 0, db.orders.first[o] ? 1 : 2));
  }
  let returning = 0;
  buyer.forEach((v) => v === 2 && returning++);
  // Conversión online: pedidos online / sesiones. Solo sin filtro de producto y sin limitar a tienda (el tráfico no se registra por producto).
  let conv: number | null = null;
  let sessions = 0;
  let onlineOrders = 0;
  if (!productFiltered(f) && f.ch !== 1) {
    for (let s = 0; s < 7; s++) for (let d = f.from; d <= f.to; d++) sessions += db.web.sessions[s * db.D + d];
    for (let o = 0; o < db.nO; o++) if (db.orders.ch[o] === 2 && db.oDay[o] >= f.from && db.oDay[o] <= f.to) onlineOrders++;
    conv = div(onlineOrders, sessions);
  }
  // Inventario (común a ambos canales): stock al cierre, valor medio, rotación anualizada y sell-through.
  let stockU = 0, stockV = 0, startU = 0, recv = 0, invSum = 0;
  const W = db.W;
  for (let p = 0; p < db.nP; p++) {
    if (!m[p]) continue;
    const c = db.products[p].cost;
    stockU += db.pStock[p * W + f.to + 1];
    stockV += db.pStock[p * W + f.to + 1] * c;
    startU += db.pStock[p * W + f.from];
    for (let d = f.from; d <= f.to; d++) recv += db.recvP[p * W + d + 1];
    let s = 0;
    for (let d = f.from; d <= f.to + 1; d++) s += db.pStock[p * W + d];
    invSum += (s / (f.to - f.from + 2)) * c;
  }
  const days = f.to - f.from + 1;
  const turnover = div(base.cogs, invSum);
  return {
    ...base, orders, aov: div(base.gross, orders), upt: div(base.units, orders), buyers: buyer.size, returning, returningShare: div(returning, buyer.size),
    sessions, onlineOrders, conv, stockU, stockV, avgInvV: invSum, turnover: turnover === null ? null : (turnover * 365) / days,
    sellThrough: div(base.netUnits, startU + recv), startU, recv, days,
  };
}
export type Kpis = ReturnType<typeof kpis>;

// Serie temporal (día, semana o mes según la longitud del periodo).
export function grainOf(f: Filter): 'día' | 'semana' | 'mes' {
  const n = f.to - f.from + 1;
  return n <= 62 ? 'día' : n <= 190 ? 'semana' : 'mes';
}
export function buckets(f: Filter, grain = grainOf(f)) {
  const b: [number, number][] = [];
  if (grain === 'mes') {
    for (let m = 0; m < 24; m++) {
      const a = Math.max(f.from, MSTART[m]);
      const z = Math.min(f.to, MSTART[m + 1] - 1);
      if (a <= z) b.push([a, z]);
    }
  } else {
    const step = grain === 'día' ? 1 : 7;
    for (let a = f.from; a <= f.to; a += step) b.push([a, Math.min(f.to, a + step - 1)]);
  }
  return b;
}
export function series(db: DB, f: Filter, grain = grainOf(f)) {
  const b = buckets(f, grain);
  const idx = new Int16Array(f.to - f.from + 1);
  b.forEach(([a, z], k) => {
    for (let d = a; d <= z; d++) idx[d - f.from] = k;
  });
  const a = accumulate(db, f, (i) => idx[db.iDay[i] - f.from], b.length);
  return b.map(([s, e], k) => ({ s, e, ...measures(a, k) }));
}
export const bucketLabel = (s: number, e: number, grain: string) => {
  if (grain === 'mes') return mlabel(monthOf(s)) + (MSTART.includes(s) && MSTART.includes(e + 1) ? '' : '*');
  return grain === 'día' ? fdate(s).replace(/ 20\d\d$/, '') : 'sem. ' + fdate(s).replace(/ 20\d\d$/, '');
};

// Reparto por dimensión (categoría, colección, canal o producto).
export function breakdown(db: DB, f: Filter, dim: 'cat' | 'coll' | 'ch' | 'prod') {
  const n = dim === 'cat' ? db.cats.length : dim === 'coll' ? db.colls.length : dim === 'ch' ? 3 : db.nP;
  const key = dim === 'cat' ? (i: number) => db.products[db.iP[i]].cat : dim === 'coll' ? (i: number) => db.products[db.iP[i]].coll : dim === 'ch' ? (i: number) => db.iCh[i] : (i: number) => db.iP[i];
  const a = accumulate(db, f, key, n);
  return Array.from({ length: n }, (_, k) => measures(a, k));
}

// ---------- Producto y merchandising ----------
export function productRows(db: DB, f: Filter) {
  const all = breakdown(db, f, 'prod');
  const recent = breakdown(db, { ...f, from: Math.max(f.from, f.to - 55) }, 'prod'); // ritmo de las últimas 8 semanas del periodo
  const weeks = (f.to - Math.max(f.from, f.to - 55) + 1) / 7;
  const m = pmask(db, f);
  const W = db.W;
  return db.products
    .map((p, k) => {
      const r = all[k];
      const stockEnd = db.pStock[k * W + f.to + 1];
      const startU = db.pStock[k * W + f.from];
      let recv = 0;
      for (let d = f.from; d <= f.to; d++) recv += db.recvP[k * W + d + 1];
      // Días con alguna variante agotada mientras el producto estaba a la venta.
      const a = Math.max(f.from, db.pLaunch[k]);
      const z = Math.min(f.to, db.pEnd[k]);
      let out = 0, slots = 0;
      if (a <= z)
        for (let v = 0; v < db.nV; v++) {
          if (db.variants.p[v] !== k) continue;
          for (let d = a; d <= z; d++) {
            slots++;
            if (db.vStock[v * W + d + 1] <= 0) out++;
          }
        }
      const rate = recent[k].netUnits / weeks;
      const active = f.to >= db.pLaunch[k] && f.to <= db.pEnd[k];
      return {
        k, sku: p.sku, name: p.name, cat: p.cat, coll: p.coll, price: p.price, cost: p.cost, ...r, stockEnd, stockValue: stockEnd * p.cost, startU, recv,
        sellThrough: div(r.netUnits, startU + recv), weekly: rate, cover: rate > 0 ? stockEnd / rate : stockEnd > 0 ? Infinity : null,
        oos: div(out, slots), active, inScope: m[k] === 1,
      };
    })
    .filter((r) => r.inScope && (r.units > 0 || r.stockEnd > 0 || r.startU > 0));
}
export type PRow = ReturnType<typeof productRows>[number];

export function abc(rows: PRow[]) {
  const s = [...rows].filter((r) => r.net > 0).sort((a, b) => b.net - a.net);
  const tot = s.reduce((x, r) => x + r.net, 0);
  let cum = 0;
  const cls = new Map<number, 'A' | 'B' | 'C'>();
  for (const r of s) {
    const before = cum / tot;
    cum += r.net;
    cls.set(r.k, before < 0.8 ? 'A' : before < 0.95 ? 'B' : 'C');
  }
  const sum = (c: string) => {
    const g = s.filter((r) => cls.get(r.k) === c);
    return { n: g.length, share: g.reduce((x, r) => x + r.net, 0) / (tot || 1), refShare: g.length / (s.length || 1) };
  };
  return { cls, A: sum('A'), B: sum('B'), C: sum('C') };
}
const median = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : 0;
};
export const QUADS = ['Estrellas', 'Motores de volumen', 'Nicho rentable', 'Revisar'] as const;
export function quadrant(rows: PRow[]) {
  const r = rows.filter((x) => x.units >= 5 && x.margin !== null);
  const mu = median(r.map((x) => x.units));
  const mm = median(r.map((x) => x.margin as number));
  return {
    mu, mm,
    pts: r.map((x) => ({ ...x, q: (x.units >= mu ? (x.margin! >= mm ? 0 : 1) : x.margin! >= mm ? 2 : 3) as 0 | 1 | 2 | 3 })),
  };
}
export type Rec = { k: number; name: string; sku: string; action: 'Reponer' | 'Proteger del descuento' | 'Dar visibilidad' | 'Revisar producto' | 'Revisar surtido'; why: string; score: number };
// Reglas transparentes. Cada recomendación incluye los datos que la disparan.
export function recommendations(db: DB, f: Filter, rows: PRow[]) {
  const q = quadrant(rows);
  const out: Rec[] = [];
  const cats = breakdown(db, f, 'cat');
  for (const r of rows) {
    const essentials = db.colls[r.coll].code === 'Essentials';
    const catRet = cats[r.cat].retRate ?? 0;
    if (r.active && r.cover !== null && r.cover < 4 && (r.oos ?? 0) > 0.08 && r.weekly > 2)
      out.push({ k: r.k, name: r.name, sku: r.sku, action: 'Reponer', score: r.weekly * r.price, why: `Cobertura de ${fnum(r.cover, 1)} semanas al ritmo de ${fnum(r.weekly, 1)} uds/semana y ${fpct(r.oos, 0)} de días-variante agotados en el periodo${essentials ? '; es continuidad, admite reposición' : ''}.` });
    if (r.units >= q.mu && (r.margin ?? 0) >= q.mm && (r.discShare ?? 1) < 0.25 && (r.sellThrough ?? 0) > 0.8)
      out.push({ k: r.k, name: r.name, sku: r.sku, action: 'Proteger del descuento', score: r.gp, why: `Vende por encima de la mediana (${fnum(r.units)} uds) con margen de ${fpct(r.margin)} y solo el ${fpct(r.discShare, 0)} de unidades rebajadas: el descuento regalaría margen.` });
    if (r.active && r.units < q.mu && (r.margin ?? 0) >= q.mm && r.cover !== null && r.cover > 16)
      out.push({ k: r.k, name: r.name, sku: r.sku, action: 'Dar visibilidad', score: r.stockValue, why: `Margen de ${fpct(r.margin)} (sobre la mediana) pero demanda baja y ${r.cover === Infinity ? 'sin ventas recientes' : fnum(r.cover, 0) + ' semanas de cobertura'}: más visibilidad antes que rebaja.` });
    if (r.units >= 20 && (r.retRate ?? 0) > Math.max(0.22, catRet * 1.35))
      out.push({ k: r.k, name: r.name, sku: r.sku, action: 'Revisar producto', score: r.retV, why: `Devolución del ${fpct(r.retRate)} frente al ${fpct(catRet)} de su categoría: revisar patrón, tallaje y ficha de producto.` });
    if (!r.active && r.stockEnd > 0 && (r.sellThrough ?? 1) < 0.7)
      out.push({ k: r.k, name: r.name, sku: r.sku, action: 'Revisar surtido', score: r.stockValue, why: `Temporada cerrada con sell-through del ${fpct(r.sellThrough, 0)} y ${fnum(r.stockEnd)} uds (${feur(r.stockValue)} a coste) en almacén: compra sobredimensionada.` });
    else if (r.active && r.cover !== null && r.cover > 30 && r.stockEnd > 40)
      out.push({ k: r.k, name: r.name, sku: r.sku, action: 'Revisar surtido', score: r.stockValue, why: `${r.cover === Infinity ? 'Sin ventas recientes' : fnum(r.cover, 0) + ' semanas de cobertura'} con ${fnum(r.stockEnd)} uds en stock (${feur(r.stockValue)} a coste).` });
  }
  return out.sort((a, b) => b.score - a.score);
}

// Tallas y colores: mezcla de ventas frente a mezcla de compra y roturas por talla.
export function sizeColor(db: DB, f: Filter) {
  const m = pmask(db, f);
  const W = db.W;
  const ns = db.sizes.length, nc = db.colors.length;
  const sold = new Float64Array(ns), recvS = new Float64Array(ns), oosS = new Float64Array(ns), slotS = new Float64Array(ns);
  const soldC = new Float64Array(nc), recvC = new Float64Array(nc);
  for (let i = 0; i < db.nI; i++) {
    if (!inF(db, f, m, i)) continue;
    const v = db.items.v[i];
    sold[db.variants.s[v]] += db.items.q[i];
    soldC[db.variants.c[v]] += db.items.q[i];
  }
  // Disponible = stock inicial del periodo + unidades recibidas en el periodo, por variante.
  const avail = new Float64Array(db.nV);
  for (let v = 0; v < db.nV; v++) if (m[db.variants.p[v]]) avail[v] = db.vStock[v * W + f.from];
  undelta(db.receipts.day, -1).forEach((d, k) => {
    const v = db.receipts.v[k];
    if (d >= f.from && d <= f.to && m[db.variants.p[v]]) avail[v] += db.receipts.q[k];
  });
  for (let v = 0; v < db.nV; v++) {
    const p = db.variants.p[v];
    if (!m[p]) continue;
    recvS[db.variants.s[v]] += avail[v];
    recvC[db.variants.c[v]] += avail[v];
    const a = Math.max(f.from, db.pLaunch[p]);
    const z = Math.min(f.to, db.pEnd[p]);
    for (let d = a; d <= z; d++) {
      slotS[db.variants.s[v]]++;
      if (db.vStock[v * W + d + 1] <= 0) oosS[db.variants.s[v]]++;
    }
  }
  return { sold, avail: recvS, oos: Array.from(oosS, (x, k) => div(x, slotS[k])), soldC, availC: recvC };
}

// ---------- Clientes ----------
export const SEGMENTS = ['Alto valor', 'Fieles', 'Sensibles a promociones', 'Recientes', 'En riesgo', 'Ocasionales', 'Inactivos'] as const;
export const SEGMENT_PLAY: Record<(typeof SEGMENTS)[number], string> = {
  'Alto valor': 'Acceso anticipado a colecciones, servicio de arreglos y comunicación sin descuentos: su valor depende de la experiencia, no del precio.',
  Fieles: 'Recomendación por afinidad de categoría y novedades de continuidad; programa de fidelidad por puntos, no por rebajas.',
  'Sensibles a promociones': 'Concentrar los incentivos en ventas privadas y remanente; no ampliar descuentos generales que también recibirían los clientes que pagan precio completo.',
  Recientes: 'Secuencia de bienvenida: guía de tallas, cuidado de prenda y segunda compra en las 6 semanas siguientes.',
  'En riesgo': 'Reactivación con novedades de su categoría preferida y un incentivo acotado a una ventana corta; medir con grupo de control.',
  Ocasionales: 'Contenido de producto y temporada (no descuento) para crear hábito; priorizar los que compraron a precio completo.',
  Inactivos: 'Una campaña de recuperación al año y depuración de la base: no invertir medios pagados en reactivarlos.',
};
export function customers(db: DB, asOf = db.D - 1) {
  let nC = 0;
  for (let o = 0; o < db.nO; o++) nC = Math.max(nC, db.orders.cust[o]);
  const N = nC + 1;
  const first = new Int16Array(N).fill(-1), second = new Int16Array(N).fill(-1), last = new Int16Array(N).fill(-1), nOrd = new Int32Array(N), chM = new Uint8Array(N), acq = new Int8Array(N).fill(-1);
  const val = new Float64Array(N), gp = new Float64Array(N), lines = new Int32Array(N), discL = new Int32Array(N), gross = new Float64Array(N);
  const nCat = db.cats.length;
  const catV = new Float64Array(N * nCat);
  for (let o = 0; o < db.nO; o++) {
    const c = db.orders.cust[o];
    const d = db.oDay[o];
    if (!c || d > asOf) continue;
    if (first[c] < 0) {
      first[c] = d;
      acq[c] = db.orders.src[o];
    } else if (second[c] < 0) second[c] = d;
    last[c] = d;
    nOrd[c]++;
    chM[c] |= db.orders.ch[o];
  }
  for (let i = 0; i < db.nI; i++) {
    const o = db.iO[i];
    const c = db.orders.cust[o];
    if (!c || db.iDay[i] > asOf) continue;
    const returned = db.iRet[i] >= 0 && db.iRet[i] <= asOf;
    const net = returned ? 0 : db.iNet[i];
    val[c] += net;
    gross[c] += db.iNet[i];
    gp[c] += net - (returned && db.iRes[i] ? 0 : db.iCost[i]);
    lines[c]++;
    if (db.items.d[i]) discL[c]++;
    catV[c * nCat + db.products[db.iP[i]].cat] += net;
  }
  const ids: number[] = [];
  for (let c = 1; c < N; c++) if (nOrd[c]) ids.push(c);
  // Puntuaciones RFM por quintiles (5 = mejor).
  const score = (vals: number[], higherBetter: boolean) => {
    const s = [...vals].sort((a, b) => a - b);
    const q = [0.2, 0.4, 0.6, 0.8].map((p) => s[Math.floor(p * (s.length - 1))]);
    return (x: number) => {
      let k = 0;
      while (k < 4 && x > q[k]) k++;
      return higherBetter ? k + 1 : 5 - k;
    };
  };
  const rec = ids.map((c) => asOf - last[c]);
  const rS = score(rec, false), mS = score(ids.map((c) => val[c]), true);
  const seg = new Map<number, (typeof SEGMENTS)[number]>();
  const R = new Map<number, number>(), F = new Map<number, number>(), Mo = new Map<number, number>();
  ids.forEach((c, j) => {
    const r = rS(rec[j]);
    const m = mS(val[c]);
    const fq = nOrd[c];
    const ds = lines[c] ? discL[c] / lines[c] : 0;
    R.set(c, r);
    F.set(c, fq);
    Mo.set(c, m);
    const s: (typeof SEGMENTS)[number] =
      rec[j] > 365 ? 'Inactivos'
      : m === 5 && fq >= 3 && rec[j] <= 180 ? 'Alto valor'
      : fq >= 2 && ds >= 0.6 ? 'Sensibles a promociones'
      : fq >= 3 && rec[j] <= 180 ? 'Fieles'
      : fq >= 2 && rec[j] > 150 ? 'En riesgo'
      : fq === 1 && asOf - first[c] <= 90 ? 'Recientes'
      : 'Ocasionales';
    seg.set(c, s);
  });
  const segs = SEGMENTS.map((name) => {
    const g = ids.filter((c) => seg.get(c) === name);
    const v = g.reduce((x, c) => x + val[c], 0);
    const cat = new Float64Array(nCat);
    g.forEach((c) => {
      for (let k = 0; k < nCat; k++) cat[k] += catV[c * nCat + k];
    });
    return {
      name, n: g.length, share: g.length / ids.length, value: v, valueShare: 0, avgValue: div(v, g.length), avgOrders: div(g.reduce((x, c) => x + nOrd[c], 0), g.length),
      recency: div(g.reduce((x, c) => x + asOf - last[c], 0), g.length), disc: div(g.reduce((x, c) => x + discL[c], 0), g.reduce((x, c) => x + lines[c], 0)),
      online: div(g.filter((c) => chM[c] & 2).length, g.length), cat: Array.from(cat, (x) => x / (v || 1)), play: SEGMENT_PLAY[name],
    };
  });
  const totV = ids.reduce((x, c) => x + val[c], 0);
  segs.forEach((s) => (s.valueShare = s.value / (totV || 1)));
  // Cohortes trimestrales: % de clientes de cada cohorte que compra en cada trimestre posterior.
  const qOf = (d: number) => Math.floor(monthOf(d) / 3);
  const nQ = qOf(asOf) + 1;
  const cohort = Array.from({ length: nQ }, () => ({ n: 0, act: new Array<number>(nQ).fill(0) }));
  const seen = new Set<string>();
  for (let o = 0; o < db.nO; o++) {
    const c = db.orders.cust[o];
    if (!c || db.oDay[o] > asOf) continue;
    const q0 = qOf(first[c]);
    const off = qOf(db.oDay[o]) - q0;
    const key = c + ':' + off;
    if (seen.has(key)) continue;
    seen.add(key);
    if (off === 0) cohort[q0].n++;
    cohort[q0].act[off]++;
  }
  const cohorts = cohort.map((c, q) => ({ label: `T${(q % 4) + 1} ${q < 4 ? 2024 : 2025}`, n: c.n, ret: c.act.slice(0, nQ - q).map((x) => x / (c.n || 1)) }));
  // Frecuencia, recompra y valor.
  const freq = [1, 2, 3, 4, 5].map((k) => ids.filter((c) => (k < 5 ? nOrd[c] === k : nOrd[c] >= 5)).length);
  const old = ids.filter((c) => first[c] <= asOf - 180);
  const rep180 = div(old.filter((c) => second[c] >= 0 && second[c] - first[c] <= 180).length, old.length);
  const bins = [0, 50, 100, 200, 400, 800, Infinity];
  const spend = bins.slice(0, -1).map((b, k) => ids.filter((c) => val[c] >= b && val[c] < bins[k + 1]).length);
  const avgValue = totV / (ids.length || 1);
  const medValue = median(ids.map((c) => val[c]));
  // Valor de cliente: margen bruto en sus primeros 12 meses (cohortes con 12 meses observados) y estimación a 3 años.
  const clvBy = (pred: (c: number) => boolean) => {
    const g = ids.filter((c) => pred(c) && first[c] <= asOf - 365);
    if (g.length < 30) return null;
    let gp12 = 0, gp24 = 0, n24 = 0, act2 = 0;
    const in12 = new Map<number, number>();
    for (let i = 0; i < db.nI; i++) {
      const c = db.orders.cust[db.iO[i]];
      if (!c || first[c] < 0 || !pred(c) || first[c] > asOf - 365) continue;
      const dd = db.iDay[i] - first[c];
      const returned = db.iRet[i] >= 0;
      const g1 = (returned ? 0 : db.iNet[i]) - (returned && db.iRes[i] ? 0 : db.iCost[i]);
      if (dd < 365) gp12 += g1;
      else if (dd < 730 && first[c] <= asOf - 730 + 365) in12.set(c, 1);
    }
    for (const c of g) if (first[c] <= asOf - 547) {
      n24++;
      if (in12.has(c)) act2++;
    }
    gp24 = gp12 / g.length;
    const r = n24 >= 30 ? act2 / n24 : null; // % que vuelve a comprar en su segundo año
    return { n: g.length, gp12: gp24, r, clv3: r === null ? null : gp24 * (1 + r + r * r) };
  };
  const srcRows = db.sources.map((name, s) => {
    const g = ids.filter((c) => acq[c] === s);
    const o2 = g.filter((c) => first[c] <= asOf - 180);
    return { name, n: g.length, rep180: div(o2.filter((c) => second[c] >= 0 && second[c] - first[c] <= 180).length, o2.length), avgValue: div(g.reduce((x, c) => x + val[c], 0), g.length), clv: clvBy((c) => acq[c] === s) };
  });
  const chRows = [1, 2, 3].map((mask) => {
    const g = ids.filter((c) => chM[c] === mask);
    return { name: mask === 1 ? 'Solo tienda' : mask === 2 ? 'Solo online' : 'Omnicanal', n: g.length, avgValue: div(g.reduce((x, c) => x + val[c], 0), g.length), avgOrders: div(g.reduce((x, c) => x + nOrd[c], 0), g.length) };
  });
  let anon = 0, anonV = 0;
  for (let i = 0; i < db.nI; i++) if (!db.orders.cust[db.iO[i]] && db.iDay[i] <= asOf) {
    anon++;
    anonV += db.iNet[i];
  }
  let allV = 0;
  for (let i = 0; i < db.nI; i++) if (db.iDay[i] <= asOf) allV += db.iNet[i];
  return {
    n: ids.length, segs, cohorts, freq, rep180, spend, bins, avgValue, medValue, clv: clvBy(() => true), srcRows, chRows, anonShare: anonV / (allV || 1), anonLines: anon,
    seg, R, F, Mo,
  };
}

// ---------- Marketing ----------
export function marketing(db: DB, f: Filter) {
  const nC = db.campaigns.length;
  const sp = new Float64Array(nC), im = new Float64Array(nC), cl = new Float64Array(nC);
  const days = undelta(db.spend.day);
  days.forEach((d, k) => {
    if (d < f.from || d > f.to) return;
    const c = db.spend.c[k];
    sp[c] += db.spend.eur[k] / 100;
    im[c] += db.spend.impr[k];
    cl[c] += db.spend.clicks[k];
  });
  const conv = new Int32Array(nC), nw = new Int32Array(nC);
  for (let o = 0; o < db.nO; o++) {
    const c = db.orders.camp[o];
    if (!c || db.oDay[o] < f.from || db.oDay[o] > f.to) continue;
    conv[c - 1]++;
    if (db.orders.first[o]) nw[c - 1]++;
  }
  const a = accumulate(db, { ...f, ch: 2, cat: -1, coll: -1, prod: -1 }, (i) => db.orders.camp[db.iO[i]] - 1, nC);
  const full = f.from === 0 && f.to === db.D - 1;
  const rows = db.campaigns.map((c, k) => {
    const m = measures(a, k);
    const spend = sp[k];
    return {
      k, ...c, spend, impr: im[k], clicks: cl[k], reach: full ? c.reach : null, ctr: div(cl[k], im[k]), cpc: div(spend, cl[k]), cpm: div(spend * 1000, im[k]),
      conv: conv[k], cpa: spend ? div(spend, conv[k]) : null, newC: nw[k], cac: spend ? div(spend, nw[k]) : null, rev: m.net, gp: m.gp, roas: div(m.net, spend), contrib: m.gp - spend,
      contribPerEur: div(m.gp - spend, spend), retRate: m.retRate,
    };
  }).filter((r) => r.spend > 0 || r.conv > 0);
  const chNames = [...new Set(db.campaigns.map((c) => c.channel))];
  const channels = chNames.map((name) => {
    const g = rows.filter((r) => r.channel === name);
    const s = (key: 'spend' | 'impr' | 'clicks' | 'conv' | 'newC' | 'rev' | 'gp') => g.reduce((x, r) => x + r[key], 0);
    const spend = s('spend');
    return { name, spend, impr: s('impr'), clicks: s('clicks'), conv: s('conv'), newC: s('newC'), rev: s('rev'), gp: s('gp'), ctr: div(s('clicks'), s('impr')), cpc: div(spend, s('clicks')), cpm: div(spend * 1000, s('impr')), cpa: spend ? div(spend, s('conv')) : null, cac: spend ? div(spend, s('newC')) : null, roas: div(s('rev'), spend), contrib: s('gp') - spend };
  });
  return { rows, channels };
}
export const FUNNEL = ['Visitas', 'Vistas de producto', 'Añadir al carrito', 'Inicio de compra', 'Compra'] as const;
export function funnel(db: DB, f: Filter, src = -1) {
  const keys = ['sessions', 'views', 'atc', 'checkout', 'purchases'] as const;
  return keys.map((k) => {
    let s = 0;
    for (let x = 0; x < 7; x++) if (src < 0 || x === src) for (let d = f.from; d <= f.to; d++) s += db.web[k][x * db.D + d];
    return s;
  });
}
export function monthlyConv(db: DB) {
  return Array.from({ length: 24 }, (_, m) => {
    const f: Filter = { from: MSTART[m], to: MSTART[m + 1] - 1, ch: 0, cat: -1, coll: -1, prod: -1 };
    const [s, , , c, p] = funnel(db, f);
    return { m, sessions: s, checkout: c, purchases: p, conv: div(p, s), complete: div(p, c) };
  });
}

// ---------- Inteligencia de moda (sobre los datos simulados) ----------
export function fashion(db: DB) {
  const Y = [{ ...ALL(db), to: 365 }, { ...ALL(db), from: 366 }];
  const attr = (get: (p: RawProduct) => string) => {
    const names = [...new Set(db.products.map(get))];
    const idx = new Map(names.map((n, k) => [n, k]));
    const by = Y.map((f) => accumulate(db, f, (i) => idx.get(get(db.products[db.iP[i]]))!, names.length));
    const recv = names.map(() => 0);
    db.products.forEach((p, k) => {
      let r = db.pStock[k * db.W];
      for (let d = 0; d < db.D; d++) r += db.recvP[k * db.W + d + 1];
      recv[idx.get(get(p))!] += r;
    });
    return names.map((name, k) => {
      const a = measures(by[0], k), b = measures(by[1], k);
      const tot0 = by[0].units.reduce((x, y) => x + y, 0), tot1 = by[1].units.reduce((x, y) => x + y, 0);
      return { name, u24: a.units, u25: b.units, s24: a.units / tot0, s25: b.units / tot1, growth: div(b.net - a.net, a.net), margin25: b.margin, ret25: b.retRate, disc25: b.discShare, st: div(a.netUnits + b.netUnits, recv[k]) };
    }).sort((x, y) => y.u25 + y.u24 - x.u25 - x.u24);
  };
  // Colores a nivel de variante.
  const colorAcc = Y.map((f) => {
    const u = new Float64Array(db.colors.length);
    const m = pmask(db, f);
    for (let i = 0; i < db.nI; i++) if (inF(db, f, m, i)) u[db.variants.c[db.items.v[i]]] += db.items.q[i];
    return u;
  });
  const colorAvail = new Float64Array(db.colors.length);
  const colorNet = new Float64Array(db.colors.length);
  for (let v = 0; v < db.nV; v++) {
    colorAvail[db.variants.c[v]] += db.vStock[v * db.W];
  }
  const rDay = undelta(db.receipts.day, -1);
  rDay.forEach((d, k) => d >= 0 && (colorAvail[db.variants.c[db.receipts.v[k]]] += db.receipts.q[k]));
  for (let i = 0; i < db.nI; i++) colorNet[db.variants.c[db.items.v[i]]] += db.items.q[i] - (db.iRet[i] >= 0 && db.iRes[i] ? db.items.q[i] : 0);
  const t0 = colorAcc[0].reduce((x, y) => x + y, 0), t1 = colorAcc[1].reduce((x, y) => x + y, 0);
  const colors = db.colors.map((name, k) => ({ name, hex: db.hex[k], u24: colorAcc[0][k], u25: colorAcc[1][k], s24: colorAcc[0][k] / t0, s25: colorAcc[1][k] / t1, st: div(colorNet[k], colorAvail[k]) }))
    .filter((c) => c.u24 + c.u25 > 0).sort((a, b) => b.u25 - a.u25);
  const band = (p: RawProduct) => (p.price < 50 ? '< 50 €' : p.price < 100 ? '50–99 €' : p.price < 150 ? '100–149 €' : p.price < 250 ? '150–249 €' : '≥ 250 €');
  const cats = Y.map((f) => breakdown(db, f, 'cat'));
  const categories = db.cats.map((name, k) => ({ name, net24: cats[0][k].net, net25: cats[1][k].net, growth: div(cats[1][k].net - cats[0][k].net, cats[0][k].net), m24: cats[0][k].margin, m25: cats[1][k].margin, r24: cats[0][k].retRate, r25: cats[1][k].retRate, d24: cats[0][k].discShare, d25: cats[1][k].discShare }));
  // Colecciones comparadas a igual edad (mismos días desde el lanzamiento; AW25 lleva 121 días al cierre de los datos).
  const age = (c: number) => Math.min(db.D - 1, db.colls[c].end ?? db.D - 1) - db.colls[c].launch;
  const collCmp = (c: number, days: number) => {
    const L = db.colls[c].launch;
    const f: Filter = { from: L, to: Math.min(db.D - 1, L + days), ch: 0, cat: -1, coll: c, prod: -1 };
    const m = measures(accumulate(db, f, () => 0, 1), 0);
    let buy = 0;
    db.products.forEach((p, k) => {
      if (p.coll !== c) return;
      for (let d = 0; d <= Math.min(db.D - 1, L + days); d++) buy += db.recvP[k * db.W + d + 1];
    });
    return { code: db.colls[c].code, label: db.colls[c].label, days, ...m, buy, st: div(m.netUnits, buy), fullPrice: m.discShare === null ? null : 1 - m.discShare };
  };
  const ci = (code: string) => db.colls.findIndex((c) => c.code === code);
  const ss = Math.min(age(ci('SS24')), age(ci('SS25')));
  const aw = Math.min(age(ci('AW24')), age(ci('AW25')));
  const collections = { ss: [collCmp(ci('SS24'), ss), collCmp(ci('SS25'), ss)], aw: [collCmp(ci('AW24'), aw), collCmp(ci('AW25'), aw)] };
  // Productos emergentes y en declive: continuidad (Essentials) con crecimiento interanual extremo.
  const p24 = breakdown(db, Y[0], 'prod'), p25 = breakdown(db, Y[1], 'prod');
  const ess = db.products.map((p, k) => ({ k, name: p.name, cat: db.cats[p.cat], g: div(p25[k].units - p24[k].units, p24[k].units), u24: p24[k].units, u25: p25[k].units })).filter((x) => db.colls[db.products[x.k].coll].code === 'Essentials' && x.g !== null);
  ess.sort((a, b) => (b.g ?? 0) - (a.g ?? 0));
  return {
    colors, sil: attr((p) => p.sil), mat: attr((p) => p.mat), trend: attr((p) => p.trend), price: attr(band), categories, collections,
    emerging: ess.slice(0, 4), declining: ess.slice(-4).reverse(),
  };
}
export type Fashion = ReturnType<typeof fashion>;

// Plan orientativo para Primavera-Verano 2026 a partir de SS25 y de la tendencia de 2025.
export function plan(db: DB, fx: Fashion) {
  const ss25 = db.colls.findIndex((c) => c.code === 'SS25');
  const L = db.colls[ss25].launch, E = db.colls[ss25].end!;
  const f: Filter = { from: L, to: E, ch: 0, cat: -1, coll: ss25, prod: -1 };
  const byCat = breakdown(db, f, 'cat');
  const ess = breakdown(db, { from: L, to: E, ch: 0, cat: -1, coll: db.colls.findIndex((c) => c.code === 'Essentials'), prod: -1 }, 'cat');
  const tot = byCat.reduce((x, m) => x + m.netUnits, 0);
  const rows = db.cats.map((name, k) => {
    const c = fx.categories[k];
    const g = c.growth ?? 0;
    const adj = Math.max(-0.25, Math.min(0.25, g * 0.5)); // se traslada la mitad de la tendencia, acotada a ±25 %
    const retPenalty = (c.r25 ?? 0) > 0.2 ? -0.1 : 0;
    const base = byCat[k].netUnits;
    const est = base * (1 + adj + retPenalty);
    return { name, base, share: base / (tot || 1), growth: c.growth, margin: c.m25, ret: c.r25, ess: ess[k].netUnits, est, lo: est * 0.85, hi: est * 1.1, adj: adj + retPenalty };
  });
  const estTot = rows.reduce((x, r) => x + r.est, 0);
  rows.forEach((r) => (r.share = r.est / (estTot || 1)));
  const ssColors = fx.colors.filter((c) => c.st !== null).sort((a, b) => (b.st ?? 0) - (a.st ?? 0)).slice(0, 6);
  const priority = [...rows].filter((r) => r.base > 0).sort((a, b) => (b.growth ?? 0) * (b.margin ?? 0) - (a.growth ?? 0) * (a.margin ?? 0)).slice(0, 3);
  return { rows, estTot, lo: estTot * 0.85, hi: estTot * 1.1, palette: ssColors, priority, priceBands: fx.price };
}

// ---------- Simulador de decisiones ----------
export type SimIn = { price: number; disc: number; budget: number; cac: number; visits: number; conv: number; ret: number; cost: number; stock: number; upt: number; handling: number };
export const SIM_BASE: SimIn = { price: 109, disc: 0, budget: 12000, cac: 38, visits: 40000, conv: 0.02, ret: 0.18, cost: 37, stock: 2500, upt: 1.3, handling: 6 };
export const SIM_SCEN = {
  Conservador: { conv: 0.8, cac: 1.2, ret: 0.03 },
  Base: { conv: 1, cac: 1, ret: 0 },
  Optimista: { conv: 1.15, cac: 0.9, ret: -0.02 },
} as const;
export function simulate(x: SimIn) {
  const lift = 1 + 1.5 * x.disc; // el descuento eleva la conversión (elasticidad supuesta 1,5)
  const orders = x.budget / Math.max(1, x.cac) + x.visits * x.conv * lift;
  const demand = orders * x.upt;
  const sold = Math.min(demand, x.stock);
  const returned = sold * x.ret;
  const kept = sold - returned;
  const unitPrice = x.price * (1 - x.disc);
  const revenue = kept * unitPrice;
  const cogs = kept * x.cost;
  const gross = revenue - cogs;
  const profit = gross - x.budget - returned * x.handling;
  const unitContrib = unitPrice * (1 - x.ret) - x.cost * (1 - x.ret) - x.ret * x.handling;
  const breakEven = unitContrib > 0 ? x.budget / unitContrib : null;
  return {
    demand, sold, lost: Math.max(0, demand - x.stock), returned, revenue, cogs, gross, margin: div(gross, revenue), profit, breakEven, remaining: x.stock - sold + returned,
    roi: div(profit, x.budget + sold * x.cost), unitContrib,
  };
}

// ---------- LSTR Insights: motor de reglas transparente (no es IA generativa) ----------
export type Insight = { id: string; kind: string; title: string; what: string; evidence: string[]; why: string[]; action: string; kpi: string; priority: 'Alta' | 'Media' | 'Baja'; impact: number };
export function insights(db: DB) {
  const out: Insight[] = [];
  const Y24: Filter = { ...ALL(db), to: 365 }, Y25: Filter = { ...ALL(db), from: 366 };
  const H24: Filter = { ...ALL(db), from: MSTART[6], to: 365 }, H25: Filter = { ...ALL(db), from: MSTART[18] };
  const c24 = breakdown(db, Y24, 'cat'), c25 = breakdown(db, Y25, 'cat');
  const pr = (x: number): Insight['priority'] => (x > 15000 ? 'Alta' : x > 4000 ? 'Media' : 'Baja');
  // 1. Caída de ventas / conversión: mes con conversión online muy por debajo de su media móvil.
  const mc = monthlyConv(db);
  for (let m = 3; m < 24; m++) {
    const prevAvg = (mc[m - 1].complete! + mc[m - 2].complete! + mc[m - 3].complete!) / 3;
    if (mc[m].complete !== null && mc[m].complete! < prevAvg * 0.85) {
      const lostOrders = mc[m].checkout * prevAvg - mc[m].purchases;
      const k = kpis(db, { ...ALL(db), from: MSTART[m], to: MSTART[m + 1] - 1, ch: 2 });
      out.push({
        id: 'conv-' + m, kind: 'Caída de ventas', title: `La finalización de compra online cae en ${mlabel(m)}`,
        what: `Solo el ${fpct(mc[m].complete)} de los inicios de compra terminan en pedido, frente al ${fpct(prevAvg)} de los tres meses anteriores.`,
        evidence: [`Inicios de compra: ${fnum(mc[m].checkout)} · pedidos: ${fnum(mc[m].purchases)}`, `Conversión de sesión a pedido: ${fpct(mc[m].conv, 2)}`, `Pedidos no completados frente a la media: ≈ ${fnum(lostOrders)}`],
        why: ['Fallo técnico en el pago o en la confirmación del pedido.', 'Cambio en gastos o plazos de envío visibles solo en el checkout.', 'Problema de un método de pago concreto.'],
        action: 'Revisar los registros del checkout de ese periodo por método de pago y dispositivo; activar una alerta diaria de tasa de finalización.',
        kpi: 'Inicios de compra → pedido (diario)', priority: pr(lostOrders * (k.aov ?? 100)), impact: lostOrders * (k.aov ?? 100),
      });
    }
  }
  // 2. Devoluciones al alza por categoría.
  db.cats.forEach((name, k) => {
    const a = c24[k].retRate ?? 0, b = c25[k].retRate ?? 0;
    if (b - a > 0.025 && c25[k].units > 200) {
      const rows = productRows(db, { ...Y25, cat: k }).sort((x, y) => (y.retRate ?? 0) - (x.retRate ?? 0));
      const top = rows[0];
      const extra = (b - a) * c25[k].gross;
      out.push({
        id: 'ret-' + k, kind: 'Devoluciones al alza', title: `${name}: las devoluciones suben ${fpp(b - a)}`,
        what: `La tasa de devolución de ${name} pasa del ${fpct(a)} en 2024 al ${fpct(b)} en 2025.`,
        evidence: [`Referencia con más devoluciones: ${top.name} (${fpct(top.retRate)})`, `Importe devuelto 2025: ${feur(c25[k].retV)}`, `Sobrecoste frente a la tasa de 2024: ≈ ${feur(extra)}`],
        why: ['Patrón o tallaje distinto al de referencias anteriores (fit nuevo).', 'Ficha de producto o fotos que no anticipan el ajuste.', 'Clientes que piden dos tallas para probar.'],
        action: `Revisar patrón y tabla de tallas de ${top.name}; añadir medidas de prenda y guía de ajuste; analizar motivos de devolución por talla.`,
        kpi: 'Tasa de devolución por referencia y motivo', priority: pr(extra), impact: extra,
      });
    }
  });
  // 3. Pérdida de margen por categoría (por descuento).
  db.cats.forEach((name, k) => {
    const a = c24[k].margin ?? 0, b = c25[k].margin ?? 0;
    const dd = (c25[k].discShare ?? 0) - (c24[k].discShare ?? 0);
    if ((a - b > 0.015 || dd > 0.15) && c25[k].net > 50000) {
      const lost = (a - b) * c25[k].net;
      out.push({
        id: 'mg-' + k, kind: 'Pérdida de margen', title: dd > 0.15 && a - b <= 0.015 ? `${name}: la venta depende cada vez más del descuento` : `${name}: el margen bruto baja ${fpp(b - a)}`,
        what: `El margen bruto de ${name} pasa del ${fpct(a)} al ${fpct(b)}; las unidades vendidas con descuento pasan del ${fpct(c24[k].discShare, 0)} al ${fpct(c25[k].discShare, 0)}.`,
        evidence: [`Descuento medio sobre PVP: ${fpct(c24[k].disc)} → ${fpct(c25[k].disc)}`, `Ventas netas 2025: ${feur(c25[k].net)}`, `Margen perdido frente a 2024: ≈ ${feur(lost)}`],
        why: ['Promociones recurrentes que adelantan compras que se habrían hecho a precio completo.', 'Rebajas aplicadas a producto de continuidad.', 'Cambio de mezcla hacia referencias de menor margen.'],
        action: `Limitar la promoción de ${name} a una ventana corta medida contra un grupo de control; no rebajar producto de continuidad salvo exceso de stock.`,
        kpi: 'Margen bruto y % de unidades a precio completo', priority: pr(lost), impact: lost,
      });
    }
  });
  // 4. Exceso de inventario y 5. riesgo de rotura (al cierre).
  const rows = productRows(db, Y25);
  const excess = rows.filter((r) => (!r.active && r.stockEnd > 0 && (r.sellThrough ?? 1) < 0.7) || (r.active && r.cover !== null && r.cover > 30 && r.stockEnd > 40)).sort((a, b) => b.stockValue - a.stockValue);
  if (excess.length) {
    const v = excess.reduce((x, r) => x + r.stockValue, 0);
    const catTop = db.cats[excess[0].cat];
    out.push({
      id: 'stock-excess', kind: 'Exceso de inventario', title: `${fnum(excess.length)} referencias acumulan ${feur(v)} de stock inmovilizado`,
      what: `Referencias con temporada cerrada y sell-through bajo, o con más de 30 semanas de cobertura. La mayor: ${excess[0].name} (${catTop}).`,
      evidence: excess.slice(0, 4).map((r) => `${r.name}: ${fnum(r.stockEnd)} uds · ${feur(r.stockValue)} a coste · sell-through ${fpct(r.sellThrough, 0)}`),
      why: ['Compra inicial calculada con una previsión demasiado optimista.', 'Precio por encima de lo que el cliente acepta en esa categoría.', 'Curva de tallas que no coincide con la demanda real.'],
      action: 'Venta privada para suscriptores antes de rebajas generales; recortar la compra de la próxima temporada en estas familias y comprar en dos fases.',
      kpi: 'Sell-through a 8 semanas del lanzamiento y cobertura en semanas', priority: pr(v), impact: v,
    });
  }
  const risk = rows.filter((r) => r.active && r.cover !== null && r.cover < 4 && r.weekly > 2 && (r.oos ?? 0) > 0.08).sort((a, b) => b.weekly * b.price - a.weekly * a.price);
  const oosHist = productRows(db, ALL(db)).filter((r) => (r.oos ?? 0) > 0.12 && r.units > 150).sort((a, b) => (b.oos ?? 0) - (a.oos ?? 0));
  const riskList = risk.length ? risk : oosHist;
  if (riskList.length) {
    const r0 = riskList[0];
    const imp = riskList.slice(0, 3).reduce((x, r) => x + (r.oos ?? 0) * r.net, 0);
    out.push({
      id: 'stock-risk', kind: 'Riesgo de rotura', title: `${r0.name} se agota mientras está a la venta`,
      what: `${r0.name} pasa el ${fpct(r0.oos, 0)} de los días-variante sin stock mientras está a la venta; se pierden ventas de un producto que el cliente busca.`,
      evidence: riskList.slice(0, 3).map((r) => `${r.name}: ${fpct(r.oos, 0)} días-variante agotados · ${fnum(r.units)} uds vendidas`),
      why: ['Punto de pedido demasiado bajo para el plazo de reposición (24–32 días).', 'Curva de tallas de compra más estrecha que la demanda en L y XL.', 'Picos de demanda en rebajas y Black Friday no anticipados.'],
      action: 'Continuidad: subir stock de seguridad y punto de pedido en L–XL y adelantar la reposición antes de los picos. Temporada: más profundidad en la compra inicial o una segunda compra reservada (compra en dos fases).',
      kpi: '% de días-variante sin stock y cobertura en semanas', priority: pr(imp), impact: imp,
    });
  }
  // 6. Campañas deficitarias (contribución negativa en 2025).
  const mk = marketing(db, Y25).rows.filter((r) => r.spend > 3000 && r.contrib < 0).sort((a, b) => a.contrib - b.contrib);
  if (mk.length) {
    const loss = -mk.reduce((x, r) => x + r.contrib, 0);
    out.push({
      id: 'mkt-loss', kind: 'Campaña deficitaria', title: `${mk.length} campañas de 2025 no cubren su inversión con margen`,
      what: 'Con atribución de último clic, el margen bruto de sus pedidos atribuidos es menor que lo invertido.',
      evidence: mk.map((r) => `${r.name}: inversión ${feur(r.spend)} · ROAS ${fnum(r.roas, 2)} · contribución ${feur(r.contrib)}`),
      why: ['Audiencias con baja intención de compra (alcance barato que no convierte).', 'Clientes captados que repiten poco: ver retención por origen.', 'El último clic infravalora la notoriedad: parte del efecto puede aparecer en búsqueda de marca y directo.'],
      action: 'Reducir estas campañas y probar su efecto incremental con un test geográfico o de exclusión antes de volver a escalar.',
      kpi: 'Contribución por campaña y CAC frente a valor del cliente a 12 meses', priority: pr(loss), impact: loss,
    });
  }
  // 7. Categorías en crecimiento.
  db.cats.forEach((name, k) => {
    const g = div(c25[k].net - c24[k].net, c24[k].net) ?? 0;
    const total = div(c25.reduce((x, m) => x + m.net, 0) - c24.reduce((x, m) => x + m.net, 0), c24.reduce((x, m) => x + m.net, 0)) ?? 0;
    if (g > total + 0.1 && c25[k].net > 50000) {
      const h = div(breakdown(db, H25, 'cat')[k].net - breakdown(db, H24, 'cat')[k].net, breakdown(db, H24, 'cat')[k].net);
      out.push({
        id: 'grow-' + k, kind: 'Categoría en crecimiento', title: `${name} crece ${fdelta(g)} frente a ${fdelta(total)} del total`,
        what: `${name} gana peso en la venta: ${feur(c24[k].net)} en 2024 → ${feur(c25[k].net)} en 2025, con margen del ${fpct(c25[k].margin)}.`,
        evidence: [`Crecimiento del segundo semestre: ${fdelta(h)}`, `Margen bruto 2025: ${fpct(c25[k].margin)}`, `Tasa de devolución 2025: ${fpct(c25[k].retRate)}`],
        why: ['Producto técnico y de abrigo que encaja con el cliente urbano de la marca.', 'Roturas de stock en 2024 que limitaron la venta (demanda latente).', 'Más inversión en captación en 2025.'],
        action: `Ampliar profundidad de compra en ${name} con compra en dos fases y reservar presupuesto de lanzamiento para la categoría.`,
        kpi: 'Venta y sell-through de la categoría a 8 semanas del lanzamiento', priority: 'Media', impact: (g - total) * c24[k].net,
      });
    }
  });
  // 8. Baja retención por origen de captación.
  const cu = customers(db);
  const avgRep = cu.rep180 ?? 0;
  cu.srcRows.filter((s) => s.n >= 60 && s.rep180 !== null && s.rep180 < avgRep * 0.6).forEach((s) => {
    out.push({
      id: 'retention-' + s.name, kind: 'Baja retención', title: `Los clientes captados por ${s.name} apenas repiten`,
      what: `Solo el ${fpct(s.rep180, 0)} vuelve a comprar en 180 días, frente al ${fpct(avgRep, 0)} del total de clientes identificados.`,
      evidence: [`Clientes captados: ${fnum(s.n)}`, `Valor medio acumulado: ${feur(s.avgValue)}`, `Media de la base: ${feur(cu.avgValue)}`],
      why: ['Compras de impulso atraídas por contenido, no por la propuesta de marca.', 'Primera compra con descuento que no se repite a precio completo.', 'Fit o calidad distinta a la esperada (mayor devolución).'],
      action: 'Valorar esta fuente por valor a 12 meses, no por ROAS de primera compra; secuencia de bienvenida específica para estos clientes.',
      kpi: 'Recompra a 180 días por origen de captación', priority: 'Media', impact: (avgRep - (s.rep180 ?? 0)) * s.n * cu.avgValue,
    });
  });
  const rank = { Alta: 0, Media: 1, Baja: 2 };
  return out.sort((a, b) => rank[a.priority] - rank[b.priority] || b.impact - a.impact);
}

// ---------- Definiciones de KPI (se muestran en el dashboard y en la metodología) ----------
export const KPI_DEFS: Record<string, [string, string, string]> = {
  gross: ['Ventas brutas', 'Σ importe cobrado de las líneas vendidas (tras descuentos, sin IVA), antes de devoluciones.', 'Mide la actividad comercial del periodo.'],
  net: ['Ventas netas', 'Ventas brutas − importe reembolsado de esas ventas.', 'La cifra que realmente se queda la empresa; base de margen y crecimiento.'],
  mom: ['Crecimiento vs. periodo anterior', '(Ventas netas del periodo / ventas netas del periodo anterior equivalente) − 1.', 'Lectura de tendencia a corto plazo; sensible a la estacionalidad.'],
  yoy: ['Crecimiento interanual', '(Ventas netas / ventas netas de las mismas fechas del año anterior) − 1.', 'Aísla la estacionalidad: la comparación más fiable en moda.'],
  gp: ['Beneficio bruto', 'Ventas netas − coste de la mercancía vendida (las unidades devueltas que vuelven a stock recuperan su coste).', 'Lo que queda para pagar marketing, tienda, equipo y logística.'],
  margin: ['Margen bruto', 'Beneficio bruto / ventas netas.', 'Salud del precio: lo erosionan descuentos, devoluciones y coste.'],
  units: ['Unidades vendidas', 'Σ unidades de las líneas vendidas (antes de devoluciones).', 'Volumen; base de sell-through y planificación.'],
  orders: ['Pedidos', 'Número de pedidos distintos con al menos una línea dentro del filtro.', 'Con filtro de categoría cuenta los pedidos que incluyen esa categoría.'],
  aov: ['Ticket medio (AOV)', 'Ventas brutas / pedidos.', 'Palanca de cesta: venta cruzada, umbral de envío gratis.'],
  upt: ['Unidades por pedido (UPT)', 'Unidades / pedidos.', 'Mide la venta cruzada en tienda y online.'],
  ret: ['Tasa de devolución', 'Unidades devueltas de las ventas del periodo / unidades vendidas.', 'Coste oculto: logística inversa, margen y stock bloqueado.'],
  conv: ['Conversión online', 'Pedidos online / sesiones web.', 'Eficacia de la tienda online; no se calcula con filtro de producto (el tráfico no se registra por producto).'],
  returning: ['Clientes recurrentes', 'Compradores identificados del periodo con algún pedido anterior / compradores identificados.', 'Fidelidad; solo clientes identificados (online o tarjeta de cliente en tienda).'],
  turnover: ['Rotación de inventario', '(Coste de la mercancía vendida / valor medio del stock a coste) × 365 / días del periodo.', 'Veces al año que se renueva el stock: más rotación, menos capital inmovilizado.'],
  sellThrough: ['Sell-through', 'Unidades vendidas netas de devoluciones / (stock inicial + unidades recibidas en el periodo).', 'Qué parte de lo disponible se ha vendido: clave para decidir rebajas y recompra.'],
  stock: ['Stock disponible', 'Unidades en almacén al cierre del periodo (y su valor a coste).', 'Capital inmovilizado y capacidad de servir la demanda.'],
};
