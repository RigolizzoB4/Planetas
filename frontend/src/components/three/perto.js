// De perto: cada corpo veste a malha fina e as texturas grandes quando a câmera chega e as devolve quando ela sai, então só um ou dois
// conjuntos ocupam a placa de vídeo por vez. São os mapas oficiais da NASA e da USGS, preparados em tools/blender/mapas_nasa.py.
import * as THREE from 'three';
import { arquivo as endereco } from '../../lib/arquivo';
import { modoLeve } from '../../lib/tela';
import { DE_TITA } from './atmosfera';
import { malhaFina } from './redondo';
import { abrirFoto, fechar } from './texturasLeves';

const PASTA = '/textures/alta';
// Campo do material -> arquivo. Os relevos vão em AVIF: em mapa de normais ele guarda mais detalhe do que o WebP, na metade do tamanho; nas cores, os dois empatam
const CONJUNTOS = {
  Mercury: { map: 'mercurio', normalMap: 'mercurio_relevo' },
  Moon: { map: 'lua', normalMap: 'lua_relevo' }, // a do anel de satélites
  Lua: { map: 'lua', normalMap: 'lua_relevo' }, // a mesma, em volta da Terra
  Mars: { map: 'marte', normalMap: 'marte_relevo' },
  Earth: { map: 'terra', emissiveMap: 'terra_noite' },
  EarthNight: { emissiveMap: 'terra_noite' }, // só as cidades acesas: na abertura da jornada, o resto dela está no escuro
  EarthClouds: { map: 'terra_nuvens' },
  Jupiter: { map: 'jupiter' },
  Saturn: { map: 'saturno' },
  Pluto: { map: 'plutao', normalMap: 'plutao_relevo' },
  Io: { map: 'io', normalMap: 'io_relevo' },
  Europa: { map: 'europa', normalMap: 'europa_relevo' },
  Ganymede: { map: 'ganimedes', normalMap: 'ganimedes_relevo' },
  Callisto: { map: 'calisto', normalMap: 'calisto_relevo' }
};

const abrir = (arquivo) => abrirFoto(endereco(`${PASTA}/${arquivo}.${arquivo.endsWith('_relevo') ? 'avif' : 'webp'}`));

// Celular (também deitado), aparelho com pouca memória, economia de dados e modo leve ficam com a textura do próprio GLB
export const cabeDePerto = () => !modoLeve() && Math.min(window.innerWidth, window.innerHeight) >= 600 && !(navigator.deviceMemory <= 4) && !navigator.connection?.saveData;

// malhaDe(chave) -> a malha do corpo, ou undefined se ele ainda não chegou
export function criarPerto(renderer, malhaDe) {
  const vestidos = new Map(); // chave -> { malha, grossa: malha do GLB, material, antes: {campo: textura do GLB}, novas: [textura de perto], saiu }
  let fim = false;
  const jogarFora = (textura) => { textura.dispose(); textura.image?.close?.(); };
  const soltar = (chave) => {
    const v = vestidos.get(chave);
    if (!v) return;
    vestidos.delete(chave);
    v.saiu = true;
    if (v.grossa) { v.malha.geometry.dispose(); v.malha.geometry = v.grossa; }
    Object.entries(v.antes).forEach(([campo, textura]) => { v.material[campo] = textura; });
    if (v.material?.userData.uCinza) v.material.userData.uCinza.value = 0;
    v.novas.forEach(jogarFora);
  };
  // O GLB pode chegar depois do pedido: espera por ele até 15 segundos
  async function quandoChegar(qual, v) {
    for (let n = 0; n < 60 && !v.saiu && !fim && qual()?.geometry?.userData.redonda === undefined; n += 1) await new Promise((r) => { setTimeout(r, 250); });
    await new Promise((r) => { setTimeout(r, 0); }); // a esfera fina vem noutra tarefa: quem pede acabou de montar os programas nesta
    return v.saiu || fim ? null : qual();
  }
  async function vestirUm(chave, qual) {
    if (vestidos.has(chave)) return;
    const v = { malha: qual(), antes: {}, novas: [], saiu: false };
    vestidos.set(chave, v);
    try {
      const chegando = Object.entries((cabeDePerto() && CONJUNTOS[chave]) || {}).map(([campo, arquivo]) => [campo, abrir(arquivo)]);
      const malha = await quandoChegar(qual, v);
      if (malha?.geometry?.userData.redonda) { v.malha = malha; v.grossa = malha.geometry; malha.geometry = malhaFina(v.grossa); }
      for (const [campo, carga] of chegando) {
        const textura = await carga, material = v.saiu || fim ? null : malha?.material, antiga = material?.[campo];
        if (!antiga) { jogarFora(textura); continue; }
        ['flipY', 'colorSpace', 'wrapS', 'wrapT', 'channel'].forEach((k) => { textura[k] = antiga[k]; });
        textura.anisotropy = 16; textura.needsUpdate = true;
        await new Promise((r) => { setTimeout(r, 0); }); // duas que chegam juntas não sobem na mesma tarefa: cada uma já leva dois décimos de segundo num PC fraco
        if (v.saiu || fim) { jogarFora(textura); continue; }
        renderer.initTexture(textura); // sobe para a placa agora, e não no primeiro quadro em que o corpo aparece
        fechar(textura); // e, já na placa, a imagem aberta sai da memória comum: 32 MB numa de 4096
        v.material = material; v.antes[campo] = antiga; v.novas.push(textura);
        material[campo] = textura;
        if (material.userData.uCinza) material.userData.uCinza.value = 1;
      }
    } catch (erro) { console.warn('[texturas]', chave, erro?.message || erro); }
  }
  return {
    // Só os corpos pedidos ficam vestidos de perto; os outros devolvem tudo. escolhida: a malha clicada, porque a mesma lua aparece em volta do planeta e no anel de satélites
    vestir(chaves, escolhida) {
      if (fim) return Promise.resolve();
      if (chaves.some((c) => c !== 'EarthNight')) pedirGrao(renderer);
      const quais = chaves.flatMap((c) => (c === 'Earth' ? ['Earth', 'EarthClouds'] : [c])), qual = (c) => () => (escolhida?.name === c ? escolhida : malhaDe(c));
      [...vestidos].filter(([c, v]) => !quais.includes(c) || v.malha !== qual(c)()).forEach(([c]) => soltar(c));
      return Promise.all(quais.map((c) => vestirUm(c, qual(c))));
    },
    descartar() { fim = true; [...vestidos.keys()].forEach(soltar); if (tGrao.value !== NEUTRO) { tGrao.value.dispose(); tGrao.value = NEUTRO; pedido = null; } }
  };
}

// O grão do chão: o que é menor que um ponto do mapa. De perto, o maior mapa do site vira um borrão, e um de 16384 não caberia num PC comum. Este ladrilho pequeno, com o
// relevo de verdade das terras altas da Lua (mapas_nasa.py, "rocha"), entra em dois tamanhos, projetado por três lados, na cor e no relevo. De longe, a média dele é
// lisa, e ele some sozinho. Em cada corpo: quanto de relevo, quanto de tom e quantos ladrilhos por raio
const NEUTRO = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1), tGrao = { value: NEUTRO };
NEUTRO.needsUpdate = true;
let pedido = null;
function pedirGrao(renderer) {
  pedido ??= abrirFoto(endereco(`${PASTA}/rocha.webp`), true)
    .then((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; renderer.initTexture(t); fechar(t); tGrao.value = t; }) // já na placa: a primeira lua de pedra não espera por ela
    .catch(() => { pedido = null; }); // sem ela, fica o mapa sozinho
}
const GRAO = {
  mercurio: [0.50, 0.36, 6], lua: [0.45, 0.40, 6], marte: [0.16, 0.16, 7], plutao: [0.30, 0.26, 6], calisto: [0.60, 0.55, 5], ganimedes: [0.40, 0.42, 5], europa: [0.12, 0.16, 6], io: [0.14, 0.18, 6],
  titania: [0.80, 0.75, 2.6], oberon: [0.80, 0.75, 2.6], miranda: [0.75, 0.70, 2.6], mimas: [0.75, 0.60, 2.6], reia: [0.70, 0.65, 2.6], encelado: [0.20, 0.22, 3], tritao: [0.32, 0.36, 3], caronte: [0.65, 0.62, 2.6], fobos: [0.45, 0.45, 2.5], deimos: [0.30, 0.35, 2.5]
};
const COM_GRAO = [
  ['#include <clipping_planes_pars_fragment>', `#include <clipping_planes_pars_fragment>
  varying vec3 vNoCorpo; uniform sampler2D tGrao; uniform vec3 uGraoDele; uniform mat3 normalMatrix; vec3 pendeOChao = vec3(0.0);
  vec4 graoEm(vec3 p, vec3 lado) { // a inclinação do chão, em x, y e z, e o tom
    vec3 a = texture2D(tGrao, p.zy).rgb - 0.5, b = texture2D(tGrao, p.xz).rgb - 0.5, c = texture2D(tGrao, p.xy).rgb - 0.5;
    return vec4(vec3(0.0, a.g, a.r) * lado.x + vec3(b.r, 0.0, b.g) * lado.y + vec3(c.r, c.g, 0.0) * lado.z, dot(vec3(a.b, b.b, c.b), lado));
  }`],
  ['#include <map_fragment>', `#include <map_fragment>
  vec3 noChao = normalize(vNoCorpo), ladoDoChao = pow(abs(noChao), vec3(6.0)); ladoDoChao /= ladoDoChao.x + ladoDoChao.y + ladoDoChao.z;
  vec4 doGrao = graoEm(noChao * uGraoDele.z, ladoDoChao) + graoEm(noChao.yzx * uGraoDele.z * 3.7 + 0.37, ladoDoChao.yzx).zxyw * 0.8;
  diffuseColor.rgb *= max(1.0 + uGraoDele.y * 2.0 * doGrao.w, 0.0); pendeOChao = normalMatrix * doGrao.xyz * 2.0 * uGraoDele.x;`],
  ['#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  normal = normalize(normal + pendeOChao - normal * dot(pendeOChao, normal));']
];

// Nas nuvens, o mesmo ladrilho entra esticado no sentido do vento e só na cor: fiapos que o mapa não alcança. Quanto, em cada planeta
const FIAPOS = { venus: 0.22, jupiter: 0.26, saturno: 0.14, netuno: 0.16 };
const COM_FIAPOS = [
  ['#include <clipping_planes_pars_fragment>', '#include <clipping_planes_pars_fragment>\n  uniform sampler2D tGrao; uniform float uFiapos;'],
  ['#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.rgb *= 1.0 + uFiapos * (texture2D(tGrao, vMapUv * vec2(9.0, 22.0)).b + texture2D(tGrao, vMapUv * vec2(23.0, 61.0) + 0.3).b - 1.0);']
];

// O GLTFLoader inverte o eixo norte-sul do relevo em malha sem tangente; quem muda a força tem de manter o sinal
export const forcaDoRelevo = (material, forca) => material?.normalScale?.set(forca, -forca);

// Onde o filme põe as luzes do Sudeste em alta (viagem/cidade.js), as do globo se apagam: vistas rente ao chão, as duas não casam. 0 = nada muda
export const SUDESTE = { oeste: -56, leste: -38, norte: -16, sul: -30 }, cidadeEmAlta = { value: 0 };

// A borda do lado da noite: um fio de luz, para o corpo continuar redondo contra o céu preto. gasoso: nos planetas de gás, o ar
// espalha a luz, e a noite chega aos poucos; e a beira do disco escurece. Só no filme; na exploração vale 0
export const bordaDaNoite = { value: 0 };
export const terraAparece = { value: 1 }; // 0 = no escuro: no começo do filme, a Terra inteira sai dele, com o ar e as cidades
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
// Netuno, no azul que a Voyager 2 viu, sem o roxo do mapa: a mancha escura do sul e, em volta dela e nas faixas do meio, cirros brancos de metano
const EM_NETUNO = `
      float lat = vPolo.y; vec2 ateAMancha = vec2(abs(fract(vMapUv.x - uMancha + 0.5) - 0.5) * 6.2832, (lat + 0.36) * 2.1);
      float mancha = dot(ateAMancha, ateAMancha), fio = texture2D(tGrao, vMapUv * vec2(1.0, 5.0), 1.6).b + texture2D(tGrao, vMapUv * vec2(3.0, 17.0) + 0.41, 2.2).b - 1.0; // o número no fim borra: nítidos, pareciam arranhões
      vec3 longe = vec3((lat + 0.60) / 0.10, (lat - 0.42) / 0.09, (sqrt(mancha) - 0.42) / 0.08), faixas = exp(-longe * longe); // vezes ele mesmo: pow de número negativo não tem valor em toda placa
      float cirros = smoothstep(-0.08, 0.46, fio) * (0.50 * faixas.x + 0.37 * faixas.y + 0.74 * faixas.z * step(lat, -0.36));
      outgoingLight = mix(outgoingLight, dot(outgoingLight, vec3(0.30, 0.59, 0.11)) * vec3(0.55, 1.30, 2.90), 0.72 * uBorda);
      outgoingLight *= mix(vec3(1.0), vec3(1.12, 1.10, 1.04) * (1.0 + 0.06 * sin(lat * 13.0 + 0.7) + 0.05 * sin(lat * 29.0)) * (1.0 - 0.42 * exp(-mancha * mancha * 90.0)), uBorda);
      outgoingLight += vec3(0.80, 0.90, 1.0) * dot(outgoingLight, vec3(0.7, 0.9, 0.5)) * cirros * uBorda;`;
// Titã não tem contorno: perto da beira, o olhar só atravessa névoa, e o disco termina na mesma luz em que a casca de ar (./atmosfera) começa
const EM_TITA = `
      float comSol = smoothstep(-0.30, 0.45, dot(normalize(vNormal), normalize((viewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz + vViewPosition)));
      outgoingLight = mix(outgoingLight, vec3(${new THREE.Color(DE_TITA.cor).toArray().map((c) => c.toFixed(4))}) * (0.15 + 1.35 * comSol) * (0.12 + 0.88 * comSol), pow(1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0), 2.2));`;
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
const COM_POLO = ['urano', 'netuno'], DELE = { urano: EM_URANO, netuno: EM_NETUNO.replace('uMancha', '0.62'), tita: EM_TITA, marte: AR_FINO, terra: AR_AZUL, plutao: NEVOA }; // o que só um corpo tem
export function comBorda(material, gasoso, qual) {
  const antes = material.onBeforeCompile, chave = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    antes?.call(material, shader, renderer);
    shader.uniforms.uBorda = bordaDaNoite; if (qual === 'terra') shader.uniforms.uAparece = terraAparece;
    const comPolo = COM_POLO.includes(qual);
    if (comPolo) shader.vertexShader = `varying vec3 vPolo;\n${shader.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPolo = normalize(position);');
    if (GRAO[qual]) {
      shader.uniforms.tGrao = tGrao; shader.uniforms.uGraoDele = { value: new THREE.Vector3(...GRAO[qual]) };
      shader.vertexShader = `varying vec3 vNoCorpo;\n${shader.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n vNoCorpo = position;');
      COM_GRAO.forEach((troca) => { shader.fragmentShader = shader.fragmentShader.replace(...troca); });
    }
    if (FIAPOS[qual]) {
      shader.uniforms.tGrao = tGrao; shader.uniforms.uFiapos = { value: FIAPOS[qual] };
      COM_FIAPOS.forEach((troca) => { shader.fragmentShader = shader.fragmentShader.replace(...troca); });
    }
    shader.fragmentShader = `uniform float uBorda${qual === 'terra' ? ', uAparece' : ''};${comPolo ? ' varying vec3 vPolo;' : ''}\n${shader.fragmentShader}`.replace(...SO_DE_DIA).replace('#include <opaque_fragment>', `${gasoso ? NO_GAS.replace('BEIRA', qual === 'urano' ? '0.42' : '0.34') : ''}${DELE[qual] || ''}
      outgoingLight += diffuseColor.rgb * uBorda * (0.013 + 0.04 * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0));${qual === 'terra' ? '\n      outgoingLight *= uAparece;' : ''}
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `${chave} borda${gasoso ? ' gás' : ''}${DELE[qual] ? ` ${qual}` : ''}${GRAO[qual] ? ' grão' : ''}${FIAPOS[qual] ? ' fiapos' : ''}`;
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
