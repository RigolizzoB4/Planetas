"""Fotos das fichas dos corpos: cada mapa projetado numa esfera, com o Sol de lado, em 400 x 400.
Uso: python -I fotos_das_fichas.py <pasta alta> <fotos 8k de fontes/> <saida>"""
import sys, cv2, numpy as np
ALTA, FOTOS, SAI = sys.argv[1:4]; N, S = 400, 3
def ler(nome, w=4096): im = cv2.imread(nome, cv2.IMREAD_UNCHANGED); return cv2.resize(im, (w, w // 2), interpolation=cv2.INTER_AREA).astype('f4') / 255
def esfera(raio, lon0, lat0=0.0):
    k = N * S; y, x = np.mgrid[0:k, 0:k].astype('f4'); x = (x + .5 - k / 2) / (raio * S); y = -(y + .5 - k / 2) / (raio * S); r2 = x * x + y * y; z = np.sqrt(np.clip(1 - r2, 0, 1))
    b = np.radians(lat0); yy, zz = y * np.cos(b) + z * np.sin(b), -y * np.sin(b) + z * np.cos(b)
    return x, y, z, r2, np.degrees(np.arctan2(x, zz)) + lon0, np.degrees(np.arcsin(np.clip(yy, -1, 1)))
def amostra(mapa, lon, lat):
    h, w = mapa.shape[:2]; u = ((lon + 180) % 360) / 360 * w - .5; v = (90 - lat) / 180 * h - .5
    m = cv2.copyMakeBorder(mapa, 0, 0, 0, 2, cv2.BORDER_WRAP); return cv2.remap(m, (u % w).astype('f4'), np.clip(v, 0, h - 1).astype('f4'), cv2.INTER_LINEAR)
def ficha(nome, mapa, lon0=0, lat0=0, raio=184, sol=(-.52, .30, .80), brilho=1.0, borda=None, nuvens=None, anel=None):
    x, y, z, r2, lon, lat = esfera(raio, lon0, lat0); luz = np.array(sol) / np.linalg.norm(sol); cor = amostra(mapa[..., :3], lon, lat)
    if nuvens is not None: a = amostra(nuvens, lon, lat); a = (a if a.ndim == 2 else a[..., 1])[..., None]; cor = cor * (1 - a) + a * .95
    n = np.clip(x * luz[0] + y * luz[1] + z * luz[2], 0, 1)[..., None]; cor = np.clip(cor, 0, 1) ** 2.2 * (n ** .85) * 1.25 * brilho if sol[2] < 9 else np.clip(cor, 0, 1) ** 2.2 * (.45 + .55 * z[..., None] ** .5) * 1.3
    dentro = np.clip((1 - np.sqrt(r2)) * raio * S + .5, 0, 1)[..., None]; tela = cor * dentro
    if borda is not None: d = np.sqrt(r2); halo = np.exp(-np.clip(d - 1, 0, 9) * 34) * (d >= 1) * np.clip(x * luz[0] + y * luz[1] + .55, 0, 1); tela += halo[..., None] * np.array(borda, 'f4')[::-1] * .8
    if anel is not None:
        inc = np.radians(17); rr = np.sqrt(x * x + (y / np.sin(inc)) ** 2); frente = y < 0; faixa = (rr - 1.11) / (2.33 - 1.11); ok = (faixa > 0) & (faixa < 1); q = anel[anel.shape[0] // 2, np.clip(faixa * anel.shape[1], 0, anel.shape[1] - 1).astype(int)]
        a = q[..., 3] * ok * np.where(frente, 1, 1 - dentro[..., 0]); tela = tela * (1 - a[..., None]) + (q[..., :3] ** 2.2) * a[..., None] * .9
    im = cv2.resize(np.clip(tela, 0, 1) ** (1 / 2.2), (N, N), interpolation=cv2.INTER_AREA); cv2.imwrite(f'{SAI}/{nome}.webp', (im * 255).astype('u1'), [cv2.IMWRITE_WEBP_QUALITY, 84]); print(nome)
ficha('Sun', ler(f'{FOTOS}/8k_sun.jpg'), sol=(0, 0, 9), borda=(1, .45, .10)); ficha('Mercury', ler(f'{ALTA}/mercurio.webp'), 30, brilho=1.5); ficha('Venus', ler(f'{FOTOS}/2k_venus_atmosphere.jpg', 2048), borda=(.9, .7, .35))
ficha('Earth', ler(f'{ALTA}/terra.webp'), -52, -8, nuvens=ler(f'{ALTA}/terra_nuvens.webp'), borda=(.35, .62, 1), brilho=1.35); ficha('Moon', ler(f'{ALTA}/lua.webp'), 0, brilho=1.3); ficha('Mars', ler(f'{ALTA}/marte.webp'), -70, brilho=1.15)
ficha('Jupiter', ler(f'{ALTA}/jupiter.webp'), -60); ficha('Saturn', ler(f'{ALTA}/saturno.webp', 2048), 0, 14, raio=82, anel=ler(f'{FOTOS}/8k_saturn_ring_alpha.png', 2048)); ficha('Uranus', ler(f'{FOTOS}/8k_uranus.jpg')); ficha('Neptune', ler(f'{FOTOS}/8k_neptune.jpg')); ficha('Pluto', ler(f'{ALTA}/plutao.webp'), -5, brilho=1.15)
