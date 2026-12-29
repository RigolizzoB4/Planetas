import * as THREE from 'three';
import { texturaRadial } from '../radial';

// Um ponto de luz que se apaga sem borda: em volta do miolo, a queda é a de um clarão de lente
const queda = (r) => (r >= 1 ? 0 : Math.min(1, 0.80 * Math.exp(-((r / 0.13) ** 2)) + 0.30 * Math.exp(-((r / 0.33) ** 2)) + 0.05 * (1 - r) ** 3) * (1 - r ** 4));
let ponto = null;
export const redondo = () => (ponto ||= texturaRadial(128, (r) => [1, 1, 1, queda(r)]));
// Uma luz só soma. Contra o céu claro de um mundo (../mundos), a branca clareia; a dourada precisa cobrir, senão também sai branca: com CustomBlending, o alfa que fica é o dela
const SOMA = { blending: THREE.AdditiveBlending, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor };
export const brilho = (cor, tamanho) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: redondo(), color: cor, transparent: true, depthWrite: false, ...SOMA }));
  s.scale.setScalar(tamanho); s.raycast = () => {};
  return s;
};

// O pisca do atraso, de 0 a 1, a cada 0,9 s: o mesmo na nossa luz, na sirene da cabine e no traje
export const batidaDoAlerta = (t) => Math.max(0, Math.sin((t % 0.9) / 0.9 * Math.PI));

// A cauda de uma luz: uma fita voltada para a câmera, larga perto da luz, que afina e se apaga
export function criarFita(passos) {
  const g = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(new Float32Array(passos * 6), 3), onde = new Float32Array(passos * 4), indices = [];
  for (let n = 0; n < passos; n++) { const q = 1 - n / (passos - 1), k = n * 2; onde.set([-1, q, 1, q], n * 4); if (n) indices.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  g.setIndex(indices).setAttribute('position', pos).setAttribute('aOnde', new THREE.BufferAttribute(onde, 2));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, ...SOMA, uniforms: { uCor: { value: new THREE.Color(0, 0, 0) }, uForca: { value: 1 } },
    vertexShader: 'attribute vec2 aOnde; varying vec2 vOnde; void main(){ vOnde = aOnde; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uCor; uniform float uForca; varying vec2 vOnde; void main(){ gl_FragColor = vec4(uCor, uForca * exp(-vOnde.x * vOnde.x * 4.5) * (1.0 - vOnde.x * vOnde.x) * vOnde.y * vOnde.y); }'
  });
  const malha = new THREE.Mesh(g, material), eixo = new THREE.Vector3(), lado = new THREE.Vector3(), ver = new THREE.Vector3();
  malha.frustumCulled = false; malha.raycast = () => {};
  return {
    malha, cor: material.uniforms.uCor.value, forca: material.uniforms.uForca,
    // pontos: da luz para trás, no referencial da malha, como o olho; largura: em relação à distância até ele
    atualizar(pontos, olho, largura) {
      for (let n = 0; n < passos; n++) {
        eixo.copy(pontos[Math.min(n + 1, passos - 1)]).sub(pontos[Math.max(n - 1, 0)]); ver.copy(pontos[n]).sub(olho);
        const inteira = ver.length() * largura, solta = Math.min(pontos[n].distanceTo(pontos[passos - 1]) / (6 * inteira), 1); // onde ela estava parada, a fita dobraria sobre si: ali some
        lado.crossVectors(eixo, ver).normalize().multiplyScalar(inteira * solta * (1 - n / passos) ** 0.7);
        pos.setXYZ(n * 2, pontos[n].x - lado.x, pontos[n].y - lado.y, pontos[n].z - lado.z); pos.setXYZ(n * 2 + 1, pontos[n].x + lado.x, pontos[n].y + lado.y, pontos[n].z + lado.z);
      }
      pos.needsUpdate = true;
    },
    descartar() { g.dispose(); material.dispose(); }
  };
}
