# Corpos 3D do Planetas (Blender)

O Sol, os planetas e as luas do site são montados no Blender por script e exportados em GLB leve,
seguindo a skill "Blender para site": material Principled BSDF com Image Texture, um GLB por corpo,
malha em Meshopt e texturas em WebP.

Resultado no site: `frontend/public/models/corpos/` (29 arquivos, 7,5 MB no total).
O arquivo `sistema_solar_b4.blend` é gerado junto, com tudo organizado em coleções
(Sol, Sol_Corte, Planetas, Luas) e as texturas empacotadas dentro dele.

## Refazer tudo

Precisa de Python com o módulo `bpy` (ou o Blender 4.2 ou mais novo), Node 18+ e uma cópia das pastas
`Images and Textures` e `3D Models` do repositório [NASA-3D-Resources](https://github.com/nasa/NASA-3D-Resources).

```bash
cd tools/blender
npm install
./gerar_tudo.sh /caminho/do/python /caminho/do/NASA-3D-Resources
```

Com o Blender instalado, cada etapa também roda por ele:

```bash
blender -b -P montar_sistema_solar.py -- <pasta_texturas> <pasta_saida>
```

| Etapa | Arquivo | O que faz |
|---|---|---|
| 1 | `prep_texturas.py` | Reduz as fotos para 1K, 2K ou 4K e gera os mapas de relevo, o brilho do oceano e as camadas do Sol |
| 2 | `montar_sistema_solar.py` | Monta os corpos no Blender, salva o `.blend` e exporta um GLB por corpo |
| 3 | `otimizar_glb.sh` | glTF Transform: Meshopt na malha, WebP nas texturas; comprime também as sondas da NASA |
| 4 | `recomprimir_alfa.mjs` | Recomprime as texturas com transparência (nuvens, anel de Saturno) |
| extra | `render_previa.py` | Renderiza prévias no Cycles para conferir os corpos antes de ir para o site |

## De onde vem cada coisa

- Sol, planetas, Lua e anel de Saturno: fotos do [Solar System Scope](https://www.solarsystemscope.com) (CC BY 4.0), em `frontend/public/textures/`.
- Luas (Io, Europa, Ganimedes, Calisto, Titã, Encélado, Mimas, Reia, Titânia, Oberon, Miranda, Tritão, Caronte, Fobos, Deimos) e Plutão: mapas da NASA 3D Resources.
- Sondas Parker Solar Probe e Jason-2: modelos originais da NASA, só comprimidos.
- Fobos e Deimos: elipsoide nas medidas reais (27 x 22 x 18 km e 15 x 12,2 x 11 km) com relevo.
- Saturno: achatamento real dos polos e anéis do anel D ao anel A (1,11 a 2,33 raios).
- Corte do Sol: núcleo até 0,25 do raio, zona radiativa até 0,70 e zona convectiva até a superfície.

O que é derivado, e não medido: o relevo dos corpos rochosos e o brilho do oceano da Terra saem da própria foto;
a textura das camadas internas do Sol é um desenho; o mapa antigo de Oberon tem uma faixa sem imagem,
preenchida com a cor média do resto.

## No site

`frontend/src/components/three/corpos3d.js` carrega os GLB. Cada corpo começa como uma esfera lisa na cor
do planeta e é vestido com a malha e o material do Blender quando o arquivo chega. Tamanhos e órbitas
continuam na configuração da cena (`PLANETS`, `NATURAL_MOONS`, `SATELLITES`): cada GLB sai com raio 1.
