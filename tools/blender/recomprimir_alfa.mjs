// Recomprime as texturas com transparência (nuvens da Terra, anel de Saturno) a partir do PNG original,
// com o canal alfa em WebP com perdas: o padrão do glTF Transform deixa o alfa sem perdas e o arquivo triplica.
// Uso: node recomprimir_alfa.mjs <pasta_glb_otimizados> <pasta_texturas>
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const [pastaGlb, pastaTex] = process.argv.slice(2);
await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

for (const arquivo of fs.readdirSync(pastaGlb).filter((f) => f.endsWith('.glb'))) {
  const caminho = path.join(pastaGlb, arquivo);
  const doc = await io.read(caminho);
  let mudou = false;
  for (const tex of doc.getRoot().listTextures()) {
    const original = path.join(pastaTex, `${tex.getName()}.png`);
    if (!fs.existsSync(original)) continue;
    const meta = await sharp(original).metadata();
    if (!meta.hasAlpha) continue;
    const antes = tex.getImage().byteLength;
    const webp = await sharp(original).webp({ quality: 82, alphaQuality: 60, effort: 5 }).toBuffer();
    tex.setImage(webp).setMimeType('image/webp');
    console.log(`${arquivo}: ${tex.getName()} ${(antes / 1024).toFixed(0)} KB -> ${(webp.byteLength / 1024).toFixed(0)} KB`);
    mudou = true;
  }
  if (mudou) await io.write(caminho, doc);
}
