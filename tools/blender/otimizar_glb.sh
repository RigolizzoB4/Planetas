#!/usr/bin/env bash
# Otimiza os GLB exportados do Blender para o site: geometria Meshopt + texturas WebP.
# Uso: otimizar_glb.sh <pasta_glb_do_blender> <pasta_saida> [pasta_modelos_NASA]
set -euo pipefail
ENTRADA="$1"; SAIDA="$2"; NASA="${3:-}"
cd "$(dirname "$0")"  # usa o glTF Transform instalado aqui (npm install)
mkdir -p "$SAIDA"
OPCOES=(--compress meshopt --texture-compress webp --simplify false --join false --flatten false --instance false --palette false)
for glb in "$ENTRADA"/*.glb; do
  nome="$(basename "$glb")"
  npx gltf-transform optimize "$glb" "$SAIDA/$nome" "${OPCOES[@]}" --texture-size 4096 >/dev/null
done
if [ -n "$NASA" ]; then
  # Sondas: modelos originais da NASA, só comprimidos (mesma malha, texturas em até 1024)
  npx gltf-transform optimize "$NASA/Parker Solar Probe/Parker Solar Probe.glb" "$SAIDA/parker.glb" "${OPCOES[@]}" --texture-size 1024 >/dev/null
  npx gltf-transform optimize "$NASA/Ocean Surface Topography Mission (OSTM Jason-2)/Ocean Surface Topography Mission (OSTM Jason-2).glb" "$SAIDA/jason2.glb" "${OPCOES[@]}" --texture-size 1024 >/dev/null
fi
ls -l "$SAIDA" | awk 'NR>1{printf "%8.0f KB  %s\n",$5/1024,$9; t+=$5} END{printf "%8.1f MB  total\n",t/1048576}'
