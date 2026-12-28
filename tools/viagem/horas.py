"""Do luar de cada vista da fábrica, o que falta para mudar a hora do dia (viagem/ceu.js): a distância que ganha bruma, no vermelho; e, no verde, o chão molhado
que espelha o céu: de 0,2 para cima, quanto ele já espelhava na pintura, sem os quadradinhos da compressão dela. E a nuvem, uma textura cinza que se repete sem emenda. Precisa de OpenCV. Uso: python -I horas.py <pasta das imagens do site>"""
import sys, cv2, numpy as np
PASTA = sys.argv[1]; LARGA = 1200
CINZA = np.array([.3, .59, .11], 'f4')
firme = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def recorte(forma, pontos, borra):
    """Um polígono, com os pontos em fração da imagem e o y para cima."""
    h, w = forma; m = np.zeros(forma, 'f4'); q = np.array([[x * w * 16, (1 - y) * h * 16] for x, y in pontos]).round().astype('i4')
    cv2.fillPoly(m, [q], 1.0, cv2.LINE_AA, 4)
    return cv2.GaussianBlur(m, (0, 0), borra)


def sem_furos(k):
    p = np.pad(k, 1); cv2.floodFill(p, None, (0, 0), 2)
    return (p[1:-1, 1:-1] != 2).astype('u1')


# De cada vista: o chão até o pé das paredes; o reflexo da janela na estrada, que abre um furo nela; o morro; as árvores; o que fica perto; e a altura em que a bruma do morro se desfaz
VISTAS = {
    'longe': dict(
        chao=[(-.1, -.1), (1.1, -.1), (1.1, .266), (.872, .262), (.868, .241), (.75, .235), (.58, .231), (.556, .226), (.475, .226), (.442, .234), (.26, .250), (-.1, .252)],
        furo=[(.522, -.05), (.558, -.05), (.548, .07), (.526, .07)], morro=[(-.1, .33), (-.1, .6), (.755, .6), (.755, .378), (.49, .378), (.49, .33)],
        arvores=[([(-.1, .24), (-.1, .45), (.488, .45), (.488, .335), (.44, .33), (.44, .24)], 1.5), ([(.898, .262), (.898, .40), (1.1, .40), (1.1, .262)], 3)],
        perto=[(.44, .21), (.44, .33), (.485, .33), (.485, .6), (.905, .6), (.905, .262), (.86, .262), (.86, .21)], campo=(.14, .335), desfaz=.40),
    'fabrica': dict(
        chao=[(-.1, -.1), (1.1, -.1), (1.1, .2795), (.80, .2795), (.797, .247), (.69, .243), (.56, .238), (.47, .241), (.30, .236), (.083, .231), (.075, .2795), (-.1, .2795)],
        furo=None, morro=None, arvores=[([(.80, .27), (.80, .42), (.94, .42), (.94, .27)], 1.5), ([(.02, .27), (.02, .42), (.062, .42), (.062, .27)], 1.5)], perto=None, campo=(.14, .285), desfaz=.3),
    'folha': dict(
        chao=[(-.1, -.1), (1.1, -.1), (1.1, .292), (.722, .285), (.716, .262), (.55, .251), (.29, .247), (.255, .236), (.125, .2365), (.075, .249), (0, .262), (-.1, .265)],
        furo=[(.125, -.05), (.25, -.05), (.25, .050), (.20, .028)], morro=[(-.1, .40), (-.1, .7), (.553, .7), (.553, .468), (.14, .468), (.14, .40)],
        arvores=[([(-.1, .26), (-.1, .56), (.20, .56), (.20, .468), (.14, .468), (.075, .385), (.075, .26)], 1.5), ([(.765, .28), (.765, .50), (1.1, .50), (1.1, .28)], 3)],
        perto=[(.07, .21), (.07, .39), (.14, .40), (.14, .7), (.765, .7), (.765, .30), (.715, .29), (.715, .21)], campo=(.16, .40), desfaz=.47)
}


def ar(nome, chao, furo, morro, arvores, perto, campo, desfaz):
    a = cv2.imread(f'{PASTA}/{nome}_luar.webp', cv2.IMREAD_UNCHANGED).astype('f4') / 255
    a = cv2.resize(a, (LARGA, round(LARGA * a.shape[0] / a.shape[1])), interpolation=cv2.INTER_AREA); forma = a.shape[:2]
    luz = np.where(a[..., 2::-1] <= .04045, a[..., 2::-1] / 12.92, ((a[..., 2::-1] + .055) / 1.055) ** 2.4).astype('f4'); v, u = 1 - (np.mgrid[:forma[0], :forma[1]] + .5) / np.array(forma)[:, None, None]; u = 1 - u
    macia = cv2.GaussianBlur(luz, (0, 0), 2.2); clara = cv2.GaussianBlur(luz @ CINZA, (0, 0), 2.2)
    espelho = recorte(forma, chao, .8)
    if furo:  # a grama é verde, e a estrada, azulada: só ela espelha, sem os pontos soltos da grama
        azul = firme((macia[..., 2] - macia[..., 1]) / np.maximum(macia[..., 2], 1e-6), .15, .25)
        k = sem_furos((np.maximum(espelho * azul, recorte(forma, furo, 1)) > .5).astype('u1')); q, r, medidas, _ = cv2.connectedComponentsWithStats(k)
        espelho = cv2.GaussianBlur(np.isin(r, [n for n in range(1, q) if medidas[n][4] > 900]).astype('f4'), (0, 0), 1.0) * espelho
    serra = np.zeros(forma, 'f4')
    if morro:
        if nome == 'folha':  # o morro desta pintura tem colunas escuras: a bruma o toma inteiro, menos as copas da frente
            copas = firme(np.abs(cv2.GaussianBlur(luz @ CINZA, (0, 0), 1) - clara), .0004, .0014) * firme(.56 - v, 0, .02)
            serra = recorte(forma, morro, 1.2) * (1 - cv2.GaussianBlur(copas.astype('f4'), (0, 0), 2) * (u < .22) * .75)
        else: serra = recorte(forma, morro, 1.2) * firme(clara, .0022, .0042)
    longe = firme(v, *campo) * ((1 - recorte(forma, perto, 1.2)) if perto else firme(u, .74, .95))
    copa = np.clip(sum(recorte(forma, *q) for q in arvores), 0, 1)
    bruma = np.maximum(serra * (1 - .45 * firme(v, desfaz, desfaz + .12)), np.maximum(longe * .40 * (1 - espelho * .7), copa * .30))
    molhado = np.sqrt(np.clip(luz @ np.array([.30, .55, .15], 'f4') * 80 / 6, 0, 1)).astype('f4')  # ceu.js desfaz a conta
    for forca in (.10, .08): molhado = cv2.bilateralFilter(molhado, 9, forca, 5)
    return np.dstack([bruma, espelho * (.2 + .8 * molhado), 0 * bruma]) * a[..., 3:]


def nuvem(n=512, semente=3):
    def soma(semente, base, oitavas, queda):
        sorte = np.random.default_rng(semente); r = np.zeros((n, n), 'f4'); y, x = (np.mgrid[:n, :n] / n).astype('f4'); forca = 1.0
        for o in range(oitavas):
            k = base * 2 ** o
            if k > n: break
            r += cv2.remap(np.pad(sorte.random((k, k)).astype('f4'), 2, mode='wrap'), x * k + 2, y * k + 2, cv2.INTER_CUBIC) * forca; forca *= queda
        return (r - r.min()) / (r.max() - r.min())
    y, x = np.mgrid[:n, :n].astype('f4'); dx, dy = ((soma(semente + q, 3, 5, .5) - .5) * n * .35 for q in (1, 2))
    fiapos = cv2.remap(np.pad(soma(semente, 3, 7, .55), 64, mode='wrap'), (x + dx) % n + 64, (y + dy) % n + 64, cv2.INTER_CUBIC) * .82 + soma(semente + 5, 12, 5, .6) * .18
    fiapos = (fiapos - fiapos.min()) / (fiapos.max() - fiapos.min()); ordem = np.argsort(np.argsort(fiapos.ravel())).reshape(n, n) / n ** 2  # metade da textura acima de 0,5
    return cv2.GaussianBlur(np.pad((fiapos + ordem) / 2, 8, mode='wrap'), (0, 0), .7)[8:-8, 8:-8]


if __name__ == '__main__':
    gravar = lambda nome, x, q: cv2.imwrite(f'{PASTA}/{nome}.webp', (np.clip(x, 0, 1) * 255).round().astype('u1'), [cv2.IMWRITE_WEBP_QUALITY, q])
    for nome, vista in VISTAS.items(): gravar(f'{nome}_ar', ar(nome, **vista)[..., ::-1], 92)
    gravar('nuvem', nuvem(), 86)
