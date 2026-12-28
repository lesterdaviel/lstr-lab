// Industry Research: solo cifras publicadas por las propias empresas en sus informes y notas de prensa oficiales.
// Cada valor se comprobó contra el texto extraído del documento original (valor y página) y, cuando existía,
// contra la columna comparativa del informe del año siguiente. Ningún margen de esta lista está calculado:
// todos los porcentajes son los publicados. Los cálculos propios (índices, ratios, tasas compuestas) se hacen
// en la página y se rotulan como tales. Este archivo no contiene datos simulados.
//
// Información NO publicada aquí por no estar en las fuentes o no poder verificarse (documentación interna):
// - Inditex: % de ventas online sobre el total (solo publica el importe, redondeado); % de aprovisionamiento de
//   proximidad (solo la mención cualitativa); el PDF de resultados FY2022 es una imagen sin capa de texto, por eso
//   FY2022 se toma de las cuentas anuales consolidadas y de la nota de prensa oficial.
// - H&M: importe de ventas online (solo un porcentaje aproximado); no hay definición formal de «local currencies».
// - Mango: empresa no cotizada; publica EBITDA, no EBIT; no indica las fechas del ejercicio ni si «turnover» incluye
//   franquicias o venta mayorista; margen bruto de 2023 no publicado en la nota.
// - Fast Retailing: tiendas a cierre, número de mercados y ventas online del grupo no aparecen en los documentos
//   revisados (solo el comercio electrónico del segmento UNIQLO Japón, que no se usa por no ser comparable).

export type Co = 'Inditex' | 'H&M' | 'Mango' | 'Fast Retailing';
export type Metric = 'sales' | 'growth' | 'growthCC' | 'gp' | 'gm' | 'ebit' | 'ebitM' | 'ebitda' | 'net' | 'inv' | 'stores' | 'markets' | 'online' | 'onlineGrowth' | 'onlineShare';
export type Fig = { co: Co; fy: string; metric: Metric; value: number; src: string; page: string; approx?: boolean; note?: string };
export type Source = { co: Co; title: string; url: string; accessed: string; doc: string };

const ACC = '2026-12-21';
export const SOURCES: Record<string, Source> = {
  itx25: { co: 'Inditex', title: 'Inditex FY2025 Results (1 February 2025 to 31 January 2026)', doc: 'PDF de resultados', accessed: ACC, url: 'https://www.inditex.com/itxcomweb/api/media/1da2c9d1-dbca-49fb-9563-982a8a27fae6/INDITEXFullYear2025.pdf' },
  itx24: { co: 'Inditex', title: 'Inditex FY2024 Results (1 February 2024 to 31 January 2025)', doc: 'PDF de resultados', accessed: ACC, url: 'https://www.inditex.com/itxcomweb/api/media/16843322-c524-4f36-b84f-133989e4e569/INDITEXFullYear2024Results.pdf' },
  itx23: { co: 'Inditex', title: 'FY2023 Results, 1 February 2023 to 31 January 2024 – Annexes', doc: 'PDF de anexos', accessed: ACC, url: 'https://www.inditex.com/itxcomweb/api/media/3b2509e1-82e1-4da7-af7c-f1312cee923c/FY23+Results.pdf' },
  itx23p: { co: 'Inditex', title: 'FY2023 Results (nota de prensa, 13 de marzo de 2024)', doc: 'Nota de prensa', accessed: ACC, url: 'https://www.inditex.com/itxcomweb/es/en/press/news-detail/10da31b6-0c12-43e4-9e33-103766d27821/fy2023-results' },
  itx22: { co: 'Inditex', title: 'Annual Report 2022 – Consolidated Annual Accounts', doc: 'Cuentas anuales consolidadas', accessed: ACC, url: 'https://static.inditex.com/annual_report_2022/pdf/Consolidated-annual-accounts-2022.pdf' },
  itx22p: { co: 'Inditex', title: 'FY2022 Results (nota de prensa, 15 de marzo de 2023)', doc: 'Nota de prensa', accessed: ACC, url: 'https://www.inditex.com/itxcomweb/es/en/press/news-detail/3dbc9f5d-2f00-46d2-bd45-8bb2ab945261/fy2022-results' },
  hm25: { co: 'H&M', title: 'H & M Hennes & Mauritz AB Full-year report 2025', doc: 'Informe anual de resultados', accessed: ACC, url: 'https://hmgroup.com/wp-content/uploads/2026/01/H-M-Hennes-Mauritz-AB-Full-year-report-2025.pdf' },
  hm25a: { co: 'H&M', title: 'H&M Group Annual & Sustainability Report 2025', doc: 'Memoria anual', accessed: ACC, url: 'https://hmgroup.com/wp-content/uploads/2026/03/HM-Group-Annual-and-sustainability-report-2025.pdf' },
  hm24: { co: 'H&M', title: 'H & M Hennes & Mauritz AB Full-year report 2024', doc: 'Informe anual de resultados', accessed: ACC, url: 'https://hmgroup.com/wp-content/uploads/2025/01/H-M-Hennes-Mauritz-AB-Full-year-report-2024.pdf' },
  hm24a: { co: 'H&M', title: 'H&M Group Annual & Sustainability Report 2024', doc: 'Memoria anual', accessed: ACC, url: 'https://hmgroup.com/wp-content/uploads/2025/03/HM-Group-Annual-and-sustainability-report-2024.pdf' },
  hm23: { co: 'H&M', title: 'H & M Hennes & Mauritz AB Full-year report 2023', doc: 'Informe anual de resultados', accessed: ACC, url: 'https://hmgroup.com/wp-content/uploads/2024/01/H-M-Hennes-Mauritz-AB-Full-year-report-2023.pdf' },
  hm23a: { co: 'H&M', title: 'H&M Group Annual and Sustainability Report 2023', doc: 'Memoria anual', accessed: ACC, url: 'https://hmgroup.com/wp-content/uploads/2024/03/HM-Group-Annual-and-Sustainability-Report-2023.pdf' },
  hm22: { co: 'H&M', title: 'H & M Hennes & Mauritz AB Full-year report 2022', doc: 'Informe anual de resultados', accessed: ACC, url: 'https://hmgroup.com/wp-content/uploads/2023/01/H-M-Hennes-Mauritz-AB-Full-year-report-2022.pdf' },
  hm22a: { co: 'H&M', title: 'H&M Group Annual and Sustainability Report 2022', doc: 'Memoria anual', accessed: ACC, url: 'https://hmgroup.com/wp-content/uploads/2023/03/HM-Group-Annual-and-Sustainability-Report-2022.pdf' },
  mg25: { co: 'Mango', title: 'MANGO reports sales of 3.8bn euros, up 13% (5 de marzo de 2026)', doc: 'Nota de prensa', accessed: ACC, url: 'https://mangofashiongroup.com/en/w/MANGO-reports-sales-of-3-8bn-euros-up-13-driving-record-investment-in-its-business-model' },
  mg24: { co: 'Mango', title: 'Mango accelerates its growth and achieves a turnover in excess of 3.3 billion euros in 2024 (10 de marzo de 2025)', doc: 'Nota de prensa', accessed: ACC, url: 'https://mangofashiongroup.com/en/w/mango-acelera-su-crecimiento-y-alcanza-una-facturaci%C3%B3n-superior-a-los-3.300-millones-de-euros-en-2024' },
  mg23: { co: 'Mango', title: 'Mango achieves record sales in 2023 and presents a new Strategic Plan (11 de marzo de 2024)', doc: 'Nota de prensa', accessed: ACC, url: 'https://mangofashiongroup.com/en/w/mango-bate-r%C3%A9cord-de-ventas-en-2023-y-presenta-un-nuevo-plan-estrat%C3%A9gico-para-superar-los-4.000-millones-en-2026' },
  mg22: { co: 'Mango', title: 'Mango makes a profit of 81 million euros and achieves record sales in 2022 (9 de marzo de 2023)', doc: 'Nota de prensa', accessed: ACC, url: 'https://mangofashiongroup.com/en/w/mango-gana-81-millones-de-euros-en-2022-y-alcanza-su-r%C3%A9cord-hist%C3%B3rico-de-ventas' },
  fr26: { co: 'Fast Retailing', title: 'Annual Results Announcement for the year ended 31 August 2026', doc: 'Informe de resultados (tanshin)', accessed: ACC, url: 'https://www.fastretailing.com/eng/ir/library/pdf/tanshin202608_4q_eng.pdf' },
  fr26p: { co: 'Fast Retailing', title: 'FAST RETAILING Results for FY2026', doc: 'Presentación de resultados', accessed: ACC, url: 'https://www.fastretailing.com/eng/ir/library/pdf/20261008_results_en.pdf' },
  fr25: { co: 'Fast Retailing', title: 'Annual Results Announcement for the year ended 31 August 2025', doc: 'Informe de resultados (tanshin)', accessed: ACC, url: 'https://www.fastretailing.com/eng/ir/library/pdf/tanshin202508_4q_eng.pdf' },
  fr25p: { co: 'Fast Retailing', title: 'FAST RETAILING Results for FY2025 and Estimates for FY2026', doc: 'Presentación de resultados', accessed: ACC, url: 'https://www.fastretailing.com/eng/ir/library/pdf/20251009_results_en.pdf' },
  fr24: { co: 'Fast Retailing', title: 'Annual Results Announcement for the year ended 31 August 2024', doc: 'Informe de resultados (tanshin)', accessed: ACC, url: 'https://www.fastretailing.com/eng/ir/library/pdf/tanshin202408_4q_eng.pdf' },
  fr24p: { co: 'Fast Retailing', title: 'FAST RETAILING Results for FY2024', doc: 'Presentación de resultados', accessed: ACC, url: 'https://www.fastretailing.com/eng/ir/library/pdf/20241010_results_en.pdf' },
  fr23: { co: 'Fast Retailing', title: 'Annual Results Announcement for the year ended 31 August 2023', doc: 'Informe de resultados (tanshin)', accessed: ACC, url: 'https://www.fastretailing.com/eng/ir/library/pdf/tanshin202308_4q_eng.pdf' },
};

const H = 'Nota de prensa (HTML)';
const ann = 'También en la columna comparativa del informe del año siguiente.';
export const FIGURES: Fig[] = [
  // Inditex · ejercicio de febrero a enero · millones de euros
  { co: 'Inditex', fy: 'FY2025', metric: 'sales', value: 39864, src: 'itx25', page: '9' },
  { co: 'Inditex', fy: 'FY2025', metric: 'growth', value: 3.2, src: 'itx25', page: '3' },
  { co: 'Inditex', fy: 'FY2025', metric: 'growthCC', value: 7.0, src: 'itx25', page: '3' },
  { co: 'Inditex', fy: 'FY2025', metric: 'gp', value: 23222, src: 'itx25', page: '9' },
  { co: 'Inditex', fy: 'FY2025', metric: 'gm', value: 58.3, src: 'itx25', page: '9' },
  { co: 'Inditex', fy: 'FY2025', metric: 'ebit', value: 7997, src: 'itx25', page: '9' },
  { co: 'Inditex', fy: 'FY2025', metric: 'ebitM', value: 20.1, src: 'itx25', page: '9' },
  { co: 'Inditex', fy: 'FY2025', metric: 'net', value: 6220, src: 'itx25', page: '9' },
  { co: 'Inditex', fy: 'FY2025', metric: 'inv', value: 3249, src: 'itx25', page: '10' },
  { co: 'Inditex', fy: 'FY2025', metric: 'stores', value: 5460, src: 'itx25', page: '3', note: '4.310 propias y 1.150 franquiciadas (anexo III, p. 14).' },
  { co: 'Inditex', fy: 'FY2025', metric: 'markets', value: 214, src: 'itx25', page: '8', note: 'Mercados con tienda u online.' },
  { co: 'Inditex', fy: 'FY2025', metric: 'online', value: 10700, src: 'itx25', page: '3', approx: true, note: 'Publicado como «10.7 billion».' },
  { co: 'Inditex', fy: 'FY2025', metric: 'onlineGrowth', value: 4.8, src: 'itx25', page: '3' },
  { co: 'Inditex', fy: 'FY2024', metric: 'sales', value: 38632, src: 'itx24', page: '10' },
  { co: 'Inditex', fy: 'FY2024', metric: 'growth', value: 7.5, src: 'itx24', page: '3' },
  { co: 'Inditex', fy: 'FY2024', metric: 'growthCC', value: 10.5, src: 'itx24', page: '3' },
  { co: 'Inditex', fy: 'FY2024', metric: 'gp', value: 22343, src: 'itx24', page: '10' },
  { co: 'Inditex', fy: 'FY2024', metric: 'gm', value: 57.8, src: 'itx24', page: '10' },
  { co: 'Inditex', fy: 'FY2024', metric: 'ebit', value: 7554, src: 'itx24', page: '10' },
  { co: 'Inditex', fy: 'FY2024', metric: 'ebitM', value: 19.6, src: 'itx24', page: '10' },
  { co: 'Inditex', fy: 'FY2024', metric: 'net', value: 5866, src: 'itx24', page: '10' },
  { co: 'Inditex', fy: 'FY2024', metric: 'inv', value: 3321, src: 'itx24', page: '5' },
  { co: 'Inditex', fy: 'FY2024', metric: 'stores', value: 5563, src: 'itx24', page: '3' },
  { co: 'Inditex', fy: 'FY2024', metric: 'markets', value: 214, src: 'itx24', page: '8' },
  { co: 'Inditex', fy: 'FY2024', metric: 'online', value: 10200, src: 'itx24', page: '3', approx: true, note: 'Publicado como «10.2 billion».' },
  { co: 'Inditex', fy: 'FY2024', metric: 'onlineGrowth', value: 12.0, src: 'itx24', page: '3' },
  { co: 'Inditex', fy: 'FY2023', metric: 'sales', value: 35947, src: 'itx23', page: '2 (impresa 8)', note: ann },
  { co: 'Inditex', fy: 'FY2023', metric: 'growth', value: 10.4, src: 'itx23p', page: H },
  { co: 'Inditex', fy: 'FY2023', metric: 'growthCC', value: 14.1, src: 'itx23p', page: H },
  { co: 'Inditex', fy: 'FY2023', metric: 'gp', value: 20762, src: 'itx23', page: '2 (impresa 8)', note: ann },
  { co: 'Inditex', fy: 'FY2023', metric: 'gm', value: 57.8, src: 'itx23', page: '2 (impresa 8)', note: ann },
  { co: 'Inditex', fy: 'FY2023', metric: 'ebit', value: 6809, src: 'itx23', page: '2 (impresa 8)', note: ann },
  { co: 'Inditex', fy: 'FY2023', metric: 'ebitM', value: 18.9, src: 'itx23', page: '2 (impresa 8)', note: ann },
  { co: 'Inditex', fy: 'FY2023', metric: 'net', value: 5381, src: 'itx23', page: '2 (impresa 8)', note: ann },
  { co: 'Inditex', fy: 'FY2023', metric: 'inv', value: 2966, src: 'itx23', page: '3 (impresa 9)', note: ann },
  { co: 'Inditex', fy: 'FY2023', metric: 'stores', value: 5692, src: 'itx23p', page: H },
  { co: 'Inditex', fy: 'FY2023', metric: 'markets', value: 213, src: 'itx23p', page: H },
  { co: 'Inditex', fy: 'FY2023', metric: 'online', value: 9100, src: 'itx23p', page: H, approx: true, note: 'Publicado como «€9.1 billion».' },
  { co: 'Inditex', fy: 'FY2023', metric: 'onlineGrowth', value: 16, src: 'itx23p', page: H },
  { co: 'Inditex', fy: 'FY2022', metric: 'sales', value: 32569, src: 'itx22', page: '3 (impresa 18)', note: ann },
  { co: 'Inditex', fy: 'FY2022', metric: 'growth', value: 17.5, src: 'itx22p', page: H },
  { co: 'Inditex', fy: 'FY2022', metric: 'growthCC', value: 18, src: 'itx22p', page: H },
  { co: 'Inditex', fy: 'FY2022', metric: 'gp', value: 18559, src: 'itx22', page: '3 (impresa 18)' },
  { co: 'Inditex', fy: 'FY2022', metric: 'gm', value: 57.0, src: 'itx22', page: '3 (impresa 18)' },
  { co: 'Inditex', fy: 'FY2022', metric: 'ebit', value: 5520, src: 'itx22', page: '3 (impresa 18)', note: 'Después de una provisión de 231 M€ por Rusia y Ucrania.' },
  { co: 'Inditex', fy: 'FY2022', metric: 'ebitM', value: 16.9, src: 'itx23', page: '2 (impresa 8)', note: 'Comparativo publicado en los anexos de FY2023.' },
  { co: 'Inditex', fy: 'FY2022', metric: 'net', value: 4130, src: 'itx22', page: '3 (impresa 18)' },
  { co: 'Inditex', fy: 'FY2022', metric: 'inv', value: 3191, src: 'itx22', page: '7 (impresa 22)', note: ann },
  { co: 'Inditex', fy: 'FY2022', metric: 'stores', value: 5815, src: 'itx22p', page: H },
  { co: 'Inditex', fy: 'FY2022', metric: 'markets', value: 213, src: 'itx22p', page: H },
  { co: 'Inditex', fy: 'FY2022', metric: 'online', value: 7800, src: 'itx22p', page: H, approx: true, note: 'Publicado como «€7.8 billion».' },
  { co: 'Inditex', fy: 'FY2022', metric: 'onlineGrowth', value: 4, src: 'itx22p', page: H },

  // H&M · ejercicio de diciembre a noviembre · millones de coronas suecas (SEK)
  { co: 'H&M', fy: 'FY2025', metric: 'sales', value: 228285, src: 'hm25', page: '3' },
  { co: 'H&M', fy: 'FY2025', metric: 'growth', value: -3, src: 'hm25', page: '5', note: 'Tabla de ventas por región, variación anual en SEK.' },
  { co: 'H&M', fy: 'FY2025', metric: 'growthCC', value: 2, src: 'hm25', page: '3', note: 'En monedas locales.' },
  { co: 'H&M', fy: 'FY2025', metric: 'gp', value: 121821, src: 'hm25', page: '3' },
  { co: 'H&M', fy: 'FY2025', metric: 'gm', value: 53.4, src: 'hm25', page: '3' },
  { co: 'H&M', fy: 'FY2025', metric: 'ebit', value: 18395, src: 'hm25', page: '3' },
  { co: 'H&M', fy: 'FY2025', metric: 'ebitM', value: 8.1, src: 'hm25', page: '3' },
  { co: 'H&M', fy: 'FY2025', metric: 'net', value: 12158, src: 'hm25', page: '16', note: 'Atribuible a los accionistas de la matriz; resultado del grupo 12.085.' },
  { co: 'H&M', fy: 'FY2025', metric: 'inv', value: 35427, src: 'hm25', page: '9' },
  { co: 'H&M', fy: 'FY2025', metric: 'stores', value: 4101, src: 'hm25', page: '10', note: '253 operadas por socios franquiciados.' },
  { co: 'H&M', fy: 'FY2025', metric: 'markets', value: 81, src: 'hm25a', page: '4', note: 'Incluye socios franquiciados; venta online en 61 mercados.' },
  { co: 'H&M', fy: 'FY2025', metric: 'onlineShare', value: 30, src: 'hm25', page: '5', approx: true, note: 'Publicado como «just over 30 percent».' },
  { co: 'H&M', fy: 'FY2024', metric: 'sales', value: 234478, src: 'hm24', page: '3' },
  { co: 'H&M', fy: 'FY2024', metric: 'growth', value: -1, src: 'hm24', page: '5', note: 'Tabla de ventas por región, variación anual en SEK.' },
  { co: 'H&M', fy: 'FY2024', metric: 'growthCC', value: 1, src: 'hm24', page: '3', note: 'En monedas locales.' },
  { co: 'H&M', fy: 'FY2024', metric: 'gp', value: 125299, src: 'hm24', page: '3' },
  { co: 'H&M', fy: 'FY2024', metric: 'gm', value: 53.4, src: 'hm24', page: '3' },
  { co: 'H&M', fy: 'FY2024', metric: 'ebit', value: 17306, src: 'hm24', page: '3' },
  { co: 'H&M', fy: 'FY2024', metric: 'ebitM', value: 7.4, src: 'hm24', page: '3' },
  { co: 'H&M', fy: 'FY2024', metric: 'net', value: 11621, src: 'hm24', page: '15', note: 'Atribuible a los accionistas de la matriz; resultado del grupo 11.584.' },
  { co: 'H&M', fy: 'FY2024', metric: 'inv', value: 40348, src: 'hm24', page: '3' },
  { co: 'H&M', fy: 'FY2024', metric: 'stores', value: 4253, src: 'hm24', page: '10', note: '258 operadas por socios franquiciados.' },
  { co: 'H&M', fy: 'FY2024', metric: 'markets', value: 79, src: 'hm24a', page: '4', note: 'Incluye socios franquiciados; la marca H&M tiene tiendas en 78 y venta online en 60.' },
  { co: 'H&M', fy: 'FY2024', metric: 'onlineShare', value: 30, src: 'hm24', page: '5', approx: true, note: 'Publicado como «around 30 percent».' },
  { co: 'H&M', fy: 'FY2023', metric: 'sales', value: 236035, src: 'hm23', page: '1' },
  { co: 'H&M', fy: 'FY2023', metric: 'growth', value: 6, src: 'hm23', page: '3' },
  { co: 'H&M', fy: 'FY2023', metric: 'growthCC', value: -1, src: 'hm23', page: '3', note: 'En monedas locales; sin Rusia y Bielorrusia, +1 %.' },
  { co: 'H&M', fy: 'FY2023', metric: 'gp', value: 120896, src: 'hm23', page: '1' },
  { co: 'H&M', fy: 'FY2023', metric: 'gm', value: 51.2, src: 'hm23', page: '1' },
  { co: 'H&M', fy: 'FY2023', metric: 'ebit', value: 14537, src: 'hm23', page: '1', note: 'Incluye 971 M SEK de resultado de asociadas (sobre todo la revalorización de Sellpy) y 177 M SEK del programa de incentivos HIP.' },
  { co: 'H&M', fy: 'FY2023', metric: 'ebitM', value: 6.2, src: 'hm23', page: '1' },
  { co: 'H&M', fy: 'FY2023', metric: 'net', value: 8745, src: 'hm24', page: '15', note: 'Reexpresado por la modificación de la NIC 12; publicado originalmente 8.752.' },
  { co: 'H&M', fy: 'FY2023', metric: 'inv', value: 37358, src: 'hm23', page: '6' },
  { co: 'H&M', fy: 'FY2023', metric: 'stores', value: 4369, src: 'hm23', page: '7', note: '282 operadas por socios franquiciados.' },
  { co: 'H&M', fy: 'FY2023', metric: 'markets', value: 78, src: 'hm23a', page: '9', note: 'Incluye socios franquiciados.' },
  { co: 'H&M', fy: 'FY2023', metric: 'onlineShare', value: 30, src: 'hm23', page: '3', approx: true, note: 'Publicado como «around 30 percent».' },
  { co: 'H&M', fy: 'FY2022', metric: 'sales', value: 223553, src: 'hm22', page: '1' },
  { co: 'H&M', fy: 'FY2022', metric: 'growth', value: 12, src: 'hm22', page: '1' },
  { co: 'H&M', fy: 'FY2022', metric: 'growthCC', value: 6, src: 'hm22', page: '1', note: 'En monedas locales.' },
  { co: 'H&M', fy: 'FY2022', metric: 'gp', value: 113277, src: 'hm22', page: '4', note: 'Reexpresado a 113.370 en el informe de 2023 (reclasificación a asociadas).' },
  { co: 'H&M', fy: 'FY2022', metric: 'gm', value: 50.7, src: 'hm22', page: '1' },
  { co: 'H&M', fy: 'FY2022', metric: 'ebit', value: 7169, src: 'hm22', page: '1', note: 'Incluye 2.591 M SEK de costes no recurrentes (salida de Rusia y programa de costes); ajustado, 9.760.' },
  { co: 'H&M', fy: 'FY2022', metric: 'ebitM', value: 3.2, src: 'hm22', page: '1' },
  { co: 'H&M', fy: 'FY2022', metric: 'net', value: 3566, src: 'hm22', page: '1', note: 'Íntegramente atribuible a los accionistas de la matriz (p. 17).' },
  { co: 'H&M', fy: 'FY2022', metric: 'inv', value: 42495, src: 'hm22', page: '7' },
  { co: 'H&M', fy: 'FY2022', metric: 'stores', value: 4465, src: 'hm22', page: '9', note: '288 de socios franquiciados; 175 cierres en Rusia y Bielorrusia.' },
  { co: 'H&M', fy: 'FY2022', metric: 'markets', value: 79, src: 'hm22a', page: '11', note: 'Venta online en 58 mercados.' },
  { co: 'H&M', fy: 'FY2022', metric: 'onlineShare', value: 30, src: 'hm22', page: '3', approx: true, note: 'Publicado como «around 30 percent».' },

  // Mango · ejercicio natural según sus notas · millones de euros
  { co: 'Mango', fy: '2025', metric: 'sales', value: 3800, src: 'mg25', page: H, approx: true, note: 'Publicado como «€3.8bn».' },
  { co: 'Mango', fy: '2025', metric: 'growth', value: 13, src: 'mg25', page: H },
  { co: 'Mango', fy: '2025', metric: 'growthCC', value: 16, src: 'mg25', page: H },
  { co: 'Mango', fy: '2025', metric: 'gm', value: 60.8, src: 'mg25', page: H },
  { co: 'Mango', fy: '2025', metric: 'ebitda', value: 722, src: 'mg25', page: H },
  { co: 'Mango', fy: '2025', metric: 'net', value: 242, src: 'mg25', page: H },
  { co: 'Mango', fy: '2025', metric: 'stores', value: 2931, src: 'mg25', page: H, note: 'Puntos de venta.' },
  { co: 'Mango', fy: '2025', metric: 'markets', value: 120, src: 'mg25', page: H, approx: true, note: '«More than 120».' },
  { co: 'Mango', fy: '2025', metric: 'onlineShare', value: 33, src: 'mg25', page: H, approx: true, note: '«Approximately a third».' },
  { co: 'Mango', fy: '2024', metric: 'sales', value: 3339, src: 'mg24', page: H },
  { co: 'Mango', fy: '2024', metric: 'growth', value: 7.6, src: 'mg24', page: H },
  { co: 'Mango', fy: '2024', metric: 'growthCC', value: 11.6, src: 'mg24', page: H },
  { co: 'Mango', fy: '2024', metric: 'gm', value: 60.7, src: 'mg24', page: H },
  { co: 'Mango', fy: '2024', metric: 'ebitda', value: 636, src: 'mg24', page: H },
  { co: 'Mango', fy: '2024', metric: 'net', value: 219, src: 'mg24', page: H },
  { co: 'Mango', fy: '2024', metric: 'stores', value: 2850, src: 'mg24', page: H, approx: true, note: '«Close to 2,850».' },
  { co: 'Mango', fy: '2024', metric: 'online', value: 1100, src: 'mg24', page: H, approx: true, note: '«Around 1.1 billion».' },
  { co: 'Mango', fy: '2024', metric: 'onlineShare', value: 33, src: 'mg24', page: H, approx: true, note: '«A third».' },
  { co: 'Mango', fy: '2023', metric: 'sales', value: 3104, src: 'mg23', page: H },
  { co: 'Mango', fy: '2023', metric: 'growth', value: 15, src: 'mg23', page: H },
  { co: 'Mango', fy: '2023', metric: 'growthCC', value: 20, src: 'mg23', page: H },
  { co: 'Mango', fy: '2023', metric: 'ebitda', value: 533, src: 'mg23', page: H, approx: true, note: '«Exceed 533 million».' },
  { co: 'Mango', fy: '2023', metric: 'net', value: 172.1, src: 'mg23', page: H },
  { co: 'Mango', fy: '2023', metric: 'stores', value: 2700, src: 'mg23', page: H, approx: true, note: '«Nearly 2,700».' },
  { co: 'Mango', fy: '2023', metric: 'online', value: 1037, src: 'mg23', page: H },
  { co: 'Mango', fy: '2023', metric: 'onlineShare', value: 33, src: 'mg23', page: H },
  { co: 'Mango', fy: '2022', metric: 'sales', value: 2688, src: 'mg22', page: H },
  { co: 'Mango', fy: '2022', metric: 'growth', value: 20.3, src: 'mg22', page: H },
  { co: 'Mango', fy: '2022', metric: 'gm', value: 56.9, src: 'mg22', page: H },
  { co: 'Mango', fy: '2022', metric: 'ebitda', value: 436.62, src: 'mg22', page: H },
  { co: 'Mango', fy: '2022', metric: 'net', value: 81, src: 'mg22', page: H },
  { co: 'Mango', fy: '2022', metric: 'stores', value: 2566, src: 'mg22', page: H },
  { co: 'Mango', fy: '2022', metric: 'online', value: 960, src: 'mg22', page: H },
  { co: 'Mango', fy: '2022', metric: 'onlineShare', value: 36, src: 'mg22', page: H },

  // Fast Retailing (UNIQLO, GU, Theory…) · ejercicio de septiembre a agosto · millones de yenes (JPY)
  { co: 'Fast Retailing', fy: 'FY2026', metric: 'sales', value: 3963389, src: 'fr26', page: '1', note: 'Ingresos (revenue).' },
  { co: 'Fast Retailing', fy: 'FY2026', metric: 'growth', value: 16.6, src: 'fr26', page: '1' },
  { co: 'Fast Retailing', fy: 'FY2026', metric: 'gp', value: 2188524, src: 'fr26', page: '11' },
  { co: 'Fast Retailing', fy: 'FY2026', metric: 'gm', value: 55.2, src: 'fr26p', page: '5' },
  { co: 'Fast Retailing', fy: 'FY2026', metric: 'ebit', value: 743128, src: 'fr26', page: '1', note: 'Resultado operativo NIIF.' },
  { co: 'Fast Retailing', fy: 'FY2026', metric: 'ebitM', value: 18.7, src: 'fr26', page: '2' },
  { co: 'Fast Retailing', fy: 'FY2026', metric: 'net', value: 542516, src: 'fr26', page: '1' },
  { co: 'Fast Retailing', fy: 'FY2026', metric: 'inv', value: 617243, src: 'fr26', page: '10' },
  { co: 'Fast Retailing', fy: 'FY2025', metric: 'sales', value: 3400539, src: 'fr25', page: '1' },
  { co: 'Fast Retailing', fy: 'FY2025', metric: 'growth', value: 9.6, src: 'fr25', page: '1' },
  { co: 'Fast Retailing', fy: 'FY2025', metric: 'gp', value: 1828858, src: 'fr25', page: '11' },
  { co: 'Fast Retailing', fy: 'FY2025', metric: 'gm', value: 53.8, src: 'fr25p', page: '5' },
  { co: 'Fast Retailing', fy: 'FY2025', metric: 'ebit', value: 564265, src: 'fr25', page: '1' },
  { co: 'Fast Retailing', fy: 'FY2025', metric: 'ebitM', value: 16.6, src: 'fr25', page: '2' },
  { co: 'Fast Retailing', fy: 'FY2025', metric: 'net', value: 433009, src: 'fr25', page: '1' },
  { co: 'Fast Retailing', fy: 'FY2025', metric: 'inv', value: 510958, src: 'fr25', page: '10' },
  { co: 'Fast Retailing', fy: 'FY2024', metric: 'sales', value: 3103836, src: 'fr24', page: '1' },
  { co: 'Fast Retailing', fy: 'FY2024', metric: 'growth', value: 12.2, src: 'fr24', page: '1' },
  { co: 'Fast Retailing', fy: 'FY2024', metric: 'gp', value: 1673071, src: 'fr24', page: '11' },
  { co: 'Fast Retailing', fy: 'FY2024', metric: 'gm', value: 53.9, src: 'fr24p', page: '5' },
  { co: 'Fast Retailing', fy: 'FY2024', metric: 'ebit', value: 500904, src: 'fr24', page: '1' },
  { co: 'Fast Retailing', fy: 'FY2024', metric: 'ebitM', value: 16.1, src: 'fr24', page: '2' },
  { co: 'Fast Retailing', fy: 'FY2024', metric: 'net', value: 371999, src: 'fr24', page: '1' },
  { co: 'Fast Retailing', fy: 'FY2024', metric: 'inv', value: 474460, src: 'fr24', page: '10' },
  { co: 'Fast Retailing', fy: 'FY2023', metric: 'sales', value: 2766557, src: 'fr23', page: '1' },
  { co: 'Fast Retailing', fy: 'FY2023', metric: 'growth', value: 20.2, src: 'fr23', page: '1' },
  { co: 'Fast Retailing', fy: 'FY2023', metric: 'gp', value: 1436360, src: 'fr23', page: '11' },
  { co: 'Fast Retailing', fy: 'FY2023', metric: 'gm', value: 51.9, src: 'fr24p', page: '5', note: 'Comparativo en la presentación de FY2024.' },
  { co: 'Fast Retailing', fy: 'FY2023', metric: 'ebit', value: 381090, src: 'fr23', page: '1' },
  { co: 'Fast Retailing', fy: 'FY2023', metric: 'ebitM', value: 13.8, src: 'fr23', page: '2' },
  { co: 'Fast Retailing', fy: 'FY2023', metric: 'net', value: 296229, src: 'fr23', page: '1' },
  { co: 'Fast Retailing', fy: 'FY2023', metric: 'inv', value: 449254, src: 'fr23', page: '10' },
];

export const COS: Co[] = ['Inditex', 'H&M', 'Mango', 'Fast Retailing'];
export const CUR: Record<Co, string> = { Inditex: 'M€', 'H&M': 'M SEK', Mango: 'M€', 'Fast Retailing': 'M JPY' };
export const YEARS: Record<Co, string[]> = {
  Inditex: ['FY2022', 'FY2023', 'FY2024', 'FY2025'], 'H&M': ['FY2022', 'FY2023', 'FY2024', 'FY2025'],
  Mango: ['2022', '2023', '2024', '2025'], 'Fast Retailing': ['FY2023', 'FY2024', 'FY2025', 'FY2026'],
};
export const PERIOD: Record<Co, string> = {
  Inditex: '1 de febrero – 31 de enero (FY2025 = feb 2025 – ene 2026)',
  'H&M': '1 de diciembre – 30 de noviembre (FY2025 = dic 2024 – nov 2025)',
  Mango: 'Ejercicio anual; las notas no indican las fechas',
  'Fast Retailing': '1 de septiembre – 31 de agosto (FY2026 = sep 2025 – ago 2026)',
};
export const METRIC: Record<Metric, { label: string; kind: 'money' | 'pct' | 'count' }> = {
  sales: { label: 'Ventas netas', kind: 'money' }, growth: { label: 'Crecimiento de ventas (publicado)', kind: 'pct' },
  growthCC: { label: 'Crecimiento a tipo de cambio constante / monedas locales', kind: 'pct' }, gp: { label: 'Beneficio bruto', kind: 'money' },
  gm: { label: 'Margen bruto', kind: 'pct' }, ebit: { label: 'Resultado operativo (EBIT)', kind: 'money' }, ebitM: { label: 'Margen operativo', kind: 'pct' },
  ebitda: { label: 'EBITDA', kind: 'money' }, net: { label: 'Beneficio neto atribuible', kind: 'money' }, inv: { label: 'Existencias a cierre', kind: 'money' },
  stores: { label: 'Tiendas a cierre', kind: 'count' }, markets: { label: 'Mercados', kind: 'count' }, online: { label: 'Ventas online', kind: 'money' },
  onlineGrowth: { label: 'Crecimiento de las ventas online', kind: 'pct' }, onlineShare: { label: 'Peso de la venta online', kind: 'pct' },
};

export const fig = (co: Co, fy: string, m: Metric) => FIGURES.find((x) => x.co === co && x.fy === fy && x.metric === m) ?? null;
export const val = (co: Co, fy: string, m: Metric) => fig(co, fy, m)?.value ?? null;
export const series = (co: Co, m: Metric) => YEARS[co].map((fy) => val(co, fy, m));
export const SRC_ORDER = Object.keys(SOURCES);
export const srcNo = (id: string) => SRC_ORDER.indexOf(id) + 1;

// Diferencias de definición que impiden comparar algunas cifras de forma directa.
export const CAVEATS: [string, string][] = [
  ['Ejercicios', 'Inditex cierra el 31 de enero, H&M el 30 de noviembre, Fast Retailing el 31 de agosto y Mango no publica las fechas. FY2025 de Inditex y de H&M se solapan diez meses.'],
  ['Moneda', 'Inditex y Mango publican en euros, H&M en coronas suecas y Fast Retailing en yenes. Las cifras absolutas no se convierten: se comparan márgenes, crecimientos e índices.'],
  ['Resultado operativo', 'El EBIT de Inditex excluye el resultado de sociedades por el método de participación; el resultado operativo de H&M lo incluye (en FY2023, +971 M SEK, sobre todo por Sellpy). Fast Retailing publica el resultado operativo NIIF y un «business profit» propio. Mango solo publica EBITDA.'],
  ['Partidas extraordinarias', 'Inditex FY2022 incluye una provisión de 231 M€ por Rusia y Ucrania. H&M FY2022 incluye 2.591 M SEK de costes no recurrentes. Ninguna cifra de esta página está ajustada.'],
  ['Reexpresiones', 'H&M reexpresó el beneficio de FY2023 (NIC 12) y el beneficio bruto de FY2022; se usa la cifra más reciente y se indica la original.'],
  ['Tiendas y mercados', 'Las tiendas incluyen franquicias en Inditex y H&M. Mango habla de «puntos de venta» en 2025. Inditex cuenta mercados con tienda u online; H&M cuenta mercados con presencia propia o franquiciada.'],
  ['Venta online', 'Inditex publica el importe (redondeado), H&M solo un porcentaje aproximado y Mango un porcentaje o un importe aproximado. No es una métrica homogénea.'],
];
