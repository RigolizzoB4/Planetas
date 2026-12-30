"""A fábrica do filme, de noite, pintada em camadas de luz. De perto, do pátio: uma imagem com tudo apagado e o luar, três só com
as luzes dela (o meio, os vizinhos, o resto) e duas com a luz dourada que chega, no alto e perto do telhado. De longe, para a
abertura: o luar e a luz branca que sai dela, no telhado e já no alto. No fim, do mesmo lugar: o luar, as janelas acesas e o
amanhecer. E os quadros de objetos: a visita do Comercial (dois capacetes e os documentos), a assinatura do contrato num tablet, as três notas,
a doca do comprador (o celular e o comprovante) e a mesa das provas (o tablet, a nota, o comprovante e o celular). E o caminhão parado na estrada. O site soma as camadas no tempo certo (fabrica.js). É uma fábrica inventada, e ninguém aparece nela.
Uso: PAPEIS=<pasta de papeis.py> blender -b -P fabrica.py -- <pasta de saída> [largura] [amostras] [só estas camadas]"""
import bpy, math, os, random, sys
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector, noise
ARG = sys.argv[sys.argv.index('--') + 1:]; SAI, L, AM = (ARG + ['2048', '96'][max(len(ARG) - 1, 0):])[:3]; L, AM, SO = int(L), int(AM), ARG[3:]; PAPEIS = os.environ['PAPEIS']; random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True); cena = bpy.context.scene; casa = cena.collection
def mat(nome, cor=(.05, .05, .05), rug=.6, metal=0.0, emite=None, forca=0.0):
    m = bpy.data.materials.new(nome); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*cor, 1); b.inputs['Roughness'].default_value = rug; b.inputs['Metallic'].default_value = metal
    if emite: b.inputs['Emission Color'].default_value = (*emite, 1); b.inputs['Emission Strength'].default_value = forca
    return m
def caixa(nome, centro, tam, m, giro=0.0):
    x, y, z = (t / 2 for t in tam); v = [(a * x, b * y, c * z) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]
    me = bpy.data.meshes.new(nome); me.from_pydata(v, [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]); me.materials.append(m)
    o = bpy.data.objects.new(nome, me); o.location = centro; o.rotation_euler[2] = giro; casa.objects.link(o); return o
def malha(nome, v, f, m): me = bpy.data.meshes.new(nome); me.from_pydata(v, [], f); me.materials.append(m); o = bpy.data.objects.new(nome, me); casa.objects.link(o); return o
def cilindro(nome, base, raio, alto, m, topo=None, n=40):
    t = topo or raio; v = [(base[0] + math.cos(k / n * 6.2832) * r, base[1] + math.sin(k / n * 6.2832) * r, base[2] + h) for r, h in ((raio, 0), (t, alto)) for k in range(n)]
    f = [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)] + [tuple(range(n, 2 * n))]; o = malha(nome, v, f, m)
    for p in o.data.polygons: p.use_smooth = len(p.vertices) == 4
    return o
# chapa ondulada: o relevo vem de uma onda, e a sujeira de um ruído
def chapa(nome, cor, passo=2.6):
    m = mat(nome, cor, .52, .35); nt = m.node_tree; b = nt.nodes['Principled BSDF']; g = nt.nodes.new('ShaderNodeTexCoord'); w = nt.nodes.new('ShaderNodeTexWave'); w.bands_direction = 'X'; w.inputs['Scale'].default_value = passo; nt.links.new(g.outputs['Object'], w.inputs[0])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .5; bp.inputs['Distance'].default_value = .06; nt.links.new(w.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal'])
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = .35; n.inputs['Detail'].default_value = 6; r = nt.nodes.new('ShaderNodeMapRange'); r.inputs['To Min'].default_value = .38; r.inputs['To Max'].default_value = .75; nt.links.new(g.outputs['Object'], n.inputs[0]); nt.links.new(n.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], b.inputs['Roughness']); return m
PAREDE, TELHADO, FERRO, TIJOLO = chapa('parede', (.10, .11, .12)), chapa('telhado', (.07, .075, .085), 1.6), mat('ferro', (.04, .042, .045), .45, .7), mat('tijolo', (.13, .065, .045), .85)
CONCRETO, BRANCO = mat('concreto', (.16, .155, .15), .8), mat('branco', (.55, .55, .53), .5)
# chão molhado: asfalto com poças
CHAO = mat('chao', (.028, .029, .032), .5); nt = CHAO.node_tree; b = nt.nodes['Principled BSDF']; g = nt.nodes.new('ShaderNodeTexCoord'); n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = .11; n.inputs['Detail'].default_value = 7; nt.links.new(g.outputs['Object'], n.inputs[0])
r = nt.nodes.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = .44; r.inputs['From Max'].default_value = .60; r.inputs['To Min'].default_value = .07; r.inputs['To Max'].default_value = .55; nt.links.new(n.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], b.inputs['Roughness'])
f = nt.nodes.new('ShaderNodeTexNoise'); f.inputs['Scale'].default_value = 9; f.inputs['Detail'].default_value = 5; nt.links.new(g.outputs['Object'], f.inputs[0]); bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .16; bp.inputs['Distance'].default_value = .03; nt.links.new(f.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal'])
malha('chao', [(-400, -200, 0), (400, -200, 0), (400, 500, 0), (-400, 500, 0)], [(0, 1, 2, 3)], CHAO)
for k in range(9): caixa(f'faixa{k}', (-30 + k * 7.5, -16, .006), (.16, 11, .012), BRANCO)

# luzes, por grupo: 1 o galpão do meio, 2 os vizinhos, 3 o resto do pátio
QUENTE = (1, .60, .27); VIDROS = {}; LAMPADAS = {n: [] for n in range(1, 17)}
class No:  # contas com nós: a * 2 + b monta a árvore do material
    def __init__(self, nt, sai): self.nt, self.sai = nt, sai
    def conta(self, op, *q):
        m = self.nt.nodes.new('ShaderNodeMath'); m.operation = op
        for k, x in enumerate((self, *q)): self.nt.links.new(x.sai, m.inputs[k]) if isinstance(x, No) else setattr(m.inputs[k], 'default_value', x)
        return No(self.nt, m.outputs[0])
    __add__ = __radd__ = lambda a, b: a.conta('ADD', b); __mul__ = __rmul__ = lambda a, b: a.conta('MULTIPLY', b); __sub__ = lambda a, b: a.conta('SUBTRACT', b); __truediv__ = lambda a, b: a.conta('DIVIDE', b)
    menor = lambda a, b: a.conta('LESS_THAN', b); maior = lambda a, b: a.conta('GREATER_THAN', b)
    def faixa(self, passo, largura, desvio=0.0): return ((((self / passo) + desvio).conta('FRACT') - .5).conta('ABSOLUTE') * passo).menor(largura / 2)  # 1 dentro de cada faixa, que se repete
    def sorteio(self, b): w = self.nt.nodes.new('ShaderNodeTexWhiteNoise'); w.noise_dimensions = '2D'; j = self.nt.nodes.new('ShaderNodeCombineXYZ'); self.nt.links.new(self.conta('FLOOR').sai, j.inputs[0]); self.nt.links.new(b.conta('FLOOR').sai, j.inputs[1]); self.nt.links.new(j.outputs[0], w.inputs[0]); return No(self.nt, w.outputs[0])
def por_dentro(m):
    """Atrás do vidro aceso há um galpão: o olhar segue até as prateleiras do fundo, e passa antes por luminárias, vigas e colunas, cada coisa na sua distância. Liso, o vidro parecia papel."""
    nt = m.node_tree; b = nt.nodes['Principled BSDF']; g = nt.nodes.new('ShaderNodeNewGeometry'); f = nt.nodes.new('ShaderNodeValue'); f.name = 'forca'; f.outputs[0].default_value = 0
    def eixos(nome): q = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(g.outputs[nome], q.inputs[0]); return [No(nt, o) for o in q.outputs]
    P, N, I = eixos('Position'), eixos('Normal'), eixos('Incoming'); frente = N[1].conta('ABSOLUTE').maior(.5); reto = (P[0] * 0 + sum((a * c for a, c in zip(I[1:], N[1:])), I[0] * N[0])).conta('ABSOLUTE').conta('MAXIMUM', .08)
    def a_tantos(d): q = [p - i * (reto * 0 + d) / reto for p, i in zip(P, I)]; return q[0] * frente + q[1] * (frente * -1 + 1), q[2]  # ao longo da parede e a altura, d metros para dentro
    h, z = a_tantos(9); cheia = (h / 1.15).sorteio(z / .95); caixas = z.menor(6.3) * h.faixa(1.15, 1.02) * z.faixa(.95, .80, .5) * cheia.maior(.16); parede = z.maior(6.3) * .30 + .13
    fundo = caixas * (cheia * .46 + .20) + (caixas * -1 + 1) * parede
    h, z = a_tantos(4.5); lum = h.faixa(3.25, 1.55) * z.faixa(100, .22, .4225); clarao = ((z - 7.6) * (z - 7.6) * -.9).conta('EXPONENT') * .42; viga = z.faixa(100, .26, .4145) * -.65 + 1
    h, z = a_tantos(2.4); trelica = (z.maior(9.2) * ((h + z * .9).faixa(2.6, .16) + (h - z * .9).faixa(2.6, .16) + z.faixa(2.4, .14)).conta('MINIMUM', 1)) * -.52 + 1
    h, z = a_tantos(1.3); coluna = h.faixa(6.5, .30, .31) * -.72 + 1; cano = z.faixa(100, .11, .4475) * -.42 + 1
    nt.links.new((((fundo * viga + clarao) * trelica + lum * 2.6) * coluna * cano * No(nt, f.outputs[0])).sai, b.inputs['Emission Strength'])
    return m
def vidro(grupo):
    if grupo not in VIDROS: VIDROS[grupo] = [por_dentro(mat(f'vidro{grupo}_{k}', (.02, .02, .025), .12, 0, tuple(c * (1 + .12 * (k - 1)) for c in QUENTE), 0)) for k in range(4)]
    return random.choice(VIDROS[grupo])
def lampada(grupo, lugar, forca, raio=.25, tipo='POINT', mira=None, abre=1.9, cor=QUENTE):
    l = bpy.data.lights.new('l', tipo); l.energy = 0; l.color = cor; l.shadow_soft_size = raio
    if tipo == 'SPOT': l.spot_size = abre; l.spot_blend = .8
    o = bpy.data.objects.new('l', l); o.location = lugar; casa.objects.link(o)
    if mira: o.rotation_euler = (Vector(mira) - Vector(lugar)).to_track_quat('-Z', 'Y').to_euler()
    if grupo in (11, 12): o.visible_glossy = False  # colada na tela do celular, apareceria refletida no vidro
    LAMPADAS[grupo].append((l, forca))
# galpão em dente de serra: cinco vãos, com o vidro em pé voltado para a esquerda, que é de onde se olha
VAO, FUNDO, BEIRAL, CUMEEIRA = 13.0, 40.0, 9.0, 14.6
for v in range(5):
    x0 = (v - 2) * VAO - VAO / 2; g = {2: 1, 1: 2, 3: 2}.get(v, 3)
    malha(f'vao{v}', [(x0, 0, 0), (x0 + VAO, 0, 0), (x0 + VAO, 0, BEIRAL), (x0, 0, CUMEEIRA), (x0, FUNDO, 0), (x0 + VAO, FUNDO, 0), (x0 + VAO, FUNDO, BEIRAL), (x0, FUNDO, CUMEEIRA)], [(0, 1, 2, 3), (5, 4, 7, 6), (1, 5, 6, 2)], PAREDE)
    malha(f'telha{v}', [(x0 - .3, -.6, CUMEEIRA + .25), (x0 + VAO, -.6, BEIRAL + .12), (x0 + VAO, FUNDO + .4, BEIRAL + .12), (x0 - .3, FUNDO + .4, CUMEEIRA + .25)], [(0, 1, 2, 3)], TELHADO)
    if v == 0: malha('lado', [(x0, 0, 0), (x0, FUNDO, 0), (x0, FUNDO, BEIRAL), (x0, 0, BEIRAL)], [(0, 1, 2, 3)], PAREDE)
    for k in range(12):  # o vidro de cada dente
        y = .5 + k * (FUNDO - 1) / 12; caixa(f'dente{v}_{k}', (x0 - .02, y + 1.55, (BEIRAL + CUMEEIRA) / 2 + .15), (.05, 2.95, CUMEEIRA - BEIRAL - .8), vidro(g)); caixa('mont', (x0 - .06, y, (BEIRAL + CUMEEIRA) / 2), (.12, .14, CUMEEIRA - BEIRAL), FERRO)
    caixa('trav', (x0 - .07, FUNDO / 2, (BEIRAL + CUMEEIRA) / 2 + .1), (.1, FUNDO, .1), FERRO)
    # janelas altas da fachada
    if v != 2:
        for c in range(5):
            for l in range(3):
                if random.random() < .93: caixa(f'jan{v}_{c}_{l}', (x0 + 1.9 + c * 2.3, -.03, 4.35 + l * 1.35), (2.05, .05, 1.2), vidro(g))
        for c in range(6): caixa('m', (x0 + .75 + c * 2.3, -.08, 5.7), (.13, .12, 4.3), FERRO)
        for l in range(4): caixa('m', (x0 + 6.5, -.08, 3.65 + l * 1.35), (11.6, .1, .09), FERRO)
        caixa('peitoril', (x0 + 6.5, -.15, 3.5), (12, .3, .14), CONCRETO)
    caixa('calha', (x0, -.12, BEIRAL / 2), (.18, .18, BEIRAL), FERRO)
# o portão do meio, aberto: dentro há luz, uma máquina e paletes
caixa('vaoporta', (0, -.02, 3.1), (9.2, .1, 6.2), mat('escuro', (.004, .004, .004), 1)).hide_render = True
for x in (-4.8, 4.8): caixa('ombreira', (x, -.1, 3.2), (.5, .5, 6.4), CONCRETO)
caixa('verga', (0, -.1, 6.55), (10.1, .5, .5), CONCRETO); caixa('rolo', (0, -.15, 6.05), (9.2, .35, .6), FERRO)
bpy.data.objects['vao2'].data.clear_geometry(); x0 = -VAO / 2
bpy.data.objects['vao2'].data.from_pydata([(x0, 0, 0), (-4.6, 0, 0), (-4.6, 0, 6.3), (4.6, 0, 6.3), (4.6, 0, 0), (x0 + VAO, 0, 0), (x0 + VAO, 0, BEIRAL), (x0, 0, CUMEEIRA)], [], [(0, 1, 2, 7), (2, 3, 6, 7), (3, 4, 5, 6)]); bpy.data.objects['vao2'].data.materials.append(PAREDE)
malha('interior', [(-6.4, 38, 0), (6.4, 38, 0), (6.4, 38, 9), (-6.4, 38, 9), (-6.4, .3, 0), (6.4, .3, 0), (6.4, .3, 9), (-6.4, .3, 9)], [(0, 1, 2, 3), (4, 0, 3, 7), (1, 5, 6, 2), (3, 2, 6, 7)], mat('dentro', (.35, .33, .30), .8))
for k in range(9): caixa('palete', (random.uniform(-3.6, 3.6), random.uniform(10, 26), 1.1), (1.5, 1.5, random.uniform(1.4, 2.4)), mat('papelao', (.30, .20, .11), .9), random.uniform(-.1, .1))
LUMINARIA, VOLUME = mat('luminaria', (.6, .6, .6), .5, 0, (1, .80, .55), 0), [mat(f'volume{k}', cor, .9) for k, cor in enumerate(((.30, .20, .11), (.24, .155, .085), (.34, .25, .15), (.10, .13, .17)))]
arruma = random.Random(9)  # sorteio à parte: o resto da fábrica continua igual ao das outras camadas
for lado in (-1, 1):  # prateleiras com mercadoria dos dois lados, até o fundo, e duas fileiras de luminárias
    for k in range(9):
        y = 3.4 + k * 3.8; caixa('luminaria', (lado * 2.1, y + 1.2, 8.35), (.24, 2.5, .08), LUMINARIA)
        for ponta in (-1.85, 1.85): caixa('montante', (lado * 4.75, y + ponta, 3.2), (.11, .11, 6.4), FERRO)
        for z in (.12, 2.05, 3.98, 5.9):
            caixa('prateleira', (lado * 5.5, y, z), (1.7, 3.75, .09), FERRO)
            for dy in (-1.2, 0, 1.2):
                alto_ = arruma.uniform(.7, 1.5)
                if z < 5.5 and arruma.random() < .90: caixa('volume', (lado * 5.45 + arruma.uniform(-.1, .1), y + dy + arruma.uniform(-.06, .06), z + .05 + alto_ / 2), (1.35, arruma.uniform(.8, 1.08), alto_), arruma.choice(VOLUME), arruma.uniform(-.05, .05))
for y in (6, 16, 27): lampada(1, (0, y, 8.2), 2600, .8)
lampada(1, (0, -2.2, 7.3), 900, .2, 'SPOT', (0, -9, 0), 2.1)
for x in (-19.5, 19.5): lampada(2, (x, -1.4, 7.6), 520, .15, 'SPOT', (x, -8, 0), 2.0); caixa('lum', (x, -.9, 7.75), (.7, .9, .12), FERRO)
# chaminés, caixa-d'água, tubulação
for x, y, h, r in ((24, 24, 31, 1.5), (30.5, 28, 27, 1.35)):
    cilindro('chamine', (x, y, 0), r, h, TIJOLO, r * .72)
    for k in range(4): cilindro('anel', (x, y, h * (.45 + k * .165)), r * (1.03 - .28 * (.45 + k * .165)), .35, FERRO)
for a in range(4): t = a * 1.5708 + .785; caixa('perna', (46 + math.cos(t) * 3, 16 + math.sin(t) * 3, 8), (.28, .28, 16), FERRO)
cilindro('caixadagua', (46, 16, 16), 4.1, 5.2, PAREDE); cilindro('tampa', (46, 16, 21.2), 4.3, 1.5, TELHADO, .4)
# escritório, à esquerda
caixa('escritorio', (-45, 8, 4.6), (17, 14, 9.2), CONCRETO); caixa('laje', (-45, 8, 9.35), (18, 15, .4), FERRO)
for l in range(2):
    for c in range(6): caixa(f'esc{l}_{c}', (-51.6 + c * 2.65, .96, 2.9 + l * 3.7), (2.1, .06, 1.6), vidro(3) if (l, c) != (1, 4) else mat('vigia', (.02, .02, .02), .2, 0, QUENTE, 1.6))
for dx, dz, l_, a_ in ((-.36, 0, .07, 1.6), (.36, 0, .07, 1.6), (0, .20, 2.1, .06), (.62, -.62, .62, .36), (-.70, -.70, .5, .20)): caixa('na_janela', (-41.0 + dx, .90, 6.6 + dz), (l_, .03, a_), FERRO)  # a do vigia: os caixilhos e, contra a luz, o que há na mesa
caixa('cortina', (-41.0, .915, 7.12), (2.1, .02, .56), mat('cortina', (.02, .02, .02), .9, 0, QUENTE, .5))
# caminhões parados: a entrega já foi feita. A cabine é um perfil de lado, com as quinas arredondadas
AZUL, PNEU, ARO, PARABRISA, FAROL = mat('azul', (.035, .07, .13), .28, .3), mat('pneu', (.010, .010, .011), .9), mat('aro', (.30, .30, .31), .35, .8), mat('parabrisa', (.008, .010, .013), .6), mat('farol', (.5, .5, .48), .1)
PARABRISA.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0  # fosco: a lua, batendo nele, acendia o vidro como se fosse uma tela
BAU = chapa('bau', (.42, .43, .43), 5.2)
def arredondar(o, raio, partes=3): m = o.modifiers.new('b', 'BEVEL'); m.width = raio; m.segments = partes; m.limit_method = 'ANGLE'; o.data.shade_smooth(); w = o.modifiers.new('n', 'WEIGHTED_NORMAL'); return o
def suja(nome, cor, rug, metal=.2):  # chapa pintada de quem anda na estrada: a poeira escorre com a chuva, e o brilho falha onde ela ficou
    m = mat(nome, cor, rug, metal); nt = m.node_tree; b = nt.nodes['Principled BSDF']; g = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (7, 7, .55); nt.links.new(g.outputs['Object'], mp.inputs[0])
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.6; n.inputs['Detail'].default_value = 8; n.inputs['Roughness'].default_value = .68; nt.links.new(mp.outputs[0], n.inputs[0]); r = nt.nodes.new('ShaderNodeValToRGB')
    r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = .34, .62; r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = (*(c * .42 for c in cor), 1), (*cor, 1); nt.links.new(n.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], b.inputs['Base Color'])
    q = nt.nodes.new('ShaderNodeMapRange'); q.inputs['From Min'].default_value, q.inputs['From Max'].default_value, q.inputs['To Min'].default_value, q.inputs['To Max'].default_value = .35, .65, rug + .32, rug - .10; nt.links.new(n.outputs[0], q.inputs[0]); nt.links.new(q.outputs[0], b.inputs['Roughness']); return m
PORTA, ACO, BORRACHA = suja('porta', (.46, .47, .47), .36), suja('aco', (.20, .20, .21), .40, .7), mat('borracha', (.012, .012, .013), .75)
REFLETE = [mat('reflete_vermelho', (.42, .012, .010), .22), mat('reflete_branco', (.62, .62, .60), .22)]; PISCA = mat('pisca', (.35, .12, .02), .3, 0, (1, .34, .04), 0); POSICAO = mat('posicao', (.30, .008, .006), .18, 0, (1, .03, .015), 0); PLACA = mat('placa', (.42, .42, .40), .45)
FUNDO_DO_BAU = 4.70  # a traseira do baú, a partir do meio do caminhão
def traseira(por):
    """O que se vê de um baú por trás: o quadro, as duas folhas, os varões com as travas, as dobradiças, as faixas refletivas, as lanternas, o para-choque zebrado e os para-barros. É a parte de um caminhão que é mesmo uma caixa."""
    F = FUNDO_DO_BAU
    for z, a in ((3.83, .15), (1.22, .18)): arredondar(por(caixa('travessa', (0, F + .04, z), (2.52, .12, a), ACO)), .012, 2)
    for lado in (-1, 1):
        arredondar(por(caixa('coluna', (lado * 1.205, F + .04, 2.52), (.11, .11, 2.50), ACO)), .012, 2); arredondar(por(caixa('folha_da_porta', (lado * .574, F + .015, 2.525), (1.132, .07, 2.44), PORTA)), .016, 2)
        por(caixa('borracha', (lado * .012, F + .052, 2.525), (.020, .012, 2.42), BORRACHA))
        for x in (.155, .78):
            por(cilindro('varao', (lado * x, F + .105, 1.20), .0165, 2.68, ARO, n=12))
            for z in (1.52, 2.18, 2.86, 3.54): arredondar(por(caixa('mancal', (lado * x, F + .085, z), (.085, .075, .062), ACO)), .010, 2)
            for z in (1.235, 3.815): arredondar(por(caixa('trava', (lado * x, F + .115, z), (.115, .055, .080), ARO)), .012, 2)
            arredondar(por(caixa('punho', (lado * (x + (.17 if x < .5 else -.17)), F + .128, 1.98), (.36, .022, .042), ARO)), .010, 2); por(caixa('engate', (lado * (x + (.30 if x < .5 else -.30)), F + .10, 1.98), (.06, .07, .12), ACO))
        for z in (1.62, 2.24, 2.86, 3.48): arredondar(por(caixa('dobradica', (lado * 1.10, F + .075, z), (.24, .032, .075), ARO)), .008, 2)
        for k in range(8): por(caixa('faixa_da_coluna', (lado * 1.205, F + .098, 1.46 + k * .30), (.052, .004, .27), REFLETE[k % 2]))
        for k in range(12): por(caixa('faixa_do_lado', (lado * 1.284, -2.42 + k * .62, 1.30), (.004, .30, .052), REFLETE[k % 2]))
        # a lanterna: posição, pisca e ré, numa caixa só
        arredondar(por(caixa('lanterna', (lado * .93, F + .02, .955), (.54, .10, .19), BORRACHA)), .018, 2)
        for x, l, m in ((1.095, .17, POSICAO), (.915, .16, PISCA), (.755, .12, REFLETE[1])): arredondar(por(caixa('lente', (lado * x, F + .075, .955), (l, .035, .135), m)), .012, 2)
        por(caixa('do_alto', (lado * 1.06, F + .105, 3.83), (.13, .03, .060), POSICAO))
        arredondar(por(caixa('para_barro', (lado * 1.01, 4.30, .52), (.56, .018, .66), BORRACHA)), .006, 1); por(caixa('suporte', (lado * .52, F - .10, .80), (.09, .11, .34), ACO))
        for z in (.60, .90): por(caixa('protetor', (lado * 1.17, -.75, z), (.035, 3.9, .11), ACO))
        for y in (-2.3, -.75, .8): por(caixa('do_protetor', (lado * 1.13, y, .82), (.05, .07, .60), ACO))
    for k in range(7): por(caixa('faixa_de_baixo', (-.90 + k * .30, F + .098, 1.20), (.27, .004, .052), REFLETE[(k + 1) % 2]))
    arredondar(por(caixa('para_choque_de_tras', (0, F - .02, .57), (2.36, .13, .17), ACO)), .014, 2); d, h = .17, .076
    for k in range(13):  # as listras, inclinadas
        a, b = -1.17 + k * .18, min(-1.17 + (k + 1) * .18, 1.17); por(malha('listra', [(a, F + .047, .57 - h), (b, F + .047, .57 - h), (min(b + .10, 1.17), F + .047, .57 + h), (min(a + .10, 1.17), F + .047, .57 + h)], [(3, 2, 1, 0)], REFLETE[k % 2]))
    arredondar(por(caixa('placa', (0, F + .055, .90), (.42, .016, .14), PLACA)), .008, 2); por(caixa('sem_letras', (0, F + .064, .90), (.33, .004, .058), BORRACHA)); por(caixa('eixo', (0, 2.98, .52), (1.7, 1.3, .16), BORRACHA))
def caminhao(x, y, a, por_tras=False):
    pai = bpy.data.objects.new('caminhao', None); pai.location = (x, y, 0); pai.rotation_euler[2] = a; casa.objects.link(pai); pecas = []
    def por(o): o.parent = pai; pecas.append(o); return o
    arredondar(por(caixa('bau', (0, 1.0, 2.52), (2.5, 7.4, 2.75), BAU)), .05); por(caixa('longarina', (0, -.6, .95), (.9, 10.6, .22), FERRO))
    for z in (1.18, 3.86): por(caixa('friso', (0, 1.0, z), (2.56, 7.46, .09), ARO))
    perfil = [(-5.95, .62), (-6.02, 1.55), (-5.62, 2.72), (-5.30, 2.92), (-3.45, 2.92), (-3.35, .62)]; n = len(perfil)
    v = [(lx, py, pz) for lx in (-1.18, 1.18) for py, pz in perfil]
    arredondar(por(malha('cabine', v, [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(k, (k + 1) % n, n + (k + 1) % n, n + k)[::-1] for k in range(n)], AZUL)), .10, 4)
    d = .012; por(malha('parabrisa', [(-1.0, -6.0 - d, 1.66), (1.0, -6.0 - d, 1.66), (.96, -5.66 - d, 2.64), (-.96, -5.66 - d, 2.64)], [(0, 1, 2, 3)], PARABRISA))
    for lado in (-1, 1):
        q = lado * 1.192; por(malha('vidro', [(q, -5.55, 1.72), (q, -4.45, 1.72), (q, -4.45, 2.62), (q, -5.28, 2.62)], [(0, 1, 2, 3)], PARABRISA))
        por(caixa('espelho', (lado * 1.42, -5.78, 2.15), (.10, .20, .46), FERRO)); por(caixa('haste', (lado * 1.30, -5.72, 2.38), (.22, .05, .05), FERRO)); por(caixa('farol', (lado * .82, -6.04, .98), (.42, .06, .22), FAROL)); por(caixa('degrau', (lado * 1.05, -4.9, .58), (.32, 1.2, .10), FERRO))
        for dy, dupla in ((-4.95, 0), (2.4, 1), (3.55, 1)):
            r = por(cilindro('roda', (0, 0, 0), .52, .30 + .28 * dupla, PNEU, n=36)); r.rotation_euler = (0, math.pi / 2, 0); r.location = (lado * 1.06 - (.15 + .28 * dupla if lado > 0 else .15), dy, .52)
            f = por(cilindro('calota', (0, 0, 0), .27, .32 + .28 * dupla, ARO, n=24)); f.rotation_euler = (0, math.pi / 2, 0); f.location = (lado * 1.06 - (.16 + .28 * dupla if lado > 0 else .16), dy, .52)
        por(caixa('paralama', (lado * 1.02, 2.98, 1.12), (.46, 2.5, .06), PNEU))
    por(caixa('grade', (0, -6.03, 1.22), (1.3, .05, .34), FERRO)); arredondar(por(caixa('parachoque', (0, -6.08, .66), (2.4, .22, .34), FERRO)), .05)
    if por_tras: traseira(por)
caminhao(-15.5, -10.5, .02); caminhao(17.5, -8.0, -.03)
# os objetos que contam a visita e a entrega. Ninguém aparece: há capacetes, papéis e um celular, cada um no lugar em que alguém os deixou
def vazio(nome, lugar, giro=(0, 0, 0)): o = bpy.data.objects.new(nome, None); o.location = lugar; o.rotation_euler = giro; casa.objects.link(o); return o
def por_em(pai, *pecas):
    for q in pecas: q.parent = pai
    return pai
def com_imagem(nome, arquivo, rug=.75, emite=False):  # um material com o desenho de papeis.py; emite: é uma tela acesa
    m = mat(nome, (0, 0, 0) if emite else (1, 1, 1), rug); nt = m.node_tree; b = nt.nodes['Principled BSDF']; i = nt.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(os.path.abspath(f'{PAPEIS}/{arquivo}.png'))
    nt.links.new(i.outputs[0], b.inputs['Emission Color' if emite else 'Base Color']); b.inputs['Emission Strength'].default_value = 5 if emite else 0
    return m
def placa(nome, w, h, raio, grossa, m, z=0.0, cantos=10):  # um retângulo de cantos redondos, deitado, com a imagem na face de cima
    borda = [(sx * (w / 2 - raio) + raio * math.cos(q), sy * (h / 2 - raio) + raio * math.sin(q)) for k, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))) for j in range(cantos + 1) for q in [(k + j / cantos) * math.pi / 2]]; n = len(borda)
    o = malha(nome, [(x, y, z) for x, y in borda] + [(x, y, z - grossa) for x, y in borda], [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(k, n + k, n + (k + 1) % n, (k + 1) % n) for k in range(n)], m)
    uv = o.data.uv_layers.new(); [setattr(uv.data[l], 'uv', (o.data.vertices[o.data.loops[l].vertex_index].co.x / w + .5, o.data.vertices[o.data.loops[l].vertex_index].co.y / h + .5)) for l in range(len(o.data.loops))]
    return o
def capacete(lugar, giro, m):  # casco com três nervuras, a saia e a aba, mais longa na frente (+y)
    N, v, f = 120, [], []; perfil = [(math.sin(q), max(math.cos(q), 0) ** .9, 0) for q in (.03 + (math.pi / 2 - .03) * j / 26 for j in range(27))] + [(1.02, -.07, 0), (1.03, -.11, .12), (1.04, -.135, 1), (1.035, -.155, 1)]
    for r, z, aba in perfil:
        for k in range(N):
            q = k / N * 2 * math.pi; c, s = math.cos(q), math.sin(q); fora = aba * (.085 + .26 * max(s, 0) ** 1.6); x, y = .116 * (r + fora) * c, .144 * (r + fora) * s
            v.append((x, y, .128 * z + .0055 * sum(math.exp(-((x - q_) / .0062) ** 2) for q_ in (-.030, 0, .030)) * min(max((z - .12) / .3, 0), 1) - .012 * aba * max(s, 0) ** 2))
    f = [(j * N + k, (j + 1) * N + k, (j + 1) * N + (k + 1) % N, j * N + (k + 1) % N) for j in range(len(perfil) - 1) for k in range(N)] + [tuple(range(N))]
    o = malha('capacete', v, f, m); o.data.shade_smooth(); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness, s.offset = .003, -1; w = o.modifiers.new('n', 'WEIGHTED_NORMAL')
    return por_em(vazio('capacete', lugar, giro), o)
MDF, ACO, MADEIRA = mat('mdf', (.090, .052, .028), .55), mat('aco', (.55, .55, .56), .28, 1), mat('madeira2', (.23, .15, .085), .78)
nt = MADEIRA.node_tree; b = nt.nodes['Principled BSDF']; g = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.6, 22, 22); n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 3; n.inputs['Detail'].default_value = 8; n.inputs['Distortion'].default_value = .6
r = nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = .30, .72; r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = (.095, .055, .028, 1), (.33, .22, .13, 1); bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .35; bp.inputs['Distance'].default_value = .004
nt.links.new(g.outputs['Object'], mp.inputs[0]); nt.links.new(mp.outputs[0], n.inputs[0]); nt.links.new(n.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], b.inputs['Base Color']); nt.links.new(n.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal'])
def prancheta(lugar, giro, arquivo):
    pecas = [arredondar(placa('tabua_p', .238, .335, .012, .005, MDF), .0012), arredondar(placa('presilha', .105, .024, .005, .009, ACO, .0145), .002), arredondar(placa('mola', .058, .018, .004, .010, ACO, .021), .003)]
    pecas[1].location.y, pecas[2].location.y = .147, .156
    for k, q in enumerate((-.030, .022, 0)):  # três folhas, a de cima escrita
        a = placa(f'folha{k}', .208, .294, .001, .0004, com_imagem(f'escrito_{arquivo}', arquivo) if k == 2 else mat('papel', (.80, .78, .73), .8), .0011 + k * .0009); a.rotation_euler[2] = q; a.location.y = -.012; pecas.append(a)
    c = cilindro('caneta', (0, 0, 0), .0042, .138, mat('caneta', (.012, .012, .014), .25), n=20); c.rotation_euler = (math.pi / 2, 0, .03); c.location = (.068, .178, .0098); pecas.append(c)  # presa pelo clipe na beira de cima: solta, ela cairia. O cilindro desce a partir dali
    pecas.append(arredondar(caixa('clipe', (.066, .150, .0150), (.0026, .040, .0014), ACO), .0006))
    return por_em(vazio('prancheta', lugar, giro), *pecas)
def celular(lugar, giro, telas):  # telas: {grupo de luz: desenho}; sem nenhum aceso, só o vidro preto
    corpo = arredondar(placa('celular', .0765, .1585, .0115, .0085, mat('celular', (.020, .020, .022), .30, .6)), .0018); vidro_ = placa('vidro_c', .0735, .1555, .0100, .0004, mat('vidro_celular', (.004, .004, .005), .06), .0005)
    pecas = [corpo, vidro_]
    for grupo, arquivo in telas.items(): q = placa(f'tela_{arquivo}', .0705, .1485, .0080, .0002, com_imagem(f'aceso_{arquivo}', arquivo, .1, True), .0009); TELAS[grupo] = q; pecas.append(q)
    return por_em(vazio('celular', lugar, giro), *pecas)
def caixote(lugar, w, d, h, giro=0.0):  # de tábuas, com os cantos reforçados
    pecas = []
    for k in range(5): pecas.append(arredondar(caixa('t', (0, -d / 2 + d * (k + .5) / 5, h - .012), (w, d / 5 - .008, .024), MADEIRA), .003))
    for lado in (-1, 1):
        for k in range(6): pecas.append(arredondar(caixa('t', (0, lado * (d / 2 - .012), h * (k + .5) / 6 - .012), (w, .022, h / 6 - .010), MADEIRA), .003)); q = caixa('t', (lado * (w / 2 - .012), 0, h * (k + .5) / 6 - .012), (d, .022, h / 6 - .010), MADEIRA, math.pi / 2); pecas.append(arredondar(q, .003))
        for k in (-1, 1): pecas.append(arredondar(caixa('t', (k * (w / 2 - .055), lado * (d / 2 + .010), h / 2 - .02), (h - .05, .020, .085), MADEIRA), .003)); pecas[-1].rotation_euler[1] = math.pi / 2
    return por_em(vazio('caixote', lugar, (0, 0, giro)), *pecas)
CENAS, TELAS = {}, {}
# a visita: num caixote, no pátio, diante do portão aberto, os capacetes de quem veio e os documentos da empresa, já conferidos
VX, VY, ALTO = -5.40, -19.80, .93; PLASTICO = mat('capacete_branco', (.66, .66, .63), .26)
nt = PLASTICO.node_tree; b = nt.nodes['Principled BSDF']; n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 26; n.inputs['Detail'].default_value = 8; r = nt.nodes.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value, r.inputs['From Max'].default_value, r.inputs['To Min'].default_value, r.inputs['To Max'].default_value = .35, .75, .20, .46; nt.links.new(n.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], b.inputs['Roughness'])  # riscado de uso
g = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(g.outputs['Object'], sep.inputs[0])  # e a marca, colada na frente: a volta do casco e a altura viram a largura e a altura do adesivo
def conta(op, *q): m = nt.nodes.new('ShaderNodeMath'); m.operation = op; [nt.links.new(x, m.inputs[k]) if hasattr(x, 'links') else setattr(m.inputs[k], 'default_value', x) for k, x in enumerate(q)]; return m.outputs[0]
u_ = conta('MULTIPLY_ADD', conta('ARCTAN2', sep.outputs[0], sep.outputs[1]), -.125 / .088, .5); v_ = conta('MULTIPLY_ADD', sep.outputs[2], 1 / .052, .5 - .052 / .052); ju = nt.nodes.new('ShaderNodeCombineXYZ'); nt.links.new(u_, ju.inputs[0]); nt.links.new(v_, ju.inputs[1])
i = nt.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(os.path.abspath(f'{PAPEIS}/adesivo.png')); i.extension = 'CLIP'; mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs['A'].default_value = (.66, .66, .63, 1)
nt.links.new(ju.outputs[0], i.inputs[0]); nt.links.new(i.outputs[0], mx.inputs['B']); colado = conta('MULTIPLY', i.outputs[1], conta('GREATER_THAN', sep.outputs[1], 0)); nt.links.new(colado, mx.inputs['Factor']); nt.links.new(mx.outputs['Result'], b.inputs['Base Color'])
nt.links.new(conta('MAXIMUM', r.outputs[0], conta('MULTIPLY', colado, .62)), b.inputs['Roughness']); nt.links.new(conta('MULTIPLY_ADD', colado, -.38, .5), b.inputs['Specular IOR Level'])  # o adesivo é fosco
CENAS['visita'] = [caixote((VX, VY, 0), 1.15, .78, ALTO, .06), capacete((VX - .20, VY - .02, ALTO + .021), (0, 0, math.pi + .30), PLASTICO), prancheta((VX + .185, VY - .035, ALTO + .137), (math.radians(63), 0, -.16), 'documentos'),
                   vazio('caixinha', (VX + .235, VY + .165, ALTO), (0, 0, -.12))]  # a caixa de papelão em que a prancheta se apoia; montada adiante, com as da doca
FRIA, NEUTRA = (.78, .88, 1), (1, .93, .82)  # sem dourado: aqui ainda não há dinheiro
for lugar, forca, raio, cor in (((VX + 2.6, VY + 2.6, 2.9), 420, .10, NEUTRA), ((VX - 2.8, VY + 1.6, 2.3), 230, .12, FRIA), ((VX - .9, VY - 3.0, 2.6), 62, .50, NEUTRA)): lampada(8, lugar, forca, raio, 'SPOT', (VX, VY, ALTO + .1), .8, cor)  # dois refletores de obra atrás e um, macio, do lado de quem olha
for y in (4, 12): lampada(8, (.5, y, 6.5), 420, .8, cor=FRIA)  # e a luz de serviço lá dentro, pelo portão aberto
# a luz dourada, em dois instantes da descida: no alto e quase no telhado
for grupo, lugar, forca in ((4, (-8.5, -9, 31), 26000), (5, (-9.5, -5, 16.2), 9000), (6, (-9.5, -5, 16.2), 26000), (7, (-8.5, -9, 40), 120000)): lampada(grupo, lugar, forca, .8)  # 6 e 7: a que sai, vista de longe
# a doca do comprador, longe dali: a mercadoria chegou, e ele atende a ligação da Checagem
DX = 600; PISO, PAPELAO, FITA, PRATELEIRA = mat('piso', (.11, .11, .105), .34), mat('caixa', (.27, .175, .095), .9), mat('fita', (.40, .30, .17), .5), mat('prateleira', (.035, .055, .11), .4, .5)
# o papelão: fibra, manchas largas e, bem de leve, as ondas de dentro; liso, parecia barro
nt = PAPELAO.node_tree; b = nt.nodes['Principled BSDF']; g = nt.nodes.new('ShaderNodeTexCoord'); soma = None
def ruido(escala, detalhe, estica=(1, 1, 1)):
    mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = estica; n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = escala; n.inputs['Detail'].default_value = detalhe
    nt.links.new(g.outputs['Object'], mp.inputs[0]); nt.links.new(mp.outputs[0], n.inputs[0]); return n.outputs[0]
def faz(op, *q): m = nt.nodes.new('ShaderNodeMath'); m.operation = op; [nt.links.new(x, m.inputs[k]) if hasattr(x, 'links') else setattr(m.inputs[k], 'default_value', x) for k, x in enumerate(q)]; return m.outputs[0]
fibra, mancha = ruido(520, 6, (1, 1, .6)), ruido(5, 5); onda = nt.nodes.new('ShaderNodeTexWave'); onda.bands_direction = 'X'; onda.inputs['Scale'].default_value = 46; onda.inputs['Distortion'].default_value = .6; nt.links.new(g.outputs['Object'], onda.inputs[0])
claro = faz('ADD', faz('MULTIPLY', fibra, .30), faz('ADD', faz('MULTIPLY', mancha, .36), faz('MULTIPLY', onda.outputs[1], .04))); r = nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = .10, .60; r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = (.150, .092, .048, 1), (.36, .245, .140, 1)
bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .15; bp.inputs['Distance'].default_value = .0012; nt.links.new(claro, r.inputs[0]); nt.links.new(r.outputs[0], b.inputs['Base Color']); nt.links.new(faz('ADD', fibra, faz('MULTIPLY', onda.outputs[1], .35)), bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal'])
malha('piso', [(DX - 9, -9, .002), (DX + 9, -9, .002), (DX + 9, 4.6, .002), (DX - 9, 4.6, .002)], [(0, 1, 2, 3)], PISO)
for x0, x1, z0, z1 in ((-9, -1.5, 0, 6), (2.3, 9, 0, 6), (-1.5, 2.3, 3.5, 6)): caixa('parede2', (DX + (x0 + x1) / 2, 4.6, (z0 + z1) / 2), (x1 - x0, .2, z1 - z0), PAREDE)
for x in (-1.55, 2.35): caixa('ombreira2', (DX + x, 4.45, 1.75), (.18, .18, 3.5), FERRO)
caixa('rolo2', (DX + .4, 4.4, 3.62), (3.9, .4, .34), FERRO); caixa('teto2', (DX, -2, 6), (18, 13.4, .1), FERRO)
def pacote(x, y, z, lado, alto_, giro, quina=.008):  # uma caixa de papelão com a fita por cima; quina: de perto, viva
    arredondar(caixa('pacote', (DX + x, y, z + alto_ / 2), (lado, lado * .8, alto_), PAPELAO, giro), quina); caixa('fita', (DX + x, y, z + alto_ / 2), (.055, lado * .806, alto_ * 1.006), FITA, giro)
random.seed(8)
for px, py, andares in ((1.75, .55, 3), (3.15, 1.0, 4), (2.55, 2.5, 3), (-3.6, 2.6, 4)):  # pilhas em cima de estrados
    caixa('estrado', (DX + px, py, .07), (1.25, 1.05, .14), mat('madeira', (.20, .13, .07), .85))
    for a in range(andares):
        for dx in (-.30, .30):
            if a < andares - 1 or dx < 0 or random.random() < .5: pacote(px + dx + random.uniform(-.02, .02), py + random.uniform(-.06, .06), .14 + a * .44, .56, .43, random.uniform(-.06, .06))
for k in range(3):  # estante, à esquerda
    for z in (.9, 1.9, 2.9):
        caixa('tabua', (DX - 5.0 + k * 1.05, 3.6, z), (1.0, .9, .05), PRATELEIRA)
        if random.random() < .9: pacote(-5.0 + k * 1.05 + random.uniform(-.12, .12), 3.5, z + .03, random.uniform(.5, .7), random.uniform(.32, .55), random.uniform(-.1, .1))
    caixa('coluna', (DX - 5.5 + k * 1.05, 3.2, 1.8), (.07, .07, 3.6), PRATELEIRA)
caminhao(DX + .4, 9.75, math.pi)  # de ré, encostado no portão, com o baú aberto
caixa('fundo_do_bau', (DX + .4, 5.02, 2.5), (2.24, .02, 2.4), mat('bau_dentro', (.012, .012, .013), .9))
for x, z, l in ((-.45, 1.32, .62), (.25, 1.32, .56), (.95, 1.32, .60), (-.40, 1.80, .52), (.32, 1.78, .60)): pacote(.4 + x, 4.80, z, l, .44, 0)
# na frente, sobre uma pilha: o celular do comprador, com a ligação da Checagem, e o comprovante de entrega assinado
PX, PY, TAMPO = DX - .28, -3.02, 1.01
for dx, giro in ((-.31, .03), (.29, -.04)):
    for a in range(2): pacote(PX - DX + dx, PY, .14 + a * .435, .58, .43, giro * (1 - 2 * a), .0035)
caixa('estrado', (PX, PY, .07), (1.25, .60, .14), mat('madeira', (.20, .13, .07), .85))
pacote(PX - DX - .115, PY - .058, TAMPO, .19, .115, .10, .0025); pacote(PX - DX + .255, PY + .145, TAMPO, .30, .235, -.08, .003)  # as duas em que eles se apoiam
por_em(CENAS['visita'][-1], arredondar(caixa('caixinha', (0, 0, .11), (.34, .20, .22), PAPELAO), .003), caixa('fita', (0, 0, .11), (.050, .2016, .2212), FITA))
# a assinatura: no lugar da prancheta da visita, um tablet; o contrato, a assinatura e o selo, quem os desenha na tela é fabrica.js
def tablet(lugar, giro): return por_em(vazio('tablet', lugar, giro), arredondar(placa('tablet', .190, .262, .014, .0075, mat('tablet', (.020, .020, .022), .30, .6)), .0018), placa('vidro_t', .184, .256, .0120, .0004, mat('vidro_tablet', (.004, .004, .005), .10), .0005))
CENAS['assina'] = [q for q in CENAS['visita'] if not q.name.startswith('prancheta')] + [tablet((VX + .185, VY - .040, ALTO + .122), (math.radians(66), 0, -.12))]
CENAS['visita'].append(capacete((VX - .425, VY + .150, ALTO + .021), (0, 0, math.pi - .12), PLASTICO))  # são dois na visita: o gerente e o superintendente
# duas mesas vistas de cima, cada objeto na luz dele: as três notas que a fábrica emite; e, no fim, o que cada parada guardou
NX, RX, TAMPA = 1200, 1240, .75
for cx in (NX, RX):
    for k in range(9): arredondar(caixa('t', (cx, -.80 + k * .20, TAMPA - .015), (3.2, .192, .03), MADEIRA), .003)
def nota(n, lugar, giro): a = placa(f'nota{n}', .210, .297, .001, .0004, com_imagem(f'nota_{n}', f'nota_{n}'), .0011); b = placa('verso', .210, .297, .001, .0004, mat('papel', (.80, .78, .73), .8), .0004); b.rotation_euler[2] = .03; return por_em(vazio('nota', lugar, (0, 0, giro)), a, b)
CENAS['notas'] = [nota(n, (NX + x, y, TAMPA), giro) for n, x, y, giro in ((4011, -.292, -.012, .055), (4012, 0, .020, -.012), (4013, .292, -.010, -.060))]
CENAS['provas'] = [tablet((RX - .325, 0, TAMPA + .010), (0, 0, .05)), nota(4012, (RX - .078, .012, TAMPA), -.03), prancheta((RX + .180, -.004, TAMPA + .006), (0, 0, .035), 'comprovante'), celular((RX + .386, -.012, TAMPA + .010), (0, 0, -.06), {})]
for grupo, cx, xs in ((14, NX, (-.292, 0, .292)), (15, RX, (-.325, -.078, .180, .386))):
    for x in xs: lampada(grupo, (cx + x + .10, .30, TAMPA + .95), 34, .05, 'SPOT', (cx + x, -.01, TAMPA), .50, NEUTRA)
    lampada(grupo, (cx - 1.1, -1.2, TAMPA + 1.3), 9, .5, 'SPOT', (cx, 0, TAMPA), 1.4, FRIA)
CENAS['doca'] = [celular((PX - .135, PY - .190, TAMPO + .0775), (math.radians(74), 0, .06), {11: 'pagamento', 12: 'chamada'}), prancheta((PX + .205, PY - .050, TAMPO + .152), (math.radians(64), 0, -.14), 'comprovante')]
for lugar, forca, raio, cor, mira in (((DX + 2.2, 3.0, 4.4), 200, .35, NEUTRA, (DX + .4, 3, 1.2)), ((DX + 1.5, -1.5, 2.6), 150, .10, NEUTRA, (PX, PY, TAMPO + .1)), ((DX - 2.0, -1.9, 2.3), 70, .12, FRIA, (PX, PY, TAMPO + .1)), ((DX - 1.1, -5.4, 2.3), 52, .45, NEUTRA, (PX, PY, TAMPO + .1))): lampada(10, lugar, forca, raio, 'SPOT', mira, 1.1, cor)
lampada(10, (DX + .4, 2.7, 3.3), 105, .3, 'SPOT', (DX + .4, 5, 1.9), 1.6, NEUTRA)  # e uma na boca do baú
lampada(11, (PX - .135, PY - .29, TAMPO + .12), 4, .02); lampada(12, (PX - .135, PY - .29, TAMPO + .12), .25, .03, cor=FRIA)  # o que a tela do celular clareia em volta: o dinheiro, quando sai dela, e a ligação
# a fila que a greve parou, vista por quem chega atrás dela: de noite, no acostamento de uma estrada molhada, com o pisca-alerta ligado e o triângulo no chão
EX = -1100
for k, y in enumerate((-1.4, 16.4, 35, 55, 77, 101)):
    a = math.pi + (.010, -.012, .014, 0, .01, -.01)[k]; x = EX + 4.6 + (0, .22, -.10, .18, 0, .1)[k]; caminhao(x, y, a, True)
    for lado in (-1, 1): lampada(16, (x + lado * .92, y - FUNDO_DO_BAU - .30, .955), 120, .07, cor=(1, .34, .04))
for k in range(3):  # o triângulo, de pé
    a, b = (math.radians(90 + 120 * q) for q in (k, k + 1)); R, r = .30, .17; malha('triangulo', [(EX + 3.7 + math.cos(q) * p, -10.6, .19 + math.sin(q) * p) for q, p in ((a, R), (b, R), (b, r), (a, r))], [(0, 1, 2, 3)], mat('triangulo', (.55, .02, .012), .25, 0, (1, .04, .02), .10))
malha('asfalto', [(EX - 5.2, -60, 0), (EX + 7.4, -60, 0), (EX + 7.4, 900, 0), (EX - 5.2, 900, 0)], [(0, 1, 2, 3)], CHAO); malha('beira', [(EX - 400, -60, -.04), (EX + 400, -60, -.04), (EX + 400, 900, -.04), (EX - 400, 900, -.04)], [(0, 1, 2, 3)], mat('beira', (.030, .036, .022), 1))
for y in range(-24, 260, 9): caixa('tracejado', (EX - .9, y, .004), (.14, 4, .008), BRANCO)
for x in (-4.7, 2.9): caixa('faixa_da_beira', (EX + x, 400, .004), (.13, 920, .008), BRANCO)
for k in range(46): cilindro('mourao', (EX + (-7.6 if k % 2 else 9.6), -10 + k * 5, 0), .07, 1.25, FERRO, n=8)
# postes e cerca do primeiro plano
for x, y in ((-33, -20), (-7.5, -24), (27, -22), (46, -14)):
    cilindro('poste', (x, y, 0), .11, 9.4, FERRO, .07, 16); caixa('braco', (x, y + .9, 9.35), (.1, 1.9, .1), FERRO); caixa('cabeca', (x, y + 1.75, 9.28), (.34, .8, .14), mat('lente', (.02, .02, .02), .3)); lampada(3, (x, y + 1.75, 9.1), 1500, .12, 'SPOT', (x, y + 3.2, 0), 2.3)
for k in range(15): cilindro('cerca', (24 + k * 2.9, -27, 0), .045, 2.5, FERRO, n=8)  # o portão da rua está aberto: a cerca só aparece à direita
for z in (.35, 1.4, 2.45): caixa('arame', (45, -27, z), (42, .035, .035), FERRO)
# morro e árvores ao fundo, só contorno
random.seed(11); FOLHA = mat('folha', (.012, .016, .012), 1)
def copa_de_folhas(quantas, sorte):  # folhinhas soltas na casca de um galho: de longe, a borda fica fina, e não de lascas
    v, f = [], []
    for k in range(quantas):
        d, a, b = (Vector([sorte.gauss(0, 1) for _ in range(3)]).normalized() for _ in range(3)); b = a.cross(b).normalized() * .024; a = a * .040
        p = d * (.78 + .46 * noise.fractal(d * 2.1, .9, 2.2, 4)) * sorte.uniform(.62, 1.04); v += [p - a, p - b, p + a, p + b]; f.append((4 * k, 4 * k + 1, 4 * k + 2, 4 * k + 3))
    return malha('copa', v, f, FOLHA)
copa = copa_de_folhas(9000, random.Random(5)); copa.hide_render = True
for k in range(60):  # cada árvore, um monte de copas
    x, y, h = random.uniform(-190, 210), random.uniform(80, 130), random.uniform(7, 15)
    for j in range(8): t = bpy.data.objects.new('arv', copa.data); r = h * random.uniform(.24, .46); t.location = (x + random.uniform(-.45, .45) * h, y + random.uniform(-.3, .3) * h, h * random.uniform(.35, .85)); t.scale = (r, r, r * random.uniform(.7, 1)); t.rotation_euler = (random.random() * 6, random.random() * 6, 0); casa.objects.link(t)

mata = random.Random(31)
for k in range(64):  # e as da beira da estrada da greve, à parte: as da fábrica continuam onde estavam
    lado = -1 if k % 2 else 1; x, y, h = EX + lado * mata.uniform(17, 60), mata.uniform(20, 330), mata.uniform(6, 13)
    for j in range(7): t = bpy.data.objects.new('arv', copa.data); r = h * mata.uniform(.24, .46); t.location = (x + mata.uniform(-.45, .45) * h, y + mata.uniform(-.3, .3) * h, h * mata.uniform(.22, .85)); t.scale = (r, r, r * mata.uniform(.7, 1)); t.rotation_euler = (mata.random() * 6, mata.random() * 6, 0); casa.objects.link(t)

# o que só a vista de longe mostra: o campo em volta, a estrada até o portão, uma linha de morros e a cidade pequena no horizonte
SO_LONGE = []
def longe_(o): SO_LONGE.append(o); return o
CAMPO = mat('campo', (.030, .036, .022), 1); nt = CAMPO.node_tree; b = nt.nodes['Principled BSDF']; g = nt.nodes.new('ShaderNodeTexCoord'); b.inputs['Specular IOR Level'].default_value = .08
n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = .035; n.inputs['Detail'].default_value = 9; n.inputs['Roughness'].default_value = .72; r = nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = .36, .66; r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = (.012, .014, .010, 1), (.075, .082, .055, 1)
nt.links.new(g.outputs['Object'], n.inputs[0]); nt.links.new(n.outputs[0], r.inputs[0])
capim = nt.nodes.new('ShaderNodeTexNoise'); capim.inputs['Scale'].default_value = .75; capim.inputs['Detail'].default_value = 10; capim.inputs['Roughness'].default_value = .78; tufo = nt.nodes.new('ShaderNodeMapRange'); tufo.inputs['From Min'].default_value, tufo.inputs['From Max'].default_value, tufo.inputs['To Min'].default_value, tufo.inputs['To Max'].default_value = .36, .66, .35, 1.7  # os tufos de capim: sem eles, o campo era um pano
nt.links.new(g.outputs['Object'], capim.inputs[0]); nt.links.new(capim.outputs[0], tufo.inputs[0]); mx = nt.nodes.new('ShaderNodeVectorMath'); mx.operation = 'SCALE'; nt.links.new(r.outputs[0], mx.inputs[0]); nt.links.new(tufo.outputs[0], mx.inputs['Scale']); nt.links.new(mx.outputs[0], b.inputs['Base Color'])
bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .8; bp.inputs['Distance'].default_value = .35; nt.links.new(capim.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal'])
longe_(malha('campo', [(-1500, -500, -.06), (1500, -500, -.06), (1500, 2600, -.06), (-1500, 2600, -.06)], [(0, 1, 2, 3)], CAMPO)); longe_(malha('patio', [(-70, -34, 0), (82, -34, 0), (82, 60, 0), (-70, 60, 0)], [(0, 1, 2, 3)], CHAO))
eixo = [(-262, -400), (-236, -335), (-196, -262), (-146, -196), (-92, -142), (-46, -92), (-16, -52), (-4, -24)]; curva = []
for a, b, c, d in zip([eixo[0]] + eixo, eixo, eixo[1:], eixo[2:] + [eixo[-1]]):  # passa macio por todos os pontos
    for j in range(10): u = j / 10; curva.append(tuple(.5 * (2 * q + (r - p_) * u + (2 * p_ - 5 * q + 4 * r - t_) * u * u + (3 * q - p_ - 3 * r + t_) * u ** 3) for p_, q, r, t_ in zip(a, b, c, d)))
v = [(x + lado * 4.4, y - lado * 2.8, -.02) for x, y in curva for lado in (-1, 1)]; longe_(malha('estrada', v, [(2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2) for k in range(len(curva) - 1)], CHAO))
random.seed(23); MORRO = mat('morro', (.010, .012, .014), 1); pontos = [(-1400 + k * 28, 1900, 34 + 46 * noise.fractal(Vector((k * .055, 3.1, 0)), 1, 2, 4) + 20 * math.sin(k * .09 + 1)) for k in range(101)]
longe_(malha('morros', [(x, y, z * h) for x, y, z in pontos for h in (0, 1)], [(2 * k, 2 * k + 2, 2 * k + 3, 2 * k + 1) for k in range(100)], MORRO)).data.shade_smooth()
JANELINHA = mat('janelinha', (.02, .02, .02), .5, 0, (1, .62, .30), 0)
for k in range(60): x = 470 + random.gauss(0, 150); longe_(caixa('casa', (x, 1500 + random.uniform(0, 160), random.uniform(16, 34)), (2.6, .2, 1.9), JANELINHA))  # na encosta, acima das árvores
cam = bpy.data.cameras.new('c'); cam.clip_end = 3000; o = bpy.data.objects.new('c', cam); casa.objects.link(o); cena.camera = o
# de onde se olha: lente, câmera, mira, foco e abertura (sem foco: tudo nítido). De perto, da altura dos olhos de quem está no pátio
VISTAS = {'perto': (29, (-31, -62, 1.62), (-1.0, 0, 12.2), 62, 1.1), 'longe': (74, (-215, -330, 13), (-49, 0, 27), None, None),
          'visita': (56, (VX - .16, VY - 2.02, 1.30), (VX + .03, VY, 1.105), 1.98, 2.0), 'folha': (112, (-215, -330, 13), (2, 6, 17), None, None),
          'doca': (56, (PX - .17, PY - 1.56, 1.26), (PX + .015, PY, 1.180), 1.42, 6.3),
          'assina': (72, (VX - .16, VY - 2.02, 1.30), (VX + .085, VY, 1.085), 1.98, 2.0), 'notas': (50, (NX, -.95, TAMPA + .98), (NX, .035, TAMPA), None, None),
          'provas': (50, (RX + .012, -.99, TAMPA + 1.02), (RX + .012, .035, TAMPA), None, None), 'estrada': (40, (EX - 1.3, -21.5, 1.45), (EX + 1.05, 0, 2.05), None, None)}
def olhar(vista):
    cam.lens, o.location, mira, foco, abre = VISTAS[vista]
    de_longe = vista in ('longe', 'folha')
    for q in SO_LONGE: q.hide_render = not de_longe or (vista == 'folha' and q.name.startswith('casa'))  # desta distância, as janelas da cidade viravam quadrados soltos
    bpy.data.objects['chao'].hide_render = de_longe
    for q in [q for objetos in CENAS.values() for q in objetos]:
        for parte in q.children: parte.hide_render = q not in CENAS.get(vista, [])
    o.rotation_euler = (Vector(mira) - o.location).to_track_quat('-Z', 'Y').to_euler(); cam.dof.use_dof = foco is not None
    if foco: cam.dof.focus_distance, cam.dof.aperture_fstop = foco, abre
    bpy.context.view_layer.update()
    for q in CENAS.get(vista, []):  # onde cada tela ficou na imagem, do pé, à esquerda, dando a volta: fabrica.js desenha nela
        meia = {'tablet': (.086, .1189), 'celular': (.03525, .07425)}.get(q.name.split('.')[0])
        if meia: print('tela', vista, q.name, [[round(c, 5) for c in world_to_camera_view(cena, o, q.matrix_world @ Vector((a * meia[0], b * meia[1], .0009)))[:2]] for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], flush=True)
    print('na imagem', vista, [round(c, 3) for c in world_to_camera_view(cena, o, Vector((-6.6, 5, 12)))], 'horizonte', round(world_to_camera_view(cena, o, o.location + Vector((o.matrix_world.to_quaternion() @ Vector((0, 0, -1))).xy.to_3d().normalized()) * 2000).y, 3), flush=True)
lua = bpy.data.lights.new('lua', 'SUN'); lua.angle = .03; lua.color = (.55, .70, 1.0); ol = bpy.data.objects.new('lua', lua); ol.rotation_euler = (math.radians(62), 0, math.radians(38)); casa.objects.link(ol)
w = bpy.data.worlds.new('w'); cena.world = w; w.use_nodes = True; fundo = w.node_tree.nodes['Background']; nt = w.node_tree; mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs['A'].default_value = (.10, .15, .27, 1); g = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); r = nt.nodes.new('ShaderNodeValToRGB')
e = r.color_ramp.elements; e[0].position, e[0].color = 0, (1, .46, .16, 1); e[1].position, e[1].color = .62, (.03, .04, .07, 1); q = e.new(.16); q.color = (.52, .23, .16, 1)  # o céu do amanhecer: laranja no horizonte, azul no alto
nt.links.new(g.outputs['Generated'], sep.inputs[0]); nt.links.new(sep.outputs[2], r.inputs[0]); nt.links.new(r.outputs[0], mx.inputs['B']); nt.links.new(mx.outputs['Result'], fundo.inputs[0])
sol = bpy.data.lights.new('sol', 'SUN'); sol.angle = .02; sol.color = (1, .56, .26); ol = bpy.data.objects.new('sol', sol); ol.rotation_euler = Vector((.42, -1, -.13)).to_track_quat('-Z', 'Y').to_euler(); casa.objects.link(ol)  # nasce atrás da fábrica, à esquerda
cena.render.engine = 'CYCLES'; cy = cena.cycles; cy.samples = AM; cy.use_denoising = True; cy.max_bounces = 6; cy.sample_clamp_indirect = 6; cena.render.film_transparent = True
cena.render.resolution_x, cena.render.resolution_y = L, L * 9 // 16; cena.render.image_settings.file_format = 'OPEN_EXR'; cena.render.image_settings.color_mode = 'RGBA'; cena.render.image_settings.color_depth = '16'
def acender(grupos):  # sem nenhum: só o luar
    amanhece = 13 in grupos; lua.energy = 0 if grupos else .16; sol.energy = 1.6 if amanhece else 0
    fundo.inputs[1].default_value = .5 if amanhece else 0 if grupos else .035; mx.inputs['Factor'].default_value = float(amanhece)
    for g, q in TELAS.items(): q.hide_render = q.hide_render or g not in grupos
    for g, ms in VIDROS.items():
        for k, m in enumerate(ms): m.node_tree.nodes['forca'].outputs[0].default_value = (1.35, 1.6, 1.8, 2.1)[k] if g in grupos else 0
    LUMINARIA.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 14 if 1 in grupos else 0
    for g, ls in LAMPADAS.items():
        for l, e in ls: l.energy = e if g in grupos else 0
    for m, e in (('vigia', 1.3), ('cortina', .42), ('janelinha', 7)): bpy.data.materials[m].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0 if grupos else e
    PISCA.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 26 if 16 in grupos else 0; POSICAO.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0 if grupos else 1.6
CAMADAS = {'luar': (), 'luz1': (1,), 'luz2': (2,), 'luz3': (3,), 'ouro1': (4,), 'ouro2': (5,), 'longe_luar': (), 'longe_luz1': (6,), 'longe_luz2': (7,), 'visita_luar': (), 'visita_luz': (8,), 'folha_luar': (), 'folha_luz': (1, 2, 3), 'folha_dia': (13,), 'doca_luar': (), 'doca_luz': (10,), 'doca_ouro': (11,), 'doca_tela': (12,), 'assina_luz': (8,), 'notas_luz': (14,), 'provas_luz': (15,), 'estrada_luar': (), 'estrada_pisca': (16,)}
if os.environ.get('RECORTE'):  # refaz só um pedaço, em fração da imagem: esquerda, direita, embaixo, em cima
    r = cena.render; r.use_border = True; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = map(float, os.environ['RECORTE'].split(','))
for nome, grupos in CAMADAS.items():
    if SO and nome not in SO: continue
    olhar(nome.split('_')[0] if '_' in nome else 'perto'); acender(grupos); cena.render.filepath = f'{SAI}/{nome}.exr'; bpy.ops.render.render(write_still=True); print('pronto', nome, flush=True)
