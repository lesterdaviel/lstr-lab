// Diccionario de datos de LSTR STUDIO: una sola fuente para schema.sql, data_dictionary.csv y la página de metodología.
// [columna, tipo SQL, descripción, restricción opcional]
export type Col = [string, string, string, string?];
export type Table = { name: string; entity: string; desc: string; cols: Col[] };
export const TABLES: Table[] = [
  { name: 'sales_channels', entity: 'SalesChannels', desc: 'Canales de venta.', cols: [
    ['channel_id', 'INTEGER', 'Identificador del canal.', 'PRIMARY KEY'], ['name', 'TEXT', 'Nombre del canal.', 'NOT NULL'], ['type', 'TEXT', 'store (tienda física) u online.', 'NOT NULL'],
  ] },
  { name: 'calendar', entity: 'Calendar', desc: 'Un registro por día del periodo simulado, con el evento comercial activo.', cols: [
    ['date', 'TEXT', 'Fecha (AAAA-MM-DD).', 'PRIMARY KEY'], ['year', 'INTEGER', 'Año.'], ['quarter', 'INTEGER', 'Trimestre (1–4).'], ['month', 'INTEGER', 'Mes (1–12).'],
    ['iso_week', 'INTEGER', 'Semana ISO.'], ['weekday', 'INTEGER', 'Día de la semana (1 = lunes … 7 = domingo).'], ['is_weekend', 'INTEGER', '1 si es sábado o domingo.'],
    ['commercial_event', 'TEXT', 'Evento comercial (rebajas, Black Friday, Navidad, lanzamiento…) o vacío.'],
  ] },
  { name: 'products', entity: 'Products', desc: 'Catálogo: una fila por referencia (modelo).', cols: [
    ['product_id', 'INTEGER', 'Identificador del producto.', 'PRIMARY KEY'], ['sku', 'TEXT', 'Código de referencia (LS-categoría-número).', 'NOT NULL UNIQUE'], ['name', 'TEXT', 'Nombre comercial.', 'NOT NULL'],
    ['category', 'TEXT', 'Outerwear, Knitwear, Shirts, T-shirts, Trousers, Denim, Footwear o Accessories.', 'NOT NULL'], ['collection', 'TEXT', 'Essentials, SS24, AW24, SS25 o AW25.', 'NOT NULL'],
    ['season', 'TEXT', 'Permanente, Primavera-Verano u Otoño-Invierno.', 'NOT NULL'], ['silhouette', 'TEXT', 'Silueta o patrón.'], ['material', 'TEXT', 'Material principal.'], ['theme', 'TEXT', 'Tema de colección.'],
    ['list_price', 'REAL', 'Precio de venta sin IVA (€).', 'NOT NULL CHECK (list_price > 0)'], ['unit_cost', 'REAL', 'Coste unitario en destino (€).', 'NOT NULL CHECK (unit_cost > 0)'],
    ['launch_date', 'TEXT', 'Fecha de lanzamiento.', 'NOT NULL'], ['end_date', 'TEXT', 'Fin de temporada (vacío en continuidad).'],
  ] },
  { name: 'product_variants', entity: 'ProductVariants', desc: 'Variante vendible: producto × color × talla.', cols: [
    ['variant_id', 'INTEGER', 'Identificador de la variante.', 'PRIMARY KEY'], ['product_id', 'INTEGER', 'Producto.', 'NOT NULL REFERENCES products(product_id)'],
    ['sku', 'TEXT', 'SKU de variante.', 'NOT NULL UNIQUE'], ['color', 'TEXT', 'Color.', 'NOT NULL'], ['size', 'TEXT', 'Talla.', 'NOT NULL'],
  ] },
  { name: 'customers', entity: 'Customers', desc: 'Clientes identificados (online o con tarjeta de cliente en tienda). Sin datos personales reales.', cols: [
    ['customer_id', 'INTEGER', 'Identificador del cliente.', 'PRIMARY KEY'], ['signup_date', 'TEXT', 'Fecha de alta.', 'NOT NULL'],
    ['acquisition_source', 'TEXT', 'Origen de captación (store, meta, google, tiktok, email, influencer, organic, direct).', 'NOT NULL'],
    ['acquisition_campaign_id', 'INTEGER', 'Campaña de captación, si la hay.', 'REFERENCES marketing_campaigns(campaign_id)'], ['city', 'TEXT', 'Ciudad.'], ['age_band', 'TEXT', 'Tramo de edad.'],
    ['newsletter_optin', 'INTEGER', '1 si acepta comunicaciones.'],
  ] },
  { name: 'orders', entity: 'Orders', desc: 'Pedidos (tickets en tienda y pedidos online).', cols: [
    ['order_id', 'INTEGER', 'Identificador del pedido.', 'PRIMARY KEY'], ['order_date', 'TEXT', 'Fecha del pedido.', 'NOT NULL REFERENCES calendar(date)'],
    ['channel_id', 'INTEGER', 'Canal.', 'NOT NULL REFERENCES sales_channels(channel_id)'], ['customer_id', 'INTEGER', 'Cliente (vacío si es un ticket de tienda sin identificar).', 'REFERENCES customers(customer_id)'],
    ['traffic_source', 'TEXT', 'Fuente de la sesión de compra (último clic) o store.', 'NOT NULL'], ['campaign_id', 'INTEGER', 'Campaña atribuida por último clic.', 'REFERENCES marketing_campaigns(campaign_id)'],
    ['is_first_order', 'INTEGER', '1 si es el primer pedido del cliente.', 'NOT NULL'],
  ] },
  { name: 'order_items', entity: 'OrderItems', desc: 'Líneas de pedido. Los importes son sin IVA.', cols: [
    ['order_item_id', 'INTEGER', 'Identificador de la línea.', 'PRIMARY KEY'], ['order_id', 'INTEGER', 'Pedido.', 'NOT NULL REFERENCES orders(order_id)'],
    ['variant_id', 'INTEGER', 'Variante vendida.', 'NOT NULL REFERENCES product_variants(variant_id)'], ['quantity', 'INTEGER', 'Unidades.', 'NOT NULL CHECK (quantity > 0)'],
    ['unit_list_price', 'REAL', 'PVP unitario sin IVA.', 'NOT NULL'], ['discount_pct', 'INTEGER', 'Descuento aplicado (%).', 'NOT NULL CHECK (discount_pct BETWEEN 0 AND 90)'],
    ['net_amount', 'REAL', 'Importe cobrado de la línea (tras descuento).', 'NOT NULL CHECK (net_amount >= 0)'], ['cost_amount', 'REAL', 'Coste de la mercancía de la línea.', 'NOT NULL'],
  ] },
  { name: 'returns', entity: 'Returns', desc: 'Devoluciones: siempre de la línea completa y posteriores a la venta.', cols: [
    ['return_id', 'INTEGER', 'Identificador.', 'PRIMARY KEY'], ['order_item_id', 'INTEGER', 'Línea devuelta.', 'NOT NULL UNIQUE REFERENCES order_items(order_item_id)'],
    ['order_id', 'INTEGER', 'Pedido original.', 'NOT NULL REFERENCES orders(order_id)'], ['return_date', 'TEXT', 'Fecha de la devolución.', 'NOT NULL'],
    ['quantity', 'INTEGER', 'Unidades devueltas.', 'NOT NULL'], ['refund_amount', 'REAL', 'Importe reembolsado.', 'NOT NULL'], ['reason', 'TEXT', 'Motivo declarado.', 'NOT NULL'],
    ['restocked', 'INTEGER', '1 si la unidad vuelve a stock vendible.', 'NOT NULL'],
  ] },
  { name: 'inventory', entity: 'Inventory', desc: 'Foto de stock por variante al cierre de cada mes (más la apertura del 31-12-2023).', cols: [
    ['snapshot_date', 'TEXT', 'Fecha de cierre.', 'NOT NULL'], ['variant_id', 'INTEGER', 'Variante.', 'NOT NULL REFERENCES product_variants(variant_id)'],
    ['units_on_hand', 'INTEGER', 'Unidades en almacén.', 'NOT NULL CHECK (units_on_hand >= 0)'], ['value_at_cost', 'REAL', 'Valor a coste.', 'NOT NULL'],
  ] },
  { name: 'inventory_movements', entity: 'InventoryMovements', desc: 'Movimientos de stock: apertura, recepción, venta (negativa) y devolución reintegrada.', cols: [
    ['movement_id', 'INTEGER', 'Identificador.', 'PRIMARY KEY'], ['movement_date', 'TEXT', 'Fecha (la apertura figura el 2023-12-31).', 'NOT NULL'],
    ['variant_id', 'INTEGER', 'Variante.', 'NOT NULL REFERENCES product_variants(variant_id)'], ['movement_type', 'TEXT', 'opening, receipt, sale o return.', 'NOT NULL'],
    ['quantity', 'INTEGER', 'Unidades (negativas en ventas).', 'NOT NULL'], ['reference', 'TEXT', 'Pedido de compra, línea de venta o devolución.', 'NOT NULL'],
  ] },
  { name: 'marketing_campaigns', entity: 'MarketingCampaigns', desc: 'Campañas por canal de marketing.', cols: [
    ['campaign_id', 'INTEGER', 'Identificador.', 'PRIMARY KEY'], ['code', 'TEXT', 'Código.', 'NOT NULL UNIQUE'], ['name', 'TEXT', 'Nombre.', 'NOT NULL'],
    ['channel', 'TEXT', 'Meta Ads, Google Ads, TikTok Ads, Email, Influencer u Orgánico.', 'NOT NULL'], ['source', 'TEXT', 'Fuente de tráfico asociada.', 'NOT NULL'], ['objective', 'TEXT', 'Objetivo.'],
    ['start_date', 'TEXT', 'Inicio.', 'NOT NULL'], ['end_date', 'TEXT', 'Fin.', 'NOT NULL'], ['budget', 'REAL', 'Presupuesto planificado.', 'NOT NULL'],
    ['estimated_reach', 'INTEGER', 'Alcance estimado por el simulador (personas únicas); vacío si no aplica.'],
  ] },
  { name: 'marketing_spend', entity: 'MarketingSpend', desc: 'Inversión diaria por campaña.', cols: [
    ['campaign_id', 'INTEGER', 'Campaña.', 'NOT NULL REFERENCES marketing_campaigns(campaign_id)'], ['date', 'TEXT', 'Fecha.', 'NOT NULL'],
    ['spend', 'REAL', 'Inversión (€).', 'NOT NULL CHECK (spend >= 0)'], ['impressions', 'INTEGER', 'Impresiones (envíos entregados en email).', 'NOT NULL'], ['clicks', 'INTEGER', 'Clics.', 'NOT NULL'],
  ] },
  { name: 'web_traffic', entity: 'WebTraffic', desc: 'Embudo diario de la tienda online por fuente.', cols: [
    ['date', 'TEXT', 'Fecha.', 'NOT NULL'], ['source', 'TEXT', 'Fuente de la sesión.', 'NOT NULL'], ['sessions', 'INTEGER', 'Sesiones.', 'NOT NULL'],
    ['product_views', 'INTEGER', 'Sesiones con vista de producto.', 'NOT NULL'], ['add_to_cart', 'INTEGER', 'Sesiones con añadido al carrito.', 'NOT NULL'],
    ['checkouts', 'INTEGER', 'Sesiones que inician la compra.', 'NOT NULL'], ['purchases', 'INTEGER', 'Pedidos online completados (= pedidos de la tabla orders).', 'NOT NULL'],
  ] },
];
