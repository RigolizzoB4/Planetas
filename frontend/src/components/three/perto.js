// Texturas de perto: cada corpo veste as dele quando a câmera chega e as devolve quando ela sai, então só um ou dois
// conjuntos ocupam a placa de vídeo por vez. São os mapas oficiais da NASA e da USGS, preparados em tools/blender/mapas_nasa.py.
import * as THREE from 'three';
import { modoLeve } from '../../lib/tela';

const PASTA = `${process.env.PUBLIC_URL || ''}/textures/alta`;
// Campo do material -> arquivo
const CONJUNTOS = {
  Mercury: { map: 'mercurio', normalMap: 'mercurio_relevo' },
  Moon: { map: 'lua', normalMap: 'lua_relevo' },
  Mars: { map: 'marte', normalMap: 'marte_relevo' },
  Earth: { map: 'terra', emissiveMap: 'terra_noite' },
  EarthClouds: { map: 'terra_nuvens' },
  Jupiter: { map: 'jupiter' },
  Saturn: { map: 'saturno' },
  Pluto: { map: 'plutao', normalMap: 'plutao_relevo' }
};

// Fora da linha principal a imagem é aberta sem congelar o filme; o Safari não aceita as opções e abre do jeito comum
const semTrancar = typeof createImageBitmap === 'function' && !/^((?!chrome|android).)*safari/i.test(navigator.userAgent);
async function abrir(arquivo) {
  const url = `${PASTA}/${arquivo}.webp`;
  if (!semTrancar) return new THREE.TextureLoader().loadAsync(url);
  const imagem = await new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).loadAsync(url);
  return new THREE.Texture(imagem);
}

// Celular (também deitado), aparelho com pouca memória, economia de dados e modo leve ficam com a textura do próprio GLB
export const cabeDePerto = () => !modoLeve() && Math.min(window.innerWidth, window.innerHeight) >= 600 && !(navigator.deviceMemory <= 4) && !navigator.connection?.saveData;

// malhaDe(chave) -> a malha do corpo, ou undefined se ele ainda não chegou
export function criarPerto(renderer, malhaDe) {
  const vestidos = new Map(); // chave -> { material, antes: {campo: textura do GLB}, novas: [textura de perto], saiu }
  let fim = false;
  const jogarFora = (textura) => { textura.dispose(); textura.image?.close?.(); }; // a imagem aberta fora da linha principal também ocupa memória
  const soltar = (chave) => {
    const v = vestidos.get(chave);
    if (!v) return;
    vestidos.delete(chave);
    v.saiu = true;
    Object.entries(v.antes).forEach(([campo, textura]) => { v.material[campo] = textura; });
    if (v.material?.userData.uCinza) v.material.userData.uCinza.value = 0;
    v.novas.forEach(jogarFora);
  };
  async function vestirUm(chave) {
    if (vestidos.has(chave) || !CONJUNTOS[chave]) return;
    const v = { antes: {}, novas: [], saiu: false };
    vestidos.set(chave, v);
    try {
      const chegando = Object.entries(CONJUNTOS[chave]).map(([campo, arquivo]) => [campo, abrir(arquivo)]);
      for (const [campo, carga] of chegando) {
        const textura = await carga;
        // o GLB pode chegar depois da textura: espera por ele até 15 segundos
        for (let n = 0; n < 60 && !v.saiu && !fim && !malhaDe(chave)?.material?.[campo]; n += 1) await new Promise((r) => { setTimeout(r, 250); });
        const material = malhaDe(chave)?.material, antiga = material?.[campo];
        if (v.saiu || fim || !antiga) { jogarFora(textura); continue; }
        ['flipY', 'colorSpace', 'wrapS', 'wrapT', 'channel'].forEach((k) => { textura[k] = antiga[k]; });
        textura.anisotropy = 16; textura.needsUpdate = true;
        renderer.initTexture(textura); // sobe para a placa agora, e não no primeiro quadro em que o corpo aparece
        v.material = material; v.antes[campo] = antiga; v.novas.push(textura);
        material[campo] = textura;
        if (material.userData.uCinza) material.userData.uCinza.value = 1;
      }
    } catch (erro) { console.warn('[texturas]', chave, erro?.message || erro); }
  }
  return {
    // Só os corpos pedidos ficam com a textura de perto; os outros a devolvem
    vestir(chaves) {
      if (fim || !cabeDePerto()) return Promise.resolve();
      const quais = chaves.flatMap((c) => (c === 'Earth' ? ['Earth', 'EarthClouds'] : [c]));
      [...vestidos.keys()].filter((c) => !quais.includes(c)).forEach(soltar);
      return Promise.all(quais.map(vestirUm));
    },
    descartar() { fim = true; [...vestidos.keys()].forEach(soltar); }
  };
}

// O GLTFLoader inverte o eixo norte-sul do relevo em malha sem tangente; quem muda a força tem de manter o sinal
export const forcaDoRelevo = (material, forca) => material?.normalScale?.set(forca, -forca);

// Onde o filme põe as luzes do Sudeste em alta (viagem/cidade.js), as do globo se apagam: vistas rente ao chão, as duas não casam. 0 = nada muda
export const SUDESTE = { oeste: -56, leste: -38, norte: -16, sul: -30 }, cidadeEmAlta = { value: 0 };

// A borda do lado da noite: um fio de luz, para o corpo continuar redondo contra o céu preto. gasoso: nos planetas de gás, o ar
// espalha a luz, e a noite chega aos poucos; e a beira do disco escurece. Só no filme; na exploração vale 0
export const bordaDaNoite = { value: 0 };
const NO_GAS = `
      vec3 aoSol = normalize((viewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz + vViewPosition);
      float reto = dot(normal, aoSol), espalha = pow(clamp((reto + 0.26) / 1.26, 0.0, 1.0), 1.6) - max(reto, 0.0);
      outgoingLight += diffuseColor.rgb * 1.43 * max(espalha, 0.0) * uBorda;
      outgoingLight *= mix(1.0, 1.10 * pow(clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), BEIRA), uBorda);`;
// Urano é quase liso: faixas bem leves e o polo mais claro, como nas fotos de telescópio. O polo fica no y da malha
const EM_URANO = `
      float lat = vPolo.y, claro = smoothstep(0.45, 0.95, abs(lat));
      outgoingLight *= 1.0 + uBorda * (0.050 * (sin(lat * 31.0 + 0.8) + sin(lat * 17.0)) * (1.0 - claro) + 0.24 * claro);
      // três nuvens altas de metano, esticadas pelo vento, como as que os telescópios veem; e a cor, ciano pálido de dia e neutra na virada para a noite, onde o azul e o verde viravam faixas
      float lon = atan(vPolo.z, vPolo.x); vec3 nuvens = vec3(0.0);
      for (int n = 0; n < 3; n++) { vec3 q = n == 0 ? vec3(0.4, 0.36, 7.0) : n == 1 ? vec3(2.7, -0.30, 9.0) : vec3(-1.6, 0.52, 11.0); float d = abs(mod(lon - q.x + 3.1416, 6.2832) - 3.1416); nuvens[n] = exp(-d * d * q.z * 4.0 - (lat - q.y - 0.05 * d) * (lat - q.y - 0.05 * d) * 1500.0); }
      outgoingLight *= 1.0 + 0.34 * dot(nuvens, vec3(1.0, 0.7, 0.8)) * uBorda;
      outgoingLight *= mix(vec3(1.0), mix(vec3(1.03, 1.0, 0.97), vec3(0.93, 1.0, 1.16), smoothstep(0.0, 0.50, reto)), uBorda);
      outgoingLight = mix(outgoingLight, dot(outgoingLight, vec3(0.30, 0.59, 0.11)) * vec3(0.94, 1.03, 1.03), 0.30 * claro * uBorda);`;
// O chão que já está na noite não pega Sol, por mais que o relevo se vire para ele: sem isto, as fendas de Marte brilhavam no escuro. Só no filme
const SO_DE_DIA = ['#include <lights_fragment_end>', `#include <lights_fragment_end>
  reflectedLight.directDiffuse *= mix(1.0, smoothstep(-0.05, 0.07, dot(normalize(vNormal), normalize((viewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz + vViewPosition))), uBorda);`];
// O ar fino de Marte: a noite chega em alguns graus, e há poeira na beira do lado do dia
const AR_FINO = `
      float reto = dot(normalize(vNormal), normalize((viewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz + vViewPosition));
      outgoingLight += diffuseColor.rgb * 1.2 * max(pow(clamp((reto + 0.16) / 1.16, 0.0, 1.0), 1.5) - max(reto, 0.0), 0.0) * uBorda;
      outgoingLight += vec3(0.34, 0.17, 0.10) * pow(1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0), 4.0) * smoothstep(-0.10, 0.45, reto) * uBorda;`;
// O ar da Terra também se vê por dentro do disco: perto da beira, o olhar atravessa mais dele, e o chão azula
const AR_AZUL = `
      float reto = dot(normalize(vNormal), normalize((viewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz + vViewPosition)), rente = 1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0);
      outgoingLight = mix(outgoingLight, vec3(0.20, 0.42, 0.86) * smoothstep(-0.12, 0.40, reto), (0.05 + 0.62 * pow(rente, 2.6)) * smoothstep(-0.15, 0.25, reto) * uBorda);`;
// A névoa rala de Plutão, azul na beira, como a New Horizons a fotografou contra o Sol; e, por causa dela, a noite que chega aos poucos
const NEVOA = `
      float reto = dot(normalize(vNormal), normalize((viewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz + vViewPosition));
      outgoingLight += diffuseColor.rgb * 1.1 * max(pow(clamp((reto + 0.20) / 1.20, 0.0, 1.0), 1.7) - max(reto, 0.0), 0.0) * uBorda;
      outgoingLight += vec3(0.10, 0.19, 0.34) * pow(1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0), 4.0) * smoothstep(-0.30, 0.30, reto) * uBorda;`;
const DELE = { urano: EM_URANO, marte: AR_FINO, terra: AR_AZUL, plutao: NEVOA }; // o que só um corpo tem
export function comBorda(material, gasoso, qual) {
  const antes = material.onBeforeCompile, chave = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    antes?.call(material, shader, renderer);
    shader.uniforms.uBorda = bordaDaNoite;
    if (qual === 'urano') shader.vertexShader = `varying vec3 vPolo;\n${shader.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPolo = normalize(position);');
    shader.fragmentShader = `uniform float uBorda;${qual === 'urano' ? ' varying vec3 vPolo;' : ''}\n${shader.fragmentShader}`.replace(...SO_DE_DIA).replace('#include <opaque_fragment>', `${gasoso ? NO_GAS.replace('BEIRA', qual === 'urano' ? '0.42' : '0.34') : ''}${DELE[qual] || ''}
      outgoingLight += diffuseColor.rgb * uBorda * (0.013 + 0.04 * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0));
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `${chave} borda${gasoso ? ' gás' : ''}${DELE[qual] ? ` ${qual}` : ''}`;
  material.needsUpdate = true;
}

// Nuvens: a textura do GLB traz a transparência no canal alfa; a de perto, em cinza, pesa um terço
export function nuvensEmCinza(material) {
  material.userData.uCinza = { value: 0 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCinza = material.userData.uCinza; shader.uniforms.uBorda = bordaDaNoite;
    shader.fragmentShader = `uniform float uCinza, uBorda;\n${shader.fragmentShader}`.replace('#include <map_fragment>', `
      vec4 nuvem = texture2D(map, vMapUv);
      diffuseColor *= mix(nuvem, vec4(1.0, 1.0, 1.0, nuvem.g), uCinza);
      diffuseColor.a *= 1.0 - 0.72 * uBorda * pow(1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0), 3.0); // na beira do disco, atrás do ar`);
  };
}

// ---------- sombras por conta, sem mapa de sombra: o Sol é um ponto na origem, e os corpos são esferas e anéis
const PONTO_NO_MUNDO = ['#include <project_vertex>', '#include <project_vertex>\n vNoMundo = (modelMatrix * vec4(transformed, 1.0)).xyz;'];
const APAGAR = (conta) => ['#include <aomap_fragment>', `#include <aomap_fragment>\n ${conta}\n reflectedLight.directDiffuse *= luz; reflectedLight.directSpecular *= luz;`];
function comSombra(material, uniformes, declara, conta) {
  const antes = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    antes?.(shader, renderer);
    Object.assign(shader.uniforms, uniformes);
    shader.vertexShader = `varying vec3 vNoMundo;\n${shader.vertexShader}`.replace(...PONTO_NO_MUNDO);
    shader.fragmentShader = `varying vec3 vNoMundo;\n${declara}\n${shader.fragmentShader}`.replace(...APAGAR(conta));
  };
  material.customProgramCacheKey = () => declara + conta; // sem isto, dois corpos com contas diferentes dividiriam o programa
  material.needsUpdate = true;
}
// A sombra do planeta no anel
export function sombraNoAnel(material, centro, raio) {
  comSombra(material, { uCentro: { value: centro }, uRaio: { value: raio } }, 'uniform vec3 uCentro; uniform float uRaio;', `
    vec3 raioDoSol = normalize(vNoMundo); float ateOCentro = dot(uCentro, raioDoSol);
    float luz = length(vNoMundo) < ateOCentro ? 1.0 : smoothstep(uRaio * 0.985, uRaio * 1.02, length(uCentro - raioDoSol * ateOCentro));`);
}
// A sombra do anel no planeta. faixa: raio de dentro e de fora, e a posição de cada um na textura
export function sombraDoAnel(material, { centro, normal, textura, faixa }) {
  comSombra(material, { uCentro: { value: centro }, uNormal: { value: normal }, tAnel: textura, uFaixa: { value: faixa } },
    'uniform vec3 uCentro, uNormal; uniform sampler2D tAnel; uniform vec4 uFaixa;', `
    vec3 paraOSol = normalize(-vNoMundo); float cruza = dot(uCentro - vNoMundo, uNormal) / dot(paraOSol, uNormal), luz = 1.0;
    float longe = length(vNoMundo + paraOSol * cruza - uCentro), nela = (longe - uFaixa.x) / (uFaixa.y - uFaixa.x);
    if (cruza > 0.0 && nela > 0.0 && nela < 1.0) luz = 1.0 - 0.80 * smoothstep(0.0, 0.34, nela) * texture2D(tAnel, vec2(mix(uFaixa.z, uFaixa.w, nela), 0.5)).a;`);
}
// A sombra das luas no planeta: o ponto preto que corre sobre as nuvens de Júpiter. luas: [Vector4(x, y, z, raio)]
export const forcaDaSombraDasLuas = { value: 1 }; // 0 no filme: as luas do site andam mais perto que as de verdade, e a sombra delas pareceria um buraco no planeta
export function sombraDasLuas(material, luas) {
  comSombra(material, { uLuas: { value: luas }, uForcaDasLuas: forcaDaSombraDasLuas }, `uniform vec4 uLuas[${luas.length}]; uniform float uForcaDasLuas;`, `
    vec3 paraOSol = normalize(-vNoMundo); float luz = 1.0;
    for (int k = 0; k < ${luas.length}; k++) { vec3 ate = uLuas[k].xyz - vNoMundo; if (dot(ate, paraOSol) > 0.0) luz *= smoothstep(uLuas[k].w * 0.80, uLuas[k].w * 1.12, length(cross(ate, paraOSol))); }
    luz = mix(1.0, luz, uForcaDasLuas);`);
}
