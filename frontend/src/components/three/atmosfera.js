// O ar visto de fora: uma casca em volta do corpo, desenhada pelo lado de dentro. Mais forte rente ao limbo, some na borda de fora e acende só do lado do Sol
// (que fica na origem do mundo)
import * as THREE from 'three';

export const VERT = `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec2 vUv;
  varying vec3 vObjDir;      // direção do ponto a partir do centro do corpo
  varying vec3 vNormal;      // normal no espaço da câmera
  varying vec3 vViewDir;     // do ponto para a câmera, no espaço da câmera
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vObjDir = normalize(position);
    vNormal = normalize(normalMatrix * normal);
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vViewDir = -mv.xyz;
    gl_Position = projectionMatrix * mv;
    #include <logdepthbuf_vertex>
  }
`;
const FRAG = `
  #include <common>
  #include <logdepthbuf_pars_fragment>
  uniform vec3 uAtmoColor, uFora;
  uniform float uLimbo, uDia, uFino, uCamada;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  void main() {
    float d = clamp(-dot(normalize(vNormal), normalize(vViewDir)) / uLimbo, 0.0, 1.0); // 1 = rente ao corpo
    float meio = (d - 0.50) / 0.13, halo = pow(d, uFino) + uCamada * exp(-meio * meio);
    float sol = smoothstep(-0.30, 0.45, dot(normalize(vWorldNormal), normalize(-vWorldPos)));
    gl_FragColor = vec4(mix(uFora, uAtmoColor, smoothstep(0.50, 0.90, d)) * (0.15 + 1.35 * sol), halo * (0.12 + 0.88 * sol) * uDia);
    #include <logdepthbuf_fragment>
  }
`;
export const dia = { value: 1 }; // 0 = o Sol ainda não nasceu: só o começo do filme mexe nisto
export const ESPESSA = 2.4, FINA = 7.5, fino = { value: ESPESSA }; // quanto maior, mais rente ao limbo: no filme, vista de perto, a atmosfera é uma linha

// O ar de Titã é o mais grosso das luas: névoa laranja e, solta por cima dela, uma camada fina e violeta, como nas fotos da Cassini
export const DE_TITA = { escala: 1.07, cor: 0xc4975a, fora: 0x5a5c94, camada: 0.10, rente: { value: 3.0 } };

export function criarAtmosfera(raio, { escala = 1.08, cor, fora, camada = 0, rente = fino } = {}) {
  const perto = cor === undefined ? new THREE.Color(0.3, 0.6, 1.0) : new THREE.Color(cor);
  const material = new THREE.ShaderMaterial({
    uniforms: { uAtmoColor: { value: perto }, uFora: { value: fora === undefined ? perto : new THREE.Color(fora) }, uCamada: { value: camada }, uLimbo: { value: Math.sqrt(1 - 1 / (escala * escala)) }, uDia: dia, uFino: rente },
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending
  });
  return new THREE.Mesh(new THREE.SphereGeometry(raio * escala, 64, 64), material);
}
