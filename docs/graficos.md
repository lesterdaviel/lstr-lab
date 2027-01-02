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

## Medidas de referencia

1 unidad = 1,75 m. Son cotas de proyecto, no de un edificio real: planta a planta 3,85 m, puertas 2,33 m, barandillas 1,12 m, mesas 0,74 m.

## Mapas horneados

Moqueta, tejido, panel acústico y corteza se modelan como relieve y se hornean con Cycles:

    blender -b --factory-startup -P scripts/horneado.py -- <carpeta>   # <material>_basecolor, _normal (+Y), _orm
    node scripts/ktx2.mjs bake <carpeta>                                # public/tex/512/<k>-{c,n,r}.ktx2

El albedo no lleva sombras: la oclusión va solo en el canal R. Tejido y panel son claros y los tiñe `M.cloth(color)`.

## Desgaste

`M.wear` modula rugosidad y tono según la posición, sin texturas nuevas. Cada marca tiene causa: paso en la moqueta de la 02, zapatos y roce en el mostrador, antebrazos en el tablero, lluvia en la torre y manos en las puertas.
