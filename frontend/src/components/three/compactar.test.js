import * as THREE from 'three';
import { criarCompactador } from './compactar';

// Uma placa de mentira: guarda o que foi criado, apagado e comprimido. A conta dos blocos roda na placa de verdade (medida: erro de 48 a 60 dB na tela)
function placa({ semFormato = false } = {}) {
  const feito = { apagadas: [], comprimidas: [] }, nada = () => {};
  const gl = new Proxy({ createTexture: () => ({ nova: true }), createBuffer: () => ({}), deleteTexture: (t) => feito.apagadas.push(t), getSyncParameter: () => 'SIGNALED', compressedTexSubImage2D: (_, n, __, ___, w, h, formato, bytes) => feito.comprimidas.push([n, formato, w, h, bytes]),
    getExtension: () => (semFormato ? null : { COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT: 'cor', COMPRESSED_RGBA_BPTC_UNORM_EXT: 'dado', COMPRESSED_RED_GREEN_RGTC2_EXT: 'relevo', TEXTURE_MAX_ANISOTROPY_EXT: 1 }) }, { get: (o, k) => (k in o ? o[k] : /^[A-Z]/.test(k) ? k : nada) });
  const guardadas = new Map(), properties = { get: (x) => { if (!guardadas.has(x)) guardadas.set(x, {}); return guardadas.get(x); } };
  return { feito, properties, getContext: () => gl, resetState: jest.fn(), capabilities: { getMaxAnisotropy: () => 16 } };
}
const foto = (r, w, h, campos = {}) => { const t = Object.assign(new THREE.Texture({ width: w, height: h }), campos), subida = { foto: `${w}x${h}` }; r.properties.get(t).__webglTexture = subida; return [t, subida]; };
const cena = (material) => new THREE.Scene().add(new THREE.Mesh(new THREE.BufferGeometry(), material));

test('a foto do material vira BC7 e o relevo, BC5, com todos os níveis; a antiga sai da placa', () => {
  const r = placa(), [map, cor] = foto(r, 512, 256, { colorSpace: THREE.SRGBColorSpace }), [normalMap, relevo] = foto(r, 512, 256), c = criarCompactador(r), s = cena(new THREE.MeshStandardMaterial({ map, normalMap }));
  for (let n = 0; n < 4; n += 1) c.andar(s);
  expect([...r.feito.apagadas.filter((t) => t.foto)].length).toBe(2); expect([cor, relevo].every((t) => r.feito.apagadas.includes(t))).toBe(true);
  expect(r.properties.get(map).__webglTexture.nova).toBe(true);
  const porFormato = (f) => r.feito.comprimidas.filter(([, formato]) => formato === f);
  expect(porFormato('cor').map(([n, , w, h, bytes]) => [n, w, h, bytes])).toEqual(porFormato('relevo').map(([n, , w, h, bytes]) => [n, w, h, bytes]));
  expect(porFormato('cor').length).toBe(10); expect(porFormato('cor')[0]).toEqual([0, 'cor', 512, 256, 512 * 256]); expect(porFormato('cor')[9]).toEqual([9, 'cor', 1, 1, 16]);
});
test('ficam de fora: tela pintada pelo site, foto pequena, lado que não é múltiplo de quatro e a que ainda não subiu', () => {
  const r = placa(), tela = new THREE.CanvasTexture({ width: 512, height: 512 }), [pequena] = foto(r, 128, 4), [torta] = foto(r, 2400, 1350), aCaminho = new THREE.Texture({ width: 512, height: 512 }); r.properties.get(tela).__webglTexture = {};
  const c = criarCompactador(r), s = cena([tela, pequena, torta, aCaminho].map((map) => new THREE.MeshBasicMaterial({ map }))); for (let n = 0; n < 6; n += 1) c.andar(s);
  expect(r.feito.comprimidas).toEqual([]);
});
test('a que saiu da placa no meio da conta não volta', () => {
  const r = placa(), [map] = foto(r, 512, 512), c = criarCompactador(r), s = cena(new THREE.MeshBasicMaterial({ map })); c.andar(s);
  r.properties.get(map).__webglTexture = undefined; c.andar(s); expect(r.feito.comprimidas).toEqual([]);
});
test('a imagem já fechada diz o tamanho que tinha, e sem mipmaps vai um nível só', () => {
  const r = placa(), [map] = foto(r, 0, 0, { userData: { lados: [1024, 512] }, generateMipmaps: false, minFilter: THREE.LinearFilter }), c = criarCompactador(r), s = cena(new THREE.MeshBasicMaterial({ map })); for (let n = 0; n < 6; n += 1) c.andar(s);
  expect(r.feito.comprimidas.every(([n, formato, w]) => n === 0 && formato === 'dado' && w === 1024)).toBe(true); expect(r.feito.comprimidas.reduce((soma, [, , , h]) => soma + h, 0)).toBe(512);
});
test('sem os formatos na placa, nada muda', () => {
  const r = placa({ semFormato: true }), [map, antes] = foto(r, 512, 512), c = criarCompactador(r); c.andar(cena(new THREE.MeshBasicMaterial({ map }))); expect(r.properties.get(map).__webglTexture).toBe(antes); expect(r.resetState).not.toHaveBeenCalled();
});
test('uma foto grande vai em fatias, e a antiga fica até a última', () => {
  const r = placa(), [map, antiga] = foto(r, 4096, 2048, { colorSpace: THREE.SRGBColorSpace }), c = criarCompactador(r), s = cena(new THREE.MeshBasicMaterial({ map })); let quadros = 0;
  while (r.properties.get(map).__webglTexture === antiga && quadros < 40) { c.andar(s); quadros += 1; }
  expect(quadros).toBeGreaterThan(8); expect(quadros).toBeLessThan(20); expect(r.feito.apagadas).toContain(antiga);
  const doPrimeiro = r.feito.comprimidas.filter(([n]) => n === 0); expect(doPrimeiro.reduce((soma, [, , , h]) => soma + h, 0)).toBe(2048); expect(Math.max(...r.feito.comprimidas.map(([, , , , bytes]) => bytes))).toBeLessThanOrEqual(1 << 20);
});
test('a placa que demora fica com fatias pequenas; a que acaba no mesmo quadro ganha maiores', () => {
  const porQuadro = (ms) => { // quantos pontos sobem em cada quadro, numa placa que leva ms para acabar uma fatia
    let agora = 0; const relogio = jest.spyOn(performance, 'now').mockImplementation(() => agora), r = placa(), [map] = foto(r, 4096, 2048, { colorSpace: THREE.SRGBColorSpace }), c = criarCompactador(r), s = cena(new THREE.MeshBasicMaterial({ map })), lotes = [];
    for (let n = 0; n < 90; n += 1) { const antes = r.feito.comprimidas.length; c.andar(s); lotes.push(r.feito.comprimidas.slice(antes).reduce((soma, [, , , , bytes]) => soma + bytes, 0)); agora += ms; }
    relogio.mockRestore(); return Math.max(...lotes);
  };
  expect(porQuadro(50)).toBeLessThanOrEqual(1 << 17); expect(porQuadro(16)).toBe(1 << 20);
});
