import { iniciar, parar, agora, alternarSom, alternarPausa, temSom, emPausa } from './relogio';

let s, som, ouvintes;
beforeEach(() => {
  s = 100; ouvintes = {};
  jest.spyOn(performance, 'now').mockImplementation(() => s * 1000);
  som = {
    currentTime: 0, paused: false, ended: false, muted: false, readyState: 4,
    play: jest.fn(() => Promise.resolve()), pause: jest.fn(), removeAttribute: jest.fn(),
    addEventListener: (nome, f) => { ouvintes[nome] = f; }
  };
  global.Audio = jest.fn(() => som);
});
afterEach(() => { parar(); jest.restoreAllMocks(); });

test('sem som, conta pelo relógio do navegador', () => {
  iniciar(false);
  s += 3; expect(agora()).toBeCloseTo(3);
  expect(global.Audio).not.toHaveBeenCalled();
});
test('com som, segue a trilha', () => {
  iniciar(true);
  s += 1; som.currentTime = 1.5;
  expect(agora()).toBeCloseTo(1.5);
});
test('enquanto a trilha carrega a viagem espera, e o tempo nunca volta', () => {
  iniciar(true);
  s += 1; som.currentTime = 1; expect(agora()).toBeCloseTo(1);
  som.readyState = 1; s += 2; expect(agora()).toBeCloseTo(1);
  som.readyState = 4; som.currentTime = 0.6; s += 0.1;
  expect(agora()).toBeCloseTo(1);
  som.currentTime = 1.4; s += 0.8; expect(agora()).toBeCloseTo(1.4);
});
test('trilha que não chega é largada e a viagem segue com legenda', () => {
  iniciar(true);
  som.readyState = 0;
  s += 3; expect(agora()).toBe(0);
  s += 3; agora(); expect(temSom()).toBe(false);
  s += 1; expect(agora()).toBeGreaterThan(0.9);
});
test('play recusado deixa a viagem muda; play interrompido por pausa, não', async () => {
  som.play = jest.fn(() => Promise.reject(Object.assign(new Error(), { name: 'AbortError' })));
  iniciar(true); await Promise.resolve(); await Promise.resolve();
  expect(temSom()).toBe(true);
  som.play = jest.fn(() => Promise.reject(Object.assign(new Error(), { name: 'NotAllowedError' })));
  iniciar(true); await Promise.resolve(); await Promise.resolve();
  expect(temSom()).toBe(false);
});
test('aba escondida para o tempo; pausa do visitante continua valendo quando a aba volta', () => {
  iniciar(false);
  s += 2;
  const escondida = jest.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  document.dispatchEvent(new Event('visibilitychange'));
  s += 50; expect(agora()).toBeCloseTo(2);
  escondida.mockReturnValue(false);
  document.dispatchEvent(new Event('visibilitychange'));
  s += 1; expect(agora()).toBeCloseTo(3);
  expect(alternarPausa()).toBe(true);
  document.dispatchEvent(new Event('visibilitychange'));
  s += 9; expect(agora()).toBeCloseTo(3);
  expect(alternarPausa()).toBe(false);
  s += 1; expect(agora()).toBeCloseTo(4);
});
test('ligar o som no meio entra no ponto certo e só manda depois de chegar lá', () => {
  iniciar(false);
  s += 40; agora();
  som.readyState = 0;
  alternarSom();
  som.readyState = 4;
  s += 1; expect(agora()).toBeCloseTo(41);
  ouvintes.loadedmetadata(); expect(som.currentTime).toBeCloseTo(41);
  ouvintes.seeked(); s += 1; som.currentTime = 42; expect(agora()).toBeCloseTo(42);
  expect(temSom()).toBe(true);
});
test('salto demorado no áudio não derruba o som: ele salta de novo para onde a viagem já está', () => {
  iniciar(false);
  s += 40; agora();
  som.readyState = 0; alternarSom(); som.readyState = 4;
  ouvintes.loadedmetadata(); expect(som.currentTime).toBeCloseTo(40);
  s += 3; agora();
  ouvintes.seeked(); expect(temSom()).toBe(true); expect(som.currentTime).toBeCloseTo(43);
  ouvintes.seeked(); s += 1; som.currentTime = 44;
  expect(agora()).toBeCloseTo(44); expect(temSom()).toBe(true);
});
test('trilha que não sabe pular para o meio é largada em vez de recomeçar a viagem', () => {
  iniciar(false);
  s += 40; agora();
  som.readyState = 0; alternarSom(); som.readyState = 4;
  ouvintes.loadedmetadata(); som.currentTime = 0; ouvintes.seeked();
  s += 1; expect(agora()).toBeCloseTo(41);
  expect(temSom()).toBe(false);
});
test('sair da viagem pausada não deixa o céu parado', () => {
  iniciar(false); alternarPausa(); expect(emPausa()).toBe(true);
  parar(); expect(emPausa()).toBe(false);
});
test('recomeçar volta ao zero', () => {
  iniciar(false); s += 9; agora();
  iniciar(false); expect(agora()).toBe(0);
});
test('trilha atrasada e com leitura irregular não faz a câmera andar aos soquinhos', () => {
  iniciar(true);
  const passos = []; let antes = 0;
  for (let n = 1; n <= 1200; n += 1) {
    s += 1 / 60;
    som.currentTime = Math.max(0, n / 60 - 0.16 + ((n * 7) % 5 - 2) * 0.006); // começa 160 ms depois e o navegador arredonda a leitura
    const t = agora(); passos.push((t - antes) * 60); antes = t;
  }
  expect(Math.min(...passos)).toBeGreaterThan(0.88);
  expect(Math.max(...passos)).toBeLessThan(1.12);
  expect(Math.abs(antes - som.currentTime)).toBeLessThan(0.05); // e mesmo assim alcança a trilha
});
