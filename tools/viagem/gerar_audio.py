"""Narração, trilha e sons da viagem da Aurora 7. Grátis e sem internet: as vozes são de voz.py, e a trilha é sintetizada aqui mesmo.
Uso: python gerar_audio.py <pasta onde as falas prontas ficam guardadas> <saida.wav> [<roteiro.json> <tempos.json>]
Grava também os tempos de cada capítulo e de cada fala em tempos.json (é o que sincroniza câmera, quadros, telas e legenda)."""
import json, re, sys, wave
from pathlib import Path
import numpy as np
from scipy.ndimage import uniform_filter1d
from scipy.signal import butter, lfilter, sosfilt, sosfiltfilt, resample_poly, oaconvolve
sys.path.insert(0, str(Path(__file__).resolve().parent)); from voz import falar, dizer, tomadas, SR as SR_DA_VOZ
FALAS, SAIDA = sys.argv[1], sys.argv[2]
PASTA = Path(__file__).resolve().parents[2] / 'frontend/src/components/three/viagem'
ROTEIRO, TEMPOS = (Path(p) for p in (sys.argv[3:5] or (PASTA / 'roteiro.json', PASTA / 'tempos.json')))
SR, RADIO = 44100, '— '
rng = np.random.default_rng(7)

# ---------- as vozes
def silencio(x, a, b):  # o maior trecho quieto entre uma palavra e outra, em segundos: [começo, fim]
    P = SR_DA_VOZ // 200; i, f = int(a * 200), max(int(b * 200), int(a * 200) + 1); forca = np.sqrt([(x[k * P:(k + 1) * P] ** 2).mean() for k in range(i, f)])
    bordas = np.flatnonzero(np.diff(np.r_[1, forca > .010, 1])); trechos = list(zip(bordas[::2], bordas[1::2])); trechos = max(trechos, key=lambda q: q[1] - q[0], default=None)
    return [(i + q) / 200 for q in trechos] if trechos else [(a + b) / 2] * 2
def respirar(y, partes, palavras, comecam, entre):
    """A voz emenda uma frase na outra; aqui, o silêncio entre as duas é aberto até ter `entre` segundos, no ponto mais quieto. comecam: a palavra em que cada frase começa."""
    for n in range(len(partes) - 1, 0, -1):
        a, b = partes[n - 1][1], partes[n][0]; falta = entre - (b - a)
        if falta <= .02: continue
        i = int((a + b) / 2 * SR_DA_VOZ); m = min(200, i, len(y) - i); antes, depois = y[:i].copy(), y[i:].copy(); antes[-m:] *= np.linspace(1, 0, m); depois[:m] *= np.linspace(0, 1, m)
        y = np.r_[antes, np.zeros(int(falta * SR_DA_VOZ)), depois]
        for q in partes[n:]: q[0] += falta; q[1] += falta
        palavras = [t + falta * (k >= comecam[n]) for k, t in enumerate(palavras)]
    return y, partes, palavras
def gravar(quem, falas, semente, entre):
    """Grava as falas seguidas, de uma vez, e as separa no silêncio. Para cada uma: o som, as frases em [começo, fim, texto] e o começo de cada palavra."""
    ditas = [dizer(f.removeprefix(RADIO)) for f in falas]; x, onde = falar(quem, sum(ditas, []), FALAS, semente); feitas, n = [], 0
    pausa = lambda k: [0, onde[0][0]] if k == 0 else [onde[-1][1], len(x) / SR_DA_VOZ] if k == len(onde) else silencio(x, onde[k - 1][1], onde[k][0])  # a que vem antes da palavra k
    for f, d, quanto in zip(falas, ditas, entre):
        (a0, a1), (b0, b1) = pausa(n), pausa(n + len(d)); de, ate = max(a1 - .06, (a0 + a1) / 2), min(b0 + .14, (b0 + b1) / 2) if n + len(d) < len(onde) else b1
        y = x[int(de * SR_DA_VOZ):int(ate * SR_DA_VOZ)].astype('f8'); m = min(240, len(y) // 4); y[:m] *= np.linspace(0, 1, m); y[-m:] *= np.linspace(1, 0, m)
        forte = np.convolve(y ** 2, np.ones(480) / 480, 'same'); y *= .16 / np.sqrt(forte[forte > forte.max() / 300].mean())  # todas as falas na mesma altura
        partes, comecam, desde = [], [], n
        for k in range(n, n + len(d)):
            if d[k - n][-1] not in '.?!”': continue
            escrito = f.removeprefix(RADIO).split()[desde - n:k - n + 1]; antes, depois = pausa(desde), pausa(k + 1)
            partes.append([max(antes[1] - de, 0), min(depois[0], ate) - de, (RADIO if f.startswith(RADIO) and desde == n else '') + ' '.join(escrito)]); comecam.append(desde - n); desde = k + 1
        assert desde == n + len(d), f'fala sem ponto final: {f}'
        y, partes, palavras = respirar(y, partes, [onde[k][0] - de for k in range(n, n + len(d))], comecam, quanto)
        feitas.append((resample_poly(y, SR, SR_DA_VOZ), partes, palavras)); n += len(d)
    return feitas
ouvidas = []  # o que já se disse pelo telefone: [o texto, o que gravar() devolveu]
def de_novo(f):
    """A ligação gravada, tocada outra vez: o mesmo som, cortado depois da última palavra de f."""
    limpas = lambda x: [p.strip('.,!?') for p in x.removeprefix(RADIO).split()]; d = limpas(f)
    x, partes, palavras = next(g for dito, g in ouvidas if limpas(dito)[:len(d)] == d and len(limpas(dito)) > len(d)); fim = palavras[len(d)] - .05; y = x[:int(fim * SR)].copy(); y[-240:] *= np.linspace(1, 0, 240)
    frases = [(RADIO if n == 0 else '') + q for n, q in enumerate(re.findall(r'[^.?!]+[.?!]', f.removeprefix(RADIO)))]
    return y, [[a, min(b, fim), q.replace('  ', ' ').rstrip() if n == 0 else q.strip()] for n, ((a, b, _), q) in enumerate(zip(partes, frases))], palavras[:len(d)]
filtro = lambda x, f, tipo, o=2: sosfilt(butter(o, f, tipo, fs=SR, output='sos'), x)
rot = json.loads(ROTEIRO.read_text('utf8'))['capitulos']
ENTRE = {False: .42, True: .30}  # segundos entre duas frases da mesma fala, na história e nas lições. Em roteiro.json, "entre" pede mais para uma fala: o suspense
LER = 1.7  # segundos entre a última parte de um quadro acender e a voz seguinte: o tempo de ler
GUARDA = 'Seguimos viagem.'  # a voz às vezes engole a primeira ou a última palavra da tomada. A fala que saiu assim (refeitas, em roteiro.json) é dita de novo entre duas destas, que se jogam fora
def folga(c, n, palavras, dura):  # quanto falta, depois da fala n, para dar tempo de ler o quadro que termina nela
    fim = 0
    for q in c.get('quadros', []):
        partes = q['itens'] + q.get('casos', []); f = c['falas'][n].removeprefix(RADIO)
        if max([q['n'], *(i['n'] for i in partes)]) == n: fim = max(fim, *(palavras[len(f[:f.index(i['em'])].split(' ')) - 1] for i in partes if i['n'] == n))
    return fim + LER - dura if fim else 0
t, tempos, ditas = 0.0, [], []  # ditas: [instante, som, de quem]
for c in rot:
    ini = t; t += c['respiro']; leg, gravadas, falas, quem = [], {}, c['falas'], c.get('quem', {}); grupos = [('dora', g) for g in tomadas(falas, quem)] + [(voz, [int(n)]) for n, voz in quem.items()]
    for (voz, g), semente in zip(grupos, c.get('sementes', [7] * len(grupos)), strict=True):
        gravadas.update(zip(g, gravar(voz, [falas[n] for n in g], semente, [c.get('entre', {}).get(str(n), ENTRE[bool(c.get('aula'))]) for n in g]) if voz != 'gravacao' else [de_novo(falas[g[0]])]))
        if voz != 'dora': ouvidas.append((falas[g[0]], gravadas[g[0]]))
    for n, semente in c.get('refeitas', {}).items(): gravadas[int(n)] = gravar('dora', [GUARDA, falas[int(n)], GUARDA], semente, [0, c.get('entre', {}).get(n, ENTRE[bool(c.get('aula'))]), 0])[1]
    for n, f in enumerate(falas):
        x, partes, palavras = gravadas[n]; d = len(x) / SR; ditas.append((t, x, quem.get(str(n), 'dora')))
        leg.append({'t': round(t, 2), 'fim': round(t + d, 2), 'texto': f, 'frases': [{'t': round(t + a, 2), 'fim': round(t + b, 2), 'texto': p} for a, b, p in partes], 'palavras': [round(t + a, 2) for a in palavras]})
        t += d + max(c['pausas'][n] if n < len(falas) - 1 else c['fim'], folga(c, n, palavras, d))
    tempos.append({'id': c['id'], 'inicio': round(ini, 2), 'fim': round(t, 2), 'falas': leg})
total = t; N = int(total * SR)
print('duração', round(total, 1), 's')
em = {c['id']: c for c in tempos}
fala = lambda cap, n: em[cap]['falas'][n]
def palavra(cap, n, trecho):  # o instante em que a palavra começa (igual a capitulos.js)
    dito = fala(cap, n)['texto'].removeprefix(RADIO); return fala(cap, n)['palavras'][len(dito[:dito.index(trecho)].split(' ')) - 1]
# a Dora: corte de graves, leve presença, os chiados no lugar (os "ch" e "s" saíam tão fortes quanto as vogais, e feriam o ouvido) e a sala da cabine
def limpar(x):
    x = filtro(np.r_[x, np.zeros(int(.05 * SR))], 85, 'high'); x = x + .25 * filtro(x, [2500, 6000], 'band')
    chiado = sosfiltfilt(butter(4, [4500, 11000], 'band', fs=SR, output='sos'), x); forca = np.sqrt(uniform_filter1d(chiado ** 2, int(.006 * SR)) + 1e-12)
    return x - chiado * (1 - uniform_filter1d(np.minimum(1, .054 / forca) ** .85, int(.004 * SR)))
sala = filtro(rng.standard_normal(int(.35 * SR)) * np.exp(-np.arange(int(.35 * SR)) / SR * 16), 3500, 'low'); sala *= .07 / np.sqrt((sala ** 2).sum())
dela = [(a, limpar(x)) for a, x, voz in ditas if voz == 'dora']; pico = max(np.abs(x).max() for _, x in dela)
dela = [(a, np.r_[x, np.zeros(len(sala) - 1)] + oaconvolve(x, sala)) for a, x in ((a, np.tanh(1.5 * x / pico)) for a, x in dela)]; pico = max(np.abs(x).max() for _, x in dela)
V = np.zeros(N + SR, 'f4')
def por(onde, a, s):  # soma um som a uma faixa, a partir do instante a
    i = int(a * SR); s = s[max(-i, 0):]; i = max(i, 0); n = min(len(s), len(onde) - i)
    if n > 0: onde[i:i + n] += s[:n]
for a, x in dela: por(V, a, x * .8 / pico)
# quem fala pelo telefone: a faixa estreita da linha, um pouco saturada, o chiado e o estalo de quem atende e desliga. A do site oficial é linha fixa, limpa; a do golpista é a pior de todas
LINHA = {'comprador': ([420, 2900], 3.2, .035), 'fabrica': ([420, 2900], 3.0, .030), 'empresa': ([330, 3300], 2.2, .018), 'falso': ([520, 2500], 4.2, .055), 'gravacao': ([500, 2600], 3.6, .050)}
for a, x, voz in ditas:
    if voz == 'dora': continue
    faixa, satura, ruido = LINHA[voz]; antes = int(.16 * SR); x = np.r_[np.zeros(antes), x / np.abs(x).max(), np.zeros(int(.10 * SR))]; n = len(x); e = np.arange(n) / SR; K = int(.05 * SR)
    r = np.tanh(satura * filtro(x, faixa, 'band', 4)) * .42 + filtro(rng.standard_normal(n), [900, 3400], 'band') * ruido
    for k in (0, n - K): r[k:k + K] += rng.standard_normal(K) * np.exp(-e[:K] * 90) * .16
    por(V, a - .16, r * np.clip(e / .01, 0, 1) * np.clip((n / SR - e) / .02, 0, 1))
# quanto a voz está forte, cem vezes por segundo: é o que abaixa a trilha
P = SR // 100; forca = np.abs(V[:len(V) // P * P]).reshape(-1, P).mean(1); k = 1 - np.exp(-2 * np.pi * 3 / 100); forca = lfilter([k], [1, k - 1], forca)

# ---------- a trilha e os sons. L e R são a cama, que abaixa quando a voz fala
L, R = np.zeros(N, 'f4'), np.zeros(N, 'f4')
midi = lambda m: 440 * 2 ** ((m - 69) / 12)
eixo = lambda d: np.arange(int(d * SR), dtype='f4') / SR
def som(a, s, pan=.5): por(L, a, s * (1 - pan)); por(R, a, s * pan)
def dos_dois(a, s, dir=1.0): por(L, a, s); por(R, a, s * dir)
rampa = lambda e, d, entra, sai: np.clip(e / entra, 0, 1) * np.clip((d - e) / sai, 0, 1)
macia = lambda e, d, entra, sai: .5 - .5 * np.cos(np.pi * rampa(e, d, entra, sai))
ruido = lambda e: rng.standard_normal(len(e)).astype('f4')
# Os acordes: o nome vira o baixo, a oitava dele e as notas de cima, sempre na mesma altura, para um passar ao outro sem salto
NOTAS = dict(C=0, Db=1, D=2, Eb=3, E=4, F=5, Gb=6, G=7, Ab=8, A=9, Bb=10, B=11); TIPOS = {'': (0, 4, 7), 'm': (0, 3, 7), '7M': (0, 4, 7, 11), '9': (0, 4, 7, 14), 'm9': (0, 3, 7, 14), '2': (0, 2, 7), '4': (0, 5, 7)}
def acorde(nome):
    raiz = nome[:2] if nome[1:2] == 'b' else nome[:1]; pc = NOTAS[raiz]; baixo = 33 + (pc - 9) % 12
    return [baixo, baixo + 12, *sorted(53 + (pc + k - 53) % 12 for k in TIPOS[nome[len(raiz):]])]
# Cada parada tem a harmonia dela
HARMONIA = {'abre': 'Dm Bb F C', 'Sun': 'F Dm Bb C', 'Mercury': 'Dm F C Gm', 'Moon': 'Am F Dm E4', 'Titan': 'Gm Eb Bb F', 'Venus': 'Em C G D', 'Mars': 'Cm Ab Fm G4', 'Jupiter': 'Eb Cm Ab Bb', 'compra': 'Bm G D A4',
            'chegou': 'D', 'Saturn': 'D2 Bm Em A4', 'Uranus': 'Am F7M C Em', 'atraso': 'Am', 'Neptune': 'Cm Ab Cm Gm', 'pagou': 'Bm G', 'Pluto': 'D A Bm G', 'Earth': 'G D Em C', 'casa': 'D A Bm G'}
PROPRIA = {'prologo': 'abre', 'chegada': 'abre', 'preco': 'compra', 'fundo': 'compra', 'atraso': 'atraso', 'ri': 'pagou', 'registro': 'casa', 'livre': 'casa'}
# os instantes da história (iguais aos de planos.js)
c0, dia = em['cabine']['inicio'], fala('registro', 0)['t']
salarios, aprovada, negou, falsa = palavra('prologo', 1, 'salários'), palavra('credito', 2, 'aprovou'), fala('verdade', 1)['t'] + .25, palavra('verdade', 2, 'Falsa')
divide, toque = palavra('fundo', 1, 'compra') + .15, fala('fundo', 2)['t'] - .35
liga, responde, chegou = palavra('entrega', 2, 'liga'), fala('entrega', 3)['t'] - .2, fala('entrega', 3)['frases'][1]['t'] - .15
vence, uma_paga, atraso, nossa = fala('atraso', 0)['t'], palavra('atraso', 1, 'paga'), fala('atraso', 2)['t'], fala('atraso', 3)['t']
cobra, atende, passa = palavra('cobranca', 1, 'A Cobrança') - .1, fala('cobranca', 2)['t'] - .35, fala('ri', 2)['t'] - 1.35
sai, no_fundo = palavra('ri', 1, 'paga'), fala('ri', 1)['fim'] + .35
musica = []  # [começo, fim, harmonia, é lição]
for c, m in zip(rot, tempos):
    qual = PROPRIA.get(c['id'], c['corpo']); pedacos = [(m['inicio'], m['fim'], qual)]
    if c['id'] == 'fundo': pedacos = [(m['inicio'], toque, qual), (toque, m['fim'], 'chegou')]
    if c['id'] == 'ri': pedacos = [(m['inicio'], passa, qual), (passa, m['fim'], 'Pluto')]
    for a, b, h in pedacos:
        if musica and musica[-1][2:] == [h, bool(c.get('aula'))]: musica[-1][1] = b
        else: musica.append([a, b, h, bool(c.get('aula'))])
# O timbre da cama: quanto entra de cada harmônico. Na história, cordas; nas lições, veludo, mais baixo; em Marte, mais escura; em Urano e Netuno, de vidro
CORDAS, VELUDO, SERRA, VIDRO = (1, .35, .16, .07), (1, .20, .05), (1, .50, .30, .18, .10), (1, .06, .20, .03, .08)
def cama(a, b, notas, g, timbre, corte=1500):
    d = b - a + 4.2; e = eixo(d); env = (macia(e, d, 3.0, 3.4) * g).astype('f4')
    for j, m in enumerate(notas):
        f = midi(m); fase = rng.random(4) * 6.28; treme = 1 + .16 * np.sin(2 * np.pi * (.07 + .03 * j) * e + fase[2]); quanto = [.5, .34, .24, .2, .15][min(j, 4)]
        for lado, det in ((L, .9991), (R, 1.0009)):
            s = sum(q / np.sqrt(1 + (f * h / corte) ** 4) * np.sin(2 * np.pi * f * det * h * e + fase[int(lado is R)] * h + h - 1) for h, q in enumerate(timbre, 1) if q)
            por(lado, a - 1.4, s * treme * env * quanto)
def tocar(a, m, g, d=2.2, cai=2.6, eco=(.47, .62), volta=.45, brilha=0):  # uma nota de sino, com o eco que atravessa de um lado para o outro
    e = eixo(d); s = (np.sin(2 * np.pi * midi(m) * e) + brilha * np.sin(8 * np.pi * midi(m) * e) * np.exp(-e * 9)) * np.exp(-e * cai) * (1 - np.exp(-e * 200)) * rampa(e, d, .001, .05) * g
    for lado, passo in zip((L, R), eco):
        for k in range(5): por(lado, a + k * passo, s * volta ** k)
conta = {}
for a, b, h, licao in musica:
    nomes = HARMONIA[h].split(); passo = 9.0 if licao else 7.5; n = max(round((b - a) / passo), 1); passo = (b - a) / n; frio = h in ('Uranus', 'Neptune')
    for k in range(n):
        ac = acorde(nomes[conta.get(h, 0) % len(nomes)]); conta[h] = conta.get(h, 0) + 1; de = a + k * passo; cima = [m for m in ac[2:]]
        if h == 'atraso': cama(de, de + passo, ac[:2], .045, VIDRO); continue
        if licao:
            cama(de, de + passo, [ac[1], *cima], .078, VIDRO if frio else VELUDO, 1100)
            desenho = [0, 2, 1, 2, 0, 1, 2, 1] if len(conta) % 2 else [0, 1, 2, 1, 2, 1, 0, 2]  # um dedilhado leve, que muda de uma parada para outra
            for q in range(16):
                if q % 8 != 7: tocar(de + q * passo / 16, cima[desenho[q % 8] % len(cima)] + (12 if q % 4 == 2 else 0), .021 if q % 4 else .030, 1.1, 5.0, (.31, .42), .30, .25)
        else:
            cama(de, de + passo, ac, .11, SERRA if h == 'Mars' else VIDRO if frio else CORDAS, 900 if h == 'Mars' else 1500)
            for q in range(6):
                x = de + q * passo / 6
                if c0 + 3.5 < x < total - 7: tocar(x, cima[[0, 1, 2, 1, 2, 0][q] % len(cima)] + 12, .055 * (.8 if q == 0 else .5))
# zumbido da nave, só dentro dela
fim_do_zumbido = em['livre']['fim'] - 3
for a in np.arange(c0, fim_do_zumbido, 10.0):
    d = min(10.0, fim_do_zumbido - a); T = np.arange(int(d * SR)) / SR + a; s = (np.sin(2 * np.pi * 54 * T) + .5 * np.sin(2 * np.pi * 81 * T)) * .02 * np.clip((T - c0) / 1.5, 0, 1) * np.clip((fim_do_zumbido - T) / 1.5, 0, 1); dos_dois(a, s.astype('f4'))
for a in np.arange(c0, fim_do_zumbido - 6, 6.0): e = eixo(8.0); dos_dois(a, filtro(ruido(e), [120, 420], 'band') * macia(e, 8.0, 2.0, 2.0) * .008)
def passagem(a, d, g):  # algo grande que passa: em cada viagem, e quando o dinheiro atravessa a nave
    e = eixo(d); u = e / d; s = (filtro(ruido(e), [250, 1800], 'band') * .16 + filtro(ruido(e), 110, 'low') * .9) * np.sin(np.pi * u) ** 2 * g; por(L, a, s * (1 - .5 * u)); por(R, a, s * (.5 + .5 * u))
def bip(a, f, d=.09, g=.05, pan=.5): e = eixo(d); som(a, np.sin(2 * np.pi * f * e) * np.sin(np.pi * np.clip(e / d, 0, 1)) ** .5 * g, pan)
def baque(a, g=.5): e = eixo(1.4); dos_dois(a, np.sin(2 * np.pi * (46 * e + 5 * np.exp(-e * 9))) * np.exp(-e * 4) * g)
def metal(a, g=.16, m=26, d=3.6):  # metais graves: a primeira vista de cada planeta e as viradas
    e = eixo(d); f = midi(m); abre = np.minimum(e / .08, 1) * np.exp(-e * 1.25) * rampa(e, d, .001, .3)
    for j, (nota, forca_) in enumerate(((1, 1), (1.5, .6), (2, .7), (3, .3))):
        for lado, det in ((L, .997), (R, 1.003)): por(lado, max(a, 0), sum(np.sin(2 * np.pi * f * nota * det * h * e + j) / h * np.exp(-e * h * .8) for h in range(1, 7)) * abre * forca_ * g * .42)
def subida(fim, d=3.0, g=.10): e = eixo(d); dos_dois(fim - d, filtro(ruido(e), [700, 6000], 'band') * (e / d) ** 2.5 * g)
def brilho(de, ate, g=.022):  # a luz solta no espaço tem um brilho próprio
    e = eixo(ate - de); env = np.sin(np.pi * e / (ate - de)) ** 1.3 * g
    for k, m in enumerate((74, 81, 86, 93)):
        f = midi(m); por(L, de, env * np.sin(2 * np.pi * f * e * 1.0008 + 3 * np.sin(2 * np.pi * 5.1 * e + k)) / (k + 1.5)); por(R, de, env * np.sin(2 * np.pi * f * e * .9992 + 3 * np.sin(2 * np.pi * 4.7 * e + k)) / (k + 1.5))
def abre_acorde(a, notas, g, d=1.9, passo=.07, pan=(.25, .1)):
    for k, m in enumerate(notas): bip(a + k * passo, midi(m), d, g, pan[0] + k * pan[1])
def estalo(a, d, g, zune=0): e = eixo(d); s = (ruido(e) * g + np.sin(2 * np.pi * (300 - 260 * e) * e) * zune) * np.exp(-e * 11); por(L, a, s * .6); por(R, a, s)

# ---------- partida
metal(.5, .15); metal(em['chegada']['inicio'] - .1, .13, 29); brilho(salarios - .1, salarios + 3.0); brilho(c0 - 4.5, c0 - 1.2, .03); passagem(c0 - 4.2, 5.2, 1.0)
# a entrada: volante de metal girando (estalos), trava, porta pesada e a pressão da cabine
for k in range(9): e = eixo(.12); dos_dois(c0 - 4.6 + k * .14, sum(np.sin(2 * np.pi * f * e) for f in (430 + 23 * (k % 3), 1130, 1870)) * np.exp(-e * 45) * .030, .8)
baque(c0 - 3.3, .55); baque(c0 - 1.15, .35); baque(c0 - .15, .3)
e = eixo(3.2); dos_dois(c0 - 3.2, filtro(ruido(e), [900, 5200], 'band') * np.clip(e / .15, 0, 1) * np.exp(-e * 2.0) * .10)
for k in range(16): bip(c0 + .9 + k * .13, 620 * 2 ** (rng.integers(0, 8) / 12), .06, .035, rng.random())
bip(c0 + 3.1, 784, .16, .06); bip(c0 + 3.27, 1175, .28, .06)
# "vamos até lá": o trinco da alavanca e o motor que sobe; o corpo do comandante vai para trás (o gesto do plano 'piloto', em planos.js)
empurra = fala('cabine', 2)['fim'] + .10; bip(empurra, 190, .05, .10, .6); bip(empurra + .50, 240, .06, .12, .6); baque(empurra + .52, .50); passagem(empurra + .1, 3.2, 1.0); metal(empurra + .5, .13, 26, 3.0)
# ---------- cada parada nova: a passagem, o acorde dela em metais graves e dois bipes do painel
antes = 'Sun'
for c, m in zip(rot, tempos):
    if c['corpo'] and c['corpo'] != antes:
        passagem(m['inicio'] - .6, 4.4, .75); metal(m['inicio'] + .1, .13, acorde(HARMONIA[PROPRIA.get(c['id'], c['corpo'])].split()[0])[0] - 12); antes = c['corpo']
        if c['id'] not in ('mesa', 'checagem', 'ri'): bip(m['inicio'] + .55, 988, .09, .04); bip(m['inicio'] + .70, 1319, .16, .04)
    for n, fundo in enumerate(c.get('fundos', [])):  # telemetria: cada satélite de curso tem uns bipes de rádio
        if fundo.startswith('sonda'):
            for k in range(7): bip(m['falas'][n]['t'] - .1 + k * .11, 1480 * (1.0 if k % 3 else 1.26), .045, .016, .3 + .06 * k)
# o pulso grave que empurra a história: entra no Comercial, cresce até o dinheiro e para nele; volta, mais leve, na volta para casa. Nas lições, ele espera
def pulso(de, ate, g0, g1):
    trechos = [(max(a, de), min(b, ate), h) for a, b, h, licao in musica if not licao and b > de and a < ate]; dura, foi = sum(b - a for a, b, _ in trechos), 0
    for a, b, h in trechos:
        nomes = [acorde(x)[0] for x in HARMONIA[h].split()]; k = max(round((b - a) / 7.5), 1)
        for n, x in enumerate(np.arange(a, b - .2, .5)):
            f = midi(nomes[int((x - a) / (b - a) * k) % len(nomes)] + (12 if n % 8 in (3, 6) else 0)); e = eixo(.48); g = (g0 + (g1 - g0) * (foi + x - a) / dura) * min((x - a) / 1.2 + .3, (b - x) / 1.2 + .2, 1)
            dos_dois(x, (np.sin(2 * np.pi * f * e) + .5 * np.sin(4 * np.pi * f * e) + .28 * np.sin(6 * np.pi * f * e)) * np.exp(-e * 7) * (1 - np.exp(-e * 140)) * g * (1.25 if n % 4 == 0 else .85))
        foi += b - a
pulso(em['comercial']['inicio'], toque - .3, .028, .085); pulso(passa + 1.5, dia - .6, .030, .070)
# a noite na fábrica: grilos, na abertura, na visita do Comercial e antes de o dinheiro chegar
def grilos(de, ate, g=.010):
    e = eixo(ate - de); janela = rampa(e, ate - de, .5, .25) * g
    for k, (f, ritmo) in enumerate(((4350, 1.9), (4720, 2.3), (3980, 1.55))): s = np.sin(2 * np.pi * f * e) * np.clip(np.sin(2 * np.pi * ritmo * e + k * 2.1), 0, 1) ** 2 * (.5 + .5 * np.sin(2 * np.pi * (31 + 3 * k) * e)) * janela; por(L, de, s * (1 - .35 * k)); por(R, de, s * (.3 + .35 * k))
grilos(.4, salarios + 1.0); grilos(fala('comercial', 1)['t'] - .3, em['comercial']['fim'] - .1); grilos(toque - 1.2, toque + .1)
# o relógio dos salários vira na tela (VIRAM, em telas.js): uma ficha que cai
for a in (palavra('comercial', 0, 'quinze'), palavra('credito', 3, 'quatro'), palavra('contrato', 0, 'três'), palavra('notas', 0, 'dois'), palavra('mesa', 0, 'um')): e = eixo(.09); s = ruido(e) * np.exp(-e * 120) * .13 + np.sin(2 * np.pi * 310 * e) * np.exp(-e * 60) * .12; por(L, a, s * .7); por(R, a, s); baque(a, .22)
# ---------- a dúvida: o coração bate enquanto o birô mostra os atrasos, enquanto o Comitê decide e em Marte, até a falsa se apagar
def coracao(de, ate, g=.13, passo=1.05):
    for a in np.arange(de, ate, passo): baque(a, g); baque(a + .22, g * .62)
espera = (fala('credito', 1)['fim'] + .15, fala('credito', 2)['t'] - .15)
coracao(palavra('mercado', 2, 'dois'), em['mercado']['fim'] - .4); coracao(em['checagem']['inicio'] + 2.0, em['checagem']['fim'] - .3)
# a espera pela decisão, sem voz: a trilha quase some, e o coração bate forte; depois, o visto
def abaixar(de, ate, quanto, volta=.35):
    a, b = int((de - volta) * SR), int((ate + volta) * SR); e = np.arange(b - a, dtype='f4') / SR; k = 1 - quanto * rampa(e, (b - a) / SR, volta, volta); L[a:b] *= k; R[a:b] *= k
abaixar(*espera, .75); coracao(espera[0], espera[1] - .2, .42, .86); bip(aprovada - .08, 988, .10, .05); bip(aprovada + .04, 1319, .24, .05)
# o contrato: o carimbo da assinatura. As notas: o visto da SEFAZ; e, em "até a falsa", a luz falha (DENUNCIA, em viagem.js)
baque(palavra('contrato', 1, 'assina'), .22); bip(palavra('notas', 2, 'código'), 988, .10, .045); bip(palavra('notas', 2, 'código') + .12, 1319, .20, .045); denuncia = fala('notas', 3)['fim'] - .25; estalo(denuncia, .10, .04, .05); estalo(denuncia + .22, .12, .04, .05)
# ---------- Marte: o telefone toca antes da hora; depois, é a Checagem que liga, e a linha chama. "Nunca compramos": a falsa perde a cor, falha e se apaga
for k in range(2): e = eixo(.55); por(L, em['checagem']['inicio'] + .35 + k * .75, np.where(np.sin(2 * np.pi * 11 * e) > 0, np.sin(2 * np.pi * 1245 * e), np.sin(2 * np.pi * 1480 * e)) * rampa(e, .55, .01, .06) * .050); por(R, em['checagem']['inicio'] + .35 + k * .75, np.sin(2 * np.pi * 1245 * e) * rampa(e, .55, .01, .06) * .030)
chama = fala('verdade', 0)['fim'] + .10; abaixar(chama, negou, .70)
for k in range(2): bip(chama + k * .52, 425, .30, .060, .42)
baque(negou, .40); metal(negou, .12, 24, 3.0)
for k, a in enumerate((falsa - .55, falsa - .30, falsa)): estalo(a, .32 if k == 2 else .10, .05, .07)
baque(falsa + .02, .30)
# ---------- Júpiter: as pedras do cinturão batendo perto; as duas assinaturas; o dinheiro do fundo sai de Júpiter e passa pela nave (DIVIDE)
for a in em['mesa']['inicio'] + np.array([-.35, .05, .30, .72, 1.02, 1.35, 1.62, 2.1, 2.5]): baque(a, .16 + .14 * rng.random()); bip(a + .02, 180 + 160 * rng.random(), .05, .04, rng.random())
for quando in (palavra('preco', 0, 'Mesa'), palavra('preco', 0, 'Checagem')): baque(quando + .1, .16); bip(quando + .1, 1319, .12, .035)
brilho(divide, divide + 2.4, .034); passagem(divide + .7, 1.5, .55)
# a luz toca o telhado da fábrica (TOQUE), e as do galpão ligam em três levas: a chave geral estala, e o reator começa a zunir
subida(toque - .05); metal(toque, .15, 38, 4.5); abre_acorde(toque + .15, (62, 66, 69, 74, 78, 81), .035)
for k in range(3):
    e = eixo(.5); s = (sum(np.sin(2 * np.pi * f * e + f) for f in (173, 311, 742, 1290)) * np.exp(-e * 26) * .10 + ruido(e) * np.exp(-e * 90) * .09) * (1 - .18 * k); a = toque + .06 + k * .42; por(L, a, s * (1.0 - .25 * k)); por(R, a, s * (.5 + .25 * k)); baque(a, .34 - .07 * k)
d = em['fundo']['fim'] - toque - .5; e = eixo(d); dos_dois(toque + .1, (np.sin(2 * np.pi * 120 * e) + .5 * np.sin(2 * np.pi * 240 * e + 1)) * .010 * rampa(e, d, .3, .15))
# ---------- Saturno: a Checagem liga (LIGA), o celular do comprador vibra em cima da caixa, ele atende (RESPONDE), e a doca acende na mercadoria (CHEGOU). No dia noventa e um, é a Cobrança (COBRA), e ele também atende
def vibra(de, ate):
    for k in range(int((ate - de) * 3)):
        e = eixo(.21); a = de + k / 3; dos_dois(a, np.tanh(3 * np.sin(2 * np.pi * 158 * e)) * (.6 + .4 * np.sin(2 * np.pi * 27 * e)) * np.sin(np.pi * np.clip(e / .21, 0, 1)) ** .4 * .055, .8); bip(a + .02, 1175 if k % 2 else 1568, .16, .030, .42)
    bip(ate, 880, .07, .035, .42)
vibra(liga, responde); baque(chegou + .02, .20); bip(chegou + .02, 2100, .03, .05, .7); vibra(cobra, atende)
fita = fala('cobranca', 4); estalo(fita['t'] - .20, .06, .06); estalo(fita['fim'] + .03, .06, .07)  # a ligação gravada toca de novo: o botão desce e sobe
bip(palavra('entrega', 4, 'gravada'), 880, .10, .03); bip(palavra('entrega', 4, 'gravada') + .14, 1319, .22, .03)
# ---------- dia noventa: só o relógio. Uma luz é paga; a outra, não: a energia cai, e vem o alarme, no compasso do pisca (batidaDoAlerta). "É a maior": a pancada
def relogio(de, ate):
    for a in np.arange(de, ate, .5): bip(a, 2300, .014, .055, .45); bip(a + .012, 1500, .02, .03, .55)
relogio(em['atraso']['inicio'] + .2, vence - .1); relogio(fala('atraso', 0)['fim'] + .2, uma_paga - .3); relogio(fala('atraso', 1)['fim'] + .5, atraso - .15); abre_acorde(uma_paga + .02, (69, 74, 78), .035, 1.3); brilho(uma_paga, uma_paga + 1.8, .018)
def alarme(de, ate, g):
    for a in np.arange(np.ceil(de / .9) * .9, ate, .9): bip(a + .06, 622, .34, g, .35); bip(a + .06, 466, .34, g * .8, .65)
alarme(atraso - .05, em['cobranca']['inicio'], .050); alarme(em['cobranca']['inicio'], cobra - .5, .020); alarme(fala('cobranca', 6)['t'] - .4, em['cobranca']['fim'], .010)  # abaixa quando a voz volta a falar
e = eixo(1.3); dos_dois(atraso, np.sin(2 * np.pi * (210 * e - 62 * e ** 2)) * np.exp(-e * 2.4) * .10); baque(nossa + .02, .60); metal(nossa + .02, .20, 21, 4.2); subida(nossa, 1.0, .05)
# as provas caem na mesa, uma a uma
for q in next(c for c in rot if c['id'] == 'cobranca')['quadros'][-1]['itens']: baque(palavra('cobranca', q['n'], q['em']), .20)
# ---------- dia noventa e dois: o celular do comprador avisa que pagou (PAGOU), o dinheiro entra em Júpiter (NO_FUNDO) e, na nave, a venda vira dinheiro (PASSA)
brilho(sai - .1, no_fundo + .4, .034); bip(sai, 1319, .16, .06, .4); bip(sai + .13, 1760, .5, .06, .4); passagem(no_fundo - .9, 1.5, .5); baque(no_fundo, .34); subida(passa, 1.2, .09); baque(passa, .45); metal(passa, .17, 38, 4.5); brilho(passa, passa + 3.2, .026)
abre_acorde(passa + .02, (74, 78, 81, 86), .060, 2.2, .06, (.35, .1)); abre_acorde(no_fundo + .05, (62, 66, 69, 74, 78, 81), .035, 1.7, .07, (.75, -.1))
# ---------- o Sol nasce, atrás da Terra e, no fim, na fábrica: acorde aberto que cresce por baixo da fala; e a travessia feita
for a, dura, g in ((fala('prologo', 3)['t'], 6.5, .020), (dia + .1, 10.4, .052)):
    e = eixo(dura + .6); nasce = np.clip(e / 2.4, 0, 1) ** 2 * np.clip((dura + .6 - e) / 3.5, 0, 1) * g
    for n, m in enumerate((50, 57, 62, 66, 69, 74)): por(L, a - .6, nasce * np.sin(2 * np.pi * midi(m) * 1.0012 * e + n)); por(R, a - .6, nasce * np.sin(2 * np.pi * midi(m) * .9988 * e + n * 1.7))
subida(dia - .1, 1.7, .08); baque(dia - .1, .4); metal(dia - .1, .15, 38, 5.0); abre_acorde(dia + 1.9, (62, 66, 69, 74, 78), .05, 2.0, .09, (.3, .1))
brilho(em['livre']['inicio'], em['livre']['inicio'] + 3.0, .026)
# cada parte de um quadro acende com um toque bem baixo, que não abaixa com a voz: mais grave, no que está errado
for c in rot:
    for q in c.get('quadros', []):
        for i in q['itens'] + q.get('casos', []):
            e = eixo(.07); por(V, palavra(c['id'], i['n'], i['em']), np.sin(2 * np.pi * (330 if i.get('m') == 'nao' else 1568) * e) * np.sin(np.pi * np.clip(e / .07, 0, 1)) * (.022 if i.get('m') == 'nao' else .011))

# ---------- a mistura: a voz manda, e a trilha abaixa enquanto ela fala. Aos pedaços, para caber na memória
CAMA = .92; pedacos = [(i, min(i + 20 * SR, N)) for i in range(0, N, 20 * SR)]
def mistura(i, j):
    T = np.arange(i, j) / SR; duck = 1 - .86 * np.clip(np.interp(T, (np.arange(len(forca)) + .5) / 100, forca) / .045, 0, 1); fade = np.clip(T / 2.5, 0, 1) * np.clip((total - T) / 2.5, 0, 1)
    return np.tanh(np.stack([V[i:j] + L[i:j] * duck * CAMA, V[i:j] + R[i:j] * duck * CAMA], 1) * fade[:, None] * 1.05), duck
pico = max(np.abs(mistura(i, j)[0]).max() for i, j in pedacos); da_voz = da_cama = 0
with wave.open(SAIDA, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    for i, j in pedacos:
        m, duck = mistura(i, j); w.writeframes((m * .89 / pico * 32767).astype('<i2').tobytes()); falando = duck < .3
        da_voz += (V[i:j][falando].astype('f8') ** 2).sum(); da_cama += ((L[i:j] * duck * CAMA)[falando].astype('f8') ** 2).sum()
print('música sob a voz: %.1f dB' % (10 * np.log10(da_cama / da_voz)))
TEMPOS.write_text(json.dumps({'total': round(total, 2), 'capitulos': tempos}, ensure_ascii=False, indent=1) + '\n', 'utf8')
