import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { toast } from 'sonner';
import App from './App';
import { useSolarSystemStore, API_URL } from './store/solarSystemStore';
import { aoGesto, GESTOS } from './lib/gestos';
import { telaPequena } from './lib/tela';

// A cena 3D precisa de WebGL e o toast de matchMedia, que o jsdom nao tem;
// aqui so interessa a casca da interface.
jest.mock('./components/three/SolarSystemPhotorealistic', () => () => null);
jest.mock('./components/three/maquinaFraca', () => ({ maquinaFraca: () => false }));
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
    expect(main.className).toContain(':pl-72');

    clicar(porTestId('sidebar-toggle'));
    expect(main.className).not.toContain('pl-72');
  });
});

describe('ControlsPanel', () => {
  const estado = () => useSolarSystemStore.getState();

  test('a barra tem quatro comandos com o nome a vista, e o resto fica em "Mais"', () => {
    const nomes = () => [...porTestId('controls-panel').querySelectorAll('button')].map((b) => b.getAttribute('aria-label') || b.textContent);
    expect(nomes()).toEqual(['Pausar', 'Nomes', 'Aproximar', 'Afastar', 'Mais']);

    clicar(porTestId('mais'));
    expect(porTestId('mais').getAttribute('aria-expanded')).toBe('true');
    expect(nomes()).toEqual(['Girar para a esquerda', 'Girar para a direita', 'Ver mais de cima', 'Ver mais de baixo', 'Vista de cima', 'Órbitas', 'Corte do Sol', 'Pausar', 'Nomes', 'Aproximar', 'Afastar', 'Mais']);
  });

  test('cada comando faz o que diz, e o ligado aparece como ligado', () => {
    clicar(porTestId('play-pause'));
    expect(estado().isPaused).toBe(true); expect(porTestId('play-pause').textContent).toBe('Continuar');
    clicar(porTestId('toggle-labels'));
    expect(estado().showLabels).toBe(false); expect(porTestId('toggle-labels').getAttribute('aria-pressed')).toBe('false');
    clicar(porTestId('mais')); clicar(porTestId('vista-de-cima'));
    expect(estado().cameraPreset).toBe('Top View'); expect(porTestId('vista-de-cima').getAttribute('aria-pressed')).toBe('true');
    clicar(porTestId('vista-de-cima'));
    expect(estado().cameraPreset).toBe('Overview');
  });

  test('os botoes e as teclas mandam o gesto para a cena: ninguem precisa arrastar', () => {
    const mover = jest.fn(), sair = aoGesto(mover);
    clicar(porTestId('aproximar')); clicar(porTestId('afastar'));
    clicar(porTestId('mais')); clicar(porTestId('girar-esquerda'));
    const teclar = (key, extra) => act(() => { container.querySelector('main > div').dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra })); });
    teclar('ArrowUp'); teclar('+'); teclar('a'); teclar('-', { ctrlKey: true }); // Ctrl e − é o zoom do navegador
    expect(mover.mock.calls.map(([gesto]) => gesto)).toEqual([GESTOS.perto, GESTOS.longe, GESTOS.esquerda, GESTOS.cima, GESTOS.perto]);
    sair();
  });

  test('"Ver o sistema inteiro" so aparece perto de um planeta, continua com a ficha fechada e devolve a vista geral', () => {
    expect(porTestId('ver-tudo')).toBeNull();
    act(() => estado().focarObjeto(objeto));
    act(() => estado().closeInfoPopup());
    const antes = estado().cameraPresetRequest;
    clicar(porTestId('ver-tudo'));
    expect(estado()).toMatchObject({ cameraPreset: 'Overview', cameraPresetRequest: antes + 1, infoPopupOpen: false });
    expect(porTestId('ver-tudo')).toBeNull();
  });

  test('sem 3D nao ha barra nem dica: nao existe cena para comandar', () => {
    act(() => useSolarSystemStore.setState({ viagem: 'livre', sem3D: true }));
    expect(porTestId('controls-panel')).toBeNull(); expect(porTestId('dica')).toBeNull();
  });
});

describe('dica de entrada, nome apontado e creditos', () => {
  test('a dica abre a lista, sai quando a primeira ficha abre e tem botao de fechar', () => {
    expect(porTestId('dica').textContent).toContain('Toque num planeta para ver o que ele é na B4. Arraste para girar.');
    expect(porTestId('dica-lista')).toBeNull(); // a lista ja esta aberta
    clicar(porTestId('sidebar-toggle')); clicar(porTestId('dica-lista'));
    expect(useSolarSystemStore.getState().sidebarOpen).toBe(true); expect(porTestId('dica')).toBeNull();
    expect(document.activeElement).toBe(porTestId('sidebar')); // o botão sumiu: o foco vai para a lista
  });

  test('a ficha aberta tira a dica', () => {
    act(() => useSolarSystemStore.getState().setSelectedObject(objeto));
    expect(porTestId('dica')).toBeNull();
  });

  test('o nome de quem esta sob o mouse vem com a area', () => {
    expect(porTestId('nome-apontado').textContent).toBe('');
    act(() => useSolarSystemStore.getState().setHoveredObject({ name: 'Marte', type: 'planet', customFields: { moduleName: 'Checagem' } }));
    expect(porTestId('nome-apontado').textContent).toBe('Marte · Checagem');
  });

  test('o link do rodape abre os creditos, com as licencas; fechar volta ao endereco de antes', () => {
    const painel = porTestId('creditos'), abrir = jest.fn(() => { painel.open = true; });
    painel.showModal = abrir; // o jsdom não abre <dialog>
    expect(container.querySelector('footer a[href="#creditos"]')).not.toBeNull();
    act(() => { window.location.hash = '#creditos'; window.dispatchEvent(new HashChangeEvent('hashchange')); });
    expect(abrir).toHaveBeenCalledTimes(1);
    expect([...painel.querySelectorAll('a')].map((a) => a.href)).toEqual(['https://www.solarsystemscope.com/textures/', 'https://creativecommons.org/licenses/by/4.0/']);
    const voltar = jest.spyOn(window.history, 'back').mockImplementation(() => {});
    act(() => { painel.dispatchEvent(new Event('close')); });
    expect(voltar).toHaveBeenCalledTimes(1);
    voltar.mockRestore(); window.history.replaceState(null, '', '/');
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
    expect(porTestId('ficha-rolo').tabIndex).toBe(0);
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

  test('cada item diz o planeta e o que ele e na B4', () => {
    act(() => useSolarSystemStore.getState().setObjects([terra, aurora]));
    expect(porTestId('sidebar-item-Earth').textContent).toBe('TerraUser Interface');
  });

  test('avisa que os nomes de modulo sao ilustrativos so enquanto houver algum marcado como exemplo', () => {
    act(() => useSolarSystemStore.getState().setObjects([aurora]));
    expect(porTestId('aviso-modulos-exemplo')).toBeNull();

    act(() => useSolarSystemStore.getState().setObjects([terra, aurora]));
    expect(porTestId('aviso-modulos-exemplo')).not.toBeNull();
  });

  describe('busca', () => {
    const lua = { id: 'lua', sceneKey: 'Moon', name: 'Lua', type: 'satellite', customFields: { moduleName: 'Informação de Mercado e Crédito', papel: 'Pesquisa dívidas e protestos.', gates: ['G2'] } };
    const esteira = [
      { id: 'G2', rotulo: 'G2', nome: 'Pré-análise', area: 'Informação de Mercado', texto: 'Conhecer o cliente.' },
      { id: 'area-marketing', apoio: true, rotulo: 'Marketing', nome: 'Marketing', area: 'Marca', texto: 'Cuida da marca.' },
    ];
    const curso = { id: 'curso-credito', sceneKey: 'Curso Credito', name: 'Normativo de Crédito', type: 'curso', customFields: { curso: { nome: 'Normativo de Crédito', modulos: 7, area: 'Moon' } } };
    const buscar = (texto) => act(async () => useSolarSystemStore.getState().setSearchQuery(texto));
    beforeEach(() => {
      global.fetch = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({ 'curso-credito': { Moon: ['O que é a tranche?', 'Quem decide o crédito?'] } }) }));
      act(() => useSolarSystemStore.setState({ objects: [terra, lua, curso], esteira }));
    });
    const achados = () => [...container.querySelectorAll('[data-testid^="sidebar-item-"]')].map((e) => e.dataset.testid.slice(13));

    test('acha o corpo pelo que acontece nele, em qualquer ordem das palavras', async () => {
      await buscar('protestos'); expect(achados()).toEqual(['Moon']);
      await buscar('dividas pesquisa'); expect(achados()).toEqual(['Moon']);
    });

    test('acha a etapa pelo codigo e a area de apoio pelo nome', async () => {
      await buscar('g2'); expect(porTestId('gate-G2')).not.toBeNull(); expect(porTestId('gate-area-marketing')).toBeNull();
      await buscar('marketing'); expect(porTestId('gate-area-marketing').open).toBe(true); // achou uma só: já mostra o que ela faz
    });

    test('as perguntas dos cursos so sao baixadas quando alguem busca, e levam ao planeta que responde', async () => {
      expect(global.fetch).not.toHaveBeenCalled();
      await buscar('tranche');
      expect(global.fetch.mock.calls).toEqual([['/dados/perguntas.json']]);
      const pergunta = porTestId('busca-pergunta');
      expect(pergunta.textContent).toBe('O que é a tranche?Lua · curso Normativo de Crédito');
      clicar(pergunta);
      expect(useSolarSystemStore.getState().selectedObject).toBe(lua);
    });

    test('diz quantos achou, e sem resultado diz o que tentar', async () => {
      await buscar('tranche'); expect(porTestId('busca-status').textContent).toBe('1 resultado');
      await buscar(' xyz '); expect(porTestId('busca-status').textContent).toContain('Nada encontrado para “xyz”. Tente');
    });
  });

  describe('etapas da operacao', () => {
    const esteira = [
      { id: 'G5', rotulo: 'G5', nome: 'Checagem, antes de pagar', area: 'Checagem de Lastro', bloco: 'Middle-Office', texto: 'Confirma a venda.' },
      { id: 'G9', rotulo: 'G9', nome: 'Checagem, depois de pagar', area: 'Checagem de Lastro', bloco: 'Middle-Office', texto: 'Confirma a entrega.' },
      { id: 'area-ti', apoio: true, rotulo: 'Tecnologia', nome: 'Tecnologia da Informação', area: 'Diretoria e Suporte de TI', texto: 'Mantém os sistemas no ar.' },
    ];
    const marte = { id: 'marte', sceneKey: 'Mars', name: 'Marte', type: 'planet', customFields: { moduleName: 'Checagem', gates: ['G5'] } };
    const preparar = () => act(() => useSolarSystemStore.setState({ objects: [marte], esteira }));

    test('sem esteira nos dados (modo com backend), o painel nao aparece', () => {
      act(() => useSolarSystemStore.getState().setObjects([marte]));
      expect(porTestId('esteira')).toBeNull();
    });

    test('abre fechado, com o nome da etapa grande e o codigo miudo', () => {
      preparar();
      const paineis = [...container.querySelectorAll('[data-testid="esteira"]')];
      expect(paineis.map((p) => [p.open, p.querySelector('h2').textContent])).toEqual([[false, 'As 2 etapas da operação'], [false, 'Áreas de apoio']]);
      expect(porTestId('gate-G5').querySelector('summary').innerHTML).toContain('Checagem, antes de pagar</span><small');
      expect(porTestId('gate-area-ti').querySelector('summary').textContent).toBe('Tecnologia');
    });

    test('a etapa conta o que acontece e leva ao planeta dela', () => {
      preparar();
      expect(porTestId('gate-G5').textContent).toContain('Confirma a venda.');
      clicar(porTestId('gate-G5').querySelector('button'));
      expect(useSolarSystemStore.getState()).toMatchObject({ selectedObject: marte, infoPopupOpen: true });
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

  test('no celular, abrir a lista fecha a ficha, que cobriria metade dela', () => {
    const largura = window.innerWidth;
    window.innerWidth = 390;
    try {
      clicar(porTestId('sidebar-toggle')); act(() => useSolarSystemStore.getState().setSelectedObject(objeto));
      clicar(porTestId('sidebar-toggle'));
      expect(useSolarSystemStore.getState()).toMatchObject({ sidebarOpen: true, infoPopupOpen: false });
    } finally { window.innerWidth = largura; }
  });

  test('o celular deitado tambem conta como celular', () => {
    const altura = window.innerHeight;
    window.innerHeight = 390;
    try { expect(telaPequena()).toBe(true); } finally { window.innerHeight = altura; }
    expect(telaPequena()).toBe(false);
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
  const lida = () => ficha().textContent.replace(/\u00a0/g, ' ');
  const abrir = (obj) => act(() => useSolarSystemStore.getState().setSelectedObject(obj));

  test('nao oferece edicao, o titulo traz a area, e o modulo ilustrativo leva a marca', () => {
    abrir({ id: 'terra', sceneKey: 'Earth', name: 'Terra', type: 'planet', description: 'O nosso planeta.', customFields: { moduleName: 'User Interface', exemplo: true } });

    expect(ficha().getAttribute('aria-label')).toBe('Terra · User Interface');
    expect(ficha().querySelector('h2').textContent).toBe('Terra · User Interface');
    expect(ficha().querySelector('button[aria-label="Editar ficha"]')).toBeNull();
    expect(ficha().querySelector('[data-testid="modulo-exemplo"]')).not.toBeNull();
    // Sem valor, "Tipo de API" e "Endpoints" nao aparecem vazios
    expect(ficha().textContent).not.toContain('Tipo de API');
    expect(ficha().textContent).not.toContain('Endpoints');
  });

  test('modulo que nao e exemplo aparece sem a marca', () => {
    abrir({ id: 'aurora-7', sceneKey: 'Aurora 7', name: 'Aurora 7', type: 'satellite', customFields: { moduleName: 'Viagem guiada' } });
    expect(ficha().querySelector('[data-testid="modulo-exemplo"]')).toBeNull();
  });

  test('primeiro o que acontece ali e a licao; depois, item por item, a ferramenta e as etapas; no fim, o corpo celeste', () => {
    act(() => useSolarSystemStore.setState({ esteira: [
      { id: 'G5', rotulo: 'G5', nome: 'Checagem, antes de pagar', texto: 'Confirma a venda.' }, { id: 'G9', rotulo: 'G9', nome: 'Checagem, depois de pagar', texto: 'Confirma a entrega.' }
    ] }));
    abrir({ id: 'marte', sceneKey: 'Mars', name: 'Marte', type: 'planet', description: 'O planeta vermelho.', customFields: { moduleName: 'Checagem', ferramenta: 'Contatos de Sacados', papel: 'Liga para o comprador.', gates: ['G5'] } });

    expect(lida().replace(/ \d+:\d\d/, '')).toBe('Marte · ChecagemLiga para o comprador.Lição de Marte: a ligação e os golpesFerramentaContatos de SacadosNa operaçãoChecagem, antes de pagarG5Confirma a venda.O planeta vermelho.'); // a duração da lição muda com a voz
  });

  test('corpo que nao e area da B4 mostra so a descricao', () => {
    abrir({ id: 'parker', sceneKey: 'Parker Solar Probe', name: 'Parker Solar Probe', type: 'satellite', description: 'Sonda que estuda o Sol.', customFields: {} });
    expect(lida()).toBe('Parker Solar ProbeSonda que estuda o Sol.');
  });

  test('campo que nao e texto nao aparece nem derruba a ficha', () => {
    abrir({ id: 'lua', sceneKey: 'Moon', name: 'Lua', type: 'satellite', customFields: { moduleName: 'Crédito', papel: { texto: 'x' }, ferramenta: 5, gates: 'G2' } });
    expect(lida().replace(/ \d+:\d\d/, '')).toBe('Lua · CréditoLição da Lua: quem decide o crédito');
  });

  test('no celular a foto sai da ficha de leitura, para o modulo caber; na edicao ela fica, porque e onde se envia a imagem', () => {
    abrir(objeto);
    expect(porTestId('ficha-foto').className).toContain('portrait:hidden');

    comBackend();
    editar();
    expect(porTestId('ficha-foto').className).not.toContain('portrait:hidden');
  });

  test('o curso aparece so na ficha da area dele; a ficha do proprio curso traz a pergunta e o botao', () => {
    const curso = (id, dados) => ({ id, sceneKey: id, name: id, type: 'curso', customFields: { moduleName: 'Curso · 7 módulos', curso: dados } });
    const antifraude = curso('Antifraude', { nome: 'Antifraude', modulos: 7, area: 'Mars', link: 'https://portal/a.html', pergunta: 'Como confirmar se o recebível é real?' });
    act(() => useSolarSystemStore.setState({ objects: [antifraude, curso('Sem link', { nome: 'Sem link', modulos: 7, area: 'Venus' })], academia: { link: 'https://portal/' } }));
    abrir({ id: 'marte', sceneKey: 'Mars', name: 'Marte', type: 'planet', customFields: { moduleName: 'Checagem' } });
    expect([...porTestId('modulo-cursos').querySelectorAll('a')].map((a) => [a.textContent, a.href])).toEqual([['Antifraude (abre em outra aba e pede o login da empresa)', 'https://portal/a.html'], ['Ver todos os cursos', 'https://portal/']]);

    abrir({ id: 'urano', sceneKey: 'Uranus', name: 'Urano', type: 'planet', customFields: { moduleName: 'Monitoramento' } });
    expect(porTestId('modulo-cursos')).toBeNull();
    abrir({ id: 'venus', sceneKey: 'Venus', name: 'Vênus', type: 'planet', customFields: { moduleName: 'Portal do cliente' } });
    expect(porTestId('modulo-cursos')).toBeNull(); // sem link, nao ha o que oferecer

    abrir(antifraude);
    expect(ficha().querySelector('h2').textContent).toBe('Antifraude');
    expect(lida()).toContain('Curso · 7 módulosComo confirmar se o recebível é real?');
    expect(porTestId('fazer-curso').textContent).toContain('Fazer o curso');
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
  test('o logotipo e um arquivo do proprio site, nao depende do backend', () => {
    expect(porTestId('header-logo').getAttribute('src')).toBe('/logo-b4-branco.png');
    expect(require('fs').existsSync(require('path').join(__dirname, '..', 'public', 'logo-b4-branco.png'))).toBe(true);
  });

  test('as capsulas sao as da jornada, na mesma ordem; o site da B4 e os creditos ficam no pe da lista', () => {
    expect([...porTestId('app-header').querySelectorAll('.jornada-topo button')].map((b) => b.textContent.replace(/ \d+ min/, ''))).toEqual(['Som', 'Filme', 'Jornada', 'Menu']);
    clicar(porTestId('topo-som')); expect(useSolarSystemStore.getState().som).toBe(true); expect(porTestId('topo-som').getAttribute('aria-pressed')).toBe('true');
    expect([...porTestId('sidebar').querySelectorAll('.lista-rolo > small a')].map((a) => a.getAttribute('href'))).toEqual(['https://www.b4.com.br', '#creditos']);
    clicar(porTestId('rever-viagem')); expect(useSolarSystemStore.getState().viagem).not.toBe('livre');
  });

  test('sem 3D e sem o filme so resta o menu', () => {
    act(() => useSolarSystemStore.setState({ viagem: 'livre', sem3D: true }));
    expect([...porTestId('app-header').querySelectorAll('button')].map((b) => b.dataset.testid)).toEqual(['sidebar-toggle']);
  });
});
