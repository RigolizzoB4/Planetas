import * as THREE from 'three';
import { criarPerto, comBorda, terraAparece } from './perto';

// Titã não tem mapa de perto: só a malha muda, e nada é baixado
const lua = (nome, redonda = true) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.MeshStandardMaterial()); m.name = nome; m.geometry.computeBoundingBox(); m.geometry.userData = { redonda }; return m; };
const lados = (m) => m.geometry.getAttribute('position').count;
beforeEach(() => { jest.spyOn(THREE.TextureLoader.prototype, 'loadAsync').mockReturnValue(new Promise(() => {})); });
afterEach(() => jest.restoreAllMocks());

test('de perto, o corpo ganha a malha fina; quando a câmera sai, volta à dele', async () => {
  const tita = lua('Titan'), antes = tita.geometry, perto = criarPerto({}, () => tita);
  await perto.vestir(['Titan']); expect(lados(tita)).toBe(257 * 129);
  const fina = tita.geometry; await perto.vestir(['Titan']); expect(tita.geometry).toBe(fina); // pedir de novo não refaz
  await perto.vestir([]); expect(tita.geometry).toBe(antes);
});
test('a mesma lua existe em dois lugares: quem se veste é a que foi clicada', async () => {
  const doAnel = lua('Titan'), deSaturno = lua('Titan'), antes = [doAnel.geometry, deSaturno.geometry], perto = criarPerto({}, () => doAnel);
  await perto.vestir(['Titan']); await perto.vestir(['Titan'], deSaturno);
  expect(doAnel.geometry).toBe(antes[0]); expect(lados(deSaturno)).toBe(257 * 129);
  perto.descartar(); expect(deSaturno.geometry).toBe(antes[1]);
});
test('lua irregular fica como está', async () => {
  const fobos = lua('Phobos', false), antes = fobos.geometry; await criarPerto({}, () => fobos).vestir(['Phobos']); expect(fobos.geometry).toBe(antes);
});

test('no começo do filme, a Terra inteira sai do escuro: o ar dela e as cidades também', () => {
  const material = new THREE.MeshStandardMaterial(); comBorda(material, false, 'terra');
  const shader = { uniforms: {}, vertexShader: '#include <begin_vertex>', fragmentShader: '#include <lights_fragment_end>\n#include <opaque_fragment>' }; material.onBeforeCompile(shader);
  expect(shader.uniforms.uAparece).toBe(terraAparece); expect(terraAparece.value).toBe(1);
  expect(shader.fragmentShader).toMatch(/outgoingLight \*= uAparece;\s*#include <opaque_fragment>/); // depois de tudo o que soma luz
  const outro = new THREE.MeshStandardMaterial(), dele = { uniforms: {}, vertexShader: '', fragmentShader: '#include <opaque_fragment>' }; comBorda(outro, false, 'marte'); outro.onBeforeCompile(dele);
  expect(dele.fragmentShader).not.toContain('uAparece');
});
