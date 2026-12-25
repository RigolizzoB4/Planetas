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
- **Tempo**: Play/Pause, velocidade ajustável (0.1x - 5x)
- **Câmera**: 5 presets (Visão Geral, Foco no Sol, Terra, Satélites, Top View)
- **Modo de Visualização**: 3D ou 2D (vista superior)
- **Orbit Controls**: Zoom, pan, rotação com mouse

### 📊 Painel de Informações
- Popup editável ao clicar em objetos
- Campos: Nome, Descrição, Imagem, Tipo de API, Endpoints
- Versionamento de edições
- Upload de imagens

### 💾 Backend API
- REST API completa para objetos e cena
- Persistência em MongoDB
- Export de cena em JSON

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
a página não chama nenhum outro endereço. O único link para fora é o botão que abre a aula do curso no portal da empresa.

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
- `name` é o nome do corpo celeste: aparece na lista, na ficha e no rótulo do planeta. `description` fala do corpo e aparece na ficha;
- `customFields.moduleName` é o módulo da B4 que o corpo representa: aparece embaixo do nome no rótulo do planeta
  e é o próprio rótulo nos satélites do anel;
- `customFields.papel`, `esteira` e `ligacao` são as três linhas da ficha: o que o módulo faz, em que gate da
  esteira ele entra e como se liga ao FX. A busca da lista também olha para elas (procure por `G5`, por exemplo);
- `customFields.exemplo: true` marca um módulo ilustrativo e mostra o aviso "exemplo" na ficha, na lista e no rótulo.

O que cada corpo representa:

| Corpo | Representa |
|---|---|
| Sol | o FX, sistema núcleo das operações |
| Planetas | módulos do FX, do Sol para fora na ordem em que entram na esteira |
| Satélites do anel | ferramentas que orbitam o FX |
| Aurora 7 | a Academia B4 e a nave da viagem guiada |
| Parker Solar Probe | não é módulo: fica com a ficha do próprio corpo |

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

## 🔗 Metáfora: o FX e o que orbita em volta

O Sol é o FX. Os planetas são módulos do FX, do Sol para fora na ordem em que entram na esteira (gates G0 a G14).
Os satélites do anel são as ferramentas que orbitam o FX. A lista vale enquanto
[`frontend/public/dados/corpos.json`](frontend/public/dados/corpos.json) disser o mesmo: é lá que se edita.

| Corpo celeste | Módulo | Na esteira |
|---------------|--------|------------|
| Sol | FX | toda a esteira |
| Mercúrio | Cadastro de Cedentes | G0–G1 |
| Vênus | Portal do Cliente | início de cada operação |
| Terra | Curva B/C | depois da entrada das notas fiscais |
| Marte | Contatos de Sacados | G5 e G9 |
| Júpiter | Gestor de Recursos | G6 |
| Saturno | Agendamento de Checagem | G9 |
| Urano | Sistema Sino | G10 |
| Netuno | Score | G10 |
| Plutão | Extrato de Operações | G14 |
| Aurora 7 | Academia B4 | antes e ao longo da esteira |

Os satélites do anel são descritos pela função, sem marca de fornecedor. O site e este repositório são públicos.

| Satélite do anel | Ferramenta | Na esteira |
|------------------|------------|------------|
| Lua | Birô de Crédito | G2 e G10 |
| Fobos | Consulta de Compradores | G2 e G5 |
| Deimos | Dados Cadastrais | G2 e G5 |
| Europa | Prevenção à Lavagem de Dinheiro | G2 |
| Calisto | Análise de Empresas | G3 |
| Titã | Assinatura Digital | G4 |
| Ganimedes | Painéis de Gestão | G14 |
| Encélado | Gestão Comercial | G0–G1 |
| Jason-2 | Comunicação e Documentos | todas as áreas |

## 🚀 A viagem guiada

Um convite abre a viagem. A luz de uma fábrica sobe da Terra à noite, chega à palma da mão do comandante e vai dela para a
nave; o volante da escotilha gira, a porta abre e a mesma tomada, sem corte, termina na cadeira do piloto. A partir daí a
Dora, a voz da nave, conta a história dessa luz, uma venda a prazo, por cada área da B4. Branca, ela é a receber; dourada, é
dinheiro; vermelha, está atrasada; azulada, é nota fria. Uma tela da cabine conta os dias até sexta, quando os salários vencem.
Em Júpiter, o fundo compra a venda, e o dinheiro desce até a fábrica, que acende. Na doca do comprador, uma lâmpada mostra a
mercadoria e o comprovante assinado; a Checagem liga, e ele confirma. No dia noventa ele não paga: a cabine perde a luz, com todas
as vendas na janela, e a que atrasou é a nossa; aí tudo fica vermelho, a Cobrança liga, e ele promete pagar. No dia noventa e dois
o dinheiro vai dele direto para o fundo, e na nave a luz vira ouro. Depois dos satélites da Academia, o dia nasce na fábrica, e
o comandante estende a mão, com uma luz nova, para quem assiste. No fim, um painel traz as oito paradas:
tocar numa termina a viagem ali, com a ficha aberta. São 3 min 53 s, e dá para pular a qualquer momento. Só o comandante aparece; a
visita do Comercial e as ligações ao comprador são contadas por objetos. A operação é um exemplo: prazos e valores são ilustrativos.

Quem pede menos movimento no aparelho recebe a viagem em imagens paradas, uma por plano, com a mesma voz e a mesma legenda; no
convite dá para ligar o movimento. Sem WebGL não há viagem: ficam a lista e as fichas. E se a placa de vídeo ficar sem memória
no caminho, a viagem para e um aviso oferece abrir de novo, com texturas menores.

O código fica em `frontend/src/components/three/viagem/`. O que se edita é o `roteiro.json`; o resto é gerado:

| Mudou | Rode |
|---|---|
| Plano, corte ou enquadramento | nada: `planos.js` tem um plano por linha, cortado nas falas. Os testes conferem buracos, colisões e a direção da nave |
| Texto falado ou legenda (`roteiro.json`) | `tools/viagem/gerar_audio.sh` (OmniVoice BR-PT, wav2vec2 em português e FFmpeg): grava só os capítulos que mudaram, mede o instante de cada palavra e refaz a trilha e o `tempos.json` |
| A voz da Dora | a amostra `tools/viagem/vozes/dora.flac`, o texto dela em `tools/viagem/voz.py` e, depois, `gerar_audio.sh` |
| Cabine ou escotilha | `tools/viagem/cabine.py` e `escotilha.py` (Blender), depois `cabine_web.sh` |
| Traje do comandante | `tools/viagem/astronauta_tinta.py` e `astronauta.py` (Blender, a partir do traje Z2 da NASA), depois `emblema_maior.mjs`, `braco_que_segura.mjs`, `luvas_claras.mjs` e `pernas_soltas.mjs` |
| A fábrica, os documentos da visita e o celular do comprador | `tools/viagem/papeis.py` (Pillow) e `fabrica.py` (Blender), depois `fabrica_web.py`, que também dá mata à serra e luzes variadas à cidade e guarda as palavras que trocam na tela do celular |
| O corredor atrás do comandante, no contraplano | `tools/viagem/fundo_do_piloto.py` (Blender) |
| Vídeo da viagem | `tools/viagem/filmar.mjs` (Playwright e FFmpeg) |

## 🎓 Os cursos

Cada curso da Academia B4 é um satélite clicável, com o modelo de uma sonda ou telescópio diferente, em volta do corpo da
área a que serve. A ficha e o painel à direita da viagem trazem o nome do curso, os títulos dos módulos, o curso anterior, o
seguinte e o botão que abre a aula no portal da empresa. O conteúdo das aulas não está aqui. Textos e links ficam em
`frontend/public/dados/corpos.json` (tipo `curso`); as órbitas, em `frontend/src/components/three/orbitasDosCursos.js`.

## 📜 Atribuição

- Mapas das luas e modelos 3D da Aurora 7, das sondas Parker Solar Probe e Jason-2, dos satélites dos cursos (MESSENGER, LRO, MRO, Cassini, Hubble, Landsat 8 e TDRS) e do traje espacial Z2, sem as insígnias da agência: [NASA 3D Resources](https://github.com/nasa/NASA-3D-Resources) (domínio público / NASA Media Guidelines).
- Mapas de perto da Lua (LRO), de Mercúrio (MESSENGER), de Plutão (New Horizons), da Terra de dia e de noite (Blue Marble e Black Marble), as alturas de Marte (MOLA) e o céu com a Via Láctea (Deep Star Maps 2020): NASA e USGS Astrogeology. A lista, com o arquivo de origem de cada um, está em [`tools/blender/fontes/ORIGEM.md`](tools/blender/fontes/ORIGEM.md).
- Fotos do Sol, de Vênus, de Marte, de Júpiter, de Saturno e seu anel, de Urano e de Netuno: [Solar System Scope](https://www.solarsystemscope.com) - CC BY 4.0, com ajustes de cor e nitidez.
- O uso desse material não significa que a NASA ou o USGS apoiem o Grupo B4 ou este site.
- Anéis finos de Júpiter, Urano e Netuno: desenhados a partir dos raios medidos de cada anel, com largura e brilho exagerados para aparecerem na tela.
- Fotos das fichas dos planetas: feitas aqui, com os mesmos mapas (`tools/blender/fotos_das_fichas.py`).
- Fontes Exo 2 e Space Grotesk: SIL Open Font License 1.1, em [`frontend/public/fontes/`](frontend/public/fontes/ORIGEM.md).
- Sol, planetas e luas são montados no Blender e exportados em GLB leve: veja [`tools/blender/README.md`](tools/blender/README.md).
- A fábrica da história é inventada, e tudo o que aparece nela foi modelado aqui (`tools/viagem/fabrica.py`). Os papéis e o celular não trazem dado de ninguém.
- Vozes da Dora e do comprador: criadas por computador, sem copiar ninguém, com o [OmniVoice BR-PT v1.5](https://huggingface.co/edwixx/omnivoice-brpt-v15) (Apache 2.0), treinado só com português do Brasil. O codificador de áudio dele é o do Higgs Audio 2, de licença própria, para uso com até 100 mil usuários por ano: Built with Higgs Materials licensed from Boson AI USA, Inc., Copyright Boson AI USA, Inc., All Rights Reserved and Meta Llama 3 licensed under the Meta Llama 3 Community License, Copyright Meta Platforms, Inc., All Right Reserved.
- Inspiração visual: [NASA Eyes](https://science.nasa.gov/eyes/).

## 📄 Licença

MIT License - Grupo B4
1