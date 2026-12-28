// No Windows, o navegador desenha pelo Direct3D, e a textura criada com texStorage2D (o jeito do three) ocupa na placa 2,3 vezes o tamanho dela; parte
// fica presa até depois de ela ser apagada. Criada com texImage2D, ocupa 1,5, sobe mais depressa e sai por inteiro. A imagem é a mesma.
// Medido no Chrome, com placa Intel: 16 texturas de 2048 (341 MB) tomavam 790 MB e passaram a 505. Nos outros sistemas, nada muda.
export function texturasLeves(gl) {
  if (!/Windows/.test(window.navigator.userAgent) || !gl.texStorage2D) return;
  const reserva = gl.texStorage2D, escreve = gl.texSubImage2D, esperam = new WeakMap(); // a textura que já tem formato e ainda não tem imagem
  const presa = () => gl.getParameter(gl.TEXTURE_BINDING_2D);
  gl.texStorage2D = (alvo, niveis, formato, largura, altura) => {
    if (alvo === gl.TEXTURE_2D && [gl.RGBA8, gl.SRGB8_ALPHA8].includes(formato)) esperam.set(presa(), formato);
    else reserva.call(gl, alvo, niveis, formato, largura, altura);
  };
  gl.texSubImage2D = (...a) => {
    const textura = a[0] === gl.TEXTURE_2D && a[1] === 0 ? presa() : null, formato = textura && esperam.get(textura);
    if (!formato) { escreve.apply(gl, a); return; }
    esperam.delete(textura);
    if (a.length === 7) gl.texImage2D(a[0], 0, formato, a[4], a[5], a[6]); // alvo, nível, x, y, formato, tipo, imagem
    else gl.texImage2D(a[0], 0, formato, a[4], a[5], 0, ...a.slice(6)); // alvo, nível, x, y, largura, altura, formato, tipo, dados
  };
}

// Depois que a textura sobe para a placa, a imagem aberta não serve mais, e uma de 2048 segura 8 MB da memória do aparelho: 340 MB somando todas.
// Vale para o que é aberto com createImageBitmap; no Safari, quem cuida disso é o navegador. O modelo não serve depois a outra placa: veja esquecerGlbs
export const fechar = (textura) => { const { width, height } = textura.image; textura.userData.lados = [width, height]; textura.image.close?.(); }; // fechada, ela diz que tem 0 de largura
export function soltarImagens(modelo) {
  modelo.traverse(({ material }) => Object.values(material || {}).forEach((x) => { if (x?.isTexture && x.image?.close) x.onUpdate = fechar; }));
  return modelo;
}
