"""Texturas de perto da viagem, tiradas dos mapas oficiais. Cor: LRO/LROC (Lua), Viking (Marte), MESSENGER/MDIS (Mercúrio),
New Horizons (Plutão), Blue Marble e Black Marble (Terra), Deep Star Maps 2020 (céu), Voyager e Galileo (Io, Europa, Ganimedes, Calisto). Relevo: altura
medida por LOLA, MOLA, MESSENGER e New Horizons; nas luas de Júpiter e de Urano, que ninguém mediu por inteiro, sai da própria foto, e fraco. Endereços e
tamanhos dos originais em fontes/ORIGEM.md. Titã, Titânia, Oberon e Miranda só vivem dentro do GLB: grave-as noutra pasta e passe-a a trocar_texturas.py.
Precisa de OpenCV e, para o céu, de OpenEXR. Uso: python -I mapas_nasa.py <originais> <fotos 8k de fontes/> <saida> [lua marte mercurio plutao terra jupiter saturno sp ceu rocha europa ganimedes calisto io tita urano]"""
import sys, cv2, numpy as np
ENT, FOTOS, SAI = sys.argv[1:4]; QUAIS = sys.argv[4:] or 'lua marte mercurio plutao terra jupiter saturno sp ceu rocha europa ganimedes calisto io'.split()
W, H = 4096, 2048
peq = lambda im, w=W, h=H: cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA)
vezes = lambda im, f: np.clip(im.astype('f4') * f, 0, 255).astype('u1')
dar_a_volta = lambda m, p: np.hstack([m[:, -p:], m, m[:, :p]])  # a borda esquerda continua na direita
def grava(nome, im, q=88): cv2.imwrite(f'{SAI}/{nome}.webp', im, [cv2.IMWRITE_WEBP_QUALITY, q]); print(nome, im.shape, flush=True)
def grava_relevo(nome, im, q=62): cv2.imwrite(f'{SAI}/{nome}_relevo.avif', im, [cv2.IMWRITE_AVIF_QUALITY, q]); print(nome, 'relevo', im.shape, flush=True)
def relevo(m, raio, exagero, w=W, h=H):
    """Altura em metros -> normal no espaço da superfície, convenção OpenGL (verde aponta para o norte)."""
    m = peq(m.astype('f4'), w, h); e = dar_a_volta(cv2.copyMakeBorder(m, 4, 4, 0, 0, cv2.BORDER_REPLICATE), 4)
    dx = cv2.Sobel(e, cv2.CV_32F, 1, 0, ksize=3)[4:-4, 4:-4] / 8; dy = cv2.Sobel(e, cv2.CV_32F, 0, 1, ksize=3)[4:-4, 4:-4] / 8
    lat = (np.arange(h) + .5) / h * np.pi; passo = 2 * np.pi * raio / w
    nx = -dx / (passo * np.maximum(np.sin(lat), .12))[:, None] * exagero; ny = dy / (np.pi * raio / h) * exagero; n = np.sqrt(nx * nx + ny * ny + 1)
    return (np.dstack([1 / n, ny / n, nx / n]) * 127.5 + 128).clip(0, 255).astype('u1')
def fendas(m, quanto, *sigmas):
    """Bordas claras e fundos escuros tirados da altura: a cratera continua legível com o Sol a pino."""
    e = dar_a_volta(peq(m.astype('f4')), 64); c = 0
    for s in sigmas: d = e - cv2.GaussianBlur(e, (0, 0), s); c = c + np.clip(d / (np.std(d) * 2.6), -1, 1)
    return 1 + quanto * (c / len(sigmas))[:, 64:-64, None]
def nitida(im, larga=0, fina=.5):
    lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB); e = dar_a_volta(lab[..., 0].astype('f4'), 128)
    r = e + fina * (e - cv2.GaussianBlur(e, (0, 0), 1.2)) + (larga * (e - cv2.GaussianBlur(e, (0, 0), 40)) if larga else 0)
    lab[..., 0] = r[:, 128:-128].clip(0, 255).astype('u1'); return cv2.cvtColor(lab, cv2.COLOR_LAB2BGR)
def niveis(im, preto, branco, gama=1.0, sat=1.0):
    f = np.clip((im.astype('f4') - preto) / (branco - preto), 0, 1) ** gama; g = f.mean(2, keepdims=True)
    return (np.clip(g + (f - g) * sat, 0, 1) * 255).astype('u1')
def tons(im, a, b, L=1.0, soma=0):  # menos ou mais cor, por canal do LAB
    lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype('f4'); lab[..., 1] = 128 + (lab[..., 1] - 128) * a; lab[..., 2] = 128 + (lab[..., 2] - 128) * b
    lab[..., 0] = np.clip((lab[..., 0] - 128) * L + 128 + soma, 0, 255); return cv2.cvtColor(lab.astype('u1'), cv2.COLOR_LAB2BGR)

if 'lua' in QUAIS:
    c = peq(cv2.imread(f'{ENT}/lua_cor16.tif', cv2.IMREAD_UNCHANGED).astype('f4') / 257); h = cv2.imread(f'{ENT}/lua_relevo16.tif', cv2.IMREAD_UNCHANGED) * .5
    grava('lua', nitida(vezes(niveis(c, 84, 262, 1.18, .42), fendas(h, .20, 1.6, 6)), .16, .55)); grava('lua_relevo', relevo(h, 1737400, 4.6))
if 'marte' in QUAIS:  # o mosaico Viking oficial puxa para o roxo no escuro: a cor vem da versão corrigida, um pouco menos laranja
    m = np.roll(np.fromfile(f'{ENT}/marte_relevo.img', '>i2').reshape(2880, 5760).astype('f4'), 2880, 1)
    c = tons(peq(cv2.imread(f'{FOTOS}/8k_mars.jpg')), .62, .78, 1.12, 4)
    grava('marte', nitida(vezes(c, fendas(m, .10, 1.6, 6)), .10, .45)); grava('marte_relevo', relevo(m, 3389500, 6.5))
if 'mercurio' in QUAIS:  # a cor oficial é realçada para a ciência: dela só vêm os raios das crateras
    m = np.fromfile(f'{ENT}/mercurio_relevo_5760.raw', '<i2').reshape(2880, 5760).astype('f4'); m[m < -20000] = np.median(m)
    base = peq(cv2.imread(f'{FOTOS}/8k_mercury.jpg')); raios = cv2.cvtColor(peq(cv2.imread(f'{ENT}/mercurio_cor_8k.jpg')), cv2.COLOR_BGR2GRAY).astype('f4')
    lat = np.abs(np.linspace(90, -90, H))[:, None]; peso = .26 * np.clip((78 - lat) / 12, 0, 1); e = dar_a_volta(raios, 200); realce = (raios - cv2.GaussianBlur(e, (0, 0), 60)[:, 200:-200]) / 90
    c = vezes(vezes(base, (1 + peso * realce)[..., None]), fendas(m, .16, 1.6, 6)) ; c = tons(c, .8, 1, 1.12, -6); c = vezes(c, np.array([.95, .985, 1.03]))
    grava('mercurio', nitida(c, .10, .5)); grava('mercurio_relevo', relevo(m, 2439400, 4.0))
if 'plutao' in QUAIS:
    c = peq(cv2.imread(f'{ENT}/plutao_cor.jpg')); vale = cv2.erode(cv2.morphologyEx((c.max(2) > 6).astype('u1'), cv2.MORPH_CLOSE, np.ones((31, 31))), np.ones((25, 25)))
    fresta = cv2.dilate(((c.max(2) < 16) & (vale > 0)).astype('u1'), np.ones((9, 9))); c = cv2.inpaint(c, fresta, 9, cv2.INPAINT_TELEA)  # um risco preto entre duas fotos do mosaico
    # o sul nunca foi fotografado (era noite polar): recebe o norte espelhado, suave, na cor da faixa vizinha
    espelho = cv2.GaussianBlur(np.roll(c[::-1], W // 3, 1), (0, 0), 1.2); faixa = c[1100:1300][vale[1100:1300] > 0].mean(0); espelho = vezes(espelho, .55) + (faixa * .40).astype('u1')
    dentro = cv2.distanceTransform(dar_a_volta(vale, 256), cv2.DIST_L2, 5)[:, 256:-256]; p = np.clip(dentro / 170, 0, 1)[..., None]; p = p * p * (3 - 2 * p)  # a passagem é larga: a beira do mosaico é reta, e apareceria
    c = (c * p + espelho * (1 - p)).astype('u1'); c = tons(c, .60, .92, 1.10, 2)
    z = np.fromfile(f'{ENT}/plutao_relevo.raw', '<i2').reshape(3111, 6222).astype('f4'); tem = (z > -20000).astype('f4'); z[tem == 0] = 0
    b = lambda x: cv2.GaussianBlur(x, (0, 0), 60); fundo = b(z) / np.maximum(b(tem), .02); z = np.where(tem > 0, z, fundo); tem = peq(cv2.erode(tem, np.ones((41, 41))))[..., None]; tem = cv2.GaussianBlur(tem, (0, 0), 10)[..., None]
    cinza = cv2.cvtColor(c, cv2.COLOR_BGR2GRAY).astype('f4'); n = relevo(z, 1188300, 2.6) * tem + relevo(cv2.GaussianBlur(cinza, (0, 0), 1.5) * 28, 1188300, 1) * (1 - tem)
    grava('plutao', nitida(c, .10, .45)); grava('plutao_relevo', n.astype('u1'))
if 'terra' in QUAIS:
    dia = peq(cv2.imread(f'{ENT}/terra_julho_8k.jpg')); velha = cv2.imread(f'{FOTOS}/8k_earth_daymap.jpg').astype('f4')
    agua = peq((np.abs(velha - np.array([115, 57, 30])).max(2) < 26).astype('f4'))[..., None]  # a foto antiga pinta o mar de uma cor só: serve de máscara
    fundo = dia.astype('f4') * .42 + np.array([54, 26, 8]) * .75  # do espaço, o mar é azul-escuro e quase liso; as plataformas ainda clareiam
    c = (dia * (1 - agua) + fundo * agua).clip(0, 255).astype('u1'); grava('terra', nitida(tons(c, 1.0, 1.0, 1.06, 4), 0, .35))
    # as luzes: só as cidades, sem o luar azulado. O satélite estoura no meio delas, e viravam manchas de uma cor só: aqui o meio fica claro, a beira cai e as ruas variam
    n = cv2.imread(f'{ENT}/BlackMarble_2016_3km.jpg').astype('f4'); R, B = n[..., 2], n[..., 0]; L = np.clip(np.clip((R - B * .55 - 7) / 85, 0, 1) * np.clip((R - 28) / 215, 0, 1) ** 1.25 * 1.25, 0, 1)
    meio = .55 * cv2.GaussianBlur(L, (0, 0), 4) + .45 * cv2.GaussianBlur(L, (0, 0), 11); ruas = cv2.GaussianBlur(np.random.default_rng(2).uniform(.62, 1, L.shape).astype('f4'), (0, 0), .8)
    F = L * (.20 + .80 * np.clip(meio * 1.25, 0, 1) ** 1.1) * (.35 + .8125 * (ruas - ruas.min()) / (ruas.max() - ruas.min())); F = peq(F).clip(0, 1)[..., None]
    q = np.clip(F * 1.35, 0, 1); cor = np.array([66, 138, 255]) * (1 - q) + np.array([176, 220, 255]) * q; grava('terra_noite', (cor * (F * 1.15).clip(0, 1) ** .62).clip(0, 255).astype('u1'), 86)
    nuvem = peq(cv2.imread(f'{FOTOS}/8k_earth_clouds.jpg', 0)); grava('terra_nuvens', cv2.cvtColor(nuvem, cv2.COLOR_GRAY2BGR), 78)  # em cinza: o site usa como transparência
if 'sp' in QUAIS:  # o Sudeste à noite, 500 m por ponto: longitude -56 a -38, latitude -16 a -30
    b = cv2.imread(f'{ENT}/BlackMarble_2016_B2.jpg'); k = b.shape[1] / 90; r = peq(b[int(16 * k):int(30 * k), int(34 * k):int(52 * k)], 3072, 2388).astype('f4')
    grava('sudeste_noite', (np.clip((r - 6) / 249, 0, 1) ** 1.12 * 255).astype('u1'), 86)
if 'jupiter' in QUAIS: grava('jupiter', nitida(peq(cv2.imread(f'{FOTOS}/8k_jupiter.jpg')), .45, .5), 86)
if 'saturno' in QUAIS:
    lab = cv2.cvtColor(nitida(peq(cv2.imread(f'{FOTOS}/8k_saturn.jpg'), 2048, 1024), .7, .5), cv2.COLOR_BGR2LAB).astype('f4')
    faixas = lab[..., 0].mean(1, keepdims=True); suave = cv2.GaussianBlur(faixas, (1, 0), sigmaX=1, sigmaY=90)  # as faixas de Saturno são tênues: ficam mais marcadas, só na luz
    # O que muda devagar ao longo de uma faixa era emenda da foto, na luz e na cor: de perto, uma mancha de beira reta
    solto = lab - lab.mean(1, keepdims=True); solto -= cv2.GaussianBlur(dar_a_volta(solto, 256), (0, 1), sigmaX=45, sigmaY=1)[:, 256:-256]
    lab[..., 1:] = lab[..., 1:].mean(1, keepdims=True) + solto[..., 1:]; L = solto[..., 0] * 1.4 + (faixas - suave) * 1.75 + (suave - 128) * .8 + 128; lab[..., 0] = np.clip(L, 0, 232)
    lab[..., 1] = 128 + (lab[..., 1] - 128) * .9 + 1; lab[..., 2] = 128 + (lab[..., 2] - 128) * 1.12 + 2; grava('saturno', cv2.cvtColor(lab.clip(0, 255).astype('u1'), cv2.COLOR_LAB2BGR), 90)
if 'ceu' in QUAIS:  # 7 mil estrelas no lugar e na cor do mapa (u, v em 16 bits; vermelho, verde, azul e brilho em 8) e, à parte, a Via Láctea
    import OpenEXR
    s = OpenEXR.File(f'{ENT}/starmap_2020_8k.exr').channels()['RGB'].pixels.astype('f4')[..., ::-1]; h, w = s.shape[:2]; claro = np.array([.0722, .7152, .2126], 'f4')
    def nevoa_em(largura):  # a mediana tira as estrelas e deixa a névoa
        x = peq(np.clip(s, 0, 1), largura, largura // 2)
        for _ in range(3): x = np.dstack([cv2.medianBlur(np.ascontiguousarray(x[..., k]), 5) for k in range(3)])
        return x
    leite = nevoa_em(w // 4)
    so = np.clip(s - cv2.resize(leite, (w, h), interpolation=cv2.INTER_LINEAR), 0, None); soma = cv2.blur(so, (7, 7)) * 49; brilho = soma @ claro
    f = cv2.GaussianBlur(so @ claro, (0, 0), 1.3); y, x = np.nonzero((f == cv2.dilate(f, np.ones((9, 9)))) & (f > .004)); o = np.argsort(-brilho[y, x])[:7000]; y, x = y[o], x[o]
    cor = soma[y, x][:, ::-1]; cor = (cor / cor.max(1, keepdims=True)) ** .72; e = np.zeros((len(x), 8), 'u1')
    e[:, :4] = (np.stack([(x + .5) / w, (y + .5) / h], 1) * 65535).round().astype('<u2').view('u1').reshape(-1, 4); e[:, 4:7] = (cor * 255).round(); e[:, 7] = (np.clip((brilho[y, x] / 22) ** .37, 0, 1) * 255).round()
    e.tofile(f'{SAI}/estrelas.bin'); grossa = cv2.resize(cv2.GaussianBlur(leite, (0, 0), 1), (w // 2, h // 2), interpolation=cv2.INTER_CUBIC)
    nevoa = np.minimum(nevoa_em(w // 2), grossa * 1.25 + .0004)  # os fios de poeira vêm da mais fina; o resto de estrela que sobrou nela, não
    grava('via_lactea', (np.clip(peq(nevoa, 3072, 1536) * 10, 0, 1) ** (1 / 2.2) * 255).round().astype('u1'), 86)
# Pedras do cinturão: ladrilho com o relevo de verdade das terras altas do lado oculto da Lua. Vermelho e verde guardam a
# inclinação; azul, o tom
if 'rocha' in QUAIS:
    N = 1024; h = cv2.imread(f'{ENT}/lua_relevo16.tif', -1).astype('f4'); ppg = h.shape[1] / 360; y0, x0 = int(58 * ppg), int(5 * ppg); h = h[y0:y0 + N, x0:x0 + N]
    h -= cv2.GaussianBlur(h, (0, 0), 90)
    def ladrilhar(a):  # cruza o recorte com ele mesmo deslocado meio lado: as bordas passam a casar
        u = np.linspace(-1, 1, N, endpoint=False); w = np.clip(1.5 - 2 * np.abs(u), 0, 1).astype('f4'); w = w * w * (3 - 2 * w); wx, wy = w[None, :], w[:, None]; r = lambda dx, dy: np.roll(a, (dy * N // 2, dx * N // 2), (0, 1))
        partes = [(wx * wy, r(0, 0)), ((1 - wx) * wy, r(1, 0)), (wx * (1 - wy), r(0, 1)), ((1 - wx) * (1 - wy), r(1, 1))]; return sum(p * v for p, v in partes) / np.sqrt(sum(p * p for p, _ in partes))
    acaso = np.random.default_rng(7); borra = lambda a, k: cv2.GaussianBlur(np.pad(a, 128, mode='wrap'), (0, 0), k)[128:-128, 128:-128]; ruido = lambda k: (lambda a: a / a.std())(borra(acaso.standard_normal((N, N), 'f4'), k))
    h = ladrilhar(h); h = h / h.std() * 9 + ruido(1.1) * .32 + ruido(3) * .8 + ruido(9) * 1.6
    dx, dy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2; f = .42 / np.sqrt((dx ** 2 + dy ** 2).mean()); k = 1 / np.sqrt(1 + (dx * f) ** 2 + (dy * f) ** 2)
    tom = .5 + .10 * (h - borra(h, 14)) / h.std() + .07 * ruido(2) + .10 * ruido(26)
    grava('rocha', np.clip(np.dstack([tom, dy * f * k * .5 + .5, -dx * f * k * .5 + .5]) * 255, 0, 255).astype('u1'), 86)
# ---------- as luas de Júpiter: mosaicos do USGS que juntam fotos da Voyager e da Galileo, umas nítidas e com sombra, outras lisas e claras
def borra(m, s):
    """Desfoque que dá a volta na esfera; o grande é feito em tamanho menor."""
    h, w = m.shape; k = max(1, int(s / 6)); a = peq(m, w // k, h // k) if k > 1 else m; s /= k; p = int(s * 3) + 1
    a = cv2.GaussianBlur(dar_a_volta(cv2.copyMakeBorder(a, p, p, 0, 0, cv2.BORDER_REPLICATE), p), (0, 0), s)[p:-p, p:-p]; return cv2.resize(a, (w, h), interpolation=cv2.INTER_CUBIC) if k > 1 else a
def costurar(L, tem, larga, geral, fina):
    """O contraste miúdo fica parecido em todas as fotos, e o que muda só de uma foto para a outra perde força. O que nunca foi fotografado recebe a cor média
    em volta e o miúdo do outro lado. Devolve a luz e só o miúdo dela."""
    h, w = L.shape; t = borra(tem, 30); L = np.where(tem > .5, L, borra(np.where(tem > .5, L, 0), 30) / np.maximum(t, .02)); L = np.where((tem < .5) & (t < .03), np.median(L[int(h * .3):int(h * .7)]), L).astype('f4')
    baixa = borra(L, 14); p = cv2.GaussianBlur(tem, (0, 0), 6); miudo = (L - baixa) * p; amp = np.sqrt(borra(miudo * miudo, 45)) + .15
    miudo *= np.clip(np.median(amp[h // 7:-h // 7]) / amp, .35, 2.2) ** .85; miudo += np.roll(miudo, (h // 3, w // 2), (0, 1)) * (1 - p)
    g = borra(baixa, 160); return np.median(baixa) + (baixa - g) * larga + (g - np.median(g)) * geral + miudo * fina, miudo
def pintar(L, escuro, claro, cores):
    """Cada tom de luz, de escuro a claro (percentis), na cor que a superfície tem na foto colorida."""
    a, b = np.percentile(L, [escuro, claro]); x = np.clip((L - a) / (b - a), 0, 1); return np.dstack([np.interp(x, [c[0] for c in cores], [c[1][k] for c in cores]) for k in (2, 1, 0)])
def relevo_da_foto(miudo, inclina, w=2048):
    """Nesta escala, o claro é borda de cratera e o escuro é fundo. inclina: a inclinação média do chão."""
    m = peq(miudo, w, w // 2); m = cv2.GaussianBlur(m, (0, 0), .7); k = inclina / np.sqrt((np.gradient(m, axis=1) ** 2).mean()); return relevo(m * k, w / 2 / np.pi, 1, w, w // 2)
LUAS_DE_JUPITER = {  # original, o que é preto por falta de foto, (larga, geral, fina), percentis, cores e inclinação
    'europa': ('Europa_Voyager_GalileoSSI_global_mosaic_500m.tif', 12, (1.25, .75, 1.15), (1.5, 99.3), [(0, (96, 66, 46)), (.25, (146, 112, 84)), (.5, (196, 176, 150)), (.75, (222, 212, 194)), (1, (243, 240, 232))], -.05),
    'ganimedes': ('Ganymede_Voyager_GalileoSSI_Global_ClrMosaic_1435m.tif', 14, (1.2, .55, 1.15), (.8, 99.6), [(0, (46, 37, 30)), (.3, (97, 83, 70)), (.6, (154, 143, 129)), (1, (240, 237, 230))], .11),
    'calisto': ('Callisto_Voyager_GalileoSSI_global_mosaic_1km.tif', 9, (1.2, .45, 1.25), (.8, 99.6), [(0, (48, 40, 33)), (.3, (104, 90, 76)), (.6, (160, 143, 124)), (1, (242, 235, 222))], .14)}
for nome in [q for q in QUAIS if q in LUAS_DE_JUPITER]:
    arq, preto, pesos, (a, b), cores, inclina = LUAS_DE_JUPITER[nome]; c = np.roll(peq(cv2.imread(f'{ENT}/{arq}')), W // 2, 1)  # o mosaico começa na longitude 0; os do site têm a longitude 0 no meio
    e = np.linspace(0, 1, 10)[None, :, None]; c[:, W // 2 - 5:W // 2 + 5] = c[:, W // 2 - 6:W // 2 - 5] * (1 - e) + c[:, W // 2 + 5:W // 2 + 6] * e  # a beira do arquivo é um fio escuro
    tem = cv2.erode((cv2.medianBlur(c.max(2), 5) > preto).astype('u1'), np.ones((13, 13))).astype('f4')
    if nome == 'europa': tem[1935:] = 0; tem[:22] = 0  # nos polos dela, a foto é um risco esticado
    L, miudo = costurar(cv2.cvtColor(c, cv2.COLOR_BGR2LAB)[..., 0].astype('f4'), tem, *pesos)
    grava(nome, pintar(L, a, b, cores).clip(0, 255).astype('u1'), 80); grava_relevo(nome, relevo_da_foto(miudo, inclina))
if 'io' in QUAIS:  # já vem em cores, realçadas: aqui, mais perto do amarelo pálido que o olho veria
    c = peq(cv2.imread(f'{ENT}/Io_GalileoSSI-Voyager_Global_Mosaic_ClrMerge_1km.tif')).astype('f4'); g = c.mean(2, keepdims=True); grava('io', ((g + (c - g) * .80) * 1.08 + 6).clip(0, 255).astype('u1'), 80); g = g[..., 0]; grava_relevo('io', relevo_da_foto(g - borra(g, 14), .05))
if 'tita' in QUAIS:  # a cor é a da névoa, que é tudo o que se vê do espaço. As manchas do chão, que só o infravermelho da Cassini atravessa, entram em um décimo da força, para o globo não ficar chapado
    m = cv2.resize(cv2.imread(f'{ENT}/Titan_ISS_P19658_Mosaic_Global_4km.tif', 0), (1024, 512), interpolation=cv2.INTER_AREA).astype('f4'); m = borra(m, 5); m = np.clip((m - borra(m, 90)) / 40, -1, 1)
    lat = np.linspace(90, -90, 512)[:, None]; faixas = .030 * np.sin(np.radians(lat * 7 + 20)) + .018 * np.sin(np.radians(lat * 17)) - .16 * np.clip((lat - 52) / 30, 0, 1) ** 1.5  # o capuz escuro do polo norte
    cor = np.array([98, 170, 222], 'f4') * (1 + .05 * m + faixas)[..., None] * (1 + np.array([.10, 0, -.03]) * np.clip((lat - 45) / 40, 0, 1)[..., None]); grava('tita', cor.clip(0, 255).astype('u1'), 101)  # sem perda: num degradê tão liso, a compressão desenha ladrilhos
if 'urano' in QUAIS:  # a Voyager 2 só viu o sul das luas de Urano: o norte recebe o sul espelhado, e a passagem é larga
    for nome, arq in [('titania', 'Uranus - Titania.jpg'), ('oberon', 'Uranus - Oberon.jpg'), ('miranda', 'Uranus - Miranda.jpg')]:
        c = cv2.resize(cv2.imread(f'{ENT}/{arq}', 0), (1024, 512), interpolation=cv2.INTER_AREA); liso = np.abs(c.astype('f4') - cv2.medianBlur(c, 5)) + cv2.absdiff(c, cv2.GaussianBlur(c, (0, 0), 3))
        tem = cv2.erode(cv2.morphologyEx((cv2.GaussianBlur(liso, (0, 0), 3) > .35).astype('u1') * (c > 8), cv2.MORPH_OPEN, np.ones((15, 15))), np.ones((17, 17))).astype('f4')
        p = np.clip(cv2.distanceTransform(dar_a_volta(tem.astype('u1'), 128), cv2.DIST_L2, 5)[:, 128:-128] / 34, 0, 1); p = p * p * (3 - 2 * p); f = c.astype('f4'); f = np.where(tem > 0, f, np.median(f[tem > 0]))
        L = f * p; falta = 1 - p  # o que falta vem, nesta ordem, do sul espelhado e de pedaços do próprio sul, subidos até o equador
        for copia in [lambda m: np.roll(m[::-1], 341, 1), lambda m: np.roll(m, (-70, 200), (0, 1)), lambda m: np.roll(m[::-1], (60, 90), (0, 1)), lambda m: np.roll(m, (-105, 610), (0, 1))]: q = copia(p) * falta; L += copia(f) * q; falta = falta - q
        L += np.median(f) * falta
        g = borra(L, 40); miudo = L - g; miudo = miudo * np.clip(9 / (np.sqrt(borra(miudo * miudo, 30)) + 1), .5, 2); L = np.median(g) + (g - np.median(g)) * .6 + miudo
        grava(nome, pintar(L, .5, 99.7, [(0, (74, 70, 68)), (.5, (134, 128, 124)), (1, (222, 217, 212))]).clip(0, 255).astype('u1'), 90); grava_relevo(nome, relevo_da_foto(miudo, .09, 1024), 80)
