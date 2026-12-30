// As texturas ficam comprimidas na placa: um byte por ponto em vez de quatro, sem um arquivo maior para baixar nem biblioteca para abrir. Quem faz a conta é a
// própria placa, depois que a imagem sobe: nas cores, BC7 no modo 6 (cada bloco de 4 x 4 vira uma reta de 16 tons, com as pontas em 8 bits: os degradês escuros
// não formam faixas); nos relevos, BC5 (só x e y, cada um com a sua reta). Aparelho sem esses formatos fica como antes
import * as THREE from 'three';

// O relevo comprimido não guarda o z, que sai dos outros dois. No relevo comum a conta dá o mesmo que estava guardado
THREE.ShaderChunk.normal_fragment_maps = THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.z = sqrt(max(1.0 - dot(mapN.xy, mapN.xy), 0.0));\n\tmapN.xy *= normalScale;');

const VERTICE = `#version 300 es
  void main() { gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0); }`;
const BLOCO = `#version 300 es
  precision highp float; precision highp int; precision highp sampler2D;
  uniform sampler2D uFoto; uniform int uNivel; uniform bool uRelevo, uSRGB; out uvec4 bloco;
  vec4 t[16];
  // uma reta de 8 tons por canal, da ponta maior para a menor
  uvec2 bc4(int canal) {
    float a = 0.0, b = 255.0; for (int i = 0; i < 16; i++) { a = max(a, t[i][canal]); b = min(b, t[i][canal]); }
    a = round(a); b = round(b); uvec2 w = uvec2(uint(a) | uint(b) << 8, 0u); if (a == b) return w;
    for (int i = 0; i < 16; i++) {
      int k = clamp(int(round((a - t[i][canal]) / (a - b) * 7.0)), 0, 7), onde = 16 + 3 * i; uint n = uint(k == 0 ? 0 : k == 7 ? 1 : k + 1);
      if (onde < 32) w.x |= n << onde; if (onde > 31) w.y |= n << (onde - 32); else if (onde > 29) w.y |= n >> (32 - onde);
    }
    return w;
  }
  // a ponta vai em 7 bits por canal e mais um, dividido pelos quatro: fica o que erra menos
  uvec4 ponta(vec4 v, out uint p) {
    vec4 q0 = clamp(round(v * 0.5), 0.0, 127.0), q1 = clamp(round((v - 1.0) * 0.5), 0.0, 127.0), e0 = v - q0 * 2.0, e1 = v - q1 * 2.0 - 1.0;
    p = dot(e1, e1) < dot(e0, e0) ? 1u : 0u; return uvec4(p == 1u ? q1 : q0);
  }
  uvec4 bc7() {
    vec4 meio = vec4(0.0); for (int i = 0; i < 16; i++) meio += t[i] / 16.0;
    mat4 c = mat4(0.0); for (int i = 0; i < 16; i++) { vec4 d = t[i] - meio; c += outerProduct(d, d); }
    vec4 eixo = c[0] + c[1] * 1.1 + c[2] * 0.9 + c[3] * 0.7; if (dot(eixo, eixo) < 1e-3) eixo = vec4(c[0][0], c[1][1], c[2][2], c[3][3]); // para onde as cores do bloco se espalham
    for (int n = 0; n < 5; n++) { eixo = c * eixo; eixo /= max(length(eixo), 1e-6); }
    float de = 0.0, ate = 0.0; for (int i = 0; i < 16; i++) { float x = dot(t[i] - meio, eixo); de = min(de, x); ate = max(ate, x); }
    vec4 a = clamp(meio + eixo * de, 0.0, 255.0), b = clamp(meio + eixo * ate, 0.0, 255.0); float k[16]; uint pa, pb; uvec4 qa, qb;
    for (int vez = 0; vez < 2; vez++) {
      if (vez == 1) { // com os tons escolhidos, as duas pontas que erram menos
        float aa = 0.0, ab = 0.0, bb = 0.0; vec4 xa = vec4(0.0), xb = vec4(0.0);
        for (int i = 0; i < 16; i++) { float s = k[i] / 15.0, r = 1.0 - s; aa += r * r; ab += r * s; bb += s * s; xa += r * t[i]; xb += s * t[i]; }
        float det = aa * bb - ab * ab; if (det < 1e-4) break;
        a = clamp((xa * bb - xb * ab) / det, 0.0, 255.0); b = clamp((xb * aa - xa * ab) / det, 0.0, 255.0);
      }
      qa = ponta(a, pa); qb = ponta(b, pb); vec4 ra = vec4(qa * 2u + pa), reta = vec4(qb * 2u + pb) - ra; float l = max(dot(reta, reta), 1e-6);
      for (int i = 0; i < 16; i++) k[i] = clamp(round(dot(t[i] - ra, reta) / l * 15.0), 0.0, 15.0);
    }
    if (k[0] > 7.0) { uvec4 q = qa; qa = qb; qb = q; uint p = pa; pa = pb; pb = p; for (int i = 0; i < 16; i++) k[i] = 15.0 - k[i]; } // o primeiro ponto só tem 3 bits
    uvec4 w = uvec4(64u | qa.r << 7 | qb.r << 14 | qa.g << 21 | qb.g << 28, qb.g >> 4 | qa.b << 3 | qb.b << 10 | qa.a << 17 | qb.a << 24 | pa << 31, pb | uint(k[0]) << 1, 0u);
    for (int i = 1; i < 8; i++) w.z |= uint(k[i]) << (4 * i);
    for (int i = 0; i < 8; i++) w.w |= uint(k[i + 8]) << (4 * i);
    return w;
  }
  void main() {
    ivec2 canto = ivec2(gl_FragCoord.xy) * 4, fim = textureSize(uFoto, uNivel) - 1;
    for (int i = 0; i < 16; i++) {
      vec4 c = texelFetch(uFoto, min(canto + ivec2(i & 3, i >> 2), fim), uNivel);
      if (uSRGB) c.rgb = mix(c.rgb * 12.92, 1.055 * pow(c.rgb, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c.rgb));
      t[i] = c * 255.0;
    }
    bloco = uRelevo ? uvec4(bc4(0), bc4(1)) : bc7();
  }`;

const MINIMO = 65536; // pontos: menor que isto, não pesa
// Só imagem pronta: o que o site pinta ou escreve muda depois, e a comprimida não aceita remendo
const ehFoto = (x) => x?.isTexture && x.image && !(x.isCanvasTexture || x.isDataTexture || x.isRenderTargetTexture || x.isVideoTexture || x.isCompressedTexture || x.isCubeTexture) && x.format === THREE.RGBAFormat && x.type === THREE.UnsignedByteType;
const ladosDe = (x) => x.userData.lados || [x.image.width, x.image.height];

// Pontos por vez. Uma fatia de um milhão, na placa de um PC fraco, segurava o quadro por 60 ms: começa em 131 mil, e só a placa que acaba dentro do quadro ganha mais
const [MENOR, MAIOR] = [1 << 17, 1 << 20];

// Uma fatia por vez, em dois tempos: a placa faz a conta e, quando avisa que acabou, a fatia sobe para a textura nova. Com todas lá, a nova toma o lugar da antiga. A página nunca espera
export function criarCompactador(renderer) {
  const gl = renderer.getContext(), cor = gl.getExtension('EXT_texture_compression_bptc'), relevo = gl.getExtension('EXT_texture_compression_rgtc'), suave = gl.getExtension('EXT_texture_filter_anisotropic');
  if (!cor || !relevo) return { andar() {}, descartar() {} };
  const programa = gl.createProgram();
  [[gl.VERTEX_SHADER, VERTICE], [gl.FRAGMENT_SHADER, BLOCO]].forEach(([tipo, texto]) => { const s = gl.createShader(tipo); gl.shaderSource(s, texto); gl.compileShader(s); gl.attachShader(programa, s); gl.deleteShader(s); });
  gl.linkProgram(programa);
  const moldura = gl.createFramebuffer(), vazio = gl.createVertexArray();
  const REPETE = { [THREE.RepeatWrapping]: gl.REPEAT, [THREE.ClampToEdgeWrapping]: gl.CLAMP_TO_EDGE, [THREE.MirroredRepeatWrapping]: gl.MIRRORED_REPEAT };
  const naPlaca = (textura) => renderer.properties.get(textura).__webglTexture, vistas = new WeakSet(), fila = [];
  let obra = null, quadro = 0, onde = null, fatia = MENOR, desde = 0; // obra: a textura da vez; desde: quando a última fatia começou

  const ver = (x, ehRelevo) => { if (ehFoto(x) && !x.userData.vindo && !vistas.has(x) && naPlaca(x)) { vistas.add(x); const [w, h] = ladosDe(x); if (w * h >= MINIMO && w % 4 + h % 4 === 0) fila.push({ textura: x, ehRelevo, w, h }); } };
  // O que sobe antes de estar numa cena (as pinturas e a cidade, no ensaio da viagem) entra na fila aqui. Só as cores: um relevo, sem o material, não se distingue
  const { initTexture } = renderer;
  renderer.initTexture = (x) => { initTexture(x); if (x.colorSpace === THREE.SRGBColorSpace) ver(x, false); };
  // Só os campos que levam foto: abrir os cem de cada material, de segundo em segundo, dava um engasgo na máquina fraca
  const CAMPOS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'bumpMap', 'alphaMap', 'lightMap', 'specularMap'];
  const verMaterial = (m) => { if (!m) return; CAMPOS.forEach((campo) => { if (m[campo]) ver(m[campo], campo === 'normalMap'); }); if (m.uniforms) Object.values(m.uniforms).forEach((u) => ver(u?.value, false)); };
  function procurar(cenas) { cenas.forEach((cena) => cena.traverse(({ material }) => { if (Array.isArray(material)) material.forEach(verMaterial); else verMaterial(material); })); }
  function comecar({ textura, ehRelevo, w, h }) {
    const comNiveis = textura.generateMipmaps && ![THREE.LinearFilter, THREE.NearestFilter].includes(textura.minFilter), srgb = textura.colorSpace === THREE.SRGBColorSpace, fatias = [], nova = gl.createTexture(), tela = gl.createTexture();
    const formato = ehRelevo ? relevo.COMPRESSED_RED_GREEN_RGTC2_EXT : srgb ? cor.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT : cor.COMPRESSED_RGBA_BPTC_UNORM_EXT;
    let niveis = 0;
    for (let x = w, y = h; ; x = Math.max(1, x >> 1), y = Math.max(1, y >> 1)) { // cada nível, em tiras de blocos de 4 x 4
      const bx = Math.ceil(x / 4), by = Math.ceil(y / 4), linhas = Math.max(1, Math.floor(MENOR / 16 / bx));
      for (let l = 0; l < by; l += linhas) { const altas = Math.min(linhas, by - l); fatias.push({ n: niveis, x, y, bx, by, l, altas, bytes: bx * altas * 16 }); }
      niveis += 1; if (!comNiveis || (x === 1 && y === 1)) break;
    }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tela); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32UI, w / 4, h / 4);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, nova); gl.texStorage2D(gl.TEXTURE_2D, niveis, formato, w, h);
    [[gl.TEXTURE_WRAP_S, REPETE[textura.wrapS]], [gl.TEXTURE_WRAP_T, REPETE[textura.wrapT]], [gl.TEXTURE_MIN_FILTER, comNiveis ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(([qual, valor]) => gl.texParameteri(gl.TEXTURE_2D, qual, valor));
    if (suave) gl.texParameterf(gl.TEXTURE_2D, suave.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(textura.anisotropy, renderer.capabilities.getMaxAnisotropy()));
    return { textura, ehRelevo, srgb, foto: naPlaca(textura), nova, tela, formato, fatias, lote: null };
  }
  function calcular(o) {
    const lote = [], dados = gl.createBuffer(); let bytes = 0;
    while (o.fatias.length && (!lote.length || bytes + o.fatias[0].bytes <= fatia)) { lote.push({ ...o.fatias[0], de: bytes }); bytes += o.fatias.shift().bytes; }
    onde ??= Object.fromEntries(['uFoto', 'uNivel', 'uRelevo', 'uSRGB'].map((nome) => [nome, gl.getUniformLocation(programa, nome)])); // só agora: perguntar logo depois de montar o programa faria a página esperar por ele
    gl.useProgram(programa); gl.bindVertexArray(vazio);
    [gl.BLEND, gl.DEPTH_TEST, gl.CULL_FACE, gl.STENCIL_TEST].forEach((x) => gl.disable(x)); gl.enable(gl.SCISSOR_TEST); gl.colorMask(true, true, true, true);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, o.foto);
    gl.bindFramebuffer(gl.FRAMEBUFFER, moldura); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, o.tela, 0);
    gl.uniform1i(onde.uFoto, 0); gl.uniform1i(onde.uRelevo, o.ehRelevo ? 1 : 0); gl.uniform1i(onde.uSRGB, o.srgb ? 1 : 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, dados); gl.bufferData(gl.PIXEL_PACK_BUFFER, bytes, gl.STREAM_COPY);
    lote.forEach(({ n, bx, by, l, altas, de }) => { gl.viewport(0, 0, bx, by); gl.scissor(0, l, bx, altas); gl.uniform1i(onde.uNivel, n); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, l, bx, altas, gl.RGBA_INTEGER, gl.UNSIGNED_INT, de); });
    gl.disable(gl.SCISSOR_TEST); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.bindVertexArray(null); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0);
    o.lote = lote; o.dados = dados; o.cerca = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); desde = performance.now(); gl.flush();
  }
  function subir(o) {
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, o.nova); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, o.dados);
    o.lote.forEach(({ n, x, y, l, altas, bytes, de }) => gl.compressedTexSubImage2D(gl.TEXTURE_2D, n, 0, l * 4, x, Math.min(altas * 4, y - l * 4), o.formato, bytes, de));
    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null); soltarLote(o);
  }
  function soltarLote(o) { if (!o.lote) return; gl.deleteBuffer(o.dados); gl.deleteSync(o.cerca); o.lote = null; }
  function acabar(o, valeu) {
    soltarLote(o); gl.deleteTexture(o.tela);
    if (valeu) { renderer.properties.get(o.textura).__webglTexture = o.nova; gl.deleteTexture(o.foto); } else gl.deleteTexture(o.nova);
    obra = null;
  }
  return {
    andar(...cenas) { // uma vez por quadro, antes de desenhar
      if (!fila.length && quadro % 60 === 0) procurar(cenas); // de segundo em segundo, o que chegou de novo
      quadro += 1;
      if (!obra && !fila.length) return;
      if (obra && naPlaca(obra.textura) !== obra.foto) acabar(obra, false); // a que saiu da placa no meio da conta fica para trás
      if (obra?.lote) {
        if (gl.getSyncParameter(obra.cerca, gl.SYNC_STATUS) !== gl.SIGNALED) return; // a placa ainda não acabou: fica para o próximo quadro
        const levou = performance.now() - desde; if (levou < 20) fatia = Math.min(fatia * 2, MAIOR); else if (levou > 36) fatia = Math.max(fatia / 2, MENOR);
        subir(obra); if (!obra.fatias.length) acabar(obra, true);
      }
      while (!obra && fila.length) { const proxima = fila.shift(); if (naPlaca(proxima.textura)) obra = comecar(proxima); }
      if (obra) calcular(obra);
      renderer.resetState();
    },
    descartar() { if (obra) acabar(obra, false); gl.deleteProgram(programa); gl.deleteFramebuffer(moldura); gl.deleteVertexArray(vazio); }
  };
}
