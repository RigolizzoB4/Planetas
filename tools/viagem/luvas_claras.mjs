// Pinta de cinza-claro as luvas do comandante, que vinham marrons e pareciam a mão dele sem luva, e dá lugar na pintura aos
// pontos delas que o modelo original deixou no canto da imagem (saíam brancos, na ponta dos dedos).
// Uso, por último: node luvas_claras.mjs <astronauta.glb> <saida.glb> [traje_cor.png]   (precisa das ferramentas de tools/blender)
// Com a pintura original (astronauta_tinta.py), a imagem não é comprimida duas vezes.
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
const pacotes = createRequire(fileURLToPath(new URL('../blender/package.json', import.meta.url)));
const { NodeIO } = pacotes('@gltf-transform/core'), { ALL_EXTENSIONS } = pacotes('@gltf-transform/extensions');
const { dequantize, meshopt } = pacotes('@gltf-transform/functions'), { MeshoptDecoder, MeshoptEncoder } = pacotes('meshoptimizer');
const sharp = pacotes('sharp');
const [, , entrada, saida, original] = process.argv;
const CINZA = [166, 169, 174]; // a cor das luvas
const COTOVELO = [0.355, 0.365, 0.195], PUNHO = [0.300, 0.190, 0.430]; // com a altura do traje em 1,94, como em braco_que_segura.mjs
const FOLGA = 7; // quantos pontos da pintura, além da borda de cada triângulo, também são pintados

await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(entrada);
await doc.transform(dequantize());
const raiz = doc.getRoot();
const traje = raiz.listMeshes().flatMap((m) => m.listPrimitives()).find((p) => p.getMaterial().getName() === 'Traje');
const matriz = raiz.listNodes().find((n) => n.getMesh()).getWorldMatrix(), escala = Math.hypot(...matriz.slice(0, 3));
const pos = traje.getAttribute('POSITION'), uv = traje.getAttribute('TEXCOORD_0'), indices = traje.getIndices();
const solto = traje.listTargets()[0].getAttribute('POSITION'); // com os dois braços caídos, uma medida só serve para as duas mãos

// Quanto do antebraço ficou para trás: 0 no cotovelo, 1 no punho, mais que 1 na mão; -1 longe dos braços
const braco = PUNHO.map((v, n) => v - COTOVELO[n]), comprido = Math.hypot(...braco);
function noBraco(n) {
  const p = pos.getElement(n, []).map((v, k) => (v + solto.getElement(n, [])[k]) * escala + matriz[12 + k]);
  const d = [Math.abs(p[0]), p[1], p[2]].map((v, k) => v - COTOVELO[k]); // os dois braços de uma vez: o esquerdo espelhado no direito
  const ao = d.reduce((s, v, k) => s + v * braco[k], 0) / comprido; // quanto andou ao longo do antebraço
  const doEixo = Math.hypot(...d.map((v, k) => v - (braco[k] / comprido) * ao)); // e a que distância está da linha dele
  return p[2] > 0.05 && doEixo < 0.22 ? { ao: ao / comprido, p } : { ao: -1, p };
}
const pontos = Array.from({ length: pos.getCount() }, (_, n) => ({ ...noBraco(n), uv: uv.getElement(n, []) }));
const semLugar = ({ uv: [u, v] }) => u < 0.004 && v < 0.004;

// Cada ponto sem lugar na pintura usa o do vizinho mais próximo da mesma mão
let consertados = 0;
const daMao = pontos.filter((q) => q.ao > 0.9 && !semLugar(q));
pontos.forEach((q, n) => {
  if (q.ao < 0.6 || !semLugar(q)) return;
  const ate = (outro) => Math.hypot(...outro.p.map((v, k) => v - q.p[k]));
  const perto = daMao.reduce((a, b) => (ate(b) < ate(a) ? b : a));
  q.uv = perto.uv; uv.setElement(n, perto.uv); consertados += 1;
});

const textura = traje.getMaterial().getBaseColorTexture();
const { data, info: { width: L, height: A } } = await sharp(original || textura.getImage()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const claro = (i) => 0.30 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2];
const mascara = new Uint8Array(L * A);
// As luvas são os triângulos escuros depois do punho; a manga, que chega até ali, é clara
let triangulos = 0;
for (let n = 0; n < indices.getCount(); n += 3) {
  const t = [0, 1, 2].map((k) => pontos[indices.getScalar(n + k)]);
  if (t.some((q) => q.ao < 0.5)) continue;
  const [a, b, c] = t.map((q) => [q.uv[0] * L, q.uv[1] * A]), meio = [0, 1].map((k) => Math.floor((a[k] + b[k] + c[k]) / 3));
  if (claro((Math.min(meio[1], A - 1) * L + Math.min(meio[0], L - 1)) * 3) > 128) continue;
  triangulos += 1;
  // O retângulo da pintura em volta do triângulo, com a folga
  const tamanho = [L, A];
  const de = [0, 1].map((k) => Math.max(Math.floor(Math.min(a[k], b[k], c[k])) - FOLGA, 0));
  const ate = [0, 1].map((k) => Math.min(Math.ceil(Math.max(a[k], b[k], c[k])) + FOLGA, tamanho[k] - 1));
  if (ate[0] - de[0] > 400 || ate[1] - de[1] > 400) continue; // um triângulo que atravessa a pintura não é da luva
  const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), lados = [[a, b], [b, c], [c, a]];
  // Dentro: do lado de dentro dos três lados, ou a menos que a folga de cada um
  const longeDoLado = ([p, q], x, y) => (((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])) * Math.sign(area)) / Math.hypot(q[0] - p[0], q[1] - p[1]);
  for (let y = de[1]; y <= ate[1]; y++) for (let x = de[0]; x <= ate[0]; x++) {
    if (lados.every((lado) => longeDoLado(lado, x, y) > -FOLGA)) mascara[y * L + x] = 1;
  }
}
// O tom médio das luvas, sem contar o que a folga pegou da manga clara
let soma = 0, quantos = 0;
for (let i = 0; i < mascara.length; i++) if (mascara[i] && claro(i * 3) < 200) { soma += claro(i * 3); quantos += 1; }
const media = soma / quantos;
for (let i = 0; i < mascara.length; i++) {
  if (!mascara[i]) continue;
  const quanto = claro(i * 3) / media; // as dobras e as costuras continuam, mais suaves; a palma, quase preta, vira borracha cinza
  const tom = quanto < 0.35 ? 0.52 + 0.5 * quanto : Math.min(quanto, 1.7) ** 0.35;
  CINZA.forEach((cor, k) => { data[i * 3 + k] = Math.min(cor * tom, 236); });
}
const pintada = await sharp(data, { raw: { width: L, height: A, channels: 3 } }).webp({ quality: 90, effort: 6 }).toBuffer();
textura.setImage(pintada).setMimeType('image/webp');
console.log('luvas:', triangulos, 'triângulos,', quantos, 'pontos da pintura, tom médio', media.toFixed(0), '; consertados', consertados, 'pontos; pintura', textura.getImage().length);
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(saida, doc);
