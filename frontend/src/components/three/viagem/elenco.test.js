import * as THREE from 'three';
import { criarCarga, criarLuzDoPainel } from './elenco';

// Só para o Jest não abrir os módulos do three: a luz não usa modelo nenhum
jest.mock('three/examples/jsm/loaders/GLTFLoader', () => ({}));
jest.mock('three/examples/jsm/libs/meshopt_decoder.module.js', () => ({}));
jest.mock('three/examples/jsm/utils/BufferGeometryUtils', () => ({ mergeGeometries: ([primeira]) => primeira }));
jest.mock('../acabamento', () => ({}));
jest.mock('./piloto', () => ({}));
jest.mock('./caixaDoPeito', () => ({}));

// No céu claro de um mundo, o alfa de uma luz tapa o céu (brilho.js). Se só a cor dela escurecesse, a luz paga acabaria numa mancha preta
const daLuz = (grupo) => grupo.children.filter((x) => x.isSprite).slice(0, 3).map(({ material }) => ({ cor: material.color.toArray(), alfa: material.opacity }));
const somePeloAlfa = (com) => {
  const inteira = com(1), quase = com(0.25);
  expect(inteira).toHaveLength(3);
  quase.forEach(({ cor, alfa }, n) => { cor.forEach((c, k) => expect(c).toBeCloseTo(inteira[n].cor[k])); expect(alfa / inteira[n].alfa).toBeCloseTo(0.25); });
};
const O = new THREE.Vector3();

it('a luz lá fora se apaga pelo alfa, com a cor que tinha', () => {
  const luz = criarCarga(), camera = new THREE.PerspectiveCamera();
  somePeloAlfa((forca) => { luz.atualizar(new THREE.Vector3(0, 0, -2), { t: 1, base: O, tamanho: 0.1, valor: 1, pulso: 0, camera, forca }); return daLuz(luz.grupo); });
});

it('no painel, a paga e a falsa se apagam pelo alfa, com a cor que tinham', () => {
  jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ createLinearGradient: () => ({ addColorStop() {} }), fillRect() {} }); // o brilho do metal do berço
  const painel = criarLuzDoPainel(), com = (carga) => { painel.atualizar({ t: 1, chega: 2, vendida: 0, parte: 0, doFundo: O, cargas: [carga, {}, {}] }); return daLuz(painel.grupo); };
  somePeloAlfa((x) => com({ vira: 1, vai: 1 - x }));
  somePeloAlfa((x) => com({ fria: 1, acesa: x }));
});
