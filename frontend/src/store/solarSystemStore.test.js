import fs from 'fs';
import path from 'path';
import { findBySceneKey, useSolarSystemStore, DADOS_URL } from './solarSystemStore';
import { cursosDe } from '../lib/esteira';
import { ORBITAS_DOS_CURSOS } from '../components/three/orbitasDosCursos';
import roteiro from '../components/three/viagem/roteiro.json';

const estadoInicial = useSolarSystemStore.getInitialState();
const responder = (corpo, ok = true) => Promise.resolve({ ok, status: ok ? 200 : 500, json: () => Promise.resolve(corpo) });

afterEach(() => {
  useSolarSystemStore.setState(estadoInicial, true);
  jest.restoreAllMocks();
});

describe('findBySceneKey', () => {
  const terra = { id: 'a', name: 'Terra', sceneKey: 'Earth' };
  const marteRenomeadoEarth = { id: 'b', name: 'Earth', sceneKey: 'Mars' };
  const venus = { id: 'c', name: 'Venus' };
  const lista = [marteRenomeadoEarth, terra, venus];

  test('acha o registro renomeado pela chave da cena, mesmo com outro registro usando o nome antigo', () => {
    expect(findBySceneKey(lista, 'Earth')).toBe(terra);
    expect(findBySceneKey(lista, 'Mars')).toBe(marteRenomeadoEarth);
  });

  test('registro nunca renomeado continua achado pelo nome', () => {
    expect(findBySceneKey(lista, 'Venus')).toBe(venus);
    expect(findBySceneKey([venus], 'Earth')).toBeUndefined();
  });

  test('registro de outro corpo nao abre pelo corpo cujo nome ele tomou', () => {
    // Sem registro da Terra na lista: o de Marte, renomeado para Earth, continua sendo so o de Marte.
    expect(findBySceneKey([venus, marteRenomeadoEarth], 'Earth')).toBeUndefined();
    expect(findBySceneKey([venus, marteRenomeadoEarth], 'Mars')).toBe(marteRenomeadoEarth);
  });
});

describe('sem backend (REACT_APP_BACKEND_URL vazio)', () => {
  const corpos = [{ id: 'terra', sceneKey: 'Earth', name: 'Terra', type: 'planet', customFields: { moduleName: 'X' } }];

  test('os corpos vem do arquivo do proprio site, sem aviso de backend e com a ficha so de leitura', async () => {
    global.fetch = jest.fn(() => responder({ versao: 1, corpos }));
    await useSolarSystemStore.getState().fetchObjects();

    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(global.fetch).toHaveBeenCalledWith(DADOS_URL);
    expect(useSolarSystemStore.getState()).toMatchObject({
      objects: corpos, isLoading: false, error: null, somenteLeitura: true, useOfflineFallback: false,
    });
  });

  test('a esteira vem do mesmo arquivo; arquivo sem esteira deixa o painel vazio, sem erro', async () => {
    const esteira = [{ id: 'G2', rotulo: 'G2', nome: 'Pré-análise' }];
    global.fetch = jest.fn(() => responder({ versao: 3, corpos, esteira }));
    await useSolarSystemStore.getState().fetchObjects();
    expect(useSolarSystemStore.getState().esteira).toEqual(esteira);

    global.fetch = jest.fn(() => responder({ versao: 1, corpos }));
    await useSolarSystemStore.getState().fetchObjects();
    expect(useSolarSystemStore.getState()).toMatchObject({ esteira: [], error: null });
  });

  test('escolher uma etapa marca a etapa; escolher a mesma de novo desmarca', () => {
    const { setGateAtivo } = useSolarSystemStore.getState();
    setGateAtivo('G5');
    expect(useSolarSystemStore.getState().gateAtivo).toBe('G5');
    setGateAtivo('G9');
    expect(useSolarSystemStore.getState().gateAtivo).toBe('G9');
    setGateAtivo('G9');
    expect(useSolarSystemStore.getState().gateAtivo).toBeNull();
  });

  test('entrada estragada na esteira e ignorada em vez de derrubar a lateral', async () => {
    const boa = { id: 'G2', rotulo: 'G2', nome: 'Pre-analise' };
    global.fetch = jest.fn(() => responder({ versao: 3, corpos, esteira: [null, 'G1', {}, boa] }));
    await useSolarSystemStore.getState().fetchObjects();
    expect(useSolarSystemStore.getState().esteira).toEqual([boa]);
  });

  test('recarregar os dados no meio do voo termina a viagem e a nave volta a se preparar', async () => {
    useSolarSystemStore.setState({ viagem: 'voando', navePronta: true });
    global.fetch = jest.fn(() => responder({ versao: 3, corpos }));
    await useSolarSystemStore.getState().fetchObjects();
    expect(useSolarSystemStore.getState()).toMatchObject({ viagem: 'livre', navePronta: false });
  });

  test('recarregar os dados solta a etapa escolhida: a nova lista pode nao ter esteira', async () => {
    useSolarSystemStore.getState().setGateAtivo('G5');
    global.fetch = jest.fn(() => responder({ versao: 1, corpos }));
    await useSolarSystemStore.getState().fetchObjects();
    expect(useSolarSystemStore.getState().gateAtivo).toBeNull();
  });

  test('arquivo de dados fora do formato vira erro na tela, e nao uma cena vazia', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    global.fetch = jest.fn(() => responder('<!doctype html>'));
    await useSolarSystemStore.getState().fetchObjects();

    expect(useSolarSystemStore.getState()).toMatchObject({ objects: [], isLoading: false });
    expect(useSolarSystemStore.getState().error).toMatch(/dados/);
  });

  test('a cena salva so existe no backend: sem ele nada e pedido', async () => {
    global.fetch = jest.fn();
    await useSolarSystemStore.getState().fetchScene();
    expect(global.fetch).not.toHaveBeenCalled();
  });
});

describe('com backend', () => {
  // API_URL e lido na carga do modulo: cada caso carrega um store novo com a variavel definida
  const carregarComBackend = () => {
    let modulo;
    process.env.REACT_APP_BACKEND_URL = 'https://api.exemplo';
    jest.isolateModules(() => { modulo = require('./solarSystemStore'); });
    delete process.env.REACT_APP_BACKEND_URL;
    return modulo;
  };

  test('os corpos vem da API e a ficha pode ser editada', async () => {
    const { useSolarSystemStore: store } = carregarComBackend();
    global.fetch = jest.fn(() => responder([{ id: 'a', name: 'Earth', type: 'planet' }]));
    await store.getState().fetchObjects();

    expect(global.fetch).toHaveBeenCalledWith('https://api.exemplo/api/objects');
    expect(store.getState()).toMatchObject({ somenteLeitura: false, useOfflineFallback: false });
    expect(store.getState().objects).toHaveLength(1);
  });

  test('API fora do ar: entra o arquivo de dados, com o aviso na tela e a ficha so de leitura', async () => {
    const { useSolarSystemStore: store, DADOS_URL: arquivo } = carregarComBackend();
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    global.fetch = jest.fn((url) => (url === arquivo ? responder({ corpos: [{ id: 'sol' }] }) : responder(null, false)));
    await store.getState().fetchObjects();

    expect(store.getState()).toMatchObject({ objects: [{ id: 'sol' }], somenteLeitura: true, useOfflineFallback: true, error: null });
  });
});

describe('recarregar os dados', () => {
  test('fecha a ficha aberta: o registro dela pode ser do arquivo e a nova lista vir da API, com outros ids', async () => {
    useSolarSystemStore.getState().setSelectedObject({ id: 'terra', sceneKey: 'Earth', name: 'Terra' });
    global.fetch = jest.fn(() => responder({ corpos: [] }));
    await useSolarSystemStore.getState().fetchObjects();

    expect(useSolarSystemStore.getState()).toMatchObject({ selectedObject: null, infoPopupOpen: false });
  });
});

describe('focarObjeto', () => {
  test('abre a ficha e pede a camera pela chave da cena; clicar de novo no mesmo item pede outra vez', () => {
    const terra = { id: 'terra', sceneKey: 'Earth', name: 'Terra' };
    useSolarSystemStore.getState().focarObjeto(terra);
    expect(useSolarSystemStore.getState()).toMatchObject({ selectedObject: terra, infoPopupOpen: true, focoPedido: { chave: 'Earth', n: 1 } });

    useSolarSystemStore.getState().focarObjeto(terra);
    expect(useSolarSystemStore.getState().focoPedido).toEqual({ chave: 'Earth', n: 2 });
  });

  test('registro sem chave da cena e focado pelo nome', () => {
    useSolarSystemStore.getState().focarObjeto({ id: 'x', name: 'Phobos' });
    expect(useSolarSystemStore.getState().focoPedido.chave).toBe('Phobos');
  });
});

describe('arquivo de dados do site', () => {
  const dados = JSON.parse(fs.readFileSync(path.join(__dirname, '../../public/dados/corpos.json'), 'utf8'));
  const { corpos } = dados;

  const SO_CORPO = ['Parker Solar Probe', 'Io', 'Mimas', 'Rhea', 'Titania', 'Oberon', 'Miranda', 'Triton', 'Proteus', 'Charon']; // sem área da B4
  test('todo corpo tem id, chave da cena, nome, tipo, descricao, curiosidades e modulo, sem chave repetida', () => {
    corpos.forEach((corpo) => {
      expect(corpo).toMatchObject({
        id: expect.any(String), sceneKey: expect.any(String), name: expect.any(String),
        type: expect.stringMatching(/^(sun|planet|satellite|curso)$/), description: expect.any(String),
        customFields: SO_CORPO.includes(corpo.sceneKey) ? {} : { moduleName: expect.any(String) },
      });
    });
    expect(corpos.filter(({ customFields: { curiosidades: c } }) => !Array.isArray(c) || !c.length || c.some((texto) => !/^[A-ZÀ-Ú\d].+\.$/.test(texto))).map(({ sceneKey }) => sceneKey)).toEqual([]);
    expect(new Set(corpos.map((c) => c.sceneKey)).size).toBe(corpos.length);
    expect(new Set(corpos.map((c) => c.id)).size).toBe(corpos.length);
  });

  const { esteira } = dados;
  const IDS_DA_ESTEIRA = ['G0-G1', 'G2', 'G3', 'G3.5', 'G4', 'G5', 'G6', 'G7', 'G8', 'G9', 'G10', 'G11', 'G12', 'G13', 'G14'];

  test('a esteira tem as 15 etapas, na ordem, cada uma com rotulo, nome, area, bloco e texto', () => {
    expect(esteira.map((g) => g.id)).toEqual(IDS_DA_ESTEIRA);
    const incompletas = esteira
      .filter((g) => !['rotulo', 'nome', 'area', 'bloco', 'texto'].every((campo) => typeof g[campo] === 'string' && g[campo]))
      .map((g) => g.id);
    expect(incompletas).toEqual([]);
  });

  test('as areas em volta da esteira trazem os mesmos campos, com id proprio', () => {
    expect(dados.apoio.map((a) => a.rotulo)).toEqual(['Governança', 'Financeiro', 'RH', 'Tecnologia', 'Marketing', 'Secretaria']);
    expect(dados.apoio.filter((a) => !/^area-/.test(a.id) || !['rotulo', 'nome', 'area', 'texto'].every((campo) => typeof a[campo] === 'string' && a[campo]))).toEqual([]);
    const citadas = corpos.flatMap((c) => c.customFields.gates || []).filter((id) => id.startsWith('area-'));
    expect(citadas.filter((id) => !dados.apoio.some((a) => a.id === id))).toEqual([]);
  });

  const area = (chave) => corpos.find((c) => c.sceneKey === chave), noCorpo = (id) => corpos.filter((c) => c.customFields.gates?.includes(id)).map((c) => c.sceneKey);
  const paradas = roteiro.capitulos.filter(({ corpo }) => corpo);

  test('toda etapa e toda area de apoio fica em algum planeta, e a etapa, no planeta em que a nave para', () => {
    const ids = [...dados.esteira, ...dados.apoio].map(({ id }) => id);
    expect(ids.filter((id) => !noCorpo(id).length)).toEqual([]);
    expect(corpos.flatMap((c) => c.customFields.gates || []).filter((id) => !ids.includes(id))).toEqual([]);
    paradas.forEach(({ corpo, gates = [] }) => gates.forEach((id) => expect(noCorpo(id)).toContain(corpo)));
  });

  test('a lista comeca pelas paradas da viagem, na ordem dela', () => {
    const ordem = [...new Set(paradas.map(({ corpo }) => corpo))];
    expect(corpos.slice(0, ordem.length).map((c) => c.sceneKey)).toEqual(ordem);
  });

  test('um nome so por planeta: o da ficha e o que a viagem usa na parada', () => {
    const palavras = (texto) => texto.toLowerCase().match(/[\p{L}\d]{2,}/gu);
    // "Mesa de Operações e o fundo" junta as paradas da Mesa e do FIDC; "Checagem da entrega" e a parada "Checagem · Entrega"
    [...new Set(paradas.map(({ corpo }) => corpo))].forEach((corpo) => {
      const primeira = paradas.find((c) => c.corpo === corpo && c.id !== 'cabine');
      const naFicha = palavras(area(corpo).customFields.moduleName);
      expect([corpo, palavras(primeira.area).filter((p) => !naFicha.includes(p))]).toEqual([corpo, []]);
    });
  });

  test('a ferramenta da ficha e so o nome dela, sem dizer onde fica', () => {
    expect(corpos.map((c) => c.customFields?.ferramenta || '').filter((nome) => /\bno FX\b/.test(nome))).toEqual([]);
  });

  test('as perguntas da busca apontam cursos e corpos que existem, sem repetir e sem ensinar a mexer no FX', () => {
    const perguntas = JSON.parse(fs.readFileSync(path.join(__dirname, '../../public/dados/perguntas.json'), 'utf8'));
    const ids = corpos.map((c) => c.id), chaves = corpos.map((c) => c.sceneKey), textos = Object.values(perguntas).flatMap((porCorpo) => Object.values(porCorpo).flat());
    expect(Object.keys(perguntas).filter((id) => !ids.includes(id))).toEqual([]);
    expect(Object.values(perguntas).flatMap(Object.keys).filter((chave) => !chaves.includes(chave))).toEqual([]);
    expect(new Set(textos).size).toBe(textos.length); expect(textos.filter((t) => !t.endsWith('?') || /\bFX\b|clique|botão|menu/i.test(t))).toEqual([]);
  });

  test('sao sete cursos, que somam 55 modulos, com o link na Academia da casa', () => {
    const cursos = cursosDe(corpos);
    expect(cursos).toHaveLength(7);
    expect(cursos.reduce((soma, curso) => soma + curso.modulos, 0)).toBe(55);
    const areas = corpos.map((c) => c.sceneKey);
    cursos.forEach((curso) => { expect(curso.link).toMatch(/^https:\/\/academia\.creditob4\.com\.br\/.+\.html$/); expect(areas).toContain(curso.area); });
    expect(dados.academia.link).toBe('https://academia.creditob4.com.br/');
    // cada satélite gira em volta do corpo que a ficha diz
    expect(ORBITAS_DOS_CURSOS.map(({ chave, em }) => `${chave} ${em}`).sort()).toEqual(corpos.filter((c) => c.type === 'curso').map((c) => `${c.sceneKey} ${c.customFields.curso.area}`).sort());
  });

  test('nenhum modulo e de exemplo', () => {
    expect(corpos.filter((c) => c.customFields.exemplo).map((c) => c.sceneKey)).toEqual([]);
  });

  test('toda ficha da B4 diz, em ate 250 letras, o que acontece ali', () => {
    const fora = corpos
      .filter((c) => !SO_CORPO.includes(c.sceneKey) && c.type !== 'curso')
      .filter(({ customFields: { papel } }) => typeof papel !== 'string' || !papel || papel.length > 250)
      .map((c) => c.sceneKey);
    expect(fora).toEqual([]);
  });

  // As chaves que a cena 3D conhece (PLANETS, SATELLITES e NATURAL_MOONS em SolarSystemPhotorealistic.jsx, mais o Sol e as duas naves).
  // Chave trocada no arquivo abre a ficha, mas a câmera não acha o corpo: este teste segura o erro de digitação.
  test('as chaves da cena no arquivo são exatamente as que a cena conhece', () => {
    expect(corpos.map((c) => c.sceneKey).sort()).toEqual([
      'Sun', 'Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto',
      'Phobos', 'Deimos', 'Europa', 'Ganymede', 'Callisto', 'Titan', 'Enceladus', 'Moon', 'Jason-2',
      'Aurora 7', ...SO_CORPO, ...ORBITAS_DOS_CURSOS.map(({ chave }) => chave),
    ].sort());
  });
});
