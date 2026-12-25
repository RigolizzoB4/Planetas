#!/bin/bash
# Leva para o site o que cabine.py e escotilha.py geraram: malha com Meshopt, luzes em WebP (raiz da luz, sem ruído) e luzes do painel.
# uso: tools/viagem/cabine_web.sh <pasta do cabine.py> <python com numpy e opencv>
set -e
DESTINO="$(cd "$(dirname "$0")/../.." && pwd)/frontend/public/viagem"; mkdir -p "$DESTINO"
for peca in cabine escotilha; do
npx --yes @gltf-transform/cli@4 optimize "$1/${peca}_bruta.glb" "$DESTINO/$peca.glb" --compress meshopt --join false --flatten false --simplify false --palette false --instance false
done
"$2" -I - "$1" "$DESTINO" <<'P'
import sys, json, numpy as np, cv2
origem, destino = sys.argv[1:]
dados = json.load(open(f'{origem}/cabine.json')); dados['brilho'] = {}
for nome in ('janela', 'interna', 'escotilha'):
    luz = np.nan_to_num(np.load(f'{origem}/luz_{nome}.npy')); usada = luz.max(2) > 0
    escala = float(np.percentile(luz.max(2)[usada], 99.7))
    im = (np.sqrt(np.clip(luz / escala, 0, 1)) * 255 + .5).astype('u1')[:, :, ::-1].copy()
    im = cv2.fastNlMeansDenoisingColored(im, None, 4, 4, 5, 13)
    # em metal escuro e liso os blocos do WebP parecem facetas: escotilha quase sem perda
    q = 98 if nome == 'escotilha' else 90
    cv2.imwrite(f'{destino}/luz_{nome}.webp', im, [cv2.IMWRITE_WEBP_QUALITY, q]); dados['brilho'][nome] = round(escala, 4)
for l in dados['luzes']:
    for k in 'pqt': l[k] = [round(v, 4) for v in l[k]]
json.dump(dados, open(f'{destino}/cabine.json', 'w'), separators=(',', ':')); print(dados['brilho'], len(dados['luzes']), 'luzes')
P
ls -la "$DESTINO"
