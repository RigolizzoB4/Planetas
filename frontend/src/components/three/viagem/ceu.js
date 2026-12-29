// O céu atrás das pinturas da fábrica, e a hora do dia que ele joga nelas. Tudo é desenhado na cor que a tela mostra, e só no fim vira luz da cena:
// misturado já em luz, o pêssego com o índigo passava pelo roxo.
import * as THREE from 'three';

const { lerp } = THREE.MathUtils;

// A conta inversa da que o filtro e a curva de filme (ACES) fazem no fim: entra a cor que se quer ver, sai a luz que a produz
const DA_TELA = `
  vec3 daTela(vec3 c){ c = clamp(c, 0.0, 0.985); c = mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
    vec3 y = mat3(0.643038, 0.059269, 0.005962, 0.311187, 0.931436, 0.063929, 0.045775, 0.009295, 0.930118) * c;
    vec3 a = 0.983729 * y - 1.0, b = 0.432951 * y - 0.0245786, k = 0.238081 * y + 0.000090537, v = max((-b - sqrt(max(b * b - 4.0 * a * k, 0.0))) / (2.0 * a), 0.0);
    return pow(max(mat3(1.628992, -0.135718, -0.033542, -0.623795, 1.071001, -0.149941, -0.082120, -0.012206, 1.106560) * v, 0.0) / vec3(1.08, 1.0, 0.96), vec3(1.0526)) - vec3(0.0014, 0.0021, 0.0028); }`;

// A mesma conta, para uma cor só. cor: Vector3, de 0 a 1, como a tela mostra
const SAIDA = new THREE.Matrix3().fromArray([0.643038, 0.059269, 0.005962, 0.311187, 0.931436, 0.063929, 0.045775, 0.009295, 0.930118]), ENTRADA = new THREE.Matrix3().fromArray([1.628992, -0.135718, -0.033542, -0.623795, 1.071001, -0.149941, -0.082120, -0.012206, 1.106560]);
export function luzDaTela(cor) {
  const cada = (v, f) => v.fromArray(v.toArray().map(f)), solta = (y) => { const a = 0.983729 * y - 1, b = 0.432951 * y - 0.0245786, k = 0.238081 * y + 0.000090537; return Math.max((-b - Math.sqrt(Math.max(b * b - 4 * a * k, 0))) / (2 * a), 0); };
  const v = cada(cor.clone(), (x) => { const c = Math.min(Math.max(x, 0), 0.985); return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }).applyMatrix3(SAIDA);
  return cada(cada(v, solta).applyMatrix3(ENTRADA), (x, n) => (Math.max(x, 0) / [1.08, 1, 0.96][n]) ** 1.0526 - [0.0014, 0.0021, 0.0028][n]);
}

// Cada hora: a cor rente ao horizonte (baixo), no meio e no alto, até onde vão as duas primeiras; o sol [x da pintura, altura] e a luz dele, com a força e a pressa de
// sumir; a do lado oposto. As nuvens: clara, escura, [quanto esticam em x e em y, onde começam, o teto], [de onde a onde viram nuvem, quanto cobrem, relevo], e quanto somem no alto.
// Na terra: a cor da sombra vezes a força, quanto o chão molhado espelha, a partir de onde a luz para de crescer, a bruma e a densidade dela, e quanto da cor da pintura fica
export const HORAS = {
  entardecer: { baixo: 0xffc99a, meio: 0xd3999c, alto: 0x232a60, oposto: 0x8e7fa8, luz: 0xffb877, clara: 0xffc7a6, escura: 0x7b6c9c, bruma: 0x7a6790, ate: [0.40, 1.02, 0.50], sol: [0.93, 0.03, 1.9, 0.66], nuvens: [0.26, 0.60, 0.37, 0.17], manto: [0.50, 0.92, 0.72, 4], some: 0.55, sombra: [68.6, 60.7, 67.3], espelha: 260, teto: [0.25, 0.25], denso: 0.66, croma: 0.85 },
  dia: { baixo: 0xf3e3c8, meio: 0xc6d0d2, alto: 0x6f9bbe, oposto: 0xafc3ce, luz: 0xfff2d6, clara: 0xfff9ee, escura: 0xb9b4b2, bruma: 0xe3d8c4, ate: [0.45, 1.05, 0.35], sol: [0.04, 0.34, 1.9, 0.70], nuvens: [0.42, 0.55, 0.10, 0.20], manto: [0.50, 0.86, 0.85, 6], some: 0.15, sombra: [136.8, 120, 100.8], espelha: 170, teto: [0.55, 0.45], denso: 0.55, croma: 0.95 },
  madrugada: { baixo: 0xe2a07c, meio: 0x6f628c, alto: 0x171e48, oposto: 0x4e4e80, luz: 0xffb070, clara: 0xd79a8c, escura: 0x453f68, bruma: 0x8a6e80, ate: [0.40, 0.95, 0.55], sol: [0.12, 0.02, 2.4, 0.42], nuvens: [0.30, 0.55, 0.62, 0.17], manto: [0.44, 0.88, 0.70, 6], some: 0.35, sombra: [25.8, 25.8, 36], espelha: 110, teto: [0.20, 0.20], denso: 0.5, croma: 0.7 },
  aurora: { baixo: 0xffcf8e, meio: 0xe79c83, alto: 0x4a4c86, oposto: 0xb07f8e, luz: 0xffd890, clara: 0xffe0b0, escura: 0x9a6f84, bruma: 0xebae84, ate: [0.44, 1.0, 0.50], sol: [0.12, 0.16, 1.9, 0.85], nuvens: [0.30, 0.55, 0.62, 0.17], manto: [0.44, 0.88, 0.80, 6], some: 0.35, sombra: [60.9, 47.6, 55.7], espelha: 170, teto: [0.30, 0.28], denso: 0.5, croma: 0.7 },
  manha: { baixo: 0xffe4b8, meio: 0xc9d3da, alto: 0x5c8cc0, oposto: 0xa9bfd2, luz: 0xfff0c8, clara: 0xfff6e4, escura: 0xb7a9b4, bruma: 0xc6b3ae, ate: [0.42, 1.0, 0.45], sol: [0.07, 0.16, 2.0, 0.85], nuvens: [0.30, 0.55, 0.20, 0.17], manto: [0.46, 0.90, 0.80, 6], some: 0.3, sombra: [95.2, 85, 74.8], espelha: 190, teto: [0.46, 0.42], denso: 0.74, croma: 1 },
  noite: { baixo: 0x5e7fb4, meio: 0x23407c, alto: 0x0a1230, oposto: 0x1a2c5c, luz: 0x8fb4e8, clara: 0x6e8cc4, escura: 0x1e2f5e, bruma: 0x4c6ca2, ate: [0.42, 1.0, 0.5], sol: [0.30, 0.02, 2.2, 0.40], nuvens: [0.30, 0.55, 0.90, 0.17], manto: [0.46, 0.90, 0.75, 6], some: 0.35, sombra: [41.8, 53.4, 78.3], espelha: 0, teto: [0.22, 0.24], denso: 0, croma: 0.75 }
};
const CORES = ['baixo', 'meio', 'alto', 'oposto', 'luz', 'clara', 'escura', 'bruma'], NUMEROS = ['ate', 'sol', 'nuvens', 'manto', 'sombra', 'teto'], SOLTOS = ['some', 'espelha', 'denso', 'croma'];
const daCor = (hex) => new THREE.Vector3(hex >> 16, (hex >> 8) & 255, hex & 255).divideScalar(255), nome = (chave) => `u${chave[0].toUpperCase()}${chave.slice(1)}`;
Object.values(HORAS).forEach((h) => CORES.forEach((c) => { h[c] = daCor(h[c]); }));

const LISTA = [...CORES, ...NUMEROS, ...SOLTOS];
export const uniformesDoCeu = () => ({
  uHora: { value: 0 }, tNuvem: { value: null }, tAr: { value: null },
  ...Object.fromEntries(LISTA.map((q) => { const v = HORAS.dia[q]; return [nome(q), { value: Array.isArray(v) ? new THREE[`Vector${v.length}`](...v) : v.isVector3 ? v.clone() : v }]; }))
});
// A hora do dia: uma, ou a passagem de uma para outra. k: 0 = de, 1 = para
export function acertarHora(uniforms, de, para = de, k = 0) {
  uniforms.uHora.value = 1;
  LISTA.forEach((q) => {
    const a = HORAS[de][q], b = HORAS[para][q], alvo = uniforms[nome(q)];
    if (a.isVector3) alvo.value.lerpVectors(a, b, k); else if (Array.isArray(a)) alvo.value.fromArray(a.map((x, n) => lerp(x, b[n], k))); else alvo.value = lerp(a, b, k);
  });
}

// ceu(x da pintura, altura: 0 no horizonte e 1 no alto, 1 = o céu ou 0 = o reflexo dele no chão) -> a cor na tela
export const CEU = `
  uniform sampler2D tNuvem, tAr; uniform vec3 uBaixo, uMeio, uAlto, uOposto, uLuz, uClara, uEscura, uBruma, uAte, uSombra; uniform vec4 uSol, uNuvens, uManto; uniform vec2 uTeto; uniform float uSome, uEspelha, uDenso, uCroma, uHora;
  ${DA_TELA}
  vec3 ceuPintado(float x, float alto, float deFrente, float tempo){
    vec3 s = mix(mix(uBaixo, uMeio, smoothstep(0.0, uAte.x, alto)), uAlto, smoothstep(uAte.x * 0.6, uAte.y, alto));
    float d = length(vec2((x - uSol.x) * 1.7778, (alto - uSol.y) * 1.15)), h = alto + uNuvens.w;
    s = mix(s, uOposto, smoothstep(0.15, 1.0, abs(x - uSol.x)) * uAte.z * (1.0 - 0.5 * alto)); // longe do sol, o céu esfria
    // as nuvens são um teto visto de baixo: ele se achata para o horizonte. A beira virada para o sol acende
    vec2 p = vec2((x - 0.5) * 1.7778 / h * uNuvens.x + uNuvens.z + tempo * 0.0020, uNuvens.y / h);
    float n = texture2D(tNuvem, p).r, m = texture2D(tNuvem, p + vec2((uSol.x - 0.5) * 0.05, 0.03)).r;
    float cobre = smoothstep(uManto.x, uManto.y, n) * smoothstep(0.0, 0.05, alto) * (1.0 - uSome * smoothstep(0.45, 1.0, alto)) * uManto.z * mix(0.45, 1.0, deFrente);
    s = mix(s, mix(uEscura, uClara, clamp((n - m) * uManto.w + 0.42 + 0.55 * exp(-d * 1.5), 0.0, 1.0)), cobre);
    return 1.0 - (1.0 - s) * (1.0 - uLuz * clamp(exp(-d * uSol.z) * uSol.w, 0.0, 1.0));
  }
  // A pintura foi feita ao luar, azulada e fraca: daqui sai a mesma cena à luz desta hora. luar: a cor dela; outras: as luzes acesas; ceu: o daquele ponto ou, no chão, o reflexo
  // ar: a bruma e o chão molhado, como tools/viagem/horas.py os guardou
  vec3 naHora(vec3 luar, vec3 outras, vec3 ceu, vec2 ar){
    float claro = dot(luar, vec3(0.30, 0.55, 0.15)), molhado = max(ar.g - 0.2, 0.0) / 0.8; vec3 x = claro * mix(vec3(1.0), luar / max(claro, 1e-5), uCroma) * uSombra;
    float forte = max(max(x.r, x.g), max(x.b, 1e-5)); x *= (min(forte, uTeto.x) + uTeto.y * (1.0 - exp(-max(forte - uTeto.x, 0.0) / uTeto.y))) / forte;
    x = mix(x, max(x, ceu * min(molhado * molhado / 80.0 * uEspelha, 1.25)), smoothstep(0.02, 0.2, ar.g) * 0.9); // o asfalto molhado devolve o céu, na medida do que a pintura já espelhava; nunca mais escuro que ela, ou a beira da rua ganhava um contorno preto
    return mix(x + outras, daTela(uBruma), ar.r * uDenso);
  }`;
