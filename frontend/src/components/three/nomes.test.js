import * as THREE from 'three';
import { criarNomes } from './nomes';

// O jsdom não mede letra: aqui todo nome tem 5 letras de largura e 2 de altura, com a de 20 px
const LETRAS = { largo: 5 };
beforeAll(() => { [['offsetWidth', () => LETRAS.largo * 20], ['offsetHeight', () => 40]].forEach(([nome, get]) => Object.defineProperty(HTMLElement.prototype, nome, { configurable: true, get })); });

const [LARGURA, ALTURA] = [1600, 900], renderer = { getSize: (v) => v.set(LARGURA, ALTURA) };
// Cada corpo: chave, em (o lugar), em volta de quem, e o que vai para criar()
function cena(corpos, { longe = 130, deCima = false } = {}) {
  const caixa = document.createElement('div'), raiz = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, LARGURA / ALTURA, 0.1, 2000), nomes = criarNomes(caixa), no = {}, el = {};
  corpos.forEach(({ chave, em, volta, ...resto }) => { no[chave] = new THREE.Group(); no[chave].position.set(...em); no[chave].add(nomes.criar(chave, resto)); (no[volta] || raiz).add(no[chave]); el[chave] = caixa.querySelector('.nomes').lastChild; });
  camera.position.set(0, deCima ? longe : 0, deCima ? 0.01 : longe); camera.lookAt(0, 0, 0); camera.updateMatrixWorld(); raiz.updateMatrixWorld();
  const arrumar = (opcoes) => { raiz.updateMatrixWorld(); for (let n = 0; n < 120; n += 1) nomes.arrumar(renderer, camera, { quanto: 1, delta: 1 / 30, ...opcoes }); };
  const letra = (chave) => (Number(el[chave].style.opacity) > 0.9 ? parseInt(el[chave].style.fontSize, 10) : 0);
  const onde = (chave) => { const [, x, y] = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(el[chave].style.transform).map(Number), l = letra(chave); return { x, y, x1: x + l * LETRAS.largo, y1: y + l * 2 }; };
  const naTela = (chave) => { const v = no[chave].getWorldPosition(new THREE.Vector3()).project(camera); return [(v.x / 2 + 0.5) * LARGURA, (0.5 - v.y / 2) * ALTURA]; };
  return { no, nomes, arrumar, letra, onde, naTela, caixa, camera };
}
const MUNDO = { mundo: true, parada: true }, seBatem = (a, b) => a.x < b.x1 && b.x < a.x1 && a.y < b.y1 && b.y < a.y1;

test('o nome de lua ou de satélite é sempre menor que o de planeta, de longe e de perto', () => {
  const corpos = (lado, raio) => [{ chave: 'Mars', em: [-lado, 0, 0], raio, ...MUNDO }, { chave: 'Europa', em: [lado, 0, 0], raio }];
  const longe = cena(corpos(20, 0.1)), perto = cena(corpos(1, 0.05), { longe: 4 });
  longe.arrumar(); perto.arrumar();
  expect([longe.letra('Mars'), longe.letra('Europa'), perto.letra('Mars'), perto.letra('Europa')]).toEqual([15, 12, 24, 14]);
  expect(longe.caixa.textContent).toBe('MarteEuropa');
  const jupiter = cena([{ chave: 'Jupiter', em: [0, 0, 0], raio: 6, ...MUNDO }], { longe: 40 }); jupiter.arrumar(); expect(jupiter.letra('Jupiter')).toBe(24); // enche a tela, mesmo visto de longe
});

test('o nome de um planeta nunca some: dois no mesmo ponto, um atrás do outro, na beira da tela ou com pouco espaço, os dois se leem', () => {
  [[[0, 0, 0], [0, 0, -60]], [[0, 0, 0], [0.5, 0.2, 0]], [[73, 0, 0], [73, 41, 0]], [[-74.5, -41.5, 0], [-70, -41, 0]]].forEach(([a, b]) => {
    const c = cena([{ chave: 'Mars', em: a, raio: 3, ...MUNDO }, { chave: 'Pluto', em: b, raio: 0.2, ...MUNDO }]); c.arrumar();
    expect([c.letra('Mars'), c.letra('Pluto')]).toEqual([15, 15]); expect(seBatem(c.onde('Mars'), c.onde('Pluto'))).toBe(false);
    ['Mars', 'Pluto'].map(c.onde).forEach(({ x, y, x1, y1 }) => { expect(Math.min(x, y)).toBeGreaterThanOrEqual(0); expect(x1).toBeLessThanOrEqual(LARGURA); expect(y1).toBeLessThanOrEqual(ALTURA); });
  });
});

test('nenhum nome fica embaixo da lista, da ficha aberta ou dos botões; o corpo que eles cobrem não tem nome', () => {
  const c = cena([{ chave: 'Mars', em: [-55, 0, 0], raio: 0.5, ...MUNDO }, { chave: 'Venus', em: [40, 0, 0], raio: 0.5, ...MUNDO }]), ocupado = [[0, 0, 288, ALTURA], [1180, 100, 1580, 800]];
  c.arrumar({ ocupado }); expect([c.letra('Mars'), c.letra('Venus')]).toEqual([0, 0]);
  const naBeira = cena([{ chave: 'Uranus', em: [0, 0, 0], raio: 0.5, ...MUNDO }]); // metade do disco para fora do botão
  naBeira.arrumar({ ocupado: [[700, 410, 900, ALTURA / 2 + 1]] }); expect(naBeira.letra('Uranus')).toBe(15); expect(naBeira.onde('Uranus').y).toBeGreaterThanOrEqual(ALTURA / 2 + 1);
  c.no.Mars.position.x = -46; c.no.Venus.position.x = 34; c.arrumar({ ocupado });
  expect([c.letra('Mars'), c.letra('Venus')]).toEqual([15, 15]); expect(c.onde('Mars').x).toBeGreaterThanOrEqual(288); expect(c.onde('Venus').x1).toBeLessThanOrEqual(1180);
});

test('planeta enorme, cortado pela tela e pela ficha: o nome acha um ponto livre, inteiro, perto da beira dele', () => {
  LETRAS.largo = 9.6; // "Cobrança e Recuperação"
  const ocupado = [[1000, 95, 1580, 420], [500, 810, 1020, 862]], livre = ({ x, y, x1, y1 }) => x >= 0 && y >= 0 && x1 <= LARGURA && y1 <= ALTURA && !ocupado.some(([a, b, c, d]) => x < c && a < x1 && y < d && b < y1);
  [[[95, 0, 0], 66], [[60, 10, 0], 55], [[10, -75, 0], 50], [[-70, 45, 0], 40], [[0, 0, 0], 60]].forEach(([em, raio]) => {
    const c = cena([{ chave: 'Neptune', em, raio, ...MUNDO }]); c.arrumar({ ocupado, topo: 76 });
    expect([em, c.letra('Neptune'), livre(c.onde('Neptune'))]).toEqual([em, 24, true]);
  });
  LETRAS.largo = 5;
});

test('o nome não vai morar longe do planeta: espremido atrás da ficha, sem lugar por perto, ele fica sem nome', () => {
  const ficha = [1150, 90, 1568, 800], c = cena([{ chave: 'Neptune', em: [72.5, 24, 0], raio: 2, ...MUNDO }]); // só uma beira dele aparece, entre a ficha e o fim da tela
  c.arrumar({ ocupado: [ficha], topo: 76 }); expect(c.letra('Neptune')).toBe(0);
  c.no.Neptune.position.x = 28; c.arrumar({ ocupado: [ficha], topo: 76 }); expect(c.letra('Neptune')).toBe(15); // saiu de trás dela
  const { x, x1 } = c.onde('Neptune'); expect(c.naTela('Neptune')[0] - (x + x1) / 2).toBeLessThan(150); expect(x1).toBeLessThanOrEqual(1150);
});

test('o planeta corre pela tela e o nome vai junto, sem atraso: não passa da beira nem entra no painel', () => {
  const c = cena([{ chave: 'Mars', em: [0, 0, 0], raio: 6, ...MUNDO }]), ocupado = [[1100, 0, 1200, 380]], fora = []; c.arrumar({ ocupado });
  for (let n = 0; n < 60; n += 1) {
    c.no.Mars.position.x += 1.2; c.no.Mars.updateMatrixWorld(true); c.nomes.arrumar(renderer, c.camera, { quanto: 1, ocupado, delta: 1 / 30 });
    const { x, y, x1, y1 } = c.onde('Mars'); if (x1 > LARGURA || (x < 1190 && x1 > 1110 && y < 370 && y1 > 0)) fora.push([n, Math.round(x), Math.round(y)]);
  }
  expect(fora).toEqual([]);
});

test('abriu um painel em volta da lua e não sobrou lugar: o nome dela some, em vez de ficar por baixo', () => {
  const c = cena([{ chave: 'Jason-2', em: [0, 0, 0], raio: 0.1 }]); c.arrumar(); expect(c.letra('Jason-2')).toBe(12);
  c.arrumar({ ocupado: [[0, 0, 795, ALTURA], [805, 0, LARGURA, ALTURA]] }); expect(c.letra('Jason-2')).toBe(0);
});

test('o nome de um satélite que muda para longe some e volta no lugar novo: não atravessa o que está no caminho', () => {
  const c = cena([{ chave: 'Jupiter', em: [0, 0, 0], raio: 12, ...MUNDO }, { chave: 'Io', em: [0, 0, 13], volta: 'Jupiter', raio: 6 }]), meio = () => { const { x, x1 } = c.onde('Io'); return (x + x1) / 2; };
  c.arrumar({ ocupado: [[820, 0, LARGURA, ALTURA]] }); const antes = meio(); expect(antes).toBeLessThan(800);
  let visto = []; for (let n = 0; n < 40; n += 1) { c.nomes.arrumar(renderer, c.camera, { quanto: 1, ocupado: [[0, 0, 780, ALTURA]], delta: 1 / 30 }); const li = [...c.caixa.querySelectorAll('.nomes li')][1]; if (Number(li.style.opacity) > 0.1) visto.push(parseFloat(/translate\(([-\d.]+)px/.exec(li.style.transform)[1])); }
  expect(visto.length).toBeGreaterThan(10); expect(visto.filter((x) => x < 780)).toEqual([]);
});

test('nome parado não mexe na página: só escreve quando muda', () => {
  const c = cena([{ chave: 'Mars', em: [-20, 0, 0], raio: 0.5, ...MUNDO }, { chave: 'Jason-2', em: [20, 0, 0], raio: 0.75 }]); c.arrumar();
  const mudancas = new MutationObserver(() => {}); mudancas.observe(c.caixa, { attributes: true, childList: true, subtree: true });
  c.arrumar(); expect(mudancas.takeRecords().length).toBe(0);
  c.no.Mars.position.x += 1; c.arrumar(); expect(mudancas.takeRecords().length).toBeGreaterThan(0);
});

test('lua escondida atrás do planeta perde o nome; na frente ou ao lado, tem', () => {
  const c = cena([{ chave: 'Jupiter', em: [0, 0, 0], raio: 1, ...MUNDO }, { chave: 'Io', em: [0.3, 0, -3], volta: 'Jupiter', raio: 0.05 }, { chave: 'Europa', em: [-0.4, 0, 3], volta: 'Jupiter', raio: 0.05 }, { chave: 'Callisto', em: [2.6, 0, 0], volta: 'Jupiter', raio: 0.05 }], { longe: 9 });
  c.arrumar(); expect(['Jupiter', 'Io', 'Europa', 'Callisto'].map(c.letra)).toEqual([24, 0, 14, 14]);
  const caixas = ['Jupiter', 'Europa', 'Callisto'].map(c.onde); caixas.forEach((a, n) => caixas.slice(n + 1).forEach((b) => expect(seBatem(a, b)).toBe(false)));
});

test('de longe, a lua colada no planeta ainda não tem nome: não se separa dele', () => {
  const c = cena([{ chave: 'Pluto', em: [0, 0, 0], raio: 0.2, ...MUNDO }, { chave: 'Charon', em: [1.2, 0, 0], volta: 'Pluto', raio: 0.09 }]); c.arrumar();
  expect([c.letra('Pluto'), c.letra('Charon')]).toEqual([15, 0]);
  const perto = cena([{ chave: 'Pluto', em: [0, 0, 0], raio: 0.2, ...MUNDO }, { chave: 'Charon', em: [1.2, 0, 0], volta: 'Pluto', raio: 0.09 }], { longe: 12 }); perto.arrumar();
  expect(perto.letra('Charon')).toBeGreaterThan(0);
});

test('o botão Nomes apaga os das luas e dos satélites; os dos planetas ficam', () => {
  const c = cena([{ chave: 'Mars', em: [-20, 0, 0], raio: 0.5, ...MUNDO }, { chave: 'Jason-2', em: [20, 0, 0], raio: 0.75 }]);
  c.arrumar({ menores: 0 }); expect([c.letra('Mars'), c.letra('Jason-2')]).toEqual([15, 0]);
  c.arrumar(); expect(c.letra('Jason-2')).toBe(12);
  c.arrumar({ quanto: 0 }); expect([c.letra('Mars'), c.letra('Jason-2')]).toEqual([0, 0]); // a pintura de um mundo cobre a cena
});

test('no filme, só as paradas têm nome, todas do tamanho de um planeta', () => {
  const c = cena([{ chave: 'Sun', em: [0, 0, 0], raio: 5, mundo: true }, { chave: 'Mars', em: [-20, 0, 0], raio: 0.5, ...MUNDO }, { chave: 'Moon', em: [20, 0, 0], raio: 0.4, parada: true }, { chave: 'Jason-2', em: [40, 0, 0], raio: 0.75 }]);
  c.arrumar({ filme: true }); expect(['Sun', 'Mars', 'Moon', 'Jason-2'].map(c.letra)).toEqual([0, 15, 15, 0]);
  c.arrumar(); expect(['Sun', 'Mars', 'Moon', 'Jason-2'].map(c.letra)).toEqual([15, 15, 12, 12]);
});

test('todo nome à vista serve de botão, e o que está apagado não', () => {
  const c = cena([{ chave: 'Mars', em: [-20, 0, 0], raio: 0.5, ...MUNDO }, { chave: 'Jason-2', em: [20, 0, 0], raio: 0.75 }]); c.arrumar();
  ['Mars', 'Jason-2'].forEach((n) => { const { x, y, x1, y1 } = c.onde(n); expect(c.nomes.sob((x + x1) / 2, (y + y1) / 2).no.parent).toBe(c.no[n]); expect(c.nomes.sob(x + 2, y1 + 1).no.parent).toBe(c.no[n]); });
  expect(c.nomes.sob(...c.naTela('Mars').map((v, n) => v + n * 200))).toBe(null);
  const { x, y } = c.onde('Jason-2'); c.arrumar({ menores: 0 }); expect(c.nomes.sob(x + 5, y + 5)).toBe(null);
});

test('corpo que a cena escondeu não deixa o nome para trás', () => {
  const c = cena([{ chave: 'Mars', em: [-3, 0, 0], raio: 0.5, ...MUNDO }]); c.arrumar(); expect(c.letra('Mars')).toBe(15);
  c.no.Mars.visible = false; c.arrumar(); expect(c.letra('Mars')).toBe(0);
});

test('visto de cima, o nome continua acima do disco na tela', () => {
  const c = cena([{ chave: 'Jupiter', em: [0, 0, 0], raio: 6, ...MUNDO }], { deCima: true }); c.arrumar();
  const raioNaTela = (6 / (130 * Math.tan(THREE.MathUtils.degToRad(18)))) * (ALTURA / 2);
  expect(c.onde('Jupiter').y1).toBeLessThan(ALTURA / 2 - raioNaTela);
});

test('o planeta traz a área embaixo; o satélite de um curso, o nome dele e o do curso; a lua em volta do planeta, só o nome', () => {
  const c = cena([]), ficha = (sceneKey, name, customFields, type) => ({ sceneKey, name, type, customFields }), texto = () => [...c.caixa.querySelectorAll('.nomes li')].map((li) => li.innerHTML);
  c.nomes.criar('Venus', { raio: 1, chave: 'Venus', ...MUNDO }); c.nomes.criar('Curso FIDC', { raio: 1, chave: 'Curso FIDC' }); c.nomes.criar('Phobos', { raio: 1, chave: 'Phobos', natural: true });
  c.nomes.escrever([ficha('Venus', 'Vênus', { moduleName: 'Portal do cliente' }), ficha('Curso FIDC', 'Fundamentos de FIDC', { moduleName: 'Curso · 11 módulos', satelite: 'Hubble' }, 'curso'), ficha('Phobos', 'Fobos', { moduleName: 'Pesquisa de compradores' })]);
  expect(texto()).toEqual(['Vênus<small>Portal do cliente</small>', 'Hubble<small>Curso · Fundamentos de FIDC</small>', 'Fobos']);
});
