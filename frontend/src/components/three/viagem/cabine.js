// Cabine da Aurora 7: malha feita no Blender com duas luzes assadas (a da janela e a de dentro), misturadas aqui.
// Vive numa cena própria, desenhada por cima do espaço; por isso não disputa profundidade nem luz com os planetas.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { arquivo } from '../../../lib/arquivo';
import { criarTelas } from './telas';
import { CAPITULOS } from './capitulos';
import { criarLegenda } from './legenda';
import { criarLuzDoPainel } from './elenco';
import { batidaDoAlerta } from './brilho';
import { afinar } from './afinar';
import { planoEm } from './planos';
import { ABERTURA, JANELA, FUNDO } from './voo';

const PASTA = '/viagem';
const { smoothstep, degToRad, lerp } = THREE.MathUtils;
const CORES = { a: [1.0, 0.93, 0.80], s: [1.35, 0.60, 0.10], v: [0.22, 0.95, 0.50], r: [1.3, 0.14, 0.07] };
const SUBIDA = Math.tan(JANELA - degToRad(6.7)); // a inclinação do piso em relação ao voo: 6,7 graus é quanto a cadeira olha para baixo (CADEIRA, em planos.js)
const ACENDE = ABERTURA.aberta - 2.7; // a cabine começa a acender quando a porta vai abrir
const acaso = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// Luz difusa assada + reflexo ao vivo: o do Sol e o da janela acesa, conforme o acabamento de cada peça
const material = (janela, interna) => new THREE.ShaderMaterial({
  uniforms: {
    tJanela: { value: janela }, tInterna: { value: interna }, uJanela: { value: new THREE.Color(0, 0, 0) }, uInterna: { value: new THREE.Color(0, 0, 0) },
    uSol: { value: new THREE.Vector3(0, 0, -1) }, uBrilhoDoSol: { value: 0 }, uCeu: { value: new THREE.Color(0, 0, 0) }, uAmbiente: { value: new THREE.Color(0, 0, 0) }, uNeutra: { value: 0.5 }, uAperto: { value: 0 }
  },
  vertexShader: `
    #include <common>
    #include <logdepthbuf_pars_vertex>
    attribute vec3 _acab;
    varying vec2 vUv; varying vec3 vP, vN, vAcab;
    uniform float uAperto;
    void main(){ vUv = uv; vAcab = _acab; vP = (modelMatrix * vec4(position, 1.0)).xyz; vN = mat3(modelMatrix) * normal;
      vP.x *= 1.0 - uAperto * smoothstep(-0.30, -0.12, vP.y); // celular em pé: os montantes fecham e a janela não perde a moldura
      gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader: `
    #include <common>
    #include <logdepthbuf_pars_fragment>
    uniform sampler2D tJanela, tInterna; uniform vec3 uJanela, uInterna, uSol, uCeu, uAmbiente; uniform float uBrilhoDoSol, uNeutra;
    varying vec2 vUv; varying vec3 vP, vN, vAcab;
    float ruido(vec3 p){ return fract(sin(dot(floor(p), vec3(12.99, 78.23, 37.72))) * 43758.55); }
    float nuvem(vec3 p){ // o mesmo ruído, sem degraus
      vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
      vec2 u = vec2(0.0, 1.0);
      return mix(mix(mix(ruido(p), ruido(p + u.yxx), f.x), mix(ruido(p + u.xyx), ruido(p + u.yyx), f.x), f.y),
                 mix(mix(ruido(p + u.xxy), ruido(p + u.yxy), f.x), mix(ruido(p + u.xyy), ruido(p + u.yyy), f.x), f.y), f.z);
    }
    vec3 macia(sampler2D t, vec2 uv){ // leitura cúbica: de perto, a luz gravada não mostra os quadradinhos dela
      vec2 tam = vec2(textureSize(t, 0)), p = uv * tam - 0.5, f = fract(p), f2 = f * f, f3 = f2 * f; p -= f - 0.5;
      vec2 w0 = (1.0 - 3.0 * f + 3.0 * f2 - f3) / 6.0, w3 = f3 / 6.0, g0 = w0 + (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0, g1 = 1.0 - g0;
      vec2 a = (p - w0 / g0) / tam, b = (p + 1.0 + w3 / g1) / tam;
      return g0.y * (g0.x * texture2D(t, a).rgb + g1.x * texture2D(t, vec2(b.x, a.y)).rgb) + g1.y * (g0.x * texture2D(t, vec2(a.x, b.y)).rgb + g1.x * texture2D(t, b).rgb);
    }
    void main(){
      #include <logdepthbuf_fragment>
      vec3 j = macia(tJanela, vUv), i = macia(tInterna, vUv);
      j *= j; i *= i; // as texturas guardam a raiz da luz, para ter mais tons no escuro
      float chega = dot(i * 0.6 + j, vec3(0.33)); // quanto de luz, de qualquer lado, a peça recebe
      vec3 N = normalize(vN), V = normalize(cameraPosition - vP);
      float metal = vAcab.y, fosco = step(vAcab.y, 0.12), perto = 1.0 - smoothstep(0.9, 3.0, length(cameraPosition - vP));
      // quina gasta: onde a superfície dobra depressa, a tinta saiu e o metal aparece
      float quina = smoothstep(20.0, 72.0, length(fwidth(N)) / max(length(fwidth(vP)), 1e-5)) * (1.0 - fosco) * (0.45 + 0.55 * ruido(vP * 70.0));
      // grão de couro e borracha; risco fino no metal
      vec3 g = vP * 230.0; vec3 grao = vec3(ruido(g), ruido(g + 11.0), ruido(g + 23.0)) - 0.5;
      N = normalize(N + grao * mix(0.05, 0.20, fosco) * perto);
      vec3 H = normalize(uSol + V), R = reflect(-V, N);
      float gasto = 0.72 + 0.28 * ruido(vP * vec3(420.0, 900.0, 420.0)); // escovado fino
      float uso = nuvem(vP * 5.0) * 0.6 + nuvem(vP * vec3(26.0, 13.0, 26.0)) * 0.4 - 0.5; // pintura usada: brilho e tom variam de leve
      float polido = min(vAcab.x * mix(1.12, 0.62, fosco) * gasto + quina * 0.17, 1.0) * (1.0 + uso * 0.30);
      i *= mix(0.46, 0.82, smoothstep(0.02, 0.50, max(i.r, i.g)));       // faixa de luz mais estreita, queda mais rápida
      vec3 cor = (j * uJanela + i * uInterna) * mix(1.0, 0.80, fosco);
      float claro = max(cor.r, max(cor.g, cor.b));
      cor *= mix(0.50, 1.06, smoothstep(0.0, 0.16, claro));             // sombra de contato mais funda nas juntas
      cor *= mix(1.0, 0.82, smoothstep(0.10, 0.26, claro) * (1.0 - smoothstep(-0.24, -0.12, vP.y))); // a faixa sob os vidros não estoura
      cor *= 1.0 + (grao.x * 0.30 * fosco + grao.y * 0.12) * perto;
      // as superfícies largas ficam neutras; o saffron, bem mais saturado, continua com a cor dele
      float maior = max(cor.r, max(cor.g, cor.b)), sat = (maior - min(cor.r, min(cor.g, cor.b))) / max(maior, 1e-4);
      cor = mix(cor, vec3(dot(cor, vec3(0.30, 0.55, 0.15))) * vec3(1.03, 1.0, 0.95), uNeutra * (1.0 - smoothstep(0.55, 0.82, sat)));
      cor += uAmbiente * pow(chega + 0.0004, 0.42) * (0.80 + 0.20 * N.y); // o ar da cabine tem a cor lá de fora: o canto fica escuro, e não preto
      cor += i * uInterna * vec3(0.13, 0.135, 0.14) * (1.0 - smoothstep(-0.3, 0.1, vP.y)); // preenchimento no console
      cor *= 1.0 + uso * 0.16; cor += (i * uInterna + uCeu * 0.02) * uso * 0.05;
      cor += quina * (cor * 1.05 + (uInterna + uJanela * 0.5) * 0.0125);
      float fresnel = mix(0.04, 0.62, metal) + (1.0 - mix(0.04, 0.62, metal)) * pow(1.0 - max(dot(N, V), 0.0), 5.0) * polido;
      vec3 tinta = mix(vec3(1.0), normalize(i + j + 1e-4) * 1.7, metal);
      float exposto = smoothstep(0.004, 0.09, max(j.r, max(j.g, j.b)));  // onde a luz da janela chega
      float expoente = exp2(2.0 + polido * 8.6);
      cor += tinta * uJanela * uBrilhoDoSol * exposto * fresnel * pow(max(dot(N, H), 0.0), expoente) * (expoente + 8.0) * 0.030;
      // a janela refletida: um retângulo claro à frente, mais borrado quanto mais fosca a peça
      float borrao = 0.75 - 0.6 * polido; vec2 q = R.xy / max(-R.z, 0.02);
      float janela = R.z < 0.0 ? (1.0 - smoothstep(0.62 - borrao * 0.4, 0.62 + borrao, abs(q.x))) * (1.0 - smoothstep(0.34 - borrao * 0.4, 0.34 + borrao, abs(q.y - 0.22))) : 0.0;
      cor += tinta * uCeu * janela * fresnel * (0.35 + 0.65 * exposto) * polido;
      gl_FragColor = vec4(cor, 1.0);
    }`
});

const NO_SOL = new THREE.Color(1, 0.60, 0.30); // o ar da cabine no começo da viagem
// Cor que cada parada joga para dentro da nave
const TONS = {
  Sun: [1.55, 0.98, 0.46], Mercury: [0.92, 0.88, 0.84], Earth: [0.80, 0.92, 1.05], Moon: [0.86, 0.88, 0.96], Mars: [1, 0.52, 0.32],
  Jupiter: [1, 0.84, 0.64], Saturn: [1, 0.88, 0.62], Uranus: [0.58, 0.92, 1], Pluto: [0.95, 0.80, 0.70], Venus: [1, 0.86, 0.58], Titan: [1, 0.72, 0.38], Neptune: [0.44, 0.64, 1.05]
};

export async function carregarCabine() {
  const texturas = new THREE.TextureLoader();
  const malhas = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [{ scene: modelo }, janela, interna, { luzes, brilho }] = await Promise.all([
    malhas.loadAsync(arquivo(`${PASTA}/cabine.glb`)), texturas.loadAsync(arquivo(`${PASTA}/luz_janela.webp`)), texturas.loadAsync(arquivo(`${PASTA}/luz_interna.webp`)),
    fetch(arquivo(`${PASTA}/cabine.json`)).then((r) => r.json())
  ]);
  [janela, interna].forEach((t) => { t.flipY = false; t.anisotropy = 4; });
  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 30);
  const casco = material(janela, interna);
  const telas = criarTelas();
  const vidros = [];
  modelo.updateMatrixWorld(true);
  modelo.traverse((no) => {
    if (!no.isMesh) return;
    no.frustumCulled = false;
    if (no.name === 'Placa') no.visible = false; // a marca já está no Sol, no meio da janela
    else if (telas.texturas[no.name]) {
      const t = telas.texturas[no.name];
      t.flipY = false; // o glTF conta a imagem de cima para baixo
      no.material = new THREE.MeshBasicMaterial({ map: t, color: 0x000000 });
      vidros.push(no);
    } else no.material = casco;
  });
  const legenda = criarLegenda(), luzDoPainel = criarLuzDoPainel();
  // Fecha o vão entre o painel e o piso, por onde apareciam estrelas
  const rodape = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.9), new THREE.MeshBasicMaterial({ color: 0x040506 }));
  rodape.position.set(0, -1.08, -1.05);
  // E o vão entre o piso e as paredes, que se via da porta
  const porBaixo = new THREE.Mesh(new THREE.PlaneGeometry(6, 5), rodape.material);
  porBaixo.rotation.x = -Math.PI / 2; porBaixo.position.set(0, -1.19, 0.9);
  cena.add(modelo, legenda.malha, luzDoPainel.grupo, rodape, porBaixo);

  // Luzes do painel: duas malhas instanciadas (retangulares e redondas); a cor de cada uma muda a cada quadro
  const formas = { q: new THREE.BoxGeometry(1, 1, 0.006), c: new THREE.CylinderGeometry(0.5, 0.5, 0.006, 18).rotateX(Math.PI / 2) };
  const matriz = new THREE.Matrix4(), lugar = new THREE.Vector3(), giro = new THREE.Quaternion(), tamanho = new THREE.Vector3();
  const cor = new THREE.Color(0, 0, 0), tomDeAntes = new THREE.Color(), tomDeAgora = new THREE.Color();
  const paineis = Object.entries(formas).map(([forma, geometria]) => {
    const lista = luzes.filter((l) => l.f === forma);
    const malha = new THREE.InstancedMesh(geometria, new THREE.MeshBasicMaterial(), lista.length);
    malha.frustumCulled = false;
    lista.forEach((l, i) => {
      malha.setMatrixAt(i, matriz.compose(lugar.set(...l.p), giro.set(...l.q), tamanho.set(...l.t, 1)));
      malha.setColorAt(i, cor);
    });
    cena.add(malha);
    return { malha, lista: lista.map((l, i) => ({ ...l, n: i + (forma === 'q' ? 0 : 500) })) }; // n: o número da luz no sorteio, sem repetir entre as duas formas
  });

  // Cada luz tem um papel: quase todas ficam acesas; umas piscam devagar; poucas avisam. Na virada de capítulo,
  // uma onda corre o painel: é a nave registrando a etapa.
  function brilhoDaLuz(l, desdeEntrada, desdeCapitulo, t) {
    const acende = 0.7 + (Math.abs(l.p[0]) * 0.75 + (l.g === 'teto' ? 1.2 : 0)) + acaso(l.n) * 0.5;
    const s = desdeEntrada - acende;
    if (s < 0) return 0.03;
    if (s < 0.28) return acaso(Math.floor(s * 30) + l.n) > 0.45 ? 1.5 : 0.1;
    const papel = acaso(l.n + 9);
    let v = papel < 0.55 ? 0.11 : 0.62; // metade em repouso: a tela do meio é quem chama o olho
    if (papel > 0.72) v = Math.sin(t * (1.6 + acaso(l.n + 3) * 2.6) + acaso(l.n + 5) * 6.28) > 0.1 ? 0.95 : 0.10;
    if (papel > 0.90) v = (t * 2.2 + acaso(l.n)) % 1 < 0.22 ? 1.7 : 0.07;
    const onda = desdeCapitulo - 0.4 - (l.p[0] + 1.8) * 0.26;
    return v + (desdeEntrada > 6 && onda > 0 ? Math.exp(-onda * 7) * 1.6 : 0);
  }

  let desenhada = -1;
  const olhar = new THREE.Quaternion(), angulos = new THREE.Euler();
  const tomDoOuro = new THREE.Color(1.5, 0.86, 0.26), tomDoAlerta = new THREE.Color(1.1, 0.07, 0.04), vermelha = new THREE.Color(1.9, 0.12, 0.06); // na luz da cabine e nas luzes do painel
  return {
    cena, camera,
    // relogio: a hora da voz; t: a da imagem, que com movimento reduzido fica parada em cada plano
    // trava: a meia-luz de quando tudo trava; penumbra: a vigília do Monitoramento, com as luzes baixas; susto: e, por um instante, quase apagadas; alerta: o vermelho do atraso;
    // luz: as vendas pousadas no painel, e o banho dourado quando a maior vira dinheiro
    atualizar({ t, relogio, i, voo, sol, direcaoDoSol, eixo, quadro, abertura, aspecto, corpo, giroLateral, fala, penumbra, susto, trava, alerta, luz, mundo }) {
      const s = t - ACENDE, desdeCapitulo = t - CAPITULOS[i].inicio, emPe = aspecto < 1;
      // A luz de dentro: apagada, falha por um instante, como lâmpada fria, e firma
      let pisca = 1;
      if (s < 1.9) pisca = 0;
      else if (s < 2.5) pisca = acaso(Math.floor(s * 24)) > 0.5 ? 0.8 : 0.1;
      const sirene = alerta * (0.45 + 0.55 * lerp(batidaDoAlerta(t), 0.35, luz.cargas[0].calma)); // no "Eu pago", ela para de bater
      const deDentro = brilho.interna * (0.03 + pisca * smoothstep(s, 1.9, 4.2)) * (1 - 0.62 * penumbra) * (1 - 0.55 * trava) * (1 - susto * (0.55 + 0.35 * batidaDoAlerta(t)));
      casco.uniforms.uInterna.value.setRGB(1, 0.97, 0.92).multiplyScalar(deDentro)
        .lerp(tomDoAlerta, sirene * 0.75).lerp(tomDoOuro, luz.banho * 0.7).multiplyScalar(1 + luz.pulso * 0.9);
      // A luz de fora: a cor do corpo desta parada, que chega aos poucos depois da cor do anterior
      const tom = (n, alvo) => alvo.fromArray(TONS[CAPITULOS[Math.max(n, 1)].corpo] || TONS.Sun);
      const luzDeFora = tom(i - 1, tomDeAntes).lerp(tom(i, tomDeAgora), smoothstep(desdeCapitulo, 0.6, 3.6)), acesa = smoothstep(s, 0.1, 1.6);
      // Num mundo, o céu inteiro ilumina, e não só o corpo; fora deles, o Sol. mundo: { luz, sombra, forca }
      const { forca: claro, luz: doCeu, sombra: doChao } = mundo; luzDeFora.lerp(doCeu, claro);
      casco.uniforms.uJanela.value.copy(luzDeFora).multiplyScalar(2.3 * brilho.janela * lerp(sol, afinar('janela', 1.25), claro) * acesa);
      casco.uniforms.uCeu.value.copy(luzDeFora).multiplyScalar(lerp(0.55, afinar('reflexo', 1.5), claro) * acesa);
      casco.uniforms.uInterna.value.lerp(cor.copy(doCeu).multiplyScalar(deDentro), afinar('tinge', 0.55) * claro * (1 - sirene));
      casco.uniforms.uAmbiente.value.copy(NO_SOL).multiplyScalar(afinar('cantoDoSol', 0.05)).lerp(cor.copy(doChao).multiplyScalar(afinar('canto', 0.20)), claro).multiplyScalar(acesa * (1 - 0.7 * sirene) * (1 - 0.6 * trava) * (1 - 0.7 * susto));
      casco.uniforms.uNeutra.value = lerp(0.5, 0.12, claro);
      casco.uniforms.uSol.value.copy(direcaoDoSol);
      casco.uniforms.uBrilhoDoSol.value = smoothstep(-direcaoDoSol.z, -0.25, 0.35);
      casco.uniforms.uAperto.value = emPe ? 0.13 : 0;
      const forca = 1.35 * (1 - 0.45 * penumbra) * (1 - 0.6 * trava) * (1 - 0.72 * susto);
      paineis.forEach(({ malha, lista }) => {
        lista.forEach((l, n) => {
          cor.setRGB(...CORES[l.c]).multiplyScalar(brilhoDaLuz(l, s, desdeCapitulo, t) * forca);
          malha.setColorAt(n, cor.lerp(vermelha, l.f === 'q' ? sirene : 0)); // no alerta, só as retangulares ficam vermelhas
        });
        malha.instanceColor.needsUpdate = true;
      });
      vidros.forEach((v, n) => {
        const l = s - 2.3 - n * 0.35; // cada tela liga um pouco depois da anterior, piscando
        let ligada = 1.0;
        if (l < 0) ligada = 0;
        else if (l < 0.3) ligada = 0.4 + acaso(Math.floor(l * 30)) * 0.6;
        const brilhoDela = (v.name === 'Tela_C' ? 1 : 0.8) * (1 - 0.35 * trava); // a do meio é a que se lê
        v.material.color.setScalar(ligada * brilhoDela);
      });
      const plano = planoEm(t);
      if (Math.abs(relogio - desenhada) > 0.09) { desenhada = relogio; telas.desenhar(t, relogio, i, corpo, voo.pos, emPe && !plano?.prazo); }

      const calmo = plano?.anda ? 0 : smoothstep(0.4, 0, eixo); // 1 na cadeira, perto de 0 lá fora; e parada de verdade no plano que espera
      camera.fov = abertura;
      camera.aspect = aspecto;
      // vista de fora, pela escotilha: o que está atrás da porta não entra no quadro
      camera.near = Math.max(0.05, eixo - FUNDO - 0.05); camera.far = 30 + eixo;
      camera.updateProjectionMatrix();
      legenda.escrever(fala, relogio, { emPe, quadro, abertura, aspecto });
      luzDoPainel.atualizar({ t, chega: (t - ABERTURA.aberta - 0.3) / 3.4, ...luz });
      // Nave pesada e firme: nada treme; a cabeça só respira e acompanha a curva
      // eixo: ainda entrando pela porta. O piso da cabine é inclinado em relação ao voo; quem vem de trás vem de baixo
      const x = quadro.lado + Math.sin(t * 0.31) * 0.004 * calmo - giroLateral * 0.05;
      const y = quadro.alto + Math.sin(t * 0.43 + 1) * 0.003 * calmo - eixo * SUBIDA;
      camera.position.set(x, y, eixo - quadro.frente + voo.velocidade * 0.02);
      camera.rotation.set(eixo > 0.001 ? JANELA - voo.janela : 0, 0, 0); // até sentar, a cabine inclina junto com o voo
      rodape.visible = porBaixo.visible = !plano?.piloto; // no contraplano, cortariam a pintura do corredor atrás dele
      camera.quaternion.multiply(olhar.setFromEuler(angulos.set(degToRad(quadro.olha), degToRad(quadro.vira) + giroLateral * 0.05, -voo.rolagem * 0.15, 'YXZ')));
    },
    descartar() {
      telas.descartar(); legenda.descartar(); luzDoPainel.descartar();
      [janela, interna].forEach((x) => x.dispose());
      cena.traverse((no) => { no.geometry?.dispose(); no.material?.dispose(); });
      paineis.forEach(({ malha }) => malha.dispose());
    }
  };
}
