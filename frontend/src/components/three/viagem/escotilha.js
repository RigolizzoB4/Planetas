// Escotilha da Aurora 7: a porta por onde a câmera entra. Só existe durante a viagem.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { arquivo } from '../../../lib/arquivo';
import { abrirFoto } from '../texturasLeves';
import { encarar, ABERTURA, PORTA } from './voo';

const PASTA = '/viagem';

const RAIO = 0.112, DOBRADICA = RAIO + 0.03;
const { smootherstep, smoothstep } = THREE.MathUtils;

// Furo redondo no casco, para a cabine aparecer por ele: as malhas da cápsula deixam de ser desenhadas dentro de
// um cilindro no eixo da porta. Com raio 0 a cápsula volta a ser inteira.
const furo = { raio: { value: 0 }, paraAPorta: { value: new THREE.Matrix4() } };
function furar(material) {
  if (material.userData.furado) return;
  material.userData.furado = true;
  const antes = material.onBeforeCompile, chave = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    antes(shader, renderer); // o acabamento do casco
    shader.uniforms.uFuro = furo.raio;
    shader.uniforms.uParaAPorta = furo.paraAPorta;
    shader.vertexShader = `uniform mat4 uParaAPorta; varying vec3 vNaPorta;\n${shader.vertexShader}`
      .replace('#include <project_vertex>', '#include <project_vertex>\n vNaPorta = (uParaAPorta * modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = `uniform float uFuro; varying vec3 vNaPorta;\n${shader.fragmentShader}`
      .replace('void main() {', 'void main() {\n if (vNaPorta.z > -0.75 && vNaPorta.z < 0.15 && length(vNaPorta.xy) < uFuro) discard;');
  };
  material.customProgramCacheKey = () => `${chave} furado`;
  material.needsUpdate = true;
}

// Deixa o casco pronto para ser furado antes da viagem, para o programa não ser montado no meio dela
export const prepararCasco = (pivo) => pivo.traverse((no) => { if (no.isMesh) [].concat(no.material).forEach(furar); });

// A abertura: um disco que mostra a cabine, desenhada à parte com a mesma câmera (ver viagem.js). Como ele está na cena,
// a porta e o batente passam na frente dele, e a travessia não tem corte.
function criarAbertura() {
  const material = new THREE.ShaderMaterial({
    uniforms: { tDentro: { value: null }, uTela: { value: new THREE.Vector2(1, 1) } },
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform sampler2D tDentro; uniform vec2 uTela;
      void main(){
        #include <logdepthbuf_fragment>
        gl_FragColor = vec4(texture2D(tDentro, gl_FragCoord.xy / uTela).rgb, 1.0); }`
  });
  const disco = new THREE.Mesh(new THREE.CircleGeometry(RAIO + 0.006, 72), material);
  disco.position.z = -0.012; disco.raycast = () => {}; disco.visible = false;
  return disco;
}

// O vão atrás dele no último plano, com a luz quente da cabine no fundo. Desenhar a cabine inteira, como na entrada, sairia caro para o pouco que ele deixa ver
function criarVao() {
  const fundo = [[RAIO + 0.006, -0.012, 0.05], [RAIO + 0.006, -0.05, 0.10], [0.165, -0.07, 0.16], [0.165, -0.19, 0.42], [0.10, -0.215, 0.80], [0.001, -0.22, 1]];
  const g = new THREE.LatheGeometry(fundo.map(([r, z]) => new THREE.Vector2(r, z)), 40).rotateX(Math.PI / 2), quantos = g.attributes.position.count, luz = new Float32Array(quantos * 3);
  for (let n = 0; n < quantos; n++) luz.set([1.05, 0.62, 0.30].map((c) => c * fundo[n % fundo.length][2]), n * 3);
  const vao = new THREE.Mesh(g.setAttribute('color', new THREE.BufferAttribute(luz, 3)), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  vao.raycast = () => {}; vao.visible = false;
  return vao;
}

// Batente, porta e volante modelados no Blender (tools/viagem/escotilha.py), com a luz assada
export async function carregarEscotilha() {
  const malhas = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [brilho, escotilha, luz] = await Promise.all([
    fetch(arquivo(`${PASTA}/cabine.json`)).then((r) => r.json()).then((dados) => dados.brilho),
    malhas.loadAsync(arquivo(`${PASTA}/escotilha.glb`)), abrirFoto(arquivo(`${PASTA}/luz_escotilha.webp`))
  ]);
  const descartaveis = [luz];
  luz.anisotropy = 8;
  const metal = new THREE.MeshBasicMaterial({ map: luz, color: new THREE.Color(0.90, 0.96, 1.05).multiplyScalar(brilho.escotilha * 1.2), side: THREE.DoubleSide });
  descartaveis.push(metal);
  metal.onBeforeCompile = (shader) => {
    // a textura guarda a raiz da luz (e mais contraste: as frestas afundam, o metal claro segura o brilho)
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      vec3 luzAssada = diffuse * sampledDiffuseColor.rgb * sampledDiffuseColor.rgb;
      // casca da pintura: um grão que some antes de virar cintilação, e quebra as manchas largas da textura
      vec2 casca = vMapUv * 2200.0; float longeDaCasca = 1.0 - smoothstep(0.5, 1.6, max(fwidth(casca.x), fwidth(casca.y)));
      luzAssada *= 1.0 + 0.11 * longeDaCasca * (fract(sin(dot(floor(casca), vec2(12.9898, 78.233))) * 43758.5453) - 0.5);
      diffuseColor.rgb = luzAssada * mix(0.55, 1.0, smoothstep(0.0, 0.10, max(luzAssada.r, luzAssada.g)));`);
  };
  // A malha comprimida traz escala no próprio nó: cada peça vai dentro de um grupo com a origem dela
  const separar = (nome, x, z) => {
    escotilha.scene.updateMatrixWorld(true);
    const malha = escotilha.scene.getObjectByName(nome), grupo = new THREE.Group();
    malha.traverse((no) => { if (no.isMesh) { no.material = metal; no.raycast = () => {}; descartaveis.push(no.geometry); } });
    grupo.attach(malha);
    grupo.position.set(x, 0, z);
    return grupo;
  };
  const porta = separar('Porta', -DOBRADICA, 0.044), volante = separar('Volante', 0, 0);
  // o volante gira no próprio eixo, que é o meio da porta
  volante.children[0].position.x -= DOBRADICA; volante.position.set(DOBRADICA, 0, 0);
  porta.add(volante);
  const vao = criarVao(); descartaveis.push(vao.geometry, vao.material);
  return { batente: separar('Batente', 0, 0), porta, volante, abertura: criarAbertura(), vao, descartar() { descartaveis.forEach((x) => x.dispose()); } };
}

// Juntas das chapas e fileiras de rebites: a cápsula é lisa demais para ser vista de perto. O casco é um cone (medido
// na malha: raio 0,312 na altura -0,27, que cai 0,404 por unidade), então elas saem da conta, com a porta no meio da chapa.
const QUEDA = 0.404;
const raioDoCasco = (y) => 0.3117 - QUEDA * (y + 0.27);
function marcarJuntas(pivo, centro, porta, normal) {
  const grupo = new THREE.Group(), rebitesEm = [];
  const junta = new THREE.MeshStandardMaterial({ color: 0x1d1e22, roughness: 0.95 });
  const noCasco = (a, y) => { const r = raioDoCasco(y) + 0.0005; return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); };
  const daPorta = porta.clone().sub(centro), azimute = Math.atan2(daPorta.z, daPorta.x);
  // Longe da moldura e fora do eixo da porta
  const livreEm = (p) => {
    const d = p.clone().sub(daPorta);
    return d.length() > RAIO + 0.075 && d.addScaledVector(normal, -d.dot(normal)).length() > RAIO + 0.03;
  };
  // Desenha a junta só onde ela está livre, em quantos trechos forem precisos
  const tracar = (caminho) => {
    let trecho = [];
    [...caminho, null].forEach((p) => {
      if (p && livreEm(p)) { trecho.push(p); return; }
      if (trecho.length > 1) {
        const malha = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(trecho), trecho.length * 2, 0.0018, 6), junta);
        malha.raycast = () => {};
        grupo.add(malha);
      }
      trecho = [];
    });
  };
  const BASE = -0.262, TOPO = 0.135;
  [BASE, TOPO].forEach((y) => {
    tracar(Array.from({ length: 73 }, (_, n) => noCasco(azimute + (n / 72) * Math.PI * 2, y)));
    for (let n = 0; n < 48; n++) rebitesEm.push(noCasco(azimute + ((n + 0.5) / 48) * Math.PI * 2, y + (y < 0 ? 0.012 : -0.012)));
  });
  for (let n = 0; n < 8; n++) {
    const a = azimute + ((n + 0.5) / 8) * Math.PI * 2;
    const caminho = Array.from({ length: 25 }, (_, k) => noCasco(a, THREE.MathUtils.lerp(BASE, TOPO, k / 24)));
    tracar(caminho);
    caminho.filter((_, k) => k % 3 === 1).forEach(({ y }) => [-1, 1].forEach((l) => rebitesEm.push(noCasco(a + (l * 0.012) / raioDoCasco(y), y))));
  }
  const rebitesVisiveis = rebitesEm.filter(livreEm);
  const rebites = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0026, 8, 6), new THREE.MeshStandardMaterial({ color: 0x8f8a80, metalness: 0.6, roughness: 0.45 }), rebitesVisiveis.length);
  rebitesVisiveis.forEach((p, n) => rebites.setMatrixAt(n, new THREE.Matrix4().makeTranslation(p.x, p.y, p.z)));
  rebites.frustumCulled = false; rebites.raycast = () => {};
  grupo.add(rebites);
  grupo.position.copy(centro); // ainda solto no mundo, com a cápsula em pé
  grupo.updateMatrixWorld(true);
  pivo.attach(grupo);
  return grupo;
}

// Prende a escotilha no casco, do lado que a direção dada aponta. O lugar sai da medida do cone, e não de um raio
// lançado nele: assim não depende de parafuso, janela ou quadro atrasado no caminho.
export function criarEscotilha(pivo, direcao, peca) {
  pivo.updateWorldMatrix(true, true);
  const centro = pivo.getWorldPosition(new THREE.Vector3());
  prepararCasco(pivo); // antes de a porta entrar no pivô: nela não há furo
  const ponto = centro.clone().addScaledVector(direcao, raioDoCasco(PORTA.alto)).add(new THREE.Vector3(0, PORTA.alto, 0));
  const normal = direcao.clone().setY(QUEDA).normalize();

  const grupo = new THREE.Group();
  const { batente, porta, volante, abertura: disco, vao } = peca;
  grupo.add(batente, porta, disco, vao);
  grupo.position.copy(ponto);
  grupo.lookAt(ponto.clone().add(normal)); // ainda solto no mundo: +z sai do casco
  grupo.updateMatrixWorld(true);
  pivo.attach(grupo);
  const juntas = marcarJuntas(pivo, centro, ponto, normal);
  furo.raio.value = RAIO + 0.012;

  const comoVeio = pivo.quaternion.clone();
  return {
    // a porta fica voltada para onde a câmera vem, por mais que a Terra gire
    virarPara: (direcaoDaCamera) => encarar(pivo, new THREE.Vector3(0, 0, 1).transformDirection(grupo.matrixWorld), direcaoDaCamera),
    lugar: () => ({
      ponto: grupo.localToWorld(new THREE.Vector3(0, 0, 0.02)),
      normal: new THREE.Vector3(0, 0, 1).transformDirection(grupo.matrixWorld)
    }),
    luzDoSol: () => grupo.localToWorld(new THREE.Vector3(-1.15, 0.35, 0.05)), // do lado do Sol, quase de perfil
    luz: () => grupo.localToWorld(new THREE.Vector3(0.55, 0.45, 0.9)), // de onde vem a luz que separa o casco do fundo
    soleira: () => grupo.localToWorld(new THREE.Vector3(0, -0.116, 0.036)), // a beira de baixo, onde ele se senta no fim
    deDentro: () => grupo.localToWorld(new THREE.Vector3(0, 0.05, -0.06)),
    // vista: a cabine desenhada à parte, ou null enquanto a porta está fechada; oVao: no último plano, só o vão, atrás dele
    atualizar(t, vista, tela, oVao = false) {
      grupo.updateWorldMatrix(true, false);
      furo.paraAPorta.value.copy(grupo.matrixWorld).invert();
      volante.rotation.z = smootherstep(t, ABERTURA.volante, ABERTURA.porta) * Math.PI * 2.4;
      // solta com um estalo, hesita e abre
      const u = (t - ABERTURA.porta) / (ABERTURA.aberta - ABERTURA.porta);
      porta.rotation.y = -(smoothstep(u, 0, 0.12) * 0.05 + smootherstep(u, 0.14, 1) * 2.2);
      disco.visible = Boolean(vista); vao.visible = oVao;
      disco.material.uniforms.tDentro.value = vista;
      disco.material.uniforms.uTela.value.copy(tela);
    },
    descartar() {
      furo.raio.value = 0; pivo.quaternion.copy(comoVeio);
      [batente, porta, disco, vao, grupo, juntas].forEach((g) => g.removeFromParent()); // as peças ficam para a próxima viagem
      juntas.traverse((no) => { no.dispose?.(); no.geometry?.dispose(); no.material?.dispose(); });
    }
  };
}
