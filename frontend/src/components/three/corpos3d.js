// Corpos feitos no Blender (tools/blender) e exportados em GLB leve: Meshopt na malha, WebP nas texturas.
// Cada GLB sai com raio 1; o tamanho na cena continua vindo da configuração de cada corpo.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { arquivo as endereco } from '../../lib/arquivo';
import { criarAtmosfera, DE_TITA } from './atmosfera';
import { comBorda } from './perto';
import { normaisDoRedondo } from './redondo';
import { soltarImagens } from './texturasLeves';

const PASTA = '/models/corpos';

// Nome do corpo na cena -> arquivo GLB
export const GLB_DO_CORPO = {
  Mercury: 'mercurio', Venus: 'venus', Earth: 'terra', Mars: 'marte', Jupiter: 'jupiter',
  Saturn: 'saturno', Uranus: 'urano', Neptune: 'netuno', Pluto: 'plutao',
  Lua: 'lua', Moon: 'lua', Phobos: 'fobos', Deimos: 'deimos', Io: 'io', Europa: 'europa',
  Ganymede: 'ganimedes', Callisto: 'calisto', Titan: 'tita', Enceladus: 'encelado', Mimas: 'mimas',
  Rhea: 'reia', Titania: 'titania', Oberon: 'oberon', Miranda: 'miranda', Triton: 'tritao', Charon: 'caronte',
  Proteus: 'mimas' // ninguém mapeou Proteu: são as crateras de Mimas, escurecidas (escurece, em NATURAL_MOONS)
};

let loader = null;
const emCarga = new Map();

// Cada modelo espera a vez dele, para não disputar a rede: a abertura só mostra a Terra e a nave; a jornada pede um mundo de cada vez (pedirCorpo); a exploração e o
// filme, todos, em fila (liberarOsOutros)
const naFrente = new Set(['terra', 'aurora']), esperando = new Map(); // arquivo -> quem o espera
let todos = false;
export function liberarOsOutros() { if (todos) return; todos = true; umDeCadaVez(); }
const PRIMEIRO = ['sol', 'sol_corte', 'jupiter', 'saturno', 'venus', 'marte', 'mercurio', 'urano', 'netuno', 'plutao']; // o que se vê de longe; depois as luas e as sondas, na ordem da cena
async function umDeCadaVez() {
  while (esperando.size) {
    const arquivo = PRIMEIRO.find((a) => esperando.has(a)) || esperando.keys().next().value, abrir = esperando.get(arquivo);
    esperando.delete(arquivo); abrir(); await carregarGlb(arquivo).catch(() => {}); await vez;
  }
}
// Corpo novo não aparece cru: antes, os programas dele são montados por fora e as fotos sobem uma por quadro, um corpo de cada vez. Sem isto, abrir a exploração parava a página por
// segundos. Quem sabe fazer é a cena (prepararCom); até ficar pronta, a peça não é desenhada
let preparo = null, vez = Promise.resolve();
export const prepararCom = (f) => { preparo = f; vez = Promise.resolve(); };
export function aparecerPronto(raizes) {
  if (!preparo) return vez;
  const f = preparo, porMaterial = new Map(), ver = (no) => { if (no.isMesh && no.material && !porMaterial.has(no.material)) porMaterial.set(no.material, no); };
  raizes.forEach((raiz) => (raiz.isMesh ? ver(raiz) : raiz.traverse(ver)));
  const pecas = [...porMaterial.values()], materiais = [...porMaterial.keys()]; materiais.forEach((m) => { m.visible = false; });
  vez = vez.then(() => f(pecas)).catch((erro) => console.warn('[corpos] preparo:', erro?.message || erro)).then(() => materiais.forEach((m) => { m.visible = true; }));
  return vez;
}
function naVez(arquivo) {
  if (todos || naFrente.has(arquivo)) return Promise.resolve();
  return new Promise((abrir) => { esperando.set(arquivo, abrir); });
}

// Um pedido por arquivo: a mesma lua aparece em volta do planeta e no anel de satélites
export function carregarGlb(arquivo) {
  if (!loader) {
    loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
  }
  if (!emCarga.has(arquivo)) {
    const carga = naVez(arquivo).then(() => loader.loadAsync(endereco(`${PASTA}/${arquivo}.glb`))).then((gltf) => {
      gltf.scene.updateMatrixWorld(true);
      return soltarImagens(gltf.scene);
    });
    // Falha de rede não fica guardada: a próxima montagem da cena tenta de novo
    carga.catch(() => emCarga.delete(arquivo));
    emCarga.set(arquivo, carga);
  }
  return emCarga.get(arquivo);
}

// Traz o modelo de um corpo agora. A promessa acaba com ele pronto para aparecer ou, se a rede falhar, com a esfera de espera no lugar
export function pedirCorpo(chave) {
  const arquivo = GLB_DO_CORPO[chave] || (chave === 'Sun' ? 'sol' : null);
  if (!arquivo) return Promise.resolve();
  naFrente.add(arquivo);
  esperando.get(arquivo)?.(); esperando.delete(arquivo);
  return carregarGlb(arquivo).catch(() => {}).then(() => vez);
}

// Cena desmontada: as imagens dos modelos já foram fechadas, então a próxima os abre de novo (o arquivo fica guardado no navegador)
export const esquecerGlbs = () => emCarga.clear();

// A malha comprimida guarda a posição em inteiros, com a escala real no nó: aqui ela volta a ser
// uma geometria comum, já no raio pedido
function geometriaNoRaio(malha, raio) {
  const geometria = malha.geometry.clone();
  const origem = geometria.getAttribute('position');
  const posicao = new Float32Array(origem.count * 3);
  const matriz = new THREE.Matrix4().makeScale(raio, raio, raio).multiply(malha.matrixWorld);
  const v = new THREE.Vector3();
  for (let i = 0; i < origem.count; i++) {
    v.fromBufferAttribute(origem, i).applyMatrix4(matriz).toArray(posicao, i * 3);
  }
  geometria.setAttribute('position', new THREE.BufferAttribute(posicao, 3));
  geometria.computeBoundingBox();
  geometria.computeBoundingSphere();
  geometria.userData = { redonda: normaisDoRedondo(geometria) };
  return geometria;
}

// Troca a esfera lisa de espera pela malha e pelo material do GLB, na mesma Mesh:
// nome, clique, rótulo e filhos continuam os mesmos
function vestirMalha(alvo, fonte, raio) {
  const espera = new THREE.Mesh(alvo.geometry, alvo.material); espera.raycast = () => {}; alvo.add(espera); // fica à vista até o corpo de verdade estar pronto
  alvo.userData.espera = espera;
  alvo.geometry = geometriaNoRaio(fonte, raio);
  alvo.material = fonte.material.clone();
  Object.values(alvo.material).forEach((x) => { if (x?.isTexture) x.anisotropy = 8; }); // perto do contorno, a foto é vista de lado
  return alvo.material;
}

// Malha nova a partir de uma peça do GLB (nuvens da Terra, anéis dos gigantes)
export function novaMalha(fonte, raio) {
  return new THREE.Mesh(geometriaNoRaio(fonte, raio), fonte.material.clone());
}

// A peça principal de cada GLB leva o nome do arquivo com inicial maiúscula (terra.glb -> Terra);
// as outras, o mesmo nome com um sufixo (Terra_Nuvens, Saturno_Anel)
export const pecaDoGlb = (cena, arquivo, sufixo = '') => cena.getObjectByName(arquivo[0].toUpperCase() + arquivo.slice(1) + sufixo);

// Veste a esfera de espera com o corpo do Blender. Sem o GLB, ela continua na cor lisa.
export function vestirCorpo(alvo, arquivo, raio, depois) {
  carregarGlb(arquivo)
    .then((cena) => {
      const jaTinha = new Set(alvo.children), material = vestirMalha(alvo, pecaDoGlb(cena, arquivo), raio), { espera } = alvo.userData;
      depois?.(material, cena);
      if (arquivo === 'tita') alvo.add(criarAtmosfera(raio, DE_TITA));
      comBorda(material, ['venus', 'jupiter', 'saturno', 'urano', 'netuno', 'tita'].includes(arquivo), arquivo);
      const novas = alvo.children.filter((x) => x.isMesh && x !== espera && !jaTinha.has(x)); // anéis, nuvens e ar
      aparecerPronto([alvo, ...novas]).then(() => { alvo.remove(espera); espera.geometry.dispose(); espera.material.dispose(); delete alvo.userData.espera; });
    })
    .catch((erro) => console.warn(`[corpos] ${arquivo}.glb não carregou:`, erro?.message || erro));
}

// Troca as peças de espera de um grupo por um modelo pronto (sondas da NASA), ajustado ao tamanho pedido
export function trocarPorModelo(grupo, arquivo, tamanho, dadosDeClique) {
  return carregarGlb(arquivo).then((cena) => {
    const modelo = cena.clone(true);
    const caixa = new THREE.Box3().setFromObject(modelo);
    const fator = tamanho / (Math.max(...caixa.getSize(new THREE.Vector3()).toArray()) || 1);
    modelo.scale.setScalar(fator);
    modelo.position.copy(caixa.getCenter(new THREE.Vector3()).multiplyScalar(-fator));
    modelo.traverse((no) => {
      if (!no.isMesh) return;
      no.userData = { ...dadosDeClique };
    });
    grupo.children.filter((filho) => filho.isMesh).forEach((espera) => {
      grupo.remove(espera);
      espera.geometry.dispose();
    });
    grupo.add(modelo);
    return modelo;
  });
}
