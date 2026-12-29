"""Põe os mapas oficiais (mapas_nasa.py) também dentro dos GLB, no tamanho que cada um já usava: é o que aparece no celular e
de longe. O corpo que não tiver mapa na pasta fica como está. Uso: python -I trocar_texturas.py <pasta alta> <pasta models/corpos>"""
import sys, json, struct, os, cv2
ALTA, CORPOS = sys.argv[1:3]
TROCAS = {'mercurio': {'mercurio_cor': 'mercurio', 'mercurio_normal': 'mercurio_relevo'}, 'lua': {'lua_cor': 'lua', 'lua_normal': 'lua_relevo'},
          'marte': {'marte_cor': 'marte', 'marte_normal': 'marte_relevo'}, 'plutao': {'plutao_cor': 'plutao', 'plutao_normal': 'plutao_relevo'},
          'terra': {'terra_cor': 'terra', 'terra_noite': 'terra_noite'}, 'tita': {'tita_cor': 'tita'},
          **{lua: {f'{lua}_cor': lua, f'{lua}_normal': f'{lua}_relevo'} for lua in 'io europa ganimedes calisto titania oberon miranda'.split()}}
LARGURA = {'terra_cor': 2048, 'tita': 512, **dict.fromkeys('plutao io europa ganimedes calisto titania oberon miranda'.split(), 1024)}
mapa = lambda nome: next((f'{ALTA}/{nome}.{e}' for e in ('webp', 'avif') if os.path.exists(f'{ALTA}/{nome}.{e}')), None)
for glb, trocas in TROCAS.items():
    if not all(map(mapa, trocas.values())): continue
    b = open(f'{CORPOS}/{glb}.glb', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); bin_ = b[20 + n + 8:]
    novas = {}
    for i in j['images']:
        if i['name'] not in trocas: continue
        w = LARGURA.get(i['name'], LARGURA.get(glb, 2048)); im = cv2.resize(cv2.imread(mapa(trocas[i['name']])), (w, w // 2), interpolation=cv2.INTER_AREA)
        novas[i['bufferView']] = cv2.imencode('.webp', im, [cv2.IMWRITE_WEBP_QUALITY, 101 if glb == 'tita' else 76])[1].tobytes()
    # reescreve o bloco de dados na mesma ordem, com cada parte alinhada em 4 bytes; a malha comprimida guarda o próprio endereço
    saida = bytearray(); lugar = {}
    def por(dados):
        while len(saida) % 4: saida.append(0)
        o = len(saida); saida.extend(dados); return o
    for k, v in enumerate(j['bufferViews']):
        m = v.get('extensions', {}).get('EXT_meshopt_compression')
        if m: m['byteOffset'] = por(bin_[m.get('byteOffset', 0):m.get('byteOffset', 0) + m['byteLength']]); continue
        dados = novas.get(k, bin_[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]); v['byteOffset'] = por(dados); v['byteLength'] = len(dados)
    while len(saida) % 4: saida.append(0)
    j['buffers'][0]['byteLength'] = len(saida); t = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode(); t += b' ' * (-len(t) % 4)
    novo = struct.pack('<4sII', b'glTF', 2, 28 + len(t) + len(saida)) + struct.pack('<I4s', len(t), b'JSON') + t + struct.pack('<I4s', len(saida), b'BIN\0') + bytes(saida)
    open(f'{CORPOS}/{glb}.glb', 'wb').write(novo); print(glb, len(b), '->', len(novo))
