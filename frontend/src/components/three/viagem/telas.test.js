import { prazoEm } from './telas';
import { CAPITULOS, capituloEm } from './capitulos';
import { PASSA, TOQUE, VENCE, ATRASO, palavra } from './planos';

const em = (t) => prazoEm(t, capituloEm(t)), frase = ({ nome, antes, grande }) => `${nome} ${antes} ${grande}`;
const fim = CAPITULOS[CAPITULOS.length - 1].fim;

test('o prazo do comprador é de 90 dias; ele atrasa dois, e a tela avisa em vermelho', () => {
  const dias = [];
  for (let t = TOQUE; t < ATRASO; t += 0.25) {
    expect(frase(em(t))).toMatch(/^90 dias para pagar hoje é o dia \d+$/); expect(em(t).atrasou).toBeFalsy();
    dias.push(em(t).andou * 90);
  }
  expect(dias[0]).toBeCloseTo(1); expect(frase(em(VENCE + 0.1))).toBe('90 dias para pagar hoje é o dia 90');
  expect(dias).toEqual([...dias].sort((a, b) => a - b));
  expect(frase(em(ATRASO + 0.1))).toBe('90 dias para pagar atrasou: hoje é o dia 91'); expect(em(ATRASO + 0.1).atrasou).toBe(true);
  expect(frase(em(PASSA - 0.1))).toBe('90 dias para pagar atrasou: hoje é o dia 92');
  for (let t = PASSA; t < fim; t += 0.5) { expect(frase(em(t))).toBe('90 dias para pagar dia 92 pago'); expect(em(t).atrasou).toBeFalsy(); }
});

test('até os salários saírem, a conta é até sexta, e ela só diminui, junto com a voz', () => {
  const dias = [];
  for (let t = 0; t < TOQUE; t += 0.25) dias.push(em(t).dia);
  expect(dias).toEqual([...dias].sort((a, b) => a - b));
  expect(frase(em(0))).toBe('Salários na sexta faltam 4 dias');
  const tres = palavra('comercial', 2, 'três'), custou = palavra('checagem', 4, 'custou'), dois = palavra('checagem', 4, 'dias');
  expect([tres - 0.1, tres + 0.1, custou + 0.1, dois + 0.1].map((t) => em(t).grande)).toEqual(['4 dias', '3 dias', '2 dias', '1 dia']);
  expect(frase(em(TOQUE - 0.1))).toBe('Salários na sexta é hoje');
});
