"""Junta as imagens de fabrica.py nas que o site usa. De perto: o luar, com o céu transparente; as três levas de
luz, em cinza, uma em cima da outra; e a luz dourada que chega, no alto (vermelho) e perto do telhado (verde). De longe: o luar e a luz branca que
sai, nos mesmos dois lugares. Na visita, na doca do comprador e na fábrica acesa do fim: o luar e uma leva só, com as cores dela;
na doca, também a luz do pagamento e a da ligação; no fim, a do amanhecer. No tablet, nas notas e na mesa das provas, uma leva só, com o
escuro em volta; na estrada, o luar e o pisca-alerta. As luzes são guardadas em raiz.
Precisa de OpenEXR, OpenCV e Pillow. Uso: PAPEIS=<pasta de papeis.py> python -I fabrica_web.py <pasta dos .exr> <pasta de saída> [largura] [só estas]"""
import os, sys, cv2, numpy as np, OpenEXR
ENT, SAI = sys.argv[1:3]; SO = sys.argv[4:]
L = int((sys.argv[3:] or ['2400'])[0])  # a largura de cada imagem
A = -(-L * 9 // 64) * 4  # a altura, em 16:9, até o múltiplo de quatro: só assim a placa consegue comprimir a imagem (compactar.js)
TETO = 2.2  # a luz mais forte que cabe no arquivo; fabrica.js desfaz a conta
GANHO_DO_LUAR = 6  # o luar é fraco: sobe seis vezes, e fabrica.js desconta
CINZA = np.array([.30, .59, .11], 'f4')  # quanto cada cor pesa no claro que o olho vê


def ler(nome):
    c = OpenEXR.File(f'{ENT}/{nome}.exr').channels()
    p = c['RGBA'].pixels if 'RGBA' in c else np.dstack([c[k].pixels for k in 'RGBA'])
    return cv2.resize(p.astype('f4'), (L, A), interpolation=cv2.INTER_AREA)


def gravar(arquivo, rgb, qualidade):
    ok = cv2.imwrite(f'{SAI}/{arquivo}', (rgb * 255).round().astype('u1'), [cv2.IMWRITE_WEBP_QUALITY, qualidade])
    assert ok, arquivo


def segurar(cor, teto):
    """O que passa do teto perde força, e não a cor."""
    return np.maximum(cor, 0) / np.maximum(cor.max(2, keepdims=True) / teto, 1)


def serra(x, arvores=()):
    """A serra do fundo é um polígono, e as luzes da cidade, quadrados iguais: aqui ela ganha a mata no contorno, e as luzes, tamanhos e cores diferentes."""
    sorte, k = np.random.default_rng(4), L / 2400
    # as luzes: sai cada quadrado, entra um ponto redondo; e, entre elas, outras, mais fracas
    miudas = cv2.connectedComponentsWithStats((x[..., :3].max(2) > .10).astype('u1'))[2:]
    luzes = [(st, c) for st, c in zip(miudas[0][1:], miudas[1][1:]) if st[4] < 1500 * k * k and st[1] < .37 * L]
    fora = np.zeros(x.shape[:2], 'u1')
    for (cx, cy, w, h, _), _ in luzes: fora[cy - 3:cy + h + 3, max(cx - 3, 0):cx + w + 3] = 1
    fica = (1 - fora).astype('f4'); em_volta = cv2.GaussianBlur(x[..., :3] * fica[..., None], (0, 0), 7 * k) / np.maximum(cv2.GaussianBlur(fica, (0, 0), 7 * k), 1e-4)[..., None]
    x[..., :3] = np.where(fora[..., None] > 0, em_volta, x[..., :3])
    pontos = [(c, True) for _, c in luzes[::2]] + [(luzes[n][1] + (sorte.normal(0, 70 * k), sorte.normal(0, 7 * k)), False) for n in sorte.integers(0, len(luzes), 5 * len(luzes) // 4)] if luzes else []
    for (cx, cy), grande in pontos:
        r = k * (sorte.uniform(.55, .95) if grande else sorte.uniform(.45, .65)); forca = sorte.uniform(.08, .34) if grande else sorte.uniform(.02, .08)  # no fim da tarde a cidade mal acendeu
        i, j = int(cy), int(cx); y0, y1, x0, x1 = i - 9, i + 10, max(j - 9, 0), min(j + 10, L)
        if x1 - x0 < 4: continue
        yy, xx = np.mgrid[y0:y1, x0:x1]; cor = np.array([1, .69, .35]) * (1 - (q := .25 * sorte.random() ** 2)) + np.array([.92, .96, 1]) * q
        x[y0:y1, x0:x1, :3] += (np.exp(-((yy - cy) ** 2 + (xx - cx) ** 2) / (2 * r * r)) * x[y0:y1, x0:x1, 3])[..., None] * cor * forca
    # os para-brisas dos caminhões, acesos sem ter de onde
    vidro = (x[..., :3].max(2) > .03) & (x[..., 2] > x[..., 0] * .95); vidro[:int(.385 * L)] = False; vidro[int(.42 * L):] = False
    x[..., :3] *= 1 - .72 * cv2.GaussianBlur(cv2.dilate(vidro.astype('f4'), np.ones((3, 3))), (0, 0), 1.2 * k)[..., None]
    # o contorno, até a primeira chaminé
    topo = (x[..., 3] > .5).argmax(0).astype('f4'); fim = L // 3 + int((np.abs(np.diff(topo[L // 3:])) > 50 * k).argmax())
    copas = np.zeros(fim, 'f4')  # árvores de todo tamanho, vistas de muito longe: um serrilhado miúdo, sem desenho que se repita
    for largo, alto in ((1.3, .9), (3.2, 1.4), (8.0, 2.0), (30, 1.6)):
        q = cv2.GaussianBlur(sorte.standard_normal(fim).astype('f4')[None], (0, 0), largo * k)[0]; copas += q / q.std() * alto * k
    novo = cv2.GaussianBlur(topo[None, :fim], (0, 0), 26 * k)[0] - copas
    y = np.arange(x.shape[0], dtype='f4')[:, None]; cobre = np.clip(y - novo + .5, 0, 1); ate = topo[:fim] + max(float((novo - topo[:fim]).max()), 0) + 4
    cor = cv2.GaussianBlur(x[np.minimum(ate + 8 * k, x.shape[0] - 1).astype(int), np.arange(fim), :3][None], (0, 0), 9 * k)[0] * .8
    x[:, :fim] = np.where((y < ate)[..., None], np.dstack([cor[None] * cobre[..., None], cobre]), x[:, :fim])
    # e as árvores contra o céu: as folhas eram cacos grandes; o contorno vira galhos miúdos
    for c0, c1 in arvores:
        i, f = int(c0 * L), int(c1 * L); q, u = x[int(.26 * L):int(.40 * L), i:f], np.arange(f - i); a = q[..., 3].copy()
        ruido = sum(r / r.std() * g for r, g in ((cv2.GaussianBlur(sorte.standard_normal(a.shape).astype('f4'), (0, 0), e * k), g) for e, g in ((1.1, .10), (2.6, .13), (6, .10))))
        largo = cv2.GaussianBlur(a, (0, 0), 5 * k); miudo = np.clip((largo - .5 + ruido) * 5 + .5, 0, 1); miudo[largo > .97] = 1; miudo[largo < .16] = 0
        beira = np.clip(np.minimum(u + 1, (f - i - u) if f < L else 99) / (10 * k), 0, 1); novo_a = a + (miudo - a) * beira
        dentro = cv2.GaussianBlur(q[..., :3], (0, 0), 5 * k) / np.maximum(largo, .05)[..., None]; x[int(.26 * L):int(.40 * L), i:f] = np.dstack([np.where(a[..., None] > .98, q[..., :3], dentro) * novo_a[..., None], novo_a])
    return x


def copas(x):
    """As árvores da esquerda, vistas de longe: cada folha virava um ponto, e a copa chiava. O miolo dela fica macio; o contorno, não."""
    k = L / 2400; i, f, c = int(.325 * L), int(.445 * L), int(.492 * L); q = np.sqrt(np.maximum(x[i:f, :c, :3], 0)); claro = q @ CINZA
    escura = np.clip((.022 - cv2.GaussianBlur(claro, (0, 0), 5 * k)) / .006, 0, 1); macia = cv2.GaussianBlur(q, (0, 0), 2.6 * k) * .55 + cv2.GaussianBlur(q, (0, 0), 7 * k) * .45
    x[i:f, :c, :3] = (q + (macia - q) * (escura * np.clip((np.arange(c, 0, -1) / (12 * k)), 0, 1))[..., None]) ** 2
    return x


def bruma(x):
    """Ao amanhecer, o campo lá longe pega a cor do céu: sem isso, o chão acabava numa linha preta. As árvores da frente ficam de fora."""
    y, u = np.arange(x.shape[0])[:, None] / L, np.arange(L)[None] / L; chao = (x[:, -L // 14, 3] > .5).argmax() / L
    campo = np.clip((cv2.GaussianBlur(x[..., 1], (0, 0), L / 1000) - .005) / .006, 0, 1); lado = np.clip((u - .78) / .20, 0, 1) ** 2
    x[..., :3] += (.12 * np.exp(-np.maximum(y - chao, 0) / .016) * (y > chao - .001) * lado * campo)[..., None]
    return x


def luar(vista):
    """O luar, em cor (sRGB), com o céu transparente."""
    x = ler(LUAR.get(vista, f'{vista}_luar'))
    if vista in ('longe', 'folha'): x = serra(x, ((.655, .697), (.7575, .892)) if vista == 'folha' else ())  # onde, em partes da largura, há árvore contra o céu
    if vista == 'longe': x = copas(x)
    a = np.clip(x[..., 3:], 0, 1)
    cor = segurar(x[..., :3] / np.maximum(a, 1e-3) * GANHO_DO_LUAR, 1)  # a cor, sem a transparência misturada
    srgb = np.where(cor <= .0031308, cor * 12.92, 1.055 * np.clip(cor, 1e-6, None) ** (1 / 2.4) - .055)
    gravar(f'{vista}_luar.webp', np.dstack([srgb[..., ::-1], a]), 86)


# Onde a tela do celular do comprador ficou na pintura: do papel (papeis.py) para uma imagem de 2400 de largura
TELA_DO_CELULAR = np.array([[2.6653239e-01, -4.5457412e-03, 7.5362085e+02], [5.9784767e-03, 2.3890854e-01, 7.5729218e+02], [1.2334775e-05, -1.3838771e-05, 1]])


def outra_palavra(x, texto, letra, tam, claro, y, pula):
    """O celular do comprador muda de palavra no filme: ele paga no dia 92, e não no 90; e, depois da Checagem, quem liga é a Cobrança. A outra palavra, na mesma
    perspectiva, vai no canto apagado do alto, à esquerda, e fabrica.js a põe no lugar. pula: quanto ela anda até lá, em fração da imagem."""
    from pathlib import Path
    from PIL import Image, ImageDraw, ImageFont
    f = ImageFont.truetype(str(Path(__file__).resolve().parents[2] / f'frontend/public/fontes/{letra}.woff2'), tam); f.set_variation_by_axes([700])
    papel = Image.new('L', (750, 1580), 5); ImageDraw.Draw(papel).text((375, y), texto, font=f, fill=claro, anchor='mm')
    k, larga, alta = L / 2400, L * 9 // 100, L * 9 // 160  # o pedaço: 9 centésimos da largura por 10 da altura
    leva = np.diag([4., 4., 1.]) @ np.array([[1, 0, -pula[0] * L], [0, 1, -pula[1] * L * 9 / 16], [0, 0, 1]]) @ np.diag([k, k, 1.]) @ TELA_DO_CELULAR
    tinta = cv2.GaussianBlur(cv2.warpPerspective(np.sqrt(np.asarray(papel, 'f4') / 255), leva, (larga * 4, alta * 4), borderMode=cv2.BORDER_REPLICATE), (0, 0), 4 * k)
    x[:alta, :larga] = np.clip(1.6 * cv2.resize(tinta, (larga, alta), interpolation=cv2.INTER_AREA) - .16, .055, 1)  # o brilho, medido nas palavras pintadas
    return x


# Como em papeis.py: a palavra, a letra, o tamanho, o claro e a altura na tela
OUTRAS = {'doca_ouro': ('Dia 92', 'space-grotesk', 92, 210, 230, (.32, .52)), 'doca_tela': ('Cobrança', 'exo-2', 142, 255, 330, (.31, .56))}


def levas(nomes, arquivo, qualidade, retoque=lambda x: x):
    """Só o claro de cada luz. Uma sozinha vai em cinza; duas, no vermelho e no verde; três, em cinza, uma em cima da outra: cada uma num canal, a
    compressão, que guarda a cor na metade da largura, deixava quadrados no chão molhado."""
    claros = [np.sqrt(np.clip((bruma(ler(n)) if n == 'folha_dia' else ler(n))[..., :3] @ CINZA / TETO, 0, 1)) for n in nomes]
    if len(nomes) == 2: gravar(arquivo, np.dstack([claros[0] * 0, claros[1], claros[0]]), qualidade)  # o OpenCV grava em azul, verde, vermelho
    else: gravar(arquivo, np.dstack([retoque(np.vstack(claros))] * 3), qualidade)


def colorida(nome):
    """Uma luz só, com as cores dela."""
    gravar(f'{nome}.webp', np.sqrt(segurar(ler(nome)[..., :3], TETO) / TETO)[..., ::-1], 95)


LUAR = {'fabrica': 'luar'}  # o luar de perto tem o nome sem a vista
TAREFAS = {f'{v}_luar': lambda v=v: luar(v) for v in ('fabrica', 'longe', 'visita', 'folha', 'doca', 'estrada')}
TAREFAS |= {f'{v}_luz': lambda v=v: colorida(f'{v}_luz') for v in ('visita', 'folha', 'doca', 'assina', 'notas', 'provas')}
TAREFAS |= {'fabrica_luzes': lambda: levas(['luz1', 'luz2', 'luz3'], 'fabrica_luzes.webp', 93), 'fabrica_ouro': lambda: levas(['ouro1', 'ouro2'], 'fabrica_ouro.webp', 94),
            'longe_luz': lambda: levas(['longe_luz1', 'longe_luz2'], 'longe_luz.webp', 94), 'folha_dia': lambda: levas(['folha_dia'], 'folha_dia.webp', 92),
            'estrada_pisca': lambda: levas(['estrada_pisca'], 'estrada_pisca.webp', 90)}
TAREFAS |= {n: lambda n=n: levas([n], f'{n}.webp', 94, lambda x: outra_palavra(x, *OUTRAS[n])) for n in OUTRAS}  # uma imagem para cada: juntas, a compressão deixava uma sombra da ligação no pagamento
TAREFAS['telas_da_mesa'] = lambda: cv2.imwrite(f'{SAI}/telas_da_mesa.webp', cv2.imread(f"{os.environ['PAPEIS']}/telas_da_mesa.png"), [cv2.IMWRITE_WEBP_QUALITY, 101])  # sem perda: cada cor é um canal, e a compressão as misturaria
for nome, faz in TAREFAS.items():
    if not SO or nome in SO: faz()
