# Hornea con Cycles los mapas repetibles de moqueta, tejido, panel acústico y corteza a partir de relieve modelado.
#   blender -b --factory-startup -P scripts/horneado.py -- <carpeta de salida>
# Salen <material>_basecolor.png (sRGB, sin sombras), _normal.png (tangente OpenGL +Y) y _orm.png (R oclusión, G rugosidad,
# B metalicidad). Después: node scripts/ktx2.mjs bake <carpeta>. Relieve original del proyecto; medidas aproximadas.
import bpy, sys, os
import numpy as np

OUT = sys.argv[sys.argv.index('--') + 1]
os.makedirs(OUT, exist_ok=True)
N = 512          # píxeles del mapa
M = 96           # margen de relieve repetido a cada lado: la oclusión no nota el borde de la tesela
rng = np.random.default_rng(7)
u, v = np.meshgrid((np.arange(N) + 0.5) / N, (np.arange(N) + 0.5) / N)  # v hacia arriba, como las imágenes de Blender

def noise(cells):
    """Ruido de valor periódico, suave, 0..1."""
    g = rng.random((cells, cells))
    x, y = u * cells, v * cells
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    f, h = x - i, y - j
    f, h = f * f * (3 - 2 * f), h * h * (3 - 2 * h)
    at = lambda a, b: g[b % cells, a % cells]
    return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - h) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * h

def moqueta():
    """Bucle de 28 x 28 por tesela: cada bucle con su altura, desvío y tono."""
    K = 28
    h = np.zeros((N, N)); tone = np.zeros((N, N))
    jx, jy, hh, tt = (rng.random((K, K)) for _ in range(4))
    cx, cy = np.floor(u * K).astype(int), np.floor(v * K).astype(int)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            a, b = (cx + dx) % K, (cy + dy) % K
            px = cx + dx + 0.5 + (jx[b, a] - 0.5) * 0.35 + 0.25 * ((cy + dy) % 2)
            py = cy + dy + 0.5 + (jy[b, a] - 0.5) * 0.3
            r2 = ((u * K - px) / 0.72) ** 2 + ((v * K - py) / 0.56) ** 2
            z = np.sqrt(np.clip(1 - r2, 0, 1)) * (0.75 + 0.25 * hh[b, a])
            tone = np.where(z > h, tt[b, a], tone); h = np.maximum(h, z)
    k = (0.86 + 0.2 * tone + 0.08 * (noise(8) - 0.5))[..., None]
    return h * 0.022, k * np.array([0.085, 0.096, 0.122]), 0.97 - 0.05 * h

def tejido():
    """Ligamento tafetán de 32 x 32 hilos."""
    K = 32
    x, y = u * K, v * K
    warp = np.sqrt(np.clip(1 - ((x % 1 - 0.5) / 0.47) ** 2, 0, 1)); weft = np.sqrt(np.clip(1 - ((y % 1 - 0.5) / 0.47) ** 2, 0, 1))
    s = np.where((np.floor(x) + np.floor(y)) % 2 == 0, 1, -1)
    a = warp * (0.55 + 0.45 * s * np.abs(np.sin(np.pi * y))); b = weft * (0.55 - 0.45 * s * np.abs(np.sin(np.pi * x)))
    h = np.maximum(a, b)
    tx, ty = rng.random(K), rng.random(K)
    t = np.where(a > b, tx[np.floor(x).astype(int)], ty[np.floor(y).astype(int)])
    k = (0.8 + 0.16 * t + 0.08 * (noise(64) - 0.5))[..., None]
    return h * 0.014, k * np.array([1.0, 0.985, 0.965]), 0.93 - 0.06 * h

def panel():
    """Fieltro PET fresado: cuatro acanaladuras en V por tesela sobre fibra prensada."""
    g = np.abs((u * 4) % 1 - 0.5) * 2                     # 0 en el centro de la lama, 1 en la ranura
    groove = np.clip((g - 0.72) / 0.28, 0, 1)
    fib = noise(128) * 0.6 + noise(64) * 0.4
    h = 1 - groove ** 1.3 + (fib - 0.5) * 0.09
    k = (0.88 + 0.16 * (fib - 0.5))[..., None]
    return h * 0.045, k * np.array([1.0, 0.99, 0.98]), 0.94 - 0.03 * fib

def corteza():
    """Placas verticales separadas por fisuras que se ramifican."""
    w = (noise(6) - 0.5) * 0.10 + (noise(12) - 0.5) * 0.05
    K = 9
    x = (u + w) * K
    c = np.floor(x).astype(int) % K
    cut = rng.random(K)[c]
    plate = 1 - np.abs((x % 1) - 0.5) * 2                       # 0 en la fisura, 1 en el centro de la placa
    ring = np.abs(((v + w * 1.5) * 4 + cut) % 1 - 0.5) * 2      # roturas horizontales, desfasadas por placa
    h = np.clip(plate * 2.2, 0, 1) * (1 - 0.55 * np.clip((ring - 0.88) / 0.12, 0, 1)) * (0.78 + 0.22 * noise(32)) + 0.06 * noise(64)
    k = (0.8 + 0.3 * noise(8) + 0.12 * (noise(64) - 0.5))[..., None]
    return h * 0.05, k * np.array([0.118, 0.078, 0.05]), 0.96 - 0.06 * h

scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 48
scene.render.threads_mode = 'FIXED'
scene.render.threads = 6

def image(name, px, color):
    im = bpy.data.images.new(name, N, N, alpha=False, float_buffer=False)
    im.colorspace_settings.name = 'sRGB' if color else 'Non-Color'
    im.pixels.foreach_set(np.dstack([np.clip(px, 0, 1), np.ones((N, N))]).astype(np.float32).ravel())
    im.filepath_raw = os.path.join(OUT, name + '.png'); im.file_format = 'PNG'; im.save()

srgb = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.clip(c, 1e-6, None) ** (1 / 2.4) - 0.055)

def bake(name, h, base, rough):
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    P = N + 2 * M
    hp = np.pad(h, M, mode='wrap')
    xs = (np.arange(P) - M + 0.5) / N
    X, Y = np.meshgrid(xs, xs)
    me = bpy.data.meshes.new('alto')
    idx = np.arange(P * P).reshape(P, P)
    quads = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], -1).reshape(-1, 4)
    me.from_pydata(np.stack([X, Y, hp], -1).reshape(-1, 3).tolist(), [], quads.tolist())
    me.polygons.foreach_set('use_smooth', np.ones(len(quads), bool))
    hi = bpy.data.objects.new('alto', me); scene.collection.objects.link(hi)
    lo_me = bpy.data.meshes.new('bajo')
    lo_me.from_pydata([(0, 0, 0), (1, 0, 0), (1, 1, 0), (0, 1, 0)], [], [(0, 1, 2, 3)])
    uv = lo_me.uv_layers.new()
    for i, c in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]): uv.data[i].uv = c
    lo = bpy.data.objects.new('bajo', lo_me); scene.collection.objects.link(lo)
    mat = bpy.data.materials.new('m'); mat.use_nodes = True; lo_me.materials.append(mat)
    node = mat.node_tree.nodes.new('ShaderNodeTexImage'); mat.node_tree.nodes.active = node
    bpy.ops.object.select_all(action='DESELECT'); hi.select_set(True); lo.select_set(True); bpy.context.view_layer.objects.active = lo
    res = {}
    for kind in ('NORMAL', 'AO'):
        im = bpy.data.images.new(kind, N, N, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; node.image = im
        bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=0.2, max_ray_distance=0.5, margin=0, normal_space='TANGENT', normal_g='POS_Y')
        px = np.empty(N * N * 4, np.float32); im.pixels.foreach_get(px); res[kind] = px.reshape(N, N, 4)[..., :3]
    ao = res['AO'][..., 0]
    image(name + '_basecolor', srgb(base), True)
    image(name + '_normal', res['NORMAL'], False)
    image(name + '_orm', np.dstack([ao, rough, np.zeros((N, N))]), False)
    n = res['NORMAL']
    # Comprobaciones: normales hacia fuera, oclusión con rango real y canales donde toca.
    assert n[..., 2].mean() > 0.75 and ao.min() < 0.8 < ao.max(), (name, n[..., 2].mean(), ao.min(), ao.max())
    # +Y de OpenGL: donde la altura crece hacia arriba (v), el verde baja de 0,5.
    dy = np.roll(h, -1, 0) - np.roll(h, 1, 0)
    assert np.corrcoef(dy.ravel(), n[..., 1].ravel())[0, 1] < (-0.3 if name in ('moqueta', 'tejido') else 0.0), 'canal verde invertido'
    print('HORNEADO', name, 'AO %.2f-%.2f' % (ao.min(), ao.max()), 'rugosidad %.2f-%.2f' % (rough.min(), rough.max()))

for f in (moqueta, tejido, panel, corteza): bake(f.__name__, *f())
