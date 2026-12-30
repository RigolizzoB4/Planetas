// A fábrica, pintada em camadas de luz no Blender (tools/viagem/fabrica.py). De longe, na abertura: o luar e a luz branca que
// sai dela. De perto: o luar, com o céu recortado; três levas de luz acesa, uma em cima da outra na imagem; e a luz dourada que desce, no alto
// e perto do telhado. Os quadros de objetos: os documentos da visita do Comercial; o contrato assinado num tablet; as três notas; na doca do
// comprador, o celular, com a ligação e com o pagamento, e o canhoto assinado; e a mesa das provas. O caminhão que a greve parou, na estrada. E, no fim, a vista da
// abertura com as janelas acesas e o dia nascendo. Ninguém aparece.
// Aqui as camadas se somam no tempo certo: as vistas de fora, com o céu da hora do dia (ceu.js); as mesas, com a cor do mundo em que a nave está.
import * as THREE from 'three';
import { brilho, criarFita } from './brilho';
import { telaPequena } from './telas';
import { MUNDOS, cartaz, escrever } from '../mundos';
import { falha } from './planos';
import { CEU, acertarHora, luzDaTela, uniformesDoCeu } from './ceu';
import { arquivo } from '../../../lib/arquivo';
import { abrirFoto } from '../texturasLeves';
import { modoLeve } from '../../../lib/tela';

const { smoothstep, smootherstep, lerp, clamp, degToRad } = THREE.MathUtils;
const PASTA = '/viagem';
const PINTURA = 16 / 9; // largura por altura de cada imagem
const NA_FRENTE = 3; // a que distância da câmera a luz e a cauda dela são desenhadas
// Por onde a luz sai e entra, em fração de cada imagem (x, y de baixo para cima): o vidro do galpão do meio, que fabrica.py
// escreve, e a tela do celular do comprador
const TELHADO = { longe: [0.687, 0.352], perto: [0.419, 0.490], doca: [0.357, 0.310] };
const VIZINHAS = [0, -0.060, 0.058];
const CHAMINES = { perto: [[0.593, 0.693, 0.012], [0.6175, 0.612, 0.011]], folha: [[0.5633, 0.677, 0.009], [0.5858, 0.625, 0.008]] }; // a boca de cada uma, na pintura, e a largura
const HORIZONTE = { longe: 0.362, perto: 0.280, visita: 0.766, folha: 0.405, ligacao: 0.641, doca: 0.641, estrada: 0.445, assina: 0.876, notas: 1, provas: 1 };
const DE_PERTO = ['visita', 'ligacao', 'doca', 'assina', 'notas', 'provas'], COLORIDAS = [...DE_PERTO, 'folha']; // objetos, sem céu; e as vistas em que a luz guarda as cores dela
// As telas desenhadas por cima da pintura, na perspectiva de cada aparelho (fabrica.py escreve os cantos): da imagem para a tela, de 0 a 1. O contrato, no tablet, e quem confirmou a compra, no celular
const TELAS = {
  assina: [[5.6495, 0.0100, -2.9303, -0.0005, 2.3591, -0.5514, -0.0004, -0.0874, 1]],
  provas: [[4.9708, -0.6356, -0.1204, -0.1799, 2.6873, -0.8131, 0, -0.3381, 1], [12.1011, 1.0498, -10.5799, 0.3446, 4.3856, -1.8738, -0.0006, -0.3379, 1]]
};
// A fila da greve, do caminhão mais perto ao mais longe: onde, na largura da imagem, acaba um e começa o outro; e, de cada um, de quanto em quanto tempo o pisca-alerta bate e com que atraso, em segundos: juntos, pareciam um letreiro
const FILA = [0.598, 0.510, 0.463, 0.4505, 0.432], PISCAS = [[0.78, 0], [0.71, 0.33], [0.86, 0.58], [0.74, 0.12], [0.82, 0.47], [0.69, 0.24]];
export const piscaDaFila = (t) => PISCAS.map(([dura, atraso]) => { const s = ((t + atraso) % dura) / dura; return smoothstep(s, 0, 0.16) * (1 - smoothstep(s, 0.46, 0.68)); });
const DIVISAS = { notas: [0.35, 0.65, 2], provas: [0.29, 0.525, 0.80] }; // onde, na largura da imagem, acaba a luz de um objeto e começa a do outro
// A cor da terceira camada em cada cena: a venda, o dinheiro, a tela do celular e o amanhecer
const BRANCA = new THREE.Color(0.95, 0.93, 0.88), OURO = new THREE.Color(1, 0.62, 0.22), FRIA = new THREE.Color(0.12, 0.62, 0.72), ALERTA = new THREE.Color(1, 0.34, 0.04); // a venda, o dinheiro, a falsa e o pisca-alerta
const TELA = new THREE.Color(0.80, 0.90, 1), DO_DIA = new THREE.Color(1.1, 0.62, 0.30), DO_SOL = new THREE.Color(1, 0.80, 0.52), OURO_NO_CEU = new THREE.Color(1.15, 0.43, 0.12);
// As vezes em que ela aparece, e as duas do comprador. perto: quanto da altura da imagem cabe no quadro; meio: o centro dele, em x; base: o pé, em y;
// topo: numa tela larguíssima cabe pouca altura, e o quadro sobe até isto aparecer: o telhado, a chaminé, o alto do papel ou o do celular;
// emPe: outro enquadramento, para a tela de celular, onde só cabe um quarto da largura
const CENAS = {
  partida: { imagem: 'longe', topo: TELHADO.longe[1], perto: [0.88, 0.76], meio: [0.47, 0.467], base: [0, 0.03], fixa: 0.54, emPe: { perto: [0.93, 0.86], meio: [0.687, 0.687], base: [0, 0.01] } },
  visita: { imagem: 'visita', topo: 0.66, perto: [0.84, 0.74], meio: [0.45, 0.455], base: [0.02, 0.08], emPe: { perto: [0.94, 0.92], meio: [0.26, 0.62], base: [0.02, 0.03] } }, // em pé, a câmera passa dos capacetes aos documentos
  vendas: { imagem: 'visita', topo: 0.80, perto: [0.66, 0.60], meio: [0.60, 0.61], base: [0.22, 0.25], emPe: { perto: [0.86, 0.80], meio: [0.62, 0.62], base: [0.12, 0.14] } }, // as três vendas, em cima dos documentos dela
  apagada: { imagem: 'perto', topo: TELHADO.perto[1], perto: [0.90, 0.82], meio: [0.47, 0.46], base: [0.02, 0.05], emPe: { perto: [0.99, 0.95], meio: [0.42, 0.44], base: [0, 0] } }, // o mesmo galpão, ainda sem luz
  // O contrato na tela: de quem o revisa, com o capacete da visita ao lado, até de perto, na assinatura e no selo
  assina: { imagem: 'assina', topo: [0.70, 0.585], perto: [0.98, 0.64], meio: [0.50, 0.605], base: [0, 0.11], emPe: { perto: [0.98, 0.68], meio: [0.60, 0.604], base: [0, 0.10] } },
  notas: { imagem: 'notas', topo: 0.79, perto: [1, 0.95], meio: [0.50, 0.50], base: [0, 0.03], emPe: { perto: [1, 0.98], meio: [0.22, 0.78], base: [0, 0.01] } }, // em pé, a câmera passa por elas
  greve: { imagem: 'estrada', topo: 0.735, perto: [0.95, 0.87], meio: [0.53, 0.58], base: [0.02, 0.07], emPe: { perto: [0.98, 0.94], meio: [0.775, 0.785], base: [0, 0.02] } }, // a fila, vista por quem chega atrás dela
  primeira: { imagem: 'ligacao', topo: 0.46, perto: [0.80, 0.72], meio: [0.42, 0.40], base: [0, 0.01], emPe: { perto: [0.92, 0.86], meio: [0.36, 0.36], base: [0, 0.02] } },
  provas: { imagem: 'provas', topo: [0.76, 0.385], perto: [1, 0.46], meio: [0.50, 0.668], base: [0, 0.17], emPe: { perto: [1, 0.80], meio: [0.17, 0.66], base: [0, 0.08] } }, // das quatro provas, lado a lado, à assinatura dele no canhoto
  // Atrás dos quadros das lições: o assunto à direita, e o lado do texto, escuro. Em pé, embaixo dele
  nota: { imagem: 'notas', topo: 0.62, perto: [0.84, 0.80], meio: [0.58, 0.60], base: [0.06, 0.08], emPe: { perto: [1, 1], meio: [0.80, 0.80], base: [0, 0] } },
  mesa: { imagem: 'provas', topo: 0.62, perto: [0.84, 0.80], meio: [0.50, 0.51], base: [0.06, 0.08], emPe: { perto: [1, 1], meio: [0.72, 0.72], base: [0, 0] } },
  tablet: { imagem: 'assina', topo: 0.61, perto: [0.72, 0.68], meio: [0.42, 0.43], base: [0.10, 0.11], emPe: { perto: [1, 0.98], meio: [0.604, 0.604], base: [0, 0] } },
  recibo: { imagem: 'ligacao', topo: 0.60, perto: [0.76, 0.70], meio: [0.51, 0.52], base: [0.12, 0.13], emPe: { perto: [1, 0.98], meio: [0.69, 0.69], base: [0, 0] } },
  estrada: { imagem: 'estrada', topo: 0.735, perto: [0.94, 0.90], meio: [0.50, 0.51], base: [0.02, 0.03], emPe: { perto: [1, 0.98], meio: [0.78, 0.78], base: [0, 0] } },
  noturna: { imagem: 'folha', topo: 0.50, perto: [0.68, 0.64], meio: [0.34, 0.35], base: [0.12, 0.14], emPe: { perto: [0.90, 0.88], meio: [0.55, 0.55], base: [0.05, 0.06] } },
  papeis: { imagem: 'visita', topo: 0.70, perto: [0.56, 0.52], meio: [0.76, 0.75], base: [0.19, 0.20], emPe: { perto: [0.98, 0.94], meio: [0.62, 0.62], base: [0, 0] } }, // atrás de um quadro à direita: os documentos à esquerda; em pé, embaixo
  dinheiro: { imagem: 'perto', topo: TELHADO.perto[1], perto: [0.97, 0.76], meio: [0.49, 0.455], base: [0, 0.05], emPe: { perto: [0.99, 0.92], meio: [0.42, 0.45], base: [0, 0] } },
  folha: { imagem: 'folha', topo: 0.655, perto: [0.72, 0.92], meio: [0.50, 0.47], base: [0.07, 0.03], emPe: { perto: [0.90, 0.96], meio: [0.53, 0.53], base: [0.04, 0.02] } }, // ao contrário da abertura: a câmera se afasta
  // Do telefone que chama à mercadoria e, com o quadro do lado, ao canhoto: quatro enquadramentos, e a câmera passa por eles sem corte
  doca: { imagem: 'ligacao', topo: [0.46, 0.46, 0.66, 0.60], perto: [0.64, 0.58, 0.95, 0.72], meio: [0.41, 0.39, 0.525, 0.515], base: [0.03, 0.05, 0, 0.13], emPe: { perto: [0.80, 0.72, 0.97, 0.98], meio: [0.36, 0.36, 0.69, 0.69], base: [0, 0.03, 0, 0] } },
  espera: { imagem: 'doca', topo: 0.46, perto: [0.62, 0.54], meio: [0.40, 0.385], base: [0.03, 0.05], emPe: { perto: [0.80, 0.72], meio: [0.36, 0.36], base: [0, 0.02] } },
  cobra: { imagem: 'ligacao', topo: 0.46, perto: [0.52, 0.48], meio: [0.38, 0.375], base: [0.06, 0.07], emPe: { perto: [0.70, 0.66], meio: [0.36, 0.36], base: [0.03, 0.04] } },
  paga: { imagem: 'doca', topo: 0.46, perto: [0.60, 0.70], meio: [0.42, 0.45], base: [0.03, 0.01], emPe: { perto: [0.78, 0.88], meio: [0.36, 0.37], base: [0, 0] } }
};
// A luz do mundo em que a nave está, nas mesas: [quanto dela fica no ar, quanto tinge as lâmpadas, e de onde vem, em x e y da pintura; e, na doca, quanto o céu dele aparece pela porta: nas primeiras ligações nada chegou, e ela está fechada]
const NO_AR = {
  visita: [0.15, 0.9, 0.0, 0.78], vendas: [0.12, 0.9, 0.0, 0.85], papeis: [0.19, 0.9, 0.0, 0.85], assina: [0.18, 0.5, 1, 1], tablet: [0.16, 0.5, 1, 1], notas: [0.12, 0.4, 0.5, 1.15], nota: [0.10, 0.4, 0.5, 1.15],
  primeira: [0.06, 0.5, 0.1, 1.05], doca: [0.16, 0.5, 0.1, 1.05, 0.62], recibo: [0.16, 0.5, 0.1, 1.05, 0.62], espera: [0.08, 0.5, 0.1, 1.05, 0.50], cobra: [0.13, 0.5, 0.1, 1.05, 0.70], provas: [0.20, 0.45, 0.1, 1.1], mesa: [0.18, 0.45, 0.1, 1.1], paga: [0.20, 0.6, 0.1, 1.05, 0.60]
};
// Na visita, a fábrica está de dia, com o sol baixo entrando pelo portão: vale a luz dele, e não a do mundo
const DE_DIA = ['visita', 'vendas', 'papeis'], SOL_BAIXO = { alto: '#FFEBCB', baixo: '#C9A47C' };
const SOBE = 1.3, DESCE = 1.2; // segundos que a luz leva entre o telhado e o alto do quadro
// Quanto a luz branca, na subida, clareia o telhado e, depois, a fábrica inteira. k: 1 no telhado, 0 no alto do quadro
export const clareiaAoSubir = (k) => [1.5 * smoothstep(k, 0.35, 1), 2 * (1 - smoothstep(k, 0.45, 1)) * smoothstep(k, -0.25, 0.5)];

// O pedaço da pintura que cabe no quadro: [x, y, largura, altura], em fração dela. A câmera avança devagar para dentro
export function corteDaPintura(nome, u, aspecto) {
  const cena = CENAS[nome], v = smoothstep(u, -0.2, 1.2), entre = (q) => { const x = clamp(u, 0, 1) * (q.length - 1), k = Math.min(Math.floor(x), q.length - 2); return lerp(q[k], q[k + 1], x - k); };
  const valorDe = (qual) => { const q = (aspecto < 1 && cena.emPe[qual]) || cena[qual]; return q.length > 2 ? entre(q) : lerp(...q, v); }; // do começo ao fim do plano
  const w = Math.min(aspecto / PINTURA, 1) * valorDe('perto'), h = Math.min(PINTURA / aspecto, 1) * valorDe('perto');
  const x = clamp(valorDe('meio') - w / 2, 0, 1 - w);
  const y = Math.min(Math.max(valorDe('base') + (cena.fixa || 0) * (valorDe('perto') - h), (cena.topo.length ? valorDe('topo') : cena.topo) + 0.08 - h), 1 - h); // sobe até o topo aparecer, sem sair da pintura. fixa: a altura da tela em que está o mesmo ponto dela em qualquer largura; na abertura, o pé do nome do filme, rente ao morro
  return [x, y, w, h];
}

// Em pé, cabe uma prova por vez na mesa: a câmera chega ao meio de cada uma quando a voz a diz; a que está longe, enquanto a voz a diz. provas: esses instantes
const NA_MESA = [0.165, 0.41, 0.875, 0.66]; // o contrato, a nota, o celular e, por último, o canhoto
export const naProva = (t, provas) => NA_MESA.reduce((x, meio, k) => {
  if (!k) return meio - 0.02 * (1 - smoothstep(t, provas[0] - 2.5, provas[0] + 0.3));
  const anda = meio - NA_MESA[k - 1], longe = Math.abs(anda) > 0.3;
  return x + anda * smootherstep(t, longe ? provas[k - 1] - 0.1 : provas[k] - 0.9, provas[k] + (longe ? 0.6 : 0.3));
}, 0);

export function criarFabrica() {
  const uniforms = {
    tLuar: { value: null }, tLuzes: { value: null }, tOuro: { value: null }, // as três camadas da vista que está na tela
    uLevas: { value: new THREE.Vector3() }, uCorte: { value: new THREE.Vector4(0, 0, 1, 1) }, uOuro: { value: new THREE.Vector2() },
    ...uniformesDoCeu(), uCor: { value: new THREE.Color() }, uHorizonte: { value: 0.3 }, uLuar: { value: 4 }, uColorida: { value: 0 }, uFechado: { value: 0 }, uTroca: { value: 0 }, uSoData: { value: 0 }, uEscuro: { value: 1 }, uVoz: { value: 0 }, uSobra: { value: 1 }, uPapel: { value: 1 }, uVapor: { value: 0 }, uTempo: { value: 0 }, uFila: { value: PISCAS.map(() => 1) }, tTitulo: { value: null }, uCaixa: { value: new THREE.Vector4(0, 0, 1, 1) }, uTitulo: { value: 0 }, uLetra: { value: new THREE.Vector3() }, uTinta: { value: new THREE.Vector3(1, 1, 1) }, uNevoa: { value: new THREE.Vector3() }, uPorta: { value: new THREE.Vector3() }, uDeOnde: { value: new THREE.Vector2() }, uZonas: { value: new THREE.Vector4() }, uDivisas: { value: new THREE.Vector3() }, uLado: { value: new THREE.Vector2() }, uTela: { value: [new THREE.Matrix3(), new THREE.Matrix3()] }, uMostra: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uChamines: { value: [new THREE.Vector3(), new THREE.Vector3()] }
  };
  const malha = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false, // cobre a tela inteira
    vertexShader: 'varying vec2 vUv, vQuadro; uniform vec4 uCorte; void main(){ vQuadro = uv; vUv = uCorte.xy + uv * uCorte.zw; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D tLuar, tLuzes, tOuro; uniform vec3 uLevas, uCor; uniform vec2 uOuro; uniform float uEscuro, uHorizonte, uLuar, uColorida, uFechado, uTroca, uSoData, uVoz, uSobra, uPapel, uVapor, uTempo, uFila[${PISCAS.length}]; uniform vec3 uChamines[2], uDivisas, uMostra[2]; uniform vec4 uZonas; uniform vec2 uLado, uDeOnde; uniform vec3 uTinta, uNevoa, uPorta, uLetra; uniform sampler2D tTitulo; uniform vec4 uCaixa; uniform float uTitulo; uniform mat3 uTela[2]; varying vec2 vUv, vQuadro;
      float sorte(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float macio(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(sorte(i), sorte(i + vec2(1, 0)), f.x), mix(sorte(i + vec2(0, 1)), sorte(i + vec2(1, 1)), f.x), f.y); }
      // o vapor de uma chaminé (x e y da boca, e a largura dela): sobe, abre, e o vento o deita para a direita
      float vapor(vec3 boca){
        vec2 d = (vUv - boca.xy) * vec2(1.7778, 1.0); float h = max(d.y, 0.0), larga = boca.z * (0.9 + 0.5 * smoothstep(0.0, 0.02, h)) + 0.26 * h;
        float lado = (d.x - 0.30 * h - 1.5 * h * h) / larga; vec2 p = vec2(lado * 1.3 + boca.x * 90.0, h * 21.0 - uTempo * 0.75);
        float n = macio(p + macio(p * 1.9) * 0.9) * 0.62 + macio(p * 2.7 + 4.0) * 0.38;
        return smoothstep(1.05, 0.10, abs(lado) + 1.25 * (n - 0.42)) * smoothstep(-0.003, 0.004, d.y) * exp(-h * 6.5);
      }
      ${CEU}
      const float CORTE = 0.6036; // na imagem das duas telas, onde acaba a do contrato e começa a do celular
      vec2 naTela(mat3 m){ vec3 p = m * vec3(vUv, 1.0); return p.xy / p.z; }
      float dentro(vec2 s){ vec2 d = abs(s - 0.5), b = fwidth(s); return smoothstep(0.5 + b.x, 0.5 - b.x, d.x) * smoothstep(0.5 + b.y, 0.5 - b.y, d.y); }
      // uMostra: quanto a tela brilha; até onde a caneta andou, ou, abaixo de zero, por onde passam os olhos de quem lê; e quanto do selo
      vec3 contrato(vec3 q){
        vec2 s = naTela(uTela[0]), c = clamp(s, 0.0, 1.0); vec3 x = texture2D(tOuro, vec2(c.x * CORTE, c.y)).rgb, azul = vec3(0.02, 0.07, 0.34);
        vec3 cor = x.r * vec3(0.90, 0.95, 1.0) * (1.0 + 0.5 * step(q.y, 0.0) * exp(-pow((c.y + q.y) / 0.055, 2.0)));
        return mix(mix(cor, azul, x.g * step(c.x, q.y)), azul * (1.0 + 2.0 * fract(q.z)), x.b * min(q.z, 1.0)) * q.x * dentro(s);
      }
      // cada caminhão da fila com o pisca-alerta dele, e o reflexo no asfalto, embaixo
      float daFila(float x){ float v = uFila[0]; ${FILA.map((onde, n) => `v = mix(uFila[${n + 1}], v, smoothstep(${(onde - 0.004).toFixed(4)}, ${(onde + 0.004).toFixed(4)}, x));`).join(' ')} return v; }
      vec3 confirmada(float acesa){ vec2 s = naTela(uTela[1]), c = clamp(s, 0.0, 1.0); return texture2D(tOuro, vec2(CORTE + c.x * (1.0 - CORTE), c.y)).r * vec3(0.86, 0.93, 1.0) * acesa * dentro(s); }
      void main(){
        // na ligação, as nove barras da voz sobem e descem, cada uma no compasso dela; antes de atenderem (abaixo de zero), ficam rentes
        vec2 lido = vUv; float barra = floor((vUv.x - 0.3296) / 0.00575), doMeio = vUv.y - 0.2985;
        if (uVoz != 0.0 && abs(doMeio) < 0.04 && abs(barra - 4.0) < 4.5) lido.y = 0.2985 + clamp(doMeio / (uVoz < 0.0 ? 0.10 : 0.28 + 0.72 * abs(sin(uVoz * (4.0 + mod(barra * 1.7, 3.0)) + barra * 2.3))), -0.04, 0.04);
        vec4 a = texture2D(tLuar, vUv); a.rgb /= 6.0; vec3 o = texture2D(tOuro, lido).rgb;
        vec3 l = uColorida > 0.5 ? texture2D(tLuzes, vUv).rgb : vec3(texture2D(tLuzes, vec2(vUv.x, (vUv.y + 2.0) / 3.0)).r, texture2D(tLuzes, vec2(vUv.x, (vUv.y + 1.0) / 3.0)).r, texture2D(tLuzes, vec2(vUv.x, vUv.y / 3.0)).r); // as três levas, empilhadas em cinza
        l *= l * 2.2; o *= o * 2.2 * daFila(vUv.x); // como fabrica_web.py guardou
        l *= mix(mix(mix(uZonas.x, uZonas.y, smoothstep(-0.045, 0.045, vUv.x - uDivisas.x)), uZonas.z, smoothstep(-0.045, 0.045, vUv.x - uDivisas.y)), uZonas.w, smoothstep(-0.045, 0.045, vUv.x - uDivisas.z)); // cada objeto na mesa tem a luz dele
        // o celular do comprador muda de palavra, e a pintura guarda a outra no canto apagado (fabrica_web.py). uTroca: 1 = "dia 92" no lugar de "dia 90"; 2 = "Cobrança" no lugar de "Checagem"
        vec4 trecho = uTroca > 1.5 ? vec4(0.3165, 0.3590, 0.3935, 0.3905) : vec4(0.333, 0.382, 0.377, 0.412);
        float ali = step(trecho.x, vUv.x) * step(vUv.x, trecho.z) * step(trecho.y, vUv.y) * step(vUv.y, trecho.w), outra = texture2D(tOuro, vUv + (uTroca > 1.5 ? vec2(-0.31, 0.56) : vec2(-0.32, 0.52))).r;
        if (uFechado > 0.5) o.r = mix(o.r, outra * outra * 2.2, ali * step(0.5, uTroca)) * (1.0 - step(vUv.x, 0.09) * step(0.90, vUv.y));
        if (uSoData > 0.0) o.r = mix(o.r, max(o.r - 0.02, 0.0) * ali, uSoData); // à espera: só a data, sem o fundo aceso
        // o que a tela do celular espalha pela caixa e pela mesa: a pintura o traz fraco, e uSobra o levanta, menos no próprio aparelho
        o.r *= mix(uSobra, 1.0, step(0.307, vUv.x) * step(vUv.x, 0.3935 + (0.446 - vUv.y) * 0.021) * step(0.125, vUv.y) * step(vUv.y, 0.452));
        // o luar ampliado estourava as luzes da cidade, atrás do texto, e a estrada molhada: daqui para cima ele sobe cada vez menos, sem perder a cor
        vec3 lua = mix(a.rgb, vec3(dot(a.rgb, vec3(0.30, 0.55, 0.15))) * uTinta, uFechado * 0.55) * uLuar; float forte = max(max(lua.r, lua.g), max(lua.b, 1e-4)); lua *= (min(forte, 0.32) + 0.26 * (1.0 - exp(-max(forte - 0.32, 0.0) / 0.26))) / forte;
        vec3 acesas = mix(vec3(1.0, 0.66, 0.31) * dot(l, uLevas) * 1.25, l * uLevas.r, uColorida) * uTinta, chega = uCor * dot(o.rg, uOuro), cor = lua + acesas + chega;
        if (uHora > 0.5) { // contra um céu claro, a luz das janelas precisa ser mais laranja: a curva de filme a puxava para o verde
          float acima = vUv.y - uHorizonte, sobe = step(0.0, acima); vec3 ceuDaqui = ceuPintado(vUv.x, mix(-acima / uHorizonte * 0.75, acima / (1.0 - uHorizonte), sobe), sobe, uTempo);
          if (uTitulo > 0.0) { // o nome do filme: no céu, atrás de tudo que é pintura. O pé das letras se perde um pouco no ar
            vec2 q = (vQuadro - uCaixa.xy) / uCaixa.zw + 0.5, cabe = step(abs(q - 0.5), vec2(0.5));
            ceuDaqui = mix(ceuDaqui, mix(uLetra, ceuDaqui, 0.06 + 0.26 * (1.0 - q.y)), texture2D(tTitulo, q).r * cabe.x * cabe.y * sobe * uTitulo);
          }
          ceuDaqui = daTela(ceuDaqui);
          vec3 terra = naHora(a.rgb, acesas * mix(vec3(1.24, 0.56, 0.22), vec3(1.35, 0.62, 0.26), uColorida) + chega, ceuDaqui, texture2D(tAr, vUv).rg);
          float v = uVapor > 0.0 ? (1.0 - (1.0 - vapor(uChamines[0])) * (1.0 - vapor(uChamines[1]))) * uVapor : 0.0;
          float livre = dot(uLado, uLado) > 0.0 ? mix(0.34, 1.0, smoothstep(-0.26, 0.20, dot(vQuadro - 0.5, uLado))) : 1.0; livre = mix(1.0, livre, uEscuro); // o lado das letras, mais fundo
          gl_FragColor = vec4(mix(terra * a.a + ceuDaqui * (1.0 - a.a), daTela(mix(uEscura, uClara, 0.62)), v * 0.62) * livre, 1.0);
          return;
        }
        if (uFechado > 0.5) cor = cor * a.a + uPorta * (1.35 - 0.90 * vUv.y) * (1.0 - a.a); // onde a pintura é vazada, a porta: sem isto, o que a compressão deixou ali aparecia em degraus
        cor *= mix(1.0, uPapel, smoothstep(0.46, 0.57, vUv.x)); // com o celular em cena, o comprovante ao lado fica na penumbra
        if (uFechado > 0.5) { // de perto, a cor do mundo lá de fora fica no ar, atrás dos objetos: mais forte do lado de onde a luz vem
          vec2 dali = (vUv - uDeOnde) * vec2(1.4, 1.1); cor += uNevoa * (exp(-dot(dali, dali) * 1.1) + 0.22) * (1.0 - 0.75 * min(max(cor.r, max(cor.g, cor.b)) * 2.2, 1.0));
        }
        if (uMostra[0].x > 0.0) cor += contrato(uMostra[0]);
        if (uMostra[1].x > 0.0) cor += confirmada(uMostra[1].x);
        cor *= dot(uLado, uLado) > 0.0 ? mix(1.0, mix(0.22, 1.0, smoothstep(-0.16, 0.18, dot(vQuadro - 0.5, uLado))), uEscuro) : 1.0; // com um quadro na frente, o lado das letras escurece
        gl_FragColor = vec4(cor, 1.0);
      }`
  }));
  malha.frustumCulled = false; malha.raycast = () => {}; malha.renderOrder = 20;
  // As luzes das vendas: a maior, a menor e a falsa, cada uma com o halo, o miolo e a cauda dela. O dinheiro usa só a primeira
  const PASSOS = 26, grupo = new THREE.Group(), luzes = [0, 1, 2].map(() => {
    const halo = brilho(0xffffff, 1), miolo = brilho(0xffffff, 1), cauda = criarFita(PASSOS), rastro = Array.from({ length: PASSOS }, () => new THREE.Vector3());
    [cauda.malha, halo, miolo].forEach((q, n) => { q.material.depthTest = false; q.renderOrder = 21 + n; });
    grupo.add(cauda.malha, halo, miolo);
    return { halo, miolo, cauda, rastro };
  });
  grupo.add(malha); grupo.visible = false;

  // Numa tela pequena ou no modo leve, metade da largura basta, e as catorze imagens ocupam um quarto da memória da placa
  function pelaMetade(imagem) {
    const tela = document.createElement('canvas'); tela.width = imagem.width / 2; tela.height = imagem.height / 2;
    tela.getContext('2d').drawImage(imagem, 0, 0, tela.width, tela.height);
    return tela;
  }
  const CINZENTAS = ['fabrica_luzes', 'folha_dia', 'doca_tela', 'doca_ouro', 'estrada_pisca', 'nuvem'];
  async function carregar(nome, cor) {
    const t = await abrirFoto(arquivo(`${PASTA}/${nome}.webp`), true), inteira = t.image;
    if (telaPequena() || modoLeve()) { t.image = pelaMetade(inteira); inteira.close?.(); }
    if (cor) t.colorSpace = THREE.SRGBColorSpace;
    if (CINZENTAS.includes(nome)) t.format = THREE.RedFormat; // um quarto da memória
    if (nome === 'nuvem') t.wrapS = t.wrapT = THREE.RepeatWrapping;
    else if (nome !== 'telas_da_mesa') { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } // aparece quase no tamanho em que foi pintada; as telas, bem menores
    return t;
  }
  const texturas = {}, apagada = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  apagada.needsUpdate = true;
  // Cada vista: o luar, as levas de luz, a terceira camada (a luz que chega ou sai, a tela do celular ou o amanhecer) e, nas de fora, o espelho e a bruma. Onde falta uma camada, entra a apagada
  const VISTAS = {
    longe: ['longe_luar', null, 'longe_luz', 'longe_ar'],
    perto: ['fabrica_luar', 'fabrica_luzes', 'fabrica_ouro', 'fabrica_ar'],
    visita: ['visita_luar', 'visita_luz', null],
    folha: ['folha_luar', 'folha_luz', 'folha_dia', 'folha_ar'],
    ligacao: ['doca_luar', 'doca_luz', 'doca_tela'],
    doca: ['doca_luar', 'doca_luz', 'doca_ouro'],
    assina: [null, 'assina_luz', 'telas_da_mesa'],
    notas: [null, 'notas_luz', null],
    estrada: ['estrada_luar', null, 'estrada_pisca'],
    provas: [null, 'provas_luz', 'telas_da_mesa']
  };
  const pedidas = {}; // a ligação e o pagamento dividem o luar e as luzes da doca: cada arquivo é aberto uma vez
  const pedir = (a) => (a ? pedidas[a] ??= carregar(a, a.endsWith('luar')) : apagada); // só o luar é imagem em cor
  const abrir = async ([vista, arquivos]) => { texturas[vista] = await Promise.all(arquivos.map(pedir)); };
  const falhou = (erro) => console.warn('[viagem] a fábrica não carregou:', erro?.message || erro);
  // O embarque só espera pela vista da abertura; as outras aparecem bem depois, e chegam em seguida
  const telaDoTitulo = document.createElement('canvas'), titulo = new THREE.CanvasTexture(telaDoTitulo), NOME = MUNDOS.Abertura;
  let medidas = null; titulo.format = THREE.RedFormat; titulo.anisotropy = 4; uniforms.tTitulo.value = titulo; uniforms.uLetra.value.set(...[1, 3, 5].map((n) => parseInt(NOME.letra.slice(n, n + 2), 16) / 255));
  const escreverONome = () => Promise.resolve(document.fonts?.load("900 100px 'Exo 2'", NOME.titulo.join(' '))).then(() => { medidas = escrever(telaDoTitulo, NOME.titulo, NOME.tamanhos); titulo.needsUpdate = true; });
  const pronta = Promise.all([abrir(['longe', VISTAS.longe]), carregar('nuvem').then((t) => { uniforms.tNuvem.value = t; }), escreverONome()]).then(() => trocarImagem('longe')).catch(falhou);
  // Uma imagem por vez, na placa (subir) e fechada antes da seguinte: abertas todas juntas, ocupariam 250 MB
  const carregarAsOutras = async (subir) => {
    try { for (const [vista, arquivos] of Object.entries(VISTAS)) { if (!texturas[vista]) { for (const a of arquivos.filter(Boolean)) await subir(await pedir(a)); await abrir([vista, arquivos]); } } } catch (erro) { falhou(erro); }
  };
  function trocarImagem(qual) { [uniforms.tLuar.value, uniforms.tLuzes.value, uniforms.tOuro.value, uniforms.tAr.value = apagada] = texturas[qual]; }

  // O nome do filme na mesma medida dos cartazes (../mundos), um pouco mais baixo: o pé das letras fica atrás do morro
  function porONome(aspecto, forca) {
    if (!medidas) return;
    const { letras: { x, y, meiaLargura, meiaAltura }, base } = cartaz(medidas, aspecto), sobe = aspecto < 1 ? 0 : Math.max(0.09 - base, 0); uniforms.uTitulo.value = forca; // na tela larga, o cartaz desce: aqui, o pé dele não passa do morro
    uniforms.uCaixa.value.set(0.5 + x / aspecto / 2, 0.5 + (y + sobe - 0.05) / 2, meiaLargura / aspecto, meiaAltura);
  }
  // Da fração da imagem para um ponto na frente da câmera
  function naFrente([x, y], camera, v) {
    const c = uniforms.uCorte.value;
    v.set(((x - c.x) / c.z) * 2 - 1, ((y - c.y) / c.w) * 2 - 1, 0.5); // do corte para a tela, de -1 a 1
    return v.unproject(camera).sub(camera.position).normalize().multiplyScalar(NA_FRENTE).add(camera.position);
  }
  // Por onde a luz anda na imagem: do alto do quadro (k = 0), um pouco à direita, até o telhado (k = 1). Na doca, ela sai em curva.
  // As outras duas saem dos telhados vizinhos
  const caminho = (qual, k, n = 0) => {
    const x = TELHADO[qual][0] + VIZINHAS[n], y = TELHADO[qual][1];
    if (qual === 'doca') return [x + 0.30 * (1 - k) ** 1.6, lerp(1.08, y, k ** 0.8)];
    return [lerp(x + 0.05, x, k), lerp(1.03, y, k)];
  };
  // A luz, a cauda dela e a cor. onde(atras): k há `atras` segundos, ou o ponto da imagem; tamanho e forca: 1 = a que desce; qualLuz: 0 = a maior
  function desenharLuz(qual, onde, camera, { cor, miolos, tamanho, forca }, qualLuz = 0) {
    const { halo, miolo, cauda, rastro } = luzes[qualLuz];
    rastro.forEach((r, n) => { const k = onde(n * 0.014); naFrente(Array.isArray(k) ? k : caminho(qual, k, qualLuz), camera, r); });
    const acesa = forca > 0, meiaTela = Math.tan(degToRad(camera.fov / 2)) * NA_FRENTE; // meia altura do quadro, àquela distância
    cauda.atualizar(rastro, camera.position, 0.012 * Math.min(tamanho, 1));
    cauda.cor.copy(cor).multiplyScalar(2.2 * forca);
    cauda.malha.visible = acesa;
    [halo, miolo].forEach((q) => { q.position.copy(rastro[0]); q.visible = acesa; });
    halo.scale.setScalar(meiaTela * 0.50 * tamanho);
    halo.material.color.copy(cor).multiplyScalar(1.3 * forca);
    miolo.scale.setScalar(meiaTela * 0.11 * Math.min(tamanho, 1));
    miolo.material.color.setRGB(...miolos).multiplyScalar(Math.min(forca, 1));
  }
  const semLuz = () => luzes.forEach(({ halo, miolo, cauda }) => { [cauda.malha, halo, miolo].forEach((q) => { q.visible = false; }); });
  const toca = (s, naTela) => (s < 0 ? 0.32 * smoothstep(naTela, 0.08, 0.25) : 0.32 + 0.18 * smoothstep((s * 1.5) % 1, 0, 0.3) * (1 - smoothstep((s * 1.5) % 1, 0.3, 1))); // o brilho da tela enquanto chama: acende logo depois do corte, e o quadro não fica preto à espera da palavra; aí, ele pulsa, sem estalo
  const pisca = (t) => 0.66 + 0.26 * Math.sin(t * 3.4); // e o da data, sozinha na tela, enquanto ele não paga

  // Os planos do celular: a luz da doca, com o comprovante na penumbra, e quanto a tela dele clareia o que está em volta
  const aLuzDoCelular = (forca, sobra = 1) => { uniforms.uLuar.value = 5; uniforms.uLevas.value.set(forca, 0, 0); uniforms.uPapel.value = 0.34; uniforms.uSobra.value = sobra; };

  // mundo: um de ../mundos. A cor do ar fica entre a de baixo e a de cima; a das lâmpadas puxa para a de cima
  const daCor = (hex) => new THREE.Vector3(...[1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16) / 255)), BRANCO = new THREE.Vector3(1, 1, 1);
  function respirar(cena, doMundo) {
    const mundo = DE_DIA.includes(cena) ? SOL_BAIXO : doMundo;
    const [ar, tinge, x, y, porta = 0] = (mundo && NO_AR[cena]) || [0, 0, 0, 0]; uniforms.uTinta.value.copy(BRANCO); uniforms.uNevoa.value.setScalar(0); uniforms.uPorta.value.setScalar(0); uniforms.uDeOnde.value.set(x, y);
    if (!ar) return;
    const alto = daCor(mundo.alto), clara = alto.clone().multiply(alto), meio = daCor(mundo.baixo).lerp(alto, 0.45); uniforms.uNevoa.value.copy(luzDaTela(meio)).multiplyScalar(ar); if (porta) uniforms.uPorta.value.copy(luzDaTela(meio.multiplyScalar(porta))); // ao quadrado, perto da luz que a cor da tela tem
    uniforms.uTinta.value.lerp(clara.multiplyScalar(1.15 / Math.max(clara.x, clara.y, clara.z)), tinge);
  }
  const mostra = uniforms.uMostra.value, zonas = uniforms.uZonas.value, hora = (...qual) => acertarHora(uniforms, ...qual);
  const FAZER = {
    // Fim de tarde, e ela apagada: só o escritório tem luz. As três vendas brilham nos telhados e, na hora da folha, sobem, uma atrás da outra
    partida({ t, sobe, camera }) {
      const s = t - sobe, subida = (x) => smootherstep(x, 0, SOBE) ** 1.25, k = 1 - subida(s);
      const acende = (n) => smoothstep(t, sobe - 6.3 + n * 0.7, sobe - 4.7 + n * 0.7), respira = (n) => 1 + 0.12 * Math.sin(t * 2.6 + n * 2);
      hora('entardecer'); uniforms.uCor.value.copy(BRANCA); porONome(camera.aspect, smoothstep(t, 0.4, 1.8));
      uniforms.uOuro.value.set(...clareiaAoSubir(k)).multiplyScalar(acende(0) * respira(0));
      [0, 1, 2].forEach((n) => {
        const atraso = n * 0.22, menor = n ? 0.66 : 1;
        const luz = { cor: BRANCA, miolos: [2.4, 2.35, 2.25], tamanho: lerp(0.34, 0.46, subida(s - atraso)) * respira(n) * menor, forca: 0.85 * acende(n) * (n === 2 ? falha(s, 0.50, 0.74) : 1) }; // a terceira falha ao subir
        desenharLuz('longe', (atras) => 1 - subida(s - atraso - atras), camera, luz, n);
      });
    },
    // Os capacetes de quem veio, o gerente e o superintendente, e os documentos da empresa, na fábrica ainda apagada, e o dia entrando
    visita() { uniforms.uLuar.value = 62; uniforms.uLevas.value.set(0.9, 0, 0); }, // de dia: a claridade entra pelo portão, à esquerda
    papeis() { uniforms.uLuar.value = 44; uniforms.uLevas.value.set(0.8, 0, 0); },
    apagada() { hora('dia'); uniforms.uCor.value.copy(DO_SOL); uniforms.uOuro.value.set(7, 0); }, // de dia, com o sol baixo, e nenhuma janela acesa
    // Em cima dos documentos, as três vendas acendem, uma a uma: iguais. Quando a fábrica as garante, a terceira falha
    vendas({ t, u, inicio, garante, camera }) {
      uniforms.uLuar.value = 40; uniforms.uLevas.value.set(0.8 + 0.25 * smoothstep(u, 0, 0.5), 0, 0);
      [0, 1, 2].forEach((n) => {
        const boia = Math.sin(t * 1.4 + n * 2.1) * 0.006, acende = smoothstep(t, inicio + 0.25 + n * 0.40, inicio + 0.75 + n * 0.40);
        const luz = { cor: BRANCA, miolos: [2.4, 2.35, 2.25], tamanho: n ? 0.42 : 0.62, forca: 0.9 * acende * (n === 2 ? falha(t, garante + 0.45, garante + 0.70) : 1) };
        desenharLuz('longe', () => [0.62 + [0, -1, 1][n] * (camera.aspect < 1 ? 0.07 : 0.105), 0.765 + (n ? -0.012 : 0) + boia], camera, luz, n);
      });
    },
    // O contrato no tablet. Primeiro, os olhos de quem o revisa descem por ele; depois a assinatura corre, e o selo a confirma
    assina({ t, inicio, assina, sela }) {
      uniforms.uLevas.value.set(lerp(1.25, 0.9, smoothstep(t, assina - 1.4, assina)), 0, 0);
      mostra[0].set(0.6, t < assina ? -1 + 0.96 * smoothstep(t, inicio + 0.3, assina - 0.3) : 0.02 + 0.54 * smoothstep(t, assina, assina + 1.1), smoothstep(t, sela, sela + 0.3));
    },
    tablet() { uniforms.uLevas.value.set(0.9, 0, 0); mostra[0].set(0.62, 1, 1); },
    // As três notas na mesa, cada uma com a luz dela por cima: a menor, a maior e a falsa, que é a última a acender, e falha
    notas({ t, inicio, camera }) {
      const forca = [1, 0, 2].map((n, k) => smoothstep(t, inicio + 0.35 + k * 0.42, inicio + 0.80 + k * 0.42) * (n === 2 ? falha(t, inicio + 2.15, inicio + 2.40, inicio + 3.30) : 1)); // da esquerda para a direita
      uniforms.uLevas.value.set(1.35, 0, 0); zonas.set(...forca.map((f) => 0.05 + 0.95 * f), 0);
      [1, 0, 2].forEach((n, k) => desenharLuz('longe', () => [[0.205, 0.5, 0.795][k], 0.795 + Math.sin(t * 1.4 + n * 2.1) * 0.006], camera, { cor: BRANCA, miolos: [2.4, 2.35, 2.25], tamanho: n ? 0.42 : 0.56, forca: 0.9 * forca[k] }, n));
    },
    nota() { uniforms.uLevas.value.set(1.2, 0, 0); zonas.set(0.05, 0.12, 1, 0); },
    // O que cada parada guardou. provas: quando a voz diz cada uma. Ela acende, e as de antes baixam um pouco para dar a vez; no fim, só o canhoto, com o nome dele
    provas({ t, provas, assinatura, camera }) {
      if (camera.aspect < 1) { const c = uniforms.uCorte.value; c.x = clamp(naProva(t, provas) - c.z / 2, 0, 1 - c.z); }
      const fica = 1 - 0.75 * smoothstep(t, assinatura - 0.7, assinatura + 0.2);
      const luzes = provas.map((q, k) => (0.05 + smoothstep(t, q - 0.05, q + 0.30) * (k < 3 ? 0.95 + 0.7 * Math.exp(-Math.max(t - q - 0.2, 0) * 4) : 0.70)) * (1 - 0.35 * smoothstep(t, provas[k + 1] ?? Infinity, (provas[k + 1] ?? Infinity) + 0.5)) * (k < 3 ? fica : 1 + 0.25 * smoothstep(t, assinatura - 0.1, assinatura + 0.4)));
      const [contrato, nota, celular, canhoto] = luzes; uniforms.uLevas.value.set(1.3, 0, 0); zonas.set(contrato, nota, canhoto, celular); // na mesa, o celular é o último
      mostra[0].set(0.60 * contrato, 1, 1); mostra[1].set(celular > 0.06 ? 0.85 * celular : 0, 0, 0);
    },
    mesa() { uniforms.uLevas.value.set(1.2, 0, 0); zonas.set(0.02, 0.10, 1, 0.7); },
    // A fila que a greve parou: a noite azul, as lanternas vermelhas e os pisca-alertas, cada um no compasso dele, batendo no asfalto molhado
    greve({ t }) {
      hora('noite'); uniforms.uCor.value.copy(ALERTA); uniforms.uOuro.value.set(1.5, 0); uniforms.uFila.value = piscaDaFila(t);
    },
    estrada(quando) { FAZER.greve(quando); },
    // Atrás de um quadro, a fábrica vista da estrada, no fim de tarde: apagada, até o dinheiro chegar
    noturna({ t, toque }) { const acesa = Number(t >= toque); hora('entardecer'); uniforms.uLevas.value.set(1.05 * acesa, 0, 0); uniforms.uVapor.value = acesa; },
    // toque: quando a luz chega ao telhado. O galpão acende em três levas, sem estalo
    dinheiro({ t, toque, camera }) {
      const s = t - toque, descida = (antes) => clamp(1 - antes / DESCE, 0, 1) ** 1.35, k = descida(-s);
      const liga = (n) => smoothstep(s - 0.04 - n * 0.42, 0, 0.55); // a leva n, de 0 a 2
      const nasce = smoothstep(s, -0.3, 3.6); // o dia nasce com o dinheiro
      hora('madrugada', 'aurora', nasce); uniforms.uLevas.value.set(liga(0), liga(1), liga(2)); uniforms.uCor.value.copy(OURO_NO_CEU);
      uniforms.uVapor.value = smoothstep(s, 0.5, 3.2); // a fábrica volta a trabalhar
      // A luz dourada clareia o alto do quadro enquanto desce e, ao chegar, o telhado, que depois do toque se apaga devagar
      const noAlto = 5.5 * smoothstep(k, 0, 0.4) * (1 - smoothstep(k, 0.4, 0.95));
      const noTelhado = 3.4 * smoothstep(k, 0.35, 1) * (s < 0 ? 1 : Math.exp(-s * 2.4));
      uniforms.uOuro.value.set(noAlto + 1.6 * nasce, noTelhado);
      const clarao = Math.exp(-Math.abs(s) * 9), some = 1 - smoothstep(s, 0, 0.22);
      const luz = { cor: OURO, miolos: [3.2, 2.3, 1.05], tamanho: 1 + 1.8 * clarao, forca: (1 + 1.15 * clarao) * some };
      desenharLuz('perto', (atras) => descida(-s + atras), camera, luz);
    },
    // A vista da abertura, agora com as janelas acesas; e o dia nasce. registro: quando a voz diz a paga no dia, a maior e a falsa: duas descem em ouro, e a terceira some no céu
    folha({ t, u, registro, camera }) {
      const [menor, maior, falsa] = registro, chegou = [menor + 0.55, maior + 0.75];
      chegou.forEach((quando, n) => {
        const s = t - quando, queda = (atras) => clamp(1 + (s - atras) / 1.7, 0, 1) ** 1.35, clarao = Math.exp(-Math.abs(s) * 7), x = [0.425, 0.515][n];
        const luz = { cor: OURO, miolos: [3.2, 2.3, 1.05], tamanho: (n ? 1.05 : 0.74) * (1 + 1.2 * clarao), forca: (1.2 + clarao) * (1 - smoothstep(s, 0.1, 1.0)) * smoothstep(s, -1.75, -1.5) };
        desenharLuz('folha', (atras) => [lerp(x + 0.05, x, queda(atras)), lerp(1.03, 0.465, queda(atras))], camera, luz, 1 - n);
      });
      const some = falha(t, falsa, falsa + 0.24, falsa + 0.44) * (1 - smoothstep(t, falsa + 0.55, falsa + 1.5));
      desenharLuz('folha', () => [0.80, 0.70 + 0.03 * smoothstep(t, falsa, falsa + 1.5)], camera, { cor: FRIA, miolos: [1.2, 2.2, 2.3], tamanho: 0.42, forca: 0.8 * some }, 2);
      const nasce = smoothstep(u, 0.02, 0.92);
      hora('aurora', 'manha', nasce); uniforms.uLevas.value.set(1.05, 0, 0); uniforms.uVapor.value = 1; // o céu, e o vapor das chaminés
      uniforms.uCor.value.copy(DO_DIA); uniforms.uOuro.value.set(lerp(3, 9, nasce), 0); // e a luz dele na fábrica
    },
    // liga: a Checagem chama, a tela acende e pisca; ele atende (responde), e as barras se mexem com a voz. chegou: a luz da doca sobe, e aparecem a mercadoria e o canhoto assinado.
    // entregou: ele desligou, e o lado do quadro escurece
    doca({ t, liga, responde, chegou, entregou, inicio }) {
      const k = smoothstep(t, chegou - 0.1, chegou + 0.9), desligou = smoothstep(t, entregou - 0.3, entregou + 0.3);
      aLuzDoCelular(lerp(1.7, 2, k), lerp(8, 1, k)); uniforms.uLuar.value = lerp(5, 11, k); uniforms.uPapel.value = k; uniforms.uPorta.value.multiplyScalar(k); uniforms.uNevoa.value.multiplyScalar(lerp(0.45, 1, k)); uniforms.uCor.value.copy(TELA);
      uniforms.uOuro.value.set((t < responde ? 1.6 * toca(t - liga, t - inicio) : 0.80) * (1 - desligou), 0); uniforms.uVoz.value = t < responde || desligou > 0 ? -1 : t; uniforms.uEscuro.value = smoothstep(t, entregou - 0.2, entregou + 1.0);
    },
    recibo() { uniforms.uLuar.value = 10; uniforms.uLevas.value.set(1.8, 0, 0); },
    // A primeira ligação: a doca no escuro, porque nada chegou, e só o telefone aceso
    primeira({ t, primeira, inicio }) { aLuzDoCelular(1.5, 8); uniforms.uPapel.value = 0; uniforms.uCor.value.copy(TELA); uniforms.uOuro.value.set(1.6 * toca(t - primeira, t - inicio), 0); uniforms.uVoz.value = -1; },
    // Dia noventa: no celular do comprador, só a data, piscando no escuro. Ele não paga
    espera({ t }) {
      aLuzDoCelular(1.7); uniforms.uCor.value.copy(OURO); uniforms.uSoData.value = 1;
      uniforms.uOuro.value.set(pisca(t), 0);
    },
    // No dia seguinte, a Cobrança liga. O celular toca, e ele atende
    cobra({ t, cobra, atende, inicio }) {
      aLuzDoCelular(1.8, 4); uniforms.uCor.value.copy(TELA);
      uniforms.uOuro.value.set(t < atende ? toca(t - cobra, t - inicio) : 0.48, 0); uniforms.uVoz.value = t < atende ? -1 : t; uniforms.uTroca.value = 2;
    },
    // Dois dias depois, a tela apagada acende com a data nova, quando a voz a diz (avisa). sai: ele paga, a tela confirma, e o dinheiro sobe dela e vai embora
    paga({ t, avisa, sai, camera }) {
      const s = t - sai, subida = (x) => smootherstep(x, 0.30, 1.50) ** 1.3, k = 1 - subida(s);
      aLuzDoCelular(1.5); uniforms.uCor.value.copy(OURO);
      uniforms.uTroca.value = 1; uniforms.uSoData.value = 1 - smoothstep(s, 0, 0.3);
      // quando a luz sobe, a caixa em volta escurece, e a tela continua acesa
      const confirma = (1 + 0.9 * Math.exp(-Math.max(s - 0.25, 0) * 5)) * (1 - 0.45 * smoothstep(s, 0.8, 1.7));
      uniforms.uOuro.value.set(lerp(pisca(t) * smoothstep(t, avisa, avisa + 0.3), confirma, smoothstep(s, 0, 0.3)), 0);
      const luz = { cor: OURO, miolos: [3.2, 2.3, 1.05], tamanho: lerp(1.6, 1.8, 1 - k), forca: 1.5 * smoothstep(s, 0.05, 0.35) };
      desenharLuz('doca', (atras) => 1 - subida(s - atras), camera, luz);
    }
  };
  return {
    grupo, pronta, carregarAsOutras, texturas: () => [...new Set([uniforms.tNuvem.value, titulo, ...Object.values(texturas).flat()])],
    // cena: uma de CENAS, ou nada. quando: { t, camera, u: andamento do plano, lado: de que lado o assunto fica, com um quadro no outro (1 = direita) } e os instantes que cada cena usa. sobe e toque: quando a luz sai do
    // telhado e quando volta a ele; inicio: o do plano; chegou: a mercadoria; liga: o celular do comprador toca; responde: ele atende; cobra: a Cobrança liga; atende: e ele responde; avisa: a data nova; sai: quando o dinheiro deixa o comprador; os outros, em planos.js
    atualizar(cena, quando = {}) {
      grupo.visible = Boolean(cena && texturas[CENAS[cena].imagem]);
      if (!grupo.visible) return;
      const { imagem } = CENAS[cena], { t, u, camera, lado = 0, mundo } = quando;
      respirar(cena, mundo);
      trocarImagem(imagem); uniforms.uHorizonte.value = HORIZONTE[imagem];
      uniforms.uColorida.value = Number(COLORIDAS.includes(imagem)); // nestas, a luz guarda as cores dela, em vez de três levas
      uniforms.uFechado.value = Number(DE_PERTO.includes(imagem)); // de perto, o fundo está fora de foco: sem as estrelas
      zonas.set(1, 1, 1, 1); uniforms.uFila.value.fill(1); uniforms.uDivisas.value.set(...(DIVISAS[imagem] || [2, 2, 2])); mostra.forEach((q) => q.set(0, 0, 0)); (TELAS[imagem] || []).forEach((m, n) => uniforms.uTela.value[n].set(...m));
      uniforms.uLado.value.set(...(camera.aspect < 1 ? [0, -Math.abs(lado)] : [lado, 0])); // em pé, o quadro fica em cima
      uniforms.uEscuro.value = 1; uniforms.uHora.value = 0; uniforms.uTitulo.value = 0; uniforms.uLevas.value.set(0, 0, 0); uniforms.uOuro.value.set(0, 0); uniforms.uTroca.value = 0; uniforms.uSoData.value = 0; uniforms.uVoz.value = 0; uniforms.uSobra.value = uniforms.uPapel.value = 1; uniforms.uVapor.value = 0; uniforms.uTempo.value = t % 600;
      (CHAMINES[imagem] || []).forEach((q, n) => uniforms.uChamines.value[n].set(...q));
      uniforms.uCorte.value.set(...corteDaPintura(cena, u, camera.aspect)); semLuz();
      FAZER[cena](quando);
    },
    descartar() {
      grupo.removeFromParent();
      luzes.forEach(({ halo, miolo, cauda }) => { cauda.descartar(); halo.material.dispose(); miolo.material.dispose(); }); malha.geometry.dispose(); malha.material.dispose();
      new Set([apagada, titulo, uniforms.tNuvem.value, ...Object.values(texturas).flat()]).forEach((x) => x?.dispose());
    }
  };
}
