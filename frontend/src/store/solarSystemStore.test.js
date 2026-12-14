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

  test('registro de outro corpo nao abre pelo corpo cujo nome ele tomou', () => {
    // Sem registro da Terra na lista: o de Marte, renomeado para Earth, continua sendo so o de Marte.
    expect(findBySceneKey([venus, marteRenomeadoEarth], 'Earth')).toBeUndefined();
    expect(findBySceneKey([venus, marteRenomeadoEarth], 'Mars')).toBe(marteRenomeadoEarth);
  });
});
