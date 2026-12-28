// Pruebas de coherencia de LSTR LAB. Uso: npm run lab:test (tras npm run lab:data).
// Carga los 13 CSV en SQLite (node:sqlite) con claves foráneas activas, ejecuta las consultas de queries.sql y contrasta
// sus resultados con el motor analítico del navegador (kpi.ts). También valida el informe con datos reales.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import * as G from '../app/lab/fashion/_model/gen.ts';
import * as K from '../app/lab/fashion/_model/kpi.ts';
import { TABLES } from '../app/lab/fashion/_model/dictionary.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public/lab/data');
const near = (a, b, tol = 0.011, msg = '') => assert.ok(Math.abs(a - b) <= tol, `${msg} ${a} ≠ ${b}`);

// ---------- Carga ----------
const parseCsv = (s) => {
  const rows = [];
  let row = [], f = '', q = false;
  for (let k = 0; k < s.length; k++) {
    const c = s[k];
    if (q) {
      if (c === '"' && s[k + 1] === '"') { f += '"'; k++; }
      else if (c === '"') q = false;
      else f += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  return rows;
};
const db = new DatabaseSync(':memory:');
db.exec('PRAGMA foreign_keys = ON;');
db.exec(fs.readFileSync(path.join(OUT, 'schema.sql'), 'utf8'));
const csvRows = {};
db.exec('BEGIN'); db.exec('PRAGMA defer_foreign_keys = ON;'); // las FK se comprueban al confirmar la carga completa
for (const t of TABLES) {
  const rows = parseCsv(fs.readFileSync(path.join(OUT, 'csv', t.name + '.csv'), 'utf8'));
  assert.deepEqual(rows[0], t.cols.map((c) => c[0]), `cabecera de ${t.name}`);
  const st = db.prepare(`INSERT INTO ${t.name} VALUES (${t.cols.map(() => '?').join(',')})`);
  for (const r of rows.slice(1)) st.run(...r.map((v, k) => (v === '' ? null : t.cols[k][1] === 'TEXT' ? v : Number(v))));
  csvRows[t.name] = rows.length - 1;
}
db.exec('COMMIT');
const q = (sql) => db.prepare(sql).all();
const one = (sql) => Object.values(db.prepare(sql).get())[0];
const queries = Object.fromEntries(
  fs.readFileSync(path.join(OUT, 'queries.sql'), 'utf8').split('-- name: ').slice(1).map((b) => [b.split('\n')[0].trim(), b.slice(b.indexOf('\n') + 1)]),
);
const file = fs.readdirSync(OUT).find((f) => /^studio\.[0-9a-f]+\.json$/.test(f));
const raw = JSON.parse(fs.readFileSync(path.join(OUT, file), 'utf8'));
const X = K.decode(raw);
const ALL = K.ALL(X);
const Y25 = { ...ALL, from: 366 };

// ---------- Integridad ----------
test('claves foráneas e identificadores', () => {
  assert.equal(q('PRAGMA foreign_key_check').length, 0);
  for (const t of TABLES) {
    const pk = t.cols.find((c) => (c[3] ?? '').includes('PRIMARY KEY'));
    if (pk) assert.equal(one(`SELECT COUNT(*) - COUNT(DISTINCT ${pk[0]}) FROM ${t.name}`), 0, `duplicados en ${t.name}`);
  }
  assert.equal(one('SELECT COUNT(*) FROM (SELECT snapshot_date, variant_id FROM inventory GROUP BY 1, 2 HAVING COUNT(*) > 1)'), 0);
  assert.equal(one('SELECT COUNT(*) FROM orders o WHERE NOT EXISTS (SELECT 1 FROM order_items i WHERE i.order_id = o.order_id)'), 0, 'pedidos sin líneas');
  assert.ok(csvRows.products >= 40 && csvRows.products <= 80, 'catálogo de 40–80 referencias');
  assert.equal(one("SELECT COUNT(*) FROM calendar"), 731);
});
test('determinismo: misma semilla, mismos datos', () => {
  const h = (d) => crypto.createHash('sha1').update(JSON.stringify([d.orders.length, d.items.slice(-50), d.returns.slice(-20), d.spend.slice(-20)])).digest('hex');
  assert.equal(h(G.generate()), h(G.generate()));
});
test('ventas coherentes con pedidos y precios', () => {
  assert.equal(one(`SELECT COUNT(*) FROM order_items i JOIN product_variants v USING (variant_id) JOIN products p USING (product_id)
    WHERE i.unit_list_price <> p.list_price OR ABS(i.net_amount - ROUND(ROUND(p.list_price * (1 - i.discount_pct / 100.0), 2) * i.quantity, 2)) > 0.005
       OR ABS(i.cost_amount - ROUND(p.unit_cost * i.quantity, 2)) > 0.005`), 0);
  assert.equal(one('SELECT COUNT(*) FROM order_items WHERE discount_pct < 0 OR discount_pct > 50 OR net_amount < 0'), 0, 'descuentos fuera de rango');
  assert.equal(one('SELECT COUNT(*) FROM products WHERE unit_cost >= list_price OR unit_cost <= 0'), 0, 'margen unitario no positivo');
  assert.equal(one("SELECT COUNT(*) FROM orders o JOIN products p ON 1 = 0"), 0);
  // Un primer pedido por cliente y siempre el más antiguo; alta antes de la primera compra.
  assert.equal(one('SELECT COUNT(*) FROM (SELECT customer_id FROM orders WHERE is_first_order = 1 GROUP BY customer_id HAVING COUNT(*) > 1)'), 0);
  assert.equal(one(`SELECT COUNT(*) FROM orders o WHERE o.is_first_order = 1 AND EXISTS (SELECT 1 FROM orders e WHERE e.customer_id = o.customer_id AND (e.order_date < o.order_date OR (e.order_date = o.order_date AND e.order_id < o.order_id)))`), 0);
  assert.equal(one('SELECT COUNT(*) FROM customers c JOIN orders o USING (customer_id) WHERE o.order_date < c.signup_date'), 0);
  // Las líneas de pedidos online sin campaña son solo de tráfico directo.
  assert.equal(one("SELECT COUNT(*) FROM orders WHERE channel_id = 1 AND (traffic_source <> 'store' OR campaign_id IS NOT NULL)"), 0);
});
test('devoluciones frente a ventas originales', () => {
  assert.equal(one(`SELECT COUNT(*) FROM returns r JOIN order_items i USING (order_item_id) JOIN orders o ON o.order_id = i.order_id
    WHERE r.order_id <> i.order_id OR r.return_date <= o.order_date OR r.quantity <> i.quantity OR ABS(r.refund_amount - i.net_amount) > 0.005
       OR julianday(r.return_date) - julianday(o.order_date) > 30 OR r.return_date > '2025-12-31'`), 0);
  const rate = one('SELECT 1.0 * SUM(r.quantity) / (SELECT SUM(quantity) FROM order_items) FROM returns r');
  assert.ok(rate > 0.08 && rate < 0.25, 'tasa global de devolución plausible: ' + rate);
});
test('inventario: nunca negativo y fotos iguales a la suma de movimientos', () => {
  assert.equal(one('SELECT MIN(units_on_hand) FROM inventory'), 0);
  assert.equal(one(`SELECT COUNT(*) FROM inventory s WHERE s.units_on_hand <>
    (SELECT COALESCE(SUM(m.quantity), 0) FROM inventory_movements m WHERE m.variant_id = s.variant_id AND m.movement_date <= s.snapshot_date)`), 0);
  // Las ventas registradas como movimiento cuadran con las líneas.
  assert.equal(one("SELECT -SUM(quantity) FROM inventory_movements WHERE movement_type = 'sale'"), one('SELECT SUM(quantity) FROM order_items'));
  assert.equal(one("SELECT SUM(quantity) FROM inventory_movements WHERE movement_type = 'return'"), one('SELECT SUM(quantity) FROM returns WHERE restocked = 1'));
  // El stock diario reconstruido en el navegador nunca es negativo y coincide con las fotos de cierre.
  let min = Infinity;
  for (let k = 0; k < X.vStock.length; k++) min = Math.min(min, X.vStock[k]);
  assert.ok(min >= 0, 'stock diario negativo');
  for (const s of q("SELECT snapshot_date, variant_id, units_on_hand FROM inventory WHERE snapshot_date IN ('2023-12-31', '2024-06-30', '2025-12-31')")) {
    const d = s.snapshot_date === '2023-12-31' ? -1 : K.dayOf(s.snapshot_date);
    assert.equal(X.vStock[(s.variant_id - 1) * X.W + d + 1], s.units_on_hand, `variante ${s.variant_id} ${s.snapshot_date}`);
  }
});

// ---------- Totales: SQL frente al motor del dashboard ----------
test('ventas mensuales: SQL = dashboard', () => {
  const rows = q(queries.ventas_mensuales);
  assert.equal(rows.length, 24);
  const ser = K.series(X, ALL, 'mes');
  rows.forEach((r, m) => {
    near(ser[m].gross, r.gross_sales, 0.02, 'bruto ' + r.month);
    near(ser[m].net, r.net_sales, 0.02, 'neto ' + r.month);
    near(ser[m].gp, r.gross_profit, 0.02, 'beneficio ' + r.month);
    assert.equal(ser[m].units, r.units);
  });
  const k = K.kpis(X, ALL);
  near(k.net, rows.reduce((a, r) => a + r.net_sales, 0), 0.2, 'total neto');
  assert.equal(k.orders, one('SELECT COUNT(*) FROM orders'));
  near(k.margin, (k.net - k.cogs) / k.net, 1e-12);
});
test('AOV, UPT y devolución por año y canal: SQL = dashboard', () => {
  for (const r of q(queries.kpi_anuales)) {
    const f = { ...ALL, from: r.year === '2024' ? 0 : 366, to: r.year === '2024' ? 365 : X.D - 1, ch: r.channel.startsWith('Tienda online') ? 2 : 1 };
    const k = K.kpis(X, f);
    assert.equal(k.orders, r.orders);
    near(k.aov, r.aov, 0.006);
    near(k.upt, r.upt, 0.0006);
    near(k.retRate, r.return_rate, 0.00006);
  }
});
test('ABC, sell-through, stock y campañas: SQL = dashboard', () => {
  const rows = K.productRows(X, ALL);
  const a = K.abc(rows);
  for (const r of q(queries.abc_productos)) assert.equal(a.cls.get(r.product_id - 1), r.abc_class, r.sku);
  for (const r of q(queries.sell_through_coleccion)) {
    const k = K.kpis(X, { ...ALL, coll: X.colls.findIndex((c) => c.code === r.collection) });
    near(k.sellThrough, r.sell_through, 0.00006, r.collection);
  }
  for (const r of q(queries.stock_cierre_categoria)) {
    const k = K.kpis(X, { ...ALL, cat: X.cats.indexOf(r.category) });
    assert.equal(k.stockU, r.units, r.category);
    near(k.stockV, r.value_at_cost, 0.05, r.category);
  }
  const mk = K.marketing(X, ALL).rows;
  for (const r of q(queries.roas_campanas)) {
    const m = mk.find((x) => x.code === r.code);
    if (!m) { assert.equal(r.orders, 0); continue; }
    near(m.spend, r.spend, 0.02, r.code);
    assert.equal(m.conv, r.orders, r.code);
    assert.equal(m.newC, r.new_customers, r.code);
    near(m.rev, r.net_revenue, 0.02, r.code);
    near(m.contrib, r.contribution, 0.03, r.code);
  }
  const conv = K.monthlyConv(X);
  q(queries.conversion_mensual).forEach((r, m) => {
    assert.equal(conv[m].purchases, r.purchases);
    assert.equal(conv[m].sessions, r.sessions);
  });
  // Las compras del embudo son los pedidos online reales, día a día y por fuente.
  assert.equal(one(`SELECT COUNT(*) FROM web_traffic w WHERE w.purchases <> (SELECT COUNT(*) FROM orders o WHERE o.channel_id = 2 AND o.order_date = w.date AND o.traffic_source = w.source)`), 0);
  assert.equal(one('SELECT COUNT(*) FROM web_traffic WHERE NOT (sessions >= product_views AND product_views >= add_to_cart AND add_to_cart >= checkouts AND checkouts >= purchases)'), 0, 'embudo no monótono');
});
test('clientes: RFM y retención SQL = dashboard', () => {
  const cu = K.customers(X);
  const rfm = q(queries.rfm_clientes);
  assert.equal(rfm.length, cu.n);
  for (const r of rfm.slice(0, 200)) assert.equal(cu.F.get(r.customer_id), r.frequency);
  assert.equal(cu.segs.reduce((a, s) => a + s.n, 0), cu.n, 'los segmentos cubren a todos los clientes una sola vez');
  for (const r of q(queries.retencion_por_origen)) {
    const s = cu.srcRows[r.source === 'store' ? 7 : G.SOURCES.indexOf(r.source)];
    near(s.rep180, r.repurchase_180d, 0.00006, r.source);
  }
  for (const c of cu.cohorts) c.ret.forEach((x) => assert.ok(x >= 0 && x <= 1));
});
test('descuentos por categoría: SQL = dashboard', () => {
  for (const r of q(queries.descuento_categoria)) {
    const f = { ...ALL, from: r.year === '2024' ? 0 : 366, to: r.year === '2024' ? 365 : X.D - 1, cat: X.cats.indexOf(r.category) };
    const k = K.kpis(X, f);
    near(k.discShare, r.discounted_units_share, 0.00006, r.category);
    near(k.disc, r.avg_discount, 0.00006, r.category);
  }
});

// ---------- Filtros, tasas y divisiones por cero ----------
test('filtros: las partes suman el total', () => {
  for (const f of [ALL, Y25, { ...ALL, from: 100, to: 140, ch: 2 }]) {
    const k = K.kpis(X, f);
    const byCat = K.breakdown(X, f, 'cat');
    near(byCat.reduce((a, m) => a + m.net, 0), k.net, 0.05, 'categorías');
    const byColl = K.breakdown(X, f, 'coll');
    near(byColl.reduce((a, m) => a + m.net, 0), k.net, 0.05, 'colecciones');
    const s = K.series(X, f);
    near(s.reduce((a, m) => a + m.net, 0), k.net, 0.05, 'serie');
    if (!f.ch) {
      const st = K.kpis(X, { ...f, ch: 1 }), on = K.kpis(X, { ...f, ch: 2 });
      near(st.net + on.net, k.net, 0.05, 'canales');
      assert.equal(st.orders + on.orders, k.orders);
    }
    const cat0 = K.kpis(X, { ...f, cat: 0 });
    const prods = X.products.map((p, i) => i).filter((i) => X.products[i].cat === 0);
    near(prods.reduce((a, i) => a + K.kpis(X, { ...f, prod: i }).net, 0), cat0.net, 0.05, 'productos de la categoría');
  }
});
test('comparaciones: periodo anterior y año anterior', () => {
  const m = { ...ALL, from: K.MSTART[13], to: K.MSTART[14] - 1 }; // febrero 2025
  const c = K.comparisons(X, m);
  assert.deepEqual([c.prev.from, c.prev.to], [K.MSTART[12], K.MSTART[13] - 1]);
  assert.deepEqual([c.ly.from, c.ly.to], [K.MSTART[1], K.dayOf('2024-02-28')]);
  assert.equal(K.comparisons(X, { ...ALL, to: 365 }).ly, null);
  assert.ok(K.warnings(X, ALL).some((w) => w.includes('provisionales')));
});
test('tasas acotadas y sin divisiones por cero', () => {
  const ess = X.colls.findIndex((c) => c.code === 'AW25');
  const empty = K.kpis(X, { ...ALL, to: 30, coll: ess }); // colección que aún no existía
  for (const key of ['margin', 'aov', 'upt', 'retRate', 'conv', 'sellThrough', 'turnover', 'returningShare', 'disc'])
    assert.ok(empty[key] === null || Number.isFinite(empty[key]), key + ' = ' + empty[key]);
  assert.equal(empty.orders, 0);
  assert.equal(empty.aov, null);
  for (const f of [ALL, Y25, { ...ALL, from: 200, to: 260, ch: 1 }]) {
    const k = K.kpis(X, f);
    for (const key of ['margin', 'retRate', 'sellThrough', 'returningShare', 'discShare']) assert.ok(k[key] === null || (k[key] >= 0 && k[key] <= 1), key);
    if (k.conv !== null) assert.ok(k.conv > 0 && k.conv < 0.1);
  }
  const s = K.simulate({ ...K.SIM_BASE, budget: 0, visits: 0 });
  assert.ok(Object.values(s).every((v) => v === null || Number.isFinite(v)));
  assert.equal(K.simulate({ ...K.SIM_BASE, price: 10, cost: 30 }).breakEven, null, 'sin punto muerto si cada unidad pierde dinero');
  const sim = K.simulate(K.SIM_BASE);
  near(sim.gross - K.SIM_BASE.budget - sim.returned * K.SIM_BASE.handling, sim.profit, 1e-6);
  assert.ok(sim.sold <= K.SIM_BASE.stock);
});
test('problemas sembrados detectados por LSTR Insights', () => {
  const kinds = new Set(K.insights(X).map((i) => i.kind));
  for (const k of ['Caída de ventas', 'Devoluciones al alza', 'Pérdida de margen', 'Exceso de inventario', 'Riesgo de rotura', 'Campaña deficitaria', 'Categoría en crecimiento', 'Baja retención'])
    assert.ok(kinds.has(k), 'falta: ' + k);
});

// ---------- Separación real / simulado ----------
test('los datos simulados no contienen empresas reales', () => {
  const txt = fs.readFileSync(path.join(OUT, file), 'utf8') + fs.readFileSync(path.join(OUT, 'csv/products.csv'), 'utf8') + fs.readFileSync(path.join(OUT, 'csv/marketing_campaigns.csv'), 'utf8');
  for (const w of ['Inditex', 'Zara', 'H&M', 'Mango', 'Uniqlo', 'COS', 'ARKET', 'Lemaire', 'Our Legacy', 'A.P.C.']) assert.ok(!new RegExp(`\\b${w.replace(/[.&]/g, '\\$&')}\\b`).test(txt), w);
});
test('informe real: cada cifra tiene fuente verificable', async (t) => {
  const f = path.join(ROOT, 'app/lab/fashion/_model/research.ts');
  if (!fs.existsSync(f)) return t.skip('research.ts aún no existe');
  const R = await import('../app/lab/fashion/_model/research.ts');
  assert.ok(R.FIGURES.length > 20);
  for (const x of R.FIGURES) {
    const s = R.SOURCES[x.src];
    assert.ok(s, 'fuente inexistente ' + x.src);
    assert.match(s.url, /^https:\/\/([a-z0-9-]+\.)?(inditex\.com|hmgroup\.com|mangofashiongroup\.com|mango\.com|fastretailing\.com)\//, s.url);
    assert.match(s.accessed, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(x.page, 'página ' + x.metric);
    assert.ok(Number.isFinite(x.value), x.metric);
  }
  const txt = fs.readFileSync(f, 'utf8');
  for (const w of ['LSTR STUDIO', 'sintétic']) assert.ok(!txt.includes(w), 'mezcla con datos sintéticos: ' + w);
});
