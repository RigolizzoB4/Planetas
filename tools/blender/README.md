# Corpos 3D do Planetas (Blender)

O Sol, os planetas e as luas do site são montados no Blender por script e exportados em GLB leve,
seguindo a skill "Blender para site": material Principled BSDF com Image Texture, um GLB por corpo,
malha em Meshopt e texturas em WebP.

Resultado no site: `frontend/public/models/corpos/` (37 arquivos, 10 MB no total) e `frontend/public/textures/alta/`, os mapas de 4096 x 2048 que a viagem usa de perto.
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
| 1 | `prep_texturas.py` | Reduz as fotos para 1K, 2K ou 4K e gera os mapas de relevo, o brilho do oceano, as camadas do Sol e as faixas dos anéis finos |
| 2 | `montar_sistema_solar.py` | Monta os corpos no Blender, salva o `.blend` e exporta um GLB por corpo |
| 3 | `otimizar_glb.sh` | glTF Transform: Meshopt na malha, WebP nas texturas; comprime também as sondas da NASA |
| 4 | `recomprimir_alfa.mjs` | Recomprime as texturas com transparência (nuvens, anel de Saturno) |
| 5 | `mapas_nasa.py` | Mapas de perto: cor e altura medidas por sondas, tiradas dos originais listados em [`fontes/ORIGEM.md`](fontes/ORIGEM.md) |
| 6 | `trocar_texturas.py` | Põe esses mapas também dentro dos GLB. Titã, Titânia, Oberon e Miranda só vivem lá: `mapas_nasa.py ... <outra pasta> tita urano`, e a mesma pasta aqui |
| 7 | `nuvens.py` | As nuvens dos mundos da jornada (`nuvens.webp`) e os fiapos de vento (`fiapos.webp`), em `public/textures/alta/`: volume calculado, sem foto de ninguém. Uns três minutos |
| 8 | `chao.py` | Os chãos dos mundos: regolito com crateras (Lua, Mercúrio) e células (gelo de Plutão, grãos do Sol). Segundos |
| 9 | `aliviar_aurora.mjs` | Junta as peças da Aurora 7: de 222 para 11 desenhos por quadro, com o mesmo contorno |
| 10 | `fotos_das_fichas.py` | As fotos das fichas, projetadas dos mesmos mapas |
| extra | `render_previa.py` | Renderiza prévias no Cycles para conferir os corpos antes de ir para o site |

## De onde vem cada coisa

- Sol, planetas, Lua e anel de Saturno: fotos do [Solar System Scope](https://www.solarsystemscope.com) (CC BY 4.0), em `fontes/`: o site não as pede, então ficam fora da pasta pública.
- Vênus: a camada de nuvens, que é o que se vê do espaço (`2k_venus_atmosphere.jpg`, também do Solar System Scope). O arquivo fica em `fontes/`, fora da pasta pública do site, com a origem anotada em [`fontes/ORIGEM.md`](fontes/ORIGEM.md).
- Anéis finos de Júpiter, Urano e Netuno: cada planeta leva no GLB a peça `<Planeta>_Anel`, com os raios medidos de cada anel (tabela `ANEIS_FINOS` em `prep_texturas.py`, em km a partir do centro do planeta). Júpiter: halo e anel principal. Urano: os dez anéis estreitos, do 6 ao épsilon. Netuno: Galle, Le Verrier, Lassell, Arago e Adams.
- Io, Europa, Ganimedes e Calisto: mosaicos do USGS com fotos da Voyager e da Galileo. Titã: a cor da névoa, com o mosaico da Cassini bem fraco por baixo.
- Encélado, Mimas, Reia, Titânia, Oberon, Miranda, Tritão, Caronte, Fobos, Deimos e Plutão: mapas da NASA 3D Resources.
- Sondas Parker Solar Probe e Jason-2: modelos originais da NASA, só comprimidos.
- Fobos e Deimos: elipsoide nas medidas reais (27 x 22 x 18 km e 15 x 12,2 x 11 km) com relevo.
- Saturno: achatamento real dos polos e anéis do anel D ao anel A (1,11 a 2,33 raios).
- Corte do Sol: núcleo até 0,25 do raio, zona radiativa até 0,70 e zona convectiva até a superfície.

O que é medido: a altura de Lua, Marte, Mercúrio e Plutão, por altímetro ou par de fotos de sonda. No filme ela aparece
exagerada (de 2,6 a 6,5 vezes), porque na proporção real não se notaria. O sul de Plutão nunca foi fotografado: ali o mapa
repete o norte, escurecido.

O que é derivado, e não medido: o relevo das outras luas e o brilho do oceano da Terra saem da própria foto;
a textura das camadas internas do Sol é um desenho; o norte das luas de Urano, que ninguém fotografou, é o sul
espelhado. Nos anéis finos, os raios são os medidos, mas a largura e o brilho são
exagerados de propósito: os anéis estreitos de Urano e de Netuno têm de poucos km a cerca de 100 km de largura,
e os largos (halo e anel principal de Júpiter, Lassell) são quase transparentes; na proporção e no brilho exatos
sumiriam na tela. Os anéis tênues mais externos de Júpiter (gossamer) ficaram de fora: na escala das órbitas das
luas do site, passariam por cima de Io e Europa. Pelo mesmo motivo (as luas do site giram mais perto do planeta
do que as reais), Proteu aparece dentro da faixa dos anéis de Netuno e Miranda cruza os de Urano; no real as duas
ficam fora dos anéis.

A exportação não é idêntica byte a byte de uma rodada para outra. Ao refazer por causa de um corpo, confira
com `git status` e mantenha no commit só os GLB que mudaram de fato.

## No site

`frontend/src/components/three/corpos3d.js` carrega os GLB. Cada corpo começa como uma esfera lisa na cor
do planeta e é vestido com a malha e o material do Blender quando o arquivo chega. Tamanhos e órbitas
continuam na configuração da cena (`PLANETS`, `NATURAL_MOONS`, `SATELLITES`): cada GLB sai com raio 1.
De perto (`perto.js`), o corpo veste uma malha de 256 lados, os mapas de `textures/alta` e o grão do chão, um ladrilho
pequeno que substitui os mapas gigantes. As texturas ficam comprimidas na placa (`compactar.js`): um quarto da memória,
sem mudar os arquivos. Quem precisar trocar uma textura depois de ela subir deve usar uma `CanvasTexture`.
A peça `<Planeta>_Anel` de cada GLB vira o anel do planeta, com a inclinação da tabela `RING_TILT` da cena.
