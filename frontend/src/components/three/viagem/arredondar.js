// Arredonda a malha do traje: cada triângulo vira quatro, e o ponto novo de cada aresta segue a curva que as normais das
// pontas descrevem. O contorno do capacete, das mangas e das luvas deixa de mostrar os lados do polígono, sem pesar no arquivo.
// Quina viva fica quina: onde as faces em volta de um ponto olham para lados muito diferentes, nada se curva.
// Vetores numéricos e gavetas próprias, no lugar de Map e de ordenar, de propósito: são 29 mil triângulos, e o visitante espera o filme num PC fraco. Entre uma etapa e
// outra, a página respira (folego, de lib/respiro.js)
import * as THREE from 'three';

const QUINA = Math.cos(THREE.MathUtils.degToRad(48)), CURVA = 0.5; // 0.5 é o valor que cai em cima do círculo

// O número de cada par ou trinca já vista; o que é novo recebe o próximo número
const gavetas = (quantos) => new Int32Array(2 ** Math.ceil(Math.log2(quantos * 2 + 1))).fill(-1);

export async function arredondar(g, folego = () => {}) {
  const base = g.attributes.position.count, quantos = g.index.count, teto = base + quantos, I = new Uint32Array(quantos); // no máximo um ponto novo por lado
  for (let k = 0; k < quantos; k++) I[k] = g.index.getX(k);
  const ler = (a) => { const n = a.itemSize, v = new Float32Array(teto * n); for (let q = 0; q < n; q++) for (let i = 0; i < base; i++) v[i * n + q] = a.getComponent(i, q) + 0; return v; }; // + 0: o zero negativo é o mesmo lugar
  const folhas = [], por = async (nome, a, forma) => { await folego(); folhas.push({ nome, forma, n: a.itemSize, v: ler(a) }); };
  for (const [nome, a] of Object.entries(g.attributes)) await por(nome, a, false);
  for (const [nome, as] of Object.entries(g.morphAttributes)) for (const a of as) await por(nome, a, true);
  const P = folhas.find((x) => x.nome === 'position' && !x.forma).v;
  await folego();

  // O mesmo lugar é o mesmo ponto, mesmo onde a costura da pintura o divide em dois: onde[i] é o primeiro dos iguais
  const onde = new Uint32Array(base), bits = new Int32Array(P.buffer), lugares = gavetas(base), fimL = lugares.length - 1;
  for (let i = 0, l = 0; i < base; i++, l += 3) {
    let h = (Math.imul(bits[l], 73856093) ^ Math.imul(bits[l + 1], 19349663) ^ Math.imul(bits[l + 2], 83492791)); h = (h ^ (h >>> 15)) & fimL;
    let j = lugares[h];
    while (j >= 0 && (P[j * 3] !== P[l] || P[j * 3 + 1] !== P[l + 1] || P[j * 3 + 2] !== P[l + 2])) { h = (h + 1) & fimL; j = lugares[h]; }
    if (j < 0) { lugares[h] = i; j = i; }
    onde[i] = j;
  }

  await folego();
  // A normal de cada ponto é a soma das faces em volta, e a face maior pesa mais. Macio: nenhuma delas foge demais dessa normal
  const F = new Float64Array(quantos), N = new Float64Array(base * 3), macio = new Uint8Array(base);
  for (let k = 0; k < quantos; k += 3) {
    const a = onde[I[k]] * 3, b = onde[I[k + 1]] * 3, c = onde[I[k + 2]] * 3, x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], u = P[c] - P[a], v = P[c + 1] - P[a + 1], w = P[c + 2] - P[a + 2];
    F[k] = y * w - z * v; F[k + 1] = z * u - x * w; F[k + 2] = x * v - y * u;
    if (F[k] || F[k + 1] || F[k + 2]) for (let q = 0; q < 3; q++) { const l = onde[I[k + q]] * 3; N[l] += F[k]; N[l + 1] += F[k + 1]; N[l + 2] += F[k + 2]; macio[l / 3] = 1; }
  }
  for (let l = 0; l < base * 3; l += 3) { const m = Math.hypot(N[l], N[l + 1], N[l + 2]) || 1; N[l] /= m; N[l + 1] /= m; N[l + 2] /= m; }
  for (let k = 0; k < quantos; k += 3) {
    const m = QUINA * Math.hypot(F[k], F[k + 1], F[k + 2]);
    if (m) for (let q = 0; q < 3; q++) { const l = onde[I[k + q]] * 3; if (F[k] * N[l] + F[k + 1] * N[l + 1] + F[k + 2] * N[l + 2] < m) macio[l / 3] = 0; }
  }

  await folego();
  // Primeiro, só quem é vizinho de quem: cada aresta ganha um ponto, que as duas faces dela dividem. DeA e DeB: as pontas de cada ponto novo
  const DeA = new Uint32Array(quantos), DeB = new Uint32Array(quantos), arestas = gavetas(quantos), fimA = arestas.length - 1; let feitos = 0;
  const noMeio = (a, b) => {
    const x = a < b ? a : b, y = a < b ? b : a; let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663); h = (h ^ (h >>> 15)) & fimA;
    let j = arestas[h];
    while (j >= 0 && (DeA[j] !== x || DeB[j] !== y)) { h = (h + 1) & fimA; j = arestas[h]; }
    if (j < 0) { j = feitos; arestas[h] = j; DeA[j] = x; DeB[j] = y; feitos += 1; }
    return base + j;
  };
  const novos = new Uint32Array(quantos * 4);
  for (let k = 0; k < quantos; k += 3) {
    const a = I[k], b = I[k + 1], c = I[k + 2], ab = noMeio(a, b), bc = noMeio(b, c), ca = noMeio(c, a);
    novos.set([a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca], k * 4);
  }
  // Depois, um atributo por vez: o ponto novo é a média das pontas; a normal volta a medir 1, e o lugar desce até a curva
  const total = base + feitos;
  for (const { nome, n, v, forma } of folhas) {
    await folego();
    for (let j = 0, d = base * n; j < feitos; j++, d += n) for (let q = 0; q < n; q++) v[d + q] = (v[DeA[j] * n + q] + v[DeB[j] * n + q]) / 2;
    if (!forma && nome === 'normal') for (let d = base * 3; d < total * 3; d += 3) { const m = Math.hypot(v[d], v[d + 1], v[d + 2]) || 1; v[d] /= m; v[d + 1] /= m; v[d + 2] /= m; }
  }
  for (let j = 0, d = base * 3; j < feitos; j++, d += 3) {
    const A = onde[DeA[j]] * 3, B = onde[DeB[j]] * 3; if (!macio[A / 3] || !macio[B / 3]) continue;
    const x = (P[B] - P[A]) / 2, y = (P[B + 1] - P[A + 1]) / 2, z = (P[B + 2] - P[A + 2]) / 2; // meia aresta; quanto o meio dela desce em relação a cada ponta:
    const deA = x * N[A] + y * N[A + 1] + z * N[A + 2], deB = -(x * N[B] + y * N[B + 1] + z * N[B + 2]);
    for (let q = 0; q < 3; q++) P[d + q] -= (CURVA * (deA * N[A + q] + deB * N[B + q])) / 2;
  }
  const nova = new THREE.BufferGeometry().setIndex(new THREE.BufferAttribute(novos, 1)); nova.morphTargetsRelative = g.morphTargetsRelative;
  folhas.forEach(({ nome, n, v, forma }) => { const a = new THREE.BufferAttribute(v.slice(0, total * n), n); if (forma) (nova.morphAttributes[nome] ||= []).push(a); else nova.setAttribute(nome, a); });
  // A medida é a de antes: refeita, percorreria os cem mil pontos e as poses no primeiro quadro em que ele aparece
  if (g.boundingBox) nova.boundingBox = g.boundingBox.clone(); if (g.boundingSphere) nova.boundingSphere = g.boundingSphere.clone();
  return nova;
}
