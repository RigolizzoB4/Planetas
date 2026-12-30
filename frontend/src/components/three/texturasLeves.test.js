import * as THREE from 'three';
import { telaPintada, soltarImagens, subirFoto, texturasLeves } from './texturasLeves';

const TEXTURE_2D = 0x0DE1, CUBO = 0x8513, RGBA8 = 0x8058, SRGB8_ALPHA8 = 0x8C43, RGBA16F = 0x881A, RGBA = 0x1908, BYTE = 0x1401;
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0', MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) Chrome/140.0';
let navegador;
beforeEach(() => { navegador = jest.spyOn(window.navigator, 'userAgent', 'get'); });
afterEach(() => navegador.mockRestore());
const placa = () => {
  const feito = [], nota = (nome) => (...a) => feito.push([nome, ...a]), gl = { TEXTURE_2D, RGBA8, SRGB8_ALPHA8, TEXTURE_BINDING_2D: 0x8069, presa: {}, feito };
  return Object.assign(gl, { getParameter: () => gl.presa, texStorage2D: nota('reserva'), texSubImage2D: nota('escreve'), texImage2D: nota('cria'), generateMipmap: nota('miniaturas'), copyTexSubImage2D: nota('copia') });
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
test('uma foto em faixas: a primeira cria a textura do tamanho inteiro, e as miniaturas esperam por ela', () => {
  navegador.mockReturnValue(WINDOWS); const gl = placa(), faixa = { width: 8, height: 4 }; texturasLeves(gl);
  gl.texStorage2D(TEXTURE_2D, 4, RGBA8, 8, 8); gl.generateMipmap(TEXTURE_2D); [0, 4].forEach((y) => gl.texSubImage2D(TEXTURE_2D, 0, 0, y, RGBA, BYTE, faixa)); gl.generateMipmap(TEXTURE_2D);
  expect(gl.feito).toEqual([['cria', TEXTURE_2D, 0, RGBA8, 8, 8, 0, RGBA, BYTE, null], ['escreve', TEXTURE_2D, 0, 0, 0, RGBA, BYTE, faixa], ['escreve', TEXTURE_2D, 0, 0, 4, RGBA, BYTE, faixa], ['miniaturas', TEXTURE_2D]]);
});
test('a cópia da tela não tem imagem para esperar: a textura é criada antes dela, uma vez só', () => {
  navegador.mockReturnValue(WINDOWS); const gl = placa(); texturasLeves(gl);
  gl.texStorage2D(TEXTURE_2D, 1, RGBA8, 8, 4); [0, 1].forEach(() => gl.copyTexSubImage2D(TEXTURE_2D, 0, 0, 0, 0, 0, 8, 4));
  expect(gl.feito).toEqual([['reserva', TEXTURE_2D, 1, RGBA8, 8, 4], ['copia', TEXTURE_2D, 0, 0, 0, 0, 0, 8, 4], ['copia', TEXTURE_2D, 0, 0, 0, 0, 0, 8, 4]]);
});
test('uma foto grande sobe em faixas e só fecha no fim; uma comum, de uma vez', async () => {
  global.createImageBitmap = jest.fn(async (_, x, y, width, height) => ({ width, height, close: jest.fn() }));
  const renderer = { initTexture: jest.fn(), copyTextureToTexture: jest.fn() }, foto = (lado) => Object.assign(new THREE.Texture({ width: lado, height: lado, close: jest.fn() }), { onUpdate: jest.fn() });
  const comum = foto(1024); await subirFoto(renderer, comum); expect(renderer.initTexture).toHaveBeenCalledWith(comum); expect(renderer.copyTextureToTexture).not.toHaveBeenCalled();
  const grande = foto(4096), fechar = grande.onUpdate; await subirFoto(renderer, grande);
  expect(renderer.copyTextureToTexture.mock.calls.map(([{ y }, faixa]) => [y, faixa.image.height])).toEqual(Array.from({ length: 16 }, (_, n) => [n * 256, 256])); expect(fechar).toHaveBeenCalledTimes(1); expect(grande.userData.vindo).toBeUndefined();
  delete global.createImageBitmap;
});
test('a foto jogada fora enquanto esperava a vez não sobe de novo, já fechada; a que está na placa segue', async () => {
  const naPlaca = new Map(), renderer = { initTexture: jest.fn(), properties: { get: (x) => naPlaca.get(x) || {} } }, fechada = () => new THREE.Texture({ width: 0, height: 0, close: jest.fn() });
  await subirFoto(renderer, fechada()); expect(renderer.initTexture).not.toHaveBeenCalled();
  const usada = fechada(); naPlaca.set(usada, { __webglTexture: {} }); await subirFoto(renderer, usada); expect(renderer.initTexture).toHaveBeenCalledWith(usada);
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
test('a tela que o site escreve vai em bytes comuns, com a cor desfeita no shader: na textura sRGB, cada envio passava pela memória', () => {
  const x = telaPintada(document.createElement('canvas')); expect([x.isCanvasTexture, x.isVideoTexture, x.colorSpace]).toEqual([true, true, THREE.SRGBColorSpace]); expect(() => x.update()).not.toThrow();
});
