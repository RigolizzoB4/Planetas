"""Os chãos dos mundos (three/mundos.js), em ladrilhos de 1024 que emendam dos quatro lados, em cinza, já com a luz rasante da esquerda: chao_crateras.webp, o regolito da Lua
e de Mercúrio, e chao_celulas.webp, o gelo de Plutão e os grãos do Sol. Tudo é conta. Leva segundos. Uso: python -I chao.py <saida>"""
import sys, numpy as np, cv2
cv2.setNumThreads(1); SAI, N = sys.argv[1], 1024; sorte = np.random.default_rng(4); X, Y = np.meshgrid(np.arange(N, dtype='f4'), np.arange(N, dtype='f4'))
def ruido(queda, fino=2.):
    """Relevo sem escala preferida: quanto maior a queda, mais liso."""
    k = np.hypot(np.fft.fftfreq(N)[None, :], np.fft.fftfreq(N)[:, None]) * N; k[0, 0] = 1; m = np.fft.ifft2(np.fft.fft2(sorte.standard_normal((N, N))) * k ** -queda * np.exp(-(k / N * fino) ** 2)).real; return (m / m.std()).astype('f4')
def iluminar(h, alto=24):
    """Luz rasante, com a sombra que cada morro joga à direita dele. O plano dá 0,5."""
    a = np.deg2rad(alto); gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2; luz = .5 * (1 + (gx * .95 + gy * .3) / np.tan(a)) / np.sqrt(1 + gx ** 2 + gy ** 2)
    topo, sombra = h[:, 0] - 1e3, np.ones_like(h)
    for x in range(2 * N): topo = np.maximum(topo - np.tan(a), h[:, x % N]); sombra[:, x % N] = np.clip(1 - (topo - h[:, x % N]) / 2, 0, 1)
    return np.clip(luz, 0, 1) * (.18 + .82 * sombra)
def crateras():
    h = ruido(1.9) * 3.2 + ruido(1.1) * .5
    for r in sorted((4 * (1 - sorte.random(1500)) ** (-1 / 1.75)).clip(0, 125), reverse=True):  # muitas pequenas, poucas grandes
        cx, cy, gasta = *(sorte.random(2) * N), .25 + .75 * sorte.random(); R = int(r * 2.6) + 2; xs, ys = np.arange(int(cx) - R, int(cx) + R + 1), np.arange(int(cy) - R, int(cy) + R + 1)
        p = np.hypot(xs[None, :] - cx, ys[:, None] - cy) / r; perfil = np.where(p < 1, np.maximum(-.30 + .38 * p ** 2, -.24), .08 * np.maximum(p, 1e-3) ** -3.2 * np.clip((2.6 - p) / 1.6, 0, 1)) * r * gasta
        h[np.ix_(ys % N, xs % N)] += perfil if 2 * R < N else 0
    return iluminar(h)
def celulas(quantas=170):
    p = sorte.random((quantas, 2)) * N; perto = np.empty((2, N, N), 'f4')
    for y in range(N): dx, dy = np.abs(X[0][:, None] - p[None, :, 0]), np.abs(y - p[None, :, 1]); d = np.sort(np.hypot(np.minimum(dx, N - dx), np.minimum(dy, N - dy)), 1); perto[:, y] = d[:, :2].T
    vinco = np.clip((perto[1] - perto[0] + ruido(1.6) * 2.5) / 26, 0, 1); vinco = vinco * vinco * (3 - 2 * vinco)
    return np.clip(iluminar(vinco * 7 + ruido(1.7) * 1.5, 34) * (.45 + .55 * vinco) + .10 * vinco, 0, 1)
for nome, m in (('crateras', crateras()), ('celulas', celulas())):
    print(nome, np.percentile(m, [1, 25, 50, 75, 99]).round(2)); cv2.imwrite(f'{SAI}/chao_{nome}.webp', (m * 255).round().astype('u1'), [cv2.IMWRITE_WEBP_QUALITY, 82])
