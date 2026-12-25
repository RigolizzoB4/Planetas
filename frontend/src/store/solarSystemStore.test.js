import fs from 'fs';
import path from 'path';
import { findBySceneKey, useSolarSystemStore, DADOS_URL } from './solarSystemStore';
import { cursosDaFicha } from '../lib/esteira';
import { ORBITAS_DOS_CURSOS } from '../components/three/orbitasDosCursos';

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

  test('todo corpo tem id, chave da cena, nome, tipo, descricao e modulo, sem chave repetida', () => {
    corpos.forEach((corpo) => {
      expect(corpo).toMatchObject({
        id: expect.any(String), sceneKey: expect.any(String), name: expect.any(String),
        type: expect.stringMatching(/^(sun|planet|satellite|curso)$/), description: expect.any(String),
        customFields: corpo.sceneKey === 'Parker Solar Probe' ? {} : { moduleName: expect.any(String) }, // a sonda é só corpo celeste
      });
    });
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

  // O painel da esteira filtra pela lista `gates`; a ficha mostra o texto `esteira`. Os dois tem que dizer o mesmo.
  test('todo gate citado na lista de um corpo existe na esteira e aparece no texto da ficha desse corpo', () => {
    const rotuloDe = Object.fromEntries(esteira.map((g) => [g.id, g.rotulo]));
    const furos = corpos.flatMap((c) => (c.customFields.gates || [])
      .filter((id) => !rotuloDe[id] || !c.customFields.esteira.includes(rotuloDe[id]))
      .map((id) => `${c.sceneKey}: ${id}`));
    expect(furos).toEqual([]);
  });

  test('na ficha, o nome que vem depois do gate e o da area daquela etapa', () => {
    const areaDe = Object.fromEntries(esteira.map((g) => [g.rotulo, g.area]));
    const furos = [];
    corpos.forEach((c) => (c.customFields.esteira || '').split(';').forEach((trecho) => {
      const [, gates, nome] = trecho.trim().match(/^(G[\d.–G e]+) · ([^:.,]+)/) || [];
      (gates ? gates.split(' e ') : []).forEach((rotulo) => {
        if (areaDe[rotulo] !== nome.trim()) furos.push(`${c.sceneKey}: ${rotulo} · ${nome.trim()} (na esteira: ${areaDe[rotulo]})`);
      });
    }));
    expect(furos).toEqual([]);
  });

  test('a Aurora 7 leva a Academia B4: sete cursos que somam 55 modulos', () => {
    const cursos = cursosDaFicha(corpos, corpos.find((c) => c.sceneKey === 'Aurora 7'));
    expect(cursos).toHaveLength(7);
    expect(cursos.reduce((soma, curso) => soma + curso.modulos, 0)).toBe(55);
    const areas = corpos.map((c) => c.sceneKey);
    cursos.forEach((curso) => { expect(curso.link).toMatch(/^https:\/\/.+\.html$/); expect(areas).toContain(curso.area); });
    // cada satélite gira em volta do corpo que a ficha diz
    expect(ORBITAS_DOS_CURSOS.map(({ chave, em }) => `${chave} ${em}`).sort()).toEqual(corpos.filter((c) => c.type === 'curso').map((c) => `${c.sceneKey} ${c.customFields.curso.area}`).sort());
  });

  test('nenhum modulo e de exemplo', () => {
    expect(corpos.filter((c) => c.customFields.exemplo).map((c) => c.sceneKey)).toEqual([]);
  });

  // A sonda Parker nao e modulo da B4: fica so com a ficha do proprio corpo.
  test('todo modulo da B4 diz, em texto, o que faz, onde entra na esteira e como se liga ao FX', () => {
    const semTexto = corpos
      .filter((c) => c.sceneKey !== 'Parker Solar Probe' && c.type !== 'curso')
      .filter((c) => !['papel', 'esteira', 'ligacao'].every((campo) => typeof c.customFields[campo] === 'string' && c.customFields[campo]))
      .map((c) => c.sceneKey);
    expect(semTexto).toEqual([]);
  });

  // Um nome por gate em todos os corpos: quem busca "G2" lê sempre a mesma área.
  test('cada gate tem o mesmo nome em todos os corpos', () => {
    const nomes = {};
    corpos.forEach((c) => {
      (c.customFields.esteira || '').split(';').forEach((trecho) => {
        const [, gates, nome] = trecho.trim().match(/^(G[\d–G e]+) · ([^:.,]+)/) || [];
        if (gates) (nomes[gates] = nomes[gates] || new Set()).add(nome.trim());
      });
    });
    const comDoisNomes = Object.entries(nomes).filter(([, n]) => n.size > 1).map(([gate, n]) => `${gate}: ${[...n].join(' / ')}`);
    expect(comDoisNomes).toEqual([]);
  });

  // As chaves que a cena 3D conhece (PLANETS e SATELLITES em SolarSystemPhotorealistic.jsx, mais o Sol e as duas naves).
  // Chave trocada no arquivo abre a ficha, mas a câmera não acha o corpo: este teste segura o erro de digitação.
  test('as chaves da cena no arquivo são exatamente as que a cena conhece', () => {
    expect(corpos.map((c) => c.sceneKey).sort()).toEqual([
      'Sun', 'Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto',
      'Phobos', 'Deimos', 'Europa', 'Ganymede', 'Callisto', 'Titan', 'Enceladus', 'Moon', 'Jason-2',
      'Aurora 7', 'Parker Solar Probe', ...ORBITAS_DOS_CURSOS.map(({ chave }) => chave),
    ].sort());
  });
});
