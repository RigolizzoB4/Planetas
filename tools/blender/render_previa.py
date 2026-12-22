"""Renderiza prévias (Cycles, CPU) da vitrine do .blend para conferir os corpos antes de ir para o site.

Uso: python render_previa.py <arquivo.blend> <pasta_saida> [amostras] [planetas|luas|perto|aneis|corte|todas]
"""
import math
import os
import sys

import bpy
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
BLEND, SAIDA = os.path.abspath(args[0]), os.path.abspath(args[1])
AMOSTRAS = int(args[2]) if len(args) > 2 else 40
os.makedirs(SAIDA, exist_ok=True)

bpy.ops.wm.open_mainfile(filepath=BLEND)
cena = bpy.context.scene
cena.render.engine = "CYCLES"
cena.cycles.device = "CPU"
cena.cycles.samples = AMOSTRAS
cena.cycles.use_denoising = True
cena.cycles.max_bounces = 3
cena.view_settings.view_transform = "Standard"
cena.render.image_settings.file_format = "JPEG"
cena.render.image_settings.quality = 90

mundo = bpy.data.worlds.new("Espaco")
if bpy.app.version < (5, 0, 0):
    mundo.use_nodes = True
mundo.node_tree.nodes["Background"].inputs["Color"].default_value = (0.004, 0.004, 0.006, 1)
cena.world = mundo

luz_dados = bpy.data.lights.new("LuzDoSol", "SUN")
luz_dados.energy = 4.0
luz_dados.angle = math.radians(1.0)
luz = bpy.data.objects.new("LuzDoSol", luz_dados)
cena.collection.objects.link(luz)
luz.rotation_euler = (math.radians(70), 0, math.radians(-115))  # vem da esquerda, um pouco de frente

# O Sol aparece na foto, mas não pinta os vizinhos de laranja nem faz sombra neles: a luz da prévia é só a lâmpada acima
for nome in ("Sol", "Sol_Casca_Corte", "Sol_Corte_FaceA", "Sol_Corte_FaceB", "Sol_Nucleo"):
    obj = bpy.data.objects[nome]
    obj.visible_diffuse = obj.visible_glossy = obj.visible_shadow = False

cam_dados = bpy.data.cameras.new("Camera")
cam_dados.type = "ORTHO"
cam = bpy.data.objects.new("Camera", cam_dados)
cena.collection.objects.link(cam)
cena.camera = cam


def caixa(nomes):
    pts = []
    for nome in nomes:
        obj = bpy.data.objects[nome]
        for canto in obj.bound_box:
            pts.append(obj.matrix_world @ Vector(canto))
        for filho in obj.children:
            for canto in filho.bound_box:
                pts.append(filho.matrix_world @ Vector(canto))
    mn = Vector([min(p[i] for p in pts) for i in range(3)])
    mx = Vector([max(p[i] for p in pts) for i in range(3)])
    return mn, mx


def renderizar(arquivo, nomes, largura, margem=1.12, elevacao=12.0, giro=0.0):
    mn, mx = caixa(nomes)
    centro = (mn + mx) / 2
    dx, dz = mx.x - mn.x, max(mx.z - mn.z, mx.y - mn.y)
    altura = max(1, round(largura * (dz * margem) / (dx * margem)))
    altura = max(altura, largura // 5)
    cena.render.resolution_x, cena.render.resolution_y = largura, altura
    cam_dados.ortho_scale = max(dx * margem, dz * margem * largura / altura)
    el, gi = math.radians(elevacao), math.radians(giro)
    direcao = Vector((math.sin(gi) * math.cos(el), -math.cos(gi) * math.cos(el), math.sin(el)))
    cam.location = centro + direcao * 80
    cam.rotation_euler = (centro - cam.location).to_track_quat("-Z", "Y").to_euler()
    cena.render.filepath = os.path.join(SAIDA, arquivo)
    bpy.ops.render.render(write_still=True)


visao = args[3] if len(args) > 3 else "todas"
if visao in ("todas", "planetas"):
    renderizar("previa_planetas.jpg", ["Sol", "Mercurio", "Venus", "Terra", "Marte", "Jupiter", "Saturno", "Urano", "Netuno", "Plutao"], 2000)
if visao in ("todas", "luas"):
    renderizar("previa_luas.jpg", ["Lua", "Io", "Europa", "Ganimedes", "Calisto", "Tita", "Encelado", "Mimas", "Reia",
                                   "Titania", "Oberon", "Miranda", "Tritao", "Caronte", "Fobos", "Deimos"], 2000)
if visao in ("todas", "perto"):
    renderizar("previa_terra_saturno.jpg", ["Terra", "Marte", "Jupiter", "Saturno"], 1800, elevacao=14)
if visao in ("todas", "aneis"):
    renderizar("previa_aneis.jpg", ["Venus", "Jupiter", "Urano", "Netuno"], 1800, elevacao=22)
if visao in ("todas", "corte"):
    luz.hide_render = True
    renderizar("previa_sol_corte.jpg", ["Sol_Casca_Corte"], 900, elevacao=18, giro=-150)
