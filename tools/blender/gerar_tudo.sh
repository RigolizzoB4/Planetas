#!/usr/bin/env bash
# Refaz tudo: texturas -> Blender (.blend + GLB) -> GLB otimizados dentro do site.
# Uso: ./gerar_tudo.sh <python_com_bpy> <pasta_NASA-3D-Resources> [pasta_de_trabalho]
# Caminhos absolutos. Antes da primeira vez: npm install (nesta pasta).
set -euo pipefail
PY="$1"; NASA="$2"; TRAB="${3:-/tmp/planetas-blender}"
AQUI="$(cd "$(dirname "$0")" && pwd)"
SITE="$AQUI/../../frontend/public"
"$PY" "$AQUI/prep_texturas.py" "$SITE/textures" "$NASA/Images and Textures" "$TRAB/tex" >/dev/null
rm -rf "$TRAB/blender" "$TRAB/web"
"$PY" "$AQUI/montar_sistema_solar.py" "$TRAB/tex" "$TRAB/blender" >/dev/null
"$AQUI/otimizar_glb.sh" "$TRAB/blender/glb" "$TRAB/web" "$NASA/3D Models" >/dev/null
(cd "$AQUI" && node recomprimir_alfa.mjs "$TRAB/web" "$TRAB/tex")
mkdir -p "$SITE/models/corpos" && cp "$TRAB/web"/*.glb "$SITE/models/corpos/"
ls -l "$SITE/models/corpos" | awk 'NR>1{t+=$5} END{printf "%d GLB, %.1f MB no total\n",NR-1,t/1048576}'
echo "Arquivo do Blender: $TRAB/blender/sistema_solar_b4.blend"
