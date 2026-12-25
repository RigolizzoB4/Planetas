// Aumenta o emblema do ombro do comandante e o assenta de novo sobre o traje, para a marca ser lida no filme.
// Uso, depois de astronauta.py e da compressão: node emblema_maior.mjs <astronauta.glb> <saida.glb> [fator] [para onde ele olha: x,y,z]
// x é o lado de fora do braço, y é para cima e z é a frente. No filme: 0.70,0.52,0.47. Assim o B4 se lê com o comandante de lado e também de frente.
// Precisa das ferramentas de tools/blender (npm install lá).
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
const pacotes = createRequire(fileURLToPath(new URL('../blender/package.json', import.meta.url)));
const { NodeIO } = pacotes('@gltf-transform/core'), { ALL_EXTENSIONS } = pacotes('@gltf-transform/extensions'), { dequantize, meshopt } = pacotes('@gltf-transform/functions'), { MeshoptDecoder, MeshoptEncoder } = pacotes('meshoptimizer');
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const [, , entrada, saida, fator = '1.6', olhando] = process.argv, k = Number(fator);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(entrada);
await doc.transform(dequantize());
const peca = Object.fromEntries(doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).map((p) => [p.getMaterial().getName(), p]));
const soma = (a, b, f = 1) => a.map((x, n) => x + b[n] * f), menos = (a, b) => soma(a, b, -1), dot = (a, b) => a.reduce((s, x, n) => s + x * b[n], 0);
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => a.map((x) => x / Math.hypot(...a));
const lista = (atributo) => Array.from({ length: atributo.getCount() }, (_, n) => atributo.getElement(n, []));
const pos = peca.Ombro.getAttribute('POSITION'), pontos = lista(pos), meio = pontos.reduce((s, p) => soma(s, p, 1 / pontos.length), [0, 0, 0]);
const fora = unit(lista(peca.Ombro.getAttribute('NORMAL')).reduce((s, n) => soma(s, n), [0, 0, 0]));
const traje = lista(peca.Traje.getAttribute('POSITION')), ordem = peca.Traje.getIndices(), perto = [];
for (let n = 0; n < ordem.getCount(); n += 3) { const t = [0, 1, 2].map((j) => traje[ordem.getScalar(n + j)]); if (t.some((p) => Math.hypot(...menos(p, meio)) < 0.3)) perto.push(t); }
// Altura do traje embaixo de um ponto, medida pela direção do emblema a partir do meio dele
function alturaEm(p, centro = meio, para = fora, longe = 0.12) {
  const de = soma(p, para, longe - dot(menos(p, centro), para)), rumo = para.map((x) => -x); let t = Infinity;
  for (const [a, b, c] of perto) {
    const e1 = menos(b, a), e2 = menos(c, a), h = cruz(rumo, e2), det = dot(e1, h); if (Math.abs(det) < 1e-12) continue;
    const s = menos(de, a), u = dot(s, h) / det; if (u < 0 || u > 1) continue;
    const q = cruz(s, e1), v = dot(rumo, q) / det; if (v < 0 || u + v > 1) continue;
    const d = dot(e2, q) / det; if (d > 1e-6 && d < t) t = d;
  }
  return longe - t;
}
// Os eixos do desenho: a largura vem do mapa da textura; em pé é o que sobra
const uv = lista(peca.Ombro.getAttribute('TEXCOORD_0')), meioU = uv.reduce((s, e) => s + e[0] / uv.length, 0);
const semAltura = (d, n) => soma(d, n, -dot(d, n)), largura = unit(semAltura(pontos.reduce((s, p, n) => soma(s, menos(p, meio), uv[n][0] - meioU), [0, 0, 0]), fora)), emPe = cruz(fora, largura);
// Com direção, ele sai de onde está e dá a volta no braço como um pano: cada ponto é medido a partir do meio do braço, e não de um plano
const folgaDe = (p) => Math.min(Math.max(dot(menos(p, meio), fora) - alturaEm(p), 0.0022), 0.006);
const eixo = soma(meio, fora, -0.11), novoFora = olhando ? unit(olhando.split(',').map(Number)) : fora, novoEmPe = unit(semAltura([0, 1, 0], novoFora)), novaLargura = cruz(novoEmPe, novoFora);
const volta = olhando ? alturaEm(eixo, eixo, novoFora, 0.24) : 0;
let soltos = 0; const paraFora = [];
pontos.forEach((p, n) => {
  const d = menos(p, meio), a = dot(d, largura) * k, b = dot(d, emPe) * k, de = olhando ? soma(eixo, novoEmPe, b) : soma(soma(meio, largura, a), emPe, b);
  const para = olhando ? soma(novoFora.map((x) => x * Math.cos(a / volta)), novaLargura, Math.sin(a / volta)) : fora, chao = alturaEm(de, de, para, olhando ? 0.24 : 0.12); paraFora[n] = unit(para);
  if (!Number.isFinite(chao) || (!olhando && Math.abs(chao) > 0.10)) { soltos++; pos.setElement(n, soma(de, para, volta)); return; }
  pos.setElement(n, soma(de, para, chao + folgaDe(p)));
});
console.log('emblema', k, 'vezes maior, olhando para', novoFora.map((x) => x.toFixed(2)).join(' ') + ';', pontos.length, 'pontos,', soltos, 'sem traje embaixo');
// normais novas, a partir dos triângulos. Na beira, onde ele dobra, a soma podia sair virada para dentro: entre uma normal e a oposta há um ponto
// sem direção nenhuma, e um só, na placa de vídeo, apagava meio quadro
const nova = pontos.map((_, n) => pos.getElement(n, [])), ind = peca.Ombro.getIndices(), nor = peca.Ombro.getAttribute('NORMAL'), acumula = nova.map(() => [0, 0, 0]);
for (let n = 0; n < ind.getCount(); n += 3) { const [a, b, c] = [0, 1, 2].map((j) => ind.getScalar(n + j)), face = cruz(menos(nova[b], nova[a]), menos(nova[c], nova[a])); [a, b, c].forEach((v) => { acumula[v] = soma(acumula[v], face); }); }
acumula.forEach((v, n) => { const m = Math.hypot(...v) > 0 ? unit(v) : paraFora[n]; nor.setElement(n, dot(m, paraFora[n]) > 0.5 ? m : paraFora[n]); });
for (let n = 0; n < ind.getCount(); n += 3) { const [a, b, c] = [0, 1, 2].map((j) => nor.getElement(ind.getScalar(n + j), [])); if (Math.min(dot(a, b), dot(b, c), dot(a, c)) < 0.2) throw new Error('emblema com normais opostas'); }
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(saida, doc);
