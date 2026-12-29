import * as THREE from 'three';
import { MUNDOS, cartaz, olharDoMundo } from './mundos';

const PARADAS = ['Sun', 'Mercury', 'Moon', 'Titan', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto', 'Earth'];
const TELAS = [[1920, 1080], [1366, 768], [2560, 1080], [1024, 768], [390, 844]].map(([l, a]) => l / a);
// As medidas que o navegador dá para um nome curto, um médio e o mais comprido (13 letras), em tamanhos de fonte
const NOMES = [2.2, 5.6, 9.4].map((largura) => ({ largura, sobe: 1.24, desce: 0.06 }));

test('cada parada, a abertura e o fim têm nome em duas linhas e as três cores da interface', () => {
  [...PARADAS, 'Abertura', 'Fim'].forEach((chave) => {
    const { titulo, alto, baixo, letra } = MUNDOS[chave];
    expect(titulo).toHaveLength(2);
    [alto, baixo, letra].forEach((cor) => expect(cor).toMatch(/^#[0-9A-F]{6}$/));
  });
});

test('em qualquer tela, as letras cabem e o planeta cobre só o pé delas', () => {
  TELAS.forEach((aspecto) => NOMES.forEach((texto) => {
    const { planeta, letras, fonte } = cartaz(texto, aspecto);
    expect(texto.largura * fonte / 2).toBeLessThanOrEqual(aspecto * 0.93);
    expect(letras.y + letras.meiaAltura).toBeLessThanOrEqual(0.93); // em cima fica a interface
    expect(planeta.y + planeta.raio).toBeLessThan(letras.y + letras.meiaAltura);
    expect(planeta.x + planeta.raio).toBeLessThanOrEqual(aspecto);
    expect(planeta.y - planeta.raio).toBeGreaterThan(-0.85);
  }));
});

test('a câmera põe o planeta no lugar e no tamanho que o cartaz pede, com o Sol do lado', () => {
  const centro = new THREE.Vector3(40, 0, -25), raio = 1.3, pedido = { x: 0.1, y: -0.12, raio: 0.46 }, aspecto = 16 / 9;
  const { pos, giro, fov } = olharDoMundo('Mars', pedido, { centro, raio });
  const camera = new THREE.PerspectiveCamera(fov, aspecto, 0.02, 1000);
  camera.position.copy(pos); camera.quaternion.copy(giro); camera.updateMatrixWorld();
  const visto = centro.clone().project(camera), longe = pos.distanceTo(centro);
  expect(visto.x * aspecto).toBeCloseTo(pedido.x, 2);
  expect(visto.y).toBeCloseTo(pedido.y, 2);
  expect(Math.tan(Math.asin(raio / longe)) / Math.tan(THREE.MathUtils.degToRad(fov / 2))).toBeCloseTo(pedido.raio, 2);
  const aoSol = centro.clone().negate().normalize(), esquerda = new THREE.Vector3(-1, 0, 0).applyQuaternion(giro);
  expect(aoSol.dot(esquerda)).toBeGreaterThan(0.8);
});
