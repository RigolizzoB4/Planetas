"""As vozes da viagem, feitas com o OmniVoice BR-PT (edwixx/omnivoice-brpt-v15, licença Apache 2.0), treinado só com português do Brasil.
É grátis e, depois de baixado, roda sem internet. As vozes foram criadas pelo modelo, sem copiar ninguém: vozes/dora.flac é a amostra
aprovada, no ritmo do filme, e tudo o que a Dora diz sai com o timbre dela. Um segundo modelo (wav2vec2 em português, Apache 2.0) acha, no
som, o instante de cada palavra. O que já foi gravado fica guardado: mudar uma frase do roteiro só refaz o capítulo dela."""
import hashlib, json, re, warnings
from difflib import SequenceMatcher
from functools import lru_cache
from pathlib import Path
import numpy as np, soundfile as sf
MODELO, ALINHADOR, SR, SEMENTE = 'edwixx/omnivoice-brpt-v15', 'jonatasgrosman/wav2vec2-large-xlsr-53-portuguese', 24000, 7
AMOSTRA = Path(__file__).resolve().parent / 'vozes/dora.flac'
DIZ = ('Boas-vindas a bordo, comandante. Eu sou a Dora, a voz da Aurora sete. Nossa missão é trazer o dinheiro dessa luz até sexta. '
       'Há mais de vinte e cinco anos, o Grupo Bê Quatro faz essa travessia.')
# Quem fala pelo telefone: o comprador; a voz falsa, que se passa por outro; a empresa verdadeira; e o dono da fábrica
QUEM = {'dora': dict(speed=.97), 'comprador': dict(instruct='male, middle-aged, low pitch', speed=.9), 'falso': dict(instruct='male, young adult, high pitch', speed=1.06),
        'empresa': dict(instruct='female, middle-aged, low pitch', speed=.95), 'fabrica': dict(instruct='male, elderly, moderate pitch', speed=.93)}
# Como a voz deve dizer o que se lê de outro jeito, palavra por palavra
FALADO = {'B4': 'bê quatro', 'FX': 'éfe xis', 'FIDC': 'éfe, í, dê, cê', 'NP': 'êne pê', '7': 'sete', 'XML': 'xis ême éle', 'PDF': 'pê dê éfe', 'SEFAZ': 'sefáz', 'CNPJ': 'cê êne pê jóta', 'CPF': 'cê pê éfe',
          'CVM': 'cê vê ême', 'RH': 'érre agá', 'RI': 'érre í', 'PDD': 'pê dê dê', 'CEO': 'ci i ôu', '175': 'cento e setenta e cinco', '2026': 'dois mil e vinte e seis', 'WhatsApp': 'uótisápi', 'Score': 'iscór', 'checklist': 'chéclist',
          'factoring': 'féctorin', 'compliance': 'complaiance', 'mail': 'meil', 'mails': 'meils'}
dizer = lambda texto: [re.sub(r'\w+', lambda w: FALADO.get(w[0], w[0]), p).replace('E-meil', 'Iméil').replace('e-meil', 'iméil') for p in texto.split()]

def tomadas(falas, quem, maximo=46):
    """Em quantas vezes a voz da Dora é gravada: até umas 46 palavras de cada uma, para o tom não cansar. quem: {"n": voz}, as falas que são de outra pessoa."""
    grupos, conta = [], 0
    for n in (n for n in range(len(falas)) if str(n) not in quem):
        k = len(falas[n].split())
        if not grupos or conta + k > maximo: grupos.append([]); conta = 0
        grupos[-1].append(n); conta += k
    return grupos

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
        torch.manual_seed(semente); jeito = QUEM[quem] if quem != 'dora' else {**QUEM[quem], 'voice_clone_prompt': timbre}
        return np.asarray(m.generate(text=texto, language='pt', postprocess_output=False, **jeito)[0], 'f4')
    return dizer

def _limpar(x):  # abaixo de 60 Hz não há voz; e às vezes sai um estalo curto, solto, antes ou depois da fala
    f = np.fft.rfft(x); f[:int(60 * len(x) / SR)] = 0; x = np.fft.irfft(f, len(x)); P = SR // 100
    sons = np.flatnonzero(np.sqrt((x[:len(x) // P * P].reshape(-1, P) ** 2).mean(1)) > .018); sons = np.split(sons, np.flatnonzero(np.diff(sons) > 11) + 1)
    while len(sons) > 1 and len(sons[0]) <= 7: sons.pop(0)
    while len(sons) > 1 and len(sons[-1]) <= 7: sons.pop()
    return x[max(0, sons[0][0] - 3) * P:(sons[-1][-1] + 12) * P].astype('f4')

@lru_cache(maxsize=1)
def _ouvido():
    import torch; from transformers import Wav2Vec2ForCTC
    m = Wav2Vec2ForCTC.from_pretrained(ALINHADOR).eval(); letras = json.loads(Path(__import__('huggingface_hub').hf_hub_download(ALINHADOR, 'vocab.json')).read_text('utf8'))
    def ouvir(x):
        from scipy.signal import resample_poly
        y = resample_poly(x, 2, 3).astype('f4'); y = (y - y.mean()) / (y.std() + 1e-7)
        with torch.no_grad(): return torch.log_softmax(m(torch.from_numpy(y)[None]).logits[0], -1).numpy()
    return ouvir, letras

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
    # às vezes a voz engole a primeira ou a última palavra da tomada. As letras que o alinhador ouviu ali dizem se ela saiu inteira
    ouvidas, nomes = P.argmax(1), {n: c for c, n in letras.items()}
    for k in {0, len(palavras) - 1}:
        i, f = (int(q / passo) + m for q, m in zip(onde[k], (-2, 6))); trecho = ouvidas[max(i, 0):f]; quer = re.sub('[^a-zà-ü]', '', palavras[k].lower()); soou = ''.join(nomes[int(n)] for j, n in enumerate(trecho) if n and (j == 0 or n != trecho[j - 1])).strip('|'); igual_ao_ouvido = lambda t: t.replace('ss', 's').replace('ç', 's')
        if len(quer) > 3 and sum(q.size for q in SequenceMatcher(None, igual_ao_ouvido(quer), igual_ao_ouvido(soou), autojunk=False).get_matching_blocks()) < .67 * len(igual_ao_ouvido(quer)): print(f'  CONFIRA: "{palavras[k]}" saiu como "{soou}" em "{" ".join(palavras)[:50]}…". Se faltar som, ponha a fala em refeitas, no roteiro.json', flush=True)
    return [[round(a, 3), round(b, 3)] for a, b in onde]

def falar(quem, palavras, guarda, semente=SEMENTE):
    """O som (24 kHz) de uma fala inteira e o [começo, fim] de cada palavra. Frase curta, dita sozinha, sai apressada e com entonação de lista: vai o capítulo de uma vez."""
    chave = hashlib.sha1(repr((MODELO, quem, sorted(QUEM[quem].items()), palavras, semente, AMOSTRA.read_bytes() if quem == 'dora' else b'')).encode()).hexdigest()[:16]
    som, tempos = Path(guarda) / f'{chave}.flac', Path(guarda) / f'{chave}.json'
    if not som.exists(): x = _motor()(quem, ' '.join(palavras), semente); som.parent.mkdir(parents=True, exist_ok=True); sf.write(som, x, SR, subtype='PCM_16')
    x = _limpar(sf.read(som, dtype='float32')[0])
    if not tempos.exists(): tempos.write_text(json.dumps(_alinhar(x, palavras))); print(f'  {quem}: {" ".join(palavras)[:60]} ({len(x) / SR:.1f} s)', flush=True)
    return x, json.loads(tempos.read_text())
