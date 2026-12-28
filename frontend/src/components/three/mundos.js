// Os mundos. Em cada parada, o céu inteiro tem a cor do planeta, o nome da área fica atrás dele, gigante, e há nuvem ou poeira na frente e atrás. Nada disso entra na
// cena 3D: é pintado no último passo da imagem, onde as cores já são as da tela, em volta do que a cena desenhou (o alfa dela diz onde há planeta). Assim a cor sai
// igual à da tabela, as letras não serrilham, e o mundo inteiro custa um desenho por quadro
import * as THREE from 'three';
import { arquivo } from '../../lib/arquivo';

// titulo, alto, baixo e letra são também da interface. O resto é o ambiente: meio: por onde o degradê passa; luz e sombra das nuvens; halo: a claridade atrás do planeta;
// face: a longitude do corpo que olha para nós; sol: de onde a câmera olha, em graus a partir do Sol (lado, altura e inclinação da cabeça); tamanho: do planeta, 1 = 58% da
// altura da tela; acende: clareia os meios-tons dele; bancos de nuvem, dois atrás e dois na frente: [0 cúmulos ou 1 banco macio, base, altura, opacidade, começo,
// velocidade, quanto o mouse mexe, neblina]; lados: quanto cada banco sobe nas bordas da tela, para o meio virar um vale; vento: [atrás, na frente, velocidade, alongado];
// graos: [atrás, na frente, tamanho, alongado, para o lado, para cima]; ar: quanto a cor do céu entra na sombra do planeta e quanto a névoa cobre o pé dele; clarao: a luz que
// nasce [x, força, largura], na cor de brilho, no horizonte do corpo ou, sem ele, no lugar do planeta; estrelas: a força delas; corpo: o que está na tela, se não for a chave;
// aneis: se o corpo os tem; estica: quanto as nuvens se alongam no sentido do vento; brasa: a luz vem de dentro delas; chao: um chão em perspectiva, até o horizonte [qual:
// crateras ou celulas, altura do horizonte, tamanho, contraste, quanto corre, altura das serras].
// Medidas em meias alturas de tela
const banco = (tipo, base, altura, cobre, comeco, anda, mouse, neblina) => [tipo, base, altura, cobre, comeco, anda, mouse, neblina];
// Os quatro bancos de quase todos os mundos. tipos: o de cada um; vel: quanto as nuvens correm; comecos: em que ponto da faixa cada banco está
const vale = (tipos, vel, comecos, sobe = 0) => [banco(tipos[0], -0.98, 1.30, 0.85, comecos[0], vel, 0.02, 0.50), banco(tipos[1], -1.20, 1.25, 0.96, comecos[1], vel * 1.7, 0.035, 0.24),
  banco(tipos[2], -1.46 + sobe, 1.20, 1, comecos[2], vel * 3, 0.08, 0.05), banco(tipos[3], -2.02, 1.50, 1, comecos[3], vel * 4.5, 0.13, 0)];
export const MUNDOS = {
  Abertura: { // a Terra de noite ocupa a metade de baixo (./jornada): nuvem ali taparia as cidades
    titulo: ['A', 'TRAVESSIA'], alto: '#14224A', baixo: '#E8935A', letra: '#FFF1DC', meio: '#8E4F7C', luz: '#FFD9A8', sombra: '#5B4A7A', corpo: 'Earth', ar: [0.05, 0], halo: 0, clarao: [-0.35, 1, 1.35], estrelas: 0.9,
    bancos: [banco(1, -1.08, 1.05, 0, 0.35, 0.0016, 0.02, 0.35), banco(0, -1.22, 1.05, 0, 0.10, 0.0026, 0.035, 0.16), banco(1, -1.75, 1.25, 0.10, 0.58, 0.0050, 0.08, 0), banco(0, -2.25, 1.55, 0.16, 0.80, 0.0080, 0.13, 0)],
    vento: [0.10, 0.03, 0.004, 1.6], graos: [0, 0, 1, 1, 0.01, 0.004]
  },
  Sun: { // plasma: a luz vem de dentro, e o chão são os grãos da fotosfera
    titulo: ['SOL', 'FX'], alto: '#FFD98A', baixo: '#E08A1E', letra: '#7A3B00', meio: '#F9B94E', luz: '#FFF4CC', sombra: '#E4680F', halo: 0.70, ar: [0, 0], brasa: 1, estica: 1.5,
    chao: ['celulas', -0.62, 2.6, 0.9, 0.05, 0.02], bancos: [banco(1, -1.02, 1.35, 0.80, 0.42, 0.0060, 0.02, 0.45), banco(0, -1.20, 1.25, 0.90, 0.18, 0.0100, 0.035, 0.20), banco(1, 0, 1, 0, 0, 0, 0, 0), banco(1, 0, 1, 0, 0, 0, 0, 0)],
    lados: [0.45, 0.62, 0, 0], vento: [0.20, 0.10, 0.012, 1.3], graos: [0.35, 0.60, 0.7, 3, 0.04, 0.16]
  },
  Mercury: { // uma planície de poeira clara, rente, e quase nenhuma nuvem
    titulo: ['MERCÚRIO', 'COMERCIAL'], alto: '#D9CDBD', baixo: '#7C7168', letra: '#2B2622', luz: '#F6EEE2', sombra: '#665B52', face: 30, acende: 0.25, estica: 2.6,
    chao: ['crateras', -0.55, 7.0, 0.55, 0.012, 0.05], bancos: [banco(1, -0.95, 0.85, 0.55, 0.15, 0.0022, 0.02, 0.45), banco(1, 0, 1, 0, 0, 0, 0, 0), banco(1, -0.98, 0.62, 0.38, 0.72, 0.0050, 0.05, 0.30), banco(1, -1.40, 0.80, 0.45, 0.33, 0.0080, 0.10, 0.10)],
    lados: [0, 0, 0, 0], vento: [0.12, 0.10, 0.010, 2.2], graos: [0.20, 0.30, 0.8, 2.5, 0.08, 0.004]
  },
  Moon: { // chão de regolito com crateras. Sem ar, sem nuvem nenhuma
    titulo: ['LUA', 'CRÉDITO'], alto: '#C5CCDA', baixo: '#4A5468', letra: '#F2F4F8', meio: '#6E7A94', luz: '#F0F4FB', sombra: '#2C3446', face: 25, acende: 0.20, ar: [0.26, 0],
    chao: ['crateras', -0.52, 5.0, 1, 0.006, 0.10], bancos: [banco(1, 0, 1, 0, 0, 0, 0, 0), banco(1, 0, 1, 0, 0, 0, 0, 0), banco(1, 0, 1, 0, 0, 0, 0, 0), banco(1, 0, 1, 0, 0, 0, 0, 0)],
    vento: [0, 0, 0.003, 1.8], graos: [0.14, 0.22, 0.7, 1, 0.008, 0.006]
  },
  Titan: { // névoa laranja espessa, que engole metade da tela
    titulo: ['TITÃ', 'CONTRATO'], alto: '#F0B45A', baixo: '#7A3E10', letra: '#FFF1D8', meio: '#B8711F', luz: '#FFD894', sombra: '#8A4710', acende: 0.20, ar: [0.50, 0.75], estica: 2.0,
    bancos: [banco(1, -1.05, 1.80, 0.75, 0.05, 0.0020, 0.02, 0.62), banco(1, -1.20, 1.70, 0.70, 0.50, 0.0034, 0.035, 0.48), banco(1, -1.42, 1.45, 0.72, 0.80, 0.0060, 0.08, 0.34), banco(1, -1.75, 1.60, 0.85, 0.24, 0.0090, 0.13, 0.20)],
    lados: [0.10, 0.16, 0.22, 0.30], vento: [0.14, 0.26, 0.010, 2.4], graos: [0.10, 0.16, 1.2, 1, 0.02, 0.004]
  },
  Venus: {
    titulo: ['VÊNUS', 'LASTRO'], alto: '#F6E7C4', baixo: '#C79A55', letra: '#6E4A1B', luz: '#FFF9EA', sombra: '#B37A3C', sol: [80, 9, 16], acende: 0.55,
    bancos: vale([1, 0, 0, 0], 0.0024, [0.10, 0.55, 0.30, 0.18]), vento: [0.12, 0.05, 0.004, 1.5], graos: [0.10, 0.16, 1, 1, 0.012, 0.006]
  },
  Mars: {
    titulo: ['MARTE', 'CHECAGEM'], alto: '#EFB294', baixo: '#8E3B22', letra: '#FFF0E6', meio: '#BE6A48', luz: '#FFD9BC', sombra: '#7E331D', halo: 0.42, sol: [78, 9, 18], face: -35,
    bancos: vale([1, 0, 0, 0], 0.0052, [0.30, 0.62, 0.05, 0.44], 0.12), vento: [0.16, 0.12, 0.030, 1.0], graos: [0.28, 0.40, 1, 3.0, 0.20, 0.012]
  },
  Jupiter: { // faixas compridas, em alta velocidade
    titulo: ['JÚPITER', 'MESA'], alto: '#EBD8BC', baixo: '#8A5D3F', letra: '#4A2A18', luz: '#FFF3DF', sombra: '#8E5A39', face: -30, estica: 4.2,
    bancos: [banco(0, -0.92, 1.00, 0.85, 0.75, 0.0060, 0.02, 0.45), banco(0, -1.14, 1.00, 0.95, 0.22, 0.0110, 0.035, 0.22), banco(0, -1.30, 0.95, 1, 0.48, 0.0230, 0.08, 0.06), banco(0, -1.78, 1.25, 1, 0.92, 0.0380, 0.13, 0)],
    lados: [0, 0.04, 0.08, 0.10], vento: [0.42, 0.14, 0.060, 3.0], graos: [0.10, 0.18, 1, 14, 0.90, 0]
  },
  Saturn: { // o anel cruza a tela na frente das letras; embaixo, só bruma
    titulo: ['SATURNO', 'ENTREGA'], alto: '#F1E3BE', baixo: '#93784A', letra: '#4B3A1B', luz: '#FFF8E4', sombra: '#8F7140', tamanho: 1.06, sol: [62, 12, 17], aneis: true, estica: 2.4,
    bancos: [banco(1, -1.00, 1.10, 0.70, 0.20, 0.0024, 0.02, 0.55), banco(1, 0, 1, 0, 0, 0, 0, 0), banco(1, -1.72, 1.15, 0.80, 0.70, 0.0060, 0.08, 0.15), banco(1, -2.10, 1.35, 0.90, 0.55, 0.0090, 0.13, 0.05)],
    lados: [0.05, 0, 0.12, 0.16], vento: [0.18, 0.08, 0.012, 2.8], graos: [0.20, 0.42, 0.55, 1.5, 0.05, -0.012]
  },
  Uranus: { // bruma lisa, cor de menta: o mundo mais calmo
    titulo: ['URANO', 'MONITORAMENTO'], alto: '#CFEFEF', baixo: '#4B9AA5', letra: '#0E4650', luz: '#F6FFFF', sombra: '#5FA9B3', aneis: true, estica: 5.0,
    bancos: [banco(1, -0.95, 1.10, 0.70, 0.45, 0.0010, 0.02, 0.55), banco(1, -1.15, 1.10, 0.75, 0.15, 0.0016, 0.035, 0.40), banco(1, -1.42, 1.15, 0.85, 0.62, 0.0026, 0.08, 0.28), banco(1, -1.80, 1.30, 0.95, 0.02, 0.0040, 0.13, 0.15)],
    lados: [0.04, 0.06, 0.10, 0.14], vento: [0.08, 0.10, 0.005, 3.2], graos: [0.25, 0.32, 0.6, 1, 0.015, -0.02]
  },
  Neptune: {
    titulo: ['NETUNO', 'COBRANÇA'], alto: '#6FA3F2', baixo: '#0E2A78', letra: '#F1F6FF', meio: '#3462C4', luz: '#CFE2FF', sombra: '#122F7E', sol: [82, 8, 20], acende: 0.15, face: 78,
    bancos: vale([1, 1, 0, 0], 0.0080, [0.20, 0.66, 0.42, 0.80]), vento: [0.24, 0.12, 0.055, 1.6], graos: [0.30, 0.40, 0.8, 16, 0.75, -0.05]
  },
  Pluto: { // planície de gelo, rachada em células, e serras no fundo
    titulo: ['PLUTÃO', 'CONTROLADORIA'], alto: '#E6CFCB', baixo: '#6A5568', letra: '#FFF6F2', meio: '#9C7F90', luz: '#FFEFEA', sombra: '#594660', acende: 0.20, face: 55, estica: 2.6,
    chao: ['celulas', -0.54, 5.0, 0.7, 0.005, 0.13], bancos: [banco(1, -0.95, 0.80, 0.55, 0.88, 0.0012, 0.02, 0.50), banco(1, 0, 1, 0, 0, 0, 0, 0), banco(1, -0.98, 0.60, 0.32, 0.38, 0.0030, 0.05, 0.30), banco(1, 0, 1, 0, 0, 0, 0, 0)],
    lados: [0, 0, 0, 0], vento: [0.08, 0.08, 0.004, 2.2], graos: [0.40, 0.55, 0.9, 1, 0.015, -0.05]
  },
  Earth: { // um mar de nuvens brancas, com o azul nos vãos
    titulo: ['TERRA', 'ACADEMIA'], alto: '#A9D6F5', baixo: '#1F5FA8', letra: '#FFFFFF', meio: '#4F8FD0', luz: '#FFFFFF', sombra: '#3F74B4', acende: 0.20, face: -20, estica: 1.7,
    bancos: [banco(0, -0.88, 0.80, 0.95, 0.55, 0.0014, 0.02, 0.45), banco(0, -1.02, 0.85, 1, 0.34, 0.0024, 0.035, 0.24), banco(0, -1.22, 0.92, 1, 0.12, 0.0044, 0.08, 0.08), banco(0, -1.70, 1.15, 1, 0.70, 0.0070, 0.13, 0)],
    lados: [0.02, 0.04, 0.08, 0.10], vento: [0.12, 0.05, 0.006, 2.0], graos: [0.05, 0.08, 1, 1, 0.01, 0.006]
  },
  Fim: {
    titulo: ['AGORA É', 'COM VOCÊ'], alto: '#26397A', baixo: '#0D1433', letra: '#FFE9C4', luz: '#7F95D6', sombra: '#0F1838', brilho: '#FFE2B0', clarao: [0, 0.8, 0.34], estrelas: 1,
    bancos: [banco(1, -1.08, 1.05, 0.90, 0.62, 0.0014, 0.02, 0.35), banco(0, -1.22, 1.05, 0.96, 0.44, 0.0022, 0.035, 0.16), banco(0, -1.60, 1.25, 1, 0.26, 0.0040, 0.08, 0), banco(0, -2.10, 1.55, 1, 0.07, 0.0064, 0.13, 0)],
    lados: [0.10, 0.22, 0.42, 0.55], vento: [0.06, 0.03, 0.003, 1.8], graos: [0, 0, 1, 1, 0.01, 0.004]
  }
};
const rgb = (hex) => new THREE.Vector3(...[1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16) / 255)); // como está escrito, sem passar para luz linear
const claro = (hex) => { const { x, y, z } = rgb(hex); return 0.3 * x + 0.59 * y + 0.11 * z; };
const entre = (a, b, k) => `#${[1, 3, 5].map((n) => Math.round(THREE.MathUtils.lerp(parseInt(a.slice(n, n + 2), 16), parseInt(b.slice(n, n + 2), 16), k)).toString(16).padStart(2, '0')).join('')}`;
// O que um mundo não diz de si
export const ambienteDe = (chave) => {
  const m = MUNDOS[chave];
  return { meio: entre(m.baixo, m.alto, 0.5), brilho: m.luz, halo: 0.45, face: 0, sol: [80, 9, 16], tamanho: 1, acende: 0, ar: [0.34, 0.42], lados: [0.16, 0.22, 0.48, 0.66], clarao: [0, 0, 1], estrelas: 0, corpo: chave, estica: 1, brasa: 0, chao: null, ...m };
};

// ---------- o cartaz: onde ficam o planeta e as letras. texto: medidas das letras, em tamanhos de fonte da segunda linha (largura, alturas acima e abaixo da base)
const CAIXA_ALTA = 0.69, MENOR = 0.40, RAIO = 0.58, TOPO = 0.76, FUNDO = -0.24, FOLGA = 0.18; // a altura de uma maiúscula na Exo 2; o tamanho da linha 1; o planeta; até onde sobem as letras e desce o planeta; o preto em volta das letras, para a aura
export function cartaz(texto, aspecto, tamanho = 1) {
  const { smoothstep, lerp } = THREE.MathUtils, raio = tamanho * Math.min(RAIO, 0.80 * aspecto), cobre = CAIXA_ALTA * (aspecto < 1 ? 0.25 : lerp(0.25, 0.70, smoothstep(texto.largura, 1.5, 5))); // num nome curto, ou em pé, o planeta tamparia tudo: cobre menos
  const fonte = Math.min((aspecto < 1 ? 1.80 : 1.68) * aspecto / texto.largura, (TOPO - FUNDO - raio) / (texto.sobe - cobre)), altura = texto.sobe * fonte;
  const y = Math.min(TOPO - raio - altura + cobre * fonte, 0.02), base = y + raio - cobre * fonte, folga = FOLGA * fonte;
  return { planeta: { x: 0, y, raio }, letras: { x: 0, y: base + (altura - texto.desce * fonte) / 2, meiaLargura: (texto.largura * fonte) / 2 + folga, meiaAltura: (altura + texto.desce * fonte) / 2 + folga }, base, fonte };
}
// Desenha as duas linhas, em branco sobre preto, e devolve as medidas que o cartaz usa
const LADO = 2048, MAIOR = 640; // em pontos: a largura da textura e, nos nomes curtos, o tamanho da fonte
function escrever(tela, [menor, maior]) {
  const ctx = tela.getContext('2d'), por = (tamanho) => { ctx.font = `900 ${tamanho}px 'Exo 2', 'Arial Black', Arial, sans-serif`; ctx.letterSpacing = `${-0.02 * tamanho}px`; };
  const medir = (linha) => { por(200); const m = ctx.measureText(linha); return { largura: m.width / 200, sobe: m.actualBoundingBoxAscent / 200, desce: Math.max(m.actualBoundingBoxDescent / 200, 0) }; };
  const a = medir(menor), b = medir(maior), largura = Math.max(b.largura, a.largura * MENOR), vao = 0.15 + a.desce * MENOR, sobe = b.sobe + vao + a.sobe * MENOR, px = Math.min(LADO / (largura + FOLGA * 2), MAIOR);
  tela.width = Math.ceil((largura + FOLGA * 2) * px); tela.height = Math.ceil((sobe + b.desce + FOLGA * 2) * px);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, tela.width, tela.height); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  por(px); ctx.fillText(maior, tela.width / 2, (FOLGA + sobe) * px);
  por(px * MENOR); ctx.fillText(menor, tela.width / 2, (FOLGA + a.sobe * MENOR) * px);
  return { largura, sobe, desce: b.desce };
}

// A câmera do cartaz: o planeta no lugar e no tamanho dele, com o Sol no lado pedido. centro e raio: do corpo, na cena. lado, altura: desvio em graus (a deriva e o mouse)
const LENTE = 30, { degToRad } = THREE.MathUtils, CIMA = new THREE.Vector3(0, 1, 0);
export function olharDoMundo(chave, planeta, { centro, raio, lado = 0, altura = 0 }) {
  const [lon, lat, inclina] = ambienteDe(chave).sol, a = degToRad(lon + lado), b = degToRad(lat + altura), meia = Math.tan(degToRad(LENTE / 2));
  const aoSol = centro.clone().negate().normalize(), leste = CIMA.clone().cross(aoSol).normalize();
  const dir = aoSol.multiplyScalar(Math.cos(a) * Math.cos(b)).addScaledVector(leste, Math.sin(a) * Math.cos(b)).addScaledVector(CIMA, Math.sin(b));
  const pos = centro.clone().addScaledVector(dir, raio / Math.sin(Math.atan(planeta.raio * meia))), giro = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, centro, CIMA));
  const vira = (x, y, z, ang) => giro.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(x, y, z), ang));
  vira(0, 0, 1, degToRad(inclina)); vira(1, 0, 0, -Math.atan(planeta.y * meia)); vira(0, 1, 0, Math.atan(planeta.x * meia));
  return { pos, giro, fov: LENTE };
}

const PINTURA = `
  uniform float uForca, uInunda, uLetreiro, uAspecto, uRelogio, uHalo, uBorda, uEstrelas, uAcende; uniform vec2 uOlho, uSopro; uniform vec3 uPlaneta, uSol, uAlto, uMeio, uBaixo, uLetra, uAura, uLuz, uSombra, uBrilho, uCheia;
  uniform float uBorrao, uMeia, uEscala, uPonto, uAneis, uEstica, uBrasa; uniform vec4 uChao; uniform vec2 uSerra; uniform sampler2D tChao; uniform vec2 uFoco, uAr; uniform vec4 uCorpo, uCaixa, uVento, uGraos, uClarao, uLados, uBancos[8]; uniform sampler2D tNuvens, tFiapos, tGraos, tLetras;
  // quanto o chão das nuvens sobe em x, e a inclinação dele ali
  vec2 ladeira(float x, float lado) { float t = clamp((abs(x) - 0.30) / 1.45, 0.0, 1.0); return lado * vec2(t * t * (3.0 - 2.0 * t), sign(x) * 6.0 * t * (1.0 - t) / 1.45); }
  // uma faixa de nuvem por cima do que já está pintado, dobrada pela ladeira. A textura tem quatro andares: a luz dos dois tipos e, embaixo, a forma deles
  vec3 comBanco(vec3 c, vec3 ceu, vec2 p, vec4 a, vec4 b, float lado, float sobe) {
    if (a.w <= 0.0) return c;
    vec2 q = p + uOlho * vec2(b.z, b.z * 0.5) - vec2(0.0, a.y + a.z * 0.5 + sobe), m = ladeira(q.x, lado); q.x += clamp(q.y - m.x, -0.35, 0.35) * m.y / (1.0 + m.y * m.y); m = ladeira(q.x, lado);
    float u = q.x / (a.z * 4.0 * uEstica) + b.x + uRelogio * b.y, v = clamp((q.y - m.x) * sqrt(1.0 + m.y * m.y) / a.z + 0.5, 0.006, 0.994);
    float luz = texture2D(tNuvens, vec2(u, (3.0 - a.x + v) * 0.25)).r, forma = texture2D(tNuvens, vec2(u, (1.0 - a.x + v) * 0.25)).r;
    luz = mix(luz * luz * (3.0 - 2.0 * luz), 1.0 - luz * luz, uBrasa);
    return mix(c, mix(mix(uSombra, uLuz, luz), ceu, b.w), forma * a.w);
  }
  // o quanto p está abaixo de uma serra: o perfil dela é uma linha da textura de fiapos
  float sobSerra(vec2 p, float base, float alta, float fase) { return base - 0.02 * p.x * p.x + (texture2D(tFiapos, vec2(p.x * 0.055 + fase, fase * 1.7)).r - 0.46) * alta - p.y; }
  // um chão em perspectiva até o horizonte; longe, a textura some na névoa
  vec3 comChao(vec3 c, vec3 ceu, vec2 p) {
    p += uOlho * vec2(0.06, 0.02); float desce = sobSerra(p, uChao.x, uSerra.x, 0.21), perto = max(desce, 0.0), longe = 1.0 / (perto + 0.03); vec2 u = vec2(p.x * longe, 1.4 * longe + uRelogio * uSerra.y) / uChao.y;
    float luz = 0.5 + ((texture2D(tChao, u).r - 0.5) + (texture2D(tChao, u * 0.37 + 0.4).r - 0.5) * 0.8) * uChao.z;
    return mix(c, mix(mix(uSombra, uLuz, clamp(luz, 0.0, 1.0)), ceu, 0.8 * exp(-perto * 7.0)), smoothstep(0.0, 2.0 * uPonto, desce) * uChao.w);
  }
  float fio(vec2 p, float escala, float anda, float fase, float macio) { return texture2D(tFiapos, vec2(p.x * 0.30 * escala / uVento.w + uRelogio * uVento.z * anda + fase, p.y * 0.62 * escala + fase * 1.7), macio).r; }
  // grãos soltos no ar: a mesma textura de pontos, esticada no sentido do sopro
  float grao(vec2 p, float escala, float anda, float fase) {
    vec2 s = normalize(uSopro), q = p - uSopro * uRelogio * anda; q = vec2(dot(q, s) / uGraos.w, dot(q, vec2(-s.y, s.x))) * escala / uGraos.z; return texture2D(tGraos, q + fase).r;
  }
  vec3 somar(vec3 c, vec3 luz, float k) { return c + (1.0 - c) * luz * k; } // o que passa na frente só clareia: nunca suja uma letra
  vec3 pintar(vec3 cena, float cobre) {
    vec2 n = vUv * 2.0 - 1.0, p = vec2(n.x * uAspecto, n.y), d = p - uPlaneta.xy; float ha = step(0.01, uPlaneta.z), R = mix(0.5, uPlaneta.z, ha), v = vUv.y;
    // o planeta, medido na esfera de verdade: r é o quanto a linha do olhar passa do centro dela, em raios (1 na beira); acima, a distância até a beira, em meias telas; para, de que lado do disco
    vec3 olhar = normalize(vec3(p * uMeia, -1.0)); float aoCentro = dot(uCorpo.xyz, olhar); vec3 fora = olhar * aoCentro - uCorpo.xyz; float r = length(fora) / uCorpo.w, acima = (r - 1.0) * uEscala; vec3 para = fora / max(length(fora), 1e-5);
    vec3 c = uBaixo * (1.0 - v) * (1.0 - v) + uMeio * 2.0 * v * (1.0 - v) + uAlto * v * v;
    if (uEstrelas > 0.0) { vec2 e = mat2(0.79, 0.61, -0.61, 0.79) * p; float g = texture2D(tGraos, e * 0.83).r * smoothstep(0.40, 0.56, texture2D(tFiapos, e.yx * 0.21, 3.0).r); c = somar(c, vec3(1.0), uEstrelas * g * g * smoothstep(0.45, 0.95, v)); }
    // a luz que nasce: uma faixa colada no horizonte e o clarão
    vec2 aoClarao = vec2(p.x - uClarao.x, mix(p.y - uClarao.y, acima, ha)); float clarao = uClarao.z * exp(-dot(aoClarao, aoClarao) * 1.4), nascente = uClarao.z * exp(-aoClarao.y * aoClarao.y * 60.0 - aoClarao.x * aoClarao.x / (uClarao.w * uClarao.w));
    c = mix(c, uBrilho, clamp(0.80 * nascente + 0.50 * clarao, 0.0, 1.0));
    vec2 s = d / R - uSol.xy * 0.85; c = mix(c, uLuz, ha * uHalo * exp(-dot(s, s) * 0.34)); // a claridade vem do lado em que está o Sol
    float f = fio(p + uOlho * 0.01, 1.0, 1.0, 0.0, 0.0) * 0.6 + fio(p + uOlho * 0.015, 2.3, 1.7, 0.37, 0.0) * 0.4;
    c = mix(c, uLuz, uVento.x * smoothstep(0.50, 0.78, f)); c = mix(c, uSombra, uVento.x * 0.5 * (1.0 - smoothstep(0.22, 0.46, f)));
    vec3 ceu = c;
    c = comBanco(c, ceu, p, uBancos[0], uBancos[1], uLados.x, 0.0); if (uChao.w > 0.0) c = mix(c, mix(mix(uSombra, uLuz, 0.55), ceu, 0.62), smoothstep(0.0, 3.0 * uPonto, sobSerra(p + uOlho * vec2(0.02, 0.006), uChao.x + 0.10, uSerra.x * 1.7, 0.63)));
    // as letras: no ar, atrás do planeta. Em volta delas, uma aura as separa do céu; o pé se perde um pouco na névoa, e o planeta deixa uma sombra leve
    vec2 q = (p + uOlho * 0.014 - uCaixa.xy) / uCaixa.zw * 0.5 + 0.5, dentro = step(abs(q - 0.5), vec2(0.5));
    float letra = texture2D(tLetras, q).r * dentro.x * dentro.y * uLetreiro, perto = ha * (1.0 - smoothstep(0.96, 1.50, length(d + uSol.xy * 0.09 * R) / R));
    c = mix(c, uAura, 0.42 * uLetreiro * texture2D(tLetras, q + vec2(0.0, 0.02), uBorrao).r * dentro.x * dentro.y);
    c = mix(c, mix(uLetra, ceu, 0.03 + 0.12 * (1.0 - q.y)) * (1.0 - 0.12 * perto), letra);
    c = comBanco(c, ceu, p, uBancos[2], uBancos[3], uLados.y, 0.0);
    c = somar(c, uLuz, uGraos.x * grao(p + uOlho * 0.03, 0.55, 0.6, 0.13) * (1.0 - letra));
    // o planeta: o céu entra na sombra dele, a beira do lado do Sol acende, a outra se perde no ar, e o pé entra na névoa. No próprio Sol, a beira acende em toda a volta
    float z = sqrt(max(1.0 - r * r, 0.0)), rente = (1.0 - z) * (1.0 - smoothstep(1.0, 1.06, r)), dia = dot(para * r - olhar * z, uSol), lado = max(smoothstep(-0.30, 0.90, dot(para, uSol)), step(0.999, uSol.z)), noDisco = step(r, 1.06);
    c = mix(c, uLuz, ha * lado * (0.60 * exp(-max(acima, 0.0) * 50.0) + 0.18 * exp(-max(acima, 0.0) * 8.5)));
    if (ha > 0.0) {
      cena = mix(cena, 1.0 - (1.0 - cena) * (1.0 - cena), uAcende);
      cena = somar(cena, mix(uBaixo, uAlto, clamp(0.5 + 0.6 * para.y * r, 0.0, 1.0)), uAr.x * (1.0 - smoothstep(-0.25, 0.65, dia)) * noDisco);
      cena = mix(cena, ceu, uAr.x * rente * rente * (1.0 - lado)); cena = mix(cena, uLuz, 0.70 * lado * smoothstep(0.58, 0.98, rente));
      cena = mix(cena, mix(uSombra, uLuz, 0.5), uAr.y * smoothstep(0.45, 1.05, -para.y * r) * noDisco);
      // a beira do disco também é conta: um ponto e meio de passagem, lisa mesmo sem suavização. Fora do disco, da cena só ficam os anéis
      cobre = mix((1.0 - smoothstep(-1.5 * uPonto, 0.0, acima)) * min(cobre * 2.0, 1.0), cobre, uAneis);
    }
    c = mix(c, cena, cobre); if (uChao.w > 0.0) c = comChao(c, ceu, p);
    c = comBanco(c, ceu, p, uBancos[4], uBancos[5], uLados.z, uInunda * 2.1); c = comBanco(c, ceu, p, uBancos[6], uBancos[7], uLados.w, uInunda * 2.7);
    c = somar(c, uBrilho, 0.28 * clarao);
    c = somar(c, uLuz, uVento.y * smoothstep(0.38, 0.80, fio(p + uOlho * 0.09, 0.35, 2.6, 0.71, 3.5))); // na frente de tudo, só névoa larga
    c = somar(c, uLuz, uGraos.y * max(grao(p + uOlho * 0.10, 0.34, 1.3, 0.52), grao(p + uOlho * 0.16, 0.19, 2.1, 0.81)) * (1.0 - letra));
    c = mix(c, uBaixo * 0.42, uBorda * smoothstep(0.62, 1.42, length(n * vec2(1.04, 0.80)))); // a borda mais escura
    if (uInunda > 0.0) { // a passagem: as nuvens sobem, riscos saem do planeta e a cor do mundo cobre tudo. O -10 fica com a textura inteira: na emenda da volta, a placa escolheria a miniatura
      vec2 a = p - uFoco; float longe = length(a) + 0.02, volta = atan(a.y, a.x) / 6.2832, fundo = log(longe);
      float riscos = texture2D(tFiapos, vec2(fundo * 0.15 - uRelogio * 0.8, volta * 3.0), -10.0).r * 0.5 + texture2D(tFiapos, vec2(fundo * 0.28 - uRelogio * 1.5, volta * 8.0 + 0.3), -10.0).r * 0.5;
      c = mix(c, uCheia, smoothstep(0.08, 0.90, uInunda)); c = mix(c, uLuz, smoothstep(0.50, 0.74, riscos) * smoothstep(0.05, 0.75, longe) * 3.4 * uInunda * (1.0 - uInunda));
    }
    return c;
  }
void main() {`;

// Pontos macios soltos num ladrilho: poeira, neve, gelo ou riscos, conforme a textura é esticada
function texturaDeGraos(lado = 256, quantos = 90) {
  const dados = new Uint8Array(lado * lado);
  let semente = 7;
  const acaso = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647; };
  for (let n = 0; n < quantos; n += 1) {
    const x = acaso() * lado, y = acaso() * lado, raio = 0.7 + 1.7 * acaso() ** 3, forca = 70 + 185 * acaso() ** 2;
    for (let j = -8; j <= 8; j += 1) for (let i = -8; i <= 8; i += 1) {
      const px = Math.floor(x) + i, py = Math.floor(y) + j, onde = ((py + lado) % lado) * lado + ((px + lado) % lado);
      dados[onde] = Math.min(255, dados[onde] + forca * Math.exp(-((px - x) ** 2 + (py - y) ** 2) / (2 * raio * raio)));
    }
  }
  const t = new THREE.DataTexture(dados, lado, lado, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

// saida: o último passe da cena, já com o filtro (comFiltro, em acabamento.js). corpoDe(chave) -> { objeto, raio } do corpo na cena, para a pintura saber onde ele está
export function criarMundo({ saida, camera, renderer, corpoDe }) {
  const vec = (n) => Array.from({ length: n }, () => new THREE.Vector4()), u = {
    uForca: 0, uInunda: 0, uLetreiro: 1, uAspecto: 1, uRelogio: 0, uHalo: 0, uBorda: 0, uEstrelas: 0, uAcende: 0, uOlho: new THREE.Vector2(), uSopro: new THREE.Vector2(0.01, 0), uBorrao: 4.5, uMeia: 1, uEscala: 1, uPonto: 0.002, uAneis: 0, uEstica: 1, uBrasa: 0, uChao: new THREE.Vector4(), uSerra: new THREE.Vector2(), tChao: null, uFoco: new THREE.Vector2(), uAr: new THREE.Vector2(), uCorpo: new THREE.Vector4(0, -99, -99, 1), uPlaneta: new THREE.Vector3(), uSol: new THREE.Vector3(0, 0, 1),
    uAlto: rgb('#000000'), uMeio: rgb('#000000'), uAura: rgb('#000000'), uBaixo: rgb('#000000'), uLetra: rgb('#ffffff'), uLuz: rgb('#ffffff'), uSombra: rgb('#000000'), uBrilho: rgb('#000000'), uCheia: rgb('#000000'),
    uCaixa: new THREE.Vector4(0, 0, 1, 1), uVento: new THREE.Vector4(0, 0, 0, 1), uGraos: new THREE.Vector4(0, 0, 1, 1), uClarao: new THREE.Vector4(0, 0, 0, 1), uLados: new THREE.Vector4(), uBancos: vec(8), tNuvens: null, tFiapos: null, tGraos: null, tLetras: null
  };
  Object.keys(u).forEach((nome) => { u[nome] = { value: u[nome] }; });
  Object.assign(saida.uniforms, u);
  const { material } = saida;
  // A cena traz a cor já multiplicada pelo alfa: para o tratamento, a cor inteira
  material.fragmentShader = material.fragmentShader.replace('void main() {', PINTURA)
    .replace('gl_FragColor = texture2D( tDiffuse, vUv );', 'gl_FragColor = texture2D( tDiffuse, vUv );\n if (uForca > 0.0) gl_FragColor.rgb /= clamp(gl_FragColor.a, 0.004, 1.0);')
    .replace(/\}\s*$/, 'if (uForca > 0.0) { float cobre = clamp(gl_FragColor.a, 0.0, 1.0); gl_FragColor = vec4(mix(gl_FragColor.rgb * cobre, pintar(gl_FragColor.rgb, cobre), uForca), 1.0); }\n}');

  const tela = document.createElement('canvas'), centro = new THREE.Vector3(), mouse = new THREE.Vector2(), cheia = rgb('#000000'), olhos = new THREE.Vector3(), tamanho = new THREE.Vector2();
  let chave = null, daCheia = null, texto = null, pose = null, pronta = null, fim = false;
  const letras = new THREE.CanvasTexture(tela); letras.format = THREE.RedFormat; letras.anisotropy = 4;
  const arrumar = () => { // o cartaz depende da tela: em pé, o planeta e as letras diminuem
    u.uAspecto.value = camera.aspect; if (!texto) return;
    pose = cartaz(texto, camera.aspect, ambienteDe(chave).tamanho); const { x, y, meiaLargura, meiaAltura } = pose.letras; u.uCaixa.value.set(x, y, meiaLargura, meiaAltura); u.uClarao.value.y = pose.planeta.y;
  };
  const compor = () => { if (!chave) return; letras.dispose(); texto = escrever(tela, MUNDOS[chave].titulo); letras.needsUpdate = true; u.tLetras.value = letras; arrumar(); };
  const encher = (qual) => { if (!qual || qual === daCheia) return; daCheia = qual; const m = ambienteDe(qual); cheia.copy(rgb(entre(m.alto, m.luz, 0.35))); if (u.uInunda.value < 0.12) u.uCheia.value.copy(cheia); }; // com a tela já coberta, uma cor vira a outra em vez de saltar
  // O chão só aparece quando a textura dele chega; as duas vêm logo depois das nuvens
  const chaos = {}, pisar = () => { const [qual, horizonte, tamanhoDele, contraste, corre, serra] = (chave && ambienteDe(chave).chao) || []; u.tChao.value = chaos[qual] || null; u.uChao.value.set(horizonte || 0, tamanhoDele || 1, contraste || 0, chaos[qual] ? 1 : 0); u.uSerra.value.set(serra || 0, corre || 0); };
  // As nuvens e a fonte só vêm quando o primeiro mundo é pedido
  const carregar = async () => {
    const foto = async (nome, emTudo) => {
      const x = await new THREE.TextureLoader().loadAsync(arquivo(`/textures/alta/${nome}.webp`)); if (fim) { x.dispose(); return null; }
      x.format = THREE.RedFormat; x.wrapS = THREE.RepeatWrapping; if (emTudo) { x.wrapT = THREE.RepeatWrapping; x.anisotropy = emTudo; } else { x.generateMipmaps = false; x.minFilter = THREE.LinearFilter; } // as nuvens são andares: a miniatura misturaria um com o outro
      return x;
    };
    u.tGraos.value = texturaDeGraos();
    await Promise.all([foto('nuvens').then((x) => { u.tNuvens.value = x; }), foto('fiapos', 1).then((x) => { u.tFiapos.value = x; }), document.fonts?.load("900 100px 'Exo 2'", 'AÇÃOÉ').then(() => { if (!fim) compor(); })]);
    await Promise.all(['crateras', 'celulas'].map((qual) => foto(`chao_${qual}`, 8).then((x) => { if (x) { chaos[qual] = x; pisar(); } })));
  };
  return {
    // Troca de mundo na hora. A passagem é de quem chama: inundar(1, o seguinte), vestir(o seguinte), inundar(0)
    vestir(qual) {
      if (!MUNDOS[qual]) return;
      const m = ambienteDe(qual); chave = qual;
      [['uAlto', m.alto], ['uMeio', m.meio], ['uBaixo', m.baixo], ['uLetra', m.letra], ['uAura', claro(m.letra) > 0.5 ? m.sombra : m.luz], ['uLuz', m.luz], ['uSombra', m.sombra], ['uBrilho', m.brilho]].forEach(([nome, hex]) => u[nome].value.copy(rgb(hex)));
      encher(qual);
      m.bancos.forEach((b, n) => { u.uBancos.value[n * 2].set(...b.slice(0, 4)); u.uBancos.value[n * 2 + 1].set(...b.slice(4)); });
      u.uHalo.value = m.halo; u.uBorda.value = 0.52 - 0.42 * claro(m.meio); u.uEstrelas.value = m.estrelas; u.uAcende.value = m.acende; u.uAneis.value = m.aneis ? 1 : 0; u.uEstica.value = m.estica; u.uBrasa.value = m.brasa; pisar(); u.uClarao.value.set(m.clarao[0], u.uClarao.value.y, m.clarao[1], m.clarao[2]); u.uAr.value.set(...m.ar); u.uLados.value.set(...m.lados);
      u.uVento.value.set(...m.vento); u.uGraos.value.set(...m.graos.slice(0, 4)); u.uSopro.value.set(...m.graos.slice(4));
      compor(); pronta ??= carregar().catch((erro) => console.warn('[mundos]', erro?.message || erro));
    },
    forca(k) { u.uForca.value = k; }, // quanto o mundo aparece no lugar do céu preto. Com 0, nem a conta é feita
    inundar(k, seguinte) { u.uInunda.value = k; encher(MUNDOS[seguinte] ? seguinte : chave); }, // a cor que cobre tudo é a do mundo que vem
    letreiro(k) { u.uLetreiro.value = k; },
    mexer(x, y) { mouse.set(x, y); },
    ligado: () => u.uForca.value > 0,
    inteiro: () => u.uForca.value >= 1,
    pronta: () => pronta,
    pose: () => pose, // onde o cartaz quer o planeta: para olharDoMundo
    olho: () => u.uOlho.value, // o mouse, já amaciado
    atualizar(delta) {
      if (!u.uForca.value || !chave) return;
      camera.updateMatrixWorld();
      u.uRelogio.value += delta; u.uOlho.value.lerp(mouse, 1 - Math.exp(-delta * 3)); u.uCheia.value.lerp(cheia, 1 - Math.exp(-delta * 9));
      if (u.uAspecto.value !== camera.aspect) arrumar();
      const corpo = corpoDe(ambienteDe(chave).corpo), visto = corpo?.objeto.visible && corpo.objeto.getWorldPosition(centro), longe = visto ? centro.distanceTo(camera.position) : 0, meia = Math.tan(degToRad(camera.fov / 2));
      u.uMeia.value = meia; u.uPonto.value = 2 / renderer.getDrawingBufferSize(tamanho).y; u.uBorrao.value = 4.6 - Math.log2(tela.width * u.uPonto.value / (2 * u.uCaixa.value.z)); // a aura tem o mesmo tamanho em qualquer tela
      u.uFoco.value.set(0, 0);
      if (!visto || longe <= corpo.raio || olhos.copy(centro).applyMatrix4(camera.matrixWorldInverse).z >= 0) { u.uPlaneta.value.z = 0; return; }
      const aoSol = u.uSol.value.set(0, 0, 0).applyMatrix4(camera.matrixWorldInverse).sub(olhos); // o Sol é o centro da cena: a direção dele, vista do planeta, já no olhar da câmera
      if (aoSol.length() < corpo.raio) aoSol.set(0, 0, 1); aoSol.normalize(); // no próprio Sol, tudo é dia
      const escala = 1 / (meia * Math.sqrt((longe / corpo.raio) ** 2 - 1)); // um raio do corpo, em meias telas
      u.uCorpo.value.set(olhos.x, olhos.y, olhos.z, corpo.raio); u.uEscala.value = escala; centro.project(camera); u.uPlaneta.value.set(centro.x * camera.aspect, centro.y, escala);
      if (Math.abs(centro.y) < 1) u.uFoco.value.set(u.uPlaneta.value.x, u.uPlaneta.value.y);
    },
    descartar() { fim = true; [letras, u.tNuvens.value, u.tFiapos.value, u.tGraos.value, ...Object.values(chaos)].forEach((t) => t?.dispose()); }
  };
}
