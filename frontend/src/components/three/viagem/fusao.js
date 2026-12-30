// A fusão: a última imagem de um plano some por cima do seguinte, em vez do corte seco. Copia o que está na tela logo antes do corte e o desenha por cima do que vem depois.
// Na troca de mundo ela também empurra: a imagem que sai começa a crescer antes do corte, continua na mesma velocidade depois dele e se abre do meio para as beiras, como quem passa por ela
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { tamanhoDaQueSai } from './passagens';

const ANTES = 0.15; // segundos antes do corte em que cada quadro é guardado: nunca se sabe qual será o último

export function criarFusao() {
  const material = new THREE.ShaderMaterial({
    uniforms: { tAntes: { value: null }, uSome: { value: 0 }, uTamanho: { value: 1 }, uAbre: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, // a cópia já tem a cor da tela
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `varying vec2 vUv; uniform sampler2D tAntes; uniform float uSome, uTamanho, uAbre;
      void main(){ vec2 p = vUv - 0.5; gl_FragColor = vec4(texture2D(tAntes, p / uTamanho + 0.5).rgb, 1.0 - smoothstep(0.0, 1.0, uSome * (1.0 + uAbre) - length(p) * 1.4142 * uAbre)); }`
  });
  const tela = new FullScreenQuad(material), medida = new THREE.Vector2(), canto = new THREE.Vector2(), { tAntes, uSome, uTamanho, uAbre } = material.uniforms;
  let textura = null, guardada = null; // guardada: o corte de que ela é, em segundos da linha do tempo
  function guardar(renderer) {
    renderer.getDrawingBufferSize(medida);
    if (textura && (textura.image.width !== medida.x || textura.image.height !== medida.y)) { textura.dispose(); textura = null; }
    textura ??= new THREE.FramebufferTexture(medida.x, medida.y); textura.minFilter = textura.magFilter = THREE.LinearFilter;
    renderer.copyFramebufferToTexture(canto, textura);
  }
  function desenhar(renderer, some, tamanho, abre) {
    const limpava = renderer.autoClear; renderer.autoClear = false; tAntes.value = textura; uSome.value = some; uTamanho.value = tamanho; uAbre.value = abre;
    tela.render(renderer); renderer.autoClear = limpava;
  }
  return {
    preparar(renderer) { renderer.compile(new THREE.Mesh(new THREE.BufferGeometry(), material), new THREE.Camera()); }, // no ensaio: montado na primeira fusão, o programa a atrasava
    // Depois de cada quadro pronto. corte: { sai: o último instante do plano que sai; de: o primeiro do que entra (na história, as lições ficam puladas entre um e outro);
    // dura: em quantos segundos ele some; empurra: quantos segundos antes a imagem começa a crescer }
    passar(renderer, t, corte) {
      if (!corte) return;
      const { sai, de, dura, empurra = 0 } = corte, tamanho = tamanhoDaQueSai(t, corte);
      if (t < sai && t > sai - Math.max(ANTES, empurra)) { guardar(renderer); guardada = de; if (empurra) desenhar(renderer, 0, tamanho, 0); }
      else if (t >= de && t < de + dura && guardada === de) desenhar(renderer, (t - de) / dura, tamanho, empurra ? 0.5 : 0);
    },
    soltar() { textura?.dispose(); textura = guardada = null; }, // 8 MB na placa, que só o filme usa
    descartar() { this.soltar(); material.dispose(); tela.dispose(); }
  };
}
