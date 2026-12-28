import type * as T from 'three';

type Three = typeof import('three');

// Reflejo planar selectivo: una única superficie (el suelo de piedra de recepción) y solo mientras se la mira de cerca.
// Dibuja la escena reflejada a un tercio de resolución, recortada por el plano del suelo, sin sombras nuevas ni
// recursión, y el material la mezcla según Fresnel y su propia rugosidad. Fuera de recepción no cuesta nada.
export function makePlanarFloor(THREE: Three, renderer: T.WebGLRenderer, scene: T.Scene, floor: T.Mesh, y: number) {
  const rt = new THREE.WebGLRenderTarget(512, 288, { type: THREE.HalfFloatType, samples: 2 });
  const cam = new THREE.PerspectiveCamera();
  const uni = { uMir: { value: rt.texture }, uMirM: { value: new THREE.Matrix4() }, uMirK: { value: 0 } };
  const m = (floor.material as T.MeshStandardMaterial).clone();
  const base = (floor.material as T.MeshStandardMaterial).onBeforeCompile;
  m.roughness = 0.4;
  m.onBeforeCompile = (sh, r) => {
    base.call(m, sh, r);
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uMirM;\nvarying vec4 vMir;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvMir = uMirM * modelMatrix * vec4(transformed, 1.0);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uMir; uniform float uMirK; varying vec4 vMir;')
      .replace(
        '#include <opaque_fragment>',
        `if (uMirK > 0.0) {
  vec2 mp = vMir.xy / vMir.w + normal.xz * 0.012;
  vec3 mc = vec3(0.0);
  for (int i = 0; i < 5; i++) { float a = float(i) * 2.399; mc += min(texture2D(uMir, mp + vec2(cos(a), sin(a)) * 0.0035 * sqrt(float(i))).rgb, vec3(4.0)); }
  float mf = 0.05 + 0.95 * pow(1.0 - saturate(dot(normal, geometryViewDir)), 4.0);
  outgoingLight = mix(outgoingLight, mc * 0.2, saturate(mf * 1.5 + 0.12) * uMirK * (1.0 - roughnessFactor * 0.6));
}
#include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => 'planarFloor';
  floor.material = m;
  const plane = new THREE.Plane();
  const clip = new THREE.Vector4();
  const q = new THREE.Vector4();
  const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const flip = new THREE.Matrix4().makeScale(1, -1, 1).setPosition(0, 2 * y, 0);
  let k = 0;
  let odd = false;
  return {
    dispose: () => rt.dispose(),
    // on: recepción abierta o visitante dentro. Se actualiza a fotogramas alternos.
    update(camera: T.PerspectiveCamera, on: boolean, dt: number) {
      k += ((on ? 1 : 0) - k) * Math.min(1, dt * 5);
      uni.uMirK.value = k < 0.01 ? 0 : k;
      odd = !odd;
      if (!on || odd || camera.position.y < y) return;
      const w = Math.min(960, Math.round(renderer.domElement.width / 2.5));
      const h = Math.round((w * renderer.domElement.height) / renderer.domElement.width);
      if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
      // Cámara reflejada: la vista se compone con la simetría del plano y se corrige la inversión en vertical.
      cam.matrixAutoUpdate = false;
      cam.matrixWorld.copy(flip).multiply(camera.matrixWorld).multiply(new THREE.Matrix4().makeScale(1, -1, 1));
      cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
      const p = cam.projectionMatrix.copy(camera.projectionMatrix);
      p.elements[9] *= -1; // el descentrado vertical de la vista también se refleja
      uni.uMirM.value.copy(bias).multiply(p).multiply(cam.matrixWorldInverse);
      plane.set(new THREE.Vector3(0, 1, 0), -(y + 0.004)).applyMatrix4(cam.matrixWorldInverse);
      clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
      const e = p.elements;
      q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
      clip.multiplyScalar(2 / clip.dot(q));
      e[2] = clip.x;
      e[6] = clip.y;
      e[10] = clip.z + 1;
      e[14] = clip.w;
      cam.projectionMatrixInverse.copy(p).invert();
      const prev = renderer.getRenderTarget();
      const sm = renderer.shadowMap.needsUpdate;
      const auto = scene.matrixWorldAutoUpdate;
      renderer.shadowMap.needsUpdate = false;
      floor.visible = false;
      cam.matrixWorldAutoUpdate = false;
      scene.matrixWorldAutoUpdate = true;
      renderer.setRenderTarget(rt);
      renderer.clear();
      renderer.render(scene, cam);
      renderer.setRenderTarget(prev);
      floor.visible = true;
      scene.matrixWorldAutoUpdate = auto;
      renderer.shadowMap.needsUpdate = sm;
    },
  };
}
