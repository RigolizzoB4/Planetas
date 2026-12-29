import * as THREE from 'three';
import { criarNomes } from './nomes';

// O jsdom não mede letra: aqui todo nome tem 5 letras de largura e 2 de altura, com a de 20 px
beforeAll(() => { [['offsetWidth', 100], ['offsetHeight', 40]].forEach(([nome, valor]) => Object.defineProperty(HTMLElement.prototype, nome, { configurable: true, get: () => valor })); });

const [LARGURA, ALTURA] = [1600, 900], renderer = { getSize: (v) => v.set(LARGURA, ALTURA) };
function cena(corpos, { longe = 130, deCima = false } = {}) {
  const caixa = document.createElement('div'), raiz = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, LARGURA / ALTURA, 0.1, 2000), nomes = criarNomes(caixa), no = {}, el = {};
  corpos.forEach(({ chave, em, ...resto }) => { no[chave] = new THREE.Group(); no[chave].position.set(...em); no[chave].add(nomes.criar(chave, resto)); raiz.add(no[chave]); el[chave] = caixa.querySelector('.nomes').lastChild; });
  camera.position.set(0, deCima ? longe : 0, deCima ? 0.01 : longe); camera.lookAt(0, 0, 0); camera.updateMatrixWorld(); raiz.updateMatrixWorld();
  const arrumar = (opcoes) => { for (let n = 0; n < 120; n += 1) nomes.arrumar(renderer, camera, { quanto: 1, delta: 1 / 30, ...opcoes }); };
  const letra = (chave) => (Number(el[chave].style.opacity) > 0.9 ? parseInt(el[chave].style.fontSize, 10) : 0), pe = (chave) => Number(/, ([\d.-]+)px/.exec(el[chave].style.transform)[1]);
  return { no, nomes, arrumar, letra, pe, caixa };
}

test('de longe, o nome de um mundo tem 15 px, e o de uma lua não aparece', () => {
  const c = cena([{ chave: 'Mars', em: [-20, 0, 0], raio: 0.5, mundo: true }, { chave: 'Europa', em: [20, 0, 0], raio: 0.1 }]); c.arrumar();
  expect([c.letra('Mars'), c.letra('Europa')]).toEqual([15, 0]);
  expect(c.caixa.textContent).toBe('MarteEuropa');
});

test('de perto, os dois se leem, e o do mundo é maior', () => {
  const c = cena([{ chave: 'Mars', em: [-1, 0, 0], raio: 0.05, mundo: true }, { chave: 'Europa', em: [1, 0, 0], raio: 0.05 }], { longe: 4 }); c.arrumar();
  expect([c.letra('Mars'), c.letra('Europa')]).toEqual([24, 17]);
});

test('dois nomes no mesmo lugar: fica o do corpo mais perto', () => {
  const c = cena([{ chave: 'Pluto', em: [0, 0, -60], raio: 0.2, mundo: true }, { chave: 'Mars', em: [0, 0, 0], raio: 0.5, mundo: true }]); c.arrumar();
  expect([c.letra('Pluto'), c.letra('Mars')]).toEqual([0, 15]);
});

test('nome de lua não cai em cima do disco do planeta, nem de nome nenhum fica um pedaço na beira ou embaixo da lista', () => {
  const c = cena([{ chave: 'Mars', em: [0, 0, 0], raio: 1, mundo: true }, { chave: 'Phobos', em: [0.3, -0.3, 1.4], raio: 0.05 }, { chave: 'Deimos', em: [2.6, 0, 0], raio: 0.05 }, { chave: 'Io', em: [-3.2, 0, 0], raio: 0.05 }, { chave: 'Europa', em: [4.03, 0, 0], raio: 0.05 }], { longe: 7 });
  c.arrumar(); expect(['Phobos', 'Deimos', 'Io', 'Europa'].map(c.letra)).toEqual([0, 17, 17, 0]);
  c.arrumar({ esquerda: 288 }); expect(c.letra('Io')).toBe(0);
});

test('com a ficha aberta, só o nome dela; fechada, os outros voltam', () => {
  const c = cena([{ chave: 'Mars', em: [-3, 0, 0], raio: 0.5, mundo: true }, { chave: 'Deimos', em: [3, 0, 0], raio: 0.05 }], { longe: 10 });
  c.arrumar({ so: c.no.Mars }); expect([c.letra('Mars') > 0, c.letra('Deimos')]).toEqual([true, 0]);
  c.arrumar(); expect(c.letra('Deimos')).toBeGreaterThan(0);
  c.arrumar({ quanto: 0 }); expect([c.letra('Mars'), c.letra('Deimos')]).toEqual([0, 0]); // o botão Nomes apaga todos
});

test('corpo que a cena escondeu não deixa o nome para trás', () => {
  const c = cena([{ chave: 'Mars', em: [-3, 0, 0], raio: 0.5, mundo: true }]); c.arrumar(); expect(c.letra('Mars')).toBe(15);
  c.no.Mars.visible = false; c.arrumar(); expect(c.letra('Mars')).toBe(0);
});

test('visto de cima, o nome continua acima do disco na tela', () => {
  const c = cena([{ chave: 'Jupiter', em: [0, 0, 0], raio: 6, mundo: true }], { deCima: true }); c.arrumar();
  const raioNaTela = (6 / (130 * Math.tan(THREE.MathUtils.degToRad(18)))) * (ALTURA / 2);
  expect(c.pe('Jupiter')).toBeLessThan(ALTURA / 2 - raioNaTela);
});

test('o nome traz a área da ficha embaixo', () => {
  const c = cena([{ chave: 'Mars', em: [0, 0, 0], raio: 1, mundo: true }]); c.nomes.criar('Venus', { raio: 1, chave: 'Venus', mundo: true });
  c.nomes.escrever([{ sceneKey: 'Venus', name: 'Vênus', customFields: { moduleName: 'Portal do cliente' } }]);
  expect(c.caixa.querySelector('.nomes').lastChild.innerHTML).toBe('Vênus<small>Portal do cliente</small>');
});
