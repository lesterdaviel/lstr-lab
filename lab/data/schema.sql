-- LSTR STUDIO · esquema relacional (SQLite / PostgreSQL con cambios mínimos). Datos 100 % sintéticos.

-- SalesChannels: Canales de venta.
CREATE TABLE sales_channels (
  channel_id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL
);

-- Calendar: Un registro por día del periodo simulado, con el evento comercial activo.
CREATE TABLE calendar (
  date TEXT PRIMARY KEY,
  year INTEGER,
  quarter INTEGER,
  month INTEGER,
  iso_week INTEGER,
  weekday INTEGER,
  is_weekend INTEGER,
  commercial_event TEXT
);

-- Products: Catálogo: una fila por referencia (modelo).
CREATE TABLE products (
  product_id INTEGER PRIMARY KEY,
  sku TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  collection TEXT NOT NULL,
  season TEXT NOT NULL,
  silhouette TEXT,
  material TEXT,
  theme TEXT,
  list_price REAL NOT NULL CHECK (list_price > 0),
  unit_cost REAL NOT NULL CHECK (unit_cost > 0),
  launch_date TEXT NOT NULL,
  end_date TEXT
);

-- ProductVariants: Variante vendible: producto × color × talla.
CREATE TABLE product_variants (
  variant_id INTEGER PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(product_id),
  sku TEXT NOT NULL UNIQUE,
  color TEXT NOT NULL,
  size TEXT NOT NULL
);

-- Customers: Clientes identificados (online o con tarjeta de cliente en tienda). Sin datos personales reales.
CREATE TABLE customers (
  customer_id INTEGER PRIMARY KEY,
  signup_date TEXT NOT NULL,
  acquisition_source TEXT NOT NULL,
  acquisition_campaign_id INTEGER REFERENCES marketing_campaigns(campaign_id),
  city TEXT,
  age_band TEXT,
  newsletter_optin INTEGER
);

-- Orders: Pedidos (tickets en tienda y pedidos online).
CREATE TABLE orders (
  order_id INTEGER PRIMARY KEY,
  order_date TEXT NOT NULL REFERENCES calendar(date),
  channel_id INTEGER NOT NULL REFERENCES sales_channels(channel_id),
  customer_id INTEGER REFERENCES customers(customer_id),
  traffic_source TEXT NOT NULL,
  campaign_id INTEGER REFERENCES marketing_campaigns(campaign_id),
  is_first_order INTEGER NOT NULL
);

-- OrderItems: Líneas de pedido. Los importes son sin IVA.
CREATE TABLE order_items (
  order_item_id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(order_id),
  variant_id INTEGER NOT NULL REFERENCES product_variants(variant_id),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_list_price REAL NOT NULL,
  discount_pct INTEGER NOT NULL CHECK (discount_pct BETWEEN 0 AND 90),
  net_amount REAL NOT NULL CHECK (net_amount >= 0),
  cost_amount REAL NOT NULL
);

-- Returns: Devoluciones: siempre de la línea completa y posteriores a la venta.
CREATE TABLE returns (
  return_id INTEGER PRIMARY KEY,
  order_item_id INTEGER NOT NULL UNIQUE REFERENCES order_items(order_item_id),
  order_id INTEGER NOT NULL REFERENCES orders(order_id),
  return_date TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  refund_amount REAL NOT NULL,
  reason TEXT NOT NULL,
  restocked INTEGER NOT NULL
);

-- Inventory: Foto de stock por variante al cierre de cada mes (más la apertura del 31-12-2023).
CREATE TABLE inventory (
  snapshot_date TEXT NOT NULL,
  variant_id INTEGER NOT NULL REFERENCES product_variants(variant_id),
  units_on_hand INTEGER NOT NULL CHECK (units_on_hand >= 0),
  value_at_cost REAL NOT NULL,
  PRIMARY KEY (snapshot_date, variant_id)
);

-- InventoryMovements: Movimientos de stock: apertura, recepción, venta (negativa) y devolución reintegrada.
CREATE TABLE inventory_movements (
  movement_id INTEGER PRIMARY KEY,
  movement_date TEXT NOT NULL,
  variant_id INTEGER NOT NULL REFERENCES product_variants(variant_id),
  movement_type TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  reference TEXT NOT NULL
);

-- MarketingCampaigns: Campañas por canal de marketing.
CREATE TABLE marketing_campaigns (
  campaign_id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  channel TEXT NOT NULL,
  source TEXT NOT NULL,
  objective TEXT,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  budget REAL NOT NULL,
  estimated_reach INTEGER
);

-- MarketingSpend: Inversión diaria por campaña.
CREATE TABLE marketing_spend (
  campaign_id INTEGER NOT NULL REFERENCES marketing_campaigns(campaign_id),
  date TEXT NOT NULL,
  spend REAL NOT NULL CHECK (spend >= 0),
  impressions INTEGER NOT NULL,
  clicks INTEGER NOT NULL,
  PRIMARY KEY (campaign_id, date)
);

-- WebTraffic: Embudo diario de la tienda online por fuente.
CREATE TABLE web_traffic (
  date TEXT NOT NULL,
  source TEXT NOT NULL,
  sessions INTEGER NOT NULL,
  product_views INTEGER NOT NULL,
  add_to_cart INTEGER NOT NULL,
  checkouts INTEGER NOT NULL,
  purchases INTEGER NOT NULL,
  PRIMARY KEY (date, source)
);

CREATE INDEX ix_orders_date ON orders(order_date);

CREATE INDEX ix_items_order ON order_items(order_id);

CREATE INDEX ix_items_variant ON order_items(variant_id);

CREATE INDEX ix_moves_variant ON inventory_movements(variant_id, movement_date);
