// Acabamento das naves e das sondas. Os modelos chegam em cores chapadas, com cara de plástico; aqui cada cor ganha a
// matéria que representa: o dourado vira manta térmica amassada, o azulado vira célula solar com a malha de contatos, o
// cinza vira metal pintado e usado. Todos refletem o mesmo estúdio, virado para o Sol de onde a peça estiver.
import * as THREE from 'three';
import { Pass } from 'three/examples/jsm/postprocessing/Pass';

// O grão do filme, no último passo da imagem: quebra os degraus de 8 bits no preto do espaço. Na exploração vale 0
export const grao = { uGrao: { value: 0 }, uQuadro: { value: 0 } };
export function comGrao(saida) {
  Object.assign(saida.uniforms, grao);
  saida.material.fragmentShader = saida.material.fragmentShader
    .replace('void main() {', 'uniform float uGrao, uQuadro; float sorte(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }\nvoid main() {')
    .replace(/\}\s*$/, 'vec2 onde = gl_FragCoord.xy + mod(uQuadro * vec2(37.0, 71.0), vec2(911.0, 733.0)); gl_FragColor.rgb += uGrao * (sorte(onde) + sorte(onde + 19.7) - 1.0);\n}');
  return saida;
}

// A cor do filme: vinheta, sombras (uLift), gama e ganho. No mesmo passo que leva a imagem à tela, é um desenho de tela cheia a menos por quadro
export function comFiltro(saida, filtro) {
  Object.assign(saida.uniforms, filtro);
  saida.material.fragmentShader = saida.material.fragmentShader
    .replace('void main() {', 'uniform vec3 uLift, uGain; uniform float uGamma;\nvoid main() {')
    .replace('gl_FragColor = texture2D( tDiffuse, vUv );', `gl_FragColor = texture2D( tDiffuse, vUv );
      gl_FragColor.rgb = pow(max(gl_FragColor.rgb + uLift, 0.0), vec3(uGamma)) * uGain * mix(1.0, 0.65, smoothstep(0.2, 1.0, distance(vUv, vec2(0.5))));`);
  return saida;
}

// Num mundo (./mundos), o lado escuro de um planeta termina num céu claro que só é pintado depois: na cena, os dois são pretos, e o SMAA não veria a beira. Ela está no alfa
export function verAlfa(smaa) {
  smaa.materialEdges.fragmentShader = smaa.materialEdges.fragmentShader.replace(/texture2D\( colorTex, ([^)]+?) \)\.rgb/g, 'comAlfa( texture2D( colorTex, $1 ) )')
    .replace('vec4 SMAAColorEdgeDetectionPS', 'vec3 comAlfa(vec4 c) { return c.rgb + c.a; }\n vec4 SMAAColorEdgeDetectionPS');
  return smaa;
}

// No filme, a cena é desenhada com quatro amostras por ponto, e o SMAA cuida do que sobra: a beira de um planeta claro no preto não vira escada. As
// amostras só servem à cena. O passe que sai daqui entra logo depois dela e, dele em diante, o alvo volta a guardar um valor por ponto: o brilho e a cor
// gravavam quatro iguais, 8 dos 20 ms de um quadro numa placa Intel integrada. O three escolhe o que usar pelo valor de samples, a cada passe; e, ao juntar
// as amostras, juntaria também as da profundidade, que ninguém lê depois
export function criarAmostras(renderer, alvo) {
  const passe = new Pass();
  let quantas = 0;
  passe.needsSwap = false;
  passe.render = () => { alvo.samples = 0; };
  return {
    passe,
    ligadas: () => quantas > 0,
    ligar(sim) { if ((quantas > 0) === sim) return; quantas = sim ? 4 : 0; alvo.dispose(); }, // refeito, com ou sem elas, no próximo quadro
    comecarQuadro() { alvo.samples = quantas; if (quantas) renderer.properties.get(alvo).__ignoreDepthValues = true; },
    // A cabine é desenhada por cima da cena, em outro passe: as amostras são juntadas uma vez só, depois dela. O three as junta no fim de cada desenho se samples não for 0
    juntarDepoisDe(outro, cena) {
      const desenhar = outro.render.bind(outro);
      cena.onBeforeRender = () => { if (outro.enabled && renderer.getRenderTarget() === alvo) alvo.samples = 0; };
      outro.render = (...a) => { alvo.samples = quantas; desenhar(...a); };
    }
  };
}

// O estúdio, com a luz principal no +x: branca e dura; por trás, a contraluz quente; por baixo, o que o planeta devolve
const PAINEIS = [
  { giro: 0, alto: 36, tamanho: 2.5, cor: [1, 0.98, 0.95], forca: 15 },
  { giro: -123, alto: 14, tamanho: 2.1, cor: [1, 0.66, 0.34], forca: 9 },
  { giro: 40, alto: -80, tamanho: 9, cor: [0.26, 0.42, 0.85], forca: 0.62 },
  { giro: 95, alto: 20, tamanho: 5, cor: [0.8, 0.86, 1], forca: 0.30 }
];
// Longe da Terra, não há azul que suba dela: o painel de baixo fica quase apagado, e sem cor
const LONGE_DA_TERRA = PAINEIS.map((p) => (p.alto === -80 ? { ...p, cor: [1, 0.96, 0.90], forca: 0.12 } : p));
const { degToRad } = THREE.MathUtils;
export function criarEstudio(renderer) {
  const gerador = new THREE.PMREMGenerator(renderer), pecas = new Set(); // pecas: os materiais das naves e das sondas
  // Cada painel é um quadrado de luz a 5 unidades do meio da sala, virado para ele
  const fotografar = (paineis) => {
    const sala = new THREE.Scene();
    paineis.forEach(({ giro, alto, tamanho, cor, forca }) => {
      const luz = new THREE.MeshBasicMaterial({ color: new THREE.Color(...cor).multiplyScalar(forca), side: THREE.DoubleSide });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(tamanho, tamanho), luz), a = degToRad(giro), h = degToRad(alto);
      m.position.set(Math.cos(a) * Math.cos(h), Math.sin(h), Math.sin(a) * Math.cos(h)).multiplyScalar(5);
      m.lookAt(0, 0, 0);
      sala.add(m);
    });
    const alvo = gerador.fromScene(sala, 0.02);
    sala.children.forEach((m) => { m.geometry.dispose(); m.material.dispose(); });
    return alvo;
  };
  const perto = fotografar(PAINEIS), longe = fotografar(LONGE_DA_TERRA);
  gerador.dispose();
  return {
    textura: perto.texture, pecas,
    // Troca o estúdio de todas as peças de uma vez
    longeDaTerra(sim) { pecas.forEach((m) => { m.envMap = sim ? longe.texture : perto.texture; }); },
    descartar() { perto.dispose(); longe.dispose(); }
  };
}
// De onde vem a luz principal. Normalmente do Sol, na origem da cena; na chegada, a direção é de cinema (direcao: Vector3)
export const luzPrincipal = { direcao: null };
const aqui = new THREE.Vector3();
export function virarOEstudio() {
  if (luzPrincipal.direcao) aqui.copy(luzPrincipal.direcao);
  else aqui.setFromMatrixPosition(this.matrixWorld).negate(); // da peça para o Sol
  [].concat(this.material).forEach((x) => x.envMapRotation.set(0, -Math.atan2(aqui.z, aqui.x), 0));
}

const MATERIA = `
  varying vec3 vPeca; uniform float uCelulas, uDobras, uAzul, uRede; uniform int uModo; uniform vec3 uContraluz, uDoSol;
  float sorte(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  vec2 sorte2(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
  float manchas(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(sorte(i), sorte(i + vec2(1, 0)), f.x), mix(sorte(i + vec2(0, 1)), sorte(i + vec2(1, 1)), f.x), f.y); }
  float dobra(vec2 p){ // folha amassada: cada pedaço inclina para um lado, e um passa para o outro numa dobra macia
    vec2 i = floor(p), f = fract(p); float soma = 0.0, alto = 0.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(x, y), r = g + sorte2(i + g) - f; float peso = exp(-15.0 * dot(r, r));
      soma += peso; alto += peso * dot(sorte2(i + g + 19.0) - 0.5, r);
    }
    return alto / soma;
  }
  float relevoDaManta(vec2 q){ return dobra(q * uDobras) / uDobras + 0.45 * dobra(q * uDobras * 2.7 + 7.0) / (uDobras * 2.7); }
  float alturaDoPano(vec2 q){ return 0.021 * manchas(q * vec2(6.0, 13.0)) + 0.0046 * manchas(q * vec2(31.0, 19.0) + 4.0); }
  vec3 inclinar(vec3 pos, vec3 n, vec2 sobe, float frente){
    vec3 px = dFdx(pos), py = dFdy(pos), r1 = cross(py, n), r2 = cross(n, px); float det = dot(px, r1) * frente;
    return normalize(abs(det) * n - sign(det) * (sobe.x * r1 + sobe.y * r2));
  }`;
// Entra depois da cor do modelo: descobre a matéria e troca cor, brilho e relevo
const COR = `
  vec3 daPeca = diffuseColor.rgb, pdx = dFdx(vPeca), pdy = dFdy(vPeca), face = abs(cross(pdx, pdy));
  bool deLado = face.x > max(face.y, face.z), deCima = !deLado && face.y > face.z;
  vec2 naFace = deLado ? vPeca.zy : deCima ? vPeca.xz : vPeca.xy, qx = deLado ? pdx.zy : deCima ? pdx.xz : pdx.xy, qy = deLado ? pdy.zy : deCima ? pdy.xz : pdy.xy;
  float ponto = max(length(qx), length(qy));
  float manta = uModo == 1 || uModo == 3 ? 1.0 : uModo == 0 ? smoothstep(1.7, 2.8, daPeca.r / max(daPeca.b, 0.002)) * step(0.05, daPeca.r) : 0.0;
  float celula = uModo == 5 ? 1.0 : uModo == 0 ? smoothstep(uAzul, uAzul + 0.24, daPeca.b / max(max(daPeca.r, daPeca.g), 0.002)) * step(0.02, daPeca.b) : 0.0;
  float casco = uModo == 2 ? 1.0 : 0.0;
  float pano = uModo == 6 ? 1.0 : uModo == 0 ? (1.0 - manta) * (1.0 - celula) * smoothstep(0.36, 0.58, min(daPeca.r, min(daPeca.g, daPeca.b))) : 0.0; // o branco das sondas é manta de pano, costurada
  vec2 emCelulas = naFace * uCelulas * vec2(1.0, 0.62), dentro = fract(emCelulas) - 0.5; float traco = ponto * uCelulas, tom = sorte(floor(emCelulas));
  float junta = smoothstep(0.462 - traco * 0.7, 0.462 + traco * 0.7, max(abs(dentro.x), abs(dentro.y)));
  float fios = smoothstep(0.30, 0.5, abs(fract(dentro.x * 7.0) - 0.5)) * clamp(1.0 - traco * 9.0, 0.0, 1.0);
  vec3 vidro = mix(vec3(0.010, 0.018, 0.062), vec3(0.020, 0.014, 0.050), tom) * (0.7 + 0.7 * tom);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vidro + fios * vec3(0.030, 0.034, 0.048), vec3(0.36, 0.35, 0.34), junta * 0.85), celula);
  float uso = manchas(naFace * 9.0) * 0.6 + manchas(naFace * vec2(41.0, 23.0)) * 0.4 - 0.5;
  diffuseColor.rgb = mix(diffuseColor.rgb, uModo == 3 ? daPeca * 1.25 : vec3(0.95, 0.60, 0.20) * (0.55 + 0.6 * max(daPeca.r, daPeca.g)), manta * (uModo == 1 ? 0.55 : 0.85));
  if (uModo != 2) diffuseColor.rgb *= mix(mix(0.60, uModo == 6 ? 0.30 : 0.22, pano), 1.0, max(manta, celula)); // o Sol direto estouraria o branco
  diffuseColor.rgb *= 1.0 + uso * mix(mix(0.16, 0.46, pano), 0.10, manta);
  // os pratos do TDRS são de tela de metal dourado, esticada: no modelo, vêm lisos e lilases. A trama some antes de cintilar
  float azulado = daPeca.b / max(daPeca.r, 0.002), rede = uRede * smoothstep(1.08, 1.20, azulado) * (1.0 - smoothstep(1.60, 1.80, azulado)) * smoothstep(0.14, 0.22, daPeca.r) * (1.0 - celula);
  vec2 fio = abs(fract(naFace * 62.0) - 0.5); float some = 1.0 - smoothstep(0.10, 0.45, ponto * 62.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.47, 0.305, 0.12) * (1.0 - 0.42 * some * smoothstep(0.30, 0.46, max(fio.x, fio.y))) * (0.86 + 0.28 * manchas(naFace * 14.0)), rede);
  if (pano > 0.01) { // as costuras: no escudo da MESSENGER, largas; nas mantas brancas das outras, em quadros menores
    vec2 malha = uModo == 6 ? vec2(4.0, 3.0) : vec2(9.0, 7.0), quadro = abs(fract(naFace * malha + 0.2) - 0.5); float fina = 0.012 * malha.x / 4.0 + ponto * malha.x * 0.6;
    diffuseColor.rgb *= 1.0 - (uModo == 6 ? 0.16 : 0.30) * pano * smoothstep(0.5 - fina * 1.5, 0.5 - fina * 0.4, max(quadro.x, quadro.y));
  }
  diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.80, 0.88, 1.06), vec3(1.10, 0.96, 0.80), manchas(naFace * vec2(5.0, 11.0) + 3.0)), casco); // o calor da reentrada tinge o metal`;
const BRILHO = `
  roughnessFactor = clamp(roughnessFactor + uso * 0.30, 0.05, 1.0);
  roughnessFactor = mix(roughnessFactor, mix(0.16 + 0.10 * tom, 0.42, junta), celula);
  roughnessFactor = mix(roughnessFactor, (uModo == 3 ? 0.40 : 0.30) + uso * 0.12, manta); roughnessFactor = mix(roughnessFactor, 0.48, rede);`;
const METAL = `
  metalnessFactor = mix(metalnessFactor, 0.45, celula); metalnessFactor = mix(metalnessFactor, uModo == 3 ? 0.70 : 0.96, manta); metalnessFactor = mix(metalnessFactor, 0.55, rede);`;
const RELEVO = `
  float escala = length(dFdx(vViewPosition)) / max(length(pdx), 1e-7), forte = 1.0 - smoothstep(0.25, 1.1, ponto * uDobras);
  vec2 sobe = vec2(0.0);
  if (manta > 0.01) { float h = relevoDaManta(naFace); sobe += (vec2(relevoDaManta(naFace + qx), relevoDaManta(naFace + qy)) - h) * (uModo == 3 ? 0.10 : 0.90) * manta * forte; }
  if (pano > 0.01) { float h = alturaDoPano(naFace); sobe += (vec2(alturaDoPano(naFace + qx), alturaDoPano(naFace + qy)) - h) * pano * (1.0 - smoothstep(0.01, 0.03, ponto)); }
  if (celula > 0.01) { vec2 pende = (sorte2(floor(emCelulas) + 5.0) - 0.5) * 0.030; sobe += vec2(dot(pende, qx), dot(pende, qy)) * celula; }
  if (casco > 0.5) { float h = manchas(naFace * 26.0); sobe += (vec2(manchas((naFace + qx) * 26.0), manchas((naFace + qy) * 26.0)) - h) * 0.0016 * (1.0 - smoothstep(0.02, 0.06, ponto * 26.0) * 0.8); }
  if (dot(sobe, sobe) > 0.0) normal = inclinar(-vViewPosition, normal, sobe * escala, faceDirection);`;

// O Sol logo atrás da peça acende a borda dela. Só no filme: fora dele a cor é preta, e nada muda
export const contraluz = { value: new THREE.Color(0, 0, 0) }, ondeEstaOSol = { value: new THREE.Vector3() }; // sem direção (zero), a borda acende por igual
const FINA = 'pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.10, 1.0), 3.0)', virada = (para) => `(dot(${para}, ${para}) < 0.5 ? 1.0 : smoothstep(-0.32, 0.50, dot(inverseTransformDirection(normal, viewMatrix), ${para})))`; // só a borda virada para a luz
const BEIRA = ['#include <aomap_fragment>', `#include <aomap_fragment>\n totalEmissiveRadiance += uContraluz * ${FINA} * ${virada('uDoSol')};`];

// As malhas da NASA são desenhadas dos dois lados. Bem na beira da peça, um fio do lado de trás escapava, com a luz invertida, e o contorno saía pontilhado de
// branco. Ali, o verso não pega luz; visto de frente, como dentro do punho da luva, continua igual
const VERSO = ['#include <aomap_fragment>', `#include <aomap_fragment>
  if (!gl_FrontFacing) {
    float some = smoothstep(0.12, 0.50, abs(dot(normal, normalize(vViewPosition))));
    reflectedLight.directDiffuse *= some; reflectedLight.directSpecular *= some; reflectedLight.indirectDiffuse *= some; reflectedLight.indirectSpecular *= some; totalEmissiveRadiance *= some;
  }`];
// Em metal liso, uma luz de ponto vira um pixel milhares de vezes mais claro que o resto, e o clarão dele, um quadrado
const TETO = ['#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(3.0));'];
// O traje. O contorno: de um lado azul, da Terra; do outro laranja, do Sol, quando ele aparece. Sem ele, o visor preto some no céu preto. E a sombra: o lado que a
// luz principal (chave) não alcança escurece até a penumbra; sem ela, o branco fica chapado. direta: quanto ele pega das lâmpadas da cena
export const beiraDoTraje = { value: new THREE.Color(0, 0, 0) }, beiraDaTerra = { value: new THREE.Color(0, 0, 0) }, ondeEstaATerra = { value: new THREE.Vector3() }, chaveDoTraje = { value: new THREE.Vector3(0, 1, 0) };
export const penumbraDoTraje = { value: 1 }, diretaDoTraje = { value: 1 };
// O visor espelha a luz que ele leva na mão: uma bolinha, no lugar em que o vidro curvo a mostraria. cor preta: não há luz
export const luzNoVisor = { onde: { value: new THREE.Vector3() }, cor: { value: new THREE.Color(0, 0, 0) } };
const ATE_ELA = 'vec3 ateEla = (viewMatrix * vec4(uNaMao, 1.0)).xyz + vViewPosition; float longeDela = max(length(ateEla), 0.001);'; // da superfície até ela
const NO_VIDRO = ['#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  ${ATE_ELA}
  float desvio = acos(clamp(dot(reflect(-normalize(vViewPosition), normal), ateEla / longeDela), -1.0, 1.0)) * longeDela / 0.015; // 1 = na beira da bolinha
  totalEmissiveRadiance += uNaMaoCor * (3.0 * smoothstep(1.2, 0.7, desvio) + 0.45 * exp(-desvio * desvio * 0.10));`];
// E ela dá a volta nos dedos que ficam entre ela e a câmera: sem isto, eles saíam pretos, como de carvão
const NOS_DEDOS = ['#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  ${ATE_ELA}
  totalEmissiveRadiance += diffuseColor.rgb * uNaMaoCor * 1.5 * clamp((dot(normal, ateEla / longeDela) + 1.1) / 2.1, 0.0, 1.0) * exp(-longeDela * longeDela / 0.010);`];
// A palma, tão perto dela, fica muitas vezes mais clara que o resto, e o fio de verso que VERSO só atenua ainda saía branco na beira dos dedos
const SEM_PONTOS = ['#include <aomap_fragment>', `#include <aomap_fragment>
  if (!gl_FrontFacing) { float deCara = smoothstep(0.60, 0.90, abs(dot(normal, normalize(vViewPosition)))); reflectedLight.directDiffuse *= deCara; reflectedLight.directSpecular *= deCara; }`];
const SOMBRA = ['#include <aomap_fragment>', `#include <aomap_fragment>
  totalEmissiveRadiance += uDaTerra * ${FINA} * ${virada('uTerra')};
  float fica = mix(uPenumbra, 1.0, smoothstep(-0.30, 0.80, dot(inverseTransformDirection(normal, viewMatrix), uChave)));
  reflectedLight.indirectDiffuse *= fica; reflectedLight.indirectSpecular *= fica; reflectedLight.directDiffuse *= uDireta; reflectedLight.directSpecular *= uDireta;`];
// O pano: a trama do tecido e, nas luvas, as bolinhas de borracha que dão firmeza aos dedos. Sem elas, a mão de perto parece de gesso.
// As luvas são a única parte pintada de cinza frio (tools/viagem/luvas_claras.mjs). De longe, o desenho some antes de cintilar
const PANO = ['#include <color_fragment>', `#include <color_fragment>
  vec3 lado = abs(vPanoN); vec2 noPano = lado.x > max(lado.y, lado.z) ? vPano.zy : lado.y > lado.z ? vPano.xz : vPano.xy;
  float luva = smoothstep(1.03, 1.08, diffuseColor.b / max(diffuseColor.r, 0.001)), ponto = length(fwidth(noPano));
  vec2 daTrama = noPano / 0.0034, daBolinha = noPano / 0.0088;
  float trama = 0.5 + 0.25 * (sin(daTrama.x * 6.2832) + sin(daTrama.y * 6.2832)), bolinha = 1.0 - smoothstep(0.24, 0.36, length(fract(daBolinha) - 0.5));
  diffuseColor.rgb *= 1.0 - 0.09 * trama * (1.0 - smoothstep(0.10, 0.28, ponto / 0.0034));
  diffuseColor.rgb *= 1.0 - luva * (0.16 + 0.17 * bolinha * (1.0 - smoothstep(0.25, 0.70, ponto / 0.0088)));`];
const comTrama = (shader, material) => {
  shader.uniforms.uMetro = { value: material.userData.metro || 1 };
  shader.vertexShader = `varying vec3 vPano, vPanoN; uniform float uMetro;\n${shader.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPano = position * uMetro; vPanoN = normal;');
  shader.fragmentShader = `varying vec3 vPano, vPanoN;\n${shader.fragmentShader}`;
};
export function segurarBrilho(material) {
  material.onBeforeCompile = (shader) => {
    comTrama(shader, material);
    Object.assign(shader.uniforms, { uContraluz: beiraDoTraje, uDoSol: ondeEstaOSol, uDaTerra: beiraDaTerra, uTerra: ondeEstaATerra, uChave: chaveDoTraje, uPenumbra: penumbraDoTraje, uDireta: diretaDoTraje, uNaMao: luzNoVisor.onde, uNaMaoCor: luzNoVisor.cor });
    shader.fragmentShader = `uniform vec3 uContraluz, uDoSol, uDaTerra, uTerra, uChave; uniform float uPenumbra, uDireta;\n${shader.fragmentShader}`
      .replace(...TETO).replace(...VERSO).replace(...BEIRA).replace(...SOMBRA);
    if (material.name === 'Traje') shader.fragmentShader = `uniform vec3 uNaMao, uNaMaoCor;\n${shader.fragmentShader}`.replace(...PANO).replace(...NOS_DEDOS).replace(...SEM_PONTOS);
    if (material.name === 'Visor') { // e as lâmpadas da cena, que ninguém vê, não deixam pontinhos no vidro
      shader.fragmentShader = `uniform vec3 uNaMao, uNaMaoCor;\n${shader.fragmentShader}`.replace(...NO_VIDRO).replace('reflectedLight.directSpecular *= uDireta;', 'reflectedLight.directSpecular *= uDireta < 1.0 ? 0.0 : 1.0;');
    }
  };
  material.customProgramCacheKey = () => `traje ${['Traje', 'Visor'].indexOf(material.name)}`;
}
// O mesmo pano na cabine, onde ele enche a tela e não há Sol nem Terra que acendam a beira: sem o brilho, que em pano fosco não se vê, nem o verso, custa menos da metade
export function panoFosco({ name, map, normalMap, normalScale, userData }) {
  const pano = Object.assign(new THREE.MeshLambertMaterial({ name, map, normalMap, normalScale }), { userData });
  pano.onBeforeCompile = (shader) => { comTrama(shader, pano); shader.fragmentShader = shader.fragmentShader.replace(...PANO); };
  pano.customProgramCacheKey = () => 'pano fosco';
  return pano;
}

const MODOS = { cor: 0, manta: 1, casco: 2, prata: 3, liso: 4, celula: 5, pano: 6 };
const pronto = new WeakSet();

// modelo: já na cena ou não, na escala que for. modoDe(material) -> 'cor' (descobre pela cor), 'manta', 'prata', 'celula', 'casco', 'pano' ou 'liso'
export function darAcabamento(modelo, estudio, { modoDe = () => 'cor', celulas = 46, dobras = 34, azul = 1.16, rede = 0, reflexo = 1 } = {}) {
  modelo.updateWorldMatrix(true, true);
  const caixa = new THREE.Box3(), inversa = modelo.matrixWorld.clone().invert(), m = new THREE.Matrix4(), malhas = [];
  modelo.traverse((no) => { if (no.isMesh) malhas.push(no); });
  malhas.forEach((no) => { no.geometry.computeBoundingBox(); caixa.union(no.geometry.boundingBox.clone().applyMatrix4(m.copy(inversa).multiply(no.matrixWorld))); });
  const tamanho = Math.max(...caixa.getSize(new THREE.Vector3()).toArray()) || 1;
  malhas.forEach((no) => {
    if (!no.geometry.getAttribute('aPeca')) { // onde o ponto fica no modelo inteiro, em tamanhos dele: o desenho não muda de escala de peça para peça
      const p = no.geometry.getAttribute('position'), a = new Float32Array(p.count * 3), e = m.copy(inversa).multiply(no.matrixWorld).elements;
      for (let n = 0; n < p.count; n++) { // a conta por extenso: há modelo com 130 mil pontos, e pelos vetores do three a página parava
        const x = p.getX(n), y = p.getY(n), z = p.getZ(n);
        for (let k = 0; k < 3; k++) a[n * 3 + k] = (e[k] * x + e[4 + k] * y + e[8 + k] * z + e[12 + k]) / tamanho;
      }
      no.geometry.setAttribute('aPeca', new THREE.BufferAttribute(a, 3));
    }
    [].concat(no.material).forEach((material) => {
      if (!material.isMeshStandardMaterial) return;
      estudio.pecas.add(material);
      material.envMap = estudio.textura; // o modelo fica guardado de uma montagem da cena para a outra; o estúdio, não
      if (pronto.has(material)) return;
      pronto.add(material);
      const uniformes = { uContraluz: contraluz, uDoSol: ondeEstaOSol, uModo: { value: MODOS[modoDe(material)] ?? 0 }, uCelulas: { value: celulas }, uDobras: { value: dobras }, uAzul: { value: azul }, uRede: { value: rede } };
      material.envMapIntensity = reflexo;
      material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniformes);
        shader.vertexShader = `attribute vec3 aPeca; varying vec3 vPeca;\n${shader.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPeca = aPeca;');
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <clipping_planes_pars_fragment>', `#include <clipping_planes_pars_fragment>\n${MATERIA}`)
          .replace('#include <color_fragment>', `#include <color_fragment>\n${COR}`)
          .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${BRILHO}`)
          .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${METAL}`)
          .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${RELEVO}`)
          .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a *= 0.998;') // a marca de quem passa na frente de um planeta (./mundos)
          .replace(...TETO)
          .replace(...VERSO)
          .replace(...BEIRA);
      };
      material.customProgramCacheKey = () => 'acabamento';
      material.needsUpdate = true;
    });
    no.onBeforeRender = virarOEstudio;
  });
}
