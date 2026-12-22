# PLANETAS-ACABAMENTO-20261222 — plano

Método: kit do Matheus (`soumatheusgomes/vibe-coding-toolkit`, commit `7ef68dd` de 08/11/2026, sem mudança desde a última leitura).
Base congelada: `main` em `2dbbf6b` (22/12/2026), 26 testes passando, build compilando.
Branch de trabalho: `agente/planetas-acabamento-20261222`. Um executor (Claude, sessão de nuvem), sem Codex neste ambiente.

## Pedido (Felipe, 22/12 14:47)

Cinco itens da lista de 13:58, colados de volta. O item "fundo de estrelas" não veio: fica como está.

1. Aviso "Backend indisponível", logo quebrado no topo e dados de exemplo: API trocada por arquivo.
2. Restos da Emergent: título da aba, selo, PostHog.
3. Mais realismo: Vênus com nuvens; anéis finos em Urano, Netuno e Júpiter no lugar dos discos chapados.
4. Câmera: clicar na lista leva até o corpo; botão "Earth Focus" corrigido.
5. Acabamento: textos em português; teste no celular.

## Fatos, suposições e decisões

| Tipo | O quê | De onde vem |
|---|---|---|
| Fato | A lista real dos módulos da B4 não está no repositório, na memória nem em conversa anterior | `grep` em README, docs e TEST_PLAN; busca nas conversas (22/12) |
| Fato | Os nomes atuais ("Auth API", "Payment Gateway"...) vieram do modelo da Emergent | comentário em `solarSystemStore.js:50` |
| Fato | Em 390 px a lateral aberta deixa 102 px para a cena e a barra de controles vai de -128 a 518 px | `larguras.mjs` no build do `main` (onda 0) |
| Fato | Os presets "Earth Focus", "Aurora Focus" e "Satellite Ring" apontam para pontos fixos da escala antiga | `SolarSystemPhotorealistic.jsx`, bloco de presets |
| Fato | A foto das nuvens de Vênus do Solar System Scope (CC BY 4.0) está idêntica em dois repositórios públicos (md5 `cb5877be…`) | `ryh842487118-bot/orbit` e `ethanplusai/earth-moon-solar` |
| Decisão | Sem a lista real, os módulos do modelo ficam no arquivo marcados como exemplo e a tela mostra essa marca | regra do projeto: nada fake apresentado como real |
| Decisão | Sem backend a ficha é só leitura; com `REACT_APP_BACKEND_URL` tudo continua como antes | edição só existe onde há onde gravar |
| Decisão | "Parâmetros orbitais" saem da ficha no modo arquivo: eram números da escala antiga (Mercúrio a "8 AU") | `getDefaultObjects()` |
| Decisão | O foco passa a acompanhar o corpo (a Terra anda cerca de 1 unidade por segundo); sem isso ela sai do quadro em 3 s | `PLANETS.Earth`: órbita 36, velocidade 0,029 |
| Decisão | Anéis de Urano, Netuno e Júpiter: raios reais, largura exagerada para aparecer; não existe foto deles como a de Saturno | tabelas em `prep_texturas.py` |
| Decisão | "Satellite Ring" passa a ser calculado pelo raio do anel (mesma falha do "Earth Focus") | fora do pedido literal, mesmo defeito |
| Suposição | Tamanhos e órbitas continuam intocados | "mantem a escala" (22/12 12:35) |

## Contratos entre tarefas

- Dados: `frontend/public/dados/corpos.json` = `{ versao, corpos: [{ id, sceneKey, name, type, description, customFields: { moduleName, exemplo? } }] }`.
  `sceneKey` é o nome em inglês que a cena usa; `name` é o que aparece na tela.
- Store: `somenteLeitura` (true quando os dados vieram do arquivo) e `focoPedido` (`{ chave, n }`, muda a cada clique na lista).
- GLB: anel de cada planeta é a peça `<Planeta>_Anel` dentro do GLB do planeta (`Jupiter_Anel`, `Saturno_Anel`, `Urano_Anel`, `Netuno_Anel`), plano no equador.
- Rótulo na cena: nome do registro (pelo `sceneKey`), senão o nome em português da tabela da cena.

## Ondas

| ID | Tarefa | Arquivos | Depende | Verificação |
|---|---|---|---|---|
| **Onda 0** | | | | |
| T00 | Base: testes, build, capturas em 360/390/768/1440/1920 | — | — | 26 testes; `onda0/tela_*.jpg` olhadas |
| **Onda 1 — página e dados** | | | | |
| T11 | Página sem Emergent/PostHog; título, descrição e ícone B4 | `public/index.html` | T00 | `grep -ci "emergent\|posthog" build/index.html` = 0; nenhum pedido a `emergent.sh` ou `posthog.com` na carga |
| T12 | Arquivo de dados + store (`somenteLeitura`, sem aviso de backend) | `public/dados/corpos.json`, `store/solarSystemStore.js` + teste | T00 | testes novos do store; console sem "Error fetching scene" |
| T13 | Logo local no topo, exportar sem API, ficha só leitura com marca de exemplo | `Header.jsx`, `InfoPopup.jsx`, `Sidebar.jsx`, `App.js`, `App.test.js` | T12 | testes; logo com `naturalWidth > 0` no navegador |
| T14 | Textos em português na interface | `lib/rotulos.js`, `ControlsPanel.jsx`, `Sidebar.jsx`, `InfoPopup.jsx`, `AuroraPanel.jsx` | T13 | testes; captura olhada |
| **Onda 2 — 3D** | | | | |
| T21 | Vênus com nuvens; anéis finos de Júpiter, Urano e Netuno | `tools/blender/*`, `public/models/corpos/*.glb` | T00 | `gerar_tudo.sh` roda; prévia do Blender olhada |
| T22 | Cena: anéis vindos do GLB, rótulos em português e módulo pelos dados | `SolarSystemPhotorealistic.jsx`, `corpos3d.js` | T12, T21 | fotos da cena olhadas (Vênus, Júpiter, Urano, Netuno) |
| **Onda 3 — câmera** | | | | |
| T31 | Foco que acompanha o corpo; clique na lista foca | `SolarSystemPhotorealistic.jsx`, `Sidebar.jsx`, store | T22 | no navegador: clicar "Terra" na lista e a Terra continuar no centro 6 s depois |
| T32 | Presets "Earth Focus", "Aurora Focus" e "Satellite Ring" | `SolarSystemPhotorealistic.jsx` | T31 | idem, pelo botão |
| **Onda 4 — celular** | | | | |
| T41 | Lateral, ficha, painel Aurora e barra de controles em tela pequena | `App.js`, `Sidebar.jsx`, `InfoPopup.jsx`, `ControlsPanel.jsx`, `AuroraPanel.jsx` | T14, T31 | `larguras.mjs`: nenhuma peça fora da tela em 360 e 390; capturas olhadas |
| **Onda 5 — validação** | | | | |
| T51 | Testes, build com `CI=true`, matriz de larguras, console, sem WebGL, sem JavaScript, movimento reduzido, teclado | — | todas | saída dos comandos no `RESULTADO.md` |
| T52 | Revisão independente por agente novo (prompt 03 do kit: lentes por risco, achado só com cenário de falha) | — | T51 | achados respondidos um a um |
| T53 | Commit e relatório; publicação só com o OK do Felipe | — | T52 | — |

## Mudanças em relação ao plano

Registradas com o motivo em [RESULTADO.md](RESULTADO.md): "Satellite Ring" virou um satélite por clique (a vista fixa calculada
pelo raio do anel mostrava quase só espaço vazio); o foco gira com o corpo em volta do Sol (achado da revisão); entraram o aviso
sem WebGL, o conserto das fotos das fichas e o decodificador Draco local.
