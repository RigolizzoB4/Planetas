import * as THREE from 'three';
import { arredondar } from './arredondar';

test('uma bola de poucos lados fica mais redonda, com quatro vezes mais triângulos', async () => {
  const bola = new THREE.SphereGeometry(1, 14, 10), nova = await arredondar(bola), p = nova.attributes.position, ponto = (a, i) => new THREE.Vector3().fromBufferAttribute(a, i);
  expect(nova.index.count).toBe(bola.index.count * 4);
  const falta = []; // quanto o meio de cada aresta fica longe da bola de verdade: antes, na corda, e agora
  for (let k = 0; k < bola.index.count; k += 3) [[0, 1, 1], [1, 2, 4], [2, 0, 2]].forEach(([a, b, novo]) => {
    const corda = ponto(bola.attributes.position, bola.index.getX(k + a)).lerp(ponto(bola.attributes.position, bola.index.getX(k + b)), 0.5).length();
    falta.push([Math.abs(1 - corda), Math.abs(1 - ponto(p, nova.index.getX(k * 4 + novo)).length())]);
  });
  const media = (n) => falta.reduce((s, x) => s + x[n], 0) / falta.length;
  expect(media(1)).toBeLessThan(media(0) * 0.15);
  expect(Math.max(...falta.map((x) => x[1]))).toBeLessThan(0.02);
});

test('uma caixa continua caixa', async () => {
  const nova = (await arredondar(new THREE.BoxGeometry(2, 2, 2))).attributes.position;
  for (let i = 0; i < nova.count; i++) expect(Math.max(Math.abs(nova.getX(i)), Math.abs(nova.getY(i)), Math.abs(nova.getZ(i)))).toBeCloseTo(1, 6);
});

test('a costura da pintura não abre: os dois lados ganham o mesmo ponto', async () => {
  const cano = new THREE.CylinderGeometry(1, 1, 2, 10, 2, true), nova = await arredondar(cano), p = nova.attributes.position;
  const bordas = new Map(), chave = (i) => [p.getX(i), p.getY(i), p.getZ(i)].map((x) => (Math.round(x * 1e5) / 1e5 + 0).toFixed(5)).join();
  for (let k = 0; k < nova.index.count; k += 3) for (let q = 0; q < 3; q++) { const par = [chave(nova.index.getX(k + q)), chave(nova.index.getX(k + ((q + 1) % 3)))].sort().join('|'); bordas.set(par, (bordas.get(par) || 0) + 1); }
  const soltas = [...bordas.entries()].filter(([, n]) => n === 1).map(([par]) => par.split('|').map((x) => Math.abs(Number(x.split(',')[1]))));
  expect(soltas.length).toBe(40); // só as duas bocas do cano
  soltas.forEach(([a, b]) => { expect(a).toBeCloseTo(1, 3); expect(b).toBeCloseTo(1, 3); });
});

test('a pose de braço baixo acompanha', async () => {
  const g = new THREE.PlaneGeometry(1, 1); g.morphTargetsRelative = true;
  g.morphAttributes.position = [new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1], 3)];
  const nova = await arredondar(g), a = nova.morphAttributes.position[0];
  expect(nova.morphTargetsRelative).toBe(true);
  expect(a.count).toBe(nova.attributes.position.count);
  expect(a.getZ(4)).toBeCloseTo(0.0, 6); // o primeiro meio fica entre os cantos 0 e 2, que não sobem
});
