// Legenda dentro da nave: a fala da Dora projetada em luz sobre a borda escura entre a janela e o painel, deitada para
// trás, com as linhas fugindo para o espaço. O texto é o mesmo da legenda comum, que continua na página para quem usa
// leitor de tela. Tudo sai do relógio: pular no tempo mostra a legenda certa, já acesa.
import * as THREE from 'three';
import { semSobra } from './capitulos';

const FONTE = '"Exo 2", "Space Grotesk", sans-serif';
const ENTRELINHA = 1.22;
const { smoothstep, degToRad } = THREE.MathUtils;
const LUGAR = new THREE.Vector3(0, -0.336, -1.36); // sobre a borda de couro, abaixo do friso laranja
// O alto da tarja de baixo, como em index.css (--baixa); 1 é meia altura do quadro, a partir do centro
const altoDaTarja = () => {
  const h = window.innerHeight, emPe = h >= window.innerWidth;
  let tarja = Math.max(h * 0.11, 78); // em pontos da tela
  if (emPe && window.innerWidth <= 640) tarja = 112;
  else if (h <= 480) tarja = 62;
  return -1 + (2 * tarja) / h;
};
const TELAS = new THREE.Vector3(0, -0.390, -1.343); // o alto das telas do painel, que a legenda não pode cobrir
const VISEIRA = new THREE.Vector3(0, -0.240, -1.372); // o alto da viseira do painel, onde fica o berço da luz

// A viagem avisa aqui quando a legenda está na cabine; aí a da página só fica para o leitor de tela
export const lugarDaLegenda = { naCabine: false, aBordo: false };

// Onde a legenda vira a linha: numa pausa escrita, ou antes de uma palavra que liga duas ideias, o mais perto possível do meio.
// Quem escreve na página põe cada parte num bloco: cabendo as duas, a linha é uma só. O caractere invisível segura "contrato-mãe" inteiro
const LIGA = /^(e|ou|mas|que|se|quem|quando|sem|para|até|antes|depois)$/i, PEGA = /^(de|do|da|dos|das|com|por|pela|pelo|em|no|na|nos|nas|ao|à)$/i, CABE = 58;
export function ideias(frase) {
  const palavras = frase.replace(/(\p{L})-(?=\p{L})/gu, '$1-\u2060').split(' '), junto = (de, ate) => palavras.slice(de, ate).join(' ');
  const custo = (n) => {
    const a = junto(0, n).length, b = junto(n).length, antes = palavras[n - 1].split('\u00a0').pop(), [depois] = palavras[n].split('\u00a0');
    const quebra = /[,;:.?!…”]$/.test(antes) ? 0 : LIGA.test(antes) || PEGA.test(antes) ? 2 : LIGA.test(depois) ? 0.4 : PEGA.test(depois) ? 0.9 : 2;
    return Math.abs(a - b) / (a + b) + quebra + (Math.max(a, b) > CABE ? 0.6 : 0);
  };
  const melhor = palavras.slice(1).map((_, n) => n + 1).sort((x, y) => custo(x) - custo(y))[0];
  return melhor && custo(melhor) < 1.25 ? [junto(0, melhor), junto(melhor)] : [frase];
}

function quebrar(medir, frase, largura) {
  const linhas = [''];
  frase.split(' ').forEach((palavra) => {
    const tentativa = linhas[linhas.length - 1] ? `${linhas[linhas.length - 1]} ${palavra}` : palavra;
    if (medir(tentativa) <= largura || !linhas[linhas.length - 1]) linhas[linhas.length - 1] = tentativa;
    else linhas.push(palavra);
  });
  return linhas;
}
// Divide em linhas do mesmo tamanho: uma palavra sozinha embaixo parece resto
function equilibrar(medir, frase, largura, maximo) {
  const minimo = quebrar(medir, frase, largura);
  if (minimo.length < 2 || minimo.length > maximo) return minimo;
  // A menor largura que dá o mesmo número de linhas
  for (let w = largura * 0.5; w < largura; w += largura * 0.04) {
    const l = quebrar(medir, frase, w);
    if (l.length === minimo.length && l.every((x) => medir(x) <= largura)) return l;
  }
  return minimo;
}

export function criarLegenda() {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
  const textura = new THREE.CanvasTexture(canvas);
  textura.colorSpace = THREE.SRGBColorSpace; textura.anisotropy = 16;
  const material = new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false,
    uniforms: { tTexto: { value: textura }, uQuanto: { value: 0 }, uLer: { value: 0 }, uEscrito: { value: new THREE.Vector2(1, 1) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform sampler2D tTexto; uniform float uQuanto, uLer; uniform vec2 uEscrito; varying vec2 vUv;
      void main(){
        float a = texture2D(tTexto, vUv).a, brilho = 0.0;
        for (int k = 0; k < 8; k++) { float g = float(k) * 0.7854; brilho += texture2D(tTexto, vUv + vec2(cos(g) * 0.003, sin(g) * 0.016)).a; }
        // as letras acendem da esquerda para a direita, como projeção que encontra o foco
        float aceso = smoothstep(0.0, 0.10, uLer * 1.15 - vUv.x);
        // o fundo escuro acompanha o que está escrito, letra a letra: apaga o friso da nave atrás delas e some logo depois
        vec2 fora = abs(vUv - 0.5) * 2.0 / uEscrito;
        float fundo = (1.0 - smoothstep(0.96, 1.40, fora.x)) * (1.0 - smoothstep(0.92, 1.20, fora.y)) * smoothstep(0.0, 0.06, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y))) * aceso;
        vec3 cor = mix(vec3(0.95, 0.56, 0.12) * 0.8, vec3(1.0, 0.80, 0.42) * 1.35, a);
        float luz = max(a, brilho / 8.0 * 0.22) * aceso;
        gl_FragColor = vec4(mix(vec3(0.002, 0.002, 0.003), cor, luz / max(luz, 0.35)), max(luz, fundo * 0.96) * uQuanto);
      }`
  });
  const malha = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  malha.frustumCulled = false; malha.renderOrder = 6; malha.visible = false; malha.position.copy(LUGAR);
  let atual = '', emPeDeAntes = null, meioTexto = 0; // metade da altura da parte escrita, em partes da folha

  function desenhar(frase, emPe) {
    canvas.width = emPe ? 1280 : 2048; canvas.height = emPe ? 620 : 380;
    const maximo = emPe ? 4 : 2, folha = canvas.width - 110, partes = ideias(frase);
    let corpo = emPe ? 90 : 108, linhas;
    const medir = (x) => ctx.measureText(x).width;
    // A letra diminui até a frase caber no número de linhas
    do {
      ctx.font = `600 ${corpo}px ${FONTE}`;
      linhas = medir(frase) <= folha ? [frase] : partes.flatMap((parte) => equilibrar(medir, parte, folha, maximo / partes.length)); corpo -= 6;
    } while (linhas.length > maximo && corpo > 60);
    corpo += 6; // o tamanho com que as linhas foram medidas
    meioTexto = (linhas.length * corpo * ENTRELINHA) / canvas.height / 2;
    const larguraEscrita = Math.max(...linhas.map(medir)) / canvas.width;
    material.uniforms.uEscrito.value.set(larguraEscrita, meioTexto * 2);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    linhas.forEach((linha, n) => ctx.fillText(linha, canvas.width / 2, canvas.height / 2 + (n - (linhas.length - 1) / 2) * corpo * ENTRELINHA));
    textura.dispose(); textura.needsUpdate = true; // o tamanho muda entre deitado e em pé
  }
  return {
    malha,
    // fala: { t, fim, texto } ou null. O tamanho na tela é sempre o mesmo, em qualquer lente e distância.
    escrever(fala, t, { emPe, quadro, abertura, aspecto }) {
      malha.visible = Boolean(fala);
      if (!fala) return;
      if (fala.texto !== atual || emPe !== emPeDeAntes) { atual = fala.texto; emPeDeAntes = emPe; desenhar(semSobra(atual), emPe); }
      const u = material.uniforms;
      u.uQuanto.value = smoothstep(t, fala.t - 0.1, fala.t + 0.12) * (1 - smoothstep(t, fala.fim + 0.15, fala.fim + 0.4));
      u.uLer.value = smoothstep(t - fala.t + 0.1, 0, 0.8);
      const TARJA = altoDaTarja(), T = Math.tan(degToRad(abertura / 2)), longe = -(LUGAR.z + quadro.frente), olha = degToRad(quadro.olha);
      // A altura em que um ponto da cabine cai na tela: 1 é o alto do quadro
      const naTela = ({ y, z }) => Math.tan(Math.atan2(y - quadro.alto, -(z + quadro.frente)) - olha) / T;
      // A folha inteira ocupa uma fração fixa da largura da tela (em tela mais larga que 16:9, a de 16:9)
      const inteira = 2 * T * Math.min(aspecto, 16 / 9) * longe * (emPe ? 0.94 : 0.585);
      // Na vista da cadeira o vão entre a viseira e as telas é baixo: a letra encolhe para caber nele
      const meia = (meioTexto * inteira * canvas.height) / canvas.width / (T * longe) + 0.02; // meia altura do texto, na tela, com folga
      const vao = naTela(TELAS) > TARJA ? naTela(VISEIRA) - naTela(TELAS) : 9; // com as telas atrás da tarja, não há vão a respeitar
      const largura = inteira * Math.min(Math.max(vao / (2 * meia), emPe ? 0.80 : 0.72), 1), altura = (largura * canvas.height) / canvas.width;
      // Fica na borda de couro. No plano em que ela sai do quadro, a legenda sobe e flutua na frente do vidro, rente à tarja
      const meiaAltura = () => (meioTexto * altura * 0.92) / (T * longe);
      const altoDela = () => Math.max(naTela(LUGAR), Math.max(TARJA, naTela(TELAS)) + meiaAltura() + 0.045);
      const sobe = olha + Math.atan(altoDela() * T);
      malha.position.y = quadro.alto + longe * Math.tan(sobe);
      malha.scale.set(largura, altura, 1);
      malha.rotation.x = sobe - (emPe ? 0.30 : 0.46); // deitada para trás em relação a quem lê
    },
    descartar() { textura.dispose(); material.dispose(); malha.geometry.dispose(); }
  };
}
