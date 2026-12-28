// LSTR STUDIO · generador determinista de la simulación empresarial (datos 100 % sintéticos).
// Una marca ficticia de moda masculina en Madrid: tienda propia + tienda online, 24 meses (2024-01-01 → 2025-12-31).
// Todo sale de una semilla fija: misma semilla, mismos datos. Los KPI NO se generan aquí: solo transacciones y registros
// (pedidos, líneas, devoluciones, movimientos de stock, inversión, tráfico). Los indicadores se calculan después con
// analytics.ts y se contrastan con SQL en las pruebas. Las hipótesis del modelo están en HYPOTHESES, al final.
// Sin dependencias ni imports relativos: Node lo ejecuta directamente (type stripping) y Next lo empaqueta igual.

export const SEED = 20240101;
export const START = '2024-01-01';
export const DAYS = 731; // 2024 es bisiesto: 366 + 365
const DAY0 = Date.UTC(2024, 0, 1);
export const iso = (d: number) => new Date(DAY0 + d * 864e5).toISOString().slice(0, 10);
export const dayOf = (s: string) => Math.round((Date.parse(s + 'T00:00:00Z') - DAY0) / 864e5);
const dateOf = (d: number) => new Date(DAY0 + d * 864e5);

// ---------- Aleatoriedad reproducible ----------
function mulberry32(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
type Rand = () => number;
const poisson = (r: Rand, l: number) => {
  if (l <= 0) return 0;
  if (l > 40) return Math.max(0, Math.round(l + Math.sqrt(l) * gauss(r)));
  const L = Math.exp(-l);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= r();
  } while (p > L);
  return k - 1;
};
function gauss(r: Rand) {
  const u = Math.max(1e-9, r());
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r());
}
const binom = (r: Rand, n: number, p: number) => {
  if (n <= 0 || p <= 0) return 0;
  if (n < 60) {
    let k = 0;
    for (let i = 0; i < n; i++) if (r() < p) k++;
    return k;
  }
  const m = n * p;
  return Math.min(n, Math.max(0, Math.round(m + Math.sqrt(m * (1 - p)) * gauss(r))));
};
const pickW = (r: Rand, w: ArrayLike<number>, total?: number) => {
  let t = total ?? 0;
  if (total === undefined) for (let i = 0; i < w.length; i++) t += w[i];
  let x = r() * t;
  for (let i = 0; i < w.length; i++) {
    x -= w[i];
    if (x <= 0) return i;
  }
  return w.length - 1;
};
const r2 = (x: number) => Math.round(x * 100) / 100;
// Coste en destino = coste de fábrica × 1,12 (transporte, aranceles y manipulación).
export const LANDED = 1.12;

// ---------- Catálogo ----------
export const CATS = ['Outerwear', 'Knitwear', 'Shirts', 'T-shirts', 'Trousers', 'Denim', 'Footwear', 'Accessories'] as const;
export type Cat = (typeof CATS)[number];
export const COLLS = ['Essentials', 'SS24', 'AW24', 'SS25', 'AW25'] as const;
export type Coll = (typeof COLLS)[number];
export const COLL_INFO: Record<Coll, { season: string; launch: string; end: string | null; label: string }> = {
  Essentials: { season: 'Permanente', launch: '2024-01-01', end: null, label: 'Essentials (colección permanente)' },
  SS24: { season: 'Primavera-Verano', launch: '2024-02-19', end: '2024-08-31', label: 'Primavera-Verano 2024' },
  AW24: { season: 'Otoño-Invierno', launch: '2024-09-02', end: '2025-02-28', label: 'Otoño-Invierno 2024' },
  SS25: { season: 'Primavera-Verano', launch: '2025-02-17', end: '2025-08-31', label: 'Primavera-Verano 2025' },
  AW25: { season: 'Otoño-Invierno', launch: '2025-09-01', end: '2026-02-28', label: 'Otoño-Invierno 2025' },
};
export const COLORS: Record<string, string> = {
  Black: '#1b1b1b', Charcoal: '#3c3d3f', Navy: '#1f2a44', Ecru: '#e6dfcf', White: '#f4f3ef', Stone: '#c9bfae', Camel: '#b08a5c',
  Olive: '#5d6247', Sage: '#9aa58c', Chocolate: '#4a3428', Indigo: '#26344f', 'Washed Black': '#3a3a3c', 'Light Blue': '#9db3cc',
  'Mid Blue': '#5d7898', 'Grey Melange': '#9c9c9a', Rust: '#a9502b', Sand: '#cdb995', 'Blue Stripe': '#8ea4c2', 'Brown Check': '#6a5442',
  'Charcoal Check': '#4b4c4e', Grey: '#8d8d8b',
};
// Peso de cada color en la demanda (la compra se reparte a partes iguales: de ahí salen desajustes de color).
const COLOR_DEMAND: Record<string, number> = {
  Black: 1.35, Navy: 1.2, Charcoal: 1.05, Ecru: 1.0, White: 1.1, Stone: 0.85, Camel: 0.95, Olive: 0.8, Sage: 0.9, Chocolate: 0.9,
  Indigo: 1.15, 'Washed Black': 0.95, 'Light Blue': 0.9, 'Mid Blue': 0.8, 'Grey Melange': 0.95, Rust: 0.75, Sand: 0.7, 'Blue Stripe': 0.85,
  'Brown Check': 0.8, 'Charcoal Check': 0.9, Grey: 0.85,
};
const SIZES: Record<'top' | 'bottom' | 'shoe' | 'one', { s: string[]; plan: number[]; demand: number[] }> = {
  top: { s: ['XS', 'S', 'M', 'L', 'XL'], plan: [0.07, 0.22, 0.36, 0.25, 0.1], demand: [0.045, 0.19, 0.33, 0.29, 0.145] },
  bottom: { s: ['28', '30', '32', '34', '36'], plan: [0.08, 0.23, 0.35, 0.24, 0.1], demand: [0.06, 0.2, 0.33, 0.27, 0.14] },
  shoe: { s: ['40', '41', '42', '43', '44', '45'], plan: [0.08, 0.16, 0.26, 0.26, 0.16, 0.08], demand: [0.06, 0.14, 0.25, 0.27, 0.18, 0.1] },
  one: { s: ['U'], plan: [1], demand: [1] },
};
const sizeKind = (c: Cat) => (c === 'Trousers' || c === 'Denim' ? 'bottom' : c === 'Footwear' ? 'shoe' : c === 'Accessories' ? 'one' : 'top');

// Opciones: buy = cobertura de la compra inicial frente a la demanda prevista; rp = punto de pedido (solo Essentials);
// ret = multiplicador de devoluciones; g25 = demanda relativa en 2025; md = rebaja por exceso de stock [desde, %].
type Opt = { buy?: number; rp?: number; ret?: number; g25?: number; md?: [string, number] };
type Def = [string, Cat, Coll, string, string, string, number, number, string, number, Opt?];
// [nombre, categoría, colección, silueta, material, tema, PVP sin IVA, coste/PVP, colores, popularidad, opciones]
const DEFS: Def[] = [
  // Essentials
  ['Relaxed Wool Overcoat', 'Outerwear', 'Essentials', 'Relaxed', 'Wool', 'Quiet essentials', 290, 0.33, 'Charcoal|Camel', 0.55, { g25: 1.05 }],
  ['Cotton Chore Jacket', 'Outerwear', 'Essentials', 'Boxy', 'Cotton', 'Workwear', 149, 0.31, 'Navy|Ecru', 0.6],
  ['Merino Crew Neck', 'Knitwear', 'Essentials', 'Regular', 'Merino', 'Quiet essentials', 89, 0.3, 'Navy|Grey Melange|Ecru', 1.6, { rp: 0.55 }],
  ['Lambswool Cardigan', 'Knitwear', 'Essentials', 'Relaxed', 'Wool', 'Heritage knit', 129, 0.32, 'Charcoal|Chocolate', 0.55],
  ['Oxford Button-Down Shirt', 'Shirts', 'Essentials', 'Regular', 'Cotton', 'Quiet essentials', 79, 0.29, 'White|Light Blue', 1.15],
  ['Poplin Overshirt', 'Shirts', 'Essentials', 'Boxy', 'Cotton', 'Workwear', 89, 0.3, 'Stone|Black', 0.7],
  ['Heavyweight Tee', 'T-shirts', 'Essentials', 'Boxy', 'Organic cotton', 'Quiet essentials', 39, 0.27, 'White|Black|Ecru|Navy', 2.3, { rp: 1.2 }],
  ['Fine Jersey Tee', 'T-shirts', 'Essentials', 'Regular', 'Organic cotton', 'Quiet essentials', 35, 0.27, 'White|Grey Melange|Black', 1.7],
  ['Long Sleeve Tee', 'T-shirts', 'Essentials', 'Regular', 'Organic cotton', 'Quiet essentials', 45, 0.28, 'Ecru|Navy', 0.8],
  ['Pleated Wool Trousers', 'Trousers', 'Essentials', 'Relaxed', 'Wool', 'Relaxed tailoring', 129, 0.33, 'Charcoal|Navy', 0.75, { g25: 1.12 }],
  ['Cotton Twill Chinos', 'Trousers', 'Essentials', 'Straight', 'Cotton', 'Quiet essentials', 89, 0.3, 'Stone|Navy|Olive', 1.15],
  ['Drawstring Trousers', 'Trousers', 'Essentials', 'Relaxed', 'Cotton', 'Relaxed tailoring', 85, 0.3, 'Black|Ecru', 0.7, { g25: 1.15 }],
  ['Straight Rigid Jean', 'Denim', 'Essentials', 'Straight', 'Denim', 'Workwear', 99, 0.31, 'Indigo|Washed Black', 1.05, { g25: 0.88 }],
  ['Tapered Jean', 'Denim', 'Essentials', 'Tapered', 'Denim', 'Quiet essentials', 99, 0.31, 'Indigo|Mid Blue', 0.8, { g25: 0.72 }],
  ['Leather Sneaker', 'Footwear', 'Essentials', 'Low profile', 'Leather', 'Quiet essentials', 169, 0.36, 'White|Black', 0.8],
  ['Leather Derby', 'Footwear', 'Essentials', 'Classic', 'Leather', 'Relaxed tailoring', 189, 0.37, 'Black|Chocolate', 0.45],
  ['Leather Belt', 'Accessories', 'Essentials', 'One size', 'Leather', 'Quiet essentials', 59, 0.3, 'Black|Chocolate', 0.6],
  ['Wool Scarf', 'Accessories', 'Essentials', 'One size', 'Wool', 'Heritage knit', 69, 0.31, 'Charcoal|Camel|Rust', 0.55],
  ['Canvas Tote', 'Accessories', 'Essentials', 'One size', 'Cotton canvas', 'Workwear', 39, 0.26, 'Ecru|Black', 0.7],
  ['Merino Beanie', 'Accessories', 'Essentials', 'One size', 'Merino', 'Heritage knit', 39, 0.27, 'Charcoal|Navy|Rust', 0.65],
  ['Cotton Socks 3-Pack', 'Accessories', 'Essentials', 'One size', 'Cotton', 'Quiet essentials', 25, 0.25, 'Black|Grey Melange', 1.0],
  ['Leather Card Holder', 'Accessories', 'Essentials', 'One size', 'Leather', 'Quiet essentials', 45, 0.29, 'Black|Chocolate', 0.45],
  // Primavera-Verano 2024
  ['Linen Camp Collar Shirt', 'Shirts', 'SS24', 'Relaxed', 'Linen', 'Summer linen', 89, 0.31, 'Ecru|Sage', 1.15, { buy: 1.0 }],
  ['Linen Blend Blazer', 'Outerwear', 'SS24', 'Relaxed', 'Linen', 'Relaxed tailoring', 219, 0.35, 'Stone', 0.45, { buy: 1.25 }],
  ['Pique Polo', 'T-shirts', 'SS24', 'Regular', 'Cotton', 'Quiet essentials', 69, 0.29, 'Navy|Ecru', 0.9, { buy: 1.05 }],
  ['Striped Boxy Tee', 'T-shirts', 'SS24', 'Boxy', 'Organic cotton', 'Summer linen', 45, 0.28, 'Ecru|Navy', 0.85, { buy: 1.1 }],
  ['Linen Drawstring Trousers', 'Trousers', 'SS24', 'Wide', 'Linen', 'Summer linen', 99, 0.32, 'Ecru|Black', 0.9, { buy: 0.95 }],
  ['Wide Cotton Chino', 'Trousers', 'SS24', 'Wide', 'Cotton', 'Relaxed tailoring', 95, 0.31, 'Stone|Olive', 0.7, { buy: 1.1 }],
  ['Light Wash Straight Jean', 'Denim', 'SS24', 'Straight', 'Denim', 'Workwear', 99, 0.31, 'Light Blue', 0.6, { buy: 1.15 }],
  ['Suede Loafer', 'Footwear', 'SS24', 'Classic', 'Suede', 'Relaxed tailoring', 179, 0.37, 'Chocolate|Sand', 0.4, { buy: 1.3 }],
  ['Canvas Sneaker', 'Footwear', 'SS24', 'Low profile', 'Cotton canvas', 'Quiet essentials', 99, 0.34, 'Ecru|Black', 0.55, { buy: 1.05 }],
  ['Cotton Bucket Hat', 'Accessories', 'SS24', 'One size', 'Cotton', 'Workwear', 39, 0.27, 'Ecru|Olive', 0.5, { buy: 1.2 }],
  // Otoño-Invierno 2024
  ['Technical Parka', 'Outerwear', 'AW24', 'Relaxed', 'Technical nylon', 'Technical', 349, 0.34, 'Black|Olive', 1.0, { buy: 0.55 }],
  ['Quilted Liner Jacket', 'Outerwear', 'AW24', 'Regular', 'Technical nylon', 'Technical', 179, 0.33, 'Black|Navy', 0.75, { buy: 0.95 }],
  ['Double-Face Wool Coat', 'Outerwear', 'AW24', 'Oversized', 'Wool', 'Relaxed tailoring', 390, 0.35, 'Camel|Charcoal', 0.4, { buy: 1.35 }],
  ['Chunky Rib Sweater', 'Knitwear', 'AW24', 'Oversized', 'Wool', 'Heritage knit', 149, 0.33, 'Ecru|Chocolate', 0.8, { buy: 1.0 }],
  ['Cashmere Blend Knit Polo', 'Knitwear', 'AW24', 'Regular', 'Cashmere blend', 'Quiet essentials', 169, 0.36, 'Navy|Camel', 0.6, { buy: 1.1 }],
  ['Flannel Overshirt', 'Shirts', 'AW24', 'Relaxed', 'Cotton flannel', 'Workwear', 109, 0.32, 'Charcoal Check|Brown Check', 0.75, { buy: 1.0 }],
  ['Corduroy Trousers', 'Trousers', 'AW24', 'Wide', 'Cotton corduroy', 'Workwear', 109, 0.32, 'Chocolate|Ecru', 0.65, { buy: 1.15 }],
  ['Selvedge Straight Jean', 'Denim', 'AW24', 'Straight', 'Denim', 'Workwear', 129, 0.34, 'Indigo', 0.55, { buy: 1.1 }],
  ['Suede Chelsea Boot', 'Footwear', 'AW24', 'Classic', 'Suede', 'Relaxed tailoring', 229, 0.38, 'Chocolate|Black', 0.45, { buy: 2.3, md: ['2024-12-01', 0.25] }],
  ['Lug Sole Derby', 'Footwear', 'AW24', 'Chunky', 'Leather', 'Workwear', 209, 0.38, 'Black', 0.35, { buy: 2.1, md: ['2024-12-01', 0.25] }],
  ['Leather Gloves', 'Accessories', 'AW24', 'One size', 'Leather', 'Heritage knit', 69, 0.3, 'Black|Chocolate', 0.5, { buy: 1.1 }],
  // Primavera-Verano 2025
  ['Seersucker Shirt', 'Shirts', 'SS25', 'Relaxed', 'Cotton', 'Summer linen', 89, 0.31, 'Blue Stripe|Ecru', 0.8, { buy: 1.0 }],
  ['Linen Overshirt', 'Shirts', 'SS25', 'Boxy', 'Linen', 'Summer linen', 109, 0.32, 'Sage|Ecru|Black', 1.25, { buy: 0.8 }],
  ['Knitted Cotton Polo', 'Knitwear', 'SS25', 'Regular', 'Cotton', 'Quiet essentials', 89, 0.31, 'Ecru|Navy|Rust', 0.9, { buy: 1.0 }],
  ['Boxy Pocket Tee', 'T-shirts', 'SS25', 'Boxy', 'Organic cotton', 'Quiet essentials', 39, 0.27, 'Sage|Ecru|Rust', 1.0, { buy: 1.15 }],
  ['Pleated Linen Trousers', 'Trousers', 'SS25', 'Wide', 'Linen', 'Relaxed tailoring', 119, 0.33, 'Ecru|Charcoal', 0.95, { buy: 0.9 }],
  ['Wide Leg Jean', 'Denim', 'SS25', 'Wide', 'Denim', 'Workwear', 109, 0.32, 'Light Blue|Indigo', 0.85, { buy: 1.2, ret: 2.0 }],
  ['Carpenter Jean', 'Denim', 'SS25', 'Relaxed', 'Denim', 'Workwear', 115, 0.33, 'Ecru|Indigo', 0.55, { buy: 1.1, ret: 1.25 }],
  ['Unstructured Cotton Blazer', 'Outerwear', 'SS25', 'Relaxed', 'Cotton', 'Relaxed tailoring', 199, 0.34, 'Navy|Stone', 0.55, { buy: 1.05 }],
  ['Lightweight Technical Jacket', 'Outerwear', 'SS25', 'Regular', 'Technical nylon', 'Technical', 189, 0.33, 'Black|Sage', 0.85, { buy: 0.85 }],
  ['Leather Sandal', 'Footwear', 'SS25', 'Flat', 'Leather', 'Summer linen', 129, 0.37, 'Chocolate|Black', 0.3, { buy: 1.9, md: ['2025-06-15', 0.2] }],
  ['Woven Leather Belt', 'Accessories', 'SS25', 'One size', 'Leather', 'Summer linen', 65, 0.3, 'Chocolate', 0.4, { buy: 1.1 }],
  // Otoño-Invierno 2025
  ['Insulated Technical Parka', 'Outerwear', 'AW25', 'Relaxed', 'Technical nylon', 'Technical', 369, 0.34, 'Black|Olive|Navy', 1.25, { buy: 1.05 }],
  ['Wool Blend Bomber', 'Outerwear', 'AW25', 'Boxy', 'Wool', 'Relaxed tailoring', 249, 0.34, 'Charcoal|Chocolate', 0.6, { buy: 1.15 }],
  ['Shetland Crew Neck', 'Knitwear', 'AW25', 'Regular', 'Wool', 'Heritage knit', 119, 0.32, 'Rust|Navy|Grey Melange', 0.9, { buy: 1.0 }],
  ['Cashmere Blend Cardigan', 'Knitwear', 'AW25', 'Relaxed', 'Cashmere blend', 'Quiet essentials', 189, 0.36, 'Charcoal|Camel', 0.55, { buy: 1.1 }],
  ['Brushed Flannel Shirt', 'Shirts', 'AW25', 'Relaxed', 'Cotton flannel', 'Workwear', 99, 0.32, 'Grey|Olive', 0.7, { buy: 1.05 }],
  ['Wool Wide Trousers', 'Trousers', 'AW25', 'Wide', 'Wool', 'Relaxed tailoring', 139, 0.33, 'Charcoal|Chocolate', 0.75, { buy: 1.0 }],
  ['Black Rinse Straight Jean', 'Denim', 'AW25', 'Straight', 'Denim', 'Quiet essentials', 109, 0.32, 'Black', 0.5, { buy: 1.1 }],
  ['Shearling-Lined Boot', 'Footwear', 'AW25', 'Chunky', 'Suede', 'Heritage knit', 239, 0.38, 'Chocolate', 0.35, { buy: 1.2 }],
  ['Waxed Cotton Cap', 'Accessories', 'AW25', 'One size', 'Waxed cotton', 'Workwear', 45, 0.28, 'Olive|Black', 0.5, { buy: 1.05 }],
  ['Cashmere Blend Scarf', 'Accessories', 'AW25', 'One size', 'Cashmere blend', 'Quiet essentials', 99, 0.33, 'Camel|Rust|Grey', 0.55, { buy: 1.1 }],
];
const CAT_CODE: Record<Cat, string> = { Outerwear: 'OW', Knitwear: 'KN', Shirts: 'SH', 'T-shirts': 'TS', Trousers: 'TR', Denim: 'DN', Footwear: 'FW', Accessories: 'AC' };
const COLOR_CODE = (c: string) => c.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() + (c.includes(' ') ? c.split(' ')[1][0].toUpperCase() : '');

// Estacionalidad de la demanda por categoría (ene → dic).
const CAT_SEASON: Record<Cat, number[]> = {
  Outerwear: [1.25, 0.9, 0.6, 0.4, 0.25, 0.15, 0.15, 0.3, 0.75, 1.2, 1.45, 1.5],
  Knitwear: [1.2, 0.95, 0.7, 0.5, 0.35, 0.25, 0.25, 0.4, 0.8, 1.15, 1.35, 1.5],
  Shirts: [0.9, 0.9, 1, 1.05, 1.1, 1.1, 1, 0.85, 1, 1, 0.95, 1],
  'T-shirts': [0.7, 0.7, 0.9, 1.1, 1.3, 1.45, 1.4, 1.2, 0.95, 0.8, 0.75, 0.8],
  Trousers: [1, 0.95, 1, 1, 1, 0.95, 0.9, 0.85, 1.05, 1.05, 1, 1],
  Denim: [1, 0.95, 1, 1, 0.95, 0.9, 0.85, 0.85, 1.1, 1.1, 1, 1],
  Footwear: [0.95, 0.85, 1, 1.05, 1.05, 1, 0.9, 0.8, 1.05, 1.1, 1.05, 1.1],
  Accessories: [0.9, 0.75, 0.8, 0.8, 0.85, 0.9, 0.85, 0.8, 0.9, 1, 1.2, 1.8],
};
const RET_CAT: Record<Cat, number> = { Outerwear: 1, Knitwear: 0.9, Shirts: 1, 'T-shirts': 0.75, Trousers: 1.2, Denim: 1.3, Footwear: 1.15, Accessories: 0.4 };

export type Product = {
  id: number; sku: string; name: string; cat: Cat; coll: Coll; season: string; sil: string; mat: string; trend: string;
  price: number; cost: number; launch: number; end: number | null; colors: string[]; pop: number; opt: Opt;
};
export type Variant = { id: number; sku: string; p: number; color: string; size: string; plan: number; dem: number };
export const PRODUCTS: Product[] = [];
export const VARIANTS: Variant[] = [];
{
  const n: Record<string, number> = {};
  DEFS.forEach(([name, cat, coll, sil, mat, trend, price, cr, cols, pop, opt], i) => {
    n[cat] = (n[cat] ?? 0) + 1;
    const info = COLL_INFO[coll];
    const p: Product = {
      id: i + 1, sku: `LS-${CAT_CODE[cat]}-${String(n[cat]).padStart(3, '0')}`, name, cat, coll, season: info.season, sil, mat, trend,
      price, cost: r2(price * cr * LANDED), launch: dayOf(info.launch), end: info.end ? dayOf(info.end) : null, colors: cols.split('|'), pop, opt: opt ?? {},
    };
    PRODUCTS.push(p);
    const sz = SIZES[sizeKind(cat)];
    const cw = p.colors.map((c) => COLOR_DEMAND[c] ?? 1);
    const cwt = cw.reduce((a, b) => a + b, 0);
    p.colors.forEach((c, ci) =>
      sz.s.forEach((s, si) =>
        VARIANTS.push({ id: VARIANTS.length + 1, sku: `${p.sku}-${COLOR_CODE(c)}-${s}`, p: p.id, color: c, size: s, plan: sz.plan[si] / p.colors.length, dem: (sz.demand[si] * cw[ci]) / cwt }),
      ),
    );
  });
}
const VAR_BY_P: number[][] = PRODUCTS.map((p) => VARIANTS.filter((v) => v.p === p.id).map((v) => v.id - 1));

// ---------- Calendario comercial ----------
const inRange = (d: number, a: string, b: string) => d >= dayOf(a) && d <= dayOf(b);
export type Ev = { winter: number; summer: number; bf: boolean; xmas: boolean; priv: boolean; launch: Coll | null; incident: boolean; tees: boolean };
export function events(d: number): Ev {
  const t = dateOf(d);
  const y = t.getUTCFullYear();
  const m = t.getUTCMonth();
  const dd = t.getUTCDate();
  // Rebajas de invierno: 7 ene – 28 feb (30 % → 40 % desde el 1 feb → 50 % desde el 15 feb).
  const winter = m === 0 && dd >= 7 ? 0.3 : m === 1 && dd <= 28 ? (dd >= 15 ? 0.5 : 0.4) : 0;
  // Rebajas de verano: julio 30 %, agosto 50 %.
  const summer = m === 6 ? 0.3 : m === 7 ? 0.5 : 0;
  const bf = inRange(d, '2024-11-29', '2024-12-02') || inRange(d, '2025-11-28', '2025-12-01');
  const xmas = m === 11 && dd >= 3 && dd <= 24;
  const priv = inRange(d, '2024-06-20', '2024-06-23') || inRange(d, '2025-06-19', '2025-06-22');
  let launch: Coll | null = null;
  for (const c of ['SS24', 'AW24', 'SS25', 'AW25'] as Coll[]) if (d >= dayOf(COLL_INFO[c].launch) && d < dayOf(COLL_INFO[c].launch) + 14) launch = c;
  // Incidencia del checkout (simulada): 4–24 ago 2025 baja la finalización de compra online.
  const incident = inRange(d, '2025-08-04', '2025-08-24');
  // 2025: «fin de semana camisetas» −25 % en todas las camisetas, sábados y domingos fuera de rebajas, en ambos canales.
  const tees = y === 2025 && (t.getUTCDay() === 6 || t.getUTCDay() === 0) && !winter && !summer;
  return { winter, summer, bf, xmas, priv, launch, incident, tees };
}
export const EVENT_NAME = (e: Ev) =>
  e.bf ? 'black_friday' : e.priv ? 'private_sale' : e.winter ? 'winter_sale' : e.summer ? 'summer_sale' : e.xmas ? 'christmas' : e.launch ? `launch_${e.launch}` : '';

const MONTH_MULT = [1.1, 0.72, 0.85, 0.92, 0.95, 0.92, 1.05, 0.68, 0.98, 1.05, 1.15, 1.45];
const WD_STORE = [0.9, 0.75, 0.8, 0.85, 0.95, 1.15, 1.6]; // dom, lun, …, sáb
const WD_ONLINE = [1.2, 1.15, 1.0, 0.95, 0.9, 0.85, 0.9];
function volume(d: number, ch: 'store' | 'online') {
  const t = dateOf(d);
  const e = events(d);
  const y25 = t.getUTCFullYear() === 2025;
  let v = MONTH_MULT[t.getUTCMonth()] * (ch === 'store' ? WD_STORE : WD_ONLINE)[t.getUTCDay()];
  if (e.winter) v *= t.getUTCMonth() === 0 && t.getUTCDate() < 28 ? 1.35 : 1.08;
  if (e.summer) v *= t.getUTCMonth() === 6 ? 1.25 : 1.05;
  if (e.bf) v *= ch === 'store' ? 1.9 : 2.8;
  if (e.xmas) v *= ch === 'store' ? 1.45 : 1.25;
  if (e.launch) v *= 1.12;
  return v * (y25 ? (ch === 'store' ? 1.05 : 1.12) : 1);
}

// Peso de un producto en la cesta un día dado (sin stock: eso se resuelve al elegir la variante).
function discountFor(p: Product, d: number, e: Ev): number {
  let x = 0;
  const y = dateOf(d).getUTCFullYear();
  if (e.winter && p.season === 'Otoño-Invierno' && p.end !== null && d <= p.end) x = e.winter;
  if (e.winter && y === 2025 && p.coll === 'Essentials' && (p.cat === 'Outerwear' || p.cat === 'Knitwear')) x = Math.max(x, 0.2);
  if (e.summer && p.season === 'Primavera-Verano' && p.end !== null && d <= p.end) x = e.summer;
  if (e.bf) x = Math.max(x, y === 2025 ? 0.25 : 0.2);
  if (p.opt.md && d >= dayOf(p.opt.md[0])) x = Math.max(x, p.opt.md[1]);
  if (e.tees && p.cat === 'T-shirts') x = Math.max(x, 0.25);
  return x;
}
function lifecycle(p: Product, d: number) {
  if (d < p.launch || (p.end !== null && d > p.end)) return 0;
  if (p.coll === 'Essentials') return 1;
  const age = d - p.launch;
  const ramp = Math.min(1, 0.45 + age / 12);
  const decay = age > 75 ? Math.max(0.35, 1 - (age - 75) / 130) : 1;
  return ramp * decay;
}
function weight(p: Product, d: number, e: Ev, disc: number, planning = false) {
  const t = dateOf(d);
  let w = p.pop * CAT_SEASON[p.cat][t.getUTCMonth()] * lifecycle(p, d);
  if (!w) return 0;
  if (t.getUTCFullYear() === 2025) w *= p.opt.g25 ?? 1;
  if (e.launch === p.coll) w *= 1.6;
  if (e.xmas) w *= p.cat === 'Accessories' ? 1.8 : p.cat === 'Knitwear' ? 1.3 : 1;
  if (!planning && disc) w *= 1 + 2.2 * disc;
  return w;
}

// ---------- Campañas de marketing ----------
export type Channel = 'Meta Ads' | 'Google Ads' | 'TikTok Ads' | 'Email' | 'Influencer' | 'Orgánico';
export type Source = 'meta' | 'google' | 'tiktok' | 'email' | 'influencer' | 'organic' | 'direct';
export const SOURCES: Source[] = ['meta', 'google', 'tiktok', 'email', 'influencer', 'organic', 'direct'];
type CampDef = {
  code: string; name: string; channel: Channel; source: Source; objective: string; start: string; end: string; budget: number;
  cpm?: number; cpc?: number; ctr: number; cr: number; newShare: number; freq?: number;
};
const CAMPS: CampDef[] = [
  { code: 'META-PROS-24', name: 'Prospección always-on 2024', channel: 'Meta Ads', source: 'meta', objective: 'Captación', start: '2024-01-08', end: '2024-12-31', budget: 30000, cpm: 7.5, ctr: 0.0105, cr: 0.0085, newShare: 0.85, freq: 2.9 },
  { code: 'META-RET-24', name: 'Retargeting 2024', channel: 'Meta Ads', source: 'meta', objective: 'Conversión', start: '2024-01-08', end: '2024-12-31', budget: 9000, cpm: 11, ctr: 0.018, cr: 0.032, newShare: 0.3, freq: 5.5 },
  { code: 'META-BF-24', name: 'Black Friday 2024', channel: 'Meta Ads', source: 'meta', objective: 'Conversión', start: '2024-11-22', end: '2024-12-02', budget: 4500, cpm: 12, ctr: 0.014, cr: 0.022, newShare: 0.55, freq: 3.4 },
  { code: 'META-PROS-25', name: 'Prospección always-on 2025', channel: 'Meta Ads', source: 'meta', objective: 'Captación', start: '2025-01-06', end: '2025-12-31', budget: 36000, cpm: 8, ctr: 0.0105, cr: 0.0082, newShare: 0.85, freq: 3.0 },
  { code: 'META-RET-25', name: 'Retargeting 2025', channel: 'Meta Ads', source: 'meta', objective: 'Conversión', start: '2025-01-06', end: '2025-12-31', budget: 11000, cpm: 11.5, ctr: 0.018, cr: 0.031, newShare: 0.3, freq: 5.8 },
  { code: 'META-BF-25', name: 'Black Friday 2025', channel: 'Meta Ads', source: 'meta', objective: 'Conversión', start: '2025-11-21', end: '2025-12-01', budget: 5500, cpm: 12.5, ctr: 0.014, cr: 0.021, newShare: 0.55, freq: 3.5 },
  { code: 'GADS-BRAND-24', name: 'Búsqueda de marca 2024', channel: 'Google Ads', source: 'google', objective: 'Conversión', start: '2024-01-08', end: '2024-12-31', budget: 6000, cpc: 0.35, ctr: 0.12, cr: 0.045, newShare: 0.45 },
  { code: 'GADS-GEN-24', name: 'Búsqueda genérica 2024', channel: 'Google Ads', source: 'google', objective: 'Captación', start: '2024-01-08', end: '2024-12-31', budget: 14000, cpc: 0.85, ctr: 0.035, cr: 0.0125, newShare: 0.85 },
  { code: 'GADS-BRAND-25', name: 'Búsqueda de marca 2025', channel: 'Google Ads', source: 'google', objective: 'Conversión', start: '2025-01-06', end: '2025-12-31', budget: 7000, cpc: 0.36, ctr: 0.12, cr: 0.045, newShare: 0.45 },
  { code: 'GADS-GEN-25', name: 'Búsqueda genérica 2025', channel: 'Google Ads', source: 'google', objective: 'Captación', start: '2025-01-06', end: '2025-12-31', budget: 16000, cpc: 0.9, ctr: 0.034, cr: 0.012, newShare: 0.85 },
  { code: 'GADS-SHOP-25', name: 'Shopping 2025', channel: 'Google Ads', source: 'google', objective: 'Conversión', start: '2025-03-03', end: '2025-12-31', budget: 12000, cpc: 0.6, ctr: 0.012, cr: 0.016, newShare: 0.75 },
  { code: 'TT-SS25', name: 'Lanzamiento SS25 en TikTok', channel: 'TikTok Ads', source: 'tiktok', objective: 'Captación', start: '2025-02-17', end: '2025-05-31', budget: 12000, cpm: 4.5, ctr: 0.016, cr: 0.0022, newShare: 0.95, freq: 2.2 },
  { code: 'TT-AW25', name: 'Lanzamiento AW25 en TikTok', channel: 'TikTok Ads', source: 'tiktok', objective: 'Captación', start: '2025-09-01', end: '2025-11-30', budget: 14000, cpm: 5, ctr: 0.015, cr: 0.0024, newShare: 0.95, freq: 2.3 },
  { code: 'INF-AW24', name: 'Creadores Madrid AW24', channel: 'Influencer', source: 'influencer', objective: 'Notoriedad', start: '2024-09-10', end: '2024-10-20', budget: 18000, cpm: 30, ctr: 0.006, cr: 0.006, newShare: 0.9, freq: 1.6 },
  { code: 'INF-SS25', name: 'Linen Edit SS25', channel: 'Influencer', source: 'influencer', objective: 'Conversión', start: '2025-04-01', end: '2025-05-15', budget: 9000, cpm: 20, ctr: 0.009, cr: 0.0125, newShare: 0.85, freq: 1.5 },
  { code: 'INF-AW25', name: 'Técnico urbano AW25', channel: 'Influencer', source: 'influencer', objective: 'Conversión', start: '2025-09-15', end: '2025-10-31', budget: 9500, cpm: 21, ctr: 0.008, cr: 0.011, newShare: 0.85, freq: 1.5 },
  { code: 'EMAIL-24', name: 'Newsletter y automatizaciones 2024', channel: 'Email', source: 'email', objective: 'Recurrencia', start: '2024-01-01', end: '2024-12-31', budget: 4200, ctr: 0, cr: 0, newShare: 0.05 },
  { code: 'EMAIL-25', name: 'Newsletter y automatizaciones 2025', channel: 'Email', source: 'email', objective: 'Recurrencia', start: '2025-01-01', end: '2025-12-31', budget: 4800, ctr: 0, cr: 0, newShare: 0.05 },
  { code: 'ORG', name: 'Orgánico: SEO y redes sociales propias', channel: 'Orgánico', source: 'organic', objective: 'Notoriedad', start: '2024-01-01', end: '2025-12-31', budget: 0, ctr: 0, cr: 0, newShare: 0.6 },
];
export type Campaign = CampDef & { id: number; reach: number | null };

// ---------- Tablas resultantes ----------
export type OrderRow = { id: number; day: number; ch: 1 | 2; cust: number; src: Source | 'store'; camp: number; first: boolean };
export type ItemRow = { id: number; o: number; v: number; q: number; price: number; disc: number; net: number; cost: number };
export type ReturnRow = { id: number; item: number; o: number; day: number; q: number; refund: number; reason: string; restock: boolean };
export type CustomerRow = { id: number; signup: number; acq: Source | 'store'; acqCamp: number; city: string; age: string; optin: boolean };
export type MoveRow = { id: number; day: number; v: number; type: 'opening' | 'receipt' | 'sale' | 'return'; q: number; ref: string };
export type SnapRow = { day: number; v: number; onHand: number; value: number; stockoutDays: number; lost: number };
export type SpendRow = { camp: number; day: number; spend: number; impr: number; clicks: number };
export type TrafficRow = { day: number; src: Source; sessions: number; views: number; atc: number; checkout: number; purchases: number };
export type Dataset = {
  products: Product[]; variants: Variant[]; customers: CustomerRow[]; orders: OrderRow[]; items: ItemRow[]; returns: ReturnRow[];
  moves: MoveRow[]; snaps: SnapRow[]; campaigns: Campaign[]; spend: SpendRow[]; traffic: TrafficRow[];
};

const CITIES: [string, number][] = [['Madrid', 0.46], ['Barcelona', 0.12], ['Valencia', 0.07], ['Sevilla', 0.05], ['Bilbao', 0.04], ['Málaga', 0.04], ['Zaragoza', 0.03], ['Otras', 0.19]];
const AGES: [string, number][] = [['20-24', 0.14], ['25-29', 0.27], ['30-34', 0.28], ['35-40', 0.23], ['41+', 0.08]];
const REPEAT: Record<Source | 'store', number> = { store: 0.42, organic: 0.4, direct: 0.4, google: 0.36, meta: 0.28, influencer: 0.22, tiktok: 0.12, email: 0.45 };
const RET_REASONS = { fit: ['Talla pequeña', 'Talla grande', 'Patrón / ajuste'], other: ['Calidad', 'Color distinto al esperado', 'Ya no lo quiere'] };

export function generate(seed = SEED): Dataset {
  const r = mulberry32(seed);
  const P = PRODUCTS;
  const V = VARIANTS;
  const nV = V.length;
  const campaigns: Campaign[] = CAMPS.map((c, i) => ({ ...c, id: i + 1, reach: null }));

  const onHand = new Int32Array(nV);
  const onOrder = new Int32Array(nV);
  const arrivals: Map<number, [number, number, string][]> = new Map(); // día → [variante, uds, ref]
  const restocks: Map<number, [number, number, string][]> = new Map();
  const moves: MoveRow[] = [];
  const mv = (day: number, v: number, type: MoveRow['type'], q: number, ref: string) => moves.push({ id: moves.length + 1, day, v: v + 1, type, q, ref });
  const sched = (m: typeof arrivals, d: number, x: [number, number, string]) => (m.get(d) ?? m.set(d, []).get(d)!).push(x);
  // --- Plan de compra (lo que haría el equipo de producto con una previsión imperfecta) ---
  const expItems = (d: number) => 13 * volume(d, 'store') * 1.9 + 21 * volume(d, 'online') * 1.55;
  const shareCache = new Map<number, Float64Array>();
  const shares = (d: number) => {
    let s = shareCache.get(d);
    if (s) return s;
    const e = events(d);
    s = new Float64Array(P.length);
    let t = 0;
    P.forEach((p, i) => (t += s![i] = weight(p, d, e, 0, true)));
    if (t) for (let i = 0; i < s.length; i++) s[i] /= t;
    shareCache.set(d, s);
    return s;
  };
  const expUnits = (pi: number, d0: number, d1: number) => {
    let u = 0;
    for (let d = d0; d <= d1; d++) u += expItems(d) * shares(d)[pi];
    return u;
  };

  let po = 0;
  P.forEach((p, pi) => {
    if (p.coll === 'Essentials') {
      const u = expUnits(pi, 0, 69); // stock inicial a 31-12-2023: 10 semanas de cobertura
      for (const vi of VAR_BY_P[pi]) {
        const q = Math.max(3, Math.round(u * V[vi].plan * 1.1));
        onHand[vi] += q;
        mv(-1, vi, 'opening', q, 'OPEN-2024');
      }
    } else {
      const end = p.end ?? DAYS - 1;
      const u = expUnits(pi, p.launch, end) * (p.opt.buy ?? 1);
      const ref = `PO-${String(++po).padStart(4, '0')}`;
      for (const vi of VAR_BY_P[pi]) sched(arrivals, Math.max(0, p.launch - 3), [vi, Math.max(2, Math.round(u * V[vi].plan)), ref]);
    }
  });

  // --- Estado de clientes ---
  const customers: CustomerRow[] = [];
  type CState = { lam: number; promo: number; pref: 1 | 2; orders: number; next: number };
  const cs: CState[] = [];
  const due: Map<number, number[]> = new Map();
  const onlinePool: number[] = [];
  const newCustomer = (d: number, src: Source | 'store', camp: number, pref: 1 | 2, disc: number) => {
    const id = customers.length + 1;
    const city = CITIES[pickW(r, CITIES.map((c) => (src === 'store' ? (c[0] === 'Madrid' ? 4 : 0.2) : 1) * c[1]))][0];
    customers.push({ id, signup: d, acq: src, acqCamp: camp, city, age: AGES[pickW(r, AGES.map((a) => a[1]))][0], optin: r() < (src === 'email' ? 1 : pref === 2 ? 0.58 : 0.35) });
    cs.push({ lam: REPEAT[src] * (0.75 + 0.5 * r()), promo: Math.min(1, r() * r() + (disc >= 0.2 ? 0.35 : 0)), pref, orders: 0, next: -1 });
    if (pref === 2) onlinePool.push(id - 1);
    return id - 1;
  };
  const nextSaleStart = (d: number) => {
    for (let x = d; x < d + 160; x++) {
      const e = events(x);
      if (e.bf || e.priv || (e.winter && dateOf(x).getUTCDate() === 7) || (e.summer && dateOf(x).getUTCDate() === 1)) return x;
    }
    return -1;
  };
  const afterOrder = (ci: number, d: number, allReturned: boolean) => {
    const c = cs[ci];
    c.orders++;
    const p = Math.min(0.82, c.lam * (1 + 0.28 * (c.orders - 1))) * (allReturned ? 0.5 : 1);
    if (r() >= p) return;
    const mean = 115 / (1 + 0.12 * (c.orders - 1));
    let nd = d + 14 + Math.round(-Math.log(Math.max(1e-6, r())) * mean);
    if (c.promo > 0.55) {
      const s = nextSaleStart(nd - 40);
      if (s > 0 && s < nd + 60) nd = s + Math.floor(r() * 4);
    }
    if (r() < 0.15) c.pref = c.pref === 1 ? 2 : 1;
    c.next = nd;
    if (nd < DAYS) (due.get(nd) ?? due.set(nd, []).get(nd)!).push(ci);
  };

  // --- Bucle diario ---
  const orders: OrderRow[] = [];
  const items: ItemRow[] = [];
  const returns: ReturnRow[] = [];
  const spend: SpendRow[] = [];
  const traffic: TrafficRow[] = [];
  const snaps: SnapRow[] = [];
  const stockoutDays = new Int32Array(nV);
  const lost = new Int32Array(nV);
  const reach = new Float64Array(campaigns.length);
  const snapshot = (day: number) => {
    for (let vi = 0; vi < nV; vi++) {
      const v = V[vi];
      snaps.push({ day, v: vi + 1, onHand: onHand[vi], value: r2(onHand[vi] * P[v.p - 1].cost), stockoutDays: stockoutDays[vi], lost: lost[vi] });
    }
    stockoutDays.fill(0);
    lost.fill(0);
  };

  snapshot(-1); // inventario de apertura (31-12-2023)
  for (let d = 0; d < DAYS; d++) {
    const t = dateOf(d);
    const e = events(d);
    for (const [vi, q, ref] of arrivals.get(d) ?? []) {
      onHand[vi] += q;
      onOrder[vi] = Math.max(0, onOrder[vi] - q);
      mv(d, vi, 'receipt', q, ref);
    }
    for (const [vi, q, ref] of restocks.get(d) ?? []) {
      onHand[vi] += q;
      mv(d, vi, 'return', q, ref);
    }

    // Reposición semanal de Essentials (lunes): punto de pedido con plazo de 28 días ± 4.
    if (t.getUTCDay() === 1) {
      P.forEach((p, pi) => {
        if (p.coll !== 'Essentials') return;
        const rate = expUnits(pi, d, d + 34) / 35;
        let ordered = false;
        let ref = '';
        for (const vi of VAR_BY_P[pi]) {
          const vr = rate * V[vi].plan;
          const rop = vr * 35 * (p.opt.rp ?? 1.25);
          if (onHand[vi] + onOrder[vi] < rop) {
            if (!ordered) ref = `PO-${String(++po).padStart(4, '0')}`;
            ordered = true;
            const q = Math.max(3, Math.ceil(vr * 56));
            onOrder[vi] += q;
            sched(arrivals, d + 24 + Math.floor(r() * 9), [vi, q, ref]);
          }
        }
      });
    }

    const disc = P.map((p) => discountFor(p, d, e));
    const w = P.map((p, i) => weight(p, d, e, disc[i]));
    const wTot = w.reduce((a, b) => a + b, 0);
    // Cliente sensible a promociones en rebajas: prefiere lo rebajado.
    const wPromo = w.map((x, i) => x * (disc[i] ? 1.6 : 1));
    const wPromoTot = wPromo.reduce((a, b) => a + b, 0);

    for (let vi = 0; vi < nV; vi++) if (onHand[vi] === 0 && lifecycle(P[V[vi].p - 1], d) > 0) stockoutDays[vi]++;

    // Construye un pedido; devuelve false si ninguna prenda tenía stock (pedido perdido).
    const place = (ch: 1 | 2, ci: number, src: OrderRow['src'], camp: number, extra: number) => {
      const promo = ci >= 0 && cs[ci].promo > 0.55;
      const n = 1 + Math.min(5, poisson(r, ch === 1 ? 0.9 : 0.55));
      const lines: [number, number, number][] = [];
      for (let k = 0; k < n; k++) {
        const pi = promo ? pickW(r, wPromo, wPromoTot) : pickW(r, w, wTot);
        const vs = VAR_BY_P[pi];
        let vi = vs[pickW(r, vs.map((x) => V[x].dem))];
        if (onHand[vi] <= 0) {
          // 40 %: acepta otro color en su talla si lo hay; si no, demanda perdida.
          const alt = vs.filter((x) => V[x].size === V[vi].size && onHand[x] > 0);
          if (alt.length && r() < 0.4) vi = alt[Math.floor(r() * alt.length)];
          else {
            lost[vi]++;
            continue;
          }
        }
        const q = (P[pi].cat === 'T-shirts' || P[pi].sku === 'LS-AC-005') && r() < 0.1 && onHand[vi] >= 2 ? 2 : 1;
        onHand[vi] -= q;
        let dx = disc[pi];
        if (ch === 2 && e.priv && ci >= 0 && customers[ci].optin) dx = Math.max(dx, 0.25);
        dx = Math.max(dx, extra);
        lines.push([vi, q, dx]);
      }
      if (!lines.length) return false;
      const first = ci >= 0 && cs[ci].orders === 0;
      const o: OrderRow = { id: orders.length + 1, day: d, ch, cust: ci >= 0 ? ci + 1 : 0, src, camp, first };
      orders.push(o);
      let allRet = true;
      for (const [vi, q, dx] of lines) {
        const p = P[V[vi].p - 1];
        const unit = r2(p.price * (1 - dx));
        const it: ItemRow = { id: items.length + 1, o: o.id, v: vi + 1, q, price: p.price, disc: Math.round(dx * 100), net: r2(unit * q), cost: r2(p.cost * q) };
        items.push(it);
        mv(d, vi, 'sale', -q, `OI-${it.id}`);
        // Devolución: online ~22 %, tienda ~7 %, según categoría, producto y tallas extremas; menos si iba rebajado.
        const ext = V[vi].size === 'XS' || V[vi].size === 'XL' || V[vi].size === '28' || V[vi].size === '36' || V[vi].size === '40' || V[vi].size === '45';
        const pr = (ch === 2 ? 0.215 : 0.07) * RET_CAT[p.cat] * (p.opt.ret ?? 1) * (ext ? 1.15 : 1) * (dx >= 0.3 ? 0.85 : 1);
        if (r() < pr) {
          const rd = d + (ch === 2 ? 3 + Math.floor(r() * 24) : 1 + Math.floor(r() * 25));
          const fitCat = p.cat === 'Trousers' || p.cat === 'Denim' || p.cat === 'Footwear' || (p.opt.ret ?? 1) > 1;
          const reason = r() < (fitCat ? 0.78 : 0.45) ? RET_REASONS.fit[Math.floor(r() * 3)] : RET_REASONS.other[Math.floor(r() * 3)];
          if (rd < DAYS) {
            const restock = r() < 0.92;
            const rt: ReturnRow = { id: returns.length + 1, item: it.id, o: o.id, day: rd, q, refund: it.net, reason, restock };
            returns.push(rt);
            if (restock) sched(restocks, rd, [vi, q, `RT-${rt.id}`]); // si no vuelve a stock (daño), no hay movimiento: la unidad ya salió con la venta
          }
        } else allRet = false;
      }
      if (ci >= 0) afterOrder(ci, d, allRet);
      return true;
    };

    // Tienda.
    const nStore = poisson(r, 13 * volume(d, 'store'));
    const dueToday = due.get(d) ?? [];
    const storeDue = dueToday.filter((ci) => cs[ci].pref === 1 && cs[ci].next === d);
    let identified = 0;
    for (let k = 0; k < nStore; k++) {
      if (r() < 0.32) {
        place(1, -1, 'store', 0, 0); // pedido sin identificar (sin tarjeta de cliente)
        continue;
      }
      identified++;
      const ci = identified <= storeDue.length ? storeDue[identified - 1] : newCustomer(d, 'store', 0, 1, Math.max(...P.map((p, i) => (w[i] ? disc[i] : 0))) > 0 ? 0.2 : 0);
      place(1, ci, 'store', 0, 0);
    }
    for (let k = identified; k < storeDue.length; k++) place(1, storeDue[k], 'store', 0, 0);

    // Online: intención de compra por fuente (las compras reales pueden ser menos: incidencia o falta de stock).
    const intended: Record<Source, number> = { meta: 0, google: 0, tiktok: 0, email: 0, influencer: 0, organic: 0, direct: 0 };
    const real: Record<Source, number> = { meta: 0, google: 0, tiktok: 0, email: 0, influencer: 0, organic: 0, direct: 0 };
    const paidSessions: Record<Source, number> = { meta: 0, google: 0, tiktok: 0, email: 0, influencer: 0, organic: 0, direct: 0 };
    const crMult = e.bf ? 1.9 : e.winter || e.summer ? 1.4 : e.priv ? 1.2 : e.xmas ? 1.15 : 1;
    const buy = (ch: 2, ci: number, src: Source, camp: number, extra: number) => {
      intended[src]++;
      if (e.incident && r() < 0.36) {
        if (ci >= 0 && cs[ci].next === d) {
          cs[ci].next = d + 5 + Math.floor(r() * 8);
          if (cs[ci].next < DAYS) (due.get(cs[ci].next) ?? due.set(cs[ci].next, []).get(cs[ci].next)!).push(ci);
        }
        return;
      }
      if (place(ch, ci, src, camp, extra)) real[src]++;
    };
    const anyDisc = Math.max(...disc) > 0;
    const dow = t.getUTCDay();
    let emailClicks = 0;
    campaigns.forEach((c, k) => {
      if (d < dayOf(c.start) || d > dayOf(c.end)) return;
      const len = dayOf(c.end) - dayOf(c.start) + 1;
      if (c.channel === 'Email') {
        // Envíos: martes y jueves + días de evento. Coste de plataforma diario.
        const list = 9000 + customers.filter((x) => x.optin).length * 0.9;
        const send = dow === 2 || dow === 4 || e.bf || (e.priv && dateOf(d).getUTCDate() % 2 === 0) || (e.winter && dateOf(d).getUTCDate() === 7) || (e.summer && dateOf(d).getUTCDate() === 1);
        const delivered = send ? Math.round(list * (0.97 + 0.02 * r())) : 0;
        const clicks = Math.round(delivered * 0.024 * (e.bf || e.priv ? 1.7 : 1) * (0.85 + 0.3 * r()));
        emailClicks += clicks;
        reach[k] = Math.max(reach[k], list);
        spend.push({ camp: c.id, day: d, spend: r2(c.budget / len), impr: delivered, clicks });
        return;
      }
      if (c.channel === 'Orgánico') return;
      const flight = c.code.startsWith('INF') ? (d - dayOf(c.start) < 10 ? 1.8 : 0.75) : dow === 0 || dow === 6 ? 1.1 : 0.96;
      const sp = r2((c.budget / len) * flight * (0.9 + 0.2 * r()));
      let impr: number;
      let clicks: number;
      if (c.cpc) {
        clicks = Math.round((sp / c.cpc) * (0.9 + 0.2 * r()));
        impr = Math.round(clicks / (c.ctr * (0.9 + 0.2 * r())));
      } else {
        impr = Math.round((sp / c.cpm!) * 1000 * (0.9 + 0.2 * r()));
        clicks = binom(r, impr, c.ctr * (0.9 + 0.2 * r()));
      }
      reach[k] += c.freq ? impr / c.freq / Math.sqrt(len / 7) : 0;
      spend.push({ camp: c.id, day: d, spend: sp, impr, clicks });
      const sess = Math.round(clicks * 0.88);
      paidSessions[c.source] += sess;
      const purchases = binom(r, sess, Math.min(0.2, c.cr * crMult * (c.source === 'tiktok' ? 1 : 1)));
      for (let k2 = 0; k2 < purchases; k2++) {
        if (r() < c.newShare || !onlinePool.length) {
          const extra = c.source === 'influencer' ? 0.15 : r() < 0.45 ? 0.1 : 0;
          buy(2, newCustomer(d, c.source, c.id, 2, Math.max(extra, anyDisc ? 0.2 : 0)), c.source, c.id, extra);
        } else buy(2, onlinePool[Math.floor(r() * onlinePool.length)], c.source, c.id, 0);
      }
    });
    // Nuevos clientes orgánicos y directos (notoriedad de marca, crece en 2025).
    const orgId = campaigns.find((c) => c.code === 'ORG')!.id;
    const nOrg = poisson(r, 5.2 * volume(d, 'online'));
    for (let k = 0; k < nOrg; k++) {
      const src: Source = r() < 0.55 ? 'organic' : 'direct';
      const extra = r() < 0.45 ? 0.1 : 0;
      buy(2, newCustomer(d, src, src === 'organic' ? orgId : 0, 2, extra), src, src === 'organic' ? orgId : 0, extra);
    }
    // Clientes recurrentes online que tocaba hoy.
    const emailId = campaigns.find((c) => c.channel === 'Email' && d >= dayOf(c.start) && d <= dayOf(c.end))!.id;
    for (const ci of dueToday) {
      if (cs[ci].pref !== 2 || cs[ci].next !== d) continue;
      const x = r();
      const optin = customers[ci].optin;
      const metaRet = campaigns.find((c) => c.code.startsWith('META-RET') && d >= dayOf(c.start) && d <= dayOf(c.end));
      if (optin && x < 0.34) buy(2, ci, 'email', emailId, 0);
      else if (metaRet && x < 0.44) buy(2, ci, 'meta', metaRet.id, 0);
      else if (x < 0.66) buy(2, ci, 'organic', orgId, 0);
      else buy(2, ci, 'direct', 0, 0);
    }

    // Tráfico web coherente con las compras: el embudo se reconstruye hacia arriba desde lo que pasó.
    const CR_DERIVED: Partial<Record<Source, number>> = { organic: 0.017, direct: 0.03, email: 0.034 };
    for (const s of SOURCES) {
      const co = Math.round(intended[s] / (0.63 * (0.92 + 0.16 * r())));
      let sessions = paidSessions[s];
      if (CR_DERIVED[s]) sessions = Math.round((intended[s] + 2 * r()) / (CR_DERIVED[s]! * crMult * (0.85 + 0.3 * r())));
      if (s === 'email') sessions = Math.max(sessions, Math.round(emailClicks * 0.9));
      let views = Math.round(sessions * (0.58 + 0.12 * r()));
      let atc = Math.max(co, Math.round(views * (0.095 + 0.04 * r()) * (crMult > 1 ? 1.25 : 1)));
      views = Math.max(views, atc);
      sessions = Math.max(sessions, views);
      const checkout = Math.max(co, real[s]);
      atc = Math.max(atc, checkout);
      traffic.push({ day: d, src: s, sessions, views, atc, checkout, purchases: real[s] });
    }

    const tomorrow = dateOf(d + 1);
    if (tomorrow.getUTCDate() === 1) snapshot(d);
  }
  campaigns.forEach((c, k) => (c.reach = c.freq || c.channel === 'Email' ? Math.round(reach[k]) : null));
  return { products: P, variants: V, customers, orders, items, returns, moves, snaps, campaigns, spend, traffic };
}

// Hipótesis documentadas (se muestran en la página de metodología).
export const HYPOTHESES: [string, string][] = [
  ['Periodo', '24 meses completos: 1 de enero de 2024 a 31 de diciembre de 2025. Importes en euros sin IVA.'],
  ['Canales', 'Una tienda propia en Madrid (barrio de Salamanca) y una tienda online para España. El stock es único y compartido por ambos canales.'],
  ['Volumen', 'Tienda: ~13 pedidos/día de base; online: tráfico pagado, orgánico, directo y email. 2025 crece por más inversión y notoriedad.'],
  ['Estacionalidad', 'Multiplicadores mensuales y por día de la semana; curvas de temporada distintas por categoría (abrigo y punto en invierno, camisetas en verano, accesorios en Navidad).'],
  ['Calendario comercial', 'Rebajas de invierno (7 ene – 28 feb: 30 %, 40 % y 50 %), rebajas de verano (julio 30 %, agosto 50 %), Black Friday (20 % en 2024, 25 % en 2025), campaña de Navidad (3–24 dic), venta privada para suscriptores (25 %, junio) y lanzamientos de colección.'],
  ['Compra y stock', 'Colecciones de temporada: una única compra antes del lanzamiento según una previsión imperfecta (algunas referencias compradas de menos o de más a propósito). Essentials: reposición semanal con plazo de 24–32 días. Sin outlet: el remanente de temporadas cerradas sigue en almacén.'],
  ['Tallas y colores', 'La compra reparte tallas según un plan y colores a partes iguales; la demanda se inclina hacia L/XL y hacia negro y azul marino. De ahí salen roturas y excesos por talla y color.'],
  ['Roturas de stock', 'Si la variante pedida no tiene stock, el 40 % acepta otro color de su talla; el resto es demanda perdida. La demanda perdida solo la conoce el simulador: en una empresa real habría que estimarla.'],
  ['Clientes', 'Cada cliente tiene una propensión a repetir según cómo llegó (TikTok repite menos, email y tienda más) y una sensibilidad a promociones; los sensibles adelantan o retrasan su compra a la siguiente rebaja.'],
  ['Devoluciones', 'Online ~22 % y tienda ~7 % de las prendas, más en pantalón, denim y calzado, y en tallas extremas; el Wide Leg Jean tiene un problema de patrón (el doble de devoluciones). El 92 % vuelve a stock. Las devoluciones posteriores al 31-12-2025 no existen todavía en los datos.'],
  ['Descuentos', 'Se aplica el mayor de: rebaja de temporada, Black Friday, venta privada, rebaja por exceso de stock, promoción de camisetas (fines de semana de 2025, −25 %), 10 % de bienvenida (primer pedido online con alta en la newsletter) o 15 % con código de creador.'],
  ['Marketing', 'Inversión diaria por campaña; impresiones por CPM o CPC; clics por CTR; sesiones = 88 % de los clics; compras por tasa de conversión. TikTok capta tráfico barato que convierte poco. El alcance es una estimación del simulador.'],
  ['Atribución', 'Último clic: cada pedido online se atribuye a la fuente de la sesión en la que se compró. Atribuido no significa incremental.'],
  ['Embudo', 'Las compras son reales (pedidos); sesiones, vistas de producto, añadidos al carrito e inicios de compra se reconstruyen hacia arriba con tasas por fuente. Del 4 al 24 de agosto de 2025 una incidencia del checkout hace fallar el 36 % de las compras.'],
];
