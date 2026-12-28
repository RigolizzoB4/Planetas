import { criarRolagem, ABERTURA, FIM } from './rolagem';
import { semAnimacao } from './tela';

jest.mock('./tela', () => ({ semAnimacao: jest.fn() }));
beforeEach(() => semAnimacao.mockReturnValue(false));
const passar = (j, segundos) => { for (let t = 0; t < segundos; t += 0.05) j.andar(0.05); };

test('um empurrão da roda leva ao mundo seguinte, e a passagem acaba no lugar', () => {
  const j = criarRolagem();
  j.puxar(100 / 70); expect(j.r).toMatchObject({ de: ABERTURA, para: 0, indo: true });
  passar(j, 0.7); expect(j.r.u).toBeGreaterThan(0.4); expect(j.r.u).toBeLessThan(0.7);
  passar(j, 1); expect(j.r).toMatchObject({ de: 0, para: 0, u: 0, indo: false });
});

test('puxado de leve e largado, o mundo volta: nunca para entre dois', () => {
  const j = criarRolagem();
  j.puxar(0.5); expect(j.r).toMatchObject({ para: 0, indo: false }); expect(j.r.u).toBeGreaterThan(0);
  passar(j, 1.5); expect(j.r).toMatchObject({ de: ABERTURA, para: ABERTURA, u: 0 });
});

test('o dedo parado na tela segura o mundo; solto, ele segue ou volta', () => {
  const j = criarRolagem();
  j.segurar(0.6); passar(j, 1); expect(j.r.u).toBeGreaterThan(0);
  j.soltar(false); passar(j, 1.5); expect(j.r).toMatchObject({ de: ABERTURA, para: ABERTURA, u: 0 });
  j.segurar(0.4); j.soltar(true); passar(j, 1.6); expect(j.r.de).toBe(0);
});

test('nas pontas não há para onde ir', () => {
  const j = criarRolagem();
  j.puxar(-3); expect(j.r).toMatchObject({ para: ABERTURA, indo: false }); expect(j.passo(-1)).toBe(false);
  j.pousar(FIM); j.puxar(3); expect(j.r.indo).toBe(false); expect(j.passo(1)).toBe(false);
});

test('quem pede no meio da passagem é atendido no fim dela, uma vez', () => {
  const j = criarRolagem();
  j.passo(1); passar(j, 0.4); j.passo(1); j.passo(1);
  passar(j, 1.2); expect(j.r.para).toBe(2);
  passar(j, 1.6); expect(j.r).toMatchObject({ de: 2, indo: false });
});

test('o índice vai direto, sem passar pelos do meio; pousar troca sem passagem', () => {
  const j = criarRolagem();
  j.ir(9); expect(j.r).toMatchObject({ de: ABERTURA, para: 9, indo: true });
  j.pousar(5); expect(j.r).toMatchObject({ de: 5, para: 5, u: 0, indo: false });
});

test('com movimento reduzido, a troca é na hora', () => {
  semAnimacao.mockReturnValue(true);
  const j = criarRolagem(); j.passo(1); j.andar(0.016);
  expect(j.r).toMatchObject({ de: 0, u: 0, indo: false });
});
