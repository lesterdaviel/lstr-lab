import type * as T from 'three';

// Lectores de recursos comprimidos: texturas KTX2 (Basis, se quedan comprimidas en la GPU) y avatares con meshopt.
// Se piden la primera vez que hacen falta. El transcodificador (public/basis) es el que trae three, sin CDN.
export function makeLoaders(renderer: T.WebGLRenderer) {
  const make = async () => {
    const { KTX2Loader } = await import('three/examples/jsm/loaders/KTX2Loader.js');
    return new KTX2Loader().setTranscoderPath('/basis/').setWorkerLimit(2).detectSupport(renderer);
  };
  let k: ReturnType<typeof make> | null = null;
  const ktx2 = () => (k ??= make());
  return {
    texture: async (url: string): Promise<T.CompressedTexture> => (await ktx2()).loadAsync(url),
    model: async (url: string) => {
      const [{ GLTFLoader }, { MeshoptDecoder }, ktx] = await Promise.all([import('three/examples/jsm/loaders/GLTFLoader.js'), import('three/examples/jsm/libs/meshopt_decoder.module.js'), ktx2()]);
      return new GLTFLoader().setKTX2Loader(ktx).setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
    },
    dispose: () => void k?.then((l) => l.dispose(), () => {}),
  };
}
export type Loaders = ReturnType<typeof makeLoaders>;
