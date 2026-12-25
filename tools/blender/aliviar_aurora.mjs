// A Aurora 7 leve: junta as peças de mesmo material e afina os parafusos, sem mudar o contorno.
// De 222 para 11 desenhos por quadro e de 164.622 para 65.954 triângulos, com as mesmas medidas.
// Uso: node aliviar_aurora.mjs <aurora original da NASA .glb> <saida.glb> [erro dos parafusos, relativo ao tamanho de cada um]
import { createRequire } from 'module';
const pacotes = createRequire(import.meta.url);
const { NodeIO } = pacotes('@gltf-transform/core'), { ALL_EXTENSIONS } = pacotes('@gltf-transform/extensions'), fn = pacotes('@gltf-transform/functions');
const { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } = pacotes('meshoptimizer'), draco3d = pacotes('draco3dgltf');
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const [, , entrada, saida, erro = '0.01'] = process.argv;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule(), 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const contar = (doc) => { const pecas = doc.getRoot().listNodes().flatMap((n) => n.getMesh()?.listPrimitives() || []); return `${pecas.length} desenhos, ${pecas.reduce((s, p) => s + p.getIndices().getCount() / 3, 0)} triângulos`; };
const doc = await io.read(entrada), raiz = doc.getRoot();
console.log('antes:', contar(doc));
raiz.listAnimations().forEach((a) => { a.listChannels().forEach((c) => c.dispose()); a.listSamplers().forEach((s) => s.dispose()); a.dispose(); });
raiz.listExtensionsUsed().filter((e) => /draco/i.test(e.extensionName)).forEach((e) => e.dispose());
// blinn2 é o material dos parafusos: são muitos, minúsculos e redondos demais
raiz.listMeshes().flatMap((m) => m.listPrimitives()).filter((p) => /^blinn2/.test(p.getMaterial().getName())).forEach((p) => { fn.weldPrimitive(p); fn.simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: 0, error: Number(erro), lockBorder: false }); });
await doc.transform(fn.flatten(), fn.join({ keepNamed: false, keepMeshes: false }), fn.weld(), fn.prune({ keepLeaves: false }), fn.meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(saida, doc);
console.log('depois:', contar(doc));
