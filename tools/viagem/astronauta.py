"""Astronauta B4: traje Z2 da NASA (domínio público), sem insígnias, com a pintura de astronauta_tinta.py.
Uso: python astronauta.py <Z2.glb sem Draco> <pasta das texturas> <saida.glb> [--previa]"""
import bpy, math, sys
import numpy as np
from mathutils import Matrix, Vector
E, TEX, SAIDA = sys.argv[1:4]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=E)
o = next(x for x in bpy.context.scene.objects if x.type == 'MESH'); me = o.data
me.transform(o.matrix_world); o.parent = None; o.matrix_world = Matrix(); o.name = 'Traje'
def material(nome, cor, rug, bump=None):
    m = bpy.data.materials.new(nome); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rug
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{TEX}/{cor}'); nt.links.new(t.outputs[0], b.inputs['Base Color']); return m
def relevo(m):
    nt = m.node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{TEX}/traje_normal.png'); t.image.colorspace_settings.name = 'Non-Color'
    n = nt.nodes.new('ShaderNodeNormalMap'); n.inputs[0].default_value = .5; nt.links.new(t.outputs[0], n.inputs[1]); nt.links.new(n.outputs[0], nt.nodes['Principled BSDF'].inputs['Normal']); return m
mats = [relevo(material('Traje', 'traje_cor.png', .82)), material('Ombro', 'emblema_ombro.png', .7), material('Redondo', 'emblema_redondo.png', .7)]
me.materials.clear(); [me.materials.append(m) for m in mats]
visor = bpy.data.materials.new('Visor'); visor.use_nodes = True; b = visor.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.95, .55, .16, 1); b.inputs['Metallic'].default_value = 1; b.inputs['Roughness'].default_value = .08; me.materials.append(visor)
uv = me.uv_layers[0].data; P = 4096
def em(f, x0, y0, x1, y1):
    return all(x0 < uv[i].uv.x * P < x1 and y0 < (1 - uv[i].uv.y) * P < y1 for i in f.loop_indices)
def emblema(caixa, mat, giro):  # desfaz o giro da ilha e estica para a imagem inteira
    fs = [f for f in me.polygons if em(f, *caixa)]; ls = [i for f in fs for i in f.loop_indices]
    q = np.array([uv[i].uv for i in ls]); q[:, 1] = 1 - q[:, 1]; c = (q.max(0) + q.min(0)) / 2; a = math.radians(giro); R = np.array([[math.cos(a), -math.sin(a)], [math.sin(a), math.cos(a)]]); q = (q - c) @ R.T
    lo, hi = q.min(0), q.max(0); q = (q - lo) / (hi - lo)
    for i, (x, y) in zip(ls, q): uv[i].uv = (x, 1 - y)
    for f in fs: f.material_index = mat
    print('emblema', mat, len(fs), (hi - lo) * P); return fs
emblema((118, 2605, 275, 2795), 1, -90 + 14.5); emblema((54, 3512, 216, 3690), 2, 90); emblema((212, 3445, 350, 3595), 2, 90 - 14)
im = bpy.data.images['traje_cor.png']; px = np.empty(im.size[0] * im.size[1] * 4, 'f4'); im.pixels.foreach_get(px); px = px.reshape(im.size[1], im.size[0], 4)
def escuro(f): c = sum((uv[i].uv for i in f.loop_indices), Vector((0, 0))) / f.loop_total; return px[int(c.y * im.size[1]) % im.size[1], int(c.x * im.size[0]) % im.size[0], :3].mean() < .2
# visor: a calota escura da frente (os dois gomos maiores do capacete)
for f in me.polygons:
    if f.material_index == 0 and escuro(f) and (em(f, 2280, 1200, 3000, 1545) or em(f, 2280, 3140, 3000, 3490) or em(f, 1330, 520, 1960, 1115) or em(f, 1330, 2620, 1965, 3225)): f.material_index = 3
v = np.empty(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); c = Vector(((v.max(0) + v.min(0)) / 2).tolist()); me.transform(Matrix.Translation(-c))
for f in me.polygons: f.use_smooth = True
# sombra de contato (dobras do corpo, alças, mochila) assada e multiplicada na cor: é o que separa traje de boneco liso
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.world = sc.world or bpy.data.worlds.new('w'); sc.world.light_settings.distance = .30
ao = bpy.data.images.new('ao', 2048, 2048)
for m in me.materials: n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = ao; m.node_tree.nodes.active = n
# os emblemas e o visor usam outra imagem: não podem sujar a do traje
fora = bpy.data.images.new('fora', 64, 64)
for m in list(me.materials)[1:]: m.node_tree.nodes.active.image = fora
bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
bpy.ops.object.bake(type='AO', margin=12)
a = np.empty(2048 * 2048 * 4, 'f4'); ao.pixels.foreach_get(a); a = a.reshape(2048, 2048, 4)[..., 0]; a = np.where(a <= 0, 1, a) ** 1.15
a = np.kron(a, np.ones((2, 2), 'f4')); px[..., :3] *= a[..., None]; im.pixels.foreach_set(px.ravel()); im.update(); im.filepath_raw = f'{TEX}/traje_final.png'; im.file_format = 'PNG'; im.save()
for m in me.materials: m.node_tree.nodes.remove(m.node_tree.nodes.active)
print('faces', len(me.polygons), 'medidas', v.max(0) - v.min(0))
bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
if '--previa' not in sys.argv: bpy.ops.export_scene.gltf(filepath=SAIDA, use_selection=True, export_image_format='AUTO')
else:
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 40; sc.cycles.use_denoising = True; sc.render.resolution_x = 640; sc.render.resolution_y = 800
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.05, .06, .08, 1)
    for e, r, k in ((4, (.9, .1, .7), (1, .75, .5)), (1.2, (1.1, 0, -2), (.6, .7, 1))): l = bpy.data.lights.new('s', 'SUN'); l.energy = e; l.color = k; x = bpy.data.objects.new('s', l); x.rotation_euler = r; sc.collection.objects.link(x)
    cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; cam.angle = .55
    for k, (a, alvo, d) in enumerate(((20, (0, 0, .0), 4.2), (75, (0, 0, .45), 1.9), (-75, (0, 0, .45), 1.9), (180, (0, 0, .2), 3.6))):
        v = Vector((math.sin(math.radians(a)), -math.cos(math.radians(a)), .1)); co.location = Vector(alvo) + v * d; co.rotation_euler = (-v).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{SAIDA}_{k}.png'; bpy.ops.render.render(write_still=True)
