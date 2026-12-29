import { readFileSync } from 'fs';
import * as THREE from 'three';
import { comFiltro, comGrao, criarAmostras, grao } from './acabamento';

jest.mock('three/examples/jsm/postprocessing/Pass', () => ({ Pass: class { constructor() { Object.assign(this, { enabled: true, needsSwap: true }); } } })); // o Jest não abre os módulos de exemplo do three

describe('criarAmostras', () => {
  const novo = () => { const alvo = new THREE.WebGLRenderTarget(8, 8), dele = {}; alvo.dispose = jest.fn(); return [alvo, criarAmostras({ properties: { get: () => dele } }, alvo), dele]; };
  test('no filme, a cena tem quatro amostras, e o que vem depois dela, uma', () => {
    const [alvo, amostras] = novo(); amostras.ligar(true);
    for (let quadro = 0; quadro < 3; quadro += 1) { amostras.comecarQuadro(); expect(alvo.samples).toBe(4); amostras.passe.render(); expect(alvo.samples).toBe(0); }
  });
  test('as amostras da profundidade não são juntadas: ninguém as lê depois da cena', () => {
    const [, amostras, dele] = novo(); amostras.comecarQuadro(); expect(dele).toEqual({}); amostras.ligar(true); amostras.comecarQuadro(); expect(dele.__ignoreDepthValues).toBe(true);
    expect(readFileSync(require.resolve('three/src/renderers/webgl/WebGLTextures.js'), 'utf8')).toMatch(/__ignoreDepthValues === false|ignoreDepthValues === false/); // o nome é interno do three: se mudar, este teste avisa
  });
  test('com a cabine por cima, as amostras são juntadas uma vez só, depois dela', () => {
    const alvo = new THREE.WebGLRenderTarget(8, 8), cena = new THREE.Scene(), vistas = [], cabine = { enabled: true, render: () => vistas.push(['cabine', alvo.samples]) };
    const amostras = criarAmostras({ properties: { get: () => ({}) }, getRenderTarget: () => alvo }, alvo), quadro = () => { amostras.comecarQuadro(); cena.onBeforeRender(); vistas.push(['cena', alvo.samples]); if (cabine.enabled) cabine.render(); };
    amostras.juntarDepoisDe(cabine, cena); amostras.ligar(true); quadro(); cabine.enabled = false; quadro();
    expect(vistas).toEqual([['cena', 0], ['cabine', 4], ['cena', 4]]); // 0: não junta agora
  });
  test('na exploração, nenhuma', () => {
    const [alvo, amostras] = novo(); amostras.comecarQuadro(); expect([alvo.samples, amostras.ligadas()]).toEqual([0, false]);
    amostras.ligar(true); amostras.ligar(false); amostras.comecarQuadro(); expect([alvo.samples, amostras.ligadas()]).toEqual([0, false]);
  });
  test('o alvo só é refeito quando muda', () => {
    const [alvo, amostras] = novo(); amostras.ligar(false); expect(alvo.dispose).not.toHaveBeenCalled();
    amostras.ligar(true); amostras.ligar(true); expect(alvo.dispose).toHaveBeenCalledTimes(1); amostras.ligar(false); expect(alvo.dispose).toHaveBeenCalledTimes(2);
  });
  test('o passe não troca os alvos', () => { expect(novo()[1].passe.needsSwap).toBe(false); });
});

// O filtro e o grão entram por troca de texto no programa do three: se ele mudar numa atualização, a troca não acha o lugar e a cor do filme some sem aviso
test('o filtro de cor e o grão entram no último passo, com os mesmos uniformes da marca', () => {
  const doThree = /fragmentShader: \/\* glsl \*\/`([^`]*)`/.exec(readFileSync(require.resolve('three/examples/jsm/shaders/OutputShader.js'), 'utf8'))[1];
  const filtro = { uLift: { value: new THREE.Vector3() }, uGamma: { value: 1 }, uGain: { value: new THREE.Vector3(1, 1, 1) } }, saida = { uniforms: {}, material: { fragmentShader: doThree } };
  expect(comGrao(comFiltro(saida, filtro))).toBe(saida); expect([saida.uniforms.uLift, saida.uniforms.uGrao]).toEqual([filtro.uLift, grao.uGrao]); expect(saida.uniforms.uLift).toBe(filtro.uLift);
  // na ordem: lê a imagem, filtra a cor, aplica a curva do filme e, no fim, o grão
  const codigo = saida.material.fragmentShader, passos = ['uniform vec3 uLift', 'texture2D( tDiffuse, vUv );', '+ uLift', 'ACESFilmicToneMapping', 'sRGBTransferOETF', '+= uGrao'].map((x) => codigo.indexOf(x));
  expect(codigo.match(/void main\(\)/g)).toHaveLength(1); expect(passos.every((n) => n > 0)).toBe(true); expect([...passos].sort((a, b) => a - b)).toEqual(passos);
});
