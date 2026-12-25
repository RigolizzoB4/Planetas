"""Titã com a cor da névoa: o mapa do modelo original é em falso colorido. O que se vê do espaço é um amarelo queimado e claro.
Uso: python -I cor_de_tita.py <tita.glb>"""
import json, struct, io, sys
import numpy as np
from PIL import Image
p = sys.argv[1]; b=open(p,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); bin_=b[20+n+8:]
i=next(k for k in j['images'] if k['name']=='tita_cor'); v=j['bufferViews'][i['bufferView']]; a=np.asarray(Image.open(io.BytesIO(bin_[v.get('byteOffset',0):][:v['byteLength']])).convert('RGB')).astype('f4')
d=(a[...,1]-a[...,1].mean())/a[...,1].std(); H,W=d.shape; lat=np.linspace(1,-1,H)[:,None]
cor=np.array([221,176,104],'f4')[None,None]*(1+.030*d[...,None]+.05*lat[...,None]); im=Image.fromarray(cor.clip(0,255).astype('u1')); o=io.BytesIO(); im.save(o,'WEBP',quality=84); nova=o.getvalue()
saida=bytearray()
def por(x):
    while len(saida)%4: saida.append(0)
    k=len(saida); saida.extend(x); return k
for k,v in enumerate(j['bufferViews']):
    m=v.get('extensions',{}).get('EXT_meshopt_compression')
    if m: m['byteOffset']=por(bin_[m.get('byteOffset',0):m.get('byteOffset',0)+m['byteLength']]); continue
    x=nova if k==i['bufferView'] else bin_[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]; v['byteOffset']=por(x); v['byteLength']=len(x)
while len(saida)%4: saida.append(0)
j['buffers'][0]['byteLength']=len(saida); t=json.dumps(j,separators=(',',':'),ensure_ascii=False).encode(); t+=b' '*(-len(t)%4)
open(p,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(t)+len(saida))+struct.pack('<I4s',len(t),b'JSON')+t+struct.pack('<I4s',len(saida),b'BIN\0')+bytes(saida)); print(len(b),'->',len(open(p,'rb').read()))
