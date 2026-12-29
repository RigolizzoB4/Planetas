import { MUNDOS } from '../components/three/mundos';
import { contraste } from './letra';
import { papelDe } from './papel';

test('nos doze mundos a tinta se lê no papel: 4,5 para 1 ou mais, e o papel guarda a cor do mundo', () => {
  const { Abertura, Fim, Brasa, ...paradas } = MUNDOS, chaves = Object.keys(paradas);
  expect(chaves).toHaveLength(12);
  expect(chaves.filter((chave) => { const { papel, tinta } = papelDe(MUNDOS[chave]); return contraste(tinta, papel) < 4.5; })).toEqual([]);
  expect(new Set(chaves.map((chave) => papelDe(MUNDOS[chave]).papel.join())).size).toBe(12);
});
