// Os mundos. Em cada parada, o céu inteiro tem a cor do planeta, o nome da área fica atrás dele, gigante, e há nuvem ou poeira na frente e atrás. Nada disso entra na
// cena 3D: é pintado no último passo da imagem, onde as cores já são as da tela, em volta do que a cena desenhou (o alfa dela diz onde há planeta). Assim a cor sai
// igual à da tabela, as letras não serrilham, e o mundo inteiro custa um desenho por quadro
import * as THREE from 'three';
import { arquivo } from '../../lib/arquivo';

// titulo, alto, baixo e letra são também da interface. O resto é o ambiente: luz e sombra das nuvens; halo: a claridade atrás do planeta; sol: de onde a câmera olha, em
// graus a partir do Sol (lado, altura e inclinação da cabeça); bancos de nuvem, dois atrás e dois na frente: [0 cúmulos ou 1 banco macio, base, altura, opacidade,
// começo, velocidade, quanto o mouse mexe, neblina]; vento: [atrás, na frente, velocidade, alongado]; graos: [atrás, na frente, tamanho, alongado, para o lado, para cima].
// Medidas em meias alturas de tela
export const MUNDOS = {
  Abertura: { titulo: ['A', 'TRAVESSIA'], alto: '#14224A', baixo: '#E8935A', letra: '#FFF1DC' },
  Sun: { titulo: ['SOL', 'FX'], alto: '#FFD98A', baixo: '#E08A1E', letra: '#7A3B00' },
  Mercury: { titulo: ['MERCÚRIO', 'COMERCIAL'], alto: '#D9CDBD', baixo: '#7C7168', letra: '#2B2622' },
  Moon: { titulo: ['LUA', 'CRÉDITO'], alto: '#C5CCDA', baixo: '#4A5468', letra: '#F2F4F8' },
  Titan: { titulo: ['TITÃ', 'CONTRATO'], alto: '#F0B45A', baixo: '#7A3E10', letra: '#FFF1D8' },
  Venus: {
    titulo: ['VÊNUS', 'LASTRO'], alto: '#F6E7C4', baixo: '#C79A55', letra: '#6E4A1B', luz: '#FFF9EA', sombra: '#C8965A', halo: 0.55, sol: [98, 9, 16],
    bancos: [[0, -0.62, 1.30, 0.95, 0.10, 0.0022, 0.02, 0.45], [1, -1.02, 1.25, 1, 0.55, 0.0036, 0.035, 0.18], [0, -1.42, 1.45, 1, 0.71, 0.0075, 0.08, 0.02], [1, -1.98, 1.55, 1, 0.18, 0.0120, 0.13, 0]],
    vento: [0.16, 0.05, 0.004, 1.5], graos: [0.10, 0.22, 1, 1, 0.012, 0.006]
  },
  Mars: {
    titulo: ['MARTE', 'CHECAGEM'], alto: '#EFB294', baixo: '#8E3B22', letra: '#FFF0E6', luz: '#FFD9BC', sombra: '#9A4327', halo: 0.60, sol: [100, 9, 18],
    bancos: [[1, -0.98, 1.45, 0.75, 0.30, 0.0060, 0.02, 0.55], [0, -1.12, 1.30, 0.85, 0.62, 0.0100, 0.035, 0.30], [1, -1.62, 1.40, 0.92, 0.05, 0.0200, 0.08, 0.10], [0, -1.92, 1.50, 1, 0.44, 0.0320, 0.13, 0.04]],
    vento: [0.42, 0.26, 0.030, 1.0], graos: [0.35, 0.60, 1, 3.0, 0.20, 0.012]
  },
  Jupiter: { titulo: ['JÚPITER', 'MESA'], alto: '#EBD8BC', baixo: '#8A5D3F', letra: '#4A2A18' },
  Saturn: { titulo: ['SATURNO', 'ENTREGA'], alto: '#F1E3BE', baixo: '#93784A', letra: '#4B3A1B' },
  Uranus: { titulo: ['URANO', 'MONITORAMENTO'], alto: '#CFEFEF', baixo: '#4B9AA5', letra: '#0E4650' },
  Neptune: {
    titulo: ['NETUNO', 'COBRANÇA'], alto: '#6FA3F2', baixo: '#0E2A78', letra: '#F1F6FF', luz: '#CFE2FF', sombra: '#16388F', halo: 0.62, sol: [102, 8, 20],
    bancos: [[1, -1.10, 1.30, 0.55, 0.20, 0.0080, 0.02, 0.60], [1, -1.30, 1.20, 0.70, 0.66, 0.0140, 0.035, 0.35], [1, -1.78, 1.35, 0.85, 0.42, 0.0300, 0.08, 0.15], [0, -2.10, 1.50, 0.95, 0.80, 0.0450, 0.13, 0.05]],
    vento: [0.55, 0.30, 0.055, 1.6], graos: [0.45, 0.75, 0.8, 16, 0.75, -0.05]
  },
  Pluto: { titulo: ['PLUTÃO', 'CONTROLADORIA'], alto: '#E6CFCB', baixo: '#6A5568', letra: '#FFF6F2' },
  Earth: { titulo: ['TERRA', 'ACADEMIA'], alto: '#A9D6F5', baixo: '#1F5FA8', letra: '#FFFFFF' },
  Fim: { titulo: ['AGORA É', 'COM VOCÊ'], alto: '#26397A', baixo: '#0D1433', letra: '#FFE9C4' }
};
const rgb = (hex) => new THREE.Vector3(...[1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16) / 255)); // como está escrito, sem passar para luz linear
const entre = (a, b, k) => `#${[1, 3, 5].map((n) => Math.round(THREE.MathUtils.lerp(parseInt(a.slice(n, n + 2), 16), parseInt(b.slice(n, n + 2), 16), k)).toString(16).padStart(2, '0')).join('')}`;
// O mundo que ainda não tem ambiente próprio: nuvens baixas, na cor dele
const ambienteDe = (m) => ({
  luz: entre(m.alto, '#ffffff', 0.55), sombra: entre(m.baixo, m.alto, 0.22), halo: 0.5, sol: [100, 9, 16],
  bancos: [[1, -1.02, 1.35, 0.80, 0.22, 0.0030, 0.02, 0.50], [0, -1.18, 1.25, 0.90, 0.64, 0.0050, 0.035, 0.25], [1, -1.70, 1.40, 0.95, 0.10, 0.0100, 0.08, 0.08], [0, -2.02, 1.50, 1, 0.48, 0.0160, 0.13, 0.02]],
  vento: [0.20, 0.08, 0.008, 1.4], graos: [0.20, 0.35, 1, 1, 0.03, 0.01], ...m
});

// ---------- o cartaz: onde ficam o planeta e as letras. texto: medidas das letras, em tamanhos de fonte da segunda linha (largura, alturas acima e abaixo da base)
const CAIXA_ALTA = 0.69, MENOR = 0.40, COBRE = 0.80; // a altura de uma maiúscula na Exo 2; o tamanho da linha 1; quanto da altura das letras o topo do planeta cobre
export function cartaz(texto, aspecto) {
  const raio = Math.min(0.48, 0.80 * aspecto), fonte = Math.min((aspecto < 1 ? 1.84 : 1.72) * aspecto / texto.largura, 0.52 / CAIXA_ALTA), altura = texto.sobe * fonte;
  const y = THREE.MathUtils.clamp(0.76 - raio + COBRE * CAIXA_ALTA * fonte - altura, -0.24, 0.02), base = y + raio - COBRE * CAIXA_ALTA * fonte;
  return { planeta: { x: 0, y, raio }, letras: { x: 0, y: base + (altura - texto.desce * fonte) / 2, meiaLargura: (texto.largura * fonte) / 2, meiaAltura: (altura + texto.desce * fonte) / 2 }, base, fonte };
}
// Desenha as duas linhas, em branco sobre preto, e devolve as medidas que o cartaz usa
const FOLGA = 0.05, LADO = 2048, MAIOR = 640; // em pontos: a largura da textura e, nos nomes curtos, o tamanho da fonte
export function escrever(tela, [menor, maior]) {
  const ctx = tela.getContext('2d'), por = (tamanho) => { ctx.font = `900 ${tamanho}px 'Exo 2', 'Arial Black', Arial, sans-serif`; ctx.letterSpacing = `${-0.02 * tamanho}px`; };
  const medir = (linha) => { por(200); const m = ctx.measureText(linha); return { largura: m.width / 200, sobe: m.actualBoundingBoxAscent / 200, desce: Math.max(m.actualBoundingBoxDescent / 200, 0) }; };
  const a = medir(menor), b = medir(maior), largura = Math.max(b.largura, a.largura * MENOR) + FOLGA * 2, vao = 0.15 + Math.max(a.desce * MENOR, 0);
  const sobe = b.sobe + vao + a.sobe * MENOR + FOLGA, desce = b.desce + FOLGA, px = Math.min(LADO / largura, MAIOR);
  tela.width = Math.ceil(largura * px); tela.height = Math.ceil((sobe + desce) * px);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, tela.width, tela.height); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  por(px); ctx.fillText(maior, tela.width / 2, sobe * px);
  por(px * MENOR); ctx.fillText(menor, tela.width / 2, (sobe - b.sobe - vao) * px);
  return { largura, sobe, desce };
}

// A câmera do cartaz: o planeta no lugar e no tamanho dele, com o Sol no lado pedido. centro e raio: do corpo, na cena. lado, altura: desvio em graus (a deriva e o mouse)
const LENTE = 30, { degToRad } = THREE.MathUtils, CIMA = new THREE.Vector3(0, 1, 0);
export function olharDoMundo(chave, planeta, { centro, raio, lado = 0, altura = 0 }) {
  const [lon, lat, inclina] = ambienteDe(MUNDOS[chave]).sol, a = degToRad(lon + lado), b = degToRad(lat + altura), meia = Math.tan(degToRad(LENTE / 2));
  const aoSol = centro.clone().negate().normalize(), leste = CIMA.clone().cross(aoSol).normalize();
  const dir = aoSol.multiplyScalar(Math.cos(a) * Math.cos(b)).addScaledVector(leste, Math.sin(a) * Math.cos(b)).addScaledVector(CIMA, Math.sin(b));
  const pos = centro.clone().addScaledVector(dir, raio / Math.sin(Math.atan(planeta.raio * meia))), giro = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, centro, CIMA));
  const vira = (x, y, z, ang) => giro.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(x, y, z), ang));
  vira(0, 0, 1, degToRad(inclina)); vira(1, 0, 0, -Math.atan(planeta.y * meia)); vira(0, 1, 0, Math.atan(planeta.x * meia));
  return { pos, giro, fov: LENTE };
}

const PINTURA = `
  uniform float uForca, uInunda, uLetreiro, uDentro, uAspecto, uRelogio, uHalo; uniform vec2 uOlho; uniform vec3 uPlaneta, uAlto, uBaixo, uLetra, uLuz, uSombra, uCheia;
  uniform float uMeia; uniform vec4 uRumo, uCaixa, uVento, uGraos, uBancos[8]; uniform vec2 uSopro; uniform sampler2D tNuvens, tFiapos, tGraos, tLetras;
  // uma faixa de nuvem por cima do que já está pintado: a textura tem quatro andares, a luz dos dois tipos e, embaixo, a forma deles
  vec3 comBanco(vec3 c, vec3 ceu, vec2 p, vec4 a, vec4 b, float sobe) {
    vec2 u = vec2((p.x + uOlho.x * b.z) / (a.z * 4.0) + b.x + uRelogio * b.y, (p.y + uOlho.y * b.z * 0.5 - a.y - sobe) / a.z); float v = clamp(u.y, 0.006, 0.994);
    float luz = texture2D(tNuvens, vec2(u.x, (3.0 - a.x + v) * 0.25)).r, forma = texture2D(tNuvens, vec2(u.x, (1.0 - a.x + v) * 0.25)).r;
    return mix(c, mix(mix(uSombra, uLuz, smoothstep(0.16, 0.90, luz)), ceu, b.w), forma * a.w);
  }
  float fio(vec2 p, float escala, float anda, float fase) { return texture2D(tFiapos, vec2(p.x * 0.30 * escala / uVento.w + uRelogio * uVento.z * anda + fase, p.y * 0.62 * escala + fase * 1.7)).r; }
  // grãos soltos no ar: a mesma textura de pontos, esticada no sentido do sopro
  float grao(vec2 p, float escala, float anda, float fase) {
    vec2 s = normalize(uSopro), q = p - uSopro * uRelogio * anda; q = vec2(dot(q, s) / uGraos.w, dot(q, vec2(-s.y, s.x))) * escala / uGraos.z; return texture2D(tGraos, q + fase).r;
  }
  vec3 pintar(vec3 cena, float cobre) {
    if (uDentro > 0.5 && cobre > 0.996 && uInunda <= 0.0) return cena; // dentro da nave, o que ela cobre não é mundo, e a placa descansa
    vec2 n = vUv * 2.0 - 1.0, p = vec2(n.x * uAspecto, n.y), d = p - uPlaneta.xy; float ha = step(0.01, uPlaneta.z), R = mix(0.5, uPlaneta.z, ha);
    vec3 c = mix(uBaixo, uAlto, smoothstep(0.0, 1.0, vUv.y));
    vec2 s = (d + vec2(0.70, -0.46) * R) / R; c = mix(c, uLuz, uHalo * exp(-dot(s, s) * 0.34)); // a claridade vem do lado em que está o Sol
    float f = fio(p + uOlho * 0.01, 1.0, 1.0, 0.0) * 0.6 + fio(p + uOlho * 0.015, 2.3, 1.7, 0.37) * 0.4;
    c = mix(c, uLuz, uVento.x * smoothstep(0.50, 0.78, f)); c = mix(c, uSombra, uVento.x * 0.55 * smoothstep(0.46, 0.22, f));
    vec3 ceu = c;
    c = comBanco(c, ceu, p, uBancos[0], uBancos[1], 0.0);
    // as letras: no ar, atrás do planeta. O pé delas se perde um pouco na névoa, e o planeta deixa uma sombra leve
    vec2 q = (p + uOlho * 0.014 - uCaixa.xy) / uCaixa.zw * 0.5 + 0.5, dentro = step(abs(q - 0.5), vec2(0.5));
    float letra = texture2D(tLetras, q).r * dentro.x * dentro.y * uLetreiro, perto = ha * smoothstep(1.50, 0.96, length(d - vec2(0.07, -0.05) * R) / R);
    c = mix(c, mix(uLetra, ceu, 0.05 + 0.20 * (1.0 - q.y)) * (1.0 - 0.15 * perto), letra);
    c = comBanco(c, ceu, p, uBancos[2], uBancos[3], 0.0);
    c = mix(c, uLuz, uGraos.x * grao(p + uOlho * 0.03, 0.55, 0.6, 0.13));
    // o planeta: como tudo que está longe, perde um pouco de contraste para o ar, mais na beira do disco
    float r = length(cross(normalize(vec3(p * uMeia, -1.0)), uRumo.xyz)) / max(uRumo.w, 1e-4), noDisco = step(r, 1.005), rente = 1.0 - sqrt(1.0 - min(r * r, 1.0)); // medida no raio de visão: num corpo grande e fora do centro, o disco vira uma elipse
    c = mix(c, mix(cena, ceu, ha * (0.05 + 0.40 * rente * rente) * noDisco), cobre); // a nave, que está perto, fica nítida
    c = comBanco(c, ceu, p, uBancos[4], uBancos[5], uInunda * 2.1); c = comBanco(c, ceu, p, uBancos[6], uBancos[7], uInunda * 2.7);
    c = mix(c, uLuz, uVento.y * smoothstep(0.52, 0.84, fio(p + uOlho * 0.09, 0.62, 3.1, 0.71)));
    c = mix(c, uLuz, uGraos.y * max(grao(p + uOlho * 0.10, 0.34, 1.3, 0.52), grao(p + uOlho * 0.16, 0.19, 2.1, 0.81)));
    c = mix(c, uBaixo * 0.42, 0.44 * smoothstep(0.62, 1.42, length(n * vec2(1.04, 0.80)))); // a borda mais escura
    if (uInunda > 0.0) { // a passagem: as nuvens sobem, riscos saem do planeta e a cor do mundo cobre tudo
      float longe = length(d) + 0.02, volta = atan(d.y, d.x) / 6.2832, fundo = log(longe);
      float riscos = texture2D(tFiapos, vec2(fundo * 0.15 - uRelogio * 0.8, volta * 3.0)).r * 0.5 + texture2D(tFiapos, vec2(fundo * 0.28 - uRelogio * 1.5, volta * 8.0 + 0.3)).r * 0.5;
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
export function criarMundo({ saida, camera, corpoDe }) {
  const vec = (n) => Array.from({ length: n }, () => new THREE.Vector4()), u = {
    uForca: 0, uInunda: 0, uLetreiro: 1, uDentro: 0, uAspecto: 1, uRelogio: 0, uHalo: 0, uOlho: new THREE.Vector2(), uSopro: new THREE.Vector2(0.01, 0), uPlaneta: new THREE.Vector3(), uRumo: new THREE.Vector4(0, 0, -1, 1), uMeia: 1,
    uAlto: rgb('#000000'), uBaixo: rgb('#000000'), uLetra: rgb('#ffffff'), uLuz: rgb('#ffffff'), uSombra: rgb('#000000'), uCheia: rgb('#000000'),
    uCaixa: new THREE.Vector4(0, 0, 1, 1), uVento: new THREE.Vector4(0, 0, 0, 1), uGraos: new THREE.Vector4(0, 0, 1, 1), uBancos: vec(8), tNuvens: null, tFiapos: null, tGraos: null, tLetras: null
  };
  Object.keys(u).forEach((nome) => { u[nome] = { value: u[nome] }; });
  Object.assign(saida.uniforms, u);
  const { material } = saida;
  // A cena traz a cor já multiplicada pelo alfa: para o tratamento, a cor inteira
  material.fragmentShader = material.fragmentShader.replace('void main() {', PINTURA)
    .replace('gl_FragColor = texture2D( tDiffuse, vUv );', 'gl_FragColor = texture2D( tDiffuse, vUv );\n if (uForca > 0.0) gl_FragColor.rgb /= clamp(gl_FragColor.a, 0.004, 1.0);')
    .replace(/\}\s*$/, 'if (uForca > 0.0) { float cobre = clamp(gl_FragColor.a, 0.0, 1.0); gl_FragColor = vec4(mix(gl_FragColor.rgb * cobre, pintar(gl_FragColor.rgb, cobre), uForca), 1.0); }\n}');

  const tela = document.createElement('canvas'), centro = new THREE.Vector3(), mouse = new THREE.Vector2(), cheia = rgb('#000000'), olhos = new THREE.Vector3();
  let chave = null, texto = null, pose = null, pronta = null, fim = false, daFrente = [0, 0, 0, 0];
  const arejar = () => { const [a, b, c, d] = daFrente, ar = 1 - u.uDentro.value; u.uBancos.value[4].w = a * ar; u.uBancos.value[6].w = b * ar; u.uVento.value.y = c * ar; u.uGraos.value.y = d * ar; };
  const letras = new THREE.CanvasTexture(tela); letras.format = THREE.RedFormat; letras.anisotropy = 4;
  const arrumar = () => { // o cartaz depende da tela: em pé, o planeta e as letras diminuem
    u.uAspecto.value = camera.aspect; if (!texto) return;
    pose = cartaz(texto, camera.aspect); const { x, y, meiaLargura, meiaAltura } = pose.letras; u.uCaixa.value.set(x, y, meiaLargura, meiaAltura);
  };
  const compor = () => { if (!chave) return; letras.dispose(); texto = escrever(tela, MUNDOS[chave].titulo); letras.needsUpdate = true; u.tLetras.value = letras; arrumar(); };
  // As nuvens e a fonte só vêm quando o primeiro mundo é pedido
  const carregar = () => {
    const foto = (nome) => new THREE.TextureLoader().loadAsync(arquivo(`/textures/alta/${nome}.webp`)).then((t) => {
      if (fim) { t.dispose(); return; }
      t.format = THREE.RedFormat; t.wrapS = THREE.RepeatWrapping; t.wrapT = nome === 'fiapos' ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
      u[nome === 'fiapos' ? 'tFiapos' : 'tNuvens'].value = t;
    });
    u.tGraos.value = texturaDeGraos();
    return Promise.all([foto('nuvens'), foto('fiapos'), document.fonts?.load("900 100px 'Exo 2'", 'AÇÃOÉ').then(() => { if (!fim) compor(); })]).catch((erro) => console.warn('[mundos]', erro?.message || erro));
  };
  return {
    // Troca de mundo na hora. A passagem é de quem chama: inundar(1), vestir, inundar(0)
    vestir(qual) {
      if (!MUNDOS[qual]) return;
      const m = ambienteDe(MUNDOS[qual]); chave = qual;
      [['uAlto', m.alto], ['uBaixo', m.baixo], ['uLetra', m.letra], ['uLuz', m.luz], ['uSombra', m.sombra]].forEach(([nome, hex]) => u[nome].value.copy(rgb(hex)));
      cheia.copy(rgb(entre(m.alto, m.luz, 0.35))); if (u.uInunda.value < 0.9) u.uCheia.value.copy(cheia); // com a tela já coberta, uma cor vira a outra em vez de saltar
      m.bancos.forEach((b, n) => { u.uBancos.value[n * 2].set(...b.slice(0, 4)); u.uBancos.value[n * 2 + 1].set(...b.slice(4)); });
      u.uHalo.value = m.halo; u.uVento.value.set(...m.vento); u.uGraos.value.set(...m.graos.slice(0, 4)); u.uSopro.value.set(...m.graos.slice(4)); daFrente = [m.bancos[2][3], m.bancos[3][3], m.vento[1], m.graos[1]]; arejar();
      compor(); pronta ??= carregar();
    },
    forca(k) { u.uForca.value = k; }, // quanto o mundo aparece no lugar do céu preto. Com 0, nem a conta é feita
    inundar(k) { u.uInunda.value = k; },
    letreiro(k) { u.uLetreiro.value = k; },
    dentro(sim) { if (Boolean(u.uDentro.value) === sim) return; u.uDentro.value = Number(sim); arejar(); }, // visto pela janela da nave: nuvem, vento e grão ficam todos lá fora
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
      const corpo = corpoDe(chave), visto = corpo?.objeto.visible && corpo.objeto.getWorldPosition(centro), longe = visto ? centro.distanceTo(camera.position) : 0, meia = Math.tan(degToRad(camera.fov / 2));
      const naFrente = visto && olhos.copy(centro).applyMatrix4(camera.matrixWorldInverse).z < 0 && longe > corpo.raio;
      if (naFrente) { u.uRumo.value.set(...olhos.divideScalar(longe).toArray(), corpo.raio / longe); u.uMeia.value = meia; centro.project(camera); u.uPlaneta.value.set(centro.x * camera.aspect, centro.y, Math.tan(Math.asin(corpo.raio / longe)) / meia); } else u.uPlaneta.value.z = 0;
    },
    descartar() { fim = true; [letras, u.tNuvens.value, u.tFiapos.value, u.tGraos.value].forEach((t) => t?.dispose()); }
  };
}
