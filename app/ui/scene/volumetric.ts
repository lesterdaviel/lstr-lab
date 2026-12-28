import type * as T from 'three';

type Three = typeof import('three');

// Luz volumétrica del sol: a media resolución se recorre el rayo de cada píxel y se acumula la niebla iluminada según
// el propio mapa de sombras, así que los haces nacen de huecos reales (copas, edificio) y nunca atraviesan un muro.
// La densidad cae con la altura. Se reconstruye a resolución completa con un filtro que respeta la profundidad.
const STEPS = 14;
const REACH = 46; // u; más allá manda la niebla de la escena
const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }';

export function makeVolumetric(THREE: Three, Kit: { Pass: typeof import('three/examples/jsm/postprocessing/Pass.js').Pass; FullScreenQuad: typeof import('three/examples/jsm/postprocessing/Pass.js').FullScreenQuad }, camera: T.PerspectiveCamera, sun: T.DirectionalLight, depth: () => T.Texture | null) {
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  const march = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { tDepth: { value: null }, tShadow: { value: null }, uSM: { value: new THREE.Matrix4() }, uIVP: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3() }, uCol: { value: new THREE.Color() } },
    vertexShader: vs,
    fragmentShader: `precision highp sampler2DShadow;
uniform sampler2D tDepth; uniform sampler2DShadow tShadow; uniform mat4 uSM, uIVP; uniform vec3 uCam, uSun, uCol; varying vec2 vUv;
void main(){
  float z = texture2D(tDepth, vUv).x;
  vec4 w = uIVP * vec4(vec3(vUv, z) * 2.0 - 1.0, 1.0);
  vec3 r = w.xyz / w.w - uCam;
  float len = length(r); vec3 d = r / len;
  len = min(len, ${REACH.toFixed(1)});
  float dt = len / ${STEPS.toFixed(1)};
  // Ruido de gradiente entrelazado: fijo en pantalla (sin parpadeo temporal); lo disuelve el filtro de subida.
  float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float s = 0.0;
  for (int i = 0; i < ${STEPS}; i++) {
    vec3 p = uCam + d * dt * (float(i) + n);
    vec3 c = (uSM * vec4(p, 1.0)).xyz;
    vec3 q = step(vec3(0.0), c) * step(c, vec3(1.0));
    float lit = q.x * q.y * q.z > 0.5 ? texture(tShadow, vec3(c.xy, c.z - 0.0006)) : 1.0;
    s += lit * exp(-max(p.y, 0.0) * 0.16) * dt;
  }
  float mu = dot(d, uSun);
  float ph = 0.18 + 1.2 * pow(max(mu, 0.0), 3.0) + 3.0 * pow(max(mu, 0.0), 24.0);
  gl_FragColor = vec4(uCol * s * ph, len);
}`,
  });
  const mixM = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { tDiffuse: { value: null }, tVol: { value: rt.texture }, tDepth: { value: null }, uPx: { value: new THREE.Vector2() }, uNF: { value: new THREE.Vector2() } },
    vertexShader: vs,
    fragmentShader: `uniform sampler2D tDiffuse, tVol, tDepth; uniform vec2 uPx, uNF; varying vec2 vUv;
void main(){
  vec4 c = texture2D(tDiffuse, vUv);
  float z = texture2D(tDepth, vUv).x;
  float e = min(uNF.x * uNF.y / (uNF.y - z * (uNF.y - uNF.x)), ${REACH.toFixed(1)});
  vec3 s = vec3(0.0); float k = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec4 v = texture2D(tVol, vUv + vec2(x, y) * uPx * 1.35);
    float w = exp(-abs(v.a - e) / (0.35 + e * 0.12));
    s += v.rgb * w; k += w;
  }
  gl_FragColor = vec4(c.rgb + s / max(k, 1e-3), c.a);
}`,
  });
  const pass = new (class extends Kit.Pass {
    materials = [march, mixM];
    q = new Kit.FullScreenQuad(march);
    q2 = new Kit.FullScreenQuad(mixM);
    override setSize(w: number, h: number) {
      rt.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1));
      mixM.uniforms.uPx.value.set(1 / rt.width, 1 / rt.height);
    }
    override render(r: T.WebGLRenderer, write: T.WebGLRenderTarget, read: T.WebGLRenderTarget) {
      const d = depth();
      const sm = (sun.shadow.map as T.WebGLRenderTarget | null)?.depthTexture;
      if (!d || !sm) return void ((mixM.uniforms.tVol.value = null), (this.needsSwap = false));
      this.needsSwap = true;
      const u = march.uniforms;
      u.tDepth.value = mixM.uniforms.tDepth.value = d;
      u.tShadow.value = sm;
      mixM.uniforms.tVol.value = rt.texture;
      u.uSM.value.copy(sun.shadow.matrix);
      u.uIVP.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
      u.uCam.value.setFromMatrixPosition(camera.matrixWorld);
      u.uSun.value.copy(sun.position).sub(sun.target.position).normalize();
      mixM.uniforms.uNF.value.set(camera.near, camera.far);
      r.setRenderTarget(rt);
      this.q.render(r);
      mixM.uniforms.tDiffuse.value = read.texture;
      r.setRenderTarget(this.renderToScreen ? null : write);
      this.q2.render(r);
    }
    override dispose() {
      rt.dispose();
      march.dispose();
      mixM.dispose();
      this.q.dispose();
      this.q2.dispose();
    }
  })();
  // Potencia por ambiente: con 0 no se dibuja nada.
  return { pass, set: (c: T.Color, k: number) => ((pass.enabled = k > 0.0001), march.uniforms.uCol.value.copy(c).multiplyScalar(k)) };
}
