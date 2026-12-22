# PLANETAS-ACABAMENTO-20261222 — resultado

Branch `agente/planetas-acabamento-20261222`, a partir do `main` em `2dbbf6b`. Plano: [PLANO.md](PLANO.md).

## O que mudou, por item do pedido

| Item | Antes (main, 22/12) | Agora | Onde |
|---|---|---|---|
| 1. Dados e logo | Site pedia `/api/objects`, `/api/scene` e `/api/textures/logo_b4.png` (404), mostrava "Backend indisponível" e o logo quebrado | Sem backend os corpos vêm de `public/dados/corpos.json`, sem aviso; logo é arquivo do próprio site; ficha só de leitura; exportar baixa o que está na tela | `store/solarSystemStore.js`, `Header.jsx`, `InfoPopup.jsx`, `App.js` |
| 2. Emergent | Título "Emergent \| Fullstack App", selo "Made with Emergent", scripts da Emergent e PostHog gravando sessão | Título "Sistema Solar B4 ERD-FX \| Grupo B4", descrição em português, ícone B4; nenhum script de terceiros (de fora ficam só as fontes do Google e as fotos do Wikimedia nas fichas) | `public/index.html`, `public/icone-b4*.png`, `public/draco/` |
| 3. Realismo | Vênus com o solo (radar); discos chapados em Júpiter, Urano e Netuno | Vênus com a camada de nuvens; anéis finos nos raios medidos, dentro do GLB de cada planeta | `tools/blender/*`, `public/models/corpos/{venus,jupiter,urano,netuno}.glb`, cena |
| 4. Câmera | Clicar na lista só abria a ficha; "Earth Focus" e "Satellite Ring" apontavam para pontos fixos da escala antiga | Lista, clique na cena e presets levam a câmera até o corpo e ela passa a acompanhá-lo; "Anel de satélites" mostra um satélite por clique | `three/foco.js`, cena, `Sidebar.jsx`, store |
| 5. Português e celular | "Sun Focus", "Satellite", "active", "CERRAR"; em 390 px a lista cobria a cena e metade dos controles saía da tela | Rótulos, tipos, presets e planetas em português; lista fechada e por cima no celular, controles em duas linhas, ficha em folha embaixo com a cena visível em cima | `lib/rotulos.js`, `lib/tela.js`, componentes de interface, cena |

Fora do pedido literal, feito porque o teste achou o defeito:

- Sem WebGL a página inteira ficava preta (erro não tratado). Agora aparece um aviso no lugar da cena e a lista e as fichas continuam funcionando.
- Soltar o botão depois de girar a cena contava como clique e podia abrir a ficha de outro corpo. Agora só conta o clique que não arrastou.
- No toque não há movimento do mouse antes do clique: a cena passou a calcular o corpo apontado no próprio clique.
- Quem pede menos movimento ao sistema (`prefers-reduced-motion`) tem a câmera trocando de lugar sem animação (foco e presets).
- As fotos das fichas (Sol e planetas) estavam todas quebradas: o Wikimedia deixou de servir miniaturas de 320 px (erro 400).
  Passaram para 330 px, que ele serve; se uma foto não carregar, entra o desenho de reserva em vez do ícone de imagem quebrada.
- O decodificador do modelo da Aurora 7 (Draco) vinha de `www.gstatic.com` a cada visita. Agora é uma cópia local do que vem com o three.js.

## Decisões tomadas no caminho

- **Módulos da B4:** a lista real não existe no repositório, na memória nem em conversa anterior. Os nomes do modelo da Emergent
  continuam no arquivo, marcados com `"exemplo": true`; a ficha mostra a marca "exemplo" e a lista avisa "Nomes de módulo ilustrativos".
  Aurora 7, Jason-2 e Parker não levam a marca. Trocar pela lista real é editar um arquivo (README, seção "Sem backend").
- **Anéis:** raios medidos (km a partir do centro do planeta, em `prep_texturas.py`), largura e brilho exagerados para aparecer.
  Os anéis gossamer de Júpiter ficaram de fora: na escala das luas do site passariam por cima de Io e Europa.
- **Escala:** tamanhos e órbitas não mudaram. O que mudou de tamanho foi só o anel de cada gigante, que agora segue a proporção real
  (Júpiter até 1,82 raio; Urano até 2,03; Netuno até 2,57; os discos antigos iam a 1,5, 2,2 e 1,8).
- **Foco:** a câmera chega pelo lado iluminado do corpo, 40° para o lado em que já estava, e acompanha o corpo girando com ele em
  volta do Sol, para o lado iluminado continuar à vista (só andando junto, meia volta depois ela olharia a noite com o Sol na cara).
  Esc, clique no vazio ou um preset fixo soltam. Girar e dar zoom continuam valendo durante o acompanhamento.
- **"Anel de satélites":** o plano previa uma vista fixa calculada pelo raio do anel. Uma vista fixa mostrava quase só espaço vazio
  (os satélites ficam a 33 unidades um do outro). Virou um satélite por clique, com o rótulo do módulo e o anel passando por ele.
- **Aurora 7:** a cápsula é desenhada 4,9 unidades abaixo do rótulo por um erro antigo de centralização do modelo. A posição não
  foi mexida; a câmera de foco mira onde a cápsula está de fato. Corrigir a posição é uma linha, se o Felipe quiser.
- **Luas e anéis:** com os anéis no raio real e as luas do site mais perto do planeta do que as reais, Proteu gira dentro da faixa
  dos anéis de Netuno e Miranda cruza os de Urano.
- **Ficha aberta:** a imagem desliza para o corpo ficar na parte livre da tela (para a esquerda no computador, para cima no celular)
  e a câmera de foco fica mais longe quando sobra pouco espaço.
- **"Parâmetros orbitais"** saíram da ficha no modo arquivo: eram números da escala antiga (Mercúrio a "8 AU").

## Verificação

Build final servido em `localhost`, Chrome do ambiente sem placa de vídeo (SwiftShader), em 22/12/2026.

| O quê | Como | Resultado |
|---|---|---|
| Testes | `CI=true npx craco test --watchAll=false` | 64 passando em 3 suítes (eram 26 em 2). Novos: store sem e com backend, lista, ficha só de leitura, foco da câmera, chaves do arquivo de dados |
| Build | `CI=true npm run build` | "Compiled successfully."; JS principal 315,7 kB gzip (25,7 kB a menos: o gsap saiu) |
| Emergent e PostHog | `grep -ci "emergent\|posthog"` em `build/index.html` e nos JS do build | 0 |
| Pedidos para fora do site | escuta de rede na carga e ao abrir fichas | `fonts.googleapis.com` e `fonts.gstatic.com` (fontes) e `upload.wikimedia.org` (foto na ficha, só ao abrir). Nenhum para `emergent.sh`, `posthog.com` ou `www.gstatic.com` |
| Console | carga + todos os botões do painel + presets + busca + exportar | sem erro; sumiram os 404 de `/api/objects`, `/api/scene` e `/api/textures/logo_b4.png` |
| Logo | `naturalWidth` do logo do topo | 688 x 363 (`/logo-b4-branco.png`) |
| Larguras 360, 390, 768, 1440, 1920 | `larguras.mjs`: estouro horizontal e peças fora da tela | nenhum estouro, nenhuma peça fora (na base, em 390, os controles iam de -128 a 518 px) |
| Lista leva até o corpo | clique em "Terra" na lista; fotos aos 6 s e aos 14 s, e aos 30 s a 3x | a Terra continua no mesmo ponto da tela e do lado do dia; a sonda Parker, colada no Sol, continua à vista 25 s depois a 3x |
| Presets | "Foco na Terra" e "Anel de satélites" pelo botão | Terra no centro; anel mostra um satélite com o rótulo do módulo, o seguinte a cada clique |
| Corpos refeitos | fotos da cena em Vênus, Júpiter, Urano e Netuno; prévia do Blender (Cycles) | olhadas: nuvens em Vênus, anéis finos nos três gigantes |
| Girar com corpo em foco | arrastar com Júpiter em foco | continua em Júpiter, ficha não muda |
| Teclado | Enter num item da lista | abre a ficha, o foco do teclado vai para ela, a câmera vai até o corpo |
| Movimento reduzido | teste do `foco.js` + carga com `prefers-reduced-motion: reduce` | chega no primeiro quadro; sem erro |
| Sem WebGL | Chrome com `--disable-3d-apis` | aviso no lugar da cena, lista com os 21 corpos; antes a página ficava preta |
| Sem JavaScript | contexto com JavaScript desligado | "Esta página precisa de JavaScript para mostrar o sistema solar em 3D." |
| Pipeline do Blender | `tools/blender/gerar_tudo.sh` do zero | 29 GLB, 7,1 MB (eram 7,5); `venus.glb` de 574 kB para 88 kB (saiu o mapa de relevo do solo) |

Capturas em `/home/claude/work/final_capturas/` (ambiente de trabalho, fora do repositório).

## Revisão independente

Agente novo, que não escreveu o código, pelo prompt 03 do kit (lentes por risco, achado só com cenário de falha). Doze achados,
nenhum crítico. Cada cenário foi refeito no build corrigido (`revisao.mjs`).

| # | Gravidade | Achado | O que foi feito |
|---|---|---|---|
| 1 | alto | Foco na Aurora 7 mostrava só estrelas: a cápsula é desenhada fora do centro do grupo | Pivô no centro real do modelo; a câmera mira nele. Conferido: cápsula no centro da tela |
| 2 | alto | Entre 640 e 1088 px a ficha lateral era tratada como folha de celular: imagem subia 48% e a Terra ficava cortada | A parte livre passou a ser a maior entre a faixa acima e a faixa à esquerda da ficha. Conferido em 1024 x 768 |
| 3 | alto | "Foco na Terra", 2D, 3D: câmera presa na vista de cima | O preset de foco zera o cancelamento do preset anterior. Conferido: volta a inclinar |
| 4 | alto | Fotos das fichas respondiam erro 400 (defeito antigo); teste novo afirmava a URL que não carrega | 330 px + desenho de reserva em caso de erro + teste. Conferido: foto com 330 px de largura carregada |
| 5 | médio | No celular a barra de controles cobria o fim da lista | Gaveta acima da barra no celular. Conferido: toque em "Plutão" chega nele |
| 6 | médio | Pedidos a terceiros: fontes do Google e decodificador Draco em `www.gstatic.com`; o relatório dizia "nenhum script de fora" | Draco passou a ser local; relatório corrigido. As fontes do Google ficam (ver "Não validado") |
| 7 | médio | Acompanhar só andando junto: com o tempo a câmera caía no lado da noite e a Parker sumia dentro do Sol | A câmera gira com o corpo em volta do Sol. Teste de um quarto de volta; conferido a 3x |
| 8 | médio | Rótulo 3D dos satélites mostrava o módulo de exemplo sem marca | Rótulo ganha "(exemplo)" quando a ficha tem a marca |
| 9 | baixo | Com backend: recarregar com a ficha de um registro do arquivo aberta deixava editar um id que a API não tem | Recarregar fecha a ficha. Teste novo. Não exercitado com backend de verdade |
| 10 | baixo | README dizia que os anéis reais têm "de poucos km a dezenas de km" ao lado de uma tabela com anéis de milhares de km | Frase reescrita por tipo de anel |
| 11 | baixo | Chave trocada em `corpos.json` passava nos testes e a câmera não se movia, sem aviso | Teste com a lista de chaves da cena + aviso no console para chave desconhecida |
| 12 | baixo | `<div>` dentro de `<p>` na ficha (HTML inválido) | `<p>` virou `<div>`. Teste novo |

Antes da revisão, o agente de simplificação (code-simplifier) deixou `fetchObjects` linear, tirou estado morto da cena e apontou
que eu tinha enfraquecido três testes antigos do `findBySceneKey` ao regravar o arquivo de teste: o bloco original foi restaurado.

## Cobertura do kit (vibe-coding-toolkit `7ef68dd`)

| Peça | Uso nesta missão |
|---|---|
| 04 brainstorm-to-plan | PLANO.md: fatos, suposições, decisões, contratos e ondas com verificação por tarefa |
| 05 parallel-wave-dispatch | Ondas por dependência; um executor só (dois núcleos, arquivos em comum entre as tarefas) |
| 03 multi-agent-code-review | Revisão por agente novo, que não escreveu o código (seção acima) |
| 12 existing-project-setup | Onda 0: base congelada, testes e capturas "antes" |
| 09 file-size-refactor | O foco da câmera nasceu em módulo próprio (`foco.js`, testável sem WebGL) em vez de engordar a cena de 1.900 linhas |
| 13/16 security | PostHog e scripts de terceiros removidos; nada novo que grave ou envie dado |
| 14/15 harness evaluation/improvement | Seção "Lições" abaixo |
| 01, 02, 06, 07, 08, 10, 11, 17 | Não se aplicam: sem migração, sem memória de projeto nova, sem auditoria de dependências pedida |
| Templates | `PLANO.md` e `RESULTADO.md` no formato de missão do repositório |
| Superpowers | Testes escritos antes do código no store, na interface e no foco |
| Graphify | O `CLAUDE.md` pede `graphify update .` depois de mexer no código: a ferramenta não está instalada neste ambiente e `graphify-out/` não vai para o git. Fica para rodar na máquina do Felipe |
| Codex (GPT) | Não disponível nesta sessão; a revisão cruzada foi feita por outro agente Claude |
| agent-browser / Chrome DevTools MCP | Verificação por Playwright com o Chrome do ambiente (sem placa de vídeo) |
| Ponytail, Caveman, RTK, Context7 | Não instalados neste ambiente; sem necessidade que justificasse instalar |

## Lições

| Falha observada | Evidência | Menor mudança que evita |
|---|---|---|
| Passei "`git diff main`" ao agente de simplificação, mas o `main` local estava 56 commits atrás do publicado | O agente percebeu e usou `git diff HEAD` | Base de diff se passa como commit conferido (`git rev-parse main origin/main HEAD`), não como nome de branch |
| Regravei um arquivo de teste inteiro a partir de um resumo e três asserções antigas ficaram mais fracas | Achado do agente de simplificação; bloco restaurado do `HEAD` | Teste existente se edita, não se regrava; a revisão compara com `git show HEAD:<arquivo>` |
| Consertei o cabeçalho em 360 px e quebrei em 768 px; só vi na matriz final | `larguras.mjs`: botões do topo entre 799 e 879 px numa tela de 768 | Rodar a matriz de larguras a cada mudança de layout, não só no fim |
| O critério "a Terra continua no centro 6 s depois" passou, e o defeito aparecia em 30 s (lado da noite, Parker dentro do Sol) | Achado 7 da revisão | Critério de coisa que se move no tempo precisa de um tempo longo e de velocidade alta, além do curto |
| Fotos das fichas quebradas para todo mundo passaram por "o ambiente bloqueia o Wikimedia" | Achado 4: `curl` mostrou 400 no 320 px e 200 no 330 px | Pedido de rede que falha se confere com `curl` antes de pôr a culpa no ambiente |
| Refazer todos os GLB sujou 23 arquivos que não mudaram (a exportação não é idêntica byte a byte) | `git status` depois do `gerar_tudo.sh` | Anotado no README do Blender: manter no commit só os GLB que mudaram de fato |

As três primeiras e a quarta são do método e vão como proposta de edição da skill `kit-matheus-planejar`.

## Não validado, riscos e próxima ação

**Não validado**

- Celular de verdade, toque, Safari/iOS e placa de vídeo real: tudo foi conferido no Chrome do ambiente, sem placa de vídeo, com
  tela emulada. Taxa de quadros não foi medida.
- Fluxos com backend (edição, envio de imagem, "Tentar novamente"): só pelos testes, sem API de verdade.
- A cópia de `2k_venus_atmosphere.jpg` é idêntica à de dois repositórios que citam o Solar System Scope; não foi comparada com o
  arquivo baixado do site de origem, que o ambiente não alcança.
- Tela de 320 px de largura (abaixo da matriz): a ficha cobre 34 px da barra de controles.
- `graphify update .` não rodou: a ferramenta não existe neste ambiente.

**Riscos**

- Os módulos continuam sendo os do modelo, marcados como exemplo, até a lista real chegar.
- As fotos das fichas dependem do Wikimedia (que limita pedidos) e as fontes, do Google. Trazer os dois para dentro do site tira
  os últimos pedidos a terceiros; as fotos pedem conferir a licença de cada uma (a de Marte é CC BY-SA).
- `gsap` ficou no `package.json` sem uso (não entra mais no pacote final); tirar mexe no `package-lock.json`.
- Restos da Emergent fora da página: pasta `.emergent/`, `frontend/EMERGENT_ALIGNMENT.md`, `emergentintegrations` no
  `backend/requirements.txt` e menções em `docs/`. Não afetam o site publicado.

**Próxima ação**

Publicar (com o OK do Felipe) e receber a lista real dos módulos para trocar em `frontend/public/dados/corpos.json`.
