import * as THREE from 'three';
import { texturaRadial, degrade } from './radial';

const { fromHalfFloat } = THREE.DataUtils;

test('o degradê passa pelas cores pedidas, em luz linear, e para nas pontas', () => {
  const cor = degrade([[0, 255, 0, 0, 1], [0.5, 255, 128, 0, 0.4], [1, 0, 0, 0, 0]]), certo = new THREE.Color().setRGB(1, 128 / 255, 0, THREE.SRGBColorSpace);
  expect(cor(-1)).toEqual([1, 0, 0, 1]);
  expect(cor(0.5)[1]).toBeCloseTo(certo.g, 5);
  expect(cor(0.25)[3]).toBeCloseTo(0.7, 6);
  expect(cor(3)[3]).toBe(0);
});

test('a textura cai lisa do meio à borda, sem os degraus de 8 bits, e traz todos os níveis', () => {
  const t = texturaRadial(64, (r) => [1, 1, 1, Math.max(0, 0.02 * (1 - r))]), linha = Array.from({ length: 32 }, (_, k) => fromHalfFloat(t.mipmaps[0].data[(32 * 64 + 32 + k) * 4 + 3]));
  expect(t.mipmaps.map((m) => m.width)).toEqual([64, 32, 16, 8, 4, 2, 1]);
  linha.slice(1).forEach((v, k) => expect(v).toBeLessThan(linha[k])); // em 8 bits, 32 pontos caberiam em 5 valores
  expect(fromHalfFloat(t.mipmaps[6].data[3])).toBeCloseTo(0.02 * (Math.PI / 12), 3); // o nível de um ponto só é a média do cone
});
