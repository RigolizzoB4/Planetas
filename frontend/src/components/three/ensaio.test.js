import * as THREE from 'three';
import { criarEnsaio, programasProntos } from './ensaio';

const peca = (pai) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()); pai.add(m); return m; };
const placa = (render) => ({ info: { programs: [] }, getRenderTarget: () => null, setRenderTarget() {}, compile: jest.fn(), render });

test('cada peça é desenhada uma vez, mesmo a escondida, e tudo volta a ser como era', async () => {
  const cena = new THREE.Scene(), grupo = new THREE.Group(), luz = new THREE.PointLight(), vistas = [];
  const soltas = Array.from({ length: 9 }, () => peca(cena)), escondida = peca(grupo), orbita = peca(cena), alvoDoClique = peca(cena);
  cena.add(grupo, luz); grupo.visible = false; orbita.userData.isOrbit = true; orbita.material.visible = false; alvoDoClique.material.visible = false;
  const daPlaca = placa((_, olho) => {
    expect(luz.layers.test(olho.layers)).toBe(true); // com outro número de luzes, os programas seriam outros
    cena.traverseVisible((no) => { if (no.isMesh && no.layers.test(olho.layers) && no.material.visible && !no.frustumCulled) vistas.push(no); });
  });
  const [brilho, mascara] = [new THREE.ShaderMaterial(), new THREE.ShaderMaterial()];
  await criarEnsaio(daPlaca, cena, new THREE.PerspectiveCamera(), () => null).explorar(() => false, { daImagem: [brilho], porCima: [mascara] });
  const comACena = (m) => daPlaca.compile.mock.calls.find(([peca]) => peca.material === m)[2]; expect([comACena(brilho), comACena(mascara)]).toEqual([undefined, cena]); // o de tela cheia não vê as luzes
  expect(vistas).toHaveLength(11); expect(new Set(vistas)).toEqual(new Set([...soltas, escondida, orbita])); expect(daPlaca.compile).toHaveBeenCalledTimes(13);
  expect([grupo.visible, orbita.material.visible, escondida.frustumCulled, escondida.layers.mask]).toEqual([false, false, true, 1]);
});

test('quando a exploração abre antes do fim, o ensaio para', async () => {
  const cena = new THREE.Scene(), render = jest.fn(); peca(cena);
  await criarEnsaio(placa(render), cena, new THREE.PerspectiveCamera(), () => null).explorar(() => true); expect(render).not.toHaveBeenCalled();
});

test('o programa é montado sem os filhos da peça: a luz presa a ela já conta na cena', async () => {
  const cena = new THREE.Scene(), nave = peca(cena), daPlaca = placa(jest.fn()); nave.add(new THREE.PointLight());
  await criarEnsaio(daPlaca, cena, new THREE.PerspectiveCamera(), () => null).programas([nave], () => false);
  const luzes = []; daPlaca.compile.mock.calls[0][0].traverse((no) => { if (no.isLight) luzes.push(no); });
  expect(luzes).toHaveLength(0); expect(daPlaca.compile.mock.calls[0][0].material).toBe(nave.material); expect(nave.children).toHaveLength(1);
});

test('a espera dos programas acaba quando todos estão prontos; e, com um que nunca responde, no prazo', async () => {
  let pronto = false, acabou = false; const renderer = { info: { programs: [{ isReady: () => true }, { isReady: () => pronto }] } };
  const vez = programasProntos(renderer, { prazo: 5000 }).then(() => { acabou = true; }); await new Promise((f) => { setTimeout(f, 80); }); expect(acabou).toBe(false);
  pronto = true; await vez; expect(acabou).toBe(true);
  pronto = false; const t = performance.now(); await programasProntos(renderer, { prazo: 100 }); expect(performance.now() - t).toBeLessThan(1500);
});
