// Textura redonda em meia precisão. cor(r) devolve [vermelho, verde, azul, opacidade], em luz linear, do meio (0) à borda (1).
// Num canvas de 8 bits o navegador pontilha o degradê, e, esticado na tela, o pontilhado vira uma trama no preto do espaço.
import * as THREE from 'three';

const { toHalfFloat } = THREE.DataUtils;

function nivel(lado, cor) {
  const data = new Uint16Array(lado * lado * 4), n = Math.max(1, 32 / lado), em = (k, q) => ((k + (q + 0.5) / n) / lado) * 2 - 1; // nos níveis pequenos, a média de vários pontos
  for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) {
    const soma = [0, 0, 0, 0];
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) cor(Math.hypot(em(x, a), em(y, b))).forEach((v, c) => { soma[c] += v; });
    soma.forEach((v, c) => { data[(y * lado + x) * 4 + c] = toHalfFloat(v / (n * n)); });
  }
  return { data, width: lado, height: lado };
}

export function texturaRadial(lado, cor) {
  const mipmaps = Array.from({ length: Math.log2(lado) + 1 }, (_, n) => nivel(lado / 2 ** n, cor));
  const textura = new THREE.DataTexture(mipmaps[0].data, lado, lado, THREE.RGBAFormat, THREE.HalfFloatType);
  return Object.assign(textura, { mipmaps, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true });
}

const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); // de sRGB para luz
// A conta do degradê de um canvas. pontos: [onde, vermelho, verde, azul, opacidade], como em rgba()
export const degrade = (pontos) => (onde) => {
  const u = THREE.MathUtils.clamp(onde, pontos[0][0], pontos[pontos.length - 1][0]), n = Math.max(1, pontos.findIndex(([ate]) => u <= ate));
  const [de, ...a] = pontos[n - 1], [ate, ...b] = pontos[n], k = (u - de) / (ate - de), v = a.map((x, c) => x + (b[c] - x) * k);
  return [linear(v[0] / 255), linear(v[1] / 255), linear(v[2] / 255), v[3]];
};
