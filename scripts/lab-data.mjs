// Genera el dataset de LSTR STUDIO: 13 tablas CSV, esquema y consultas SQL, diccionario, JSON compacto para el navegador
// y el resumen estático de la ficha del caso. Determinista: misma semilla, mismos ficheros. Uso: npm run lab:data
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import * as G from '../app/lab/fashion/_model/gen.ts';
import * as K from '../app/lab/fashion/_model/kpi.ts';
import { TABLES } from '../app/lab/fashion/_model/dictionary.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public/lab/data');
const CSV = path.join(OUT, 'csv');
const MODEL = path.join(ROOT, 'app/lab/fashion/_model');
fs.mkdirSync(CSV, { recursive: true });

const t0 = performance.now();
const D = G.generate();
const iso = (d) => (d < 0 ? '2023-12-31' : G.iso(d));
const SRC = [...G.SOURCES, 'store'];
const SRC_LABEL = ['Meta Ads', 'Google Ads', 'TikTok Ads', 'Email', 'Influencer', 'Orgánico', 'Directo', 'Tienda'];
const colorNames = Object.keys(G.COLORS).filter((c) => D.variants.some((v) => v.color === c));
const sizeOrder = ['XS', 'S', 'M', 'L', 'XL', '28', '30', '32', '34', '36', '40', '41', '42', '43', '44', '45', 'U'];
const reasons = [...new Set(D.returns.map((r) => r.reason))].sort();

// ---------- CSV ----------
const esc = (v) => (v === null || v === undefined ? '' : typeof v === 'string' && /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : String(v));
const writeCsv = (name, rows) => {
  const t = TABLES.find((x) => x.name === name);
  const head = t.cols.map((c) => c[0]);
  const body = rows.map((r) => {
    if (r.length !== head.length) throw new Error(`${name}: ${r.length} columnas, esperadas ${head.length}`);
    return r.map(esc).join(',');
  });
  fs.writeFileSync(path.join(CSV, name + '.csv'), [head.join(','), ...body].join('\n') + '\n');
};
writeCsv('sales_channels', [[1, 'Tienda Madrid · Salamanca', 'store'], [2, 'Tienda online España', 'online']]);
writeCsv('calendar', Array.from({ length: G.DAYS }, (_, d) => {
  const t = new Date(Date.UTC(2024, 0, 1) + d * 864e5);
  const wd = t.getUTCDay() || 7;
  const th = new Date(t); th.setUTCDate(t.getUTCDate() + 4 - wd);
  const wk = Math.ceil(((th - Date.UTC(th.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7);
  return [G.iso(d), t.getUTCFullYear(), Math.floor(t.getUTCMonth() / 3) + 1, t.getUTCMonth() + 1, wk, wd, wd >= 6 ? 1 : 0, G.EVENT_NAME(G.events(d))];
}));
writeCsv('products', D.products.map((p) => [p.id, p.sku, p.name, p.cat, p.coll, p.season, p.sil, p.mat, p.trend, p.price, p.cost, G.iso(p.launch), p.end === null ? null : G.iso(p.end)]));
writeCsv('product_variants', D.variants.map((v) => [v.id, v.p, v.sku, v.color, v.size]));
writeCsv('customers', D.customers.map((c) => [c.id, G.iso(c.signup), c.acq, c.acqCamp || null, c.city, c.age, c.optin ? 1 : 0]));
writeCsv('orders', D.orders.map((o) => [o.id, G.iso(o.day), o.ch, o.cust || null, o.src, o.camp || null, o.first ? 1 : 0]));
writeCsv('order_items', D.items.map((i) => [i.id, i.o, i.v, i.q, i.price, i.disc, i.net, i.cost]));
writeCsv('returns', D.returns.map((r) => [r.id, r.item, r.o, G.iso(r.day), r.q, r.refund, r.reason, r.restock ? 1 : 0]));
writeCsv('inventory', D.snaps.map((s) => [iso(s.day), s.v, s.onHand, s.value]));
writeCsv('inventory_movements', D.moves.map((m) => [m.id, iso(m.day), m.v, m.type, m.q, m.ref]));
writeCsv('marketing_campaigns', D.campaigns.map((c) => [c.id, c.code, c.name, c.channel, c.source, c.objective, c.start, c.end, c.budget, c.reach]));
writeCsv('marketing_spend', D.spend.map((s) => [s.camp, G.iso(s.day), s.spend, s.impr, s.clicks]));
writeCsv('web_traffic', D.traffic.map((t) => [G.iso(t.day), t.src, t.sessions, t.views, t.atc, t.checkout, t.purchases]));

// Diccionario y esquema.
fs.writeFileSync(path.join(CSV, 'data_dictionary.csv'), ['table,entity,column,type,description,constraint', ...TABLES.flatMap((t) => t.cols.map((c) => [t.name, t.entity, c[0], c[1], c[2], c[3] ?? ''].map(esc).join(',')))].join('\n') + '\n');
const schema = [
  '-- LSTR STUDIO · esquema relacional (SQLite / PostgreSQL con cambios mínimos). Datos 100 % sintéticos.',
  ...TABLES.map((t) => `-- ${t.entity}: ${t.desc}\nCREATE TABLE ${t.name} (\n${t.cols.map((c) => `  ${c[0]} ${c[1]}${c[3] ? ' ' + c[3] : ''}`).join(',\n')}${t.name === 'inventory' ? ',\n  PRIMARY KEY (snapshot_date, variant_id)' : t.name === 'marketing_spend' ? ',\n  PRIMARY KEY (campaign_id, date)' : t.name === 'web_traffic' ? ',\n  PRIMARY KEY (date, source)' : ''}\n);`),
  'CREATE INDEX ix_orders_date ON orders(order_date);',
  'CREATE INDEX ix_items_order ON order_items(order_id);',
  'CREATE INDEX ix_items_variant ON order_items(variant_id);',
  'CREATE INDEX ix_moves_variant ON inventory_movements(variant_id, movement_date);',
].join('\n\n') + '\n';
fs.writeFileSync(path.join(OUT, 'schema.sql'), schema);
fs.copyFileSync(path.join(ROOT, 'scripts/lab-queries.sql'), path.join(OUT, 'queries.sql'));

// ---------- JSON compacto para el navegador ----------
const delta = (a, start = 0) => a.map((x, k) => x - (k ? a[k - 1] : start));
const raw = {
  v: 1, seed: G.SEED, days: G.DAYS, cats: [...G.CATS], channels: ['Todos', 'Tienda', 'Online'],
  colls: G.COLLS.map((c) => ({ code: c, label: G.COLL_INFO[c].label, season: G.COLL_INFO[c].season, launch: G.dayOf(G.COLL_INFO[c].launch), end: G.COLL_INFO[c].end ? G.dayOf(G.COLL_INFO[c].end) : null })),
  colors: colorNames, hex: colorNames.map((c) => G.COLORS[c]), sizes: sizeOrder, sources: SRC_LABEL, reasons,
  products: D.products.map((p) => ({ sku: p.sku, name: p.name, cat: G.CATS.indexOf(p.cat), coll: G.COLLS.indexOf(p.coll), sil: p.sil, mat: p.mat, trend: p.trend, price: p.price, cost: p.cost, colors: p.colors.map((c) => colorNames.indexOf(c)) })),
  variants: { p: D.variants.map((v) => v.p - 1), c: D.variants.map((v) => colorNames.indexOf(v.color)), s: D.variants.map((v) => sizeOrder.indexOf(v.size)) },
  orders: { day: delta(D.orders.map((o) => o.day)), ch: D.orders.map((o) => o.ch), cust: D.orders.map((o) => o.cust), src: D.orders.map((o) => SRC.indexOf(o.src)), camp: D.orders.map((o) => o.camp), first: D.orders.map((o) => (o.first ? 1 : 0)) },
  items: { o: delta(D.items.map((i) => i.o - 1)), v: D.items.map((i) => i.v - 1), q: D.items.map((i) => i.q), d: D.items.map((i) => i.disc) },
  returns: (() => {
    const r = [...D.returns].sort((a, b) => a.item - b.item);
    return { i: delta(r.map((x) => x.item - 1)), day: r.map((x) => x.day), r: r.map((x) => reasons.indexOf(x.reason)), k: r.map((x) => (x.restock ? 1 : 0)) };
  })(),
  receipts: (() => {
    const m = D.moves.filter((x) => x.type === 'opening' || x.type === 'receipt').sort((a, b) => a.day - b.day || a.v - b.v);
    return { day: delta(m.map((x) => x.day), -1), v: m.map((x) => x.v - 1), q: m.map((x) => x.q) };
  })(),
  campaigns: D.campaigns.map((c) => ({ code: c.code, name: c.name, channel: c.channel, src: SRC.indexOf(c.source), objective: c.objective, start: G.dayOf(c.start), end: G.dayOf(c.end), budget: c.budget, reach: c.reach })),
  spend: (() => {
    const s = [...D.spend].sort((a, b) => a.day - b.day || a.camp - b.camp);
    return { c: s.map((x) => x.camp - 1), day: delta(s.map((x) => x.day)), eur: s.map((x) => Math.round(x.spend * 100)), impr: s.map((x) => x.impr), clicks: s.map((x) => x.clicks) };
  })(),
  web: (() => {
    const w = { sessions: [], views: [], atc: [], checkout: [], purchases: [] };
    for (const k of Object.keys(w)) w[k] = new Array(7 * G.DAYS).fill(0);
    for (const t of D.traffic) {
      const s = G.SOURCES.indexOf(t.src);
      w.sessions[s * G.DAYS + t.day] = t.sessions; w.views[s * G.DAYS + t.day] = t.views; w.atc[s * G.DAYS + t.day] = t.atc;
      w.checkout[s * G.DAYS + t.day] = t.checkout; w.purchases[s * G.DAYS + t.day] = t.purchases;
    }
    return w;
  })(),
};
const json = JSON.stringify(raw);
const hash = crypto.createHash('sha1').update(json).digest('hex').slice(0, 10);
for (const f of fs.readdirSync(OUT)) if (/^studio\.[0-9a-f]+\.json$/.test(f)) fs.unlinkSync(path.join(OUT, f));
const file = `studio.${hash}.json`;
fs.writeFileSync(path.join(OUT, file), json);

// ---------- Resumen estático para la ficha del caso ----------
const db = K.decode(raw);
const Y24 = { ...K.ALL(db), to: 365 }, Y25 = { ...K.ALL(db), from: 366 };
const k24 = K.kpis(db, Y24), k25 = K.kpis(db, Y25);
const pick = (k) => ({ net: k.net, gross: k.gross, gp: k.gp, margin: k.margin, units: k.units, orders: k.orders, aov: k.aov, upt: k.upt, retRate: k.retRate, conv: k.conv, returningShare: k.returningShare, turnover: k.turnover, sellThrough: k.sellThrough, stockU: k.stockU, stockV: k.stockV });
const ins = K.insights(db);
const cu = K.customers(db);
const mk = K.marketing(db, Y25);
const csvSizes = Object.fromEntries(fs.readdirSync(CSV).map((f) => [f, fs.statSync(path.join(CSV, f)).size]));
const summary = {
  seed: G.SEED, file, bytes: Buffer.byteLength(json),
  counts: { products: D.products.length, variants: D.variants.length, customers: D.customers.length, orders: D.orders.length, items: D.items.length, returns: D.returns.length, moves: D.moves.length, snapshots: D.snaps.length, campaigns: D.campaigns.length, spendRows: D.spend.length, trafficRows: D.traffic.length, days: G.DAYS },
  y24: pick(k24), y25: pick(k25),
  insights: ins.map((x) => ({ kind: x.kind, title: x.title, priority: x.priority })),
  customers: { n: cu.n, rep180: cu.rep180, anonShare: cu.anonShare },
  deficit: mk.rows.filter((r) => r.contrib < 0 && r.spend > 3000).map((r) => r.name),
  csv: csvSizes,
};
fs.writeFileSync(path.join(MODEL, 'summary.json'), JSON.stringify(summary, null, 1) + '\n');
fs.writeFileSync(path.join(MODEL, 'manifest.ts'), `// Generado por scripts/lab-data.mjs: no editar a mano.\nexport const DATA_URL = '/lab/data/${file}';\nexport const DATA_BYTES = ${Buffer.byteLength(json)};\n`);
console.log(`lab:data ${Math.round(performance.now() - t0)} ms · ${file} ${(Buffer.byteLength(json) / 1024).toFixed(0)} KB · ${Object.keys(csvSizes).length} CSV · ${ins.length} insights`);

// Industry Research: cifras reales publicadas, en carpeta aparte para no mezclarlas nunca con el dataset simulado.
const R = await import('../app/lab/fashion/_model/research.ts');
const RDIR = path.join(ROOT, 'public/lab/research');
fs.mkdirSync(RDIR, { recursive: true });
const q = (v) => (v === undefined || v === null ? '' : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
const rcsv = [['company', 'fiscal_year', 'metric', 'metric_label', 'value', 'unit', 'approximate', 'source_title', 'source_url', 'page', 'accessed', 'note'].join(',')]
  .concat(R.FIGURES.map((x) => { const s = R.SOURCES[x.src]; const k = R.METRIC[x.metric].kind; return [x.co, x.fy, x.metric, R.METRIC[x.metric].label, x.value, k === 'pct' ? '%' : k === 'count' ? 'n' : R.CUR[x.co], x.approx ? 'yes' : 'no', s.title, s.url, x.page, s.accessed, x.note].map(q).join(','); }))
  .join('\n') + '\n';
fs.writeFileSync(path.join(RDIR, 'fashion_retail_figures.csv'), rcsv);
console.log(`research: ${R.FIGURES.length} cifras reales · ${Object.keys(R.SOURCES).length} fuentes → public/lab/research/fashion_retail_figures.csv`);
