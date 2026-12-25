// Arredonda a malha do traje: cada triângulo vira quatro, e o ponto novo de cada aresta segue a curva que as normais das
// pontas descrevem. O contorno do capacete, das mangas e das luvas deixa de mostrar os lados do polígono, sem pesar no arquivo.
// Quina viva fica quina: onde as faces em volta de um ponto olham para lados muito diferentes, nada se curva.
// Vetores numéricos de propósito: são 31 mil triângulos, com a cena já girando atrás do convite.
import * as THREE from 'three';

const QUINA = Math.cos(THREE.MathUtils.degToRad(48)), CURVA = 0.5; // 0.5 é o valor que cai em cima do círculo

export function arredondar(g) {
  const base = g.attributes.position.count, quantos = g.index.count, teto = base + quantos, I = new Uint32Array(quantos); // no máximo um ponto novo por lado
  for (let k = 0; k < quantos; k++) I[k] = g.index.getX(k);
  const ler = (a) => { const n = a.itemSize, v = new Float32Array(teto * n); for (let i = 0; i < base; i++) for (let q = 0; q < n; q++) v[i * n + q] = a.getComponent(i, q); return v; };
  const folhas = [
    ...Object.entries(g.attributes).map(([nome, a]) => ({ nome, n: a.itemSize, v: ler(a) })),
    ...Object.entries(g.morphAttributes).flatMap(([nome, as]) => as.map((a) => ({ nome, forma: true, n: a.itemSize, v: ler(a) })))
  ];
  const P = folhas.find((x) => x.nome === 'position' && !x.forma).v;

  // O mesmo lugar é o mesmo ponto, mesmo onde a costura da pintura o divide em dois: onde[i] é o primeiro dos iguais
  const onde = new Uint32Array(base), ordem = new Uint32Array(base).map((_, i) => i).sort((a, b) => P[a * 3] - P[b * 3] || P[a * 3 + 1] - P[b * 3 + 1] || P[a * 3 + 2] - P[b * 3 + 2]);
  for (let k = 0, dono = ordem[0]; k < base; k++) { const i = ordem[k]; if (P[i * 3] !== P[dono * 3] || P[i * 3 + 1] !== P[dono * 3 + 1] || P[i * 3 + 2] !== P[dono * 3 + 2]) dono = i; onde[i] = dono; }

  // A normal de cada ponto é a soma das faces em volta, e a face maior pesa mais. Macio: nenhuma delas foge demais dessa normal
  const F = new Float64Array(quantos), N = new Float64Array(base * 3), macio = new Uint8Array(base);
  for (let k = 0; k < quantos; k += 3) {
    const a = onde[I[k]] * 3, b = onde[I[k + 1]] * 3, c = onde[I[k + 2]] * 3, x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], u = P[c] - P[a], v = P[c + 1] - P[a + 1], w = P[c + 2] - P[a + 2];
    F[k] = y * w - z * v; F[k + 1] = z * u - x * w; F[k + 2] = x * v - y * u;
    if (F[k] || F[k + 1] || F[k + 2]) [a, b, c].forEach((l) => { N[l] += F[k]; N[l + 1] += F[k + 1]; N[l + 2] += F[k + 2]; macio[l / 3] = 1; });
  }
  for (let l = 0; l < base * 3; l += 3) { const m = Math.hypot(N[l], N[l + 1], N[l + 2]) || 1; N[l] /= m; N[l + 1] /= m; N[l + 2] /= m; }
  for (let k = 0; k < quantos; k += 3) {
    const m = QUINA * Math.hypot(F[k], F[k + 1], F[k + 2]);
    if (m) for (let q = 0; q < 3; q++) { const l = onde[I[k + q]] * 3; if (F[k] * N[l] + F[k + 1] * N[l + 1] + F[k + 2] * N[l + 2] < m) macio[l / 3] = 0; }
  }

  const feitos = new Map(); let total = base;
  const noMeio = (a, b) => {
    const chave = a < b ? a * base + b : b * base + a, ja = feitos.get(chave), A = onde[a] * 3, B = onde[b] * 3;
    if (ja !== undefined) return ja;
    folhas.forEach(({ nome, n, v, forma }) => {
      const d = total * n;
      for (let q = 0; q < n; q++) v[d + q] = (v[a * n + q] + v[b * n + q]) / 2;
      if (forma) return;
      if (nome === 'normal') { const m = Math.hypot(v[d], v[d + 1], v[d + 2]) || 1; v[d] /= m; v[d + 1] /= m; v[d + 2] /= m; }
      if (nome === 'position' && macio[A / 3] && macio[B / 3]) {
        const x = (P[B] - P[A]) / 2, y = (P[B + 1] - P[A + 1]) / 2, z = (P[B + 2] - P[A + 2]) / 2; // meia aresta; quanto o meio dela desce em relação a cada ponta:
        const deA = x * N[A] + y * N[A + 1] + z * N[A + 2], deB = -(x * N[B] + y * N[B + 1] + z * N[B + 2]);
        for (let q = 0; q < 3; q++) v[d + q] -= (CURVA * (deA * N[A + q] + deB * N[B + q])) / 2;
      }
    });
    feitos.set(chave, total); total += 1;
    return total - 1;
  };
  const novos = new Uint32Array(quantos * 4);
  for (let k = 0; k < quantos; k += 3) {
    const a = I[k], b = I[k + 1], c = I[k + 2], ab = noMeio(a, b), bc = noMeio(b, c), ca = noMeio(c, a);
    novos.set([a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca], k * 4);
  }
  const nova = new THREE.BufferGeometry().setIndex(new THREE.BufferAttribute(novos, 1)); nova.morphTargetsRelative = g.morphTargetsRelative;
  folhas.forEach(({ nome, n, v, forma }) => { const a = new THREE.BufferAttribute(v.slice(0, total * n), n); if (forma) (nova.morphAttributes[nome] ||= []).push(a); else nova.setAttribute(nome, a); });
  return nova;
}
