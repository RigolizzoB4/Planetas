import * as THREE from 'three';
import { soltarImagens, texturasLeves } from './texturasLeves';

const TEXTURE_2D = 0x0DE1, CUBO = 0x8513, RGBA8 = 0x8058, SRGB8_ALPHA8 = 0x8C43, RGBA16F = 0x881A, RGBA = 0x1908, BYTE = 0x1401;
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0', MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) Chrome/140.0';
let navegador;
beforeEach(() => { navegador = jest.spyOn(window.navigator, 'userAgent', 'get'); });
afterEach(() => navegador.mockRestore());
const placa = () => {
  const feito = [], nota = (nome) => (...a) => feito.push([nome, ...a]), gl = { TEXTURE_2D, RGBA8, SRGB8_ALPHA8, TEXTURE_BINDING_2D: 0x8069, presa: {}, feito };
  return Object.assign(gl, { getParameter: () => gl.presa, texStorage2D: nota('reserva'), texSubImage2D: nota('escreve'), texImage2D: nota('cria') });
};

test('no Windows, a primeira imagem cria a textura; as seguintes só a atualizam', () => {
  navegador.mockReturnValue(WINDOWS); const gl = placa(), foto = {}; texturasLeves(gl);
  gl.texStorage2D(TEXTURE_2D, 12, SRGB8_ALPHA8, 2048, 1024); gl.texSubImage2D(TEXTURE_2D, 0, 0, 0, RGBA, BYTE, foto); gl.texSubImage2D(TEXTURE_2D, 0, 0, 0, RGBA, BYTE, foto);
  expect(gl.feito).toEqual([['cria', TEXTURE_2D, 0, SRGB8_ALPHA8, RGBA, BYTE, foto], ['escreve', TEXTURE_2D, 0, 0, 0, RGBA, BYTE, foto]]);
});
test('dados com largura e altura entram com a borda zero que texImage2D pede', () => {
  navegador.mockReturnValue(WINDOWS); const gl = placa(), dados = new Uint8Array(16); texturasLeves(gl);
  gl.texStorage2D(TEXTURE_2D, 1, RGBA8, 2, 2); gl.texSubImage2D(TEXTURE_2D, 0, 0, 0, 2, 2, RGBA, BYTE, dados);
  expect(gl.feito).toEqual([['cria', TEXTURE_2D, 0, RGBA8, 2, 2, 0, RGBA, BYTE, dados]]);
});
test('duas texturas esperando a imagem não se misturam', () => {
  navegador.mockReturnValue(WINDOWS); const gl = placa(), a = {}, b = {}; texturasLeves(gl);
  gl.presa = a; gl.texStorage2D(TEXTURE_2D, 1, RGBA8, 4, 4); gl.presa = b; gl.texStorage2D(TEXTURE_2D, 1, SRGB8_ALPHA8, 4, 4);
  gl.presa = a; gl.texSubImage2D(TEXTURE_2D, 0, 0, 0, RGBA, BYTE, 'foto a'); gl.presa = b; gl.texSubImage2D(TEXTURE_2D, 0, 0, 0, RGBA, BYTE, 'foto b');
  expect(gl.feito.map(([, , , formato, , , foto]) => [formato, foto])).toEqual([[RGBA8, 'foto a'], [SRGB8_ALPHA8, 'foto b']]);
});
test('meio ponto flutuante e cubo seguem como estavam', () => {
  navegador.mockReturnValue(WINDOWS); const gl = placa(); texturasLeves(gl);
  gl.texStorage2D(TEXTURE_2D, 7, RGBA16F, 64, 64); gl.texSubImage2D(TEXTURE_2D, 0, 0, 0, 64, 64, RGBA, BYTE, null); gl.texStorage2D(CUBO, 1, RGBA8, 64, 64);
  expect(gl.feito.map(([nome]) => nome)).toEqual(['reserva', 'escreve', 'reserva']);
});
test('fora do Windows nada muda', () => {
  navegador.mockReturnValue(MAC); const gl = placa(), antes = { ...gl }; texturasLeves(gl);
  expect([gl.texStorage2D, gl.texSubImage2D]).toEqual([antes.texStorage2D, antes.texSubImage2D]);
});

describe('soltarImagens', () => {
  const modelo = (material) => new THREE.Group().add(new THREE.Mesh(new THREE.BufferGeometry(), material)), aberta = () => ({ width: 4, height: 4, close: jest.fn() });
  test('a imagem só fecha depois que a textura sobe para a placa, em todos os campos do material', () => {
    const cor = aberta(), relevo = aberta(), material = new THREE.MeshStandardMaterial({ map: new THREE.Texture(cor), normalMap: new THREE.Texture(relevo) }), m = modelo(material);
    expect(soltarImagens(m)).toBe(m);
    expect([cor.close, relevo.close].map((f) => f.mock.calls.length)).toEqual([0, 0]);
    material.map.onUpdate(material.map); // é o que o three chama quando acaba de subir
    expect([cor.close, relevo.close].map((f) => f.mock.calls.length)).toEqual([1, 0]);
  });
  test('o material copiado, que é o que vai para a cena, usa a mesma textura', () => {
    const cor = aberta(), material = new THREE.MeshStandardMaterial({ map: new THREE.Texture(cor) }); soltarImagens(modelo(material));
    const { map } = material.clone(); map.onUpdate(map); expect(cor.close).toHaveBeenCalledTimes(1);
  });
  test('imagem comum, como as do Safari, fica como está', () => {
    const material = new THREE.MeshStandardMaterial({ map: new THREE.Texture({ width: 4, height: 4 }) }); soltarImagens(modelo(material)); expect(material.map.onUpdate).toBeNull();
  });
});
