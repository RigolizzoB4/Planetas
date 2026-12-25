// Dobra o cotovelo esquerdo do traje e vira a palma para cima: é nela que o comandante leva a luz da história. O modelo da
// NASA vem com os dois braços caídos e sem esqueleto; a dobra é feita na malha, com uma passagem macia no cotovelo.
// O braço de antes fica guardado no arquivo como alvo de forma ("BracoSolto"): na cadeira do piloto ele desce de volta.
// Também afasta do tecido o emblema do ombro, que ele furava em alguns ângulos, e devolve ao traje uns pedaços do punho e da
// bota que tinham ficado com o dourado do visor.
// Uso, por último: node braco_que_segura.mjs <astronauta.glb> <saida.glb>   (precisa das ferramentas de tools/blender)
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
const pacotes = createRequire(fileURLToPath(new URL('../blender/package.json', import.meta.url)));
const { NodeIO } = pacotes('@gltf-transform/core'), { ALL_EXTENSIONS } = pacotes('@gltf-transform/extensions'), { dequantize, meshopt, prune } = pacotes('@gltf-transform/functions'), { MeshoptDecoder, MeshoptEncoder } = pacotes('meshoptimizer');
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(process.argv[2]);
await doc.transform(dequantize());
const no = doc.getRoot().listNodes().find((n) => n.getMesh()), M = no.getWorldMatrix(), k = Math.hypot(M[0], M[1], M[2]);
if (Math.abs(M[1]) + Math.abs(M[2]) + Math.abs(M[4]) > 1e-4 * k) throw new Error('o nó do traje está girado: as medidas abaixo não valem');
const mundo = ([x, y, z]) => [x * k + M[12], y * k + M[13], z * k + M[14]], local = ([x, y, z]) => [(x - M[12]) / k, (y - M[13]) / k, (z - M[14]) / k];
const soma = (a, b, f = 1) => a.map((x, n) => x + b[n] * f), menos = (a, b) => soma(a, b, -1), dot = (a, b) => a.reduce((s, x, n) => s + x * b[n], 0);
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => a.map((x) => x / Math.hypot(...a));
const girar = (v, e, a) => { const c = Math.cos(a), s = Math.sin(a), d = dot(v, e), x = cruz(e, v); return v.map((q, n) => q * c + x[n] * s + e[n] * d * (1 - c)); };
const macio = (x, a, b) => { const u = Math.min(Math.max((x - a) / (b - a), 0), 1); return u * u * (3 - 2 * u); };

// Medidas na malha, com a altura do traje em 1,94: +x é o lado esquerdo dele, +z a frente
const COTOVELO = [0.355, 0.365, 0.195], PUNHO = [0.300, 0.190, 0.430];
const antes = unit(menos(PUNHO, COTOVELO)), depois = unit([-0.30, 0.14, 0.95]), TORCE = 2.75;
const eixo = unit(cruz(antes, depois)), dobra = Math.acos(dot(antes, depois)), braco = Math.hypot(...menos(PUNHO, COTOVELO));
const doBraco = (p) => { const d = menos(p, COTOVELO), s = dot(d, antes), r = Math.hypot(...soma(d, antes, -s)); return s > -0.09 && r < 0.135 && p[0] > 0.165 && p[2] > 0.09 ? s : null; };
let mexidos = 0; const palma = [], volta = new Map(); // o quanto falta a cada ponto para voltar ao braço caído
doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).forEach((peca) => {
  const pos = peca.getAttribute('POSITION'), nor = peca.getAttribute('NORMAL'), solto = [pos, nor].map((a) => new Float32Array(a.getCount() * 3));
  volta.set(peca, solto);
  for (let n = 0; n < pos.getCount(); n++) {
    const p = mundo(pos.getElement(n, [])), s = doBraco(p);
    if (s === null) continue;
    const quanto = dobra * macio(s, -0.085, 0.085), torce = TORCE * macio(s, 0.02, braco * 1.02);
    const vai = (v) => girar(girar(v, antes, torce), eixo, quanto);
    const q = soma(COTOVELO, vai(menos(p, COTOVELO))), normal = nor.getElement(n, []), nova = unit(vai(normal));
    solto[0].set(menos(pos.getElement(n, []), local(q)), n * 3); solto[1].set(menos(normal, nova), n * 3);
    pos.setElement(n, local(q)); nor.setElement(n, nova); mexidos++;
    if (s > braco * 1.12) palma.push(q);
  }
});
const meio = palma.reduce((a, p) => soma(a, p, 1 / palma.length), [0, 0, 0]);
console.log(mexidos, 'pontos; dobra de', (dobra * 57.3).toFixed(0), 'graus; mão em', meio.map((x) => x.toFixed(3)).join(' '));
const ombro = doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).find((p) => p.getMaterial().getName() === 'Ombro'), po = ombro.getAttribute('POSITION'), no2 = ombro.getAttribute('NORMAL');
// Pontos no mesmo lugar sobem juntos, pela média das normais: cada um pela sua, o emblema racharia nas emendas
const lugarDe = (n) => po.getElement(n, []).map((x) => x.toFixed(5)).join(), somadas = new Map();
for (let n = 0; n < po.getCount(); n++) somadas.set(lugarDe(n), soma(somadas.get(lugarDe(n)) || [0, 0, 0], no2.getElement(n, [])));
const sobem = Array.from({ length: po.getCount() }, (_, n) => local(soma(mundo(po.getElement(n, [])), unit(somadas.get(lugarDe(n))), 0.005)));
sobem.forEach((p, n) => po.setElement(n, p));
// Triângulos do visor longe do capacete: passam para o traje, que usa o mesmo mapa
const [traje, visor] = ['Traje', 'Visor'].map((nome) => doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).find((p) => p.getMaterial().getName() === nome));
const pv = visor.getAttribute('POSITION'), iv = Array.from(visor.getIndices().getArray()), fica = [], muda = [];
for (let n = 0; n < iv.length; n += 3) { const t = iv.slice(n, n + 3); (t.every((v) => mundo(pv.getElement(v, []))[1] < 0.5) ? muda : fica).push(...t); }
if (muda.length) {
  const pt = traje.getAttribute('POSITION'), perto = (q) => { let m = 0, d = Infinity; for (let n = 0; n < pt.getCount(); n++) { const e = Math.hypot(...menos(pt.getElement(n, []), q)); if (e < d) { d = e; m = n; } } return m; };
  const quais = [...new Set(muda)], base = traje.getAttribute('POSITION').getCount(), novo = new Map(quais.map((v, n) => [v, base + n]));
  traje.listSemantics().forEach((nome) => {
    const a = traje.getAttribute(nome), b = visor.getAttribute(nome), t = a.getElementSize(), dados = new Float32Array((base + quais.length) * t);
    for (let n = 0; n < base; n++) dados.set(a.getElement(n, []), n * t);
    // o visor não guarda o lugar no mapa: vale o do ponto mais próximo do traje
    quais.forEach((v, n) => dados.set(b ? b.getElement(v, []) : a.getElement(perto(pv.getElement(v, [])), []), (base + n) * t));
    a.setNormalized(false).setArray(dados);
  });
  volta.set(traje, volta.get(traje).map((a, k) => { const junto = new Float32Array((base + quais.length) * 3); junto.set(a); quais.forEach((v, n) => junto.set(volta.get(visor)[k].subarray(v * 3, v * 3 + 3), (base + n) * 3)); return junto; }));
  traje.getIndices().setArray(new Uint32Array([...traje.getIndices().getArray(), ...muda.map((v) => novo.get(v))]));
  visor.getIndices().setArray(new Uint32Array(fica));
  console.log(muda.length / 3, 'triângulos do visor voltaram para o traje');
}
const guarda = doc.getRoot().listBuffers()[0];
volta.forEach((solto, peca) => {
  const alvo = doc.createPrimitiveTarget('BracoSolto');
  ['POSITION', 'NORMAL'].forEach((nome, k) => alvo.setAttribute(nome, doc.createAccessor().setType('VEC3').setArray(solto[k]).setBuffer(guarda)));
  peca.addTarget(alvo);
});
doc.getRoot().listMeshes().forEach((m) => m.setWeights([0]).setExtras({ ...m.getExtras(), targetNames: ['BracoSolto'] }));
await doc.transform(prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(process.argv[3], doc);
