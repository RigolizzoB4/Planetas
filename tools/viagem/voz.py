"""As vozes da viagem, feitas com o OmniVoice BR-PT (edwixx/omnivoice-brpt-v15), treinado com português do Brasil. É grátis e, depois de baixado, roda sem internet.
LICENÇA: o modelo foi publicado como Apache 2.0 em 28/05/2026, sobre o OmniVoice (k2-fsa/OmniVoice). Em 03/07/2026 os autores do OmniVoice passaram a declarar os pesos
dele como CC-BY-NC, sem uso comercial. Enquanto isso não se resolve, estas vozes são para uso interno: antes de publicar para clientes, confirme com os autores ou troque a voz.
As vozes foram criadas pelo modelo, sem copiar ninguém. A da Dora é a "voz 1", a narradora do BaixaB4, no tom de um mestre de cerimônias: vozes/cerimonia.flac é a amostra, e
tudo o que ela diz sai com o timbre dela. Um segundo modelo (wav2vec2 em português, Apache 2.0) acha, no som, o instante de cada palavra, e acusa a que saiu errada. E o S do fim
da sílaba é medido: chiado, como em Portugal, a tomada é refeita. Cada fala fica guardada sozinha: mudar uma só refaz a dela."""
import hashlib, json, re, unicodedata, warnings
from functools import lru_cache
from pathlib import Path
import numpy as np, soundfile as sf
MODELO, ALINHADOR, SR, SEMENTE = 'edwixx/omnivoice-brpt-v15', 'jonatasgrosman/wav2vec2-large-xlsr-53-portuguese', 24000, 7
AMOSTRA = Path(__file__).resolve().parent / 'vozes/cerimonia.flac'
DIZ = ('Senhoras e senhores, boas-vindas a bordo da Aurora sete. Hoje, vamos acompanhar uma venda, do primeiro contato até o pagamento. '
       'Há mais de dez anos, o Grupo Bê Quatro faz essa travessia.')
# Quem fala pelo telefone: o comprador; a voz falsa, que se passa por outro; a empresa verdadeira; e o dono da fábrica
# ritmo: sílabas por segundo, o de quem apresenta uma cerimônia. Solta, ela fala a quase 7, e come as vogais que se encontram ("para ele" vira "pra ele")
QUEM = {'dora': dict(ritmo=5.6), 'comprador': dict(instruct='male, middle-aged, low pitch', speed=.9), 'falso': dict(instruct='male, young adult, high pitch', speed=1.06),
        'empresa': dict(instruct='female, middle-aged, low pitch', speed=.95), 'fabrica': dict(instruct='male, elderly, moderate pitch', speed=.93)}
# Como a voz deve dizer o que se lê de outro jeito, palavra por palavra
FALADO = {'B4': 'bê quatro', 'FX': 'éfe xis', 'FIDC': 'fidíqui', 'FIDCs': 'fidíquis', 'NP': 'êne pê', '7': 'sete', 'XML': 'xis ême éle', 'PDF': 'pê dê éfe', 'SEFAZ': 'sefáz', 'CNPJ': 'cê êne pê jóta', 'CPF': 'cê pê éfe',
          'CVM': 'cê vê ême', 'RH': 'érre agá', 'RI': 'érre í', 'PDD': 'pê dê dê', 'CEO': 'siiôu', '100': 'um zero zero', '175': 'cento e setenta e cinco', '2026': 'dois mil e vinte e seis', 'WhatsApp': 'uótisápi', 'Score': 'iscór', 'checklist': 'chéclist',
          'factoring': 'féctorin', 'tranche': 'tranxe', 'coobrigação': 'co-obrigação', 'cessão': 'sessão', 'Diretoria': 'Diretoría', 'compliance': 'complaiance', 'Compliance': 'Complaiance', 'mail': 'meil', 'mails': 'meils',
          'Kanastra': 'Canástra', 'Limine': 'Límine', 'Menestys': 'Menéstis', 'Trust': 'trâst', 'Credit': 'crédit', 'Partners': 'pártners'}
dizer = lambda texto: [re.sub(r'\w+', lambda w: FALADO.get(w[0], w[0]), p).replace('E-meil', 'Iméio').replace('e-meil', 'iméio') for p in texto.split()]

def tomadas(falas, quem, maximo=46):
    """Em quantas vezes a voz da Dora é gravada: até umas 46 palavras de cada uma, para o tom não cansar. quem: {"n": voz}, as falas que são de outra pessoa."""
    grupos, conta = [], 0
    for n in (n for n in range(len(falas)) if str(n) not in quem):
        k = len(falas[n].split())
        if not grupos or conta + k > maximo: grupos.append([]); conta = 0
        grupos[-1].append(n); conta += k
    return grupos

def dura(texto):
    """Em quantos segundos a Dora diz o texto: as sílabas, no ritmo dela, e as pausas da pontuação."""
    return .3 + len(re.findall('[aeiouáéíóúâêôãõàü]+', texto.lower())) / QUEM['dora']['ritmo'] + .45 * len(re.findall(r'[.?!:](?= )', texto)) + .18 * texto.count(',')

@lru_cache(maxsize=1)
def _motor():
    warnings.filterwarnings('ignore'); import torch; from omnivoice import OmniVoice
    placa = torch.cuda.is_available(); leve = torch.float16 if placa else torch.bfloat16 if torch.ops.mkldnn._is_mkldnn_bf16_supported() else torch.float32
    m = OmniVoice.from_pretrained(MODELO, device_map='cuda' if placa else 'cpu', dtype=leve); calcular = m.forward
    # O modelo calcula juntas uma passada longa e uma curta, completada com vazio. Pular o vazio dá o mesmo som na metade do tempo
    def passada(input_ids, audio_mask, attention_mask):
        partes = [calcular(input_ids=input_ids[i:i + 1, :, :n], audio_mask=audio_mask[i:i + 1, :n], attention_mask=attention_mask[i:i + 1, :, :n, :n])
                  for i, n in enumerate(attention_mask[:, 0, 0].sum(-1).tolist())]
        inteira = partes[0]; todas = inteira.logits.new_zeros(len(partes), inteira.logits.shape[1], input_ids.shape[2], inteira.logits.shape[3])
        for i, p in enumerate(partes): todas[i, :, :p.logits.shape[2]] = p.logits[0]
        inteira.logits = todas; return inteira
    m.forward = passada; onda, taxa = sf.read(AMOSTRA, dtype='float32')
    timbre = m.create_voice_clone_prompt(ref_audio=(torch.from_numpy(onda)[None], taxa), ref_text=DIZ)
    def dizer(quem, texto, semente):  # sem o acabamento do modelo, que encurtaria as pausas
        torch.manual_seed(semente); jeito = QUEM[quem] if quem != 'dora' else {'duration': dura(texto), 'voice_clone_prompt': timbre}
        return np.asarray(m.generate(text=texto, language='pt', postprocess_output=False, **jeito)[0], 'f4')
    return dizer

def _limpar(x):  # abaixo de 60 Hz não há voz; e às vezes sai um estalo curto, solto, antes ou depois da fala
    f = np.fft.rfft(x); f[:int(60 * len(x) / SR)] = 0; x = np.fft.irfft(f, len(x)); P = SR // 100; forca = np.sqrt((x[:len(x) // P * P].reshape(-1, P) ** 2).mean(1))
    sons = np.flatnonzero(forca > .018); sons = np.split(sons, np.flatnonzero(np.diff(sons) > 11) + 1)
    while len(sons) > 1 and len(sons[0]) <= 7: sons.pop(0)
    while len(sons) > 1 and len(sons[-1]) <= 7: sons.pop()
    i, f = sons[0][0], sons[-1][-1]; perto = np.flatnonzero(forca > .002)  # a última sílaba é fraca ("travessia", "fábrica"): o corte espera ela acabar
    return x[max(perto[perto >= i - 20].min(initial=i) - 3, 0) * P:(perto[perto <= f + 45].max(initial=f) + 6) * P].astype('f4')

@lru_cache(maxsize=1)
def _ouvido():
    import torch; from transformers import Wav2Vec2ForCTC
    m = Wav2Vec2ForCTC.from_pretrained(ALINHADOR, dtype=torch.bfloat16 if torch.ops.mkldnn._is_mkldnn_bf16_supported() else torch.float32).eval(); letras = json.loads(Path(__import__('huggingface_hub').hf_hub_download(ALINHADOR, 'vocab.json')).read_text('utf8'))
    def ouvir(x):
        from scipy.signal import resample_poly
        y = resample_poly(x, 2, 3).astype('f4'); y = (y - y.mean()) / (y.std() + 1e-7)
        with torch.no_grad(): return torch.log_softmax(m(torch.from_numpy(y)[None].to(m.dtype)).logits[0].float(), -1).numpy()
    return ouvir, letras

def soa(palavra):
    """A palavra como se ouve: letras diferentes com o mesmo som viram uma só. É o que deixa comparar o que o alinhador escreveu com o que o roteiro pede."""
    w = re.sub('[^a-zà-ü]', '', palavra.lower()).replace('ph', 'f').replace('y', 'i').replace('w', 'u'); V = 'aeiouáéíóúâêôãõà'
    for de, para in ((f'(?<=[{V}])s(?=[{V}h])', 'z'), ('sc(?=[eiéíê])|ss|ç|x?c(?=[eiéíê])', 's'), ('[cs]h', 'x'), ('g(?=[eiéíê])', 'j'), ('gu(?=[eiéíê])', 'g'), ('qu(?=[eiéíê])', 'k'), ('qu', 'ku'), ('[qc]', 'k'), ('nh', 'N'), ('lh', 'L'), ('h', ''),
                     ('(ão|am)$', 'ãu'), (f'l(?![{V}])', 'u'), (f'[mn](?![{V}])', 'n'), ('z$', 's'), ('e(?=s?$)', 'i'), ('o(?=s?$)', 'u'), ('ei', 'e'), ('ou', 'o')): w = re.sub(de, para, w)
    return re.sub(r'(.)\1', r'\1', ''.join(c for c in unicodedata.normalize('NFD', w) if not unicodedata.combining(c)))
def _longe(a, b):
    """Quantos sons separam duas palavras, já escritas como soam."""
    p = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        n = [i]
        for j, y in enumerate(b, 1): n.append(min(p[j] + 1, n[-1] + 1, p[j - 1] + (0 if x == y else .4 if {x, y} in ({'e', 'i'}, {'o', 'u'}, {'x', 's'}, {'x', 'z'}, {'s', 'z'}, {'x', 'k'}) else 1)))
        p = n
    return p[-1]
def _erro(quer, ouviu):
    """Quantos sons separam a palavra do que se ouviu na janela dela, que às vezes pega uma letra das vizinhas. De 1 em diante, vale conferir."""
    q, o = soa(quer), soa(ouviu); return min(_longe(q, o[i:j]) for i in range(min(3, len(o)) + 1) for j in range(max(len(o) - 2, i), len(o) + 1)) if q else 0

def _alinhar(x, palavras):
    """[começo, fim] de cada palavra, em segundos: o caminho mais provável das letras do texto pelo som (Viterbi, com um vazio entre elas)."""
    ouvir, letras = _ouvido(); P = ouvir(x); passo = len(x) / SR / len(P); fila, de_quem = [0], [-1]
    for k, w in enumerate(palavras):
        for c in ('|' if k else '') + re.sub('[^a-zà-ü]', '', w.lower()): fila += [letras[c], 0]; de_quem += [k if c != '|' else -1, -1]
    S = len(fila); nota = np.full(S, -np.inf); nota[:2] = P[0, fila[:2]]; volta = np.zeros((len(P), S), 'i1'); fila = np.array(fila)
    igual = np.r_[True, True, fila[2:] == fila[:-2]] | (fila == 0)  # de uma letra para a mesma, só passando pelo vazio
    for t in range(1, len(P)):
        vem = np.stack([nota, np.r_[-np.inf, nota[:-1]], np.where(igual, -np.inf, np.r_[-np.inf, -np.inf, nota[:-2]])]); volta[t] = vem.argmax(0); nota = vem.max(0) + P[t, fila]
    s = S - 1 if nota[-1] > nota[-2] else S - 2; onde = [None] * len(palavras)
    for t in range(len(P) - 1, -1, -1):
        k = de_quem[s]
        if k >= 0: onde[k] = [t * passo, (onde[k] or [0, (t + 1) * passo])[1]]
        s -= int(volta[t, s])
    # a voz às vezes troca ou engole uma palavra: o que o alinhador ouviu em cada uma, sem o texto na frente, diz se ela saiu inteira
    ouvidas, nomes = P.argmax(1), {n: c for c, n in letras.items()}
    for k, (a, b) in enumerate(onde):
        i, f = int(((onde[k - 1][1] + a) / 2 if k else max(a - .08, 0)) / passo), int(((b + onde[k + 1][0]) / 2 if k + 1 < len(onde) else b + .12) / passo) + 1
        soou = ''.join(nomes[int(n)] for j, n in enumerate(ouvidas[i:f]) if n and (j == 0 or n != ouvidas[i + j - 1])).replace('|', ' ').strip()
        if _erro(palavras[k], soou) >= 1: print(f'  CONFIRA: "{palavras[k]}" saiu como "{soou}" em "{" ".join(palavras[max(k - 3, 0):k + 3])}". Se estiver errada, grave a fala com outra semente ou mude a escrita em FALADO', flush=True)
    return [[round(a, 3), round(b, 3)] for a, b in onde]

_pedida = lambda ouvida, palavras: min(palavras, key=lambda w: _longe(soa(w), soa(ouvida)))  # a palavra do texto que mais se parece com a ouvida
def chiado(x, palavras=()):
    """Os "s" de fim de sílaba que saíram chiados, como em Portugal ou no Rio, e quantos foram medidos: [(onde, dB), ...], total. No [s] a força está acima de 5 kHz; no chiado, entre 2 e 4,5.
    Só antes de pausa ou de consoante surda: antes de vogal, ou de "de", todo mundo o vibra; e o "tch" de "existe" puxa o dele. palavras: o que devia ser dito; "tranche" acaba chiando mesmo."""
    ouvir, letras = _ouvido(); nomes, ids = {n: c for c, n in letras.items()}, ouvir(x).argmax(1); passo = len(x) / SR / len(ids); f = np.fft.rfftfreq(2048, 1 / SR); ruins, total = [], 0
    ditas = [(nomes[int(i)], (k + .5) * passo) for k, i in enumerate(ids) if i and (k == 0 or i != ids[k - 1])]
    for k, (letra, quando) in enumerate(ditas):
        seguem = [q for q in ditas[k + 1:k + 3] if q[1] - quando < .28]; depois = ''.join(c for c, _ in seguem) or '|'  # mais longe que isso, há uma pausa
        if letra not in 'sz' or k == 0 or ditas[k - 1][0] == '|' or not re.match(r'\|?([pckqf]|t($|[^eiéíê]))|\|?$', depois): continue
        if palavras and not re.search('[sz]', _pedida(''.join(c for c, _ in ditas[:k + 1]).split('|')[-1], palavras)): continue
        melhor = None
        for d in np.arange(-.07, .071, .01):  # o quadro mais chiante em volta dela, sem voz por baixo
            i = max(int((quando + d - .0125) * SR), 0); q = x[i:i + int(.025 * SR)]
            if len(q) < int(.024 * SR): continue
            P = np.abs(np.fft.rfft(q * np.hanning(len(q)), 2048)) ** 2; alto = P[f > 2000].sum()
            if alto > 3 * P[(f > 100) & (f < 1000)].sum() and (melhor is None or alto > melhor[0]): melhor = alto, 10 * np.log10(P[f > 5000].sum() / P[(f > 2000) & (f < 4500)].sum())
        if melhor: total += 1; melhor[1] < 2 and ruins.append((''.join(c for c, _ in ditas[max(k - 8, 0):k + 3]).replace('|', ' '), round(float(melhor[1]), 1)))
    return ruins, total

def _tomada(quem, palavras, guarda, semente):
    """O som (24 kHz) de uma tomada inteira e o [começo, fim] de cada palavra."""
    chave = hashlib.sha1(repr((MODELO, quem, sorted(QUEM[quem].items()), palavras, semente, AMOSTRA.read_bytes() if quem == 'dora' else b'')).encode()).hexdigest()[:16]
    som, tempos = Path(guarda) / f'{chave}.flac', Path(guarda) / f'{chave}.palavras.json'
    if not som.exists():
        melhor = None
        for vez in range(4):  # a de menos chiado; sem nenhum, a primeira
            x = _motor()(quem, ' '.join(palavras), semente + 14 * vez); ruins, medidos = chiado(_limpar(x), palavras); melhor = min(melhor or (len(ruins), x), (len(ruins), x), key=lambda q: q[0])
            if not ruins: break
            print(f'  chiado em {len(ruins)} de {medidos}: {ruins}', flush=True)
        som.parent.mkdir(parents=True, exist_ok=True); sf.write(som, melhor[1], SR, subtype='PCM_16')
    x = _limpar(sf.read(som, dtype='float32')[0])
    if not tempos.exists(): tempos.write_text(json.dumps(_alinhar(x, palavras))); print(f'  {quem}: {" ".join(palavras)[:60]} ({len(x) / SR:.1f} s)', flush=True)
    return x, json.loads(tempos.read_text())

def silencio(x, a, b):  # o maior trecho quieto entre os instantes a e b, em segundos: [começo, fim]
    P = SR // 200; i, f = int(a * 200), max(int(b * 200), int(a * 200) + 1); forca = np.sqrt([(x[k * P:(k + 1) * P] ** 2).mean() for k in range(i, f)])
    bordas = np.flatnonzero(np.diff(np.r_[1, forca > .004, 1])); trechos = list(zip(bordas[::2], bordas[1::2])); trechos = max(trechos, key=lambda q: q[1] - q[0], default=None)
    return [(i + q) / 200 for q in trechos] if trechos else [(a + b) / 2] * 2

def falar(quem, falas, guarda, semente=SEMENTE):
    """falas: as palavras de cada uma, como são ditas. De cada uma volta o som (24 kHz) e o [começo, fim] de cada palavra. Frase curta, dita sozinha, sai apressada e com entonação
    de lista: por isso as que faltam são ditas juntas, numa tomada só, e separadas no silêncio. Mas cada fala fica guardada sozinha, para trocar uma sem mexer nas outras: apague o arquivo dela."""
    timbre = (hashlib.sha1(AMOSTRA.read_bytes()).hexdigest(), QUEM[quem]['ritmo']) if quem == 'dora' else ()
    onde = [Path(guarda) / 'falas' / hashlib.sha1(repr((MODELO, quem, d, *timbre)).encode()).hexdigest()[:16] for d in falas]
    if not all(p.with_suffix('.flac').exists() for p in onde):
        x, tempos = _tomada(quem, sum(falas, []), guarda, semente); n = 0; onde[0].parent.mkdir(parents=True, exist_ok=True)
        pausa = lambda k: [0, tempos[0][0]] if k == 0 else [tempos[-1][1], len(x) / SR] if k == len(tempos) else silencio(x, tempos[k - 1][1], tempos[k][0])  # a que vem antes da palavra k
        for d, p in zip(falas, onde):
            (a0, a1), (b0, b1) = pausa(n), pausa(n + len(d)); de, ate = max(a1 - .06, (a0 + a1) / 2), min(b0 + .14, (b0 + b1) / 2) if n + len(d) < len(tempos) else b1
            y = x[int(de * SR):int(ate * SR)].astype('f8'); m = min(240, len(y) // 4); y[:m] *= np.linspace(0, 1, m); y[-m:] *= np.linspace(1, 0, m)
            if not p.with_suffix('.flac').exists(): p.with_suffix('.json').write_text(json.dumps([[round(a - de, 3), round(b - de, 3)] for a, b in tempos[n:n + len(d)]])); sf.write(p.with_suffix('.flac'), y, SR, subtype='PCM_16')
            n += len(d)
    return [(sf.read(p.with_suffix('.flac'), dtype='float32')[0], json.loads(p.with_suffix('.json').read_text())) for p in onde]

if __name__ == '__main__':  # python voz.py: o conferidor não pode acusar o que soa igual, nem deixar passar o que não soa
    assert all(_erro(a, b) < 1 for a, b in (('missão', 'mição'), ('sexta.', 'cexta'), ('vazio', 'vasio'), ('bê quatro', 'be quatro'), ('honra', 'onra')))
    assert all(_erro(a, b) >= 1 for a, b in (('liga', 'viga'), ('barrada', 'varrada'), ('travessia.', 'travessi'), ('Mercúrio.', '')))
    assert _pedida('trans', ('três', 'os', 'tranxe.')) == 'tranxe.'  # "tranche" chia mesmo: chiado não a acusa
    assert dizer('O FIDC e os e-mails: código 100.') == ['O', 'fidíqui', 'e', 'os', 'iméios:', 'código', 'um zero zero.']; print('ok')
