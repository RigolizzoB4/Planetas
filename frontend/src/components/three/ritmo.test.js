import { criarRitmo } from './ritmo';

// Uma tela que avisa a cada `tela` ms, por `dura` ms; cada quadro desenhado ocupa a placa por `custo` ms e a página por `processador` ms. Devolve quantos foram desenhados
function rodar(ritmo, { de = 0, dura, tela = 1000 / 60, filme = false, custo = 5, processador = 0, mexendo = false, calma = true }) {
  let desenhados = 0, livre = de, mudancas = 0;
  for (let hora = de; hora < de + dura; hora += tela) {
    if (hora < livre - 1e-6) continue; // a placa ainda está no quadro anterior: o navegador nem chama
    if (mexendo) ritmo.agitar(hora);
    if (ritmo.pular(hora, filme)) continue;
    desenhados += 1; livre = hora + Math.ceil(Math.max(custo * ritmo.alivio() ** 2, processador) / tela) * tela;
    if (ritmo.avaliar(hora, { custo: custo * ritmo.alivio() ** 2, calma })) mudancas += 1;
  }
  return { porSegundo: desenhados / (dura / 1000), mudancas };
}

test('parada, a cena vai a 30; mexendo, a 60, e volta a 30 depois de um segundo e meio', () => {
  const ritmo = criarRitmo();
  const de30 = (quantos) => { expect(quantos).toBeGreaterThan(29); expect(quantos).toBeLessThan(32); }; // um ou dois a mais na troca de ritmo
  de30(rodar(ritmo, { dura: 4000 }).porSegundo);
  expect(rodar(ritmo, { de: 4000, dura: 4000, mexendo: true }).porSegundo).toBeGreaterThan(58);
  expect(rodar(ritmo, { de: 8000, dura: 1400 }).porSegundo).toBeGreaterThan(58);
  de30(rodar(ritmo, { de: 9600, dura: 4000 }).porSegundo);
});

test('numa tela de 144, ninguém passa de 60', () => {
  expect(rodar(criarRitmo(), { dura: 4000, tela: 1000 / 144, mexendo: true }).porSegundo).toBeLessThan(63);
});

test('se 60 não cabe, a imagem perde pontos aos poucos até caber, e não passa do piso', () => {
  const ritmo = criarRitmo();
  rodar(ritmo, { dura: 30000, custo: 22, mexendo: true });
  expect(ritmo.alivio()).toBeLessThan(1); expect(ritmo.alivio()).toBeGreaterThan(0.75);
  const pior = criarRitmo();
  expect(rodar(pior, { dura: 40000, custo: 90, mexendo: true }).mudancas).toBeLessThanOrEqual(40000 / 3000);
  expect(pior.alivio()).toBe(0.6);
});

test('se quem atrasa é o processador, e não a placa, a imagem não perde pontos', () => {
  const ritmo = criarRitmo();
  expect(rodar(ritmo, { dura: 12000, custo: 6, processador: 28, mexendo: true }).porSegundo).toBeLessThan(35); expect(ritmo.alivio()).toBe(1);
  rodar(ritmo, { de: 12000, dura: 12000, custo: 9, processador: 45, filme: true }); expect(ritmo.alivio()).toBe(1);
});

test('no filme, desce acima de 36 ms, espera a câmera sossegar, e volta a subir só com folga', () => {
  const ritmo = criarRitmo();
  rodar(ritmo, { dura: 6000, filme: true, custo: 43, calma: false });
  expect(ritmo.alivio()).toBe(1);
  rodar(ritmo, { de: 6000, dura: 12000, filme: true, custo: 43 });
  const baixo = ritmo.alivio(); expect(baixo).toBeLessThan(0.95);
  rodar(ritmo, { de: 18000, dura: 9000, filme: true, custo: 30 });
  expect(ritmo.alivio()).toBeGreaterThanOrEqual(baixo);
  rodar(ritmo, { de: 27000, dura: 40000, filme: true, custo: 15 });
  expect(ritmo.alivio()).toBe(1);
});

test('uma pausa longa, como a da aba que volta do fundo, não conta como lentidão', () => {
  const ritmo = criarRitmo();
  rodar(ritmo, { dura: 3000, mexendo: true }); ritmo.agitar(60000); ritmo.pular(60000, false); ritmo.avaliar(60000);
  rodar(ritmo, { de: 60010, dura: 3000, mexendo: true });
  expect(ritmo.alivio()).toBe(1);
});
