#!/bin/bash
# Uso: tools/viagem/gerar_audio.sh <pasta onde as falas prontas ficam guardadas> [python com omnivoice, torch, soundfile, numpy e scipy] [roteiro.json tempos.json pasta de saída]
# A voz é baixada na primeira vez (2,3 GB, de huggingface.co/edwixx/omnivoice-brpt-v15). Sem placa de vídeo, cada fala nova leva de 1 a 3 min
# Sai a trilha do site, na linha do tempo de tempos.json, em dois arquivos iguais: trilha-leve.m4a, em Opus, e trilha.m4a, em AAC, para o navegador que não toca Opus.
# Com GUARDAR=<pasta>, saem também um som por programa, começando em zero, para casar com os vídeos: historia.m4a, marte.m4a...
set -e
cd "$(dirname "$0")/../.."
T=$(mktemp -d); P="${2:-python3}"; SAI="${5:-frontend/public/viagem}"
"$P" tools/viagem/gerar_audio.py "$1" "$T" ${3:+"$3" "$4"}
mkdir -p "$SAI"
. tools/viagem/volume.sh; mkdir -p "$T/prontas"
for w in "$T"/*.wav; do volume "$w" "$T/prontas/$(basename "$w")" -14 "$P"; done
# cada capítulo da linha do tempo é um pedaço do som do programa dele. Nas emendas que não se seguem, 5 ms de entrada e de saída, para não estalar
"$P" - "$T" <<'PY'
import json, sys, numpy as np, soundfile as sf
T = sys.argv[1]; sons, partes, antes = {}, [], None
for nome, de, ate in json.load(open(f'{T}/cortes.json')):
    if nome not in sons: sons[nome] = sf.read(f'{T}/prontas/{nome}.wav', dtype='float32')[0]
    x = sons[nome][round(de * 48000):round(ate * 48000)].copy(); x = np.pad(x, ((0, round(ate * 48000) - round(de * 48000) - len(x)), (0, 0))); r = np.linspace(0, 1, 240)[:, None]
    if antes != (nome, de): x[:240] *= r; partes and partes[-1].__setitem__(slice(-240, None), partes[-1][-240:] * r[::-1])
    partes.append(x); antes = (nome, ate)
sf.write(f'{T}/pronta.wav', np.concatenate(partes), 48000, subtype='PCM_16')
PY
leve() { ffmpeg -v error -y -i "$1" -c:a libopus -b:a 80k -vbr on -compression_level 10 -application audio -movflags +faststart -f mp4 "$2"; }
comum() { ffmpeg -v error -y -i "$1" -ar 44100 -c:a aac -b:a "${3:-112k}" -movflags +faststart "$2"; }
leve "$T/pronta.wav" "$SAI/trilha-leve.m4a"; comum "$T/pronta.wav" "$SAI/trilha.m4a"
if [ -n "$GUARDAR" ]; then mkdir -p "$GUARDAR"; for w in "$T"/prontas/*.wav; do comum "$w" "$GUARDAR/$(basename "$w" .wav).m4a" 160k; done; cp "$T/cortes.json" "$GUARDAR"; fi
rm -r "$T"
