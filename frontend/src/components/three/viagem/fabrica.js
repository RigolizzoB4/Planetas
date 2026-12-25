// A fábrica, pintada em camadas de luz no Blender (tools/viagem/fabrica.py). De longe, na abertura: o luar e a luz branca que
// sai dela. De perto: o luar, com o céu recortado; três levas de luz acesa, uma em cima da outra na imagem; e a luz dourada que desce, no alto
// e perto do telhado. Dois quadros de objetos: os documentos da visita do Comercial e, na doca do comprador, o celular, com a
// ligação e com o pagamento. E, no fim, a vista da abertura com as janelas acesas e o dia nascendo. Ninguém aparece.
// Aqui as camadas se somam no tempo certo, com o céu de verdade por trás.
import * as THREE from 'three';
import { brilho, criarFita } from './brilho';
import { telaPequena } from './telas';
import { modoLeve } from '../../../lib/tela';

const { smoothstep, smootherstep, lerp, clamp, degToRad } = THREE.MathUtils;
const PASTA = `${process.env.PUBLIC_URL || ''}/viagem`;
const PINTURA = 16 / 9; // largura por altura de cada imagem
const NA_FRENTE = 3; // a que distância da câmera a luz e a cauda dela são desenhadas
// Por onde a luz sai e entra, em fração de cada imagem (x, y de baixo para cima): o vidro do galpão do meio, que fabrica.py
// escreve, e a tela do celular do comprador
const TELHADO = { longe: [0.687, 0.352], perto: [0.419, 0.490], doca: [0.357, 0.310] };
const CHAMINES = { perto: [[0.593, 0.693, 0.012], [0.6175, 0.612, 0.011]], folha: [[0.5633, 0.677, 0.009], [0.5858, 0.625, 0.008]] }; // a boca de cada uma, na pintura, e a largura
const HORIZONTE = { longe: 0.362, perto: 0.280, visita: 0.766, folha: 0.405, ligacao: 0.641, doca: 0.641 };
// A cor da terceira camada em cada cena: a venda, o dinheiro, a tela do celular e o amanhecer
const BRANCA = new THREE.Color(0.95, 0.93, 0.88), OURO = new THREE.Color(1, 0.62, 0.22);
const TELA = new THREE.Color(0.80, 0.90, 1), DO_DIA = new THREE.Color(1, 0.55, 0.27);
// As vezes em que ela aparece, e as duas do comprador. perto: quanto da altura da imagem cabe no quadro; meio: o centro dele, em x; base: o pé, em y;
// topo: numa tela larguíssima cabe pouca altura, e o quadro sobe até isto aparecer: o telhado, a chaminé, o alto do papel ou o do celular;
// emPe: outro enquadramento, para a tela de celular, onde só cabe um quarto da largura
const CENAS = {
  partida: { imagem: 'longe', topo: TELHADO.longe[1], perto: [0.88, 0.76], meio: [0.47, 0.467], base: [0, 0.03], emPe: { perto: [0.93, 0.86], meio: [0.687, 0.687], base: [0, 0.01] } },
  visita: { imagem: 'visita', topo: 0.66, perto: [0.82, 0.70], meio: [0.47, 0.475], base: [0.02, 0.08], emPe: { perto: [0.94, 0.92], meio: [0.335, 0.62], base: [0.02, 0.03] } }, // em pé, a câmera passa do capacete aos documentos
  dinheiro: { imagem: 'perto', topo: TELHADO.perto[1], perto: [0.97, 0.76], meio: [0.49, 0.455], base: [0, 0.05], emPe: { perto: [0.99, 0.92], meio: [0.42, 0.45], base: [0, 0] } },
  folha: { imagem: 'folha', topo: 0.655, perto: [0.72, 0.92], meio: [0.50, 0.47], base: [0.07, 0.03], emPe: { perto: [0.90, 0.96], meio: [0.53, 0.53], base: [0.04, 0.02] } }, // ao contrário da abertura: a câmera se afasta
  doca: { imagem: 'ligacao', topo: 0.66, perto: [0.96, 0.90], meio: [0.53, 0.52], base: [0, 0], emPe: { perto: [0.99, 0.96], meio: [0.695, 0.68], base: [0, 0] } }, // em pé, só o comprovante; o celular vem no plano seguinte
  liga: { imagem: 'ligacao', topo: 0.46, perto: [0.64, 0.55], meio: [0.41, 0.385], base: [0.03, 0.05], emPe: { perto: [0.80, 0.70], meio: [0.36, 0.36], base: [0, 0.03] } },
  espera: { imagem: 'doca', topo: 0.46, perto: [0.62, 0.54], meio: [0.40, 0.385], base: [0.03, 0.05], emPe: { perto: [0.80, 0.72], meio: [0.36, 0.36], base: [0, 0.02] } },
  cobra: { imagem: 'ligacao', topo: 0.46, perto: [0.52, 0.48], meio: [0.38, 0.375], base: [0.06, 0.07], emPe: { perto: [0.70, 0.66], meio: [0.36, 0.36], base: [0.03, 0.04] } },
  paga: { imagem: 'doca', topo: 0.46, perto: [0.60, 0.70], meio: [0.42, 0.45], base: [0.03, 0.01], emPe: { perto: [0.78, 0.88], meio: [0.36, 0.37], base: [0, 0] } }
};
const SOBE = 1.3, DESCE = 1.2; // segundos que a luz leva entre o telhado e o alto do quadro
// Quanto a luz branca, na subida, clareia o telhado e, depois, a fábrica inteira. k: 1 no telhado, 0 no alto do quadro
export const clareiaAoSubir = (k) => [1.5 * smoothstep(k, 0.35, 1), 2 * (1 - smoothstep(k, 0.45, 1)) * smoothstep(k, -0.25, 0.5)];

// O pedaço da pintura que cabe no quadro: [x, y, largura, altura], em fração dela. A câmera avança devagar para dentro
export function corteDaPintura(nome, u, aspecto) {
  const cena = CENAS[nome], v = smoothstep(u, -0.2, 1.2);
  const valorDe = (qual) => lerp(...((aspecto < 1 && cena.emPe[qual]) || cena[qual]), v); // do começo ao fim do plano
  const w = Math.min(aspecto / PINTURA, 1) * valorDe('perto'), h = Math.min(PINTURA / aspecto, 1) * valorDe('perto');
  const x = clamp(valorDe('meio') - w / 2, 0, 1 - w);
  const y = Math.min(Math.max(valorDe('base'), cena.topo + 0.08 - h), 1 - h); // sobe até o topo aparecer, sem sair da pintura
  return [x, y, w, h];
}

export function criarFabrica() {
  const uniforms = {
    tLuar: { value: null }, tLuzes: { value: null }, tOuro: { value: null }, // as três camadas da vista que está na tela
    uLevas: { value: new THREE.Vector3() }, uCorte: { value: new THREE.Vector4(0, 0, 1, 1) }, uOuro: { value: new THREE.Vector2() },
    uCor: { value: new THREE.Color() }, uHorizonte: { value: 0.3 }, uLuar: { value: 4 }, uColorida: { value: 0 }, uAurora: { value: 0 }, uFechado: { value: 0 }, uTroca: { value: 0 }, uSoData: { value: 0 }, uVoz: { value: 0 }, uSobra: { value: 1 }, uPapel: { value: 1 }, uVapor: { value: 0 }, uTempo: { value: 0 }, uChamines: { value: [new THREE.Vector3(), new THREE.Vector3()] }
  };
  const malha = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; uniform vec4 uCorte; void main(){ vUv = uCorte.xy + uv * uCorte.zw; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D tLuar, tLuzes, tOuro; uniform vec3 uLevas, uCor; uniform vec2 uOuro; uniform float uHorizonte, uLuar, uColorida, uAurora, uFechado, uTroca, uSoData, uVoz, uSobra, uPapel, uVapor, uTempo; uniform vec3 uChamines[2]; varying vec2 vUv;
      float sorte(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float macio(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(sorte(i), sorte(i + vec2(1, 0)), f.x), mix(sorte(i + vec2(0, 1)), sorte(i + vec2(1, 1)), f.x), f.y); }
      // o vapor de uma chaminé (x e y da boca, e a largura dela): sobe, abre, e o vento o deita para a direita
      float vapor(vec3 boca){
        vec2 d = (vUv - boca.xy) * vec2(1.7778, 1.0); float h = max(d.y, 0.0), larga = boca.z * (0.9 + 0.5 * smoothstep(0.0, 0.02, h)) + 0.26 * h;
        float lado = (d.x - 0.30 * h - 1.5 * h * h) / larga; vec2 p = vec2(lado * 1.3 + boca.x * 90.0, h * 21.0 - uTempo * 0.75);
        float n = macio(p + macio(p * 1.9) * 0.9) * 0.62 + macio(p * 2.7 + 4.0) * 0.38;
        return smoothstep(1.05, 0.10, abs(lado) + 1.25 * (n - 0.42)) * smoothstep(-0.003, 0.004, d.y) * exp(-h * 6.5);
      }
      void main(){
        // na ligação, as nove barras da voz sobem e descem, cada uma no compasso dela; antes de atenderem (abaixo de zero), ficam rentes
        vec2 daTela = vUv; float barra = floor((vUv.x - 0.3296) / 0.00575), doMeio = vUv.y - 0.2985;
        if (uVoz != 0.0 && abs(doMeio) < 0.04 && abs(barra - 4.0) < 4.5) daTela.y = 0.2985 + clamp(doMeio / (uVoz < 0.0 ? 0.10 : 0.28 + 0.72 * abs(sin(uVoz * (4.0 + mod(barra * 1.7, 3.0)) + barra * 2.3))), -0.04, 0.04);
        vec4 a = texture2D(tLuar, vUv); a.rgb /= 6.0; vec3 o = texture2D(tOuro, daTela).rgb;
        vec3 l = uColorida > 0.5 ? texture2D(tLuzes, vUv).rgb : vec3(texture2D(tLuzes, vec2(vUv.x, (vUv.y + 2.0) / 3.0)).r, texture2D(tLuzes, vec2(vUv.x, (vUv.y + 1.0) / 3.0)).r, texture2D(tLuzes, vec2(vUv.x, vUv.y / 3.0)).r); // as três levas, empilhadas em cinza
        l *= l * 2.2; o *= o * 2.2; // como fabrica_web.py guardou
        // o celular do comprador muda de palavra, e a pintura guarda a outra no canto apagado (fabrica_web.py). uTroca: 1 = "dia 92" no lugar de "dia 90"; 2 = "Cobrança" no lugar de "Checagem"
        vec4 trecho = uTroca > 1.5 ? vec4(0.3165, 0.3590, 0.3935, 0.3905) : vec4(0.333, 0.382, 0.377, 0.412);
        float ali = step(trecho.x, vUv.x) * step(vUv.x, trecho.z) * step(trecho.y, vUv.y) * step(vUv.y, trecho.w), outra = texture2D(tOuro, vUv + (uTroca > 1.5 ? vec2(-0.31, 0.56) : vec2(-0.32, 0.52))).r;
        if (uFechado > 0.5) o.r = mix(o.r, outra * outra * 2.2, ali * step(0.5, uTroca)) * (1.0 - step(vUv.x, 0.09) * step(0.90, vUv.y));
        if (uSoData > 0.5) o.r = max(o.r - 0.02, 0.0) * ali; // à espera: só a data, sem o fundo aceso
        // o que a tela do celular espalha pela caixa e pela mesa: a pintura o traz fraco, e uSobra o levanta, menos no próprio aparelho
        o.r *= mix(uSobra, 1.0, step(0.307, vUv.x) * step(vUv.x, 0.3935 + (0.446 - vUv.y) * 0.021) * step(0.125, vUv.y) * step(vUv.y, 0.452));
        // o luar ampliado estourava as luzes da cidade, atrás do texto, e a estrada molhada: daqui para cima ele sobe cada vez menos, sem perder a cor
        vec3 lua = a.rgb * uLuar; float forte = max(max(lua.r, lua.g), max(lua.b, 1e-4)); lua *= (min(forte, 0.32) + 0.26 * (1.0 - exp(-max(forte - 0.32, 0.0) / 0.26))) / forte;
        vec3 cor = lua + mix(vec3(1.0, 0.66, 0.31) * dot(l, uLevas) * 1.25, l * uLevas.r, uColorida) + uCor * dot(o.rg, uOuro);
        cor *= mix(1.0, uPapel, smoothstep(0.46, 0.57, vUv.x)); // com o celular em cena, o comprovante ao lado fica na penumbra
        // onde a pintura é vazada: o clarão de cidade pequena no horizonte, com o céu atrás; e, abaixo dele, o chão escuro lá de fora
        float alto = max(vUv.y - uHorizonte, 0.0), chao = 1.0 - smoothstep(-0.012, 0.012, vUv.y - uHorizonte), clarao = exp(-alto * 7.0);
        vec3 ceu = vec3(0.030, 0.022, 0.016) * clarao * (1.0 + 0.5 * dot(uLevas, vec3(0.33))) * (1.0 - 0.72 * chao);
        // o amanhecer: o Sol vem de trás do morro, à esquerda, e a luz dele bate nas paredes desse lado. Dali para a direita, o céu esfria; as estrelas somem de baixo para cima
        float doSol = length((vUv - vec2(0.04, uHorizonte + 0.12)) * vec2(1.0, 1.55)), frio = smoothstep(0.05, 0.95, vUv.x);
        vec3 dia = mix(mix(vec3(1.05, 0.42, 0.13), vec3(0.34, 0.19, 0.20), frio), mix(vec3(0.50, 0.22, 0.21), vec3(0.15, 0.12, 0.20), frio), smoothstep(0.0, 0.17, alto));
        dia = mix(dia, vec3(0.045, 0.070, 0.150), smoothstep(0.10, 0.46, alto)) + vec3(1.45, 0.56, 0.15) * exp(-doSol * 5.2);
        float cobre = mix(clarao * 0.55, 1.0, max(max(chao, uFechado), uAurora * (1.0 - 0.45 * smoothstep(0.15, 0.50, alto))));
        gl_FragColor = vec4(cor * a.a + mix(ceu, dia, uAurora * (1.0 - chao)) * (1.0 - a.a), a.a + (1.0 - a.a) * cobre);
        if (uVapor > 0.0) { // de noite, só o que as janelas clareiam; no amanhecer, o Sol pega nele por trás
          float v = 1.0 - (1.0 - vapor(uChamines[0])) * (1.0 - vapor(uChamines[1])); v *= uVapor;
          gl_FragColor = mix(gl_FragColor, vec4(mix(vec3(0.050, 0.036, 0.024), vec3(0.62, 0.33, 0.22), uAurora), 1.0), v * mix(0.55, 0.62, uAurora));
        }
      }`
  }));
  malha.frustumCulled = false; malha.raycast = () => {}; malha.renderOrder = 20;
  const grupo = new THREE.Group(), halo = brilho(0xffffff, 1), miolo = brilho(0xffffff, 1);
  [halo, miolo].forEach((s, n) => { s.material.depthTest = false; s.renderOrder = 22 + n; });
  const PASSOS = 26, cauda = criarFita(PASSOS), rastro = Array.from({ length: PASSOS }, () => new THREE.Vector3());
  cauda.malha.renderOrder = 21;
  grupo.add(malha, cauda.malha, halo, miolo); grupo.visible = false;

  // Numa tela pequena ou no modo leve, metade da largura basta, e as catorze imagens ocupam um quarto da memória da placa
  function pelaMetade(imagem) {
    const tela = document.createElement('canvas'); tela.width = imagem.width / 2; tela.height = imagem.height / 2;
    tela.getContext('2d').drawImage(imagem, 0, 0, tela.width, tela.height);
    return tela;
  }
  const CINZENTAS = ['fabrica_luzes', 'folha_dia', 'doca_tela', 'doca_ouro'];
  async function carregar(nome, cor) {
    const t = await new THREE.TextureLoader().loadAsync(`${PASTA}/${nome}.webp`);
    if (telaPequena() || modoLeve()) t.image = pelaMetade(t.image);
    if (cor) t.colorSpace = THREE.SRGBColorSpace;
    if (CINZENTAS.includes(nome)) t.format = THREE.RedFormat; // um quarto da memória
    t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; // aparece quase no tamanho em que foi pintada
    return t;
  }
  const texturas = {}, apagada = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  apagada.needsUpdate = true;
  // Cada vista: o luar, as levas de luz e a terceira camada (a luz que chega ou sai, a tela do celular ou o amanhecer). Onde falta uma camada, entra a apagada
  const VISTAS = {
    longe: ['longe_luar', null, 'longe_luz'],
    perto: ['fabrica_luar', 'fabrica_luzes', 'fabrica_ouro'],
    visita: ['visita_luar', 'visita_luz', null],
    folha: ['folha_luar', 'folha_luz', 'folha_dia'],
    ligacao: ['doca_luar', 'doca_luz', 'doca_tela'],
    doca: ['doca_luar', 'doca_luz', 'doca_ouro']
  };
  const pedidas = {}; // a ligação e o pagamento dividem o luar e as luzes da doca: cada arquivo é aberto uma vez
  const abrir = async ([vista, arquivos]) => {
    texturas[vista] = await Promise.all(arquivos.map((a) => (a ? pedidas[a] ??= carregar(a, a.endsWith('luar')) : apagada))); // só o luar é imagem em cor
  };
  const pronta = Promise.all(Object.entries(VISTAS).map(abrir)).then(() => trocarImagem('longe'))
    .catch((erro) => console.warn('[viagem] a fábrica não carregou:', erro?.message || erro));
  function trocarImagem(qual) { [uniforms.tLuar.value, uniforms.tLuzes.value, uniforms.tOuro.value] = texturas[qual]; }

  // Da fração da imagem para um ponto na frente da câmera
  function naFrente([x, y], camera, v) {
    const c = uniforms.uCorte.value;
    v.set(((x - c.x) / c.z) * 2 - 1, ((y - c.y) / c.w) * 2 - 1, 0.5); // do corte para a tela, de -1 a 1
    return v.unproject(camera).sub(camera.position).normalize().multiplyScalar(NA_FRENTE).add(camera.position);
  }
  // Por onde a luz anda na imagem: do alto do quadro (k = 0), um pouco à direita, até o telhado (k = 1). Na doca, ela sai em curva
  const caminho = (qual, k) => {
    const [x, y] = TELHADO[qual];
    if (qual === 'doca') return [x + 0.30 * (1 - k) ** 1.6, lerp(1.08, y, k ** 0.8)];
    return [lerp(x + 0.05, x, k), lerp(1.03, y, k)];
  };
  // A luz, a cauda dela e a cor. onde(atras): k há `atras` segundos; tamanho e forca: 1 = a que desce
  function desenharLuz(qual, onde, camera, { cor, miolos, tamanho, forca }) {
    rastro.forEach((r, n) => naFrente(caminho(qual, onde(n * 0.014)), camera, r));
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
  const semLuz = () => { [cauda.malha, halo, miolo].forEach((q) => { q.visible = false; }); };
  const toca = (s) => (s < 0 ? 0 : 0.32 + 0.20 * (1 - ((s * 3) % 1))); // o brilho da tela enquanto chama: três toques por segundo
  const pisca = (t) => 0.66 + 0.26 * Math.sin(t * 3.4); // e o da data, sozinha na tela, enquanto ele não paga

  // Os planos do celular: a luz da doca, com o comprovante na penumbra, e quanto a tela dele clareia o que está em volta
  const aLuzDoCelular = (forca, sobra = 1) => { uniforms.uLuar.value = 5; uniforms.uLevas.value.set(forca, 0, 0); uniforms.uPapel.value = 0.34; uniforms.uSobra.value = sobra; };

  const FAZER = {
    // Apagada. A venda brilha no telhado do galpão do meio e, na hora da folha, sobe
    partida({ t, sobe, camera }) {
      const s = t - sobe, subida = (x) => smootherstep(x, 0, SOBE) ** 1.25, k = 1 - subida(s);
      const acende = smoothstep(t, 1.6, 3.2), respira = 1 + 0.12 * Math.sin(t * 2.6);
      uniforms.uCor.value.copy(BRANCA); uniforms.uLuar.value = 34;
      uniforms.uOuro.value.set(...clareiaAoSubir(k)).multiplyScalar(acende * respira);
      const luz = { cor: BRANCA, miolos: [2.4, 2.35, 2.25], tamanho: lerp(0.34, 0.46, 1 - k) * respira, forca: 0.85 * acende };
      desenharLuz('longe', (atras) => 1 - subida(s - atras), camera, luz);
    },
    // O capacete de quem veio e os documentos da empresa, na fábrica ainda apagada, à luz de dois refletores de obra
    visita() { uniforms.uLuar.value = 6; uniforms.uLevas.value.set(1.4, 0, 0); semLuz(); },
    // toque: quando a luz chega ao telhado. O galpão acende em três levas, e cada uma pisca e firma
    dinheiro({ t, toque, camera }) {
      const s = t - toque, descida = (antes) => clamp(1 - antes / DESCE, 0, 1) ** 1.35, k = descida(-s);
      const liga = (n) => { // a leva n, de 0 a 2: um estalo forte, uma queda e, então, firme
        const x = s - 0.04 - n * 0.42;
        if (x < 0) return 0;
        if (x < 0.10) return 0.55;
        return x < 0.16 ? 0.15 : smoothstep(x, 0.14, 0.42);
      };
      uniforms.uLuar.value = 5; uniforms.uLevas.value.set(liga(0), liga(1), liga(2)); uniforms.uCor.value.copy(OURO);
      uniforms.uVapor.value = smoothstep(s, 0.5, 3.2); // a fábrica volta a trabalhar
      // A luz dourada clareia o alto do quadro enquanto desce e, ao chegar, o telhado, que depois do toque se apaga devagar
      const noAlto = 5.5 * smoothstep(k, 0, 0.4) * (1 - smoothstep(k, 0.4, 0.95));
      const noTelhado = 3.4 * smoothstep(k, 0.35, 1) * (s < 0 ? 1 : Math.exp(-s * 2.4));
      uniforms.uOuro.value.set(noAlto, noTelhado);
      const clarao = Math.exp(-Math.abs(s) * 9), some = 1 - smoothstep(s, 0, 0.22);
      const luz = { cor: OURO, miolos: [3.2, 2.3, 1.05], tamanho: 1 + 1.8 * clarao, forca: (1 + 1.15 * clarao) * some };
      desenharLuz('perto', (atras) => descida(-s + atras), camera, luz);
    },
    // A vista da abertura, agora com as janelas acesas; e o dia nasce
    folha({ u }) {
      const nasce = smoothstep(u, 0.02, 0.92);
      uniforms.uLuar.value = lerp(9, 14, nasce); uniforms.uLevas.value.set(1.2, 0, 0);
      uniforms.uAurora.value = nasce; uniforms.uVapor.value = 1; // o céu, e o vapor das chaminés
      uniforms.uCor.value.copy(DO_DIA); uniforms.uOuro.value.set(3.2 * nasce, 0); // e a luz dele na fábrica
      semLuz();
    },
    // chegou: a luz da doca acende, e aparecem a mercadoria e o comprovante assinado
    doca({ t, chegou }) {
      const s = t - chegou, acende = s < 0 ? 0 : s < 0.08 ? 0.6 : s < 0.14 ? 0.2 : smoothstep(s, 0.12, 0.45); // pisca uma vez e firma
      uniforms.uLuar.value = 2; uniforms.uLevas.value.set(2.1 * acende, 0, 0);
      semLuz();
    },
    // liga: a Checagem chama, a tela acende e pisca; um segundo depois ele atende, e as barras se mexem com a voz
    liga({ t, liga }) {
      const s = t - liga;
      aLuzDoCelular(2.0, 4); uniforms.uCor.value.copy(TELA);
      uniforms.uOuro.value.set(s < 0.95 ? toca(s) : 0.48, 0); uniforms.uVoz.value = s < 0.95 ? -1 : t;
      semLuz();
    },
    // Dia noventa: no celular do comprador, só a data, piscando no escuro. Ele não paga
    espera({ t }) {
      aLuzDoCelular(1.7); uniforms.uCor.value.copy(OURO); uniforms.uSoData.value = 1;
      uniforms.uOuro.value.set(pisca(t), 0);
      semLuz();
    },
    // No dia seguinte, a Cobrança liga. O celular toca, e ele atende
    cobra({ t, cobra, atende }) {
      aLuzDoCelular(1.8, 4); uniforms.uCor.value.copy(TELA);
      uniforms.uOuro.value.set(t < atende ? toca(t - cobra) : 0.48, 0); uniforms.uVoz.value = t < atende ? -1 : t; uniforms.uTroca.value = 2;
      semLuz();
    },
    // Dois dias depois, a tela apagada acende com a data nova, quando a voz a diz (avisa). sai: ele paga, a tela confirma, e o dinheiro sobe dela e vai embora
    paga({ t, avisa, sai, camera }) {
      const s = t - sai, subida = (x) => smootherstep(x, 0.30, 1.50) ** 1.3, k = 1 - subida(s), pagou = s >= 0;
      aLuzDoCelular(1.5); uniforms.uCor.value.copy(OURO);
      uniforms.uTroca.value = 1; uniforms.uSoData.value = pagou ? 0 : 1;
      // quando a luz sobe, a caixa em volta escurece, e a tela continua acesa
      const confirma = (1 + 0.9 * Math.exp(-s * 5)) * (1 - 0.45 * smoothstep(s, 0.8, 1.7));
      uniforms.uOuro.value.set(pagou ? confirma : pisca(t) * smoothstep(t, avisa, avisa + 0.15), 0);
      const luz = { cor: OURO, miolos: [3.2, 2.3, 1.05], tamanho: lerp(1.6, 1.8, 1 - k), forca: 1.5 * smoothstep(s, 0.05, 0.35) };
      desenharLuz('doca', (atras) => 1 - subida(s - atras), camera, luz);
    }
  };
  return {
    grupo, pronta, texturas: () => [...new Set(Object.values(texturas).flat())],
    // cena: uma de CENAS, ou nada. quando: { t, camera, u: andamento do plano } e os instantes que cada cena usa. sobe e toque: quando a luz sai do
    // telhado e quando volta a ele; chegou: a mercadoria; liga: o celular do comprador toca; cobra: a Cobrança liga; atende: e ele responde; avisa: a data nova; sai: quando o dinheiro deixa o comprador
    atualizar(cena, quando = {}) {
      grupo.visible = Boolean(cena && texturas[CENAS[cena].imagem]);
      if (!grupo.visible) return;
      const { imagem } = CENAS[cena], { t, u, camera } = quando;
      trocarImagem(imagem); uniforms.uHorizonte.value = HORIZONTE[imagem];
      uniforms.uColorida.value = Number(['visita', 'folha', 'ligacao', 'doca'].includes(imagem)); // nestas, a luz guarda as cores dela, em vez de três levas
      uniforms.uFechado.value = Number(['visita', 'ligacao', 'doca'].includes(imagem)); // de perto, o fundo está fora de foco: sem as estrelas
      uniforms.uLevas.value.set(0, 0, 0); uniforms.uOuro.value.set(0, 0); uniforms.uAurora.value = 0; uniforms.uTroca.value = 0; uniforms.uSoData.value = 0; uniforms.uVoz.value = 0; uniforms.uSobra.value = uniforms.uPapel.value = 1; uniforms.uVapor.value = 0; uniforms.uTempo.value = t % 600;
      (CHAMINES[imagem] || []).forEach((q, n) => uniforms.uChamines.value[n].set(...q));
      uniforms.uCorte.value.set(...corteDaPintura(cena, u, camera.aspect));
      FAZER[cena](quando);
    },
    descartar() {
      grupo.removeFromParent();
      cauda.descartar(); malha.geometry.dispose();
      [malha.material, halo.material, miolo.material].forEach((m) => m.dispose());
      new Set([apagada, ...Object.values(texturas).flat()]).forEach((x) => x.dispose());
    }
  };
}
