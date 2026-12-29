import * as THREE from 'three';
import { aparecerPronto, prepararCom } from './corpos3d';

jest.mock('three/examples/jsm/loaders/GLTFLoader', () => ({ GLTFLoader: class {} })); // o Jest não abre os módulos de exemplo do three
jest.mock('three/examples/jsm/libs/meshopt_decoder.module.js', () => ({ MeshoptDecoder: {} }));

const peca = () => new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
afterEach(() => { prepararCom(null); jest.restoreAllMocks(); });

test('um corpo só aparece depois de pronto, e um de cada vez', async () => {
  const abrir = [], [a, b] = [peca(), peca()]; prepararCom(() => new Promise((f) => { abrir.push(f); }));
  const deA = aparecerPronto([a]), deB = aparecerPronto([b]); await Promise.resolve();
  expect([a.material.visible, b.material.visible, abrir.length]).toEqual([false, false, 1]);
  abrir[0](); await deA; await Promise.resolve(); expect([a.material.visible, b.material.visible, abrir.length]).toEqual([true, false, 2]);
  abrir[1](); await deB; expect(b.material.visible).toBe(true);
});

test('se o preparo falha, o corpo aparece assim mesmo', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {}); prepararCom(() => Promise.reject(new Error('sem placa')));
  const a = peca(); await aparecerPronto([a]); expect(a.material.visible).toBe(true);
});
