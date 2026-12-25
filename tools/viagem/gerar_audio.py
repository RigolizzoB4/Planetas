"""Narração, trilha e sons da viagem da Aurora 7. Grátis e sem internet: as vozes são de voz.py, a do comprador, pelo telefone, é a da fala que
começa com travessão, e a trilha é sintetizada aqui mesmo. Uso: python gerar_audio.py <pasta onde as falas prontas ficam guardadas> <saida.wav>
Grava também os tempos de cada capítulo e de cada fala em tempos.json (é o que sincroniza câmera, telas e legenda)."""
import json, re, sys
from pathlib import Path
import numpy as np
from scipy.ndimage import uniform_filter1d
from scipy.signal import butter, sosfilt, sosfiltfilt, resample_poly, fftconvolve
sys.path.insert(0, str(Path(__file__).resolve().parent)); from voz import falar, SR as SR_DA_VOZ
FALAS, SAIDA = sys.argv[1], sys.argv[2]
PASTA = Path(__file__).resolve().parents[2] / 'frontend/src/components/three/viagem'
SR = 44100
rng = np.random.default_rng(7)
# Como a voz deve dizer o que se lê de outro jeito
FALADO = {'B4': 'bê quatro', 'FX': 'éfe xis', 'FIDC': 'éfe, í, dê, cê', '7': 'sete'}
dizer = lambda texto: [re.sub(r'\w+', lambda w: FALADO.get(w[0], w[0]), p) for p in texto.split()]  # palavra por palavra
RADIO = '— '
def silencio(x, a, b):  # o maior trecho quieto entre uma palavra e outra, em segundos: [começo, fim]
    P = SR_DA_VOZ // 200; i, f = int(a * 200), max(int(b * 200), int(a * 200) + 1); forca = np.sqrt([(x[k * P:(k + 1) * P] ** 2).mean() for k in range(i, f)])
    bordas = np.flatnonzero(np.diff(np.r_[1, forca > .010, 1])); trechos = list(zip(bordas[::2], bordas[1::2])); trechos = max(trechos, key=lambda q: q[1] - q[0], default=None)
    return [(i + q) / 200 for q in trechos] if trechos else [(a + b) / 2] * 2
def gravar(quem, falas, semente=7):
    """Grava as falas seguidas, de uma vez, e as separa no silêncio. Para cada uma: o som, as frases em [começo, fim, texto] e o começo de cada palavra."""
    ditas = [dizer(f.removeprefix(RADIO)) for f in falas]; x, onde = falar(quem, sum(ditas, []), FALAS, semente); feitas, n = [], 0
    pausa = lambda k: [0, onde[0][0]] if k == 0 else [onde[-1][1], len(x) / SR_DA_VOZ] if k == len(onde) else silencio(x, onde[k - 1][1], onde[k][0])  # a que vem antes da palavra k
    for f, d in zip(falas, ditas):
        (a0, a1), (b0, b1) = pausa(n), pausa(n + len(d)); de, ate = max(a1 - .06, (a0 + a1) / 2), min(b0 + .14, (b0 + b1) / 2) if n + len(d) < len(onde) else b1
        y = x[int(de * SR_DA_VOZ):int(ate * SR_DA_VOZ)].astype('f8'); m = min(240, len(y) // 4); y[:m] *= np.linspace(0, 1, m); y[-m:] *= np.linspace(1, 0, m)
        forte = np.convolve(y ** 2, np.ones(480) / 480, 'same'); y *= .16 / np.sqrt(forte[forte > forte.max() / 300].mean())  # todas as falas na mesma altura
        partes, desde = [], n
        for k in range(n, n + len(d)):
            if d[k - n][-1] not in '.?!': continue
            escrito = f.removeprefix(RADIO).split()[desde - n:k - n + 1]; antes, depois = pausa(desde), pausa(k + 1)
            partes.append([max(antes[1] - de, 0), min(depois[0], ate) - de, (RADIO if f.startswith(RADIO) and desde == n else '') + ' '.join(escrito)]); desde = k + 1
        feitas.append((resample_poly(y, SR, SR_DA_VOZ), partes, [onde[k][0] - de for k in range(n, n + len(d))])); n += len(d)
    return feitas
filtro = lambda x, f, tipo, o=2: sosfilt(butter(o, f, tipo, fs=SR, output='sos'), x)
rot = json.loads((PASTA / 'roteiro.json').read_text('utf8'))['capitulos']
t, tempos, trechos = 0.0, [], []
for c in rot:
    ini = t; t += c['respiro']; leg = []; pelo_radio = [f for f in c['falas'] if f.startswith(RADIO)]; dela = [f for f in c['falas'] if f not in pelo_radio]
    gravadas = {**dict(zip(dela, gravar('dora', dela, c.get('semente', 7)))), **{f: gravar('comprador', [f], c.get('semente', 7))[0] for f in pelo_radio}}
    for n, f in enumerate(c['falas']):
        x, partes, palavras = gravadas[f]; d = len(x) / SR; pausa = (c.get('pausas', []) + [0.45] * 9)[n] if n < len(c['falas']) - 1 else 0
        trechos.append((t, x, f.startswith(RADIO))); partes = [{'t': round(t + a, 2), 'fim': round(t + b, 2), 'texto': p} for a, b, p in partes]
        leg.append({'t': round(t, 2), 'fim': round(t + d, 2), 'texto': f, 'frases': partes, 'palavras': [round(t + a, 2) for a in palavras]}); t += d + pausa
    t += c['fim']
    tempos.append({'id': c['id'], 'inicio': round(ini, 2), 'fim': round(t, 2), 'falas': leg})
total = t; N = int(total * SR); T = np.arange(N) / SR
print('duração', round(total, 1), 's')
em = {c['id']: c for c in tempos}
def palavra(cap, n, trecho):  # o instante em que a palavra começa (igual a planos.js)
    f = em[cap]['falas'][n]; return f['palavras'][len(f['texto'].removeprefix(RADIO)[:f['texto'].removeprefix(RADIO).index(trecho)].split())]
# --- voz: corte de graves, leve presença, os chiados no lugar e a sala da cabine
v, radio = np.zeros(N + SR * 2), np.zeros(N + SR * 2)
for a, x, pelo_radio in trechos: i = int(a * SR); (radio if pelo_radio else v)[i:i + len(x)] += x / np.abs(x).max() if pelo_radio else x
v = filtro(v, 85, 'high'); v = v + 0.25 * filtro(v, [2500, 6000], 'band')
chiado = sosfiltfilt(butter(4, [4500, 11000], 'band', fs=SR, output='sos'), v); forca = np.sqrt(uniform_filter1d(chiado ** 2, int(.006 * SR)) + 1e-12)  # os "ch" e "s" saíam tão fortes quanto as vogais, e feriam o ouvido
v -= chiado * (1 - uniform_filter1d(np.minimum(1, .054 / forca) ** .85, int(.004 * SR)))
ir = rng.standard_normal(int(.35 * SR)) * np.exp(-np.arange(int(.35 * SR)) / SR * 16); ir = filtro(ir, 3500, 'low'); ir /= np.sqrt((ir**2).sum())
v = np.tanh(1.5 * (v / np.abs(v).max()))
v = (v + 0.07 * fftconvolve(v, ir)[:len(v)])[:N]; v *= 0.8 / np.abs(v).max()
# a resposta do comprador: banda de telefone, um pouco saturada, com chiado e o estalo de quem aperta e solta o botão
for a, x, pelo_radio in trechos:
    if not pelo_radio: continue
    de, ate = int((a - .16) * SR), int((a + len(x) / SR + .10) * SR); n = ate - de; e = np.arange(n) / SR
    r = np.tanh(3.2 * filtro(radio[de:ate], [420, 2900], 'band', 4)) * .42 + filtro(rng.standard_normal(n), [900, 3400], 'band') * .035
    for k in (0, n - int(.05 * SR)): r[k:k + int(.05 * SR)] += rng.standard_normal(int(.05 * SR)) * np.exp(-e[:int(.05 * SR)] * 90) * .16
    v[de:ate] += r * np.clip(e / .01, 0, 1) * np.clip((n / SR - e) / .02, 0, 1)
# --- trilha: acordes longos, um por trecho, com passagem lenta entre eles
midi = lambda m: 440 * 2 ** ((m - 69) / 12)
ACORDES = [[38, 50, 57, 62, 65], [34, 46, 53, 58, 65], [41, 53, 57, 60, 65], [36, 48, 55, 60, 64]]
PASSO = 7.5
def onda(f, fase, det):
    p = 2 * np.pi * f * (1 + det) * T + fase
    return np.sin(p) + .35 * np.sin(2 * p + 1) + .16 * np.sin(3 * p + 2) + .07 * np.sin(4 * p)
L, R = np.zeros(N), np.zeros(N)
for k, ac in enumerate(ACORDES):
    pos = (T / PASSO - k) % 4; pos = np.minimum(pos, 4 - pos)
    env = np.clip(1.15 - pos * 1.15, 0, 1) ** 1.3
    for j, m in enumerate(ac):
        g = [.5, .34, .24, .2, .15][j]; f = midi(m); a = rng.random(4) * 6.28
        tr = 1 + .16 * np.sin(2 * np.pi * (.07 + .03 * j) * T + a[2])
        L += env * g * tr * onda(f, a[0], .0009); R += env * g * tr * onda(f, a[1], -.0009)
# sino discreto: arpejo na nota do acorde, com eco
sino = np.zeros(N)
for n, a in enumerate(np.arange(em['cabine']['inicio'] + 3.5, total - 7, PASSO / 6)):
    ac = ACORDES[int(round(a / PASSO)) % 4]; m = ac[2 + [0, 1, 2, 1, 2, 0][n % 6]] + 12
    i = int(a * SR); d = min(int(2.2 * SR), N - i); e = np.arange(d) / SR
    sino[i:i + d] += np.sin(2 * np.pi * midi(m) * e) * np.exp(-e * 2.6) * (1 - np.exp(-e * 200)) * (.8 if n % 6 == 0 else .5)
def eco(x, at, g):
    y = x.copy(); a = int(at * SR)
    for k in range(1, 5): y[a * k:] += x[:-a * k] * g ** k
    return y
L = filtro(L, 1500, 'low') * .11 + eco(sino, .47, .45) * .055; R = filtro(R, 1500, 'low') * .11 + eco(sino, .62, .45) * .055
# zumbido da nave só dentro dela; ruído de passagem em cada viagem
rampa = lambda a, b, s=1.0: np.clip((T - a) / s, 0, 1) * np.clip((b - T) / s, 0, 1)
dentro = rampa(em['cabine']['inicio'], em['livre']['fim'] - 3, 1.5)
hum = (np.sin(2 * np.pi * 54 * T) + .5 * np.sin(2 * np.pi * 81 * T) + .4 * filtro(rng.standard_normal(N), [120, 420], 'band')) * .02 * dentro
L += hum; R += hum
ru = filtro(rng.standard_normal(N), [250, 1800], 'band'); gr = filtro(rng.standard_normal(N), 110, 'low') * 3
def passagem(a, d, g):
    global L, R
    u = np.clip((T - a) / d, 0, 1); e = np.sin(np.pi * u) ** 2 * g
    L += (ru * .16 + gr * .3) * e * (1 - .5 * u); R += (ru * .16 + gr * .3) * e * (.5 + .5 * u)
for c in rot:
    if c['corpo'] and c['id'] not in ('cabine', 'fx'): passagem(em[c['id']]['inicio'] - .6, 4.4, .75)
passagem(em['cabine']['inicio'] - 4.2, 5.2, 1.0)
def bip(a, f, d=.09, g=.05, pan=.5):
    i = int(a * SR); n = int(d * SR)
    if i + n > N: return
    e = np.arange(n) / SR; s = np.sin(2 * np.pi * f * e) * np.sin(np.pi * e / d) ** .5 * g
    L[i:i + n] += s * (1 - pan); R[i:i + n] += s * pan
def baque(a, g=.5):
    i = int(a * SR); n = min(int(1.4 * SR), N - i); e = np.arange(n) / SR
    s = np.sin(2 * np.pi * (46 * e + 5 * np.exp(-e * 9))) * np.exp(-e * 4) * g; L[i:i + n] += s; R[i:i + n] += s
c0 = em['cabine']['inicio']; dia = em['registro']['falas'][0]['t']  # a folha paga, e o dia nasce na fábrica
# entrada: volante de metal girando (estalos), trava, porta pesada e a pressão da cabine
for k in range(9):
    a = c0 - 4.6 + k * .14; n = int(.12 * SR); e = np.arange(n) / SR; i = int(a * SR)
    s = sum(np.sin(2 * np.pi * f * e) for f in (430 + 23 * (k % 3), 1130, 1870)) * np.exp(-e * 45) * .030; L[i:i + n] += s; R[i:i + n] += s * .8
baque(c0 - 3.3, .55); baque(c0 - 1.15, .35)
sopro = filtro(rng.standard_normal(N), [900, 5200], 'band') * np.clip((T - c0 + 3.2) / .15, 0, 1) * np.exp(-np.clip(T - c0 + 3.2, 0, None) * 2.0) * .10; L += sopro; R += sopro
# metais graves: a abertura, a primeira vista do comandante e cada planeta visto de frente
def metal(a, g=.16, m=26, d=3.6):
    i = int(max(a, 0) * SR); n = min(int(d * SR), N - i); e = np.arange(n) / SR; f = midi(m); abre = np.minimum(e / .08, 1) * np.exp(-e * 1.25)
    for j, (nota, forca) in enumerate(((1, 1), (1.5, .6), (2, .7), (3, .3))):
        for lado, det in ((L, .997), (R, 1.003)):
            lado[i:i + n] += sum(np.sin(2 * np.pi * f * nota * det * h * e + j) / h * np.exp(-e * h * .8) for h in range(1, 7)) * abre * forca * g * .42
def subida(fim, d=3.0, g=.10):
    u = np.clip((T - fim + d) / d, 0, 1) * (T < fim); s = filtro(rng.standard_normal(N), [700, 6000], 'band') * u ** 2.5 * g
    L[:] += s; R[:] += s
metal(.5, .15); metal(em['chegada']['inicio'] - .1, .13, 29)
for k, nome in enumerate(('comercial', 'credito', 'checagem', 'mesa', 'entrega', 'monitoramento', 'ri', 'academia')): metal(em[nome]['inicio'] + .1, .13, (26, 24, 22, 26, 29, 22, 24, 29)[k])
# coração batendo na dúvida (Crédito e Checagem); solta quando o dinheiro chega
for a in np.arange(em['credito']['inicio'] + 2, em['checagem']['fim'] - .5, 1.05): baque(a, .13); baque(a + .22, .08)
dinheiro = em['mesa']['falas'][-1]['t'] - .35; subida(dinheiro - .05); metal(dinheiro, .15, 38, 4.5)  # a luz toca o telhado da fábrica (TOQUE, em planos.js)
for k, m in enumerate([62, 66, 69, 74, 78, 81]): bip(dinheiro + .15 + k * .07, midi(m), 1.9, .035, .25 + k * .1)
# as luzes do galpão ligam em três levas: a chave geral estala, e o reator começa a zunir
for k in range(3):
    a = dinheiro + .06 + k * .42; i = int(a * SR); n = int(.5 * SR); e = np.arange(n) / SR
    s = (sum(np.sin(2 * np.pi * f * e + f) for f in (173, 311, 742, 1290)) * np.exp(-e * 26) * .10 + rng.standard_normal(n) * np.exp(-e * 90) * .09) * (1 - .18 * k); L[i:i + n] += s * (1.0 - .25 * k); R[i:i + n] += s * (.5 + .25 * k); baque(a, .34 - .07 * k)
zunido = (np.sin(2 * np.pi * 120 * T) + .5 * np.sin(2 * np.pi * 240 * T + 1)) * .010 * np.clip((T - dinheiro - .1) / .3, 0, 1) * np.clip((em['entrega']['inicio'] - .4 - T) / .15, 0, 1); L += zunido; R += zunido
# a luz solta no espaço tem um brilho próprio: ao sair da fábrica, no começo, e ao deixar a mão do comandante rumo à escotilha
def brilho(de, ate, g=.022):
    u = np.clip((T - de) / (ate - de), 0, 1); e = np.sin(np.pi * u) ** 1.3 * g
    for k, m in enumerate((74, 81, 86, 93)): f = midi(m); L[:] += e * np.sin(2 * np.pi * f * T * 1.0008 + 3 * np.sin(2 * np.pi * 5.1 * T + k)) / (k + 1.5); R[:] += e * np.sin(2 * np.pi * f * T * .9992 + 3 * np.sin(2 * np.pi * 4.7 * T + k)) / (k + 1.5)
salarios = palavra('prologo', 1, 'salários'); brilho(salarios - .1, salarios + 3.0); brilho(c0 - 4.5, c0 - 1.2, .03)
divide = palavra('mesa', 2, 'compra') + .15; brilho(divide, divide + 2.4, .034); passagem(divide + .7, 1.5, .55)  # o dinheiro do fundo sai de Júpiter e passa pela nave (DIVIDE)
# dia noventa e dois: o celular do comprador avisa que pagou (PAGOU), o dinheiro entra em Júpiter (NO_FUNDO) e, na nave, a venda vira dinheiro (PASSA)
sai, no_fundo, passa = palavra('ri', 1, 'paga'), em['ri']['falas'][1]['fim'] + .35, em['ri']['falas'][2]['t'] - 1.35
brilho(sai - .1, no_fundo + .4, .034); bip(sai, 1319, .16, .06, .4); bip(sai + .13, 1760, .5, .06, .4); passagem(no_fundo - .9, 1.5, .5); baque(no_fundo, .34); subida(passa, 1.2, .09); baque(passa, .45); metal(passa, .17, 38, 4.5); brilho(passa, passa + 3.2, .026)
for k, m in enumerate([74, 78, 81, 86]): bip(passa + .02 + k * .06, midi(m), 2.2, .060, .35 + k * .1)
for k, m in enumerate([62, 66, 69, 74, 78, 81]): bip(no_fundo + .05 + k * .07, midi(m), 1.7, .035, .75 - k * .1)
# o pulso grave que empurra a história: entra no Comercial, cresce até o dinheiro e para nele; volta, mais leve, na volta para casa
def pulso(de, ate, g0, g1):
    for n, a in enumerate(np.arange(de, ate, .5)):
        i = int(a * SR); d = min(int(.48 * SR), N - i); e = np.arange(d) / SR; f = midi(ACORDES[int(round(a / PASSO)) % 4][0] + (12 if n % 8 in (3, 6) else 0)); g = g0 + (g1 - g0) * (a - de) / (ate - de)
        s = (np.sin(2 * np.pi * f * e) + .5 * np.sin(4 * np.pi * f * e) + .28 * np.sin(6 * np.pi * f * e)) * np.exp(-e * 7) * (1 - np.exp(-e * 140)) * g * (1.25 if n % 4 == 0 else .85); L[i:i + d] += s; R[i:i + d] += s
pulso(em['comercial']['inicio'], dinheiro - .3, .028, .085); pulso(em['ri']['inicio'] + .5, dia - .6, .030, .078)
# o Sol nasce, atrás da Terra e, no fim, na fábrica: acorde aberto que cresce por baixo da fala
for b4, dura, g in ((em['prologo']['falas'][3]['t'], 6.5, .020), (dia + .1, 10.4, .052)):
    nasce = np.clip((T - b4 + .6) / 2.4, 0, 1) ** 2 * np.clip((b4 + dura - T) / 3.5, 0, 1)
    for n, m in enumerate((50, 57, 62, 66, 69, 74)): f = midi(m); L += nasce * g * np.sin(2 * np.pi * f * 1.0012 * T + n); R += nasce * g * np.sin(2 * np.pi * f * .9988 * T + n * 1.7)
# a noite na fábrica: grilos, na abertura, na visita do Comercial e antes de o dinheiro chegar
def grilos(de, ate, g=.010):
    janela = np.clip((T - de) / .5, 0, 1) * np.clip((ate - T) / .25, 0, 1)
    for k, (f, ritmo) in enumerate(((4350, 1.9), (4720, 2.3), (3980, 1.55))):
        canto = np.clip(np.sin(2 * np.pi * ritmo * T + k * 2.1), 0, 1) ** 2 * (.5 + .5 * np.sin(2 * np.pi * (31 + 3 * k) * T)); s = np.sin(2 * np.pi * f * T) * canto * janela * g; L[:] += s * (1 - .35 * k); R[:] += s * (.3 + .35 * k)
grilos(.4, salarios + 1.0); visita = em['comercial']['falas'][1]['t'] - .3; grilos(visita, em['comercial']['falas'][1]['fim'] + .1); grilos(dinheiro - 1.2, dinheiro + .1)
# pedras do cinturão batendo perto
for a in em['mesa']['inicio'] + np.array([-.35, .05, .30, .72, 1.02, 1.35, 1.62]): baque(a, .16 + .14 * rng.random()); bip(a + .02, 180 + 160 * rng.random(), .05, .04, rng.random())
# telemetria: cada satélite de curso tem uns bipes de rádio
for quando in (em['comercial']['falas'][1]['fim'] + .5, em['credito']['falas'][3]['fim'] + .8, em['checagem']['falas'][3]['fim'] + .5, em['entrega']['falas'][2]['fim'] + 1.0, palavra('academia', 0, 'Academia')):
    for k in range(7): bip(quando + k * .11, 1480 * (1.0 if k % 3 else 1.26), .045, .016, .3 + .06 * k)
baque(c0 - .15, .3)
for k in range(16): bip(c0 + .9 + k * .13, 620 * 2 ** (rng.integers(0, 8) / 12), .06, .035, rng.random())
bip(c0 + 3.1, 784, .16, .06); bip(c0 + 3.27, 1175, .28, .06)
for c in tempos[4:-1]: bip(c['inicio'] + 1.5, 988, .09, .04); bip(c['inicio'] + 1.65, 1319, .16, .04)
# a nota falsa: na conferência, a nossa responde, e a outra perde a cor, falha três vezes e se apaga (FALSA, em planos.js)
confere = palavra('checagem', 1, 'confere') + .15; falsa = palavra('checagem', 2, 'nunca'); bip(confere + .05, 988, .10, .045); bip(confere + .17, 1319, .20, .045)
for k, a in enumerate((-.55, -.30, 0)):
    i = int((falsa + a) * SR); n = int((.10 + .22 * (k == 2)) * SR); e = np.arange(n) / SR; s = (rng.standard_normal(n) * .05 + np.sin(2 * np.pi * (300 - 260 * e) * e) * .07) * np.exp(-e * 11); L[i:i + n] += s * .6; R[i:i + n] += s
# a luz da doca acende na mercadoria (CHEGOU); o celular do comprador vibra em cima da caixa (LIGA), três vezes, e ele atende. No dia noventa e um, é a Cobrança (COBRA), e ele também atende (ATENDE)
liga, chegou = palavra('entrega', 1, 'liga'), em['entrega']['falas'][1]['t'] - .12; cobra, atende = em['monitoramento']['falas'][6]['t'] - .15, em['monitoramento']['falas'][7]['t'] - .35
for toque in [liga + k / 3 for k in range(3)] + [cobra + k / 3 for k in range(int((atende - cobra) * 3))]:
    k = round((toque - liga) * 3); i = int(toque * SR); n = int(.21 * SR); e = np.arange(n) / SR; s = np.tanh(3 * np.sin(2 * np.pi * 158 * e)) * (.6 + .4 * np.sin(2 * np.pi * 27 * e)) * np.sin(np.pi * e / .21) ** .4 * .055; L[i:i + n] += s; R[i:i + n] += s * .8
    bip(toque + .02, 1175 if k % 2 else 1568, .16, .030, .42)
bip(liga + 1.0, 880, .07, .035, .42); bip(atende, 880, .07, .035, .42); baque(chegou + .02, .20); bip(chegou + .02, 2100, .03, .05, .7)
# o relógio dos salários vira na tela (VIRAM, em telas.js): uma ficha que cai
for a in (palavra('comercial', 2, 'três'), palavra('checagem', 4, 'custou'), palavra('checagem', 4, 'dias')):
    i = int(a * SR); n = int(.09 * SR); e = np.arange(n) / SR; s = rng.standard_normal(n) * np.exp(-e * 120) * .13 + np.sin(2 * np.pi * 310 * e) * np.exp(-e * 60) * .12; L[i:i + n] += s * .7; R[i:i + n] += s; baque(a, .22)
# a partida, depois de "até sexta": o trinco da alavanca e o motor que sobe; o corpo do comandante vai para trás (o gesto do plano 'piloto', em planos.js)
empurra = em['cabine']['falas'][1]['fim'] + .10; bip(empurra, 190, .05, .10, .6); bip(empurra + .50, 240, .06, .12, .6); baque(empurra + .52, .50); passagem(empurra + .1, 3.2, 1.0); metal(empurra + .5, .13, 26, 3.0)
# travessia feita: o acorde abre com o dia
subida(dia - .1, 1.7, .08); baque(dia - .1, .4); metal(dia - .1, .15, 38, 5.0)
for k, m in enumerate([62, 66, 69, 74, 78]): bip(dia + 1.9 + k * .09, midi(m), 2.0, .05, .3 + k * .1)
# as duas esperas, sem voz: a do comitê e a das duas luzes iguais. A trilha quase some, e o coração bate forte; no fim da primeira, o visto
visto = em['credito']['falas'][3]['t'] - .08; bip(visto, 988, .10, .05); bip(visto + .12, 1319, .24, .05)
esperas = [(em['credito']['falas'][2]['fim'] + .15, visto - .15), (em['checagem']['falas'][0]['fim'] + .15, confere - .55)]
for de, ate in esperas:
    baixa = 1 - .75 * rampa(de - .1, ate + .1, .35); L *= baixa; R *= baixa
    for a in np.arange(de + .1, ate, .86): baque(a, .42); baque(a + .24, .26)
# no Monitoramento, silêncio. Dia noventa: só o relógio. "Uma delas não foi paga": a energia cai, e vem o alarme, no compasso do pisca (batidaDoAlerta). "É a nossa": a pancada
vence, aviso, nossa = (em['monitoramento']['falas'][n]['t'] for n in (3, 4, 5))
quieto = (1 - .72 * rampa(em['monitoramento']['falas'][1]['t'] - .3, em['monitoramento']['falas'][2]['t'] - .2, .8)) * (1 - .85 * rampa(vence - .3, aviso - .1, .4)) * (1 - .6 * rampa(aviso, cobra - .2, .3)); L *= quieto; R *= quieto
for a in np.arange(vence + 1.0, aviso - .15, .5): bip(a, 2300, .014, .055, .45); bip(a + .012, 1500, .02, .03, .55)
for a in np.arange(np.ceil((aviso - .05) / .9) * .9, em['ri']['inicio'] - .5, .9):  # o alarme abaixa quando a voz volta a falar
    g = .050 if a < cobra - .4 else .022; bip(a + .06, 622, .34, g, .35); bip(a + .06, 466, .34, g * .8, .65)
i = int(aviso * SR); n = int(1.3 * SR); e = np.arange(n) / SR; s = np.sin(2 * np.pi * (210 * e - 62 * e ** 2)) * np.exp(-e * 2.4) * .10; L[i:i + n] += s; R[i:i + n] += s; baque(nossa + .02, .60); metal(nossa + .02, .20, 21, 4.2); subida(nossa, 1.2, .05)
# a voz manda: a trilha abaixa enquanto ela fala
env = filtro(np.abs(v), 3, 'low', 1); duck = 1 - .86 * np.clip(env / .045, 0, 1); CAMA = .92
fade = np.clip(T / 2.5, 0, 1) * np.clip((total - T) / 2.5, 0, 1)
fala_em = env > .02; print('música sob a voz: %.1f dB' % (20 * np.log10(np.sqrt(((L * duck * CAMA)[fala_em] ** 2).mean()) / np.sqrt((v[fala_em] ** 2).mean()))))
mix = np.stack([v + L * duck * CAMA, v + R * duck * CAMA], 1) * np.where(fade[:, None] < 1, fade[:, None], 1)
mix = np.tanh(mix * 1.05); mix *= .89 / np.abs(mix).max()
import wave
with wave.open(SAIDA, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype('<i2').tobytes())
(PASTA / 'tempos.json').write_text(json.dumps({'total': round(total, 2), 'capitulos': tempos}, ensure_ascii=False, indent=1) + '\n', 'utf8')
print('voz/trilha rms', np.sqrt((v**2).mean()), np.sqrt((L**2).mean()))
