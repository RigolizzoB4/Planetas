#!/bin/bash
# Uso: tools/viagem/gerar_audio.sh <pasta onde as falas prontas ficam guardadas> [python com omnivoice, torch, soundfile, numpy e scipy]
# A voz é baixada na primeira vez (2,3 GB, de huggingface.co/edwixx/omnivoice-brpt-v15). Sem placa de vídeo, cada fala nova leva de 10 s a 1 min
set -e
cd "$(dirname "$0")/../.."
T=$(mktemp -d); "${2:-python3}" tools/viagem/gerar_audio.py "$1" "$T/v.wav"
mkdir -p frontend/public/viagem
ffmpeg -v error -y -i "$T/v.wav" -af loudnorm=I=-14:TP=-1.5:LRA=10 -ar 44100 -c:a aac -b:a 112k -movflags +faststart frontend/public/viagem/trilha.m4a
rm -r "$T"
