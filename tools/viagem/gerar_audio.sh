#!/bin/bash
# Uso: tools/viagem/gerar_audio.sh <pasta onde as falas prontas ficam guardadas> [python com omnivoice, torch, soundfile, numpy e scipy] [roteiro.json tempos.json pasta de saída]
# A voz é baixada na primeira vez (2,3 GB, de huggingface.co/edwixx/omnivoice-brpt-v15). Sem placa de vídeo, cada fala nova leva de 10 s a 1 min
# Saem duas trilhas iguais: trilha-leve.m4a, em Opus, e trilha.m4a, em AAC, para o navegador que não toca Opus
set -e
cd "$(dirname "$0")/../.."
T=$(mktemp -d); P="${2:-python3}"; SAI="${5:-frontend/public/viagem}"
"$P" tools/viagem/gerar_audio.py "$1" "$T/v.wav" ${3:+"$3" "$4"}
mkdir -p "$SAI"
# o volume é medido numa passada e acertado na outra, por igual do começo ao fim: numa só, ele subiria e desceria com a cena
M=$(ffmpeg -hide_banner -nostats -i "$T/v.wav" -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | "$P" -c "import sys,json; t=sys.stdin.read(); d=json.loads(t[t.rindex('{'):t.rindex('}')+1]); print(':'.join(f'measured_{a}={d[b]}' for a,b in (('I','input_i'),('TP','input_tp'),('LRA','input_lra'),('thresh','input_thresh')))+f\":offset={d['target_offset']}\")")
ffmpeg -v error -y -i "$T/v.wav" -af "loudnorm=I=-14:TP=-1.5:LRA=11:linear=true:$M" -ar 48000 -c:a pcm_s16le "$T/pronta.wav"
ffmpeg -v error -y -i "$T/pronta.wav" -c:a libopus -b:a 80k -vbr on -compression_level 10 -application audio -movflags +faststart -f mp4 "$SAI/trilha-leve.m4a"
ffmpeg -v error -y -i "$T/pronta.wav" -ar 44100 -c:a aac -b:a 112k -movflags +faststart "$SAI/trilha.m4a"
[ -n "$GUARDAR" ] && cp "$T/pronta.wav" "$GUARDAR"
rm -r "$T"
