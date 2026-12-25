import * as THREE from 'three';
import { normaisDoRedondo } from './redondo';

// Como o arquivo comprimido entrega: a normal em inteiros de 8 bits, com erro de até meio grau
function emOitoBits(geometria) {
  const n = geometria.getAttribute('normal'), v = Int8Array.from(n.array, (x) => Math.round(x * 127));
  geometria.setAttribute('normal', new THREE.BufferAttribute(v, 3, true)); geometria.computeBoundingBox();
  return geometria;
}
const errosEmGraus = (geometria, certa) => {
  const p = geometria.getAttribute('position'), n = geometria.getAttribute('normal'), a = new THREE.Vector3(), b = new THREE.Vector3();
  const erro = (i) => a.fromBufferAttribute(n, i).normalize().angleTo(certa(b.fromBufferAttribute(p, i)).normalize());
  return Array.from({ length: p.count }, (_, i) => THREE.MathUtils.radToDeg(erro(i)));
};

test('num planeta achatado, a normal volta a ser exata', () => {
  const achatado = new THREE.SphereGeometry(1, 48, 24); achatado.scale(1.6, 1.5, 1.6); achatado.computeVertexNormals();
  const certa = (v) => v.divide(new THREE.Vector3(1.6 ** 2, 1.5 ** 2, 1.6 ** 2)), g = emOitoBits(achatado);
  expect(Math.max(...errosEmGraus(g, certa))).toBeGreaterThan(0.2);
  normaisDoRedondo(g);
  expect(Math.max(...errosEmGraus(g, certa))).toBeLessThan(0.05);
});
test('numa lua irregular e num anel, a normal fica como veio', () => {
  const batata = new THREE.SphereGeometry(1, 24, 12), p = batata.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 + 0.2 * Math.sin(p.getY(i) * 5)));
  [batata, new THREE.RingGeometry(1, 2, 32)].forEach((g) => {
    emOitoBits(g);
    const antes = g.getAttribute('normal');
    normaisDoRedondo(g);
    expect(g.getAttribute('normal')).toBe(antes);
  });
});
