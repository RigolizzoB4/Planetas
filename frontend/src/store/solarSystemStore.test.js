import { findBySceneKey } from './solarSystemStore';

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

  test('registro renomeado antes de existir sceneKey volta a ser achado quando recupera o nome da cena', () => {
    // Earth virou Terra numa versao sem sceneKey; ao voltar para Earth, o backend guardou "Terra" como chave.
    const earthRestaurada = { id: 'd', name: 'Earth', sceneKey: 'Terra' };
    expect(findBySceneKey([venus, earthRestaurada], 'Earth')).toBe(earthRestaurada);
  });
});
