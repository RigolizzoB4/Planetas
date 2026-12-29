import { iniciar, parar, agora, decorrido, acabou, alternarSom, alternarPausa, temSom, emPausa, saltar, irPara, usarFilme, largarFilme, carregando } from './relogio';
import { HISTORIA, EPISODIOS, doPrograma, noPrograma } from './capitulos';

let s, som, ouvintes;
const midiaFalsa = () => ({
  currentTime: 0, paused: false, ended: false, muted: false, readyState: 4, volume: 1,
  play: jest.fn(() => Promise.resolve()), pause: jest.fn(), removeAttribute: jest.fn(),
  addEventListener: (nome, f) => { ouvintes[nome] = f; }
});
beforeEach(() => {
  s = 100; ouvintes = {};
  jest.spyOn(performance, 'now').mockImplementation(() => s * 1000);
  som = midiaFalsa();
  global.Audio = jest.fn(() => som);
});
afterEach(() => { parar(); jest.restoreAllMocks(); });
const naHistoria = (t) => doPrograma(HISTORIA.trechos, t); // o instante da trilha a tantos segundos do começo da história
const [[, FIM_DO_PRIMEIRO], [COMECO_DO_SEGUNDO]] = HISTORIA.trechos;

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
test('recomeçar volta ao zero, e dá para começar de onde se parou', () => {
  iniciar(false); s += 9; agora();
  iniciar(false); expect(agora()).toBe(0);
  iniciar(false, 'historia', 30); s += 1; expect(agora()).toBeCloseTo(31);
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
test('ir para outra parada leva o som junto, e ele volta aos poucos', () => {
  iniciar(true);
  s += 5; som.currentTime = 5; agora();
  saltar(60); expect(som.currentTime).toBeCloseTo(60); expect(som.volume).toBe(0); expect(agora()).toBeCloseTo(60);
  s += 0.1; som.currentTime = 60.1; agora(); expect(som.volume).toBeGreaterThan(0.2); expect(som.volume).toBeLessThan(1);
  s += 0.4; som.currentTime = 60.5; expect(agora()).toBeCloseTo(60.5, 1); expect(som.volume).toBe(1);
  saltar(10); expect(agora()).toBeCloseTo(10); // e também para trás
  irPara(decorrido() - 30); expect(agora()).toBe(0); // antes do começo não há nada
});
test('ir para outra parada na pausa não a tira da pausa', () => {
  iniciar(false); alternarPausa(); saltar(60);
  s += 3; expect(agora()).toBeCloseTo(60); expect(emPausa()).toBe(true);
});

const fora = (trechos, t) => !trechos.some(([de, ate]) => t >= de - 1e-6 && t <= ate + 1e-6);
test.each(['historia', ...EPISODIOS.map(({ id }) => id)])('%s: toca só os trechos dela, inteiros, e acaba no tempo prometido', (id) => {
  const { trechos, duracao } = id === 'historia' ? HISTORIA : EPISODIOS.find((e) => e.id === id);
  iniciar(false, id);
  let durou = 0;
  for (; !acabou() && durou < duracao + 5; durou += 0.05) { s += 0.05; expect(fora(trechos, agora())).toBe(false); }
  expect(Math.abs(durou - duracao)).toBeLessThan(0.2);
  s += 9; expect(fora(trechos, agora())).toBe(false); // depois do fim, fica no último instante dela: o seguinte já é de outro
});
test('no fim de um trecho a trilha pula com a viagem para o seguinte, sem tocar o que há entre os dois', () => {
  iniciar(true); saltar(FIM_DO_PRIMEIRO - 1); som.volume = 1;
  for (let n = 0; n < 90; n += 1) { s += 1 / 60; som.currentTime += 1 / 60; agora(); expect(som.currentTime).not.toBeCloseTo(FIM_DO_PRIMEIRO + 0.5, 1); }
  expect(som.currentTime).toBeGreaterThan(COMECO_DO_SEGUNDO); expect(som.currentTime).toBeLessThan(COMECO_DO_SEGUNDO + 1);
  expect(Math.abs(agora() - som.currentTime)).toBeLessThan(0.1);
});
test('a página travou bem na emenda: a trilha, que seguiu tocando sozinha, volta para o trecho certo', () => {
  iniciar(true); saltar(FIM_DO_PRIMEIRO - 0.5);
  s += 2; som.currentTime = FIM_DO_PRIMEIRO + 1.5; agora();
  expect(som.currentTime).toBeCloseTo(COMECO_DO_SEGUNDO);
});
test('a lição, que começa no meio da trilha, espera por ela: as primeiras palavras não saem mudas', () => {
  const { id, trechos: [[comeca]] } = EPISODIOS[4];
  som.readyState = 0; iniciar(true, id); som.readyState = 4;
  s += 2; expect(agora()).toBeCloseTo(comeca);
  ouvintes.loadedmetadata(); expect(som.currentTime).toBeCloseTo(comeca);
  ouvintes.seeked(); s += 1; som.currentTime = comeca + 1; expect(agora()).toBeCloseTo(comeca + 1);
  // e se ela não chega, a lição segue com a legenda
  som.readyState = 0; iniciar(true, id); s += 6; agora(); s += 1; expect(agora()).toBeGreaterThan(comeca + 0.9);
});

describe('modo filme', () => {
  let video;
  beforeEach(() => { video = midiaFalsa(); });
  test('o vídeo manda no tempo, contado no programa, e a trilha nem é aberta', () => {
    iniciar(false); usarFilme(video, true);
    s += 1; video.currentTime = 1; expect(agora()).toBeCloseTo(1);
    const [[, ate]] = HISTORIA.trechos; irPara(ate + 2); expect(video.currentTime).toBeCloseTo(ate + 2); // sem buraco: no vídeo a história é seguida
    expect(agora()).toBeCloseTo(naHistoria(ate + 2)); expect(global.Audio).not.toHaveBeenCalled();
    alternarSom(); expect([video.muted, temSom()]).toEqual([true, false]);
  });
  test('troca pelo 3D ao vivo, e de volta, no mesmo segundo e com o som como estava', () => {
    iniciar(true); s += 50; som.currentTime = 50; agora();
    video.currentTime = 50.2; usarFilme(video);
    expect(som.pause).toHaveBeenCalled(); expect(temSom()).toBe(true); expect(video.play).toHaveBeenCalled();
    s += 1; video.currentTime = 51.2; expect(agora()).toBeCloseTo(51.2, 0);
    som = midiaFalsa(); largarFilme(); expect(video.pause).toHaveBeenCalled(); expect(video.removeAttribute).not.toHaveBeenCalled(); // o endereço é da página, não do relógio
    ouvintes.seeked(); expect(som.currentTime).toBeCloseTo(naHistoria(decorrido())); expect(temSom()).toBe(true);
    iniciar(false); usarFilme(video); expect(video.muted).toBe(true); // quem veio sem som segue sem som
  });
  test('vídeo que ainda carrega segura a viagem o tempo que for, e avisa', () => {
    iniciar(false); usarFilme(video, true); video.readyState = 1;
    s += 20; expect(agora()).toBe(0); expect(carregando()).toBe(true);
    video.readyState = 4; s += 0.1; agora(); expect(carregando()).toBe(false);
  });
  test('navegador que só aceita o vídeo mudo toca mudo; se nem assim, espera um toque', async () => {
    const recusa = Object.assign(new Error(), { name: 'NotAllowedError' });
    video.play = jest.fn(() => (video.muted ? Promise.resolve() : Promise.reject(recusa)));
    iniciar(false); usarFilme(video, true); for (let n = 0; n < 6; n += 1) await Promise.resolve();
    expect([video.muted, video.play.mock.calls.length, emPausa()]).toEqual([true, 2, false]);
    video.play = jest.fn(() => Promise.reject(recusa));
    iniciar(false); usarFilme(video, true); for (let n = 0; n < 6; n += 1) await Promise.resolve();
    expect(emPausa()).toBe(true);
  });
});
test('o que passou no programa e o instante da linha do tempo se desfazem um ao outro', () => {
  [HISTORIA, ...EPISODIOS].forEach(({ trechos, duracao }) => { for (let t = 0; t < duracao; t += 7.3) expect(noPrograma(trechos, doPrograma(trechos, t))).toBeCloseTo(t); });
});
