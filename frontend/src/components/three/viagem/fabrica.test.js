import { clareiaAoSubir, corteDaPintura, naProva, piscaDaFila } from './fabrica';
import { PLANOS, PROVAS } from './planos';

test('a luz que sai da fábrica clareia primeiro o telhado e depois a fábrica inteira', () => {
  const [parada, noMeio, noAlto] = [1, 0.6, 0].map(clareiaAoSubir);
  expect(parada[0]).toBeGreaterThan(1); expect(parada[1]).toBe(0);
  expect(noMeio[1]).toBeGreaterThan(noMeio[0]);
  expect(noAlto[0]).toBe(0); expect(noAlto[1]).toBeGreaterThan(0.2);
});

test('o assunto de cada pintura não fica atrás das tarjas, do notebook à tela larguíssima', () => {
  // do pé ao alto do que tem de ser lido ou visto, em fração da pintura: os documentos, a mercadoria na doca, o celular e a fábrica com as chaminés
  const assunto = { assina: [0.27, 0.60], notas: [0.29, 0.66], provas: [0.31, 0.64, [0, 0.1]], greve: [0.28, 0.75], recibo: [0.28, 0.62], nota: [0.29, 0.64], mesa: [0.31, 0.62], tablet: [0.27, 0.62], primeira: [0.17, 0.45], estrada: [0.28, 0.75], visita: [0.34, 0.63], doca: [0.28, 0.62, [0.66, 0.85, 1]], espera: [0.27, 0.41], cobra: [0.27, 0.41], paga: [0.24, 0.44], folha: [0.30, 0.66] };
  const TELAS = [[1920, 1080], [1536, 695], [2560, 1080], [740, 360]];
  TELAS.forEach(([largura, altura]) => [...Object.entries(assunto), ['doca', [0.27, 0.41, [0, 0.15, 0.33]]], ['provas', [0.28, 0.385, [0.9, 1]]]].forEach(([cena, [pe, alto, quando = [0, 0.5, 1]]]) => quando.forEach((u) => { // na doca, primeiro o celular; na mesa das provas, por fim a assinatura
    const [, y, , h] = corteDaPintura(cena, u, largura / altura);
    const acimaDaTarjaDeBaixo = y + h * 0.17 < pe, abaixoDaDeCima = y + h * 0.92 > alto, dentroDaPintura = y >= 0 && y + h <= 1;
    expect([cena, largura, u, acimaDaTarjaDeBaixo, abaixoDaDeCima, dentroDaPintura]).toEqual([cena, largura, u, true, true, true]);
  })));
});

test('em pé, cada prova está no meio do quadro quando a voz a diz, sem a câmera correr', () => {
  const { de, ate } = PLANOS.find(({ id }) => id === 'provas'), provas = PROVAS.map((t) => t - de), largura = corteDaPintura('provas', 0.5, 390 / 844)[2];
  provas.forEach((q, k) => { const meio = naProva(q + (k === 2 ? 0.6 : 0.1), provas); expect([k, Math.abs(meio - [0.165, 0.41, 0.875, 0.66][k]) < largura * 0.17]).toEqual([k, true]); }); // o celular está na outra ponta da mesa: a câmera chega com a frase
  for (let t = 0; t < ate - de; t += 0.05) expect(Math.abs(naProva(t + 0.05, provas) - naProva(t, provas)) / 0.05).toBeLessThan(largura * 2.3); // quadros por segundo
});

test('na janela baixa do notebook, o morro não sobe na frente do nome do filme', () => {
  const morroEm = (aspecto, u) => { const [, y, , h] = corteDaPintura('partida', u, aspecto); return (0.457 - y) / h; };
  [1366 / 625, 1536 / 695, 2560 / 1080, 740 / 360].forEach((aspecto) => [0, 0.5, 1].forEach((u) => expect([aspecto, u, morroEm(aspecto, u) < morroEm(16 / 9, u) + 0.02]).toEqual([aspecto, u, true])));
});

test('na fila da greve, cada caminhão pisca no compasso dele: nunca todos juntos', () => {
  let todos = 0, nenhum = 0, quadros = 0;
  for (let t = 0; t < 12; t += 1 / 30) { const acesos = piscaDaFila(t).filter((v) => v > 0.5).length; quadros += 1; if (acesos === 6) todos += 1; if (!acesos) nenhum += 1; }
  expect(piscaDaFila(3)).toHaveLength(6); expect(todos / quadros).toBeLessThan(0.05); expect(nenhum / quadros).toBeLessThan(0.08);
});
