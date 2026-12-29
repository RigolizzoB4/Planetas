// Pedras do cinturão, em volta do caminho da nave: três formas lascadas, com o relevo de verdade das terras altas da Lua
// projetado por três lados (tools/blender/mapas_nasa.py, "rocha").
import * as THREE from 'three';
import { arquivo } from '../../../lib/arquivo';
import { criarFolego } from '../../../lib/respiro';
import { abrirFoto } from '../texturasLeves';

const CIMA = new THREE.Vector3(0, 1, 0), QUANTAS = 170, FORMAS = 3;
const acaso = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// Um bloco: esfera cortada por planos ao acaso, achatada e com ondulação larga; os detalhes ficam com a textura
function bloco(semente, fino) {
  // Os pontos iguais se juntam: a chave é o lugar deles, em décimos de milésimo
  const crua = new THREE.IcosahedronGeometry(1, fino).getAttribute('position'), vistos = new Map(), indice = [], pontos = [], casa = (x) => Math.round(x * 1e4) + 1e4, LADO = 20001;
  for (let n = 0; n < crua.count; n++) {
    const x = crua.getX(n), y = crua.getY(n), z = crua.getZ(n), chave = (casa(x) * LADO + casa(y)) * LADO + casa(z);
    if (!vistos.has(chave)) { vistos.set(chave, vistos.size); pontos.push(x, y, z); }
    indice.push(vistos.get(chave));
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pontos, 3)).setIndex(indice), p = g.getAttribute('position'), v = new THREE.Vector3(), a = (n) => acaso(semente * 100 + n);
  // Cada corte: para que lado olha e a que distância do centro passa
  const cortes = Array.from({ length: 13 }, (_, n) => [new THREE.Vector3(a(n) - 0.5, a(n + 20) - 0.5, a(n + 40) - 0.5).normalize(), 0.58 + 0.34 * a(n + 60)]);
  for (let n = 0; n < p.count; n++) {
    v.fromBufferAttribute(p, n);
    let r = 1; // o ponto recua até o corte mais fundo que passa por ele
    cortes.forEach(([normal, longe]) => { const c = v.dot(normal); if (c > 0.01) r = Math.min(r, longe / c); });
    const onda = Math.sin(v.x * 5 + semente * 3) * Math.sin(v.y * 4.3 + 1) * Math.sin(v.z * 4.7 + semente);
    v.multiplyScalar(r * (1 + 0.07 * onda));
    p.setXYZ(n, v.x, v.y * (0.72 + 0.2 * a(80)), v.z * (0.62 + 0.3 * a(81)));
  }
  g.computeVertexNormals();
  return g;
}

export function criarPedras() {
  const textura = { value: null }, material = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.tRocha = textura;
    shader.vertexShader = `varying vec3 vPedra, vLado; varying mat3 vVista;\n${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
      float tamanho = length(instanceMatrix[0].xyz); vPedra = position * tamanho * 4.2 + instanceMatrix[3].xyz * 3.7; vLado = normal; vVista = normalMatrix * (mat3(instanceMatrix) / tamanho);`);
    shader.fragmentShader = `uniform sampler2D tRocha; varying vec3 vPedra, vLado; varying mat3 vVista;\n${shader.fragmentShader}`
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 lado = normalize(vLado), quanto = pow(abs(lado), vec3(5.0)); quanto /= quanto.x + quanto.y + quanto.z;
        vec3 px = texture2D(tRocha, vPedra.zy).rgb, py = texture2D(tRocha, vPedra.xz).rgb, pz = texture2D(tRocha, vPedra.xy).rgb;
        diffuseColor.rgb *= 0.30 + 1.45 * pow(px.b * quanto.x + py.b * quanto.y + pz.b * quanto.z, 1.5);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 tx = px * 2.0 - 1.0, ty = py * 2.0 - 1.0, tz = pz * 2.0 - 1.0;
        normal = normalize(vVista * normalize(lado + 1.25 * (vec3(0.0, tx.g, tx.r) * quanto.x + vec3(ty.r, 0.0, ty.g) * quanto.y + vec3(tz.r, tz.g, 0.0) * quanto.z)));`);
  };
  const grupo = new THREE.Group(), apoio = new THREE.Object3D(), rumo = (p) => Math.atan2(p.z, p.x);
  let rumoDeAntes = 0;
  grupo.visible = false;
  // De cada forma, uma parte com a malha fina, para as pedras grandes, e o resto com a leve
  const malhas = Array.from({ length: FORMAS * 2 }, (_, n) => {
    const m = new THREE.InstancedMesh(new THREE.BufferGeometry(), material, QUANTAS); // a forma chega com a textura (carregar): elas só aparecem minutos depois, e esculpi-las custa
    m.frustumCulled = false; m.raycast = () => {};
    m.setColorAt(0, new THREE.Color(1, 1, 1)); // com cor desde já, para o ensaio montar o programa certo
    grupo.add(m);
    return m;
  });
  const carregar = async () => {
    const folego = criarFolego(0);
    for (const [n, m] of malhas.entries()) { await folego(); m.geometry = bloco(1 + (n % FORMAS), n < FORMAS ? 13 : 5); }
    const t = await abrirFoto(arquivo('/textures/alta/rocha.webp'), true); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; textura.value = t;
  };
  return {
    grupo, carregar, textura,
    // Espalha as pedras num tubo em volta do trecho, deixando livre o meio, por onde a nave passa, o caminho da câmera (olhos)
    // e a frente do planeta: ali elas pareceriam coladas nele
    espalhar(de, ate, olhos, { centro, raio }) {
      rumoDeAntes = rumo(de);
      const eixo = ate.clone().sub(de), a = eixo.clone().normalize().cross(CIMA).normalize(), b = a.clone().cross(eixo).normalize(); // a e b: os dois lados do tubo
      const conta = malhas.map(() => 0), cor = new THREE.Color();
      for (let n = 0; n < QUANTAS; n++) {
        // Em que volta do tubo e a que distância do meio; as de longe podem ser maiores
        const volta = acaso(n) * 6.283, longe = 0.42 + acaso(n + 500) ** 1.6 * 4.6;
        const tam = 0.016 + acaso(n + 900) ** 3 * 0.17 * Math.min(longe, 1.6);
        const qual = (n % FORMAS) + (tam > 0.04 ? 0 : FORMAS), malha = malhas[qual]; // as grandes, na malha fina
        apoio.position.copy(de).addScaledVector(eixo, acaso(n + 1300) * 1.5 - 0.1).addScaledVector(a, Math.cos(volta) * longe).addScaledVector(b, Math.sin(volta) * longe * 0.7);
        const atrapalha = (olho) => {
          const pedra = apoio.position.clone().sub(olho), planeta = centro.clone().sub(olho), perto = pedra.length();
          return perto < 0.9 + tam * 9 || pedra.angleTo(planeta) < 1.12 * Math.asin(raio / planeta.length()) + tam / perto;
        };
        if (olhos.some(atrapalha)) continue;
        apoio.rotation.set(acaso(n + 1) * 6, acaso(n + 2) * 6, acaso(n + 3) * 6); apoio.scale.setScalar(tam); apoio.updateMatrix();
        const v = 0.62 + acaso(n + 7) * 0.5, quente = acaso(n + 11) * 0.06; // cinza mais claro ou mais escuro, puxado para o quente ou para o frio
        malha.setMatrixAt(conta[qual], apoio.matrix);
        malha.setColorAt(conta[qual], cor.setRGB((0.47 + quente) * v, 0.43 * v, (0.395 - quente) * v));
        conta[qual] += 1;
      }
      malhas.forEach((m, n) => {
        m.count = conta[n];
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      });
    },
    // O trecho gira com Júpiter em volta do Sol, e as pedras vão junto: paradas no espaço, entrariam no caminho da câmera
    acompanhar(de) { grupo.rotation.y = rumoDeAntes - rumo(de); },
    descartar() {
      grupo.removeFromParent();
      malhas.forEach((m) => { m.geometry.dispose(); m.dispose(); });
      material.dispose(); textura.value?.dispose();
    }
  };
}
