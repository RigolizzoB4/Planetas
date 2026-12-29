# volume <entrada.wav> <saída> <LUFS> <python>: o mesmo volume do começo ao fim, porque subir e descer com a cena apagaria a diferença entre elas. Os picos ficam 2 dB abaixo do teto: a compressão os estica
volume() {
  local g=0 v
  for v in 1 2 3; do
    ffmpeg -v error -y -i "$1" -af "volume=${g}dB,aresample=192000,alimiter=limit=0.79:attack=4:release=60:level=false,aresample=48000" -c:a pcm_s16le -f wav "$2"
    g=$("$4" -c "print(round($g + $3 - ($(ffmpeg -hide_banner -nostats -f wav -i "$2" -af ebur128 -f null - 2>&1 | awk '/^ *I:/ {v=$2} END {print v}')), 2))")
  done
}
