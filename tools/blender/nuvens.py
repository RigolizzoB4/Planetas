"""As nuvens dos mundos (three/mundos.js): duas faixas com volume, que emendam na horizontal, e um ladrilho de fiapos de vento. Tudo é conta, sem foto de ninguém.
Cada faixa é feita de fatias, da frente para o fundo: em cada uma, ruído em gomos dá a forma, e a luz desce de cima, pela esquerda, perdendo força no que atravessa.
Saem nuvens.webp (2048 x 2048, em cinza, quatro andares de 512: a luz dos cúmulos, a do banco macio, a forma dos cúmulos e a do banco) e fiapos.webp. Uso: python -I nuvens.py <saida>"""
import sys, numpy as np, cv2
SAI, W, H = sys.argv[1], 2048, 512
def ruido(sorte, altura, passo, fundo):
    """Malha sorteada; devolve a função que dá uma fatia dela, de -1 a 1, emendando em x."""
    nx, ny = max(2, W // passo), altura // passo + 4; g = sorte.standard_normal((fundo + 2, ny, nx)).astype('f4'); g = np.concatenate([g[:, :, -2:], g, g[:, :, :3]], 2)
    def fatia(z):
        i, f = int(z) % fundo, z - int(z); f = f * f * (3 - 2 * f); m = cv2.resize(g[i] * (1 - f) + g[(i + 1) % fundo] * f, ((nx + 5) * passo, ny * passo), interpolation=cv2.INTER_CUBIC)
        return m[passo:passo + altura, 2 * passo + passo // 2:2 * passo + passo // 2 + W] * .62
    return fatia
def faixa(semente, fatias, alto, ondas, gomos, macia, abre, sombra, vista):
    """alto: do primeiro ao último plano; ondas: quanto o topo sobe e desce; macia: a espessura da beira; abre: buracos; sombra e vista: quanto a nuvem segura a luz e o olhar."""
    sorte = np.random.default_rng(semente); passos = (512, 256, 128, 64, 32, 16, 8); campos = [ruido(sorte, H, p, max(3, fatias * 4 // p + 2)) for p in passos]
    topo = [(a, p, ruido(sorte, 8, p, 64)) for a, p in ((.55, 680), (.30, 340), (.18, 170))]; y = np.linspace(1, 0, H, dtype='f4')[:, None]
    cor, deixa, luz = np.zeros((H, W), 'f4'), np.ones((H, W), 'f4'), None; anda = .55 / .83; ao_lado = int(anda) + 1; resto = ao_lado - anda
    for k in range(fatias):
        z = k * 4.; h = alto[0] + (alto[1] - alto[0]) * k / fatias + ondas * sum(a * t(z / p)[0] for a, p, t in topo)[None, :]; n = [f(z / p) for f, p in zip(campos, passos)]
        r = np.clip((h - y) / macia + gomos * (sum(a * (1 - 2.2 * np.abs(m)) for a, m in zip((.50, .30, .18, .105, .06, .03), n[1:])) - .42) + .35 * n[0] - abre + 2.4 * np.clip(1 - y / .16, 0, 1), 0, 1); r = r * r * (3 - 2 * r)
        atras, soma = np.zeros((H, W), 'f4'), np.zeros(W, 'f4')
        for l in range(H): soma = (np.roll(soma, ao_lado - 1) * resto + np.roll(soma, ao_lado) * (1 - resto)) * .9985 + r[l]; atras[l] = soma  # cada linha herda a sombra da de cima, um pouco ao lado
        t = .62 * np.exp(-sombra * atras) + .38 * np.exp(-sombra * .16 * atras); luz = t if luz is None else .55 * t + .45 * luz
        a = 1 - np.exp(-vista * r); cor += deixa * a * (.10 + .24 * y + .86 * luz); deixa *= 1 - a
    return cor / np.maximum(1 - deixa, 1e-3), 1 - deixa
def fiapos(w=1024, h=512):
    """Riscos compridos, no sentido do vento, que emendam dos quatro lados."""
    sorte = np.random.default_rng(9); fx, fy = np.fft.fftfreq(w)[None, :], np.fft.fftfreq(h)[:, None]; soma = 0
    for peso, sx, sy in ((1, 95, 7), (.8, 60, 3), (.6, 34, 1.5), (.35, 16, .8)):
        m = np.fft.ifft2(np.fft.fft2(sorte.standard_normal((h, w))) * np.exp(-2 * np.pi ** 2 * ((fx * sx) ** 2 + (fy * sy) ** 2))).real; soma = soma + peso * m / m.std()
    onda = np.fft.ifft2(np.fft.fft2(sorte.standard_normal((h, w))) * np.exp(-2 * np.pi ** 2 * ((fx * 120) ** 2 + (fy * 60) ** 2))).real; onda = (onda / onda.std() * 13).astype('f4')
    gx, gy = np.meshgrid(np.arange(w, dtype='f4'), np.arange(h, dtype='f4')); soma = cv2.remap(np.tile(soma.astype('f4'), (3, 1)), gx, gy + h + onda, cv2.INTER_CUBIC, borderMode=cv2.BORDER_WRAP); return soma / soma.std()
partes = [faixa(21, 56, (.24, .52), .42, 2.2, .16, .45, .015, .10), faixa(5, 56, (.34, .62), .34, 1.7, .12, .25, .014, .13)]
luz, forma = (np.vstack([p[k] for p in partes]) for k in (0, 1)); print('luz', luz.min(), np.percentile(luz[forma > .5], [2, 50, 98]), 'forma', forma.mean((0, 1)))
b = lambda m: np.vstack([cv2.GaussianBlur(np.pad(x, ((48, 48), (48, 48)), mode='wrap'), (0, 0), 14)[48:-48, 48:-48] for x in np.split(m, 2)]); k = np.clip(forma / .25, 0, 1); luz = luz * k + b(luz * forma) / (b(forma) + 1e-3) * (1 - k)  # onde não há nuvem, a luz da beira continua: senão, a borda sairia escura
cv2.imwrite(f'{SAI}/nuvens.webp', (np.vstack([np.clip(luz / 1.16, 0, 1), forma]) * 255).round().astype('u1'), [cv2.IMWRITE_WEBP_QUALITY, 90])
cv2.imwrite(f'{SAI}/fiapos.webp', np.clip(fiapos() * 38 + 118, 0, 255).astype('u1'), [cv2.IMWRITE_WEBP_QUALITY, 80])
