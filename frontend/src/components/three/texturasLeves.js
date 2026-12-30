import * as THREE from 'three';

// Aberta fora da linha principal, a foto não congela a página; o Safari não aceita as opções e abre do jeito comum. virada: de cabeça para baixo, como o TextureLoader entrega.
// Já na placa, a imagem aberta se fecha sozinha
const semTrancar = typeof createImageBitmap === 'function' && !/^((?!chrome|android).)*safari/i.test(navigator.userAgent);
export async function abrirFoto(url, virada = false) {
  const foto = semTrancar ? new THREE.Texture(await new THREE.ImageBitmapLoader().setOptions({ imageOrientation: virada ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).loadAsync(url)) : await new THREE.TextureLoader().loadAsync(url);
  foto.flipY = virada && !semTrancar; foto.needsUpdate = true;
  if (semTrancar) foto.onUpdate = fechar;
  return foto;
}

// No Windows, o navegador desenha pelo Direct3D, e a textura criada com texStorage2D (o jeito do three) ocupa na placa 2,3 vezes o tamanho dela; parte
// fica presa até depois de ela ser apagada. Criada com texImage2D, ocupa 1,5, sobe mais depressa e sai por inteiro. A imagem é a mesma.
// Medido no Chrome, com placa Intel: 16 texturas de 2048 (341 MB) tomavam 790 MB e passaram a 505. Nos outros sistemas, nada muda.
export function texturasLeves(gl) {
  if (!/Windows/.test(window.navigator.userAgent) || !gl.texStorage2D) return;
  const reserva = gl.texStorage2D, escreve = gl.texSubImage2D, miniaturas = gl.generateMipmap, copia = gl.copyTexSubImage2D, esperam = new WeakMap(); // a textura que já tem formato e ainda não tem imagem
  const presa = () => gl.getParameter(gl.TEXTURE_BINDING_2D);
  gl.texStorage2D = (alvo, niveis, formato, largura, altura) => {
    if (alvo === gl.TEXTURE_2D && [gl.RGBA8, gl.SRGB8_ALPHA8].includes(formato)) esperam.set(presa(), { niveis, formato, largura, altura });
    else reserva.call(gl, alvo, niveis, formato, largura, altura);
  };
  gl.generateMipmap = (alvo) => { if (alvo !== gl.TEXTURE_2D || !esperam.has(presa())) miniaturas.call(gl, alvo); }; // sem imagem, não há o que diminuir
  gl.copyTexSubImage2D = (alvo, ...a) => { // a cópia da tela (viagem/fusao): não vem imagem nenhuma, e a textura é criada aqui
    const textura = alvo === gl.TEXTURE_2D ? presa() : null, { niveis, formato, largura, altura } = (textura && esperam.get(textura)) || {};
    if (formato) { esperam.delete(textura); reserva.call(gl, alvo, niveis, formato, largura, altura); }
    copia.call(gl, alvo, ...a);
  };
  gl.texSubImage2D = (...a) => {
    const textura = a[0] === gl.TEXTURE_2D && a[1] === 0 ? presa() : null, { formato, largura, altura } = (textura && esperam.get(textura)) || {};
    if (!formato) { escreve.apply(gl, a); return; }
    esperam.delete(textura);
    if (a.length === 7 && a[6].height < altura) { gl.texImage2D(a[0], 0, formato, largura, altura, 0, a[4], a[5], null); escreve.apply(gl, a); } // a primeira faixa (subirFoto)
    else if (a.length === 7) gl.texImage2D(a[0], 0, formato, a[4], a[5], a[6]); // alvo, nível, x, y, formato, tipo, imagem
    else gl.texImage2D(a[0], 0, formato, a[4], a[5], 0, ...a.slice(6)); // alvo, nível, x, y, largura, altura, formato, tipo, dados
  };
}

// Depois que a textura sobe para a placa, a imagem aberta não serve mais, e uma de 2048 segura 8 MB da memória do aparelho: 340 MB somando todas.
// Vale para o que é aberto com createImageBitmap; no Safari, quem cuida disso é o navegador. O modelo não serve depois a outra placa: veja esquecerGlbs
export const fechar = (textura) => { const { width, height } = textura.image; if (width) textura.userData.lados = [width, height]; textura.image.close?.(); }; // fechada, ela diz que tem 0 de largura
// Uma foto de 4096 de uma vez parava um PC fraco por um terço de segundo: ela sobe em faixas, e a página respira entre uma e outra. vindo: quem comprime (./compactar) espera a última
const FAIXA = 2 ** 20; // pontos por vez: uns 6 ms numa placa Intel. Com quatro vezes isso, cada faixa custava um quadro do filme
export async function subirFoto(renderer, foto) {
  const { image: inteira, onUpdate, generateMipmaps } = foto, linhas = inteira.close && inteira.width ? Math.floor(FAIXA / inteira.width) : Infinity;
  if (inteira.height > linhas && !foto.userData.vindo) {
    foto.userData.vindo = true; foto.onUpdate = null; foto.source.dataReady = false; renderer.initTexture(foto); foto.source.dataReady = true; // por ora, só o lugar dela
    for (let y = 0; y < inteira.height; y += linhas) {
      const faixa = new THREE.Texture(await createImageBitmap(inteira, 0, y, inteira.width, Math.min(linhas, inteira.height - y), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
      foto.generateMipmaps = generateMipmaps && y + linhas >= inteira.height; renderer.copyTextureToTexture(new THREE.Vector2(0, y), faixa, foto); faixa.image.close();
      await new Promise((f) => { setTimeout(f, 0); });
    }
    delete foto.userData.vindo; foto.generateMipmaps = generateMipmaps; foto.onUpdate = onUpdate; onUpdate?.(foto);
  }
  const { image } = foto; // fechada e fora da placa: quem a pediu já a jogou fora, enquanto ela esperava a vez
  if (!image.close || image.width || renderer.properties.get(foto).__webglTexture) renderer.initTexture(foto);
}
// O que o site escreve num canvas e muda no meio do filme. Numa textura sRGB, o navegador traz a tela da placa para a memória e a manda de volta: 31 ms numa placa Intel, ou dois
// quadros perdidos cada vez que uma linha do painel acendia. Como o three trata um vídeo, em bytes comuns e com a conta da cor no shader, ela passa de uma textura à outra dentro da placa: 4 ms
export const telaPintada = (canvas) => Object.assign(new THREE.CanvasTexture(canvas), { colorSpace: THREE.SRGBColorSpace, isVideoTexture: true, update() {} });
export function soltarImagens(modelo) {
  modelo.traverse(({ material }) => Object.values(material || {}).forEach((x) => { if (x?.isTexture && x.image?.close) x.onUpdate = fechar; }));
  return modelo;
}
