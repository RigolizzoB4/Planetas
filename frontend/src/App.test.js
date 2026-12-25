import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { toast } from 'sonner';
import App from './App';
import { useSolarSystemStore, API_URL } from './store/solarSystemStore';

// A cena 3D precisa de WebGL e o toast de matchMedia, que o jsdom nao tem;
// aqui so interessa a casca da interface.
jest.mock('./components/three/SolarSystemPhotorealistic', () => () => null);
jest.mock('./components/ui/sonner', () => ({ Toaster: () => null }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

// Sem @testing-library: avisa o React de que os testes usam act().
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const estadoInicial = useSolarSystemStore.getInitialState();
let container;
let root;

beforeEach(async () => {
  // Sem backend: os corpos vem do arquivo de dados do site; aqui ele chega vazio.
  global.fetch = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({ versao: 1, corpos: [] }) }));
  container = document.body.appendChild(document.createElement('div'));
  root = createRoot(container);
  await act(async () => root.render(<App />));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  useSolarSystemStore.setState(estadoInicial, true);
});

const porTestId = (id) => container.querySelector(`[data-testid="${id}"]`);
const clicar = (elemento) => act(() => elemento.dispatchEvent(new MouseEvent('click', { bubbles: true })));
const objeto = {
  id: 'obj-1', name: 'Earth', type: 'planet', description: 'antes', imageUrl: null, version: 1,
  customFields: { moduleName: null, endpoints: ['/a'], apiType: 'REST', status: 'active', extra: { dono: 'B4' } },
};
const editar = () => clicar(container.querySelector('svg.lucide-pen-line').closest('button'));
// Editar so existe com backend: sem ele os dados vem do arquivo e a ficha e so de leitura.
const comBackend = () => act(() => useSolarSystemStore.setState({ somenteLeitura: false }));
const abrirEmEdicao = () => {
  comBackend();
  act(() => useSolarSystemStore.getState().setSelectedObject(objeto));
  editar();
};

describe('main', () => {
  test('em tela larga reserva o espaco da barra lateral aberta e ocupa tudo quando ela fecha', () => {
    const main = container.querySelector('main');
    expect(main.className).toBe('absolute inset-0 pt-14 md:pl-72');

    clicar(porTestId('sidebar-toggle'));
    expect(main.className).toBe('absolute inset-0 pt-14 pl-0');
  });
});

describe('ControlsPanel', () => {
  const presets = () => [...container.querySelectorAll('[data-testid^="preset-"]')];

  test('mostra os 6 presets de camera, nesta ordem, cada um com o seu icone', () => {
    expect(presets().map((botao) => [botao.dataset.testid, botao.querySelector('svg').classList[1]])).toEqual([
      ['preset-overview', 'lucide-globe'],
      ['preset-sun-focus', 'lucide-sun'],
      ['preset-earth-focus', 'lucide-target'],
      ['preset-satellite-ring', 'lucide-orbit'],
      ['preset-top-view', 'lucide-scan-eye'],
      ['preset-olho-de-deus', 'lucide-eye'],
    ]);
  });

  test('clicar num preset muda a camera e destaca so ele', () => {
    const ativos = () => presets().filter((botao) => botao.className.includes('bg-[#F3AE3E]')).map((botao) => botao.dataset.testid);
    expect(ativos()).toEqual(['preset-overview']);

    clicar(porTestId('preset-top-view'));
    expect(useSolarSystemStore.getState().cameraPreset).toBe('Top View');
    expect(ativos()).toEqual(['preset-top-view']);
  });

  test('os presets aparecem com nome em portugues para quem usa leitor de tela', () => {
    expect(presets().map((botao) => botao.getAttribute('aria-label'))).toEqual([
      'Visão geral', 'Foco no Sol', 'Foco na Terra', 'Anel de satélites', 'Vista de cima', 'Olho de Deus',
    ]);
  });

  test('clicar de novo no preset ja destacado pede a camera outra vez', () => {
    const pedido = () => useSolarSystemStore.getState().cameraPresetRequest;
    const antes = pedido();

    clicar(porTestId('preset-overview'));
    expect(useSolarSystemStore.getState().cameraPreset).toBe('Overview');
    expect(pedido()).not.toBe(antes);
  });
});

describe('acessibilidade', () => {
  // Botao sem aria-label, aria-labelledby, texto ou title nao tem nome para o leitor de tela (regra button-name do axe).
  const semNome = () => [...container.querySelectorAll('button')]
    .filter((b) => !(b.getAttribute('aria-label') || b.getAttribute('aria-labelledby') || b.textContent.trim() || b.getAttribute('title')))
    .map((b) => b.dataset.testid || b.outerHTML.slice(0, 60));

  test('todo botao tem nome na tela inicial, com a ficha aberta e na edicao da ficha', () => {
    expect(semNome()).toEqual([]);
    comBackend();
    act(() => useSolarSystemStore.getState().setSelectedObject(objeto));
    expect(semNome()).toEqual([]);
    editar();
    expect(semNome()).toEqual([]);
  });

  test('abrir a ficha leva o foco para ela e fechar devolve o foco a quem a abriu', () => {
    act(() => useSolarSystemStore.getState().setObjects([objeto]));
    const item = porTestId('sidebar-item-Earth');
    item.focus();
    clicar(item);

    const ficha = container.querySelector('[role="dialog"]');
    expect(ficha?.getAttribute('aria-label')).toBe('Earth');
    expect(document.activeElement).toBe(ficha);

    clicar(ficha.querySelector('svg.lucide-x').closest('button'));
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(item);
  });

  test('o conteudo da ficha recebe foco pelo teclado para poder rolar', () => {
    act(() => useSolarSystemStore.getState().setSelectedObject(objeto));
    expect(container.querySelector('[role="dialog"] [data-radix-scroll-area-viewport]').tabIndex).toBe(0);
  });

  test('a pagina declara o idioma pt-BR', () => {
    const html = require('fs').readFileSync(require('path').join(__dirname, '..', 'public', 'index.html'), 'utf8');
    expect(html).toContain('<html lang="pt-BR">');
  });
});

describe('Sidebar', () => {
  const terra = { id: 'terra', sceneKey: 'Earth', name: 'Terra', type: 'planet', customFields: { moduleName: 'User Interface', exemplo: true } };
  const aurora = { id: 'aurora-7', sceneKey: 'Aurora 7', name: 'Aurora 7', type: 'satellite', customFields: { moduleName: 'Nave B4 ERD-FX' } };

  test('clicar num item abre a ficha e manda a camera ate o corpo, pela chave da cena', () => {
    act(() => useSolarSystemStore.getState().setObjects([terra]));
    clicar(porTestId('sidebar-item-Earth'));

    expect(useSolarSystemStore.getState()).toMatchObject({ selectedObject: terra, infoPopupOpen: true, focoPedido: { chave: 'Earth', n: 1 } });
  });

  test('o tipo de cada item aparece em portugues', () => {
    act(() => useSolarSystemStore.getState().setObjects([terra, aurora]));
    expect(porTestId('sidebar-item-Earth').textContent).toContain('Planeta');
    expect(porTestId('sidebar-item-Aurora 7').textContent).toContain('Satélite');
  });

  test('avisa que os nomes de modulo sao ilustrativos so enquanto houver algum marcado como exemplo', () => {
    act(() => useSolarSystemStore.getState().setObjects([aurora]));
    expect(porTestId('aviso-modulos-exemplo')).toBeNull();

    act(() => useSolarSystemStore.getState().setObjects([terra, aurora]));
    expect(porTestId('aviso-modulos-exemplo')).not.toBeNull();
  });

  test('a busca acha o corpo pelo que o modulo faz e pelo gate da esteira', () => {
    const lua = { id: 'lua', sceneKey: 'Moon', name: 'Lua', type: 'satellite', customFields: { moduleName: 'Birô de Crédito', papel: 'Fonte oficial de score e protestos.', esteira: 'G2 · Informação de Mercado' } };
    act(() => useSolarSystemStore.getState().setObjects([terra, lua]));

    act(() => useSolarSystemStore.getState().setSearchQuery('protestos'));
    expect(porTestId('sidebar-item-Moon')).not.toBeNull();
    expect(porTestId('sidebar-item-Earth')).toBeNull();

    act(() => useSolarSystemStore.getState().setSearchQuery('g2'));
    expect(porTestId('sidebar-item-Moon')).not.toBeNull();
    expect(porTestId('sidebar-item-Earth')).toBeNull();
  });

  describe('painel da esteira', () => {
    const esteira = [
      { id: 'G2', rotulo: 'G2', nome: 'Pré-análise', area: 'Informação de Mercado + Compliance', bloco: 'Middle-Office', texto: 'Conhecer o cliente.' },
      { id: 'G8', rotulo: 'G8', nome: 'Liquidação', area: 'Financeiro', bloco: 'Back-Office', texto: 'O fundo paga o cedente.' },
    ];
    const lua = { id: 'lua', sceneKey: 'Moon', name: 'Lua', type: 'satellite', customFields: { moduleName: 'Birô de Crédito', gates: ['G2', 'G10'] } };
    const preparar = () => act(() => useSolarSystemStore.setState({ objects: [terra, lua], esteira }));

    test('sem esteira nos dados (modo com backend), o painel nao aparece', () => {
      act(() => useSolarSystemStore.getState().setObjects([terra, lua]));
      expect(porTestId('esteira')).toBeNull();
    });

    test('mostra um botao por etapa, na ordem dos dados', () => {
      preparar();
      const botoes = [...container.querySelectorAll('[data-testid^="gate-G"]')];
      expect(botoes.map((b) => b.textContent)).toEqual(['G2', 'G8']);
      expect(botoes.map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'false']);
    });

    test('escolher uma etapa mostra o texto dela e deixa na lista so os corpos que entram ali', () => {
      preparar();
      clicar(porTestId('gate-G2'));

      expect(porTestId('gate-G2').getAttribute('aria-pressed')).toBe('true');
      expect(porTestId('gate-ativo').textContent).toContain('G2 · Pré-análise');
      expect(porTestId('gate-ativo').textContent).toContain('Informação de Mercado + Compliance');
      expect(porTestId('gate-ativo').textContent).toContain('Conhecer o cliente.');
      expect(porTestId('sidebar-item-Moon')).not.toBeNull();
      expect(porTestId('sidebar-item-Earth')).toBeNull();
    });

    test('etapa sem corpo no mapa diz isso, em vez de deixar a lista vazia sem explicacao', () => {
      preparar();
      clicar(porTestId('gate-G8'));

      expect(porTestId('gate-ativo').textContent).toContain('Esta etapa não tem planeta próprio no mapa.');
      expect(container.querySelectorAll('[data-testid^="sidebar-item-"]')).toHaveLength(0);
    });

    test('clicar de novo na etapa ativa solta o filtro e a lista volta inteira', () => {
      preparar();
      clicar(porTestId('gate-G2'));
      clicar(porTestId('gate-G2'));

      expect(porTestId('gate-ativo')).toBeNull();
      expect(porTestId('sidebar-item-Earth')).not.toBeNull();
      expect(porTestId('sidebar-item-Moon')).not.toBeNull();
    });
  });

  test('campo fora do formato nos dados (numero no lugar de texto) nao derruba a busca', () => {
    const torto = { id: 'x', sceneKey: 'Moon', name: 'Lua', type: 'satellite', customFields: { moduleName: 'Birô de Crédito', esteira: 5, papel: ['G5'] } };
    act(() => useSolarSystemStore.getState().setObjects([terra, torto]));
    act(() => useSolarSystemStore.getState().setSearchQuery('g5'));

    expect(porTestId('sidebar')).not.toBeNull();
    expect(porTestId('sidebar-item-Moon')).toBeNull();
  });

  test('no celular, escolher um item fecha a lista para a cena aparecer', () => {
    const largura = window.innerWidth;
    window.innerWidth = 390;
    try {
      act(() => useSolarSystemStore.getState().setObjects([terra]));
      clicar(porTestId('sidebar-item-Earth'));
      expect(useSolarSystemStore.getState().sidebarOpen).toBe(false);
      expect(porTestId('sidebar-item-Earth')).toBeNull();
    } finally {
      window.innerWidth = largura;
    }
  });
});

describe('aviso de backend', () => {
  const aviso = () => container.textContent.includes('Backend indisponível');

  test('sem backend configurado nao ha aviso; com a API fora do ar o aviso aparece', () => {
    expect(aviso()).toBe(false);
    act(() => useSolarSystemStore.setState({ useOfflineFallback: true }));
    expect(aviso()).toBe(true);
  });
});

describe('ficha so de leitura (dados do arquivo do site)', () => {
  const ficha = () => container.querySelector('[role="dialog"]');
  const abrir = (obj) => act(() => useSolarSystemStore.getState().setSelectedObject(obj));

  test('nao oferece edicao, mostra tipo em portugues e marca o modulo ilustrativo', () => {
    abrir({ id: 'terra', sceneKey: 'Earth', name: 'Terra', type: 'planet', description: 'O nosso planeta.', customFields: { moduleName: 'User Interface', exemplo: true } });

    expect(ficha().getAttribute('aria-label')).toBe('Terra');
    expect(ficha().querySelector('button[aria-label="Editar ficha"]')).toBeNull();
    expect(ficha().textContent).toContain('Planeta');
    expect(ficha().textContent).toContain('User Interface');
    expect(ficha().querySelector('[data-testid="modulo-exemplo"]')).not.toBeNull();
    // Sem valor, "Tipo de API" e "Endpoints" nao aparecem vazios
    expect(ficha().textContent).not.toContain('Tipo de API');
    expect(ficha().textContent).not.toContain('Endpoints');
  });

  test('modulo que nao e exemplo aparece sem a marca', () => {
    abrir({ id: 'aurora-7', sceneKey: 'Aurora 7', name: 'Aurora 7', type: 'satellite', customFields: { moduleName: 'Nave B4 ERD-FX' } });
    expect(ficha().textContent).toContain('Satélite');
    expect(ficha().querySelector('[data-testid="modulo-exemplo"]')).toBeNull();
  });

  test('mostra o que o modulo faz, onde entra na esteira e como se liga ao FX', () => {
    abrir({ id: 'lua', sceneKey: 'Moon', name: 'Lua', type: 'satellite', customFields: { moduleName: 'Birô de Crédito', papel: 'Fonte oficial de score.', esteira: 'G2 · Informação de Mercado', ligacao: 'Alimenta o FX de forma automática.' } });

    expect(porTestId('modulo-papel').textContent).toBe('O que fazFonte oficial de score.');
    expect(porTestId('modulo-esteira').textContent).toBe('Área e etapaG2 · Informação de Mercado');
    expect(porTestId('modulo-ligacao').textContent).toBe('Ligação com o FXAlimenta o FX de forma automática.');
  });

  test('o modulo da B4 vem antes da descricao do corpo celeste', () => {
    abrir({ id: 'lua', sceneKey: 'Moon', name: 'Lua', type: 'satellite', description: 'O satélite natural da Terra.', customFields: { moduleName: 'Birô de Crédito', papel: 'Fonte oficial de score.' } });

    const texto = ficha().textContent;
    expect(texto.indexOf('Fonte oficial de score.')).toBeGreaterThan(-1);
    expect(texto.indexOf('Fonte oficial de score.')).toBeLessThan(texto.indexOf('O satélite natural da Terra.'));
  });

  test('corpo que nao e modulo da B4 continua com a descricao primeiro', () => {
    abrir({ id: 'aurora-7', sceneKey: 'Aurora 7', name: 'Aurora 7', type: 'satellite', description: 'Cápsula do voo de 1962.', customFields: { moduleName: 'Nave B4 ERD-FX' } });

    const texto = ficha().textContent;
    expect(texto.indexOf('Cápsula do voo de 1962.')).toBeGreaterThan(-1);
    expect(texto.indexOf('Cápsula do voo de 1962.')).toBeLessThan(texto.indexOf('Nave B4 ERD-FX'));
  });

  test('campo do modulo que nao e texto nao aparece nem derruba a ficha', () => {
    abrir({ id: 'lua', sceneKey: 'Moon', name: 'Lua', type: 'satellite', customFields: { moduleName: 'Birô de Crédito', papel: { texto: 'x' }, esteira: ['G2'], ligacao: 'Alimenta o FX.' } });

    expect(porTestId('modulo-papel')).toBeNull();
    expect(porTestId('modulo-esteira')).toBeNull();
    expect(porTestId('modulo-ligacao').textContent).toBe('Ligação com o FXAlimenta o FX.');
  });

  test('no celular a foto sai da ficha de leitura, para o modulo caber; na edicao ela fica, porque e onde se envia a imagem', () => {
    abrir(objeto);
    expect(porTestId('ficha-foto').className).toContain('hidden sm:block');

    comBackend();
    editar();
    expect(porTestId('ficha-foto').className).not.toContain('hidden sm:block');
  });

  test('a ficha da Academia lista os cursos, com a quantidade de modulos e a pergunta de cada um', () => {
    const curso = (id, dados) => ({ id, sceneKey: id, name: id, type: 'curso', customFields: { curso: dados } });
    const cursos = [curso('a', { nome: 'Antifraude', modulos: 7, grupo: 'por área', area: 'Mars', link: 'https://portal/a.html', pergunta: 'Como confirmar se o recebível é real?' }), curso('b', { nome: 'Fundamentos de FIDC', modulos: 11, grupo: 'toda a equipe', area: 'Earth' })];
    act(() => useSolarSystemStore.setState({ objects: cursos, academia: { link: 'https://portal/' } }));
    abrir({ id: 'aurora-7', sceneKey: 'Aurora 7', name: 'Aurora 7', type: 'satellite', customFields: { moduleName: 'Academia B4', papel: 'Trilha de formação.' } });

    const itens = [...porTestId('modulo-cursos').querySelectorAll('li')].map((li) => li.textContent);
    expect(itens).toEqual(['Antifraude7 módulos · por áreaComo confirmar se o recebível é real?Fazer o curso ', 'Fundamentos de FIDC11 módulos · toda a equipe']);
    expect(porTestId('fazer-curso').href).toBe('https://portal/a.html');

    // o satélite do curso abre só o dele
    abrir(cursos[1]);
    expect([...porTestId('modulo-cursos').querySelectorAll('li')]).toHaveLength(1);
    expect(porTestId('fazer-curso')).toBeNull();
  });

  test('corpo sem esses textos nao ganha linhas vazias na ficha', () => {
    abrir({ id: 'aurora-7', sceneKey: 'Aurora 7', name: 'Aurora 7', type: 'satellite', customFields: { moduleName: 'Nave B4 ERD-FX' } });

    expect(porTestId('modulo-papel')).toBeNull();
    expect(porTestId('modulo-esteira')).toBeNull();
    expect(porTestId('modulo-ligacao')).toBeNull();
    expect(porTestId('modulo-cursos')).toBeNull();
  });

  test('a foto do planeta vem pela chave da cena, mesmo com o nome em portugues', () => {
    abrir({ id: 'terra', sceneKey: 'Earth', name: 'Terra', type: 'planet', customFields: {} });
    expect(ficha().querySelector('img')?.getAttribute('src')).toBe('/textures/fichas/Earth.webp');
  });

  test('foto que nao carrega some da ficha: nem icone de imagem quebrada, nem bloco vazio', () => {
    abrir({ id: 'terra', sceneKey: 'Earth', name: 'Terra', type: 'planet', customFields: {} });
    act(() => ficha().querySelector('img').dispatchEvent(new Event('error')));

    expect(ficha().querySelector('img')).toBeNull();
    expect(porTestId('ficha-foto')).toBeNull();
  });

  test('corpo sem foto nao ganha bloco vazio na leitura; na edicao o bloco aparece, para enviar a imagem', () => {
    abrir({ id: 'aurora-7', sceneKey: 'Aurora 7', name: 'Aurora 7', type: 'satellite', customFields: { moduleName: 'Academia B4' } });
    expect(porTestId('ficha-foto')).toBeNull();

    comBackend();
    editar();
    expect(porTestId('ficha-foto')).not.toBeNull();
    expect(ficha().querySelector('svg.lucide-globe')).not.toBeNull();
  });

  test('a marca de exemplo nao fica dentro de um paragrafo (um <div> dentro de <p> e HTML invalido)', () => {
    abrir({ id: 'terra', sceneKey: 'Earth', name: 'Terra', type: 'planet', customFields: { moduleName: 'User Interface', exemplo: true } });
    expect(ficha().querySelector('[data-testid="modulo-exemplo"]').closest('p')).toBeNull();
  });

  test('com backend a ficha mostra o status em portugues e oferece edicao', () => {
    comBackend();
    abrir(objeto);
    expect(ficha().querySelector('button[aria-label="Editar ficha"]')).not.toBeNull();
    expect(ficha().textContent).toContain('ativo');
    expect(ficha().textContent).not.toContain('active');
  });
});

describe('InfoPopup', () => {
  const botao = (texto) => [...container.querySelectorAll('button')].find((b) => b.textContent === texto);
  const digitar = (campo, valor) => act(() => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(campo), 'value').set.call(campo, valor);
    campo.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const escolherArquivo = (nome) => {
    const arquivo = container.querySelector('input[type="file"]');
    Object.defineProperty(arquivo, 'files', { value: [new File(['x'], nome, { type: 'image/png' })], configurable: true });
    act(() => arquivo.dispatchEvent(new Event('change', { bubbles: true })));
  };
  const salvar = () => act(async () => botao('Salvar Alterações').dispatchEvent(new MouseEvent('click', { bubbles: true })));
  // A API devolve o objeto salvo com o que foi enviado por cima.
  const devolverSalvo = (_, opcoes = {}) => Promise.resolve({
    ok: true, json: () => Promise.resolve({ ...objeto, ...JSON.parse(opcoes.body) }),
  });
  // O upload so termina quando o teste manda; o resto da API responde como devolverSalvo.
  const segurarUpload = (urlDaImagem) => {
    let terminar;
    global.fetch = jest.fn((url, opcoes) => (url.endsWith('/api/upload')
      ? new Promise((resolve) => {
        terminar = () => resolve({ ok: true, json: () => Promise.resolve({ url: urlDaImagem }) });
      })
      : devolverSalvo(url, opcoes)));
    return () => terminar();
  };

  afterEach(() => jest.restoreAllMocks());

  test('salvar so a descricao envia apenas a descricao', async () => {
    global.fetch = jest.fn(devolverSalvo);
    abrirEmEdicao();

    digitar(container.querySelector('textarea'), 'depois');
    await salvar();

    expect(global.fetch.mock.calls.map(([url, { method, body }]) => [url, method, JSON.parse(body)])).toEqual([
      [`${API_URL}/api/objects/obj-1`, 'PATCH', { description: 'depois' }],
    ]);
  });

  const envios = () => global.fetch.mock.calls
    .filter(([, opcoes]) => opcoes?.body)
    .map(([, { method, body }]) => [method, JSON.parse(body)]);

  test('mudar um metadado envia so esse metadado, para nao regravar o que outro editor mudou', async () => {
    global.fetch = jest.fn(devolverSalvo);
    abrirEmEdicao();

    digitar(container.querySelector('input[placeholder="Ex: User Interface"]'), 'Modulo novo');
    await salvar();

    expect(envios()).toEqual([['PATCH', { customFields: { moduleName: 'Modulo novo' } }]]);
  });

  test('backend antigo, sem PATCH: o PUT leva o bloco de metadados relido na hora, com o que outro editor ja salvou', async () => {
    // Outro editor mudou o status para maintenance depois que esta ficha foi aberta.
    const noServidor = { ...objeto, customFields: { ...objeto.customFields, status: 'maintenance' } };
    global.fetch = jest.fn((url, opcoes = {}) => {
      if (opcoes.method === 'PATCH') return Promise.resolve({ ok: false, status: 405 });
      if (!opcoes.method) return Promise.resolve({ ok: true, json: () => Promise.resolve(noServidor) });
      return devolverSalvo(url, opcoes);
    });
    abrirEmEdicao();

    digitar(container.querySelector('input[placeholder="Ex: User Interface"]'), 'Modulo novo');
    await salvar();

    expect(envios()).toEqual([
      ['PATCH', { customFields: { moduleName: 'Modulo novo' } }],
      ['PUT', { customFields: { moduleName: 'Modulo novo', endpoints: ['/a'], apiType: 'REST', status: 'maintenance', extra: { dono: 'B4' } } }],
    ]);
  });

  test('cancelar descarta o rascunho: a ficha volta ao salvo e o rascunho nao vai no proximo envio', async () => {
    const endpoints = () => [...container.querySelectorAll('[role="dialog"] span.truncate')];
    abrirEmEdicao();
    clicar(endpoints()[0].parentElement.querySelector('button'));
    expect(endpoints()).toHaveLength(0);

    clicar(botao('Cancelar'));
    expect(endpoints().map((span) => span.textContent)).toEqual(['/a']);

    global.fetch = jest.fn(devolverSalvo);
    editar();
    digitar(container.querySelector('textarea'), 'depois');
    await salvar();
    expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({ description: 'depois' });
  });

  test('endpoint digitado e nao adicionado nao aparece na ficha de outro objeto', () => {
    const novoEndpoint = () => container.querySelector('input[placeholder="/api/endpoint"]');
    abrirEmEdicao();
    digitar(novoEndpoint(), '/rascunho');
    clicar(container.querySelector('[role="dialog"] svg.lucide-x').closest('button'));

    act(() => useSolarSystemStore.getState().setSelectedObject({ ...objeto, id: 'obj-2', name: 'Mars' }));
    editar();
    expect(novoEndpoint().value).toBe('');
  });

  test('upload que termina depois de Cancelar nao volta para a ficha nem vai no proximo envio', async () => {
    const terminarUpload = segurarUpload('/api/uploads/descartada.png');
    abrirEmEdicao();
    escolherArquivo('nova.png');

    clicar(botao('Cancelar'));
    await act(async () => terminarUpload());
    expect(container.querySelector('[role="dialog"] img').getAttribute('src')).not.toContain('descartada');

    editar();
    digitar(container.querySelector('textarea'), 'depois');
    await salvar();
    const envio = global.fetch.mock.calls.find(([url]) => url.endsWith('/api/objects/obj-1'));
    expect(JSON.parse(envio[1].body)).toEqual({ description: 'depois' });
  });

  test('Salvar fica desabilitado enquanto a imagem e enviada, e depois o envio leva a imagem', async () => {
    const terminarUpload = segurarUpload('/api/uploads/nova.png');
    const botoesSalvar = () => [
      container.querySelector('button[aria-label="Salvar alterações"]'),
      container.querySelector('[role="dialog"] div.border-t').lastElementChild,
    ];
    abrirEmEdicao();
    escolherArquivo('nova.png');

    expect(botoesSalvar().map((b) => b.disabled)).toEqual([true, true]);

    await act(async () => terminarUpload());
    expect(botoesSalvar().map((b) => b.disabled)).toEqual([false, false]);
    await salvar();
    const envio = global.fetch.mock.calls.find(([url]) => url.endsWith('/api/objects/obj-1'));
    expect(JSON.parse(envio[1].body)).toEqual({ imageUrl: '/api/uploads/nova.png' });
  });

  test('upload que falha depois de Cancelar nao avisa erro na tela', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    let falharUpload;
    global.fetch = jest.fn(() => new Promise((_, reject) => { falharUpload = () => reject(new Error('rede')); }));
    abrirEmEdicao();
    escolherArquivo('nova.png');

    clicar(botao('Cancelar'));
    await act(async () => falharUpload());

    expect(toast.error).not.toHaveBeenCalled();
  });

  test('de dois uploads na mesma edicao fica a ultima imagem escolhida, mesmo que a primeira termine depois', async () => {
    const terminar = [];
    global.fetch = jest.fn(() => new Promise((resolve) => {
      const url = `/api/uploads/imagem-${terminar.length + 1}.png`;
      terminar.push(() => resolve({ ok: true, json: () => Promise.resolve({ url }) }));
    }));
    abrirEmEdicao();
    escolherArquivo('primeira.png');
    escolherArquivo('segunda.png');

    await act(async () => terminar[1]());
    await act(async () => terminar[0]());

    expect(container.querySelector('[role="dialog"] img').getAttribute('src')).toBe(`${API_URL}/api/uploads/imagem-2.png`);
  });
});

describe('Header', () => {
  const json = (dados) => ({ ok: true, status: 200, json: () => Promise.resolve(dados) });
  // Responde pelo fim do endereco, para a falha vir da resposta e nao do prefixo da URL.
  const responder = (porCaminho) => jest.fn((url) => Promise.resolve(
    Object.entries(porCaminho).find(([caminho]) => url.endsWith(caminho))?.[1]
      ?? { ok: false, status: 404, json: () => Promise.reject(new SyntaxError('Unexpected token <')) },
  ));
  const lerTexto = (blob) => new Promise((resolve) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(leitor.result);
    leitor.readAsText(blob);
  });
  const exportar = () => act(async () => porTestId('export-btn').dispatchEvent(new MouseEvent('click', { bubbles: true })));
  let baixados;

  beforeEach(() => {
    baixados = [];
    URL.createObjectURL = jest.fn((blob) => baixados.push(blob) && 'blob:exportacao');
    URL.revokeObjectURL = jest.fn();
    jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => jest.restoreAllMocks());

  test('o logotipo e um arquivo do proprio site, nao depende do backend', () => {
    expect(porTestId('header-logo').getAttribute('src')).toBe('/logo-b4-branco.png');
    expect(require('fs').existsSync(require('path').join(__dirname, '..', 'public', 'logo-b4-branco.png'))).toBe(true);
  });

  test('sem backend, exportar baixa os corpos que estao na tela, sem chamar a API', async () => {
    act(() => useSolarSystemStore.getState().setObjects([{ id: 'terra', sceneKey: 'Earth', name: 'Terra', type: 'planet' }]));
    global.fetch = jest.fn();

    await exportar();

    expect(global.fetch).not.toHaveBeenCalled();
    expect(JSON.parse(await lerTexto(baixados[0]))).toMatchObject({ objects: [{ id: 'terra', name: 'Terra' }] });
    expect(toast.error).not.toHaveBeenCalled();
  });

  test('com backend, exportar baixa um JSON com a cena e os objetos da mesma origem da API', async () => {
    comBackend();
    global.fetch = responder({ '/api/scene': json({ id: 'cena' }), '/api/objects': json([{ id: 'obj-1' }]) });

    await exportar();

    expect(global.fetch.mock.calls.map(([url]) => url)).toEqual([`${API_URL}/api/scene`, `${API_URL}/api/objects`]);
    expect(baixados).toHaveLength(1);
    expect(JSON.parse(await lerTexto(baixados[0]))).toMatchObject({ scene: { id: 'cena' }, objects: [{ id: 'obj-1' }] });
    expect(toast.error).not.toHaveBeenCalled();
  });

  test.each([
    ['erro HTTP', { '/api/scene': { ok: false, status: 500, json: () => Promise.resolve({ detail: 'erro' }) } }],
    ['HTML no lugar do JSON', {}],
    ['objetos fora de uma lista', { '/api/scene': json({ id: 'cena' }), '/api/objects': json({ detail: 'erro' }) }],
  ])('com backend, exportar com %s avisa na tela e nao baixa nada', async (_, porCaminho) => {
    comBackend();
    global.fetch = responder(porCaminho);

    await exportar();

    expect(baixados).toHaveLength(0);
    expect(toast.error).toHaveBeenCalledTimes(1);
  });
});

test('a velocidade desce ate 0,1 e volta a subir de meio em meio', () => {
  const vezes = (n, id) => { for (let i = 0; i < n; i += 1) clicar(porTestId(id)); return useSolarSystemStore.getState().timeSpeed; };
  expect(vezes(3, 'speed-down')).toBe(0.1);
  expect(vezes(1, 'speed-up')).toBe(0.5);
  expect(vezes(1, 'speed-up')).toBe(1);
  expect(vezes(20, 'speed-up')).toBe(5);
});

test('busca sem resultado avisa na lista', () => {
  act(() => useSolarSystemStore.setState({ sidebarOpen: true, searchQuery: ' xyz ' }));
  expect(porTestId('busca-vazia').textContent).toContain('xyz');
});

describe('Viagem guiada', () => {
  let tocar;
  beforeEach(() => {
    tocar = jest.spyOn(window.HTMLMediaElement.prototype, 'play').mockResolvedValue();
    jest.spyOn(window.HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  });
  const cenaPronta = () => act(() => useSolarSystemStore.setState({ sceneReady: true, navePronta: true }));

  test('o convite espera a cena e esconde os menus', () => {
    expect(porTestId('viagem-convite')).toBeNull();
    cenaPronta();
    expect(porTestId('viagem-convite').textContent).toContain('Embarque na Aurora 7');
    expect(porTestId('app-header')).toBeNull();
    expect(document.activeElement).toBe(porTestId('viagem-convite'));
  });

  test('enquanto a nave nao chega, so da para explorar direto', () => {
    act(() => useSolarSystemStore.setState({ sceneReady: true }));
    expect(porTestId('embarcar-com-som').disabled).toBe(true);
    // Quem ja foi com o teclado ate "Explorar direto" continua nele quando a nave fica pronta
    porTestId('pular-viagem').focus();
    act(() => useSolarSystemStore.setState({ navePronta: true }));
    expect(document.activeElement).toBe(porTestId('pular-viagem'));
  });

  test('o foco da a volta dentro do convite e Esc explora direto', () => {
    cenaPronta();
    const tecla = (key, extra) => act(() => { document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra })); });
    porTestId('pular-viagem').focus();
    tecla('Tab'); expect(document.activeElement).toBe(porTestId('embarcar-com-som'));
    tecla('Tab', { shiftKey: true }); expect(document.activeElement).toBe(porTestId('pular-viagem'));
    tecla('Escape'); expect(porTestId('viagem-convite')).toBeNull();
    expect(document.activeElement).toBe(porTestId('rever-viagem'));
  });

  test('sem 3D nao ha como embarcar', () => {
    act(() => useSolarSystemStore.setState({ viagem: 'livre', sem3D: true }));
    expect(porTestId('rever-viagem')).toBeNull();
  });

  test('embarcar com som toca a trilha; sem som, nao', () => {
    cenaPronta();
    clicar(porTestId('embarcar-sem-som'));
    expect(tocar).not.toHaveBeenCalled();
    expect(porTestId('viagem-voo')).not.toBeNull();
    clicar(porTestId('viagem-sair'));
    act(() => useSolarSystemStore.getState().convidarParaViagem());
    clicar(porTestId('embarcar-com-som'));
    expect(tocar).toHaveBeenCalledTimes(1);
  });

  test('Esc pula a viagem, devolve os menus e avisa que a exploracao esta liberada', () => {
    cenaPronta();
    clicar(porTestId('embarcar-sem-som'));
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
    expect(useSolarSystemStore.getState().viagem).toBe('livre');
    expect(porTestId('app-header')).not.toBeNull();
    expect(porTestId('viagem-dica').textContent).toContain('Exploração liberada');
  });

  test('explorar direto nao passa pela viagem e o botao do topo chama o convite de novo', () => {
    cenaPronta();
    clicar(porTestId('pular-viagem'));
    expect(porTestId('viagem-dica')).toBeNull();
    clicar(porTestId('rever-viagem'));
    expect(porTestId('viagem-convite')).not.toBeNull();
  });
});
