// Cada teste abre o módulo de novo: a resposta fica guardada enquanto a página estiver aberta
const perguntar = ({ placa = 'ANGLE (NVIDIA, NVIDIA GeForce GTX 1050 Direct3D11 vs_5_0 ps_5_0, D3D11)', memoria = 8, nucleos = 8, semExtensao = false } = {}) => {
  jest.resetModules();
  Object.defineProperty(window.navigator, 'deviceMemory', { value: memoria, configurable: true });
  Object.defineProperty(window.navigator, 'hardwareConcurrency', { value: nucleos, configurable: true });
  const soltou = jest.fn(), gl = { RENDERER: 1, getParameter: (o) => (o === 2 ? placa : semExtensao ? placa : 'WebKit WebGL'), getExtension: (nome) => (nome === 'WEBGL_lose_context' ? { loseContext: soltou } : semExtensao ? null : { UNMASKED_RENDERER_WEBGL: 2 }) };
  const abrir = jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(placa && gl);
  const { maquinaFraca } = require('./maquinaFraca');
  const respostas = [maquinaFraca(), maquinaFraca()], vezes = abrir.mock.calls.length;
  abrir.mockRestore();
  return { fraca: respostas[0], respostas, vezes, soltou };
};

test.each([
  ['ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11 vs_5_0 ps_5_0, D3D11)', true],
  ['ANGLE (Intel, Intel(R) HD Graphics 4000 (0x00000166) Direct3D11 vs_5_0 ps_5_0, D3D11)', true],
  ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)', true],
  ['ANGLE (Microsoft, Microsoft Basic Render Driver (0x0000008C) Direct3D11 vs_5_0 ps_5_0, D3D11)', true],
  ['ANGLE (Mesa, llvmpipe (LLVM 15.0.7, 256 bits), OpenGL 4.5)', true],
  ['ANGLE (Intel, Intel(R) UHD Graphics 770 (0x00004680) Direct3D11 vs_5_0 ps_5_0, D3D11)', false],
  ['ANGLE (Intel, Intel(R) Iris(R) Xe Graphics (0x00009A49) Direct3D11 vs_5_0 ps_5_0, D3D11)', false],
  ['ANGLE (AMD, AMD Radeon(TM) Graphics (0x00001638) Direct3D11 vs_5_0 ps_5_0, D3D11)', false]
])('pela placa: %s', (placa, fraca) => expect(perguntar({ placa }).fraca).toBe(fraca));

test('sem WebGL, é fraca', () => expect(perguntar({ placa: null }).fraca).toBe(true));
test('o Firefox dá o nome sem a extensão', () => expect(perguntar({ placa: 'Intel(R) HD Graphics 400, or similar', semExtensao: true }).fraca).toBe(true));
test('pouca memória ou poucos núcleos bastam; o iPhone sempre diz que tem dois', () => {
  expect(perguntar({ memoria: 4 }).fraca).toBe(true);
  expect(perguntar({ nucleos: 2 }).fraca).toBe(true);
  expect(perguntar({ placa: 'Apple GPU', memoria: undefined, nucleos: 2 }).fraca).toBe(false);
});
test('pergunta uma vez só e devolve a placa que abriu', () => {
  const { respostas, vezes, soltou } = perguntar();
  expect([respostas, vezes, soltou.mock.calls.length]).toEqual([[false, false], 1, 1]);
});
