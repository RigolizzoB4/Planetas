"""Escotilha da Aurora 7 no Blender (bpy): batente e porta, com a luz assada numa textura só.
Uso: python escotilha.py <pasta de trabalho> [amostras] [tamanho]
Saida: escotilha_bruta.glb (nos Batente, Porta e Volante; a Porta gira na dobradica, que e a origem dela) e luz_escotilha.npy.
Eixos aqui: x = direita, z = alto, -y = para fora do casco. No glTF: x, y, z = para fora."""
import bpy, math, random, sys, numpy as np
from mathutils import Matrix, Vector
OUT = sys.argv[1]; n_ = [int(a) for a in sys.argv[2:] if a.isdigit()]; AM = n_[0] if n_ else 160; TAM = n_[1] if len(n_) > 1 else 2048
R = .112; random.seed(3)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; col = sc.collection
def mat(nome, cor, rug, metal, var=.22):
    m = bpy.data.materials.new(nome); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; L = nt.links.new
    b.inputs['Roughness'].default_value = rug; b.inputs['Metallic'].default_value = metal
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 28; n.inputs['Detail'].default_value = 8
    r = nt.nodes.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = .3; r.inputs['From Max'].default_value = .7; r.inputs['To Min'].default_value = 1 - var; r.inputs['To Max'].default_value = 1 + var
    ao = nt.nodes.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .016; ao.samples = 8
    p = nt.nodes.new('ShaderNodeMath'); p.operation = 'POWER'; p.inputs[1].default_value = 1.8
    # quina gasta: a normal arredondada se afasta da normal da face so nas arestas
    bv = nt.nodes.new('ShaderNodeBevel'); bv.inputs['Radius'].default_value = .0016; g = nt.nodes.new('ShaderNodeNewGeometry')
    d = nt.nodes.new('ShaderNodeVectorMath'); d.operation = 'DOT_PRODUCT'; q = nt.nodes.new('ShaderNodeMapRange'); q.inputs['From Min'].default_value = .985; q.inputs['From Max'].default_value = .90; q.inputs['To Max'].default_value = .75
    mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; s = nt.nodes.new('ShaderNodeVectorMath'); s.operation = 'SCALE'; s.inputs[0].default_value = cor
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs['B'].default_value = (.62, .58, .50, 1) if metal else (*[c * 2.2 for c in cor], 1)
    L(g.outputs['Position'], n.inputs['Vector']); L(n.outputs[0], r.inputs['Value']); L(ao.outputs['AO'], p.inputs[0]); L(p.outputs[0], mu.inputs[0]); L(r.outputs['Result'], mu.inputs[1]); L(mu.outputs[0], s.inputs['Scale'])
    L(bv.outputs[0], d.inputs[0]); L(g.outputs['Normal'], d.inputs[1]); L(d.outputs['Value'], q.inputs['Value']); L(q.outputs['Result'], mx.inputs['Factor']); L(s.outputs[0], mx.inputs['A']); L(mx.outputs['Result'], b.inputs['Base Color'])
    return m
M = dict(casco=mat('casco', (.40, .38, .34), .45, .35), escuro=mat('escuro', (.10, .105, .115), .5, .3), aco=mat('aco', (.55, .54, .52), .28, .9), borracha=mat('borracha', (.012, .012, .013), .85, 0), saffron=mat('saffron', (.78, .40, .06), .42, 0, .1), vidro=mat('vidro', (.02, .018, .014), .12, 0, .05))
def fecha(o, m, lista, M4=Matrix(), bisel=0, seg=3, liso=40):
    o.data.materials.clear(); o.data.materials.append(M[m]); o.matrix_world = M4 @ o.matrix_world; bpy.context.view_layer.update()
    if bisel: b = o.modifiers.new('b', 'BEVEL'); b.width = bisel; b.segments = seg; b.limit_method = 'ANGLE'
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); me.transform(o.matrix_world); n = bpy.data.objects.new('p', me); col.objects.link(n); bpy.data.objects.remove(o)
    n.select_set(True); bpy.context.view_layer.objects.active = n
    for f in me.polygons: f.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(liso)); n.select_set(False); lista.append(n); return n
def torno(perfil, m, lista, M4=Matrix(), n=144, liso=32):  # perfil: (raio, para fora), girado em volta do eixo da porta
    v = []; f = []; k = len(perfil)
    for i in range(n):
        a = 2 * math.pi * i / n
        for r, z in perfil: v.append((r * math.cos(a), -z, r * math.sin(a)))
    for i in range(n):
        for j in range(k - 1): a, b = i * k + j, ((i + 1) % n) * k + j; f.append((a, a + 1, b + 1, b))
    me = bpy.data.meshes.new('t'); me.from_pydata(v, [], f); me.validate(); o = bpy.data.objects.new('t', me); col.objects.link(o)
    bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-6); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); o.select_set(False)
    return fecha(o, m, lista, M4, .0011, 3, liso)
def anel(fora, dentro, z0, z1): return [(dentro, z0), (dentro, z1), (fora, z1), (fora, z0), (dentro, z0)]
def caixa(c, d, m, lista, M4=Matrix(), rot=0, bisel=.0012):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.matrix_world = Matrix.Rotation(rot, 4, 'Y') @ Matrix.Translation(c) @ Matrix.Diagonal((*d, 1)); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); return fecha(o, m, lista, M4, bisel)
def cil(c, r, h, m, lista, M4=Matrix(), eixo='Y', bisel=.0008, v=40, rot=0):
    E = {'Z': Matrix(), 'X': Matrix.Rotation(math.pi / 2, 4, 'Y'), 'Y': Matrix.Rotation(math.pi / 2, 4, 'X')}[eixo]
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=v); o = bpy.context.object; o.matrix_world = Matrix.Rotation(rot, 4, 'Y') @ Matrix.Translation(c) @ E; return fecha(o, m, lista, M4, bisel)
def rosca(c, r, tubo, m, lista, M4=Matrix()):
    bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=tubo, major_segments=96, minor_segments=16); o = bpy.context.object; o.matrix_world = Matrix.Translation(c) @ Matrix.Rotation(math.pi / 2, 4, 'X'); return fecha(o, m, lista, M4)
volta = lambda n, r, a0=0: [(math.cos(a0 + 2 * math.pi * i / n) * r, math.sin(a0 + 2 * math.pi * i / n) * r, a0 + 2 * math.pi * i / n) for i in range(n)]
# ---------- batente (y negativo = para fora)
B = []
torno([(R + .004, -.05), (R + .004, .026), (R + .012, .036), (R + .030, .036), (R + .036, .030), (R + .036, .012), (R + .056, .004), (R + .058, -.05)], 'casco', B)
torno(anel(R + .0225, R + .0135, .034, .0405), 'borracha', B); torno(anel(R + .0105, R + .005, .024, .0335), 'saffron', B)
for x, z, a in volta(24, R + .0465, .13): cil((x, -.010, z), .0036, .006, 'aco', B, v=6)
for a in (0, 90, 180, 270):  # ganchos em que os ferrolhos travam
    if a != 180: caixa((R + .045, -.026, 0), (.016, .030, .020), 'aco', B, rot=math.radians(a + 45))
for s in (-1, 1):  # corrimaos
    x = s * (R + .083); cil((x, -.030, 0), .0058, .176, 'saffron' if s > 0 else 'aco', B, eixo='Z', v=32)
    for z in (-.074, .074): cil((x, .006, z), .0050, .074, 'aco', B, v=28); cil((x, .030, z), .012, .010, 'casco', B, v=36)
for z in (-.050, .050):  # dobradicas
    cil((-R - .030, -.044, z), .0095, .038, 'aco', B, eixo='Z', v=40); caixa((-R - .040, -.020, z), (.022, .040, .024), 'casco', B)
# ---------- porta: origem na dobradica, fechada
P = []; D = Matrix.Translation((R + .030, 0, 0))
torno([(0, .012), (R - .040, .012), (R - .034, .016), (R - .006, .016), (R + .002, .022), (R + .014, .022), (R + .021, .016), (R + .021, -.001), (R + .015, -.006), (R - .004, -.006), (R - .010, .000), (R - .016, .004), (0, .004)], 'casco', P, D)
torno(anel(R + .012, R + .003, -.0095, -.004), 'borracha', P, D)
torno(anel(.052, .042, .010, .0215), 'aco', P, D); torno([(0, .0165), (.042, .0165), (.042, .010)], 'vidro', P, D); torno(anel(.0415, .0385, .015, .0185), 'saffron', P, D)
for x, z, a in volta(12, .047, .1): cil((x, -.0225, z), .0021, .0035, 'escuro', P, D, v=6)
for x, z, a in volta(20, R + .008): cil((x, -.0230, z), .0032, .005, 'aco', P, D, v=6)
# face de dentro: panela funda, nervuras, ferrolhos e volante
torno(anel(.040, .030, -.010, .006), 'aco', P, D)
for x, z, a in volta(8, 0):
    caixa(((.036 + R - .012) / 2, .003, 0), (R - .012 - .036, .017, .0085), 'casco', P, D, rot=a, bisel=.0022)
    caixa(((.036 + R - .012) / 2, -.001, 0), (R - .012 - .036, .008, .021), 'casco', P, D, rot=a, bisel=.0028)
for x, z, a in volta(8, 0, math.pi / 8):
    cil(((.030 + R + .004) / 2, .012, 0), .0036, R + .004 - .030, 'aco', P, D, eixo='X', rot=a, v=24); caixa((R - .020, .011, 0), (.018, .014, .017), 'escuro', P, D, rot=a, bisel=.002); caixa((R + .006, .012, 0), (.020, .010, .011), 'aco', P, D, rot=a, bisel=.0018)
cil((0, .020, 0), .011, .036, 'aco', P, D, v=48); cil((0, .040, 0), .0145, .008, 'escuro', P, D, v=48)
rosca((0, .036, 0), .043, .0052, 'saffron', P, D)
for x, z, a in volta(3, 0, math.pi / 2): cil((.022, .037, 0), .0034, .040, 'aco', P, D, eixo='X', rot=a, v=24)
for z in (-.050, .050): caixa((.020, .000, z), (.040, .014, .020), 'aco', P, bisel=.002); cil((0, 0, z * .52), .0095, .022, 'aco', P, eixo='Z', v=40)
# ---------- volante de fora: gira antes de a porta abrir (peca separada)
V = []; G = Matrix.Translation((R + .030, -.040, 0))
rosca((0, 0, 0), .070, .0062, 'saffron', V, G); cil((0, .004, 0), .0165, .030, 'aco', V, G, v=48, bisel=.002); cil((0, -.012, 0), .0105, .006, 'escuro', V, G, v=40)
cil((0, .012, 0), .0240, .012, 'casco', V, G, v=56, bisel=.002)
for x, z, a in volta(5, 0, math.pi / 2): cil((.042, 0, 0), .0042, .056, 'aco', V, G, eixo='X', rot=a, v=28); cil((.0665, 0, 0), .0078, .012, 'escuro', V, G, eixo='X', rot=a, v=28)
def junta(l, nome):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in l]; bpy.context.view_layer.objects.active = l[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = nome; return o
objs = [junta(B, 'Batente'), junta(P, 'Porta'), junta(V, 'Volante')]
def marca():
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; bpy.context.view_layer.objects.active = objs[0]
marca(); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(55), island_margin=.0014); bpy.ops.object.mode_set(mode='OBJECT')
def luz(loc, alvo, tam, forca, cor):
    l = bpy.data.lights.new('l', 'AREA'); l.size = tam; l.energy = forca; l.color = cor; o = bpy.data.objects.new('l', l); o.location = loc; o.rotation_euler = (Vector(alvo) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); col.objects.link(o)
# assa com a porta aberta, que e como o visitante a ve de perto
for por in objs[1:]: por.location = (-R - .030, -.044, 0); por.rotation_euler = (0, 0, -.95)
bpy.context.view_layer.update()
luz((.75, -1.0, .75), (-.1, 0, 0), .45, 11, (1, .86, .66)); luz((-1.1, -.55, .2), (-.2, -.1, 0), .5, 6.5, (1, .62, .32)); luz((-.5, .7, .5), (-.3, -.1, 0), .5, 5, (1, .70, .42)); luz((0, .10, 0), (0, -1, 0), .16, .55, (1, .82, .58))
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.36, .44, .62, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .16
sc.render.engine = 'CYCLES'; sc.cycles.samples = AM; sc.cycles.max_bounces = 4; sc.cycles.use_adaptive_sampling = True; sc.cycles.sample_clamp_indirect = 4
print('faces', sum(len(o.data.polygons) for o in objs), flush=True)
if '--previa' in sys.argv:
    cam = bpy.data.cameras.new('c'); cam.angle = math.radians(50); co = bpy.data.objects.new('c', cam); co.location = (-.10, -.85, .06); co.rotation_euler = (Vector((-.12, 0, 0)) - co.location).to_track_quat('-Z', 'Y').to_euler(); col.objects.link(co); sc.camera = co; cam.clip_start = .01
    sc.render.resolution_x, sc.render.resolution_y = 1000, 640; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'AgX'; sc.render.filepath = OUT + '/previa_escotilha.png'; bpy.ops.render.render(write_still=True); sys.exit()
im = bpy.data.images.new('luz', TAM, TAM, float_buffer=True, is_data=True)
for m in M.values(): n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = im; m.node_tree.nodes.active = n
marca(); bpy.ops.object.bake(type='COMBINED', pass_filter={'DIRECT', 'INDIRECT', 'DIFFUSE', 'GLOSSY', 'EMIT'}, margin=6)
a = np.empty(TAM * TAM * 4, 'f4'); im.pixels.foreach_get(a); np.save(f'{OUT}/luz_escotilha.npy', a.reshape(TAM, TAM, 4)[::-1, :, :3])
for o in objs: o.location = (0, 0, 0); o.rotation_euler = (0, 0, 0); o.data.materials.clear()
bpy.ops.export_scene.gltf(filepath=f'{OUT}/escotilha_bruta.glb', use_selection=True, export_materials='NONE', export_yup=True); print('ok')
