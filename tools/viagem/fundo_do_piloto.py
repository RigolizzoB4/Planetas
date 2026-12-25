"""O que fica atrás do comandante no contraplano: o corredor de nervuras da cápsula até a escotilha por onde ele entrou, com as
luzes de serviço acesas. Sai já fora de foco, como numa lente aberta, e bem leve (frontend/public/viagem/fundo_do_piloto.webp).
Precisa de bpy, NumPy e OpenCV. Uso: python fundo_do_piloto.py <arquivo .webp> [largura] [amostras]"""
import math, os, random, sys, tempfile
import bpy, cv2, numpy as np
from mathutils import Vector

SAIDA, LARGURA, AMOSTRAS = sys.argv[1], *map(int, (sys.argv[2:] + ['1080', '48'][len(sys.argv) - 2:])[:2])
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
cena = bpy.context.scene


def material(nome, cor, rugoso=.5, metal=0.0, emite=0.0):
    m = bpy.data.materials.new(nome); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF'].inputs
    b['Base Color'].default_value = (*cor, 1); b['Roughness'].default_value = rugoso; b['Metallic'].default_value = metal
    if emite: b['Emission Color'].default_value = (*cor, 1); b['Emission Strength'].default_value = emite
    return m


def malha(nome, vertices, faces, m, liso=False):
    dados = bpy.data.meshes.new(nome); dados.from_pydata(vertices, [], faces); dados.materials.append(m)
    if liso: dados.shade_smooth()
    o = bpy.data.objects.new(nome, dados); cena.collection.objects.link(o); return o


def caixa(centro, tamanho, m, giro=0.0):
    x, y, z = (t / 2 for t in tamanho)
    o = malha('caixa', [(a * x, b * y, c * z) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m)
    o.location = centro; o.rotation_euler[1] = giro; bisel = o.modifiers.new('b', 'BEVEL'); bisel.width = .012; bisel.segments = 2; return o


def boca(angulo, raio):
    """Um ponto da seção da cápsula: um círculo achatado, com o piso reto."""
    x, z = math.cos(angulo) * raio * 1.12, math.sin(angulo) * raio * .92
    return x, max(z, -.72 * raio)


def anel(y, raio, espessura, fundura, m, n=96, secao=boca):
    """Uma argola de perfil quadrado, em volta do eixo do corredor."""
    perfil = [(raio, 0), (raio - espessura, .02), (raio - espessura, fundura - .02), (raio, fundura)]
    v = [(secao(k / n * math.tau, r)[0], y + d, secao(k / n * math.tau, r)[1]) for k in range(n) for r, d in perfil]
    return malha('anel', v, [(4 * k + j, 4 * ((k + 1) % n) + j, 4 * ((k + 1) % n) + (j + 1) % 4, 4 * k + (j + 1) % 4) for k in range(n) for j in range(4)], m, True)


def luz(lugar, cor, forca, raio=.05):
    l = bpy.data.lights.new('luz', 'POINT'); l.energy = forca; l.color = cor; l.shadow_soft_size = raio
    o = bpy.data.objects.new('luz', l); o.location = lugar; cena.collection.objects.link(o)


CASCO, NERVURA = material('casco', (.050, .044, .038), .55, .5), material('nervura', (.34, .27, .20), .36, .85)
ESTOFO, SAFFRON = material('estofo', (.27, .235, .19), .85), material('saffron', (.62, .24, .035), .5)
AROS, PRETO = material('aros', (.50, .45, .37), .26, .95), material('preto', (.014, .014, .014), .6)
FITA, BORDA = material('fita', (1, .60, .28), emite=5), material('borda', (1, .62, .30), emite=1.5)
redondo = lambda a, r: (math.cos(a) * r, math.sin(a) * r)

# o corredor afunila até a antepara; cada vão tem duas almofadas e uma fita de luz atrás da nervura
VAOS, PASSO, INICIO = 4, .62, 1.7
raio_em = lambda y: 1.62 - .115 * (y - INICIO)
N = 96; ys = [INICIO + k * PASSO for k in range(VAOS + 1)]
malha('casco', [(boca(k / N * math.tau, raio_em(y))[0], y, boca(k / N * math.tau, raio_em(y))[1]) for y in ys for k in range(N)],
      [(j * N + k, j * N + (k + 1) % N, (j + 1) * N + (k + 1) % N, (j + 1) * N + k) for j in range(VAOS) for k in range(N)], CASCO, True)
for j, y in enumerate(ys):
    r = raio_em(y); anel(y, r, .115, .10, NERVURA); anel(y + .115, r - .004, .016, .02, FITA if j % 2 else SAFFRON)
    if j == VAOS: break
    for lado in (-1, 1):
        for z, alto in ((.52, .30), (.12, .34), (-.30, .34)):
            x = lado * (r * 1.12 * math.cos(math.asin(min(abs(z) / (r * .92), .99))) - .06)
            caixa((x, y + PASSO / 2 + .05, z), (.07, PASSO - .19, alto), ESTOFO if (j + (z > 0)) % 3 else PRETO, lado * z * -.5)
    for k in range(3):  # luzinhas de serviço
        lado = random.choice((-1, 1)); z = random.uniform(-.45, .6); x = lado * (r * 1.12 * math.cos(math.asin(min(abs(z) / (r * .92), .99))) - .13)
        caixa((x, y + random.uniform(.15, .45), z), (.02, .022, .022), material(f'l{j}{k}', random.choice([(1, .55, .16), (1, .72, .34), (.30, 1, .62), (1, .30, .12)]), emite=random.uniform(14, 34)))

# a antepara e a escotilha, com o volante
fim = ys[-1]; r = raio_em(fim)
malha('antepara', [(boca(k / N * math.tau, r)[0], fim + .08, boca(k / N * math.tau, r)[1]) for k in range(N)], [tuple(range(N))], CASCO)
anel(fim - .05, .66, .10, .16, AROS, secao=redondo); anel(fim - .02, .555, .022, .06, BORDA, secao=redondo)
malha('porta', [(*[(c * .52) for c in (math.cos(k / N * math.tau),)], fim + .02, math.sin(k / N * math.tau) * .52) for k in range(N)], [tuple(range(N))], NERVURA)
anel(fim - .13, .27, .045, .045, AROS, secao=redondo)
for k in range(3): caixa((0, fim - .11, 0), (.50, .035, .035), AROS, k * math.pi / 3)
for k in range(12): a = k / 12 * math.tau; caixa((math.cos(a) * .62, fim - .07, math.sin(a) * .62), (.045, .05, .045), PRETO, a)
caixa((0, fim / 2 + .6, -.735 * 1.45), (1.1, VAOS * PASSO, .03), PRETO)

luz((0, 1.3, .45), (1, .74, .48), 7, .3)           # o que sobra da luz do painel
luz((-.75, fim - .7, .62), (1, .56, .24), 13, .08); luz((.75, fim - .7, .62), (1, .56, .24), 13, .08)
luz((0, fim - .5, .35), (1, .62, .32), 5, .15)

c = bpy.data.cameras.new('c'); c.sensor_width = 36; c.lens = 23.1; o = bpy.data.objects.new('c', c); cena.collection.objects.link(o); cena.camera = o
o.rotation_euler = Vector((0, 1, 0)).to_track_quat('-Z', 'Y').to_euler()
mundo = bpy.data.worlds.new('m'); cena.world = mundo; mundo.use_nodes = True; mundo.node_tree.nodes['Background'].inputs[1].default_value = 0
cena.render.engine = 'CYCLES'; cena.cycles.samples = AMOSTRAS; cena.cycles.use_denoising = True; cena.cycles.sample_clamp_indirect = 4
cena.render.resolution_x, cena.render.resolution_y = LARGURA, LARGURA * 5 // 8
cena.render.image_settings.file_format = 'HDR'; cena.render.filepath = os.path.join(tempfile.mkdtemp(), 'fundo.hdr')
bpy.ops.render.render(write_still=True)

# fora de foco: cada ponto vira um disco, na luz de verdade, e não na já gravada; assim as luzinhas viram círculos inteiros
img = np.minimum(cv2.imread(cena.render.filepath, cv2.IMREAD_UNCHANGED), 14); raio = LARGURA / 1440 * 13
lado = int(raio) * 2 + 3; yy, xx = np.mgrid[:lado, :lado] - lado // 2; disco = np.clip(raio + .5 - np.hypot(xx, yy), 0, 1).astype('f4')
img = cv2.filter2D(img, -1, disco / disco.sum(), borderType=cv2.BORDER_REFLECT)
claro = 1 - np.exp(-img * 1.25); srgb = np.where(claro <= .0031308, claro * 12.92, 1.055 * np.maximum(claro, 1e-6) ** (1 / 2.4) - .055)
assert cv2.imwrite(SAIDA, (srgb * 255).round().astype('u1'), [cv2.IMWRITE_WEBP_QUALITY, 86]); print('pronto', os.path.getsize(SAIDA))
