// Quem contracena com a nave: o comandante (traje da NASA, sem insígnias, com a marca B4), a nave vista de fora e as
// luzes da história: a carga, que é a venda a prazo; a mesma luz pousada no painel; e a carteira, com as outras vendas.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils';
import { arquivo } from '../../../lib/arquivo';
import { criarFolego } from '../../../lib/respiro';
import { semAnimacao } from '../../../lib/tela';
import { virarOEstudio, segurarBrilho } from '../acabamento';
import { abrirFoto, soltarImagens } from '../texturasLeves';
import { ASTRONAUTA, referencial } from './voo';
import { CAPITULOS } from './capitulos';
import { BERCO, LUGARES, curvaEntre } from './planos';
import { criarPiloto } from './piloto';
import { redondo, brilho, criarFita, batidaDoAlerta } from './brilho';
import { arredondar } from './arredondar';
import { criarJuntas, convite } from './juntas';
import { criarCaixaDoPeito, criarLanternas, criarVedacaoDoVisor } from './caixaDoPeito';
import { telaPequena } from './telas';

const PASTA = '/viagem';
const { lerp, smoothstep, smootherstep } = THREE.MathUtils;
const CIMA = new THREE.Vector3(0, 1, 0);
// No fim, ele cabe no vão da porta: a altura dele, em pé, e o ponto da malha que toca a soleira, atrás das coxas
const SENTADO = { altura: 0.42, apoio: new THREE.Vector3(0, -0.205, 0.10), inclina: 0.10 };
const REFLEXO_DA_TERRA = 0.75; // quanto a Terra fica de lado, em radianos, no reflexo do visor
export const CAMADA_DA_NAVE = 3; // da cápsula e do comandante: a câmera deixa de vê-los quando está dentro da nave

export async function carregarAstronauta() {
  // A pintura que fica atrás dele no contraplano. Sem esperar por ela: enquanto não chega, ou se não chegar, é preta
  const atrasDele = new THREE.Texture(), folego = criarFolego();
  atrasDele.colorSpace = THREE.SRGBColorSpace; abrirFoto(arquivo(`${PASTA}/fundo_do_piloto.webp`), true).then(({ image, flipY, onUpdate }) => Object.assign(atrasDele, { image, flipY, onUpdate, needsUpdate: true })).catch(() => {});
  const { scene: modelo } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(arquivo(`${PASTA}/astronauta.glb`));
  soltarImagens(modelo); await folego();
  // A medida do traje em pé, antes de tools/viagem/pernas_soltas.mjs: é com ela que os pontos medidos na malha valem
  const medida = new THREE.Box3(new THREE.Vector3(-0.3976, -0.9678, -0.5206), new THREE.Vector3(0.3976, 0.9678, 0.6344)), grupo = new THREE.Group();
  const doTraje = (nome) => { let m = null; modelo.traverse((no) => { if (no.isMesh && no.material.name === nome) m = no; }); return m; };
  // As peças feitas aqui foram medidas na malha de um arquivo antigo; a cada compressão, a escala da malha muda, e elas iriam parar em cima do capacete
  const pecas = new THREE.Group(); pecas.position.set(0.0004, 0.0083, 0.0569); pecas.scale.setScalar(0.9595);
  modelo.add(pecas.add(criarCaixaDoPeito(doTraje('Ombro')?.material), criarLanternas(), criarVedacaoDoVisor()));
  modelo.position.sub(medida.getCenter(new THREE.Vector3()));
  modelo.updateMatrixWorld(true);
  const escala = new THREE.Group();
  escala.add(modelo); escala.scale.setScalar(ASTRONAUTA.altura / medida.getSize(new THREE.Vector3()).y);
  grupo.add(escala); grupo.visible = false;
  const malhas = []; modelo.traverse((no) => { if (no.isMesh) malhas.push(no); });
  for (const no of malhas) if (!telaPequena() && !no.material.userData.cor) { await folego(); no.geometry = await arredondar(no.geometry, folego); } // as peças feitas aqui já nascem lisas
  malhas.forEach((no) => {
    no.raycast = () => {}; no.frustumCulled = false;
    no.material.userData.metro = no.getWorldScale(new THREE.Vector3()).x / escala.scale.x; // quanto vale, em metros do traje, uma unidade da malha
    segurarBrilho(no.material);
    if (no.material.map) no.material.map.anisotropy = 8;
    no.material.envMapIntensity = no.material.name === 'Visor' ? 2.2 : 0.35;
  });
  let reflexo = null, noVidro = 0; // noVidro: quanto o reflexo gira, fora o que ele mesmo vira
  const visor = []; modelo.traverse((no) => { if (no.isMesh && no.material.name === 'Visor') visor.push(no); });
  const formas = []; modelo.traverse((no) => { if (no.morphTargetInfluences) formas.push(no.morphTargetInfluences); }); // as de tools/viagem: [braço baixo, sentado]
  const mexer = criarJuntas(modelo);
  const apoio = SENTADO.apoio.clone().sub(medida.getCenter(new THREE.Vector3())).multiplyScalar(escala.scale.x);
  return {
    grupo, vidros: visor,
    // O traje recebe a luz do mesmo estúdio que a nave, como numa foto: branca e dura de um lado, o azul da Terra por
    // baixo, o Sol quente por trás. O resto da cena não a enxerga e continua escuro.
    iluminar(estudio) {
      modelo.traverse((no) => {
        const m = no.material;
        if (!no.isMesh || m.name === 'Visor') return;
        m.envMap = estudio.textura; m.envMapIntensity = 1.65; m.color.setScalar(0.44); // o Sol direto estouraria o branco
        if (m.userData.cor) m.color.multiply(new THREE.Color(...m.userData.cor));
        if (m.userData.acesa) m.emissiveIntensity = m.userData.acesa;
        else if (m.map && m.name !== 'Traje') { m.emissive.setScalar(1); m.emissiveMap = m.map; m.emissiveIntensity = 0.40; } // a marca se lê também na sombra
        no.onBeforeRender = virarOEstudio; m.needsUpdate = true;
      });
    },
    // Uma segunda cópia dele, para a cadeira da cabine
    pilotar: () => criarPiloto(modelo, medida, atrasDele),
    // Flutua devagar perto da escotilha, com a carga na palma da mão. sentado: { soleira, olha, ja }: no fim, na porta, virado para a câmera, balançando as pernas e chamando para dentro com a outra mão; ja: há quantos segundos
    atualizar(centro, t, visivel, sentado = null) {
      grupo.visible = visivel;
      if (!visivel) return;
      formas.forEach((f) => { f[1] = sentado ? 1 : 0; });
      grupo.scale.setScalar(sentado ? SENTADO.altura / ASTRONAUTA.altura : 1);
      if (sentado) {
        const { soleira, olha, ja } = sentado, para = olha.clone().sub(soleira), gesto = convite(ja), vai = gesto.dobra - 0.4; mexer(gesto); // o tronco vai com o braço
        grupo.rotation.set(SENTADO.inclina - 0.035 * vai, Math.atan2(para.x, para.z) - 0.10 * vai, -0.030 * vai, 'YXZ');
        visor.forEach(({ material }) => material.envMapRotation.set(0, noVidro + grupo.rotation.y, 0)); // a Terra continua no vidro, para onde quer que ele olhe
        grupo.position.copy(soleira).sub(apoio.clone().multiply(grupo.scale).applyQuaternion(grupo.quaternion));
        grupo.updateMatrixWorld(true);
        return;
      }
      const { f, r } = referencial(centro), [a, b, c] = ASTRONAUTA.lugar, [ff, fr] = ASTRONAUTA.frente;
      grupo.position.copy(centro).addScaledVector(f, a).addScaledVector(r, b).add(new THREE.Vector3(0, c + Math.sin(t * 0.5) * 0.012, 0));
      const frente = f.clone().multiplyScalar(ff).addScaledVector(r, fr).normalize();
      const solto = 1 - smoothstep(t, CAPITULOS[0].falas[3].t - 0.6, CAPITULOS[0].falas[3].t + 1.4); // sozinho no vazio, ele boia inclinado; de perto, endireita
      grupo.rotation.set(Math.sin(t * 0.37) * 0.03 + 0.20 * solto, Math.atan2(frente.x, frente.z) + Math.sin(t * 0.29) * 0.05, 0.05 + Math.sin(t * 0.33 + 1) * 0.03 - 0.34 * solto, 'YXZ');
      grupo.updateMatrixWorld(true);
    },
    // O visor espelha a cena de verdade: a Terra, o Sol e a nave, fotografados uma vez do lugar dele
    refletir(renderer, cena, terra) {
      if (!visor.length) return;
      const alvo = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType }), olho = new THREE.CubeCamera(0.02, 600, alvo);
      grupo.getWorldPosition(olho.position); olho.position.y += ASTRONAUTA.altura * 0.36;
      olho.layers.enable(CAMADA_DA_NAVE); // as seis câmeras dela dividem as mesmas camadas
      // o clarão da luz principal, que a cena não tem, entra só nesta foto. Mais forte que isto, o brilho em volta dele sai quadrado
      const { f, r } = referencial(grupo.position);
      const clarao = new THREE.Mesh(new THREE.CircleGeometry(0.34, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 7.7, 7.1), side: THREE.DoubleSide }));
      clarao.position.copy(olho.position).addScaledVector(f, 1.6).addScaledVector(r, 2.2).addScaledVector(CIMA, 1.9);
      clarao.lookAt(olho.position);
      cena.add(clarao);
      const via = grupo.visible;
      grupo.visible = false; olho.update(renderer, cena); grupo.visible = via; // ele mesmo não entra na foto
      clarao.removeFromParent(); clarao.geometry.dispose(); clarao.material.dispose();
      const gerador = new THREE.PMREMGenerator(renderer), pronto = gerador.fromCubemap(alvo.texture);
      reflexo?.dispose(); reflexo = pronto;
      gerador.dispose(); alvo.dispose();
      // Licença de cinema: no reflexo, a Terra vem para a frente dele, um pouco de lado; onde ela está de verdade, o visor ficaria preto
      const azimute = (v) => Math.atan2(v.x, v.z), daTerra = terra.clone().sub(grupo.position), [ff, fr] = ASTRONAUTA.frente;
      noVidro = REFLEXO_DA_TERRA - azimute(daTerra); const vira = azimute(f.clone().multiplyScalar(ff).addScaledVector(r, fr)) + noVidro;
      visor.forEach(({ material }) => {
        material.envMap = pronto.texture; material.envMapIntensity = 2.3; material.roughness = 0.03; material.envMapRotation.set(0, vira, 0);
        material.needsUpdate = true;
      });
    },
    // Onde a carga flutua: a um palmo da mão esquerda, entre os dedos
    maos: () => grupo.localToWorld(new THREE.Vector3(0.100, 0.168, 0.160)),
    descartar() {
      reflexo?.dispose(); atrasDele.dispose(); grupo.removeFromParent();
      modelo.traverse((no) => {
        no.geometry?.dispose();
        if (no.isMesh) { no.material.map?.dispose(); no.material.dispose(); }
      });
    }
  };
}

// O jato do motor: uma língua de luz presa ao bocal, na linha do eixo da nave, que se abre e some. Ela gira em volta do eixo, para ficar sempre de frente para a câmera
const BOCAL = -0.495, JATO = {
  vertexShader: `#include <common>
    #include <logdepthbuf_pars_vertex>
    uniform float uPulso; varying vec2 vOnde; varying float vDeLado;
    void main(){
      vOnde = vec2(position.x, 0.5 - position.y);
      vec3 sai = (modelViewMatrix * vec4(0.0, -1.0, 0.0, 0.0)).xyz; float nave = length(sai); sai /= nave;
      vec3 p = (modelViewMatrix * vec4(0.0, ${BOCAL}, 0.0, 1.0)).xyz; vDeLado = length(cross(sai, normalize(p)));
      p += sai * nave * vOnde.y * 0.95 * uPulso;
      p += normalize(cross(sai, p)) * position.x * nave * mix(0.105, 0.27, pow(vOnde.y, 0.8));
      gl_Position = projectionMatrix * vec4(p, 1.0);
    #include <logdepthbuf_vertex>
    }`,
  fragmentShader: `#include <common>
    #include <logdepthbuf_pars_fragment>
    varying vec2 vOnde; varying float vDeLado;
    void main(){
    #include <logdepthbuf_fragment>
      float x = vOnde.x * vOnde.x, v = vOnde.y;
      vec3 cor = vec3(0.26, 0.50, 1.0) * 1.5 * exp(-x * 4.5) * (1.0 - x) * exp(-v * 3.4) * (1.0 - v) + vec3(1.0, 1.12, 1.30) * 2.6 * exp(-x * 26.0) * exp(-v * 8.0);
      cor *= smoothstep(0.10, 0.75, vDeLado) * smoothstep(0.0, 0.03, v); // vista pela ponta, quem aparece é o clarão do bocal
      float forte = clamp(max(cor.r, max(cor.g, cor.b)) * 1.4, 0.0, 1.0); gl_FragColor = vec4(cor / max(forte, 0.001), forte); // o alfa diz ao mundo (../mundos) o que o jato cobre: sem ele, contra um céu claro, saía preto
    }`
};
function criarJato() {
  const malha = new THREE.Mesh(new THREE.PlaneGeometry(2, 1, 1, 24), new THREE.ShaderMaterial({ ...JATO, uniforms: { uPulso: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  malha.frustumCulled = false; malha.raycast = () => {};
  return malha;
}

// A nave dos planos de fora: cópia da cápsula, com o motor aceso
export function criarDuble(pivo) {
  const grupo = new THREE.Group(), copia = pivo.clone(true), escala = pivo.getWorldScale(new THREE.Vector3());
  copia.position.set(0, 0, 0); copia.quaternion.identity(); copia.scale.copy(escala); copia.visible = true;
  const luzes = [];
  copia.traverse((no) => {
    no.raycast = () => {}; no.layers.set(0);
    if (no.isLight) luzes.push(no);
    if (no.isMesh) no.onBeforeRender = virarOEstudio;
  });
  luzes.forEach((l) => l.removeFromParent()); // luz a mais ou a menos remonta todos os materiais
  // O motor é branco-azulado: dourado, neste filme, é só o dinheiro
  const AZUL = new THREE.Color(0.42, 0.66, 1.0), jato = criarJato(), chama = brilho(AZUL, 0.5), nucleo = brilho(new THREE.Color(2.4, 2.7, 3.1), 0.2);
  [chama, nucleo].forEach((x) => x.position.set(0, BOCAL - 0.015, 0));
  // A luz da carga aparece pelas vigias, rente ao casco: a 0,03 abaixo do meio, o raio dele é 0,214
  const VIGIAS = 5, RAIO_DAS_VIGIAS = 0.219;
  const vigias = Array.from({ length: VIGIAS }, (_, n) => {
    const v = brilho(0xffffff, 0.075), a = (n / VIGIAS) * Math.PI * 2;
    v.position.set(Math.sin(a) * RAIO_DAS_VIGIAS, -0.03, Math.cos(a) * RAIO_DAS_VIGIAS);
    return v;
  });
  grupo.add(copia, jato, chama, nucleo, ...vigias); grupo.visible = false;
  return {
    grupo,
    // aBordo: a força da luz que vai com ela; olho: de onde se olha
    atualizar(t, lugar, rumo, tamanho, apagada, aBordo, olho) {
      grupo.visible = Boolean(lugar);
      if (!lugar) return;
      grupo.position.copy(lugar); grupo.scale.setScalar(tamanho);
      grupo.quaternion.setFromUnitVectors(CIMA, rumo).multiply(new THREE.Quaternion().setFromAxisAngle(CIMA, t * 0.22)); // o bico vai na frente
      const pulso = 1 + Math.sin(t * 7) * 0.04 + Math.sin(t * 11) * 0.02;
      jato.visible = chama.visible = nucleo.visible = !apagada; jato.material.uniforms.uPulso.value = pulso;
      const deLado = olho.clone().sub(lugar).normalize().cross(rumo).length(); // 1 = a nave de perfil; 0 = vista pela ponta
      chama.material.color.copy(AZUL).multiplyScalar(lerp(2.2, 0.7, deLado));
      chama.scale.setScalar(0.42 * pulso); nucleo.scale.setScalar(lerp(0.19, 0.12, deLado) * pulso);
      vigias.forEach((v) => { v.material.color.setRGB(1, 0.88, 0.72).multiplyScalar(2.6 * aBordo); });
    },
    descartar() { grupo.removeFromParent(); jato.geometry.dispose(); [jato, chama, nucleo, ...vigias].forEach((s) => s.material.dispose()); }
  };
}

// A carga: uma luz com cauda. valor vai de 0 (promessa) a 1 (dinheiro)
const CAUDA = 92, POR_SEGUNDO = 120;
const FRIA = new THREE.Color(0.16, 0.52, 0.62), MIOLO_FRIO = new THREE.Color(0.7, 1.7, 1.9); // a nota falsa, quando se vê o que ela é
// A luz da história vive: treme de leve e risca a lente, num traço fino e deitado
const tremula = (t) => 1 + 0.035 * Math.sin(t * 7.3) + 0.025 * Math.sin(t * 12.7 + 1);
export function criarCarga() {
  const grupo = new THREE.Group(), halo = brilho(0xffffff, 1), nucleo = brilho(0xffffff, 1), risco = brilho(0xffffff, 1), cauda = criarFita(CAUDA);
  const rastro = Array.from({ length: CAUDA }, () => new THREE.Vector3());
  grupo.add(cauda.malha, halo, nucleo, risco); grupo.visible = false;
  let solta = false, antes = 0;
  const aqui = new THREE.Vector3(), anterior = new THREE.Vector3(), olho = new THREE.Vector3();
  return {
    grupo,
    // base: o corpo com que ela anda. A cauda é o caminho dela em volta dele; no espaço, seria o da órbita. forca: 0 = apagada;
    // fria: 1 = a falsa, desmascarada; porCima: a que chega a Júpiter, no céu claro dele: nada a tapa, para o clarão não sair cortado pela beira
    atualizar(lugar, { t, base, tamanho, valor, pulso, camera, forca = 1, fria = 0, porCima = false } = {}) {
      grupo.visible = Boolean(lugar);
      if (!lugar) { solta = false; return; }
      grupo.position.copy(base); aqui.copy(lugar).sub(base); anterior.copy(rastro[0]);
      // Corte de plano: a cauda recomeça no lugar novo, em vez de riscar o céu
      if (!solta || t < antes || anterior.distanceTo(aqui) > tamanho * 26) { rastro.forEach((r) => r.copy(aqui)); antes = t; }
      solta = true;
      // Tantos pontos por segundo em qualquer tela: a cauda tem sempre o mesmo comprimento. O último da fila vira o primeiro
      const passos = Math.min(Math.floor((t - antes) * POR_SEGUNDO + 1e-3), CAUDA);
      for (let k = 1; k <= passos; k++) rastro.unshift(rastro.pop().copy(anterior).lerp(aqui, k / passos));
      if (!passos) rastro[0].copy(aqui);
      else antes = passos < CAUDA ? Math.min(t, antes + passos / POR_SEGUNDO) : t; // o resto fica para o próximo quadro
      const cor = porCima ? new THREE.Color(1, 0.46, 0.05) : new THREE.Color(lerp(0.90, 1, valor), lerp(0.86, 0.62, valor), lerp(0.80, 0.18, valor)).lerp(FRIA, fria); // contra um céu claro, o ouro precisa ser mais fundo para não sair branco
      const vivo = (1 + pulso * 1.4) * tremula(t); // ela se apaga pelo alfa, que tapa o céu claro: só a cor escurecendo, ficaria uma mancha preta
      cauda.atualizar(rastro, olho.copy(camera.position).sub(base), (0.34 * tamanho) / lugar.distanceTo(camera.position));
      const andou = smoothstep(aqui.distanceTo(rastro[CAUDA - 1]), tamanho, tamanho * 4); // quase parada, a fita dobra sobre si e vira um risco
      cauda.cor.copy(cor).multiplyScalar(lerp(0.7, 1.7, valor)); cauda.forca.value = forca * andou;
      cauda.malha.visible = !semAnimacao(); // de uma foto para a outra o tempo salta, e a fita ligaria os dois lugares
      [halo, nucleo, risco, cauda.malha].forEach((s) => { s.material.blending = valor > 0.5 ? THREE.CustomBlending : THREE.AdditiveBlending; });
      [halo, nucleo, risco].forEach((s) => { s.position.copy(aqui); s.material.depthTest = !porCima; s.material.opacity = forca; });
      risco.material.color.copy(cor).multiplyScalar(lerp(0.34, 0.6, valor) * vivo); risco.scale.set(tamanho * (6.5 + pulso * 4), tamanho * 0.13, 1);
      halo.material.color.copy(cor).multiplyScalar((porCima ? 0.85 : lerp(0.55, 1.3, valor)) * vivo);
      halo.scale.setScalar(tamanho * (2.6 + pulso * 3) * (porCima ? 1.6 : 1));
      nucleo.material.color.setRGB(lerp(2.2, 2.4, valor), lerp(2.15, 2.0, valor), lerp(2.05, 1.3, valor)).lerp(MIOLO_FRIO, fria).multiplyScalar(lerp(0.7, 1.3, valor) * vivo);
      nucleo.scale.setScalar(tamanho * (porCima ? 0.5 : 0.8) * (1 + pulso * 1.4));
    },
    descartar() { grupo.removeFromParent(); [halo, nucleo, risco].forEach((s) => s.material.dispose()); cauda.descartar(); }
  };
}

// Metal polido, pintado numa bolinha: a cabine tem a luz gravada nas texturas, e nenhuma lâmpada acende o que entra depois
function metalPolido() {
  const LADO = 128, tela = document.createElement('canvas'), ctx = tela.getContext('2d');
  tela.width = tela.height = LADO;
  // De cima para baixo: o céu claro, a linha escura do horizonte e o chão, que devolve um pouco de luz
  const ceu = ctx.createLinearGradient(0, 0, 0, LADO);
  [[0, '#fff6e6'], [0.22, '#d8cfc0'], [0.40, '#4b4845'], [0.50, '#0c0d0f'], [0.62, '#1a1a1c'], [0.80, '#5a5047'], [1, '#17181b']]
    .forEach(([onde, tom]) => ceu.addColorStop(onde, tom));
  ctx.fillStyle = ceu; ctx.fillRect(0, 0, LADO, LADO);
  const textura = new THREE.CanvasTexture(tela);
  textura.colorSpace = THREE.SRGBColorSpace;
  return textura;
}

// O berço da luz é um engaste, como o de uma pedra: a base baixa, com seis parafusos, e três garras finas, que seguram o aro. O zero é o pé das garras
const ALTO_DO_ARO = 0.030, RAIO_DO_ARO = 0.046;
function criarEngaste() {
  const perfil = [[0, 0.002], [0.028, 0.002], [0.030, 0.007], [0.055, 0.007], [0.059, 0.003], [0.062, -0.004], [0.062, -0.016]].map(([r, y]) => new THREE.Vector2(r, y));
  const emVolta = (quantos, peca) => Array.from({ length: quantos }, (_, n) => peca((n + 0.25) / quantos * Math.PI * 2));
  const garra = (a) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.049, 0.004], [0.057, 0.013], [0.055, 0.023], [RAIO_DO_ARO, ALTO_DO_ARO]].map(([r, y]) => new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r))), 16, 0.0030, 10);
  const parafuso = (a) => new THREE.CylinderGeometry(0.0030, 0.0034, 0.0030, 6).translate(Math.cos(a) * 0.040, 0.0085, Math.sin(a) * 0.040);
  return mergeGeometries([new THREE.LatheGeometry(perfil.reverse(), 72), ...emVolta(3, garra), ...emVolta(6, parafuso)]);
}

// As três luzes pousadas no painel da nave, cada uma num berço, no alto da viseira do painel: a maior no meio, a menor e a falsa dos lados
const PROPORCAO = [1, 0.64, 0.64]; // o tamanho de cada uma, e o do berço dela
export function criarLuzDoPainel() {
  const grupo = new THREE.Group(), luz = () => [brilho(0xffffff, 1), brilho(0xffffff, 1), brilho(0xffffff, 1)]; // cada uma, um halo, um miolo e o risco na lente
  const cargas = LUGARES.map(luz), dinheiro = luz(), chao = brilho(0xffffff, 1);
  const BRANCA = new THREE.Color(0.90, 0.88, 0.84), MIOLO = new THREE.Color(2.2, 2.15, 2.05); // a venda a receber: branca de verdade, para a virada em ouro se ver
  const OURO = new THREE.Color(1, 0.60, 0.16), MIOLO_DE_OURO = new THREE.Color(3, 2.2, 1.0); // o dinheiro
  const RUBRA = new THREE.Color(1.5, 0.07, 0.03), MIOLO_RUBRO = new THREE.Color(3, 0.75, 0.5); // a venda atrasada
  const ACO = new THREE.Color(0x8d8a84), DOURADO = new THREE.Color(0xf3ae3e).multiplyScalar(2.1); // o aro, antes e depois de o fundo comprar
  const SAIDA = new THREE.Vector3(-1.7, 1.7, -1.9); // por onde o dinheiro deixa a janela
  const CURVA_DO_FUNDO = new THREE.Vector3(-0.35, 0.55, -3.4); // por onde ele faz a curva, lá fora
  // O berço: o engaste, escuro, o aro em cima dele e, no fundo, a lente, que acende com a luz
  const espelho = metalPolido(), metal = new THREE.MeshMatcapMaterial({ matcap: espelho, color: 0x33353a });
  const engaste = criarEngaste(), argola = new THREE.TorusGeometry(RAIO_DO_ARO, 0.0032, 16, 72), disco = new THREE.CircleGeometry(0.026, 40);
  const bercos = LUGARES.map((onde, n) => {
    const berco = new THREE.Group(), aro = new THREE.MeshMatcapMaterial({ matcap: espelho }), lente = new THREE.MeshBasicMaterial();
    const anel = new THREE.Mesh(argola, aro), fundo = new THREE.Mesh(disco, lente);
    anel.position.y = ALTO_DO_ARO; fundo.position.y = 0.0032; anel.rotation.x = Math.PI / 2; fundo.rotation.x = -Math.PI / 2;
    berco.add(new THREE.Mesh(engaste, metal), anel, fundo); berco.scale.setScalar(PROPORCAO[n]);
    berco.position.copy(onde).add(new THREE.Vector3(0, -0.080 * lerp(1, PROPORCAO[n], 0.6), 0));
    grupo.add(berco);
    return { aro, lente };
  });
  chao.position.copy(BERCO).add(new THREE.Vector3(0, -0.055, 0.03)); chao.scale.set(0.52, 0.13, 1);
  const luzes = [...cargas.flat(), ...dinheiro, chao];
  luzes.forEach((x) => { x.renderOrder = 4; });
  grupo.add(...luzes);
  // ouro: 0 = branca, 1 = dourada; vermelha: 1 = atrasada; fria: 1 = a falsa, desmascarada; acesa: de 0 a 1, pelo alfa, como em criarCarga; tamanho: o do halo
  function mostrar([halo, miolo, risco], onde, { ouro = 0, vermelha = 0, fria = 0, forca = 1, acesa, tamanho }) {
    halo.visible = miolo.visible = risco.visible = Boolean(onde) && acesa > 0;
    if (!halo.visible) return;
    [halo, miolo, risco].forEach((s) => { s.position.copy(onde); s.material.opacity = acesa; });
    halo.material.color.copy(BRANCA).lerp(OURO, ouro).lerp(FRIA, fria).lerp(RUBRA, vermelha).multiplyScalar(lerp(0.62, 1.5, Math.max(ouro, fria, vermelha)) * forca);
    halo.scale.setScalar(tamanho);
    risco.material.color.copy(halo.material.color).multiplyScalar(0.42); risco.scale.set(tamanho * 2.6, tamanho * 0.045, 1);
    miolo.material.color.copy(MIOLO).lerp(MIOLO_DE_OURO, ouro).lerp(MIOLO_FRIO, fria).lerp(MIOLO_RUBRO, vermelha).multiplyScalar(lerp(0.8, 1, ouro) * forca);
    miolo.scale.setScalar(tamanho * 0.25);
  }
  return {
    grupo,
    // chega: 0 = ainda atrás do piloto, 1 = pousadas; vendida: 1 = são do fundo, e o aro fica dourado
    // parte: o dinheiro que sai de Júpiter, na direção doFundo, e passa por cima da nave
    // cargas: a maior, a menor e a falsa, cada qual com vermelha (atrasada), calma (o vermelho para de bater), vira (virou dinheiro), vai (e se apaga), fria (perdeu a cor das nossas), acesa e pulso
    // colada: a câmera está a um palmo, e o clarão encolhe para não tomar o quadro
    atualizar({ t, chega, vendida, parte, doFundo, cargas: estados, colada }) {
      estados.forEach(({ vermelha = 0, calma = 0, vira = 0, vai = 0, fria = 0, acesa = 1, pulso = 0 }, n) => {
        const u = smootherstep(chega - n * 0.12, 0, 1), viva = (1 + pulso * 2.2) * tremula(t + n * 1.7) * (1 + vermelha * (1 - calma) * (0.7 * batidaDoAlerta(t) - 0.35)), fica = acesa * (1 - vai);
        // Vêm de trás e da direita, em arco, uma atrás da outra, e ficam boiando em cima dos berços
        const altura = lerp(-0.10, 0, u) + Math.sin(Math.PI * u) * 0.10 + Math.sin(t * 1.3 + n * 2.1) * 0.003;
        const lugar = new THREE.Vector3(lerp(0.34, 0, u), altura, lerp(1.6, 0, u)).add(LUGARES[n]);
        const tamanho = (0.34 + pulso * 0.34) * PROPORCAO[n] * (colada ? 0.55 : 1) * lerp(1, 1.5, vira);
        mostrar(cargas[n], u > 0 ? lugar : null, { ouro: vira, vermelha, fria, forca: viva * lerp(1, 0.55, vira), acesa: fica, tamanho });
        // Pousada, o clarão passa por cima de tudo, como numa lente: cortado pelo pé do berço, ele parecia de vidro
        cargas[n].forEach((x) => { x.material.depthTest = u < 1; });
        const { aro, lente } = bercos[n], brilha = u * viva * fica;
        aro.color.copy(ACO).lerp(DOURADO, n < 2 ? vendida : 0).multiplyScalar(lerp(0.5, 1, u) * (1 + pulso) * (colada ? 0.4 : 1)); // e o aro pega a luz que está em cima dele
        lente.color.copy(BRANCA).lerp(OURO, Math.max(vira, vendida * 0.6)).lerp(FRIA, fria).lerp(RUBRA, vermelha).multiplyScalar(0.03 + (colada ? 0.05 : 0.30) * brilha);
        if (n) return;
        chao.material.depthTest = u < 1;
        chao.material.color.copy(BRANCA).lerp(OURO, vira).lerp(RUBRA, vermelha).multiplyScalar(0.30 * brilha);
      });
      if (parte > 0 && parte < 1) { // o do fundo: cresce lá fora, em curva, e some atrás da moldura da janela
        const e = parte ** 1.5, caminho = curvaEntre(doFundo.clone().multiplyScalar(7), CURVA_DO_FUNDO, SAIDA, e);
        mostrar(dinheiro, caminho, { ouro: 1, acesa: smoothstep(parte, 0, 0.15), tamanho: lerp(0.75, 1.15, e) });
      } else mostrar(dinheiro, null, {});
    },
    descartar() {
      luzes.forEach((x) => x.material.dispose());
      [engaste, argola, disco, metal, espelho, ...bercos.flatMap(({ aro, lente }) => [aro, lente])].forEach((x) => x.dispose());
    }
  };
}

const PONTO_DE_LUZ = {
  vertexShader: `#include <common>
    #include <logdepthbuf_pars_vertex>
    attribute float aTam; attribute vec3 aCor; uniform float uAltura, uMenor, uMaior, uClaro; varying vec3 vCor;
    void main(){ vCor = aCor; vec4 v = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * v;
      gl_PointSize = aTam > 0.0 ? clamp(aTam * (1.0 + 1.4 * uClaro) * uAltura * projectionMatrix[1][1] / max(-v.z, 0.01), uMenor * (1.0 + 3.0 * uClaro), uMaior) : 0.0;
    #include <logdepthbuf_vertex>
    }`,
  fragmentShader: `#include <common>
    #include <logdepthbuf_pars_fragment>
    uniform sampler2D tPonto; uniform float uClaro; uniform vec3 uEmVolta; varying vec3 vCor; void main(){
    #include <logdepthbuf_fragment>
      vec2 q = gl_PointCoord * 2.0 - 1.0; float d = dot(q, q), some = 1.0 - smoothstep(0.64, 1.0, d), aura = 0.42 * exp(-d * 4.0) * some;
      float acesa = max(exp(-d * 26.0), 0.7 * exp(-abs(q.y) * 30.0 - q.x * q.x * 4.0) * some); // o miolo e o risco na lente, como as três da nave
      gl_FragColor = mix(vec4(vCor * texture2D(tPonto, gl_PointCoord).a, 0.0), vec4(mix(uEmVolta * aura, vec3(1.8), acesa), max(acesa, aura)), uClaro); } // no escuro, ela soma; num céu claro, só se vê branca com uma sombra em volta`
};
function pontosDeLuz(quantos, menor, maior) {
  const g = new THREE.BufferGeometry();
  [['position', 3], ['aCor', 3], ['aTam', 1]].forEach(([nome, n]) => g.setAttribute(nome, new THREE.BufferAttribute(new Float32Array(quantos * n), n)));
  // uAltura: meia altura da tela, em pontos; uMenor e uMaior: os limites do tamanho de cada luz, também em pontos
  const uniforms = { tPonto: { value: redondo() }, uClaro: { value: 0 }, uEmVolta: { value: new THREE.Color() }, uAltura: { value: 900 }, uMenor: { value: menor }, uMaior: { value: maior } };
  const m = new THREE.ShaderMaterial({ ...PONTO_DE_LUZ, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms });
  const malha = new THREE.Points(g, m);
  malha.frustumCulled = false; malha.raycast = () => {}; malha.visible = false;
  return malha;
}

// A carteira: as outras vendas, cada uma uma luz em volta do planeta. Todas em dia: a que atrasa é a nossa, na cabine
const LUZES = 64;
export function criarCarteira() {
  const malha = pontosDeLuz(LUZES, 2, 90), { position, aCor, aTam } = malha.geometry.attributes;
  // Quatro números ao acaso por luz, sempre os mesmos: onde começa, a que distância, altura e velocidade, e o brilho
  const sorte = Array.from({ length: LUZES * 4 }, (_, n) => { const x = Math.sin(n * 91.7 + 3.1) * 43758.5453; return x - Math.floor(x); });
  const eixo = new THREE.Vector3(0.28, 1, 0.12).cross(new THREE.Vector3(0, 1, 0)).normalize(); // as órbitas ficam inclinadas em volta dele
  const p = new THREE.Vector3(), cor = new THREE.Color();
  return {
    malha,
    // claro: quanto o céu do mundo cobre o preto; sombra: a cor escura dele
    atualizar(visivel, { t, centro, raio, altura, claro = 0, sombra }) {
      malha.visible = visivel;
      if (!visivel) return;
      malha.material.uniforms.uClaro.value = claro; if (sombra) malha.material.uniforms.uEmVolta.value.set(sombra);
      malha.material.uniforms.uAltura.value = altura / 2;
      for (let n = 0; n < LUZES; n++) {
        const [a, b, c, d] = sorte.slice(n * 4, n * 4 + 4), r = raio * (1.5 + b * 2.3), giro = a * 6.283 + t * (0.05 + 0.05 * c);
        p.set(Math.cos(giro) * r, (c - 0.5) * raio * 0.9, Math.sin(giro) * r).applyAxisAngle(eixo, 0.5).add(centro);
        position.setXYZ(n, p.x, p.y, p.z);
        cor.setRGB(1, 0.86, 0.68).multiplyScalar(0.55 + 0.5 * d); // brancas: ainda a receber
        aCor.setXYZ(n, cor.r, cor.g, cor.b);
        aTam.setX(n, raio * (0.045 + 0.045 * d));
      }
      position.needsUpdate = aCor.needsUpdate = aTam.needsUpdate = true;
    },
    descartar() { malha.removeFromParent(); malha.geometry.dispose(); malha.material.dispose(); }
  };
}
