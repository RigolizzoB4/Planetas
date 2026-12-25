"""Prepara a pintura do astronauta B4 a partir do traje Z2 (NASA 3D Resources, domínio público): tira a sujeira pesada,
clareia o tecido, escurece as faixas azuis (as vermelhas ficam, como nos trajes de caminhada espacial), faz o relevo
(trama, costuras e dobras) e desenha os emblemas. A bandeira, o selo da NASA e o emblema de missão
saem: a marca da agência não pode aparecer ligada a uma empresa. Uso: astronauta_tinta.py <cor.jpeg> <relevo.jpeg> <logo.png> <pasta>"""
import sys, cv2, numpy as np
cor, relevo, logo, out = sys.argv[1:5]
im = cv2.imread(cor).astype('f4')
lum = im.mean(2); branco = (im.min(2) > 250)
n, rot, est, _ = cv2.connectedComponentsWithStats((~branco).astype('u1'), connectivity=4)
soma = np.bincount(rot.ravel(), lum.ravel(), n); area = np.bincount(rot.ravel(), minlength=n); media = soma / np.maximum(area, 1)
hsv = cv2.cvtColor((im / 255).astype('f4'), cv2.COLOR_BGR2HSV); H, S = hsv[..., 0], hsv[..., 1]
forte = S > .72
verm = forte & ((H < 14) | (H > 346)) & (lum > 25); azul = forte & (H > 205) & (H < 240) & (lum > 25)
# tecido: ilhas claras; o carvão dos joelhos vira pó
tecido = (media > 95)[rot] & (area > 4000)[rot] & ~branco & ~verm & ~azul
base = np.array([228, 233, 236], 'f4')
sujo = np.clip((188 - cv2.GaussianBlur(lum, (0, 0), 5)) / 120, 0, 1); sujo = sujo * sujo * (3 - 2 * sujo)
fibra = (lum - cv2.GaussianBlur(lum, (0, 0), 5))[..., None]
limpo = base * (1 - .10 * sujo[..., None]) + fibra * .8
k = (np.clip(.45 + sujo * 1.9, 0, .96) * tecido)[..., None]; im = im * (1 - k) + limpo * k
for m, c in ((verm, (34, 30, 176)), (azul, (58, 54, 50))):
    m = cv2.dilate(m.astype('u1'), np.ones((5, 5))).astype(bool); im[m] = np.array(c, 'f4') * (np.clip(lum[m] / max(lum[m].mean(), 1), .55, 1.25))[:, None]
for x0, y0, x1, y1 in ((110, 2600, 285, 2800), (50, 3500, 225, 3690), (205, 3440, 355, 3600), (3700, 1700, 4096, 4096), (600, 185, 670, 245)): im[y0:y1, x0:x1] = base  # bandeira, emblemas e assinatura do laboratório
cv2.imwrite(f'{out}/traje_cor.png', np.clip(im, 0, 255).astype('u1'))
# relevo: a trama do original, mais as dobras que o tecido pressurizado faz (ruído esticado, em duas direções)
g = cv2.imread(relevo, 0).astype('f4') / 255; g = g - cv2.GaussianBlur(g, (0, 0), 24)
rng = np.random.default_rng(7); alto = np.zeros((4096, 4096), 'f4')
for (sx, sy), peso in (((70, 13), 1.0), ((120, 26), 1.5), ((16, 60), .45), ((26, 7), .35)):
    r = cv2.GaussianBlur(cv2.resize(rng.normal(0, 1, (1024, 1024)).astype('f4'), (4096, 4096), interpolation=cv2.INTER_CUBIC), (0, 0), sx, sigmaY=sy); r /= r.std()
    alto += peso * (1 - np.abs(np.tanh(r * 1.1)))  # cristas finas, vales largos
costura = np.clip(cv2.GaussianBlur(lum, (0, 0), 9) - lum, 0, 40) / 40 * tecido
h = alto * 7.5 * tecido + g * 9 - costura * 9
h = cv2.GaussianBlur(h, (0, 0), 1.0); dx = cv2.Sobel(h, cv2.CV_32F, 1, 0, scale=1 / 8); dy = cv2.Sobel(h, cv2.CV_32F, 0, 1, scale=1 / 8); borda = cv2.erode(tecido.astype('u1'), np.ones((9, 9))).astype('f4'); dx *= borda; dy *= borda
nz = 1 / np.sqrt(dx * dx + dy * dy + 1); n3 = np.dstack([nz, dy * nz, -dx * nz]) * .5 + .5
cv2.imwrite(f'{out}/traje_normal.png', (cv2.resize(n3, (2048, 2048), interpolation=cv2.INTER_AREA) * 255 + .5).astype('u1'))
# emblemas bordados
L = cv2.imread(logo, cv2.IMREAD_UNCHANGED); ys, xs = np.where(L[..., 3] > 20); L = L[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
def linha(a, forca=9):  # fio do bordado
    h, w = a.shape[:2]; y, x = np.mgrid[:h, :w]; f = np.sin((x + y) * 1.15) * forca + np.random.default_rng(3).normal(0, 4, (h, w)); return np.clip(a.astype('f4') + f[..., None], 0, 255).astype('u1')
def poe(a, larg, cx, cy):
    e = larg / L.shape[1]; l = cv2.resize(L, None, fx=e, fy=e, interpolation=cv2.INTER_AREA).astype('f4'); h, w = l.shape[:2]; y0, x0 = int(cy - h / 2), int(cx - w / 2)
    al = l[..., 3:] / 255; a[y0:y0 + h, x0:x0 + w] = (a[y0:y0 + h, x0:x0 + w] * (1 - al) + l[..., :3] * al).astype('u1')
r = np.full((720, 1024, 3), (62, 174, 243), 'u1'); r[26:-26, 26:-26] = (30, 26, 24); poe(r, 800, 512, 360); cv2.imwrite(f'{out}/emblema_ombro.png', linha(r))
c = np.full((1024, 1024, 3), (62, 174, 243), 'u1'); cv2.circle(c, (512, 512), 462, (30, 26, 24), -1, cv2.LINE_AA); poe(c, 720, 512, 512); cv2.imwrite(f'{out}/emblema_redondo.png', linha(c))
