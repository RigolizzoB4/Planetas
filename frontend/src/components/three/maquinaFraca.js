// A máquina que não segura o 3D em tela cheia: sem placa de vídeo (o navegador desenha por software), Intel HD ou UHD até a série 600, até 4 GB de
// memória ou 2 núcleos. O Firefox esconde o número das Intel, e lá todas contam como fracas
const PLACA_FRACA = /swiftshader|llvmpipe|software|basic render|HD Graphics(?! 7\d\d)/i;
let resposta; // a máquina não muda com a página aberta

function placa() {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return null;
  const extra = gl.getExtension('WEBGL_debug_renderer_info'), nome = gl.getParameter(extra ? extra.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  gl.getExtension('WEBGL_lose_context')?.loseContext(); // o navegador limita quantas ficam abertas ao mesmo tempo
  return nome;
}

// maquinaFraca() -> true ou false. Custa uma abertura de WebGL na primeira vez, e nada nas outras
export function maquinaFraca() {
  if (process.env.REACT_APP_AJUSTE && window.__ajuste?.suave) return false; // tools/viagem/filmar.mjs grava por software, sem pressa: quer a imagem inteira
  if (resposta === undefined) {
    const nome = placa();
    resposta = !nome || PLACA_FRACA.test(nome) || navigator.deviceMemory <= 4 || (navigator.hardwareConcurrency <= 2 && !/Apple/.test(nome)); // o iPhone sempre diz que tem dois
  }
  return resposta;
}
