"""As nuvens dos mundos (three/mundos.js): duas faixas com volume, que emendam na horizontal, e um ladrilho de fiapos de vento. Tudo é conta, sem foto de ninguém.
Cada faixa é um monte em rampa, cortado em fatias da frente para o fundo. Gomos de cinco tamanhos, uns sobre os outros, dão a forma de couve-flor, e a luz desce de cima, pela
esquerda, perdendo força no que atravessa. Saem nuvens.webp (2048 x 2048, em cinza, quatro andares de 512: a luz dos cúmulos, a do banco macio, a forma dos cúmulos e a do banco)
e fiapos.webp. Leva uns três minutos, num núcleo só. Uso: python -I nuvens.py <saida>"""
import sys, numpy as np, cv2
cv2.setNumThreads(1); SAI, W, H = sys.argv[1], 2048, 512
def gomos(sorte, s, fundo):
    """Ruído celular: 1 no meio de cada gomo, 0 no vinco entre eles. Devolve a função que dá uma fatia, emendando em x."""
    nx, ny, nz = round(W / s), H // s + 3, int(fundo / s) + 3; vao, raio = W / nx, 1.05 * s; R = int(np.ceil(raio)); g = lambda: sorte.random((nz, ny, nx))
    pontos = np.stack([(np.arange(nx)[None, None, :] + g()) * vao, (np.arange(ny)[None, :, None] - 1 + g()) * s, (np.arange(nz)[:, None, None] - 1 + g()) * s], -1)
    def fatia(z):
        d, k = np.full((H, W + 2 * R), raio * raio, 'f4'), int(z / s) + 1
        for x, y, pz in pontos[max(0, k - 2):k + 3].reshape(-1, 3):
            dz = (pz - z) ** 2; r = int(np.sqrt(max(raio * raio - dz, 0))) + 1; y0, y1 = max(0, int(y) - r), min(H, int(y) + r + 1)
            if dz >= raio * raio or y0 >= y1: continue
            dy = ((np.arange(y0, y1) - y) ** 2 + dz).astype('f4')[:, None]
            for xx in (x, x - W, x + W):  # o ponto e as cópias dele, para emendar
                a, b = max(0, int(xx) + R - r), min(W + 2 * R, int(xx) + R + r + 1)
                if a < b: np.minimum(d[y0:y1, a:b], dy + ((np.arange(a, b) - R - xx) ** 2).astype('f4')[None, :], out=d[y0:y1, a:b])
        return 1 - np.sqrt(d[:, R:R + W]) / raio
    return fatia
def ondas(sorte, passos, fundo):
    """O sobe e desce do topo do monte, ao longo de x, para cada z."""
    malhas = [(a, p, sorte.standard_normal((int(fundo / p) + 4, round(W / p))).astype('f4')) for a, p in passos]
    def em(z):
        soma = 0
        for a, p, g in malhas: i, f = int(z / p), z / p % 1; f = f * f * (3 - 2 * f); l = g[i] * (1 - f) + g[i + 1] * f; n = len(l); soma = soma + a * cv2.resize(np.concatenate([l[-3:], l, l[:3]])[None], (round(W * (n + 6) / n), 1), interpolation=cv2.INTER_CUBIC)[0, round(3 * W / n):][:W]
        return soma
    return em
def faixa(semente, fatias, passo, alto, sobe, escalas, beira, sombra, vista, ceu):
    """alto: do primeiro ao último plano; escalas: (tamanho, quanto incha) de cada gomo; beira: a espessura da borda; sombra e vista: quanto a nuvem segura a luz e o olhar."""
    sorte = np.random.default_rng(semente); fundo = fatias * passo; campos = [(a, gomos(sorte, s, fundo)) for s, a in escalas]; topo = ondas(sorte, ((1, 420), (.5, 210)), fundo)
    y = np.arange(H, 0, -1, dtype='f4')[:, None]; cor, deixa, luz = np.zeros((H, W), 'f4'), np.ones((H, W), 'f4'), None; anda = .62 / .78
    for k in range(fatias):
        z = k * passo; h = alto[0] + (alto[1] - alto[0]) * k / fatias + sobe * topo(z)[None, :]; g = [f(z) for _, f in campos]
        d = np.clip((sum(a * v for (a, _), v in zip(campos, g)) - .72 * (y - h)) / beira, 0, 1); d = d * d * (3 - 2 * d); tau, soma = np.zeros((H, W), 'f4'), np.zeros(W, 'f4')
        for l in range(H): soma = (soma * (1 - anda) + np.roll(soma, 1) * anda) * .999 + d[l]; tau[l] = soma  # cada linha herda a sombra da de cima, um pouco ao lado
        t = .60 * np.exp(-sombra * tau) + .28 * np.exp(-sombra * .22 * tau) + .12 * np.exp(-sombra * .05 * tau); luz = t if luz is None else .4 * t + .6 * luz
        vinco = .45 + .55 * np.clip(g[1] * 1.3 + g[2] * .5, 0, 1); pe = np.clip(y / np.maximum(h + 90, 90), 0, 1) ** .8  # o vinco e o pé do monte recebem menos céu
        a = 1 - np.exp(-vista * d * passo); cor += deixa * a * (ceu * (.30 + .70 * pe) * vinco + (1 - ceu) * luz * (.62 + .38 * vinco) * (.38 + .62 * pe)); deixa *= 1 - a
    forma = 1 - deixa; _, ilhas, caixas, _ = cv2.connectedComponentsWithStats((forma > .06).astype('u1')); solta = caixas[:, cv2.CC_STAT_TOP] + caixas[:, cv2.CC_STAT_HEIGHT] < H; solta[0] = False
    return cor / np.maximum(forma, 1e-3), forma * (1 - cv2.dilate(solta[ilhas].astype('f4'), np.ones((9, 9))))  # bolinha solta no ar não é nuvem
def fiapos(w=1024, h=512):
    """Riscos compridos, no sentido do vento, que emendam dos quatro lados."""
    sorte = np.random.default_rng(9); fx, fy = np.fft.fftfreq(w)[None, :], np.fft.fftfreq(h)[:, None]; soma = 0
    for peso, sx, sy in ((1, 95, 7), (.8, 60, 3), (.6, 34, 1.5), (.35, 16, .8)):
        m = np.fft.ifft2(np.fft.fft2(sorte.standard_normal((h, w))) * np.exp(-2 * np.pi ** 2 * ((fx * sx) ** 2 + (fy * sy) ** 2))).real; soma = soma + peso * m / m.std()
    onda = np.fft.ifft2(np.fft.fft2(sorte.standard_normal((h, w))) * np.exp(-2 * np.pi ** 2 * ((fx * 120) ** 2 + (fy * 60) ** 2))).real; onda = (onda / onda.std() * 13).astype('f4')
    gx, gy = np.meshgrid(np.arange(w, dtype='f4'), np.arange(h, dtype='f4')); soma = cv2.remap(np.tile(soma.astype('f4'), (3, 1)), gx, gy + h + onda, cv2.INTER_CUBIC, borderMode=cv2.BORDER_WRAP); return soma / soma.std()
def andar(luz, forma):
    """Estica a luz de 0 a 1 e a continua para fora da nuvem: senão, a borda sairia escura."""
    lo, hi = np.percentile(luz[forma > .5], [.5, 99.5]); print('luz', lo.round(2), hi.round(2), 'forma', forma.mean().round(2)); luz = np.clip((luz - lo) / (hi - lo), 0, 1); luz = luz ** (np.log(.60) / np.log(np.median(luz[forma > .5])))  # o meio-tom no meio
    b = lambda m: cv2.GaussianBlur(np.pad(m, ((48, 48), (48, 48)), mode='wrap'), (0, 0), 14)[48:-48, 48:-48]; k = np.clip(forma / .25, 0, 1); return luz * k + b(luz * forma) / (b(forma) + 1e-3) * (1 - k)
if __name__ == '__main__':
    partes = [faixa(21, 82, 4.5, (-190, 225), 62, ((150, 118), (74, 50), (36, 22), (18, 10), (9, 4.5)), 9, .036, .14, .24), faixa(5, 52, 7, (-190, 215), 44, ((230, 110), (110, 40), (52, 16), (24, 6)), 34, .019, .07, .30)]
    cv2.imwrite(f'{SAI}/nuvens.webp', (np.vstack([andar(*p) for p in partes] + [np.clip(p[1], 0, 1) for p in partes]) * 255).round().astype('u1'), [cv2.IMWRITE_WEBP_QUALITY, 90])
    cv2.imwrite(f'{SAI}/fiapos.webp', np.clip(fiapos() * 38 + 118, 0, 255).astype('u1'), [cv2.IMWRITE_WEBP_QUALITY, 80])
