import { clareiaAoSubir, corteDaPintura } from './fabrica';

test('a luz que sai da fábrica clareia primeiro o telhado e depois a fábrica inteira', () => {
  const [parada, noMeio, noAlto] = [1, 0.6, 0].map(clareiaAoSubir);
  expect(parada[0]).toBeGreaterThan(1); expect(parada[1]).toBe(0);
  expect(noMeio[1]).toBeGreaterThan(noMeio[0]);
  expect(noAlto[0]).toBe(0); expect(noAlto[1]).toBeGreaterThan(0.2);
});

test('o assunto de cada pintura não fica atrás das tarjas, do notebook à tela larguíssima', () => {
  // do pé ao alto do que tem de ser lido ou visto, em fração da pintura: os documentos, a mercadoria na doca, o celular e a fábrica com as chaminés
  const assunto = { revisa: [0.24, 0.63], assina: [0.27, 0.60], notas: [0.29, 0.66], provas: [0.31, 0.64], gravacao: [0.36, 0.55], greve: [0.30, 0.68], recibo: [0.28, 0.62], nota: [0.29, 0.64], mesa: [0.31, 0.62], tablet: [0.27, 0.62], primeira: [0.17, 0.45], estrada: [0.30, 0.68], visita: [0.34, 0.63], doca: [0.28, 0.62], liga: [0.27, 0.41], espera: [0.27, 0.41], cobra: [0.27, 0.41], paga: [0.24, 0.44], folha: [0.30, 0.66] };
  const TELAS = [[1920, 1080], [1536, 695], [2560, 1080], [740, 360]];
  TELAS.forEach(([largura, altura]) => Object.entries(assunto).forEach(([cena, [pe, alto]]) => [0, 0.5, 1].forEach((u) => {
    const [, y, , h] = corteDaPintura(cena, u, largura / altura);
    const acimaDaTarjaDeBaixo = y + h * 0.17 < pe, abaixoDaDeCima = y + h * 0.92 > alto, dentroDaPintura = y >= 0 && y + h <= 1;
    expect([cena, largura, u, acimaDaTarjaDeBaixo, abaixoDaDeCima, dentroDaPintura]).toEqual([cena, largura, u, true, true, true]);
  })));
});
