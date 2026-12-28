import * as THREE from 'three';
import { malhaFina, normaisDoRedondo } from './redondo';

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
test('a malha fina tem a forma do corpo e a foto no lugar dos GLB: o norte em v = 0 e a longitude 0, no meio dela, virada para +x', () => {
  const corpo = new THREE.SphereGeometry(1, 48, 24).scale(2.3, 2.07, 2.3); corpo.computeBoundingBox();
  const fina = malhaFina(corpo), p = fina.getAttribute('position'), uv = fina.getAttribute('uv'), certa = (v) => v.divide(new THREE.Vector3(2.3 ** 2, 2.07 ** 2, 2.3 ** 2)), ponto = new THREE.Vector3();
  expect(Math.max(...errosEmGraus(fina, certa))).toBeLessThan(0.05);
  let vistos = 0;
  for (let i = 0; i < p.count; i++) {
    ponto.fromBufferAttribute(p, i);
    if (uv.getX(i) === 0.5 && uv.getY(i) === 0.5) { vistos += 1; expect(ponto.x).toBeCloseTo(2.3); expect(ponto.y).toBeCloseTo(0); }
    if (uv.getY(i) === 0) expect(ponto.y).toBeCloseTo(2.07);
    if (uv.getX(i) === 0.75 && uv.getY(i) === 0.5) expect(ponto.z).toBeCloseTo(-2.3); // a leste, a longitude cresce para -z
  }
  expect(vistos).toBe(1);
});
