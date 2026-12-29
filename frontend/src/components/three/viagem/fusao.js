// A fusão: o último quadro de um plano some por cima do seguinte, em vez do corte seco. Copia o que está na tela logo antes do corte e o desenha por cima do que vem depois
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

const ANTES = 0.15; // segundos antes do corte em que cada quadro é guardado: nunca se sabe qual será o último
export function criarFusao() {
  const material = new THREE.ShaderMaterial({
    uniforms: { tAntes: { value: null }, uQuanto: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, // a cópia já tem a cor da tela
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'varying vec2 vUv; uniform sampler2D tAntes; uniform float uQuanto; void main(){ gl_FragColor = vec4(texture2D(tAntes, vUv).rgb, uQuanto); }'
  });
  const tela = new FullScreenQuad(material), medida = new THREE.Vector2(), canto = new THREE.Vector2();
  let textura = null, guardada = null; // guardada: o corte de que ela é, em segundos da linha do tempo
  return {
    // Depois de cada quadro pronto. plano: o que está na tela; seguinte: o próximo
    passar(renderer, t, plano, seguinte) {
      if (plano?.funde && guardada === plano.de && t < plano.de + plano.funde) {
        const limpava = renderer.autoClear; renderer.autoClear = false;
        material.uniforms.tAntes.value = textura; material.uniforms.uQuanto.value = 1 - THREE.MathUtils.smoothstep(t, plano.de, plano.de + plano.funde);
        tela.render(renderer); renderer.autoClear = limpava;
      }
      if (seguinte?.funde && t > seguinte.de - ANTES) {
        renderer.getDrawingBufferSize(medida);
        if (textura && (textura.image.width !== medida.x || textura.image.height !== medida.y)) { textura.dispose(); textura = null; }
        textura ??= new THREE.FramebufferTexture(medida.x, medida.y);
        renderer.copyFramebufferToTexture(canto, textura); guardada = seguinte.de;
      }
    },
    soltar() { textura?.dispose(); textura = guardada = null; }, // 8 MB na placa, que só o filme usa
    descartar() { this.soltar(); material.dispose(); tela.dispose(); }
  };
}
