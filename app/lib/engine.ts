import { boot } from './boot';

// Motor 3D: three.js y sus complementos. Se pide en cuanto se decide mostrar el edificio, a la vez que el código de la
// escena y no después (en una red real cada eslabón de esa cascada costaba un viaje de ida y vuelta).
const request = () => {
  let got = 0;
  const load = <X>(p: Promise<X>) => p.then((m) => (boot.set('modules', ++got / 12), m));
  return Promise.all([
    load(import('three')),
    load(import('three/examples/jsm/controls/OrbitControls.js')),
    load(import('three/examples/jsm/geometries/RoundedBoxGeometry.js')),
    load(import('three/examples/jsm/postprocessing/EffectComposer.js')),
    load(import('three/examples/jsm/postprocessing/RenderPass.js')),
    load(import('three/examples/jsm/postprocessing/GTAOPass.js')),
    load(import('three/examples/jsm/postprocessing/UnrealBloomPass.js')),
    load(import('three/examples/jsm/postprocessing/OutputPass.js')),
    load(import('three/examples/jsm/postprocessing/ShaderPass.js')),
    load(import('three/examples/jsm/utils/BufferGeometryUtils.js')),
    load(import('three/examples/jsm/postprocessing/Pass.js')),
  ]);
};
let engine: ReturnType<typeof request> | null = null;
export const loadEngine = () => (engine ??= request());
