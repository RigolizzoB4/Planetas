import { ambienteDe, MUNDOS } from '../components/three/mundos';
import { letraDaBeira, letraEm, CLARA, ESCURA } from './letra';

test('os números do índice se leem no céu e na nuvem que sobe por cima dele: 4,5 para 1, no pior lugar', () => {
  Object.keys(MUNDOS).filter((chave) => chave !== 'Brasa').forEach((chave) => expect([chave, letraDaBeira(ambienteDe(chave)).pior >= 4.5]).toEqual([chave, true]));
});

test('Netuno: o céu pediria letra branca; a nuvem branca, escura', () => {
  expect([letraEm(MUNDOS.Neptune, 0.52), letraDaBeira(ambienteDe('Neptune')).letra]).toEqual([CLARA, ESCURA]);
});
