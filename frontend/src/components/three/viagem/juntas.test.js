import * as THREE from 'three';
import { convite, criarJuntas } from './juntas';

const PASSO = 1 / 30, quadros = Array.from({ length: 180 }, (_, n) => convite(n * PASSO));
test('o convite: o braço se abre, chama para dentro duas vezes e fica aberto, sem salto; o ombro sai antes do antebraço, e a mão chega depois', () => {
  const dobra = quadros.map((q) => q.dobra), vezes = (alvo) => dobra.filter((d, n) => n && Math.abs(d - alvo) < 0.06 && Math.abs(dobra[n - 1] - alvo) >= 0.06).length;
  expect(vezes(0)).toBe(2); expect(vezes(1)).toBe(2); expect(dobra.at(-1)).toBeCloseTo(0.12, 2);
  dobra.slice(1).forEach((d, n) => expect(Math.abs(d - dobra[n])).toBeLessThan(0.07));
  const pico = (qual) => quadros.slice(28, 76).map(qual).reduce((m, v, n, l) => (v > l[m] ? n : m), 0); expect(pico((q) => q.punho)).toBeGreaterThan(pico((q) => q.dobra)); expect(pico((q) => q.ombro)).toBeLessThan(pico((q) => q.dobra));
});
test('as pernas balançam para a frente e para trás, uma de cada vez, e quase nada para dentro do casco', () => {
  const [d, e] = [0, 1].map((n) => quadros.map((q) => q.joelhos[n])); expect(Math.min(...d)).toBeLessThan(-0.6); expect(Math.max(...d, ...e)).toBeLessThan(0.14);
  d.forEach((v, n) => expect(v + e[n]).toBeCloseTo(-0.56, 5));
});
test('as juntas são medidas dentro da malha, onde quer que o modelo esteja', () => {
  const g = new THREE.BufferGeometry().setAttribute('_rig', new THREE.BufferAttribute(new Float32Array(4), 4)), juntas = { ombro: [1, 2, 3], cotovelo: [0, 1, 0], punho: [0, 2, 0], joelhos: [[-1, 0, 0], [1, 0, 0]], eixo: [0, 0, 1], meia: 1 };
  const malha = Object.assign(new THREE.Mesh(g, new THREE.MeshStandardMaterial()), { userData: { juntas } }), modelo = new THREE.Group().add(malha); malha.position.set(0, 1, 0); malha.scale.setScalar(2); modelo.position.set(7, 7, 7); new THREE.Group().add(modelo).scale.setScalar(3);
  const antes = malha.material.onBeforeCompile, mexer = criarJuntas(modelo), shader = { uniforms: {}, vertexShader: 'void main() {\n#include <morphnormal_vertex>\n#include <morphtarget_vertex>\n}' }; expect(malha.material.onBeforeCompile).not.toBe(antes); malha.material.onBeforeCompile(shader, null);
  expect(shader.uniforms.uJunta.value[0].toArray()).toEqual([0.5, 0.5, 1.5]); expect(shader.vertexShader.match(/articular\(/g)).toHaveLength(3);
  mexer({ dobra: 1, joelhos: [-0.2, 0.1] }); expect(shader.uniforms.uGiro.value).toEqual([0, 1, 0, -0.2, 0.1]); mexer({ dobra: 0 }); expect(shader.uniforms.uGiro.value[1]).toBe(-1);
});
