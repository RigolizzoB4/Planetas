# Sistema Solar B4 - Visualização 3D Interativa

## 📌 Descrição
Simulação interativa 3D do Sistema Solar com metáfora ERP/APIs, construída com React, Three.js e FastAPI.

**Arquitetura e nomes de arquivos:** veja **[docs/ARQUITETURA_PROJETO.md](docs/ARQUITETURA_PROJETO.md)**. **Handoff para Claude/outro assistente:** **[docs/HANDOFF_CLAUDE.md](docs/HANDOFF_CLAUDE.md)**.

![Grupo B4](frontend/public/logo-b4-branco.png)

## ✨ Funcionalidades

### 🌟 Cena 3D
- **Sol Central**: Representa o FX, o sistema núcleo, com camadas internas (núcleo, zona radiativa, zona convectiva, fotosfera)
- **Corte Transversal**: Visualize a estrutura interna do Sol com logo B4 FX
- **9 Planetas**: Mercúrio → Plutão (planeta anão) com órbitas elípticas e animação
- **9 Satélites**: as ferramentas que orbitam o FX, no anel pontilhado
- **Cinturão de Asteroides**: Entre Marte e Júpiter

### 🎮 Controles
- **No alto**: as cápsulas da jornada, nos mesmos lugares: Som, Filme, Jornada e Menu, que abre e fecha a lista
- **Nomes** (`three/nomes.js`): o de cada planeta, com a área, fica na tela enquanto ele estiver nela; o de cada lua e satélite é menor e procura lugar em volta. Todo nome se clica, como o corpo
- **Barra**: Pausar, Nomes (liga e desliga os das luas e dos satélites), Aproximar e Afastar, com o nome à vista. Em "Mais" ficam girar por botão, a vista de cima, as órbitas, o corte do Sol e a tela cheia
- **Sem arrastar**: com o foco na cena, as setas giram, e `+` e `−` aproximam e afastam (`lib/gestos.js`)
- **Perto de um planeta**: aparece "Ver o sistema inteiro"
- **Lista**: os planetas e o que cada um é na B4, as etapas da operação, as áreas de apoio e uma busca que também acha as perguntas dos cursos

### 📊 Painel de Informações
- Ficha de cada planeta, lua e satélite: o nome da área, o que o corpo é, o que acontece ali, a lição, as curiosidades, a ferramenta, as etapas e o curso da área
- Aberta num mundo da jornada, a ficha é uma folha na cor dele, com contraste de 4,5:1 conferido em teste (`lib/papel.js`)
- Com o backend ligado, a ficha também edita: Nome, Descrição, Imagem, Tipo de API, Endpoints
- Versionamento de edições
- Upload de imagens

### 💾 Backend API
- REST API completa para objetos e cena
- Persistência em MongoDB

## 🌐 Ver online

- **Local (no seu PC):** depois de rodar `yarn start` no frontend, acesse **[http://localhost:3000](http://localhost:3000)**.
- **Produção:** o site está no **Produção**. Toda vez que você publica (ver abaixo), o Produção atualiza sozinho em 1–2 minutos.

---

## ☁️ Publicar o site (um comando)

Para colocar suas alterações no ar:

1. Abra o terminal na **pasta do projeto** (onde está este README).
2. Rode **um** destes comandos:

   ```powershell
   npm run deploy
   ```
   ou, no PowerShell:
   ```powershell
   .\deploy.ps1
   ```

3. (Opcional) Se quiser uma mensagem de commit: `.\deploy.ps1 "Descrição da alteração"`.

O script envia tudo para o GitHub; o **Produção faz o deploy automaticamente** em seguida. Não precisa clicar em nada no Produção — só dar push.

**Resumo:** você altera o código aqui → roda `npm run deploy` → o site na nuvem atualiza sozinho.

Tudo o que o site mostra (texturas, modelos, fotos, fontes, voz e trilha) está em `frontend/public/` e sai do próprio site:
a página não chama nenhum outro endereço. Os links para fora são os dos cursos, no portal da empresa, o do site da B4 e os das licenças, no painel de créditos.

---

## 🚀 Como Executar

### Requisitos
- Node.js 18+
- Python 3.9+
- MongoDB

### Frontend
```bash
cd frontend
yarn install
yarn start
```

### Backend
```bash
cd backend
pip install -r requirements.txt
uvicorn server:app --reload --host 0.0.0.0 --port 8001
```

### Variáveis de Ambiente

Copie os exemplos e ajuste se necessário:

- **Frontend:** `cp frontend/.env.example frontend/.env`
- **Backend:** `cp backend/.env.example backend/.env`

**Frontend (.env)** — `REACT_APP_BACKEND_URL=http://localhost:8001`

### Sem backend: os dados vêm de um arquivo

Sem `REACT_APP_BACKEND_URL` (é assim que o site está publicado na Vercel), a lista e as fichas vêm de
[`frontend/public/dados/corpos.json`](frontend/public/dados/corpos.json) e ficam só para leitura.
É nesse arquivo que se troca o nome, a descrição e o módulo de cada corpo:

- `sceneKey` é o nome que a cena 3D usa para achar o corpo e não muda;
- `name` é o nome do corpo celeste: aparece na lista, na ficha e no nome escrito na cena. `description` diz o que o corpo é ("Lua de Plutão…") e fica embaixo do título
  da ficha; `customFields.curiosidades` são as frases curtas que a ficha lista;
- `customFields.moduleName` é a área da B4 que o corpo representa, com o mesmo nome que a viagem usa naquela parada: a ficha,
  a lista e o rótulo dizem "Marte · Checagem";
- `customFields.ferramenta` é o programa usado ali; `papel`, o que acontece ali, em duas ou três frases;
- `customFields.gates` são as etapas da operação e as áreas de apoio que ficam no corpo. O nome e o texto delas saem das listas
  `esteira` e `apoio`, uma vez só, para a ficha e para a lista;
- `customFields.exemplo: true` marca um módulo ilustrativo e mostra o aviso "exemplo" na ficha, na lista e no rótulo.

As perguntas dos cursos que a busca acha ficam em [`perguntas.json`](frontend/public/dados/perguntas.json), por curso e por planeta, sem a
resposta. O arquivo só é baixado quando alguém busca. O curso de cada área aparece só na ficha dela.

Com `REACT_APP_BACKEND_URL` definido, os dados vêm da API e a ficha pode ser editada; se a API não responder,
entra o mesmo arquivo, com um aviso na tela. O conteúdo real da B4 está só no arquivo: o backend, que não está
publicado, ainda cria os módulos do modelo inicial, marcados como "exemplo".

**Backend (.env)** — `MONGO_URL`, `DB_NAME`, `CORS_ORIGINS` (ver `backend/.env.example`). Se não definir, backend usa `mongodb://localhost:27017` e `solar_system_b4` por padrão.

### Testes

```bash
pip install -r backend/requirements-dev.txt
pytest backend/tests
```

Os testes iniciam uma API em `127.0.0.1` com um banco em memória novo a cada execução. A suíte usa essa instância mesmo quando o ambiente tem `REACT_APP_BACKEND_URL` ou `MONGO_URL` configurados.

Frontend (casca da interface, sem a cena 3D):

```bash
cd frontend
CI=true npx craco test --watchAll=false
```

Ponta a ponta, com a cena 3D e a viagem: [`frontend/e2e/README.md`](frontend/e2e/README.md).

## 🏗️ Arquitetura

```
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── three/
│   │   │   │   └── SolarSystem.jsx    # Cena 3D principal
│   │   │   └── ui/
│   │   │       ├── Header.jsx
│   │   │       ├── Sidebar.jsx
│   │   │       ├── ControlsPanel.jsx
│   │   │       └── InfoPopup.jsx
│   │   ├── store/
│   │   │   └── solarSystemStore.js    # Estado global (Zustand)
│   │   └── App.js
│   └── package.json
├── backend/
│   ├── server.py                       # FastAPI app
│   └── requirements.txt
└── README.md
```

## 🎨 Design System

- **Tema**: Espacial escuro
- **Cores primárias**: Laranja solar (#FDB813), Cyan (#4FC3F7)
- **Fontes**: Space Grotesk, Exo 2
- **UI**: Glass-morphism panels com backdrop-blur

## 📡 API Endpoints

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| GET | `/api/objects` | Lista todos os objetos |
| GET | `/api/objects/:id` | Objeto específico |
| POST | `/api/objects` | Criar/atualizar objeto |
| PUT | `/api/objects/:id` | Atualizar objeto |
| DELETE | `/api/objects/:id` | Remover objeto |
| GET | `/api/scene` | Manifesto da cena |
| POST | `/api/scene` | Salvar cena |
| POST | `/api/upload` | Upload de imagem |

## 🔗 Metáfora: o que cada planeta é na B4

O Sol é o FX, o sistema da casa. Em volta dele, cada parada da viagem é uma área da empresa, e as luas e satélites do anel são as
ferramentas que elas usam. Quem manda é [`frontend/public/dados/corpos.json`](frontend/public/dados/corpos.json): é lá que se edita, e um
teste confere que cada etapa aponta o planeta em que a nave para.

| Corpo | Na B4 | Ferramenta | Etapas |
|---|---|---|---|
| Sol | FX | | todas |
| Mercúrio | Comercial | Cadastro de Cedentes | G0–G1 |
| Lua | Informação de Mercado e Crédito | Serasa Experian | G2, G3 e G3.5 |
| Titã | Formalização e Jurídico | QCertifica | G4 |
| Vênus | Portal do cliente | www.b4.com.br | G5 |
| Marte | Checagem | Contatos de Sacados | G5 |
| Júpiter | Mesa de Operações e o fundo | Gestor de Recursos | G6, G7 e G8, e o Financeiro |
| Saturno | Checagem da entrega | Agendamento de Checagem | G9 |
| Urano | Monitoramento | Alarme de atraso (Sino) | G10 |
| Netuno | Cobrança e Recuperação | Score | G11 e G12 |
| Plutão | Controladoria e RI | Extrato de Operações | G13 e G14 |
| Terra | Academia B4 | Portal da Academia | Governança, RH, Tecnologia, Marketing e Secretaria |

| Lua ou satélite | O que faz | Ferramenta |
|---|---|---|
| Fobos | Pesquisa de compradores | AllCheck |
| Deimos | Dados cadastrais | Assertiva |
| Europa | Prevenção à lavagem de dinheiro | programa de compliance |
| Ganimedes | Painéis de gestão | Power BI |
| Calisto | Análise de empresas | CreditHub |
| Encélado | Tarefas do Comercial | Monday.com |
| Jason-2 | Documentos e reuniões | Microsoft 365 |

A Aurora 7 é a nave da viagem guiada; a Parker Solar Probe e nove luas (Io, Mimas, Reia, Titânia, Oberon, Miranda, Tritão, Proteu e Caronte) ficam só com a ficha do próprio corpo. No satélite de um curso,
`customFields.satelite` é o nome escrito na cena. O site e este repositório são públicos.

## 🚀 A jornada e o filme

A primeira tela é a abertura da **jornada**: rolando (roda, dedo, setas, índice ou menu), passa-se por um mundo de cada vez, com o céu na
cor dele, o nome da área em letras gigantes atrás do planeta, uma frase, a lição e a ficha. Dela saem o filme, as lições e a exploração, e a
volta é sempre ao mesmo mundo. Os gestos e a página ficam em `lib/rolagem.js` e `ui/Jornada.jsx`; a câmera, em `three/jornada.js`; a pintura
dos mundos, em `three/mundos.js`; os textos, em `viagem/jornada.json`. O som só toca para quem o liga (`lib/ambiente.js`): a trilha
`public/viagem/jornada/trilha.m4a` e, por cima, a voz de cada parada (`sun.m4a`, `mars.m4a`…), se os arquivos existirem.

A página baixa perto de 4 MB até responder e 7 MB até o fim da jornada. As peças do filme, mais 17 MB, só chegam quando alguém o pede. O
vídeo pronto (`public/viagem/filme/`) é de uso interno e não vai para o repositório: onde ele não está, o filme passa em 3D, sem aviso.

O **filme** conta a história em cerca de oito minutos. Uma fábrica
vendeu toda a produção; quem comprou só paga em noventa dias, e a nova produção precisa de matéria-prima em quinze. As três vendas são três luzes, que
sobem da Terra à noite e entram na nave com o comandante. Uma delas é falsa, e ninguém a bordo sabe. A Dora, a voz da nave, leva as três
por cada área, na ordem da esteira: o gerente comercial prospecta e visita a fábrica com o superintendente; a Informação de Mercado acha dois atrasos, que a fábrica explica; o Crédito propõe menos do que ela pediu, e o Comitê
aprova; as três notas passam, até a falsa; em Marte, um telefonema denuncia a fraude, a luz falsa se apaga e tudo trava; em Júpiter, a
fábrica mostra que foi enganada, o fundo compra as outras duas, e a nova produção começa no dia quinze. No dia noventa, uma é paga, e a maior,
não. O que convence o comprador é o canhoto, com a assinatura dele, e o dinheiro vai direto para o fundo. A B4 não grava ligação: nenhum
texto, quadro ou imagem do site pode dizer que grava. Só o comandante aparece; as outras pessoas são voz ao telefone. A operação é um exemplo: prazos e valores são ilustrativos.

Entre uma cena e outra vêm as **lições** (`"aula": 1` no roteiro): o conceito daquele ponto, a tecnologia que a área usa e a resposta das
perguntas dos cursos, sempre com um **quadro** que acende junto com a voz (`ui/Quadro.jsx`). O papel de cada área da empresa também está
nelas, e cada uma se assiste no mundo dela. Dá para pausar, trocar de parada pela lista ou sair. Os cursos só são oferecidos no fim, com o link de cada aula.
Alçadas, limites, percentuais e nomes de ferramentas entram por decisão do Grupo B4; nomes de pessoas, metas e dados de clientes, não.

Quem pede menos movimento no aparelho recebe a viagem em imagens paradas, uma por plano, com a mesma voz e a mesma legenda; na
abertura dá para ligar o movimento. Sem WebGL não há viagem: ficam a lista e as fichas. E se a placa de vídeo ficar sem memória
no caminho, a viagem para e um aviso oferece abrir de novo, com texturas menores. No Windows, `texturasLeves.js` cria as texturas de um
jeito que ocupa um terço a menos dessa memória, com a mesma imagem. Em todos os sistemas, a imagem de cada textura é fechada assim que
sobe para a placa: a página passou de 660 para 360 MB de memória comum (medido no Chromium, em 1920 × 1080).

No computador, a cena do filme é desenhada com quatro amostras por ponto, para a beira dos planetas não virar escada. Elas são juntadas uma vez
por quadro, logo depois da cena e sem a profundidade (`criarAmostras`, em `acabamento.js`), e a cor do filme entra no mesmo passo que leva a
imagem à tela. Numa placa Intel Iris Xe, em 1920 × 1080, o quadro caiu de 20 a 27 ms para 10 a 19 ms na placa, com a mesma imagem;
no primeiro minuto, o mais pesado, de 44 para 49 quadros por segundo.

O código fica em `frontend/src/components/three/viagem/`. O que se edita é o `roteiro.json`; o resto é gerado:

| Mudou | Rode |
|---|---|
| Plano, corte ou enquadramento | nada: `planos.js` tem um plano por linha, cortado nas falas. Dois enquadramentos parecidos do mesmo assunto não se cortam (a imagem dá um tranco): viram um plano só, com o andamento em `ritmo`; e `funde` dissolve a imagem anterior nos primeiros segundos do plano (`fusao.js`). Os testes conferem buracos, colisões e a direção da nave |
| Texto falado, legenda ou quadro (`roteiro.json`) | `tools/viagem/gerar_audio.sh` (OmniVoice BR-PT, wav2vec2 em português e FFmpeg): grava só as falas que mudaram, mede o instante de cada palavra e refaz a trilha e o `tempos.json`. Se avisar que a voz engoliu uma palavra, troque em `sementes` o número daquela tomada: ela é dita de novo. Mudou só o quadro ou o fundo de uma lição: nada |
| A voz da Dora | a amostra `tools/viagem/vozes/cerimonia.flac`, o texto dela em `tools/viagem/voz.py` e, depois, `gerar_audio.sh` |
| Cabine ou escotilha | `tools/viagem/cabine.py` e `escotilha.py` (Blender), depois `cabine_web.sh` |
| Traje do comandante | `tools/viagem/astronauta_tinta.py` e `astronauta.py` (Blender, a partir do traje Z2 da NASA), depois `emblema_maior.mjs`, `braco_que_segura.mjs`, `luvas_claras.mjs` e `pernas_soltas.mjs` |
| A fábrica, os documentos da visita e o celular do comprador | `tools/viagem/papeis.py` (Pillow) e `fabrica.py` (Blender), depois `fabrica_web.py`, que também dá mata à serra e luzes variadas à cidade e guarda as palavras que trocam na tela do celular |
| O corredor atrás do comandante, no contraplano | `tools/viagem/fundo_do_piloto.py` (Blender) |
| Vídeo da viagem | `tools/viagem/filmar.mjs` (Playwright e FFmpeg) |

## 🎓 Os cursos

Cada curso da Academia B4 é um satélite clicável, com o modelo de uma sonda ou telescópio diferente, em volta do corpo da
área a que serve. A ficha traz o nome do curso, os títulos dos módulos, o curso anterior, o seguinte e o botão que abre a aula no
portal da empresa. Na viagem, os sete só aparecem no fim, na ordem recomendada. As aulas em si ficam no portal. Textos e links ficam em
`frontend/public/dados/corpos.json` (tipo `curso`); as órbitas, em `frontend/src/components/three/orbitasDosCursos.js`.

## 📜 Atribuição

- Mapas das luas e modelos 3D da Aurora 7, das sondas Parker Solar Probe e Jason-2, dos satélites dos cursos (MESSENGER, LRO, MRO, Cassini, Hubble, Landsat 8 e TDRS) e do traje espacial Z2, sem as insígnias da agência: [NASA 3D Resources](https://github.com/nasa/NASA-3D-Resources) (domínio público / NASA Media Guidelines).
- Mapas de perto da Lua (LRO), de Mercúrio (MESSENGER), de Plutão (New Horizons), da Terra de dia e de noite (Blue Marble e Black Marble), as alturas de Marte (MOLA) e o céu com a Via Láctea (Deep Star Maps 2020): NASA e USGS Astrogeology. A lista, com o arquivo de origem de cada um, está em [`tools/blender/fontes/ORIGEM.md`](tools/blender/fontes/ORIGEM.md).
- Mapas do Sol, de Mercúrio, de Vênus, das nuvens da Terra, de Marte, de Júpiter, de Saturno e seu anel, de Urano e de Netuno: [Solar System Scope](https://www.solarsystemscope.com/textures/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), com cor e nitidez alteradas.
- Mapas de Plutão: NASA/Johns Hopkins APL/SwRI. Estrelas: NASA/Goddard SVS e ESA/Gaia/DPAC. Relevo de Mercúrio e Plutão: cortesia do U.S. Geological Survey.
- NASA, USGS e ESA não participam deste site nem o endossam. As marcas citadas pertencem a seus donos.
- O site mostra estes créditos em um painel próprio (`ui/Creditos.jsx`), que abre no rodapé ou em qualquer link para `#creditos`.
- Anéis finos de Júpiter, Urano e Netuno: desenhados a partir dos raios medidos de cada anel, com largura e brilho exagerados para aparecerem na tela.
- Fotos das fichas dos planetas: feitas aqui, com os mesmos mapas (`tools/blender/fotos_das_fichas.py`).
- Fontes Exo 2 e Space Grotesk: SIL Open Font License 1.1, em [`frontend/public/fontes/`](frontend/public/fontes/ORIGEM.md).
- Sol, planetas e luas são montados no Blender e exportados em GLB leve: veja [`tools/blender/README.md`](tools/blender/README.md).
- A fábrica da história é inventada, e tudo o que aparece nela foi modelado aqui (`tools/viagem/fabrica.py`). Os papéis e o celular não trazem dado de ninguém.
<!-- VOZ -->
- Vozes da Dora e de quem fala ao telefone: criadas por computador, sem copiar ninguém, com o [OmniVoice BR-PT v1.5](https://huggingface.co/edwixx/omnivoice-brpt-v15) (publicado como Apache 2.0 em 28/05/2026), treinado só com português do Brasil. O modelo de origem, k2-fsa/OmniVoice, declara os pesos dele sem uso comercial (CC-BY-NC) desde 03/07/2026: uso interno; antes de mostrar a clientes, confirmar com os autores ou trocar a voz. O codificador de áudio dele é o do Higgs Audio 2, de licença própria, para uso com até 100 mil usuários por ano: Built with Higgs Materials licensed from Boson AI USA, Inc., Copyright Boson AI USA, Inc., All Rights Reserved and Meta Llama 3 licensed under the Meta Llama 3 Community License, Copyright Meta Platforms, Inc., All Right Reserved.
- Inspiração visual: [NASA Eyes](https://science.nasa.gov/eyes/).

## 📄 Licença

Código: MIT. Textos, voz, roteiro e marca B4: direitos reservados. Material de terceiros: ver [Atribuição](#-atribuição).
1