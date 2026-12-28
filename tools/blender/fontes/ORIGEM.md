# Material de fora usado pelo Blender

Fica aqui, fora da pasta pública do site: o site só recebe o GLB já montado.

| Arquivo | O que é | Origem | Licença | Entrou em |
|---|---|---|---|---|
| `2k_venus_atmosphere.jpg` | Vênus como se vê do espaço: a camada de nuvens (2048 x 1024) | Solar System Scope, biblioteca de texturas, arquivo `2k_venus_atmosphere.jpg` (<https://www.solarsystemscope.com/textures/>) | CC BY 4.0 | 22/12/2026 |
| `8k_*.jpg` e `8k_saturn_ring_alpha.png` | Fotos do Sol, dos planetas, da Lua e do anel de Saturno | Solar System Scope, biblioteca de texturas (<https://www.solarsystemscope.com/textures/>) | CC BY 4.0 | março de 2026 |

Como foi obtido: o ambiente em que os corpos foram montados não alcança solarsystemscope.com, então a cópia veio do
repositório público `github.com/ryh842487118-bot/orbit` (commit `fb2316a`, `assets/venus-atmosphere.jpg`), que declara
a origem e a licença em `assets/CREDITS.md`. O repositório `github.com/ethanplusai/earth-moon-solar` (commit `e2fea0a`)
traz o mesmo arquivo, byte a byte, e também o identifica como `2k_venus_atmosphere.jpg`.

md5: `cb5877bec89f723cec7d30742fcf105d`. Sem alteração de pixels; o pipeline só regrava em JPEG e WebP.
Para trocar pela cópia baixada direto do site de origem, basta substituir o arquivo com o mesmo nome.

## Mapas oficiais usados por `mapas_nasa.py`

Os originais somam perto de 4 GB e não ficam no repositório. Baixe cada um com o nome da primeira coluna e rode o script;
o que o site usa sai em `frontend/public/textures/alta/`. São dados do governo dos Estados Unidos, de uso livre com crédito.

| Arquivo | O que é | Origem |
|---|---|---|
| `lua_cor16.tif` | Cor da Lua, câmera LROC da sonda LRO, 8192 x 4096 | NASA SVS 4720, `lroc_color_16bit_srgb_8k.tif` |
| `lua_relevo16.tif` | Altura da Lua, altímetro LOLA da LRO, 16 pontos por grau. Dela também sai a pedra do cinturão | NASA SVS 4720, `ldem_16_uint.tif` |
| `marte_relevo.img` | Altura de Marte, altímetro MOLA, 16 pontos por grau | NASA PDS Geosciences, `mgs-m-mola-5-megdr-l3-v1`, `megt90n000eb.img` |
| `mercurio_relevo_5760.raw` | Altura de Mercúrio, sonda MESSENGER, 665 m por ponto, reduzida para 5760 x 2880 (int16) | USGS Astrogeology, `Mercury_Messenger_USGS_DEM_Global_665m_v2.tif` |
| `mercurio_cor_8k.jpg` | Mercúrio em três cores, câmera MDIS da MESSENGER, reduzido para 8192 x 4096 | USGS Astrogeology, `Mercury_MESSENGER_MDIS_Basemap_MD3Color_Mosaic_Global_665m.tif` |
| `plutao_cor.jpg` | Mapa de Plutão em cores, New Horizons | NASA Photojournal PIA11707 |
| `plutao_relevo.raw` | Altura de Plutão, New Horizons, 300 m por ponto, reduzida para 6222 x 3111 (int16) | USGS Astrogeology, `Pluto_NewHorizons_Global_DEM_300m_Jul2017_16bit.tif` |
| `terra_julho_8k.jpg` | Blue Marble Next Generation, julho, reduzido para 8192 x 4096 | NASA Earth Observatory, `world.topo.bathy.200407.3x21600x10800.jpg` |
| `BlackMarble_2016_3km.jpg` e `BlackMarble_2016_B2.jpg` | Luzes da Terra à noite em 2016: o globo e a faixa do Brasil com 500 m por ponto | NASA Earth Observatory, Black Marble 2016 |
| `starmap_2020_8k.exr` | Deep Star Maps 2020, 8192 x 4096: as estrelas e a Via Láctea | NASA SVS 4851, `starmap_2020_8k.exr` |
| `Europa_Voyager_GalileoSSI_global_mosaic_500m.tif` | Europa em cinza, 500 m por ponto, fotos da Voyager e da Galileo, 19631 x 9816 | USGS Astrogeology, <https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/Europa_Voyager_GalileoSSI_global_mosaic_500m.tif> |
| `Ganymede_Voyager_GalileoSSI_Global_ClrMosaic_1435m.tif` | Ganimedes em cores, 1435 m por ponto, Voyager e Galileo, 11520 x 5760 | USGS Astrogeology, mesma pasta |
| `Callisto_Voyager_GalileoSSI_global_mosaic_1km.tif` | Calisto em cinza, 1 km por ponto, Voyager e Galileo, 15138 x 7569 | USGS Astrogeology, mesma pasta |
| `Io_GalileoSSI-Voyager_Global_Mosaic_ClrMerge_1km.tif` | Io em cores, 1 km por ponto, Galileo e Voyager, 11445 x 5723 | USGS Astrogeology, mesma pasta |
| `Titan_ISS_P19658_Mosaic_Global_4km.tif` | O chão de Titã no infravermelho, câmera ISS da Cassini, 4040 x 2020 | USGS Astrogeology, mesma pasta (NASA PIA19658) |
| `Uranus - Titania.jpg`, `Uranus - Oberon.jpg` e `Uranus - Miranda.jpg` | As luas de Urano, Voyager 2 | NASA 3D Resources, `Images and Textures` |

Os dois `.raw` são a média de blocos do GeoTIFF original, sem outra mudança. Marte e Mercúrio mantêm a cor das fotos da
primeira tabela: no mosaico oficial de um, o escuro puxa para o roxo; no do outro, a cor é realçada para a ciência.

O que é nosso, e não da sonda, nas luas: o contraste entre as fotos de cada mosaico foi igualado, para as emendas não aparecerem; Europa e Calisto, que
só têm mosaico em cinza, e Ganimedes recebem a cor pelo tom de luz, escolhida pelas fotos coloridas da Galileo; os polos sem foto recebem o miúdo do lado
oposto; o relevo delas sai da própria foto. Em Titã, a cor é a da névoa, e as manchas do chão, que só o infravermelho vê, entram bem fracas. A Voyager 2 só
fotografou o sul das luas de Urano: o norte é o sul espelhado. E o grão do chão, que aparece de perto em todos os corpos de pedra e gelo, é o ladrilho
`rocha.webp`, feito com o relevo medido da Lua: em outro corpo, é só textura.
