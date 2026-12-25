"""Prepara as texturas para o Blender: reduz para tamanho de site e gera os mapas auxiliares.

Uso: python prep_texturas.py <pasta_das_fotos, que é fontes/> <pasta_NASA_3D_Resources> <pasta_saida>

Fontes reais: Solar System Scope (planetas, Sol, Lua, anel de Saturno) e NASA 3D Resources (luas, Plutão).
Mapas derivados da própria foto: relevo (normal) dos corpos rochosos e brilho do oceano da Terra.
Desenhado a partir de medidas: os anéis finos de Júpiter, Urano e Netuno (raios reais, largura e brilho exagerados).
"""
import json
import os
import sys

import cv2
import numpy as np

SSS, NASA, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
FONTES = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fontes")  # material de fora, com origem em ORIGEM.md
os.makedirs(OUT, exist_ok=True)


def ler(caminho):
    im = cv2.imread(caminho, cv2.IMREAD_UNCHANGED)
    if im is None:
        raise SystemExit(f"textura não encontrada: {caminho}")
    if im.ndim == 2:
        im = cv2.cvtColor(im, cv2.COLOR_GRAY2BGR)
    return im


def redim(im, largura):
    altura = largura // 2
    if im.shape[1] == largura and im.shape[0] == altura:
        return im
    interp = cv2.INTER_AREA if im.shape[1] > largura else cv2.INTER_CUBIC
    return cv2.resize(im, (largura, altura), interpolation=interp)


def salvar(nome, im):
    caminho = os.path.join(OUT, nome)
    if nome.endswith(".jpg"):
        cv2.imwrite(caminho, im, [cv2.IMWRITE_JPEG_QUALITY, 95])
    else:
        cv2.imwrite(caminho, im)
    return caminho


def normal_da_foto(cor, forca, desfoque=1.2):
    """Relevo aproximado a partir do brilho da foto (claro = alto). Convenção OpenGL (verde para cima), como o glTF pede."""
    cinza = cv2.cvtColor(cor, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255.0
    pad = 8
    cinza = cv2.copyMakeBorder(cinza, pad, pad, pad, pad, cv2.BORDER_WRAP)
    cinza = cv2.GaussianBlur(cinza, (0, 0), desfoque)
    dx = cv2.Sobel(cinza, cv2.CV_32F, 1, 0, ksize=3)[pad:-pad, pad:-pad]
    dy = cv2.Sobel(cinza, cv2.CV_32F, 0, 1, ksize=3)[pad:-pad, pad:-pad]
    nx, ny, nz = -dx * forca, dy * forca, np.ones_like(dx)
    comp = np.sqrt(nx * nx + ny * ny + nz * nz)
    rgb = np.dstack([nx / comp, ny / comp, nz / comp]) * 0.5 + 0.5
    return (rgb[..., ::-1] * 255.0 + 0.5).astype(np.uint8)  # BGR para o OpenCV


def preencher_sem_dado(cor, limite=6):
    """Mapas antigos da NASA têm faixas pretas sem imagem: recebem a cor média da parte mapeada."""
    cinza = cv2.cvtColor(cor, cv2.COLOR_BGR2GRAY)
    vazio = cinza <= limite
    if vazio.mean() < 0.02:
        return cor
    media = cor[~vazio].mean(axis=0)
    mascara = cv2.GaussianBlur(vazio.astype(np.float32), (0, 0), 6)[..., None]
    return (cor * (1 - mascara) + media * mascara).astype(np.uint8)


# ---------- Sol ----------
salvar("sol_emissao.jpg", redim(ler(f"{SSS}/8k_sun.jpg"), 2048))

# ---------- Planetas (Solar System Scope) ----------
PLANETAS = {
    # nome: (arquivo, largura da cor, força do relevo ou None)
    "mercurio": ("8k_mercury.jpg", 2048, 2.2),
    "marte": ("8k_mars.jpg", 2048, 2.0),
    "jupiter": ("8k_jupiter.jpg", 2048, None),
    "saturno": ("8k_saturn.jpg", 2048, None),
    "urano": ("8k_uranus.jpg", 2048, None),
    "netuno": ("8k_neptune.jpg", 2048, None),
    "lua": ("8k_moon.jpg", 2048, 2.4),
}
for nome, (arq, larg, forca) in PLANETAS.items():
    cor = redim(ler(f"{SSS}/{arq}"), larg)
    salvar(f"{nome}_cor.jpg", cor)
    if forca:
        salvar(f"{nome}_normal.png", normal_da_foto(redim(cor, min(larg, 2048)), forca))

# ---------- Vênus: do espaço se vê a camada de nuvens, não o solo (por isso sem mapa de relevo) ----------
salvar("venus_cor.jpg", redim(ler(f"{FONTES}/2k_venus_atmosphere.jpg"), 2048))

# ---------- Terra: dia 4K, noite, nuvens, relevo e brilho do oceano ----------
dia8 = ler(f"{SSS}/8k_earth_daymap.jpg")
salvar("terra_cor.jpg", redim(dia8, 4096))
dia2 = redim(dia8, 2048)
salvar("terra_normal.png", normal_da_foto(dia2, 1.6))
b, g, r = [dia2[..., i].astype(np.int16) for i in range(3)]
agua = ((b > r + 12) & (b >= g * 0.85) & (r < 90)).astype(np.float32)
agua = cv2.GaussianBlur(agua, (0, 0), 1.0)
rugosidade = (0.92 - agua * 0.54) * 255.0  # oceano liso (0,38), terra fosca (0,92)
salvar("terra_rugosidade.png", rugosidade.astype(np.uint8))
salvar("terra_noite.jpg", redim(ler(f"{SSS}/8k_earth_nightmap.jpg"), 2048))
nuvens = cv2.cvtColor(redim(ler(f"{SSS}/8k_earth_clouds.jpg"), 2048), cv2.COLOR_BGR2GRAY)
rgba = np.dstack([np.full_like(nuvens, 255)] * 3 + [nuvens])
salvar("terra_nuvens.png", rgba)

# ---------- Anel de Saturno: tira radial com transparência ----------
anel = cv2.imread(f"{SSS}/8k_saturn_ring_alpha.png", cv2.IMREAD_UNCHANGED)
salvar("saturno_anel.png", cv2.resize(anel, (2048, 32), interpolation=cv2.INTER_AREA))

# ---------- Anéis finos de Júpiter, Urano e Netuno: faixa radial desenhada a partir dos raios medidos ----------
# Os raios (km, a partir do centro do planeta) são os medidos pelas sondas Voyager e Galileo e por ocultações de
# estrelas. Largura e brilho são exagerados de propósito: os anéis estreitos de Urano e de Netuno têm de poucos km
# a cerca de 100 km de largura, e os largos (halo e anel principal de Júpiter, Lassell) são quase transparentes;
# na proporção e no brilho exatos sumiriam na tela.
ANEIS_FINOS = {
    "jupiter": dict(
        raio_km=71492, cor=(176, 150, 128), emissao=0.45,
        laminas=[(92000, 122500, 0.035), (122500, 129000, 0.13)],  # halo; anel principal
        linhas=[(128600, 0.006, 0.22)],  # a borda de fora do anel principal, a parte mais brilhante
    ),
    "urano": dict(
        raio_km=25559, cor=(150, 156, 166), emissao=0.40,
        laminas=[],
        linhas=[  # (raio, meia-largura em raios do planeta, opacidade): 6, 5, 4, alfa, beta, eta, gama, delta, lambda, epsilon
            (41837, 0.004, 0.22), (42234, 0.004, 0.22), (42571, 0.004, 0.22), (44718, 0.004, 0.32), (45661, 0.004, 0.32),
            (47176, 0.004, 0.22), (47627, 0.004, 0.32), (48300, 0.004, 0.32), (50024, 0.004, 0.12), (51149, 0.009, 0.60),
        ],
    ),
    "netuno": dict(
        raio_km=24764, cor=(168, 164, 168), emissao=0.45,
        laminas=[(53200, 57200, 0.10)],  # Lassell, a lâmina larga e tênue entre Le Verrier e Arago
        linhas=[(41900, 0.030, 0.16), (53200, 0.006, 0.45), (57200, 0.006, 0.25), (62933, 0.008, 0.65)],  # Galle, Le Verrier, Arago, Adams
    ),
}
BORDA_LAMINA, FOLGA = 0.010, 0.01  # em raios do planeta: borda suave das lâminas e sobra de malha além do último anel


def faixa_do_anel(dados, largura=1024, altura=16):
    """RGBA de largura x altura: da esquerda (borda de dentro da malha) para a direita (borda de fora)."""
    km = dados["raio_km"]
    bordas = [(a / km - BORDA_LAMINA, b / km + BORDA_LAMINA) for a, b, _ in dados["laminas"]]
    bordas += [(centro / km - 2.5 * meia, centro / km + 2.5 * meia) for centro, meia, _ in dados["linhas"]]
    dentro, fora = min(a for a, _ in bordas) - FOLGA, max(b for _, b in bordas) + FOLGA
    r = np.linspace(dentro, fora, largura, dtype=np.float32)
    transparente = np.ones_like(r)
    for a, b, opacidade in dados["laminas"]:
        degrau = np.clip((r - a / km) / BORDA_LAMINA + 0.5, 0, 1) * np.clip((b / km - r) / BORDA_LAMINA + 0.5, 0, 1)
        transparente *= 1 - opacidade * degrau
    for centro, meia, opacidade in dados["linhas"]:
        transparente *= 1 - opacidade * np.exp(-0.5 * ((r - centro / km) / meia) ** 2)
    alfa = ((1 - transparente) * 255 + 0.5).astype(np.uint8)
    faixa = np.empty((altura, largura, 4), np.uint8)
    faixa[..., :3] = dados["cor"][::-1]  # BGR para o OpenCV
    faixa[..., 3] = alfa
    return faixa, round(float(dentro), 3), round(float(fora), 3)


limites = {}
for nome, dados in ANEIS_FINOS.items():
    faixa, dentro, fora = faixa_do_anel(dados)
    salvar(f"{nome}_anel.png", faixa)
    limites[nome] = dict(raio_interno=dentro, raio_externo=fora, emissao=dados["emissao"])
with open(os.path.join(OUT, "aneis_finos.json"), "w", encoding="utf-8") as arq:
    json.dump(limites, arq, indent=2)  # a montagem no Blender usa os mesmos raios para a malha

# ---------- Luas e Plutão (NASA 3D Resources) ----------
LUAS = {
    # nome: (pasta/arquivo NASA, força do relevo ou None)
    "fobos": ("Mars - Phobos/Mars - Phobos.jpg", 2.6),
    "deimos": ("Mars - Deimos/Mars - Deimos.jpg", 2.2),
    "io": ("Jupiter - Io (A)/Jupiter - Io (A).jpg", 1.0),
    "europa": ("Jupiter - Europa/Jupiter - Europa.jpg", 0.9),
    "ganimedes": ("Jupiter - Ganymede/Jupiter - Ganymede.jpg", 1.6),
    "calisto": ("Jupiter - Callisto/Jupiter - Callisto.jpg", 1.8),
    "tita": ("Saturn - Titan/Saturn - Titan.jpg", None),
    "encelado": ("Saturn - Enceladus/Saturn - Enceladus.jpg", 1.2),
    "mimas": ("Saturn - Mimas/Saturn - Mimas.jpg", 2.0),
    "reia": ("Saturn - Rhea/Saturn - Rhea.jpg", 1.8),
    "titania": ("Uranus - Titania/Uranus - Titania.jpg", 1.6),
    "oberon": ("Uranus - Oberon/Uranus - Oberon.jpg", 1.6),
    "miranda": ("Uranus - Miranda/Uranus - Miranda.jpg", 1.8),
    "tritao": ("Neptune - Triton/Neptune - Triton.jpg", 1.4),
    "plutao": ("Pluto/Pluto.jpg", 1.2),
    "caronte": ("Pluto - Charon/Pluto - Charon.jpg", 1.6),
}
for nome, (arq, forca) in LUAS.items():
    cor = preencher_sem_dado(redim(ler(f"{NASA}/{arq}"), 1024))
    salvar(f"{nome}_cor.jpg", cor)
    if forca:
        salvar(f"{nome}_normal.png", normal_da_foto(cor, forca, desfoque=1.0))
    if nome in ("fobos", "deimos"):
        # altura suave para deformar a malha (forma irregular) no Blender
        altura = cv2.GaussianBlur(cv2.cvtColor(cor, cv2.COLOR_BGR2GRAY), (0, 0), 14)
        salvar(f"{nome}_altura.png", altura)

# ---------- Corte do Sol: camadas internas em proporção real ----------
# núcleo até 0,25 R; zona radiativa até 0,70 R; zona convectiva até a fotosfera (1,0 R)
N = 1024
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
cx = cy = (N - 1) / 2.0
raio = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2) / (N / 2.0)

rng = np.random.default_rng(4)
polar = rng.random((720, 256), dtype=np.float32)  # linhas = ângulo, colunas = raio
plumas = cv2.GaussianBlur(cv2.copyMakeBorder(polar, 32, 32, 0, 0, cv2.BORDER_WRAP), (0, 0), sigmaX=26, sigmaY=2.2)[32:-32]
celulas = cv2.GaussianBlur(cv2.copyMakeBorder(polar, 32, 32, 0, 0, cv2.BORDER_WRAP), (0, 0), sigmaX=5, sigmaY=4)[32:-32]


def para_cartesiano(mapa):
    mapa = (mapa - mapa.min()) / (mapa.max() - mapa.min())
    return cv2.warpPolar(mapa, (N, N), (cx, cy), N / 2.0, cv2.WARP_INVERSE_MAP | cv2.INTER_LINEAR | cv2.WARP_POLAR_LINEAR)


plumas, celulas = para_cartesiano(plumas), para_cartesiano(celulas)


def rampa(t, paradas):
    t = np.clip(t, 0, 1)[..., None]
    pos = [p for p, _ in paradas]
    cores = np.array([c for _, c in paradas], np.float32)
    saida = np.zeros(t.shape[:2] + (3,), np.float32)
    for i in range(len(pos) - 1):
        f = np.clip((t - pos[i]) / (pos[i + 1] - pos[i]), 0, 1)
        if i == 0:
            saida = cores[0] * (1 - f) + cores[1] * f
        else:
            saida = np.where(t >= pos[i], cores[i] * (1 - f) + cores[i + 1] * f, saida)
    return saida


camadas = rampa(raio, [
    (0.00, (1.00, 0.98, 0.90)),  # núcleo
    (0.22, (1.00, 0.90, 0.55)),
    (0.26, (1.00, 0.74, 0.26)),  # início da zona radiativa
    (0.68, (0.98, 0.50, 0.10)),
    (0.70, (1.00, 0.66, 0.22)),  # tacoclina
    (0.72, (0.90, 0.36, 0.06)),  # zona convectiva
    (0.97, (0.72, 0.20, 0.03)),
    (0.985, (1.00, 0.80, 0.42)),  # fotosfera
    (1.00, (1.00, 0.92, 0.62)),
])
na_convectiva = np.clip((raio - 0.70) / 0.04, 0, 1) * np.clip((0.985 - raio) / 0.03, 0, 1)
na_radiativa = np.clip((raio - 0.26) / 0.05, 0, 1) * np.clip((0.69 - raio) / 0.05, 0, 1)
textura = (plumas * 0.75 + celulas * 0.45 - 0.55)[..., None] * 0.55 * na_convectiva[..., None]
raios_suaves = (plumas - 0.5)[..., None] * 0.14 * na_radiativa[..., None]
camadas = np.clip(camadas * (1 + textura + raios_suaves), 0, 1)
camadas[raio > 1.0] = 0
salvar("sol_camadas.png", (camadas[..., ::-1] * 255 + 0.5).astype(np.uint8))

print("texturas prontas em", OUT)
for f in sorted(os.listdir(OUT)):
    print(f"  {os.path.getsize(os.path.join(OUT, f)) / 1024:8.0f} KB  {f}")
