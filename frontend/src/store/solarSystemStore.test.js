import fs from 'fs';
import path from 'path';
import { findBySceneKey, useSolarSystemStore, DADOS_URL } from './solarSystemStore';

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
  const { corpos } = JSON.parse(fs.readFileSync(path.join(__dirname, '../../public/dados/corpos.json'), 'utf8'));

  test('todo corpo tem id, chave da cena, nome, tipo, descricao e modulo, sem chave repetida', () => {
    corpos.forEach((corpo) => {
      expect(corpo).toMatchObject({
        id: expect.any(String), sceneKey: expect.any(String), name: expect.any(String),
        type: expect.stringMatching(/^(sun|planet|satellite)$/), description: expect.any(String),
        customFields: { moduleName: expect.any(String) },
      });
    });
    expect(new Set(corpos.map((c) => c.sceneKey)).size).toBe(corpos.length);
    expect(new Set(corpos.map((c) => c.id)).size).toBe(corpos.length);
  });

  // As chaves que a cena 3D conhece (PLANETS e SATELLITES em SolarSystemPhotorealistic.jsx, mais o Sol e as duas naves).
  // Chave trocada no arquivo abre a ficha, mas a câmera não acha o corpo: este teste segura o erro de digitação.
  test('as chaves da cena no arquivo são exatamente as que a cena conhece', () => {
    expect(corpos.map((c) => c.sceneKey).sort()).toEqual([
      'Sun', 'Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto',
      'Phobos', 'Deimos', 'Europa', 'Ganymede', 'Callisto', 'Titan', 'Enceladus', 'Moon', 'Jason-2',
      'Aurora 7', 'Parker Solar Probe',
    ].sort());
  });
});
