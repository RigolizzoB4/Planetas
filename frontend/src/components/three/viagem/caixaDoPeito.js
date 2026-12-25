// O que no modelo da NASA é só pintado e, de perto, parecia um desenho: a caixa de comando no peito, com volume, uma tela, três botões de girar,
// as mangueiras e a marca; as lanternas do capacete; e a borracha do visor. Medidas em unidades da malha do traje (ele tem duas de altura).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils';

const em = (g, x, y, z, rx = 0, rz = 0) => (g.index ? g.toNonIndexed() : g).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, rz)).setPosition(x, y, z));
const bloco = (w, h, d, raio) => new RoundedBoxGeometry(w, h, d, 3, raio);
const DEITADO = Math.PI / 2;

function telinha() {
  const tela = document.createElement('canvas'), ctx = tela.getContext('2d');
  tela.width = 256; tela.height = 96;
  ctx.fillStyle = '#07090c'; ctx.fillRect(0, 0, 256, 96);
  ctx.fillStyle = '#F3AE3E'; ctx.font = "600 34px 'Exo 2', sans-serif"; ctx.fillText('AURORA 7', 18, 42);
  [0.92, 0.64].forEach((v, n) => { ctx.fillStyle = '#3a3020'; ctx.fillRect(18, 56 + n * 16, 220, 8); ctx.fillStyle = '#9fd8c8'; ctx.fillRect(18, 56 + n * 16, 220 * v, 8); });
  const t = new THREE.CanvasTexture(tela); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// cor: a do material, que o traje escurece conforme a cena
const fazerPecas = (grupo) => (nome, cor, outros, geometrias) => {
  const m = new THREE.MeshStandardMaterial({ name: nome, roughness: 0.8, ...outros }); m.userData.cor = cor;
  const malha = new THREE.Mesh(geometrias.length > 1 ? mergeGeometries(geometrias) : geometrias[0], m);
  grupo.add(malha); return malha;
};

// emblema: o material da marca no ombro, repetido aqui
export function criarCaixaDoPeito(emblema) {
  const grupo = new THREE.Group(), peca = fazerPecas(grupo);
  const mangueira = (lado) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.120, -0.030, 0.000], [0.142, -0.050, -0.002], [0.150, -0.100, -0.016], [0.142, -0.170, -0.030]].map(([x, y, z]) => new THREE.Vector3(x * lado, y, z))), 20, 0.0095, 12);
  peca('Capa', [0.86, 0.84, 0.79], { roughness: 0.88 }, [em(bloco(0.236, 0.176, 0.050, 0.012), 0, 0, 0), em(bloco(0.206, 0.018, 0.058, 0.006), 0, -0.004, 0.002)]);
  peca('Painel', [0.13, 0.135, 0.15], { roughness: 0.5 }, [em(bloco(0.206, 0.070, 0.012, 0.005), 0, 0.044, 0.027), ...[-1, 1].map((l) => em(mangueira(l), 0, 0, 0))]);
  peca('Metal', [0.80, 0.80, 0.82], { roughness: 0.32, metalness: 0.75 }, [
    ...[0.022, 0.052, 0.082].flatMap((x) => [em(new THREE.CylinderGeometry(0.0105, 0.0120, 0.016, 28), x, 0.046, 0.040, DEITADO), em(bloco(0.0035, 0.019, 0.006, 0.0012), x, 0.046, 0.050)]),
    ...[-1, 1].map((l) => em(new THREE.CylinderGeometry(0.0135, 0.0135, 0.022, 28), 0.121 * l, -0.030, 0, 0, DEITADO)),
    ...[[-0.098, 0.074], [0.098, 0.074], [-0.098, -0.076], [0.098, -0.076]].map(([x, y]) => em(new THREE.CylinderGeometry(0.0042, 0.0042, 0.004, 16), x, y, 0.026, DEITADO))
  ]);
  const tela = telinha();
  peca('Tela', [0.5, 0.5, 0.5], { roughness: 0.15, map: tela, emissive: 0xffffff, emissiveMap: tela }, [em(new THREE.PlaneGeometry(0.088, 0.033), -0.050, 0.046, 0.0336)]).material.userData.acesa = 0.85;
  if (emblema?.map) {
    const marca = new THREE.Mesh(new THREE.PlaneGeometry(0.092, 0.0647), emblema), { uv } = marca.geometry.attributes;
    for (let n = 0; n < uv.count; n++) uv.setY(n, 1 - uv.getY(n)); // a imagem veio do GLB, com o alto em baixo
    marca.position.set(0, -0.050, 0.0256); grupo.add(marca);
  }
  grupo.position.set(0, 0.400, 0.072); grupo.rotation.x = -0.05;
  return grupo;
}

// A borracha que veda o visor, de um lado a outro, por baixo: a abertura do modelo tem poucos lados, e a quina de cada um aparecia. Medida na malha, do meio para a direita
const VEDACAO = [[0, 0.6223, -0.0181], [0.0182, 0.6237, -0.0190], [0.0369, 0.6259, -0.0203], [0.0554, 0.6296, -0.0224], [0.0734, 0.6358, -0.0260], [0.0917, 0.6426, -0.0303], [0.1087, 0.6522, -0.0361],
  [0.1254, 0.6633, -0.0435], [0.1414, 0.6759, -0.0555], [0.1553, 0.6911, -0.0651], [0.1683, 0.7076, -0.0764], [0.1787, 0.7260, -0.0947], [0.1883, 0.7454, -0.1176]];
export function criarVedacaoDoVisor() {
  const curva = new THREE.CatmullRomCurve3([...VEDACAO.slice(1).reverse().map(([x, y, z]) => new THREE.Vector3(-x, y, z + 0.003)), ...VEDACAO.map(([x, y, z]) => new THREE.Vector3(x, y, z + 0.003))]);
  const m = new THREE.MeshStandardMaterial({ name: 'Vedacao', roughness: 0.55 }); m.userData.cor = [0.16, 0.16, 0.17];
  return new THREE.Mesh(new THREE.TubeGeometry(curva, 96, 0.0050, 10), m);
}

// As três lanternas na testa do capacete: corpo, aro e lente, sobre uma placa escura que tapa as pintadas, que a aba cortava ao meio. Cada uma, o meio da lente
const LANTERNAS = [[-0.0425, 0.9125, 0.099], [0, 0.9145, 0.101], [0.0425, 0.9125, 0.099]], CAI = 0.40; // CAI: quanto elas olham para baixo, em radianos
function sete() { // a lente: sete luzes pequenas, apagadas, cada uma no espelho dela
  const tela = document.createElement('canvas'), ctx = tela.getContext('2d');
  tela.width = tela.height = 128; ctx.fillStyle = '#0b0c0f'; ctx.fillRect(0, 0, 128, 128);
  [[0, 0], ...Array.from({ length: 6 }, (_, n) => [Math.cos(n * 1.0472 + 0.5236) * 39, Math.sin(n * 1.0472 + 0.5236) * 39])].forEach(([x, y]) => {
    const g = ctx.createRadialGradient(64 + x, 64 + y, 0, 64 + x, 64 + y, 18);
    [[0, '#fff3c4'], [0.24, '#f0dfa0'], [0.34, '#6d6a58'], [0.50, '#d3d6dc'], [0.80, '#6a6e76'], [1, '#17181c']].forEach(([onde, cor]) => g.addColorStop(onde, cor));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(64 + x, 64 + y, 18, 0, 7); ctx.fill();
  });
  const t = new THREE.CanvasTexture(tela); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
export function criarLanternas() {
  const grupo = new THREE.Group(), peca = fazerPecas(grupo), tela = sete(), noEixo = ([x, y, z], d) => [x, y - Math.sin(CAI) * d, z + Math.cos(CAI) * d];
  const lente = () => { // plana, com as normais de uma lente curva: o brilho anda nela
    const g = new THREE.CircleGeometry(0.0082, 40), { position: p, normal: n } = g.attributes;
    for (let k = 0; k < p.count; k++) { const v = new THREE.Vector3(p.getX(k) * 75, p.getY(k) * 75, 1).normalize(); n.setXYZ(k, v.x, v.y, v.z); }
    return g;
  };
  const placa = new THREE.PlaneGeometry(1, 1), { position: q } = placa.attributes;
  [[-0.0585, 0.9252], [0.0585, 0.9252], [-0.079, 0.8905], [0.079, 0.8905]].forEach(([x, y], n) => q.setXYZ(n, x, y, 0.0866 + (y - 0.925) * 0.427));
  placa.computeVertexNormals();
  peca('Painel', [0.05, 0.052, 0.058], { roughness: 0.6 }, [placa]);
  peca('Metal', [0.50, 0.51, 0.54], { roughness: 0.38, metalness: 0.7 }, LANTERNAS.flatMap((l) => [
    em(new THREE.CylinderGeometry(0.0096, 0.0104, 0.024, 40), ...noEixo(l, -0.0125), DEITADO + CAI), em(new THREE.TorusGeometry(0.0090, 0.0014, 12, 40), ...l, CAI)]));
  peca('Lente', [1, 1, 1], { roughness: 0.10, metalness: 0.35, map: tela, emissive: 0xffffff, emissiveMap: tela }, LANTERNAS.map((l) => em(lente(), ...noEixo(l, 0.0004), CAI))).material.userData.acesa = 0.10;
  return grupo;
}
