// Solta as pernas do traje: quadril e joelhos dobrados, uma mais que a outra, como fica quem flutua. O modelo da NASA vem em pé,
// e no vazio parecia apoiado num chão que não existe. A dobra é feita na malha, com passagem macia no quadril e no joelho.
// Uso, por último: node pernas_soltas.mjs <astronauta.glb> <saida.glb>   (precisa das ferramentas de tools/blender)
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
const pacotes = createRequire(fileURLToPath(new URL('../blender/package.json', import.meta.url)));
const { NodeIO } = pacotes('@gltf-transform/core'), { ALL_EXTENSIONS } = pacotes('@gltf-transform/extensions');
const { dequantize, meshopt } = pacotes('@gltf-transform/functions'), { MeshoptDecoder, MeshoptEncoder } = pacotes('meshoptimizer');
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(process.argv[2]);
await doc.transform(dequantize());
const raiz = doc.getRoot(), M = raiz.listNodes().find((n) => n.getMesh()).getWorldMatrix(), k = Math.hypot(M[0], M[1], M[2]);

// Medidas na malha, com a altura do traje em 1,94: +x é o lado esquerdo dele, +y o alto e +z a frente. Em graus, quanto cada perna dobra
const QUADRIL = [-0.13, -0.075], JOELHO = [-0.50, -0.065]; // [y, z]
const ESQUERDA = { quadril: 40, joelho: 58 }, DIREITA = { quadril: 24, joelho: 40 };
const macio = (x, a, b) => { const u = Math.min(Math.max((x - a) / (b - a), 0), 1); return u * u * (3 - 2 * u); };
const girar = ([x, y, z], [cy, cz], graus) => { const a = (graus * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), dy = y - cy, dz = z - cz; return [x, cy + dy * c - dz * s, cz + dy * s + dz * c]; };
let mexidos = 0;
raiz.listMeshes().flatMap((m) => m.listPrimitives()).forEach((peca) => {
  const pos = peca.getAttribute('POSITION'), nor = peca.getAttribute('NORMAL');
  for (let n = 0; n < pos.getCount(); n++) {
    const p = pos.getElement(n, []).map((v, e) => v * k + M[12 + e]), lado = macio(p[0], -0.05, 0.05); // entre as pernas, a média das duas
    if (p[1] > -0.04 || Math.abs(p[0]) > 0.33) continue; // daqui para cima é tronco; mais para fora, braço
    const de = (qual) => DIREITA[qual] + (ESQUERDA[qual] - DIREITA[qual]) * lado;
    const coxa = -de('quadril') * macio(p[1], -0.04, -0.25), canela = de('joelho') * macio(p[1], -0.40, -0.60);
    const vai = (v, joelho, quadril) => girar(girar(v, joelho, canela), quadril, coxa), z = [0, 0];
    pos.setElement(n, vai(p, JOELHO, QUADRIL).map((v, e) => (v - M[12 + e]) / k));
    nor.setElement(n, vai(nor.getElement(n, []), z, z));
    mexidos++;
  }
});
console.log(mexidos, 'pontos das pernas');
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(process.argv[3], doc);
