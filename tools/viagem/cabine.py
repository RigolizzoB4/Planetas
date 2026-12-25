"""Cabine da Aurora 7, feita no Blender (bpy) e assada em duas luzes: a da janela e a de dentro.
Uso: python cabine.py <pasta de trabalho> [amostras] [tamanho] [--previa | --sem-luz]
--sem-luz só exporta a malha de novo (as luzes já assadas continuam valendo se a forma não mudou).
Saida: cabine.glb (malha com UV, telas e placa), luz_janela.png, luz_interna.png e cabine.json (onde fica cada luz do painel).
Eixos: olho do piloto na origem, frente = +Y, alto = +Z, metros. No glTF a frente vira -Z."""
import bpy, json, math, random, sys
from mathutils import Matrix, Vector
OUT = sys.argv[1]; N_ = [int(a) for a in sys.argv[2:] if a.isdigit()]; AM = N_[0] if N_ else 128; TAM = N_[1] if len(N_) > 1 else 2048
random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; col = sc.collection
def mat(nome, cor, rug=.55, metal=0, emi=None, forca=0, var=.25):
    m = bpy.data.materials.new(nome); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = rug; b.inputs['Metallic'].default_value = metal
    if emi: b.inputs['Emission Color'].default_value = (*emi, 1); b.inputs['Emission Strength'].default_value = forca
    # variação de cor e sujeira nos cantos: sem isso a superfície parece plástico
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 9; n.inputs['Detail'].default_value = 9; n.inputs['Roughness'].default_value = .7
    r = nt.nodes.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = .3; r.inputs['From Max'].default_value = .7
    r.inputs['To Min'].default_value = 1 - var; r.inputs['To Max'].default_value = 1 + var
    ao = nt.nodes.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .035; ao.samples = 8
    p = nt.nodes.new('ShaderNodeMath'); p.operation = 'POWER'; p.inputs[1].default_value = 1.6
    q = nt.nodes.new('ShaderNodeMath'); q.operation = 'MULTIPLY'
    s = nt.nodes.new('ShaderNodeVectorMath'); s.operation = 'SCALE'; s.inputs[0].default_value = cor
    g = nt.nodes.new('ShaderNodeNewGeometry'); L = nt.links.new
    L(g.outputs['Position'], n.inputs['Vector']); L(n.outputs[0], r.inputs['Value']); L(ao.outputs['AO'], p.inputs[0])
    L(p.outputs[0], q.inputs[0]); L(r.outputs['Result'], q.inputs[1]); L(q.outputs[0], s.inputs['Scale']); L(s.outputs[0], b.inputs['Base Color'])
    return m
M = dict(estrutura=mat('estrutura', (.115, .112, .104)), casco=mat('casco', (.30, .30, .29), .7), painel=mat('painel', (.029, .034, .043), .5),
         couro=mat('couro', (.018, .018, .02), .8), areia=mat('areia', (.46, .43, .37), .6), saffron=mat('saffron', (.80, .36, .04), .5, var=.12),
         borda=mat('borda', (.0095, .0100, .0110), .4), aco=mat('aco', (.34, .35, .37), .35))
pecas = []
def fecha(o, m, bisel=0, seg=3, M4=None):
    o.data.materials.clear(); o.data.materials.append(M[m])
    if M4 is not None: o.matrix_world = M4 @ o.matrix_world
    bpy.context.view_layer.update()
    if bisel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bisel; b.segments = seg; b.limit_method = 'ANGLE'
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world)
    n = bpy.data.objects.new(o.name, me); col.objects.link(n); bpy.data.objects.remove(o)
    for f in me.polygons: f.use_smooth = True
    pecas.append(n); return n
def caixa(c, d, m, bisel=.008, M4=None, rot=None):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.matrix_world = Matrix.Translation(c) @ (rot or Matrix()) @ Matrix.Diagonal((*d, 1))
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return fecha(o, m, bisel, 3, M4)
def cil(c, r, h, m, eixo='Z', bisel=.003, M4=None, v=28):
    R = {'Z': Matrix(), 'X': Matrix.Rotation(math.pi / 2, 4, 'Y'), 'Y': Matrix.Rotation(math.pi / 2, 4, 'X')}[eixo]
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=v); o = bpy.context.object; o.matrix_world = Matrix.Translation(c) @ R
    return fecha(o, m, bisel, 2, M4)
def redondo(pts, raio, n=6):  # polígono com cantos arredondados
    out = []; k = len(pts)
    for i in range(k):
        p, a, b = Vector(pts[i]), Vector(pts[i - 1]), Vector(pts[(i + 1) % k]); u, w = (a - p).normalized(), (b - p).normalized()
        for j in range(n + 1):
            t = j / n; out.append((p + u * raio) * (1 - t) ** 2 + p * 2 * t * (1 - t) + (p + w * raio) * t ** 2)
    return out
def chapa(fora, furos, esp, m, M4, bisel=.012, rf=.02, ri=.07):  # chapa no plano XY local, com furos
    cu = bpy.data.curves.new('chapa', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = esp / 2; cu.bevel_depth = bisel; cu.bevel_resolution = 3
    for pts, r in [(fora, rf)] + [(f, ri) for f in furos]:
        q = redondo(pts, r); s = cu.splines.new('POLY'); s.points.add(len(q) - 1); s.use_cyclic_u = True
        for p, v in zip(s.points, q): p.co = (v.x, v.y, 0, 1)
    o = bpy.data.objects.new('chapa', cu); col.objects.link(o); return fecha(o, m, M4=M4)
def tubo(pts, r, m):
    cu = bpy.data.curves.new('tubo', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 4; s = cu.splines.new('BEZIER'); s.bezier_points.add(len(pts) - 1)
    for b, p in zip(s.bezier_points, pts): b.co = p; b.handle_left_type = b.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('tubo', cu); col.objects.link(o); return fecha(o, m)
ret = lambda x0, y0, x1, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
def plano(o, x, y):  # matriz de um plano local: origem, eixo x, eixo y
    x, y = Vector(x).normalized(), Vector(y).normalized(); z = x.cross(y); return Matrix((( x.x, y.x, z.x, o[0]), (x.y, y.y, z.y, o[1]), (x.z, y.z, z.z, o[2]), (0, 0, 0, 1)))
luzes, telas = [], []
SUP = Matrix.Translation((0, 0, .021))  # face de fora das chapas do painel: tudo o que vai montado nele parte daqui
def luz(M4, x, y, cor, forma='q', tam=(.02, .013), grupo='painel'):
    """Uma luz do painel: soquete assado na malha; a parte que acende é desenhada no site."""
    M4 = M4 @ SUP
    if forma == 'q': caixa((x, y, .002), (tam[0] + .009, tam[1] + .009, .009), 'borda', .002, M4)
    else: cil((x, y, .002), tam[0] / 2 + .005, .009, 'aco', 'Z', .0015, M4, 20)
    p = M4 @ Vector((x, y, .0085)); q = M4.to_quaternion()
    luzes.append(dict(p=[round(v, 4) for v in (p.x, p.z, -p.y)], q=[round(v, 4) for v in (q.x, q.z, -q.y, q.w)], t=list(tam), c=cor, f=forma, g=grupo))
def tela(nome, M4, x, y, w, h):
    M4 = M4 @ SUP
    chapa(ret(x - w / 2 - .024, y - h / 2 - .024, x + w / 2 + .024, y + h / 2 + .024), [ret(x - w / 2, y - h / 2, x + w / 2, y + h / 2)], .016, 'borda', M4 @ Matrix.Translation((0, 0, .008)), .0034, .014, .007)
    telas.append((nome, M4 @ Matrix.Translation((x, y, -.004)), w, h))
# ---------- janela: três vidros em facetas
Z0, Z1 = -.27, .70
def vidro(a, b, furo, m='estrutura'):
    a, b = Vector((*a, 0)), Vector((*b, 0)); L = (b - a).length; M4 = plano((a + b) / 2, b - a, (0, 0, 1))
    chapa(ret(-L / 2, -.62, L / 2, 1.18), [furo(L)], .05, m, M4, .02, .004, .10)
    # moldura interna com parafusos
    f = furo(L); g = [(x * (1 + .055), .215 + (y - .215) * 1.085) for x, y in f]
    chapa(g, [f], .014, 'areia', M4 @ Matrix.Translation((0, 0, .052)), .004, .12, .10)
    for i in range(4):
        p, q = Vector(g[i]), Vector(g[(i + 1) % 4]); n = max(3, int((q - p).length / .13))
        for j in range(n):
            t = (j + .5) / n; v = p.lerp(q, t); c = Vector((0, .215)); v = v + (c - v).normalized() * .017
            cil((v.x, v.y, .064), .0062, .006, 'aco', 'Z', .0015, M4, 12)
    return M4
E_ = (-.80, 1.80); D_ = (.80, 1.80)
vidro(E_, D_, lambda L: [(-L / 2 + .10, Z0), (L / 2 - .10, Z0), (L / 2 - .17, Z1), (-L / 2 + .17, Z1)])
vidro((-1.78, .78), E_, lambda L: [(-L / 2 + .12, Z0 + .06), (L / 2 - .10, Z0), (L / 2 - .10, Z1), (-L / 2 + .22, Z1 - .10)])
vidro(D_, (1.78, .78), lambda L: [(-L / 2 + .10, Z0), (L / 2 - .12, Z0 + .06), (L / 2 - .22, Z1 - .10), (-L / 2 + .10, Z1)])
for s in (-1, 1):  # montantes entre os vidros
    cil((s * .80, 1.77, .2), .055, 1.9, 'estrutura', 'Z', .004); caixa((s * .787, 1.708, .215), (.018, .012, .98), 'saffron', .004)
# ---------- casco: paredes, teto e nervuras
for s in (-1, 1):
    caixa((s * 1.80, -.35, .2), (.06, 2.4, 2.4), 'casco', .01)
    for k, y in enumerate((.62, .15, -.35, -.9)): caixa((s * 1.735, y, .2), (.09, .07, 2.4), 'estrutura', .02)
    for z in (.33, .62): caixa((s * 1.765, .38, z), (.03, .34, .30), 'areia', .015)
    tubo([(s * 1.70, 1.0, .86), (s * 1.69, .5, .80), (s * 1.70, -.4, .84)], .022, 'aco'); tubo([(s * 1.68, .96, .80), (s * 1.665, .5, .735), (s * 1.68, -.4, .78)], .013, 'saffron')
caixa((0, .2, 1.16), (3.8, 3.6, .06), 'casco', .01); caixa((0, .2, -1.2), (3.8, 3.6, .06), 'couro', .01); caixa((0, -1.5, 0), (3.8, .06, 2.6), 'casco', .01)
for x in (-1.1, -.37, .37, 1.1): caixa((x, .5, 1.10), (.07, 2.6, .08), 'estrutura', .02)
# ---------- painel do teto, virado para o piloto
T = plano((0, 1.42, .625), (1, 0, 0), (0, -.55, .84))
chapa(ret(-.58, -.075, .58, .10), [], .03, 'painel', T, .012, .03)
for x in (-.60, .60): caixa((x, 0.01, 0), (.03, .20, .06), 'areia', .008, T)
for l in range(3):
    for i in range(19):
        x = -.50 + i * .0555
        r = random.random(); luz(T, x, -.04 + l * .045, 'a' if r < .5 else 's' if r < .8 else 'v' if r < .93 else 'r', 'q', (.026, .014), 'teto')
# ---------- painel principal
top, base = Vector((0, 1.44, -.335)), Vector((0, .93, -.76)); eixo = (top - base); C = (top + base) / 2; ALT = eixo.length
P = plano(C, (1, 0, 0), eixo)
PE = Matrix.Translation((-.80, C.y, C.z)) @ Matrix.Rotation(math.radians(33), 4, 'Z') @ Matrix.Translation((-.42, 0, 0)) @ P.to_3x3().to_4x4()
PD = Matrix.Translation((.80, C.y, C.z)) @ Matrix.Rotation(math.radians(-33), 4, 'Z') @ Matrix.Translation((.42, 0, 0)) @ P.to_3x3().to_4x4()
TY = .085
chapa(ret(-.82, -ALT / 2, .82, ALT / 2), [ret(-.27, TY - .135, .27, TY + .135), ret(-.71, TY - .115, -.36, TY + .115), ret(.36, TY - .115, .75, TY + .115)], .03, 'painel', P, .0055, .014, .007)
caixa((0, 0, -.06), (1.66, ALT + .04, .04), 'borda', .01, P)
tela('Tela_C', P, 0, TY, .54, .27); tela('Tela_E', P, -.535, TY, .35, .23); tela('Tela_D', P, .555, TY, .39, .23)
for Q, s in ((PE, -1), (PD, 1)):
    chapa(ret(-.44, -ALT / 2, .44, ALT / 2), [], .03, 'painel', Q, .0055, .014)
    for i in range(9):
        for j in range(5):
            x, y = -.33 + i * .066, -.10 + j * .062; r = random.random()
            luz(Q, x, y, 'a' if r < .45 else 's' if r < .72 else 'v' if r < .9 else 'r', 'q' if j % 2 else 'c', (.032, .02) if j % 2 else (.018, .018), 'lado')
    for i in range(4): cil((-.27 + i * .16, -.23, .036), .032, .035, 'aco', 'Z', .004, Q); caixa((-.27 + i * .16, -.23 + .014, .056), (.005, .026, .006), 'saffron', .001, Q)
# fileiras de luz sob e entre as telas
for i in range(24):
    x = -.76 + i * .0661; r = random.random(); luz(P, x, TY - .195, 's' if r < .5 else 'a' if r < .85 else 'v', 'q', (.044, .015))
for i in range(12):
    x = -.76 + i * .1382; luz(P, x, TY - .24, 'v' if i % 5 == 0 else 'r' if i == 7 else 'a', 'c', (.016, .016))
for s in (-1, 1):
    for j in range(6): luz(P, s * .315, TY - .10 + j * .04, 'savsva'[j], 'q', (.018, .018))
    for j in range(6): luz(P, .797 if s > 0 else -.765, TY - .10 + j * .04, 'aasvas'[j], 'q', (.026, .016))
for i in range(15):  # chaves de alavanca
    x = -.70 + i * .10; cil((x, TY - .30, .030), .011, .02, 'aco', 'Z', .002, P, 16); cil((x, TY - .30 + (.008 if i % 3 else -.008), .053), .0045, .035, 'areia', 'Z', .002, P, 10)
# viseira de couro com friso saffron e régua de luz por baixo
for M4, L in ((P, 1.70), (PE, .92), (PD, .92)):
    caixa((0, ALT / 2 + .012, .035), (L, .075, .15), 'couro', .020, M4); caixa((0, ALT / 2 + .006, .1125), (L - .06, .009, .006), 'saffron', .002, M4)
# manetes e manche
for x in (-.05, .05): cil((.36 + x, .80, -.62), .010, .20, 'aco', 'Z', .002); caixa((.36 + x, .80, -.52), (.055, .035, .05), 'saffron' if x > 0 else 'couro', .012)
caixa((.36, .80, -.73), (.24, .24, .06), 'estrutura', .02)
# ---------- junta tudo numa malha e abre as UVs
bpy.ops.object.select_all(action='DESELECT')
for o in pecas: o.select_set(True)
bpy.context.view_layer.objects.active = pecas[0]; bpy.ops.object.join(); cab = bpy.context.object; cab.name = 'Cabine'
# faces que o piloto nunca vê (de costas para ele) saem do arquivo
me = cab.data; import bmesh
bm = bmesh.new(); bm.from_mesh(me); fora = [f for f in bm.faces if f.normal.dot(f.calc_center_median()) > .02 * f.calc_center_median().length or f.calc_center_median().y < -1.45]
print('faces', len(bm.faces), 'fora', len(fora)); oculto = me.copy(); bmesh.ops.delete(bm, geom=fora, context='FACES'); bm.to_mesh(me); bm.free()
sombra = bpy.data.objects.new('Sombra', oculto); col.objects.link(sombra)  # a malha cheia continua barrando a luz
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=.0012); bpy.ops.object.mode_set(mode='OBJECT')
sombra.scale = (1.0006,) * 3; sombra.visible_camera = False
# ---------- luzes
def area(nome, loc, alvo, tam, w, cor, forma='RECTANGLE', tamy=None):
    l = bpy.data.lights.new(nome, 'AREA'); l.energy = w; l.color = cor; l.shape = forma; l.size = tam; l.size_y = tamy or tam
    o = bpy.data.objects.new(nome, l); o.location = loc; o.rotation_euler = (Vector(alvo) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); col.objects.link(o); return o
jan = [area('j1', (.9, 6, 2.6), (0, .6, -.4), 1.6, 1500, (1, .93, .82)), area('j2', (-2.5, 4.5, .6), (0, 1, 0), 2.5, 160, (.75, .86, 1))]
dentro = [area('d1', (0, .35, 1.05), (0, .7, -1), 1.5, 9, (1, .90, .76), tamy=.12), area('d2', (-1.2, .3, 1.0), (-1.5, .8, -.5), .8, 3.2, (1, .86, .68), tamy=.1), area('d3', (1.2, .3, 1.0), (1.5, .8, -.5), .8, 3.2, (1, .86, .68), tamy=.1)]
for M4, L in ((P, 1.55), (PE, .8), (PD, .8)):  # régua saffron sob a viseira
    p = M4 @ Vector((0, ALT / 2 - .035, .075)); a = M4 @ Vector((0, 0, 0)); dentro.append(area('r', p, a, L, 1.7 * L, (1, .62, .22), tamy=.012)); dentro[-1].rotation_euler = (M4.to_quaternion() @ (Vector((0, -1, -.45)).to_track_quat('-Z', 'X'))).to_euler()
    dentro[-1].data.size, dentro[-1].data.size_y = .012, L
for n, M4, w, h in telas: # brilho das telas
    c = M4 @ Vector((0, 0, .02)); dentro.append(area('t', c, M4 @ Vector((0, 0, 1)), w, 1.1 * w, (.95, .80, .58), tamy=h))
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.5, .6, .8, 1)
sc.render.engine = 'CYCLES'; sc.cycles.samples = AM; sc.cycles.device = 'CPU'; sc.cycles.max_bounces = 5; sc.cycles.use_adaptive_sampling = True; sc.cycles.sample_clamp_indirect = 4
sc.view_settings.view_transform = 'Standard'
if '--previa' in sys.argv:
    cam = bpy.data.cameras.new('c'); cam.sensor_fit = 'VERTICAL'; cam.angle = math.radians(56); co = bpy.data.objects.new('c', cam); co.rotation_euler = (math.radians(84), 0, 0); col.objects.link(co); sc.camera = co; cam.clip_start = .02
    sc.render.resolution_x, sc.render.resolution_y = 960, 540; sc.cycles.use_denoising = True; sombra.visible_camera = False; w.node_tree.nodes['Background'].inputs[1].default_value = .02
    for l in luzes:
        bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; q = l['q']; p = l['p']; o.location = (p[0], -p[2], p[1]); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (q[3], q[0], -q[2], q[1]); o.scale = (l['t'][0], l['t'][1], .004)
        m = bpy.data.materials.get('l' + l['c']) or bpy.data.materials.new('l' + l['c']); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value = {'a': (.9, .85, .75, 1), 's': (1, .45, .05, 1), 'v': (.2, .8, .4, 1), 'r': (1, .1, .05, 1)}[l['c']]; b.inputs['Emission Strength'].default_value = 2; o.data.materials.append(m)
    sc.view_settings.view_transform = 'AgX'; sc.render.filepath = OUT + '/previa.png'; bpy.ops.render.render(write_still=True); sys.exit()
def assa(nome, ligadas, ceu):
    for l in jan + dentro: l.hide_render = l not in ligadas
    w.node_tree.nodes['Background'].inputs[1].default_value = ceu
    im = bpy.data.images.new(nome, TAM, TAM, float_buffer=True, is_data=True)
    for m in M.values():
        n = m.node_tree.nodes.get('alvo') or m.node_tree.nodes.new('ShaderNodeTexImage'); n.name = 'alvo'; n.image = im; m.node_tree.nodes.active = n
    bpy.ops.object.select_all(action='DESELECT'); cab.select_set(True); bpy.context.view_layer.objects.active = cab
    bpy.ops.object.bake(type='COMBINED', pass_filter={'DIRECT', 'INDIRECT', 'DIFFUSE', 'GLOSSY'}, margin=6)
    import numpy as np
    a = np.empty(TAM * TAM * 4, 'f4'); im.pixels.foreach_get(a); np.save(f'{OUT}/{nome}.npy', a.reshape(TAM, TAM, 4)[::-1, :, :3]); print(nome, 'ok', flush=True)
sombra.hide_render = False
if '--sem-luz' not in sys.argv: assa('luz_janela', jan, .03); assa('luz_interna', dentro, 0)
# Acabamento de cada peça (polimento, metal), para o reflexo calculado no site: borracha, couro, tinta e metal se separam
ACAB = dict(estrutura=(.66, .5), casco=(.25, .1), painel=(.40, .13), couro=(.24, 0), areia=(.5, .55), saffron=(.55, .1), borda=(.14, 0), aco=(.85, 1))
nomes = [m.name for m in cab.data.materials]; at = cab.data.attributes.new('_ACAB', 'FLOAT_VECTOR', 'POINT')
for f in cab.data.polygons:
    for v in f.vertices: at.data[v].vector = (*ACAB[nomes[f.material_index]], 0)
# ---------- exporta: malha da cabine sem material, telas e a placa do logo
sombra.hide_viewport = True; cab.data.materials.clear()
objs = [cab]
def placa(nome, M4, w_, h_):
    me = bpy.data.meshes.new(nome); me.from_pydata([M4 @ Vector(p) for p in ((-w_ / 2, -h_ / 2, 0), (w_ / 2, -h_ / 2, 0), (w_ / 2, h_ / 2, 0), (-w_ / 2, h_ / 2, 0))], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(); 
    for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): uv.data[i].uv = c
    o = bpy.data.objects.new(nome, me); col.objects.link(o); objs.append(o)
for t in telas: placa(*t)
placa('Placa', P @ Matrix.Translation((0, ALT / 2 + .010, .1125)), .092, .056)
bpy.ops.object.select_all(action='DESELECT')
for o in objs: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT + '/cabine_bruta.glb', use_selection=True, export_materials='NONE', export_yup=True, export_attributes=True)
json.dump({'luzes': luzes}, open(OUT + '/cabine.json', 'w')); print('luzes', len(luzes))
