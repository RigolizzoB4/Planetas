"""Monta o Sol, os planetas e as luas do Planetas no Blender e exporta um GLB leve por corpo.

Roda sem interface:
    python montar_sistema_solar.py <pasta_texturas> <pasta_saida>
ou dentro do Blender (Scripting > Run Script), ajustando TEX e SAIDA abaixo.

Segue a skill "Blender para site": materiais Principled BSDF com Image Texture, transformações
aplicadas, +Y Up, um GLB por corpo. A compressão (Meshopt + WebP) é feita depois, no glTF Transform.

O script cria tudo do zero num arquivo vazio. Não rode dentro de uma cena sua: ele começa limpando o arquivo.
"""
import json
import math
import os
import sys

import bpy  # precisa vir antes: no Blender em modo módulo, o bmesh só existe depois dele
import bmesh

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
TEX = os.path.abspath(args[0]) if len(args) > 0 else "//texturas"
SAIDA = os.path.abspath(args[1]) if len(args) > 1 else "//saida"
os.makedirs(os.path.join(SAIDA, "glb"), exist_ok=True)

# Tamanhos e posições só da vitrine dentro do .blend (iguais aos tamanhos do site).
# Cada GLB sai com raio 1; quem define o tamanho na página é o código do site.
TAMANHO_SITE = {
    "Sol": 5.5, "Mercurio": 0.38, "Venus": 0.95, "Terra": 1.0, "Marte": 0.53, "Jupiter": 2.8,
    "Saturno": 2.3, "Urano": 1.6, "Netuno": 1.5, "Plutao": 0.18,
}

# ---------------------------------------------------------------- utilidades


def limpar_arquivo():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    cena = bpy.context.scene
    cena.unit_settings.system = "METRIC"
    return cena


def colecao(nome, pai=None):
    col = bpy.data.collections.new(nome)
    (pai or bpy.context.scene.collection).children.link(col)
    return col


def imagem(arquivo, cor=True):
    img = bpy.data.images.load(os.path.join(TEX, arquivo), check_existing=True)
    img.colorspace_settings.name = "sRGB" if cor else "Non-Color"
    return img


def material(nome, cor=None, normal=None, forca_normal=1.0, rugosidade=0.9, mapa_rugosidade=None,
             emissao=None, forca_emissao=1.0, cor_emissao=None, alfa=False, cor_base=(1, 1, 1, 1), dupla_face=False):
    """Principled BSDF só com o que o glTF entende: cor, rugosidade, normal, emissão e alfa."""
    mat = bpy.data.materials.new(nome)
    if bpy.app.version < (5, 0, 0):
        mat.use_nodes = True  # do Blender 5 em diante todo material já nasce com nós
    mat.use_backface_culling = not dupla_face  # esfera fechada não precisa do lado de dentro
    nos, elos = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nos["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = cor_base
    bsdf.inputs["Metallic"].default_value = 0.0
    bsdf.inputs["Roughness"].default_value = rugosidade
    x = -700
    if cor:
        no = nos.new("ShaderNodeTexImage")
        no.image, no.location = imagem(cor), (x, 300)
        elos.new(no.outputs["Color"], bsdf.inputs["Base Color"])
        if alfa:
            elos.new(no.outputs["Alpha"], bsdf.inputs["Alpha"])
            mat.surface_render_method = "BLENDED"
    if mapa_rugosidade:
        no = nos.new("ShaderNodeTexImage")
        no.image, no.location = imagem(mapa_rugosidade, cor=False), (x, 0)
        elos.new(no.outputs["Color"], bsdf.inputs["Roughness"])
    if normal:
        no = nos.new("ShaderNodeTexImage")
        no.image, no.location = imagem(normal, cor=False), (x, -300)
        mapa = nos.new("ShaderNodeNormalMap")
        mapa.location = (x + 300, -300)
        mapa.inputs["Strength"].default_value = forca_normal
        elos.new(no.outputs["Color"], mapa.inputs["Color"])
        elos.new(mapa.outputs["Normal"], bsdf.inputs["Normal"])
    if emissao:
        no = nos.new("ShaderNodeTexImage")
        no.image, no.location = imagem(emissao), (x, -600)
        elos.new(no.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = forca_emissao
    elif cor_emissao:
        bsdf.inputs["Emission Color"].default_value = cor_emissao
        bsdf.inputs["Emission Strength"].default_value = forca_emissao
    return mat


def esfera(nome, col, mat, segmentos=96, aneis=48, escala=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segmentos, ring_count=aneis, radius=1.0, calc_uvs=True)
    obj = bpy.context.active_object
    obj.name = obj.data.name = nome
    obj.scale = escala
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    for face in obj.data.polygons:
        face.use_smooth = True
    obj.data.materials.append(mat)
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)
    return obj


def anel(nome, col, mat, raio_interno, raio_externo, segmentos=160):
    """Anel plano no equador. UV radial: U vai da borda de dentro (0) à de fora (1)."""
    malha = bpy.data.meshes.new(nome)
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    for i in range(segmentos):
        a0, a1 = 2 * math.pi * i / segmentos, 2 * math.pi * (i + 1) / segmentos
        pontos = [(raio_interno, a0, 0.0), (raio_externo, a0, 1.0), (raio_externo, a1, 1.0), (raio_interno, a1, 0.0)]
        verts = [bm.verts.new((r * math.cos(a), r * math.sin(a), 0.0)) for r, a, _ in pontos]
        face = bm.faces.new(verts)
        for laco, (_, a, u) in zip(face.loops, pontos):
            laco[uv].uv = (u, 0.5)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bm.to_mesh(malha)
    bm.free()
    obj = bpy.data.objects.new(nome, malha)
    obj.data.materials.append(mat)
    col.objects.link(obj)
    return obj


def meio_disco(nome, col, mat, plano, radiais=24, angulares=48):
    """Face do corte do Sol: meio disco de raio 1 com a textura das camadas centrada no meio."""
    malha = bpy.data.meshes.new(nome)
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")

    def ponto(r, a):
        h, v = r * math.cos(a), r * math.sin(a)
        pos = (h, 0.0, v) if plano == "XZ" else (0.0, h, v)
        return pos, (0.5 + h / 2, 0.5 + v / 2)

    inicio = math.pi / 2 if plano == "XZ" else -math.pi / 2  # XZ: lado x<=0; YZ: lado y>=0
    for i in range(radiais):
        r0, r1 = i / radiais, (i + 1) / radiais
        for j in range(angulares):
            a0 = inicio + math.pi * j / angulares
            a1 = inicio + math.pi * (j + 1) / angulares
            cantos = [ponto(r0, a0), ponto(r1, a0), ponto(r1, a1), ponto(r0, a1)]
            if i == 0:
                cantos = cantos[1:]  # triângulo no centro
            face = bm.faces.new([bm.verts.new(p) for p, _ in cantos])
            for laco, (_, coord) in zip(face.loops, cantos):
                laco[uv].uv = coord
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bm.to_mesh(malha)
    bm.free()
    obj = bpy.data.objects.new(nome, malha)
    obj.data.materials.append(mat)
    col.objects.link(obj)
    return obj


def exportar(nome_arquivo, objetos):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objetos:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objetos[0]
    bpy.ops.export_scene.gltf(
        filepath=os.path.join(SAIDA, "glb", nome_arquivo),
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_cameras=False,
        export_lights=False,
        export_animations=False,
    )


# ---------------------------------------------------------------- cena

cena = limpar_arquivo()
col_sol = colecao("Sol")
col_corte = colecao("Sol_Corte")
col_planetas = colecao("Planetas")
col_luas = colecao("Luas")

# ---- Sol: esfera emissiva com a foto da fotosfera
mat_sol = material("Sol_Fotosfera", emissao="sol_emissao.jpg", forca_emissao=3.0, cor_base=(0, 0, 0, 1), rugosidade=1.0)
sol = esfera("Sol", col_sol, mat_sol)
exportar("sol.glb", [sol])

# ---- Sol em corte: duas faces com as camadas internas + núcleo em relevo
mat_camadas = material("Sol_Camadas", emissao="sol_camadas.png", forca_emissao=1.7, cor_base=(0, 0, 0, 1), rugosidade=1.0, dupla_face=True)
mat_nucleo = material("Sol_Nucleo", cor_emissao=(1.0, 0.86, 0.50, 1), forca_emissao=1.25, cor_base=(0, 0, 0, 1), rugosidade=1.0)
face_a = meio_disco("Sol_Corte_FaceA", col_corte, mat_camadas, "XZ")
face_b = meio_disco("Sol_Corte_FaceB", col_corte, mat_camadas, "YZ")
nucleo = esfera("Sol_Nucleo", col_corte, mat_nucleo, segmentos=48, aneis=24, escala=(0.25, 0.25, 0.25))
exportar("sol_corte.glb", [face_a, face_b, nucleo])

# Casca cortada: só para ver o corte montado dentro do .blend (no site a casca é a própria fotosfera)
casca = esfera("Sol_Casca_Corte", col_corte, mat_sol)
bm = bmesh.new()
bm.from_mesh(casca.data)
fora = [f for f in bm.faces if f.calc_center_median().x < -1e-4 and f.calc_center_median().y > 1e-4]
bmesh.ops.delete(bm, geom=fora, context="FACES")
bm.to_mesh(casca.data)
bm.free()

# ---- Planetas
PLANETAS = [
    # nome, arquivo, material
    ("Mercurio", "mercurio", dict(cor="mercurio_cor.jpg", normal="mercurio_normal.png", rugosidade=0.92)),
    ("Venus", "venus", dict(cor="venus_cor.jpg", rugosidade=0.9)),  # a camada de nuvens vista do espaço
    ("Marte", "marte", dict(cor="marte_cor.jpg", normal="marte_normal.png", rugosidade=0.93)),
    ("Jupiter", "jupiter", dict(cor="jupiter_cor.jpg", rugosidade=0.78)),
    ("Urano", "urano", dict(cor="urano_cor.jpg", rugosidade=0.72)),
    ("Netuno", "netuno", dict(cor="netuno_cor.jpg", rugosidade=0.72)),
    ("Plutao", "plutao", dict(cor="plutao_cor.jpg", normal="plutao_normal.png", rugosidade=0.92)),
]
# Anéis finos de Júpiter, Urano e Netuno: raios de dentro e de fora (em raios do planeta) gravados junto com a
# faixa radial por prep_texturas.py, que é onde ficam os raios medidos de cada anel
with open(os.path.join(TEX, "aneis_finos.json"), encoding="utf-8") as arq:
    ANEIS_FINOS = json.load(arq)
objetos = {"Sol": [sol]}
for nome, arquivo, props in PLANETAS:
    obj = esfera(nome, col_planetas, material(nome, **props))
    pecas = [obj]
    if arquivo in ANEIS_FINOS:
        dados, faixa = ANEIS_FINOS[arquivo], f"{arquivo}_anel.png"
        mat = material(f"{nome}_Anel", cor=faixa, alfa=True, rugosidade=0.9, dupla_face=True,
                       emissao=faixa, forca_emissao=dados["emissao"])
        pecas.append(anel(f"{nome}_Anel", col_planetas, mat, dados["raio_interno"], dados["raio_externo"]))
    exportar(f"{arquivo}.glb", pecas)  # peças soltas no GLB, como na Terra e em Saturno
    for peca in pecas[1:]:
        peca.parent = obj
    objetos[nome] = [obj]

# Terra: superfície (dia, relevo, oceano brilhante, luzes da noite) + camada de nuvens
mat_terra = material("Terra", cor="terra_cor.jpg", normal="terra_normal.png", forca_normal=0.8,
                     mapa_rugosidade="terra_rugosidade.png", emissao="terra_noite.jpg", forca_emissao=1.0)
terra = esfera("Terra", col_planetas, mat_terra, segmentos=128, aneis=64)
mat_nuvens = material("Terra_Nuvens", cor="terra_nuvens.png", alfa=True, rugosidade=1.0)
nuvens = esfera("Terra_Nuvens", col_planetas, mat_nuvens, escala=(1.012, 1.012, 1.012))
exportar("terra.glb", [terra, nuvens])  # peças soltas no GLB; o vínculo abaixo é só para a vitrine do .blend
nuvens.parent = terra
objetos["Terra"] = [terra]

# Saturno: planeta achatado nos polos (como o real) + anéis nas proporções reais (anel D até anel A)
mat_anel = material("Saturno_Anel", cor="saturno_anel.png", alfa=True, rugosidade=0.85, dupla_face=True,
                    emissao="saturno_anel.png", forca_emissao=0.4)
saturno = esfera("Saturno", col_planetas, material("Saturno", cor="saturno_cor.jpg", rugosidade=0.78), escala=(1, 1, 0.902))
aneis_saturno = anel("Saturno_Anel", col_planetas, mat_anel, raio_interno=1.11, raio_externo=2.33)
exportar("saturno.glb", [saturno, aneis_saturno])
aneis_saturno.parent = saturno
objetos["Saturno"] = [saturno]

# ---- Luas (texturas NASA). Fobos e Deimos: elipsoide nas medidas reais + relevo
LUAS = [
    # nome, arquivo, tem relevo, rugosidade
    ("Lua", "lua", True, 0.93), ("Io", "io", True, 0.80), ("Europa", "europa", True, 0.45),
    ("Ganimedes", "ganimedes", True, 0.75), ("Calisto", "calisto", True, 0.88), ("Tita", "tita", False, 0.70),
    ("Encelado", "encelado", True, 0.40), ("Mimas", "mimas", True, 0.88), ("Reia", "reia", True, 0.85),
    ("Titania", "titania", True, 0.82), ("Oberon", "oberon", True, 0.85), ("Miranda", "miranda", True, 0.80),
    ("Tritao", "tritao", True, 0.65), ("Caronte", "caronte", True, 0.90),
]
luas = []
for nome, arquivo, relevo, rug in LUAS:
    props = dict(cor=f"{arquivo}_cor.jpg", rugosidade=rug)
    if relevo:
        props["normal"] = f"{arquivo}_normal.png"
    obj = esfera(nome, col_luas, material(nome, **props), segmentos=64, aneis=32)
    exportar(f"{arquivo}.glb", [obj])
    luas.append(obj)

IRREGULARES = {
    # eixos reais em km: Fobos 27 x 22 x 18; Deimos 15 x 12,2 x 11
    "Fobos": ("fobos", (1.0, 22 / 27, 18 / 27), 0.16),
    "Deimos": ("deimos", (1.0, 12.2 / 15, 11 / 15), 0.12),
}
for nome, (arquivo, eixos, forca) in IRREGULARES.items():
    mat = material(nome, cor=f"{arquivo}_cor.jpg", normal=f"{arquivo}_normal.png", rugosidade=0.95)
    obj = esfera(nome, col_luas, mat, segmentos=96, aneis=48, escala=eixos)
    tex = bpy.data.textures.new(f"{nome}_Altura", "IMAGE")
    tex.image = imagem(f"{arquivo}_altura.png", cor=False)
    mod = obj.modifiers.new("Relevo", "DISPLACE")  # fica como modificador no .blend; a exportação aplica
    mod.texture, mod.texture_coords, mod.strength, mod.mid_level = tex, "UV", forca, 0.5
    exportar(f"{arquivo}.glb", [obj])
    luas.append(obj)

# ---------------------------------------------------------------- vitrine no .blend

x = 0.0
for nome in ["Sol", "Mercurio", "Venus", "Terra", "Marte", "Jupiter", "Saturno", "Urano", "Netuno", "Plutao"]:
    obj = objetos[nome][0]
    raio = TAMANHO_SITE[nome]
    # Quem tem anel ocupa na fileira até a borda do anel, mais uma folga (em Saturno, 2,33 + 0,07 raios)
    ate_o_anel = [max(v.co.length for v in filho.data.vertices) + 0.07 for filho in obj.children if "Anel" in filho.name]
    largura = raio * max([1.0] + ate_o_anel)
    x += largura
    obj.location, obj.scale = (x, 0, 0), (raio, raio, raio)
    x += largura + 0.9
for i, obj in enumerate(luas):  # fileira de baixo; luas ampliadas na vitrine para dar para ver
    obj.location, obj.scale = (14.0 + i * 1.7, 0, -5.2), (0.7, 0.7, 0.7)
raio_sol = TAMANHO_SITE["Sol"]
for obj in (face_a, face_b, nucleo, casca):  # Sol em corte ao lado do Sol inteiro, no mesmo tamanho
    obj.location, obj.scale = (-raio_sol - 1.5, 0, 0), (raio_sol, raio_sol, raio_sol)

bpy.ops.outliner.orphans_purge(do_recursive=True)  # File > Clean Up > Purge Unused Data
bpy.ops.file.pack_all()  # texturas dentro do .blend: abre em qualquer máquina
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SAIDA, "sistema_solar_b4.blend"))
print("OK:", len(os.listdir(os.path.join(SAIDA, "glb"))), "GLB em", os.path.join(SAIDA, "glb"))
