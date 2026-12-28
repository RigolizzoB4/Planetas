import { prazoEm } from './telas';
import { CAPITULOS, INICIO, capituloEm } from './capitulos';
import { PASSA, TOQUE, VENCE, ATRASO, palavra } from './planos';

const em = (t) => prazoEm(t, capituloEm(t)), frase = ({ nome, antes, grande }) => `${nome} ${antes} ${grande}`;
const fim = CAPITULOS[CAPITULOS.length - 1].fim;

test('o prazo do comprador é de 90 dias; ele atrasa dois, e a tela avisa em vermelho', () => {
  const dias = [];
  for (let t = TOQUE; t < ATRASO; t += 0.25) {
    expect(frase(em(t))).toMatch(/^90 dias para pagar hoje é o dia \d+$/); expect(em(t).atrasou).toBeFalsy();
    dias.push(em(t).andou * 90);
  }
  expect(dias[0]).toBeCloseTo(15); // os salários saem no dia quinze: faltam setenta e cinco para o comprador
  expect(frase(em(VENCE + 0.1))).toBe('90 dias para pagar hoje é o dia 90');
  expect(dias).toEqual([...dias].sort((a, b) => a - b));
  expect(frase(em(ATRASO + 0.1))).toBe('90 dias para pagar atrasou: hoje é o dia 91'); expect(em(ATRASO + 0.1).atrasou).toBe(true);
  expect(frase(em(PASSA - 0.1))).toBe('90 dias para pagar atrasou: hoje é o dia 92');
  for (let t = PASSA; t < fim; t += 0.5) { expect(frase(em(t))).toBe('90 dias para pagar dia 92 pago'); expect(em(t).atrasou).toBeFalsy(); }
});

test('até os salários saírem, a conta é regressiva, e vira junto com a voz', () => {
  const faltam = [];
  for (let t = 0; t < TOQUE - 1; t += 0.25) faltam.push(em(t).grande === 'hoje' ? 0 : parseInt(em(t).grande, 10));
  expect(faltam).toEqual([...faltam].sort((a, b) => b - a));
  expect(frase(em(0))).toBe('Salários faltam 15 dias'); // quinze, quando a fábrica vende
  const [lua, tita, dois, um] = [INICIO.mercado, palavra('contrato', 0, 'três'), palavra('notas', 0, 'dois'), palavra('mesa', 0, 'um')];
  expect([lua - 0.1, lua + 0.1, tita + 0.1, dois + 0.1, um + 0.1].map((t) => em(t).grande)).toEqual(['15 dias', '4 dias', '3 dias', '2 dias', '1 dia']);
  expect(frase(em(TOQUE - 0.1))).toBe('Salários na sexta é hoje');
});
