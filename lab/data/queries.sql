-- LSTR STUDIO · consultas de análisis (SQLite 3.25+; usan funciones de ventana).
-- Se ejecutan en las pruebas automáticas (scripts/lab.test.mjs) y sus resultados se contrastan con los del dashboard.
-- Convención: las devoluciones se imputan a la fecha de la venta original; importes sin IVA.

-- name: ventas_mensuales
-- Ventas brutas, devoluciones, ventas netas, beneficio bruto, margen, unidades y pedidos por mes.
WITH l AS (
  SELECT substr(o.order_date, 1, 7) AS month, o.order_id, i.quantity, i.net_amount, i.cost_amount,
         COALESCE(r.refund_amount, 0) AS refund, CASE WHEN r.restocked = 1 THEN i.cost_amount ELSE 0 END AS cost_back
  FROM order_items i
  JOIN orders o ON o.order_id = i.order_id
  LEFT JOIN returns r ON r.order_item_id = i.order_item_id
)
SELECT month,
       ROUND(SUM(net_amount), 2) AS gross_sales,
       ROUND(SUM(refund), 2) AS returns_value,
       ROUND(SUM(net_amount) - SUM(refund), 2) AS net_sales,
       ROUND(SUM(net_amount) - SUM(refund) - SUM(cost_amount) + SUM(cost_back), 2) AS gross_profit,
       ROUND((SUM(net_amount) - SUM(refund) - SUM(cost_amount) + SUM(cost_back)) / NULLIF(SUM(net_amount) - SUM(refund), 0), 4) AS gross_margin,
       SUM(quantity) AS units,
       COUNT(DISTINCT order_id) AS orders
FROM l GROUP BY month ORDER BY month;

-- name: kpi_anuales
-- Ticket medio (AOV), unidades por pedido (UPT) y tasa de devolución en unidades por año y canal.
SELECT substr(o.order_date, 1, 4) AS year, c.name AS channel,
       COUNT(DISTINCT o.order_id) AS orders,
       ROUND(SUM(i.net_amount) / COUNT(DISTINCT o.order_id), 2) AS aov,
       ROUND(1.0 * SUM(i.quantity) / COUNT(DISTINCT o.order_id), 3) AS upt,
       ROUND(1.0 * SUM(CASE WHEN r.return_id IS NOT NULL THEN i.quantity ELSE 0 END) / SUM(i.quantity), 4) AS return_rate
FROM order_items i
JOIN orders o ON o.order_id = i.order_id
JOIN sales_channels c ON c.channel_id = o.channel_id
LEFT JOIN returns r ON r.order_item_id = i.order_item_id
GROUP BY year, c.name ORDER BY year, c.name;

-- name: devoluciones_categoria
-- Tasa de devolución por categoría y año, y motivo más frecuente.
WITH l AS (
  SELECT p.category, substr(o.order_date, 1, 4) AS year, i.quantity, r.return_id, r.reason
  FROM order_items i
  JOIN orders o ON o.order_id = i.order_id
  JOIN product_variants v ON v.variant_id = i.variant_id
  JOIN products p ON p.product_id = v.product_id
  LEFT JOIN returns r ON r.order_item_id = i.order_item_id
), top_reason AS (
  SELECT category, year, reason, ROW_NUMBER() OVER (PARTITION BY category, year ORDER BY COUNT(*) DESC, reason) AS rk
  FROM l WHERE reason IS NOT NULL GROUP BY category, year, reason
)
SELECT l.category, l.year, SUM(l.quantity) AS units,
       SUM(CASE WHEN l.return_id IS NOT NULL THEN l.quantity ELSE 0 END) AS returned_units,
       ROUND(1.0 * SUM(CASE WHEN l.return_id IS NOT NULL THEN l.quantity ELSE 0 END) / SUM(l.quantity), 4) AS return_rate,
       t.reason AS top_reason
FROM l LEFT JOIN top_reason t ON t.category = l.category AND t.year = l.year AND t.rk = 1
GROUP BY l.category, l.year ORDER BY l.category, l.year;

-- name: abc_productos
-- Clasificación ABC por ventas netas de todo el periodo (A: primer 80 % acumulado; B: hasta 95 %; C: resto).
WITH s AS (
  SELECT p.product_id, p.sku, p.name, SUM(i.net_amount) - SUM(COALESCE(r.refund_amount, 0)) AS net_sales
  FROM order_items i
  JOIN product_variants v ON v.variant_id = i.variant_id
  JOIN products p ON p.product_id = v.product_id
  LEFT JOIN returns r ON r.order_item_id = i.order_item_id
  GROUP BY p.product_id
), c AS (
  SELECT *, SUM(net_sales) OVER (ORDER BY net_sales DESC, product_id ROWS UNBOUNDED PRECEDING) - net_sales AS before,
         SUM(net_sales) OVER () AS total
  FROM s WHERE net_sales > 0
)
SELECT product_id, sku, name, ROUND(net_sales, 2) AS net_sales, ROUND(before / total, 4) AS cum_share_before,
       CASE WHEN before / total < 0.8 THEN 'A' WHEN before / total < 0.95 THEN 'B' ELSE 'C' END AS abc_class
FROM c ORDER BY net_sales DESC, product_id;

-- name: sell_through_coleccion
-- Sell-through por colección: unidades vendidas netas de devoluciones / (stock inicial + recepciones).
WITH rec AS (
  SELECT p.collection, SUM(m.quantity) AS received
  FROM inventory_movements m
  JOIN product_variants v ON v.variant_id = m.variant_id
  JOIN products p ON p.product_id = v.product_id
  WHERE m.movement_type IN ('opening', 'receipt') GROUP BY p.collection
), sold AS (
  SELECT p.collection, SUM(i.quantity) - SUM(CASE WHEN r.return_id IS NOT NULL THEN i.quantity ELSE 0 END) AS net_units
  FROM order_items i
  JOIN product_variants v ON v.variant_id = i.variant_id
  JOIN products p ON p.product_id = v.product_id
  LEFT JOIN returns r ON r.order_item_id = i.order_item_id
  GROUP BY p.collection
)
SELECT collection, received, net_units, ROUND(1.0 * net_units / received, 4) AS sell_through
FROM rec JOIN sold USING (collection) ORDER BY collection;

-- name: stock_cierre_categoria
-- Stock al cierre (31-12-2025) por categoría, en unidades y a coste.
SELECT p.category, SUM(s.units_on_hand) AS units, ROUND(SUM(s.value_at_cost), 2) AS value_at_cost
FROM inventory s
JOIN product_variants v ON v.variant_id = s.variant_id
JOIN products p ON p.product_id = v.product_id
WHERE s.snapshot_date = (SELECT MAX(snapshot_date) FROM inventory)
GROUP BY p.category ORDER BY value_at_cost DESC;

-- name: roas_campanas
-- Rendimiento por campaña con atribución de último clic. ROAS = ingresos netos atribuidos / inversión;
-- contribución = beneficio bruto atribuido − inversión. CAC = inversión / clientes nuevos atribuidos.
WITH sp AS (
  SELECT campaign_id, SUM(spend) AS spend, SUM(impressions) AS impressions, SUM(clicks) AS clicks
  FROM marketing_spend GROUP BY campaign_id
), att AS (
  SELECT o.campaign_id, COUNT(DISTINCT o.order_id) AS orders,
         COUNT(DISTINCT CASE WHEN o.is_first_order = 1 THEN o.order_id END) AS new_customers,
         SUM(i.net_amount) - SUM(COALESCE(r.refund_amount, 0)) AS net_revenue,
         SUM(i.net_amount) - SUM(COALESCE(r.refund_amount, 0)) - SUM(i.cost_amount) + SUM(CASE WHEN r.restocked = 1 THEN i.cost_amount ELSE 0 END) AS gross_profit
  FROM orders o
  JOIN order_items i ON i.order_id = o.order_id
  LEFT JOIN returns r ON r.order_item_id = i.order_item_id
  WHERE o.campaign_id IS NOT NULL GROUP BY o.campaign_id
)
SELECT c.campaign_id, c.code, c.channel, ROUND(COALESCE(sp.spend, 0), 2) AS spend, COALESCE(sp.clicks, 0) AS clicks,
       COALESCE(att.orders, 0) AS orders, COALESCE(att.new_customers, 0) AS new_customers,
       ROUND(COALESCE(att.net_revenue, 0), 2) AS net_revenue,
       ROUND(att.net_revenue / NULLIF(sp.spend, 0), 2) AS roas,
       ROUND(COALESCE(att.gross_profit, 0) - COALESCE(sp.spend, 0), 2) AS contribution,
       ROUND(sp.spend / NULLIF(att.new_customers, 0), 2) AS cac
FROM marketing_campaigns c
LEFT JOIN sp ON sp.campaign_id = c.campaign_id
LEFT JOIN att ON att.campaign_id = c.campaign_id
ORDER BY contribution;

-- name: conversion_mensual
-- Embudo online por mes: conversión de sesión a pedido y tasa de finalización del checkout.
SELECT substr(date, 1, 7) AS month, SUM(sessions) AS sessions, SUM(checkouts) AS checkouts, SUM(purchases) AS purchases,
       ROUND(1.0 * SUM(purchases) / SUM(sessions), 5) AS conversion,
       ROUND(1.0 * SUM(purchases) / SUM(checkouts), 4) AS checkout_completion
FROM web_traffic GROUP BY month ORDER BY month;

-- name: rfm_clientes
-- Recencia, frecuencia y valor (ventas netas) por cliente identificado al 31-12-2025, con quintiles NTILE.
WITH c AS (
  SELECT o.customer_id, MAX(o.order_date) AS last_order, COUNT(DISTINCT o.order_id) AS frequency,
         SUM(i.net_amount) - SUM(COALESCE(r.refund_amount, 0)) AS monetary
  FROM orders o
  JOIN order_items i ON i.order_id = o.order_id
  LEFT JOIN returns r ON r.order_item_id = i.order_item_id
  WHERE o.customer_id IS NOT NULL GROUP BY o.customer_id
)
SELECT customer_id, CAST(julianday('2025-12-31') - julianday(last_order) AS INTEGER) AS recency_days, frequency, ROUND(monetary, 2) AS monetary,
       NTILE(5) OVER (ORDER BY last_order) AS r_score,
       NTILE(5) OVER (ORDER BY frequency) AS f_score,
       NTILE(5) OVER (ORDER BY monetary) AS m_score
FROM c ORDER BY monetary DESC;

-- name: retencion_por_origen
-- % de clientes que vuelven a comprar en 180 días según su origen de captación (cohortes con 180 días observados).
WITH f AS (
  SELECT customer_id, MIN(order_date) AS first_date FROM orders WHERE customer_id IS NOT NULL GROUP BY customer_id
), s AS (
  SELECT f.customer_id, f.first_date,
         (SELECT o.traffic_source FROM orders o WHERE o.customer_id = f.customer_id ORDER BY o.order_date, o.order_id LIMIT 1) AS source,
         (SELECT MIN(o.order_date) FROM orders o WHERE o.customer_id = f.customer_id AND o.order_id <> (SELECT o2.order_id FROM orders o2 WHERE o2.customer_id = f.customer_id ORDER BY o2.order_date, o2.order_id LIMIT 1)) AS second_date
  FROM f WHERE f.first_date <= date('2025-12-31', '-180 days')
)
SELECT source, COUNT(*) AS customers,
       ROUND(1.0 * SUM(CASE WHEN second_date IS NOT NULL AND julianday(second_date) - julianday(first_date) <= 180 THEN 1 ELSE 0 END) / COUNT(*), 4) AS repurchase_180d
FROM s GROUP BY source ORDER BY repurchase_180d;

-- name: descuento_categoria
-- Peso del descuento por categoría y año: % de unidades vendidas con descuento y descuento medio sobre PVP.
SELECT p.category, substr(o.order_date, 1, 4) AS year,
       ROUND(1.0 * SUM(CASE WHEN i.discount_pct > 0 THEN i.quantity ELSE 0 END) / SUM(i.quantity), 4) AS discounted_units_share,
       ROUND(1 - SUM(i.net_amount) / SUM(i.unit_list_price * i.quantity), 4) AS avg_discount
FROM order_items i
JOIN orders o ON o.order_id = i.order_id
JOIN product_variants v ON v.variant_id = i.variant_id
JOIN products p ON p.product_id = v.product_id
GROUP BY p.category, year ORDER BY p.category, year;
