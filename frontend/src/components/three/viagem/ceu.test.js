import * as THREE from 'three';
import { HORAS, luzDaTela, uniformesDoCeu, acertarHora } from './ceu';

// A conta do fim da imagem: o filtro (../acabamento) e a curva de filme do three, com a exposição da cena
const IN = new THREE.Matrix3().set(0.59719, 0.35458, 0.04823, 0.07600, 0.90834, 0.01566, 0.02840, 0.13383, 0.83777), OUT = new THREE.Matrix3().set(1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602);
const naTela = (luz) => {
  const cada = (v, f) => v.fromArray(v.toArray().map(f)), curva = (x) => (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.4329510) + 0.238081);
  const v = cada(cada(luz.clone(), (x, n) => (Math.max(x + [0.0014, 0.0021, 0.0028][n], 0) ** 0.95 * [1.08, 1, 0.96][n] * 0.65) / 0.6).applyMatrix3(IN), curva).applyMatrix3(OUT);
  return cada(v, (x) => { const c = Math.min(Math.max(x, 0), 1); return c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055; });
};

describe('o céu da fábrica', () => {
  test('a luz calculada para cada cor dá, na tela, a mesma cor', () => {
    Object.entries(HORAS).forEach(([hora, h]) => ['baixo', 'meio', 'alto', 'luz', 'clara', 'escura', 'bruma'].forEach((qual) => {
      const saiu = naTela(luzDaTela(h[qual])); expect([hora, qual, saiu.distanceTo(h[qual]) < 0.02]).toEqual([hora, qual, true]);
    }));
  });
  test('a passagem de uma hora para a outra começa numa e termina na outra', () => {
    const u = uniformesDoCeu();
    acertarHora(u, 'aurora', 'manha', 0); expect(u.uAlto.value.distanceTo(HORAS.aurora.alto)).toBeCloseTo(0); expect(u.uSol.value.toArray()).toEqual(HORAS.aurora.sol);
    acertarHora(u, 'aurora', 'manha', 1); expect(u.uAlto.value.distanceTo(HORAS.manha.alto)).toBeCloseTo(0); expect(u.uSome.value).toBeCloseTo(HORAS.manha.some);
  });
});
