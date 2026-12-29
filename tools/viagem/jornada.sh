#!/bin/bash
# Uso: tools/viagem/jornada.sh <pasta onde as falas prontas ficam guardadas> <python com omnivoice...> <falas.json: [{"id": "sun", "fala": ["frase", ...]}, ...]> [pasta de saída]
# O som da jornada de rolagem: a voz da Dora em cada parada (<id>.m4a), sozinha e no volume do filme, e trilha.m4a, o laço de 52 s da música, que começa e acaba em silêncio
set -e
cd "$(dirname "$0")/../.."
T=$(mktemp -d); P="$2"; SAI="${4:-frontend/public/viagem/jornada}"; mkdir -p "$SAI"
"$P" - "$3" "$T/roteiro.json" <<'PY'
import json, sys
json.dump({'capitulos': [{'id': p['id'], 'episodio': p['id'].lower(), 'aula': 1, 'corpo': 'Sun', 'falas': [' '.join(p['fala'])], 'pausas': [], 'respiro': .15, 'fim': .15, 'entre': {'0': .45}} for p in json.load(open(sys.argv[1]))]}, open(sys.argv[2], 'w'))
PY
SO_VOZ=1 "$P" tools/viagem/gerar_audio.py "$1" "$T" "$T/roteiro.json" "$T/tempos.json"
"$P" tools/viagem/gerar_audio.py "$1" "$T" "$T/roteiro.json" "$T/tempos.json" trilha
. tools/viagem/volume.sh
for w in "$T"/*.wav; do n=$(basename "$w" .wav); [ "$n" = trilha ] && L=-20 || L=-14; volume "$w" "$T/$n.pronta" $L "$P"; ffmpeg -v error -y -f wav -i "$T/$n.pronta" -ar 44100 -c:a aac -b:a 128k -movflags +faststart "$SAI/$n.m4a"; done
rm -r "$T"
