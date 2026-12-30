// As juntas do traje sentado. tools/viagem/sentar.mjs guardou em cada ponto da malha (_rig) quanto ele acompanha o ombro, o cotovelo, o punho e o joelho, e no arquivo, onde cada uma
// fica. Aqui elas giram na placa, por cima da forma 'sentado': uma forma a mais para cada pose encolheria o braço no meio do caminho
import * as THREE from 'three';

const { lerp, smootherstep } = THREE.MathUtils;

const [OMBRO, COTOVELO, PUNHO, JOELHO] = [0, 1, 2, 3]; // na fila dos uniformes; JOELHO é o direito, e o seguinte, o esquerdo
const GIRAR = `attribute vec4 _rig; uniform vec3 uJunta[5], uEixo[5]; uniform float uGiro[5];
  vec3 naJunta(vec3 v, int j, float quanto, float lugar) {
    float a = uGiro[j] * quanto, c = cos(a), s = sin(a); vec3 onde = uJunta[j] * lugar, e = uEixo[j]; v -= onde;
    return onde + v * c + cross(e, v) * s + e * dot(e, v) * (1.0 - c);
  }
  // lugar: 1 num ponto, 0 numa direção. Da ponta para o tronco: a mão, o antebraço, o braço inteiro
  vec3 articular(vec3 v, float lugar) {
    if (_rig.w > 0.0) v = naJunta(v, position.x < 0.0 ? ${JOELHO} : ${JOELHO + 1}, _rig.w, lugar);
    else if (_rig.x > 0.0) v = naJunta(naJunta(naJunta(v, ${PUNHO}, _rig.z, lugar), ${COTOVELO}, _rig.y, lugar), ${OMBRO}, _rig.x, lugar);
    return v;
  }
`;

// O convite do fim, em segundos desde que ele aparece: o braço se abre para quem olha, com a palma para cima, e recolhe a mão para o peito, onde está a porta. Duas vezes, e no fim ele fica aberto
const CHAMA = [[0.1, 0.3], [0.8, 0], [1.75, 1], [2.7, 0], [3.65, 1], [4.7, 0.12]];
function dobraEm(t) {
  const n = CHAMA.findIndex(([quando]) => t < quando); if (n < 1) return CHAMA.at(n)[1];
  const [de, a] = CHAMA[n - 1], [ate, b] = CHAMA[n]; return lerp(a, b, smootherstep(t, de, ate));
}
// O ombro sai um pouco antes do antebraço, e a mão chega um pouco depois. As pernas balançam, uma para a frente enquanto a outra volta: mais para a frente, que atrás está o casco
const perna = (t) => -0.28 + 0.4 * Math.sin(t * 4.1);
export const convite = (t) => ({ ombro: 0.3 * (dobraEm(t + 0.14) - 0.4), dobra: dobraEm(t), punho: lerp(-0.4, 0.9, dobraEm(t - 0.16)), joelhos: [perna(t), perna(t + Math.PI / 4.1)] });

// modelo: o traje, com os materiais já prontos. Devolve mexer({ ombro, dobra, punho, joelhos }), em radianos, fora dobra: 0 = o antebraço aberto para quem olha, 1 = a mão na frente do peito
export function criarJuntas(modelo) {
  const malhas = []; modelo.updateWorldMatrix(true, true); modelo.traverse((no) => { if (no.isMesh && no.geometry.attributes._rig) malhas.push(no); });
  if (!malhas.length) return () => {};
  const { juntas: { ombro, cotovelo, punho, joelhos, eixo, meia } } = malhas[0].userData, vetor = (v) => new THREE.Vector3(...v), lado = new THREE.Vector3(1, 0, 0);
  const naMalha = malhas[0].matrixWorld.clone().invert().multiply(modelo.matrixWorld); // do modelo, onde as juntas foram medidas, para dentro da malha
  const uniformes = { uJunta: { value: [ombro, cotovelo, punho, ...joelhos].map((v) => vetor(v).applyMatrix4(naMalha)) }, uEixo: { value: [vetor(eixo), vetor(eixo), vetor(eixo), lado, lado] }, uGiro: { value: [0, 0, 0, 0, 0] } };
  malhas.forEach(({ material }) => {
    const antes = material.onBeforeCompile, chave = material.customProgramCacheKey();
    material.onBeforeCompile = (shader, renderer) => {
      antes.call(material, shader, renderer); Object.assign(shader.uniforms, uniformes);
      shader.vertexShader = GIRAR + shader.vertexShader.replace('#include <morphnormal_vertex>', '#include <morphnormal_vertex>\n objectNormal = articular(objectNormal, 0.0);').replace('#include <morphtarget_vertex>', '#include <morphtarget_vertex>\n transformed = articular(transformed, 1.0);');
    };
    material.customProgramCacheKey = () => `${chave} com juntas`;
  });
  return ({ ombro: o = 0, dobra = 0.5, punho: p = 0, joelhos: [d, e] = [0, 0] } = {}) => { uniformes.uGiro.value = [o, lerp(-meia, meia, dobra), p, d, e]; };
}
