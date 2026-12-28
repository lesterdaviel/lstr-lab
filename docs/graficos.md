# Gráficos de la escena 3D

Comparativas antes/después desde las mismas cámaras: `docs/comparativas/`. La versión original es la etiqueta git `original`.

| Sistema | Dónde |
| --- | --- |
| Perfiles gráficos (Ultra, Balanced, Performance), ambientes, sonda de reflexión, fusión estática | `app/ui/scene/render.ts` |
| Materiales; los escaneados sustituyen a los de canvas al llegar | `app/ui/scene/materials.ts`, `public/tex` |
| Luz volumétrica (solo Ultra) | `app/ui/scene/volumetric.ts` |
| Suelo reflectante de recepción (solo Ultra, solo en recepción) | `app/ui/scene/planar.ts` |
| Carrocerías | `app/ui/scene/carbody.ts` |
| Personas: avatares bajo demanda sobre el esqueleto propio | `app/ui/scene/people.ts`, `public/models/people` |

Regenerar recursos: `scripts/textures.mjs` y `scripts/people-glb.mjs` (uso en la cabecera de cada uno). Licencias: `public/CREDITS.txt`.

Al medir FPS, cerrar juegos y otras aplicaciones con carga de GPU y dejar el vsync activado: sin límite de fotogramas
ANGLE satura su cola y las cifras no representan el uso real.
