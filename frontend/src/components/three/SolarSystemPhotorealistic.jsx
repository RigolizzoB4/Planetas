import React, { useRef, useEffect, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass';
import { OutlinePass } from 'three/examples/jsm/postprocessing/OutlinePass';
import { useSolarSystemStore, findBySceneKey } from '../../store/solarSystemStore';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils';
import { fotoDe } from './viagem/planos';
import { agora as instante, cenaParada, emPausa } from './viagem/relogio';
import { PARTIDA, NAVE, GIRO_DA_NAVE } from './viagem/voo';
import { criarNomes } from './nomes';
import { alvoNoPonto } from '../../lib/toque';
import { aoGesto } from '../../lib/gestos';
import { semAnimacao, modoLeve, pedirModoLeve } from '../../lib/tela';
import { criarFolego } from '../../lib/respiro';
import { SO_AS_LUZES, criarEnsaio, marcarLuzes, programasProntos, quadro } from './ensaio';
import { GLB_DO_CORPO, aparecerPronto, carregarGlb, esquecerGlbs, liberarOsOutros, pedirCorpo, prepararCom, vestirCorpo, novaMalha, pecaDoGlb, trocarPorModelo } from './corpos3d';
import { criarPerto, cabeDePerto, forcaDoRelevo, nuvensEmCinza, sombraNoAnel, sombraDoAnel, sombraDasLuas, forcaDaSombraDasLuas, bordaDaNoite, terraAparece, cidadeEmAlta, SUDESTE } from './perto';
import { criarCeuReal } from './ceuReal';
import { criarCursos } from './cursos';
import { criarAmostras, criarEstudio, darAcabamento, luzPrincipal, comFiltro, comGrao, grao, verAlfa } from './acabamento';
import { MUNDOS, ambienteDe, criarMundo, olharDoMundo } from './mundos';
import { criarJornada } from './jornada';
import { texturaRadial, degrade } from './radial';
import { texturasLeves } from './texturasLeves';
import { criarCompactador } from './compactar';
import { criarRitmo } from './ritmo';
import { maquinaFraca } from './maquinaFraca';
import { criarAtmosfera, dia, fino, ESPESSA, FINA, VERT } from './atmosfera';
import { criarFoco, fracaoDaAlturaOcupada } from './foco';

// Placas Intel antigas (UHD 620) não obedecem à profundidade que o shader grava quando o material é translúcido: a marca sumia do Sol, e
// os brilhos, da frente dos planetas. Com um descarte no caminho elas obedecem, mesmo este, que nunca acontece
THREE.ShaderChunk.logdepthbuf_fragment = THREE.ShaderChunk.logdepthbuf_fragment.replace('gl_FragDepthEXT', 'if (vFragDepth < 0.0) discard;\n\tgl_FragDepthEXT');

// ==================== GLSL SHADERS ====================
// O corte do Sol abre como um leque: com uAbre em 0, a fotosfera dá a volta inteira; em 1, três quartos dela, e o quarto que falta mostra o interior
const VERT_DO_SOL = VERT.replace(/\bposition\b/g, 'lugar').replace(/\bnormal\b/g, 'praFora').replace('void main() {', `uniform float uAbre;
  void main() {
    float gira = uv.x * PI2 * 0.25 * uAbre; mat3 leque = mat3(cos(gira), 0.0, sin(gira), 0.0, 1.0, 0.0, -sin(gira), 0.0, cos(gira)); vec3 lugar = leque * position, praFora = leque * normal;`);
// Fotosfera: a foto do Sol (GLB do Blender) fervendo devagar, com granulação e borda mais fria
const SUN_FRAG = `
  #include <common>
  #include <logdepthbuf_pars_fragment>
  uniform float uTime;
  uniform sampler2D uTex;
  uniform float uHasTex;
  uniform float uEmission, uBorda; // uBorda: 1 no filme, 0 na exploração
  varying vec2 vUv;
  varying vec3 vObjDir;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  // Ruído 3D na direção do ponto: não deixa costura na volta da esfera
  float hash3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float n3d(vec3 p){
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
      f.z);
  }
  float fbm3(vec3 p){
    float v = 0.0, a = 0.5;
    for(int i = 0; i < 5; i++){ v += a * n3d(p); p = p * 2.02 + vec3(1.7); a *= 0.5; }
    return v;
  }

  // Rampa de temperatura: do laranja fundo das manchas ao branco quente das fáculas
  vec3 corSolar(float t){
    vec3 c = mix(vec3(0.42, 0.06, 0.01), vec3(1.00, 0.33, 0.03), smoothstep(0.08, 0.46, t));
    c = mix(c, vec3(1.00, 0.62, 0.12), smoothstep(0.42, 0.76, t));
    return mix(c, vec3(1.00, 0.90, 0.62), smoothstep(0.78, 1.0, t));
  }

  void main() {
    vec3 d = normalize(vObjDir);
    // A esfera é a do three.js e a foto vem do GLB, que não inverte o V
    vec2 uv = vec2(vUv.x, 1.0 - vUv.y);

    // Fluxo lento do plasma: a foto se deforma aos poucos
    vec2 fluxo = vec2(fbm3(d * 3.0 + vec3(0.0, uTime * 0.020, 0.0)),
                      fbm3(d * 3.0 + vec3(5.2, -uTime * 0.017, 1.3))) - 0.5;
    float brilho = dot(texture2D(uTex, uv + fluxo * 0.022).rgb, vec3(0.30, 0.59, 0.11));
    if(uHasTex < 0.5) brilho = 0.30 + 0.45 * fbm3(d * 2.2);

    // Células de convecção que fervem + granulação fina
    float celulas = fbm3(d * 9.0 + vec3(0.0, 0.0, uTime * 0.05));
    float graos = fbm3(d * 42.0 + vec3(uTime * 0.11));
    vec3 c = corSolar(clamp(brilho * 0.70 + celulas * 0.34 + (graos - 0.5) * 0.20 - 0.16, 0.0, 1.0));

    // Escurecimento do limbo: a borda do disco é mais fria e mais vermelha
    float mu = clamp(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0, 1.0); // abs: a fatia do avesso
    if (uBorda > 0.0) { // de perto, no filme: grãos mais finos, com o contorno escuro entre eles, e a esfera mais redonda
      float fino = n3d(d * 96.0 + vec3(uTime * 0.20)) * 0.6 + n3d(d * 190.0 - vec3(uTime * 0.16)) * 0.4;
      c *= mix(1.0, (0.80 + 0.40 * smoothstep(0.25, 0.75, fino)) * (0.52 + 0.56 * pow(mu, 0.75)), uBorda);
    }
    c *= mix(vec3(0.82, 0.44, 0.20), vec3(1.0), pow(mu, 0.5)) * (0.36 + 0.64 * pow(mu, 0.55));

    gl_FragColor = vec4(c * uEmission, 1.0);
    #include <logdepthbuf_fragment>
  }
`;

// ==================== ARQUIVOS ====================
// Sol, planetas, luas e naves vêm dos GLB desta pasta (./corpos3d): nada é buscado em outro site.
const API = process.env.REACT_APP_BACKEND_URL || '';
// Base URL para assets: no Produção e localmente. PUBLIC_URL é definido no build (ex: '' ou '/Planetas').
const getBaseUrl = () => (typeof window !== 'undefined' ? window.location.origin : '') + (process.env.PUBLIC_URL || '');

const SUN_RADIUS = 5.5, BRILHO_DO_SOL = 1.6;
const EXPOSICAO = 0.65; // reduz a exposição da cena toda, para o Sol não estourar
// Limites do zoom da câmera, em unidades da cena
const DISTANCIA_MINIMA = 5;
const DISTANCIA_MAXIMA = 420; // daqui se veem todas as órbitas
// Tela em pé (celular) enxerga uma faixa estreita: a câmera recua na mesma proporção, até o limite do zoom
const recuoParaTelaEmPe = (aspecto, distancia) => Math.min(1 / Math.min(1, aspecto), DISTANCIA_MAXIMA / distancia);
// O sistema inteiro. Em pé, a câmera olha mais de cima e de longe o bastante para o anel dos satélites caber na largura: as órbitas enchem a altura
const vistaDoSistema = (aspecto) => (aspecto >= 1 ? new THREE.Vector3(0, 50, 120) : new THREE.Vector3(0, 0.78, 0.626).multiplyScalar(Math.min(166 / aspecto, DISTANCIA_MAXIMA)));
const GLOBAL_ROTATION_SPEED = 0.008;

// Environment map estilo NASA Eyes (reflexos PBR); Sol no topo, espaço embaixo
function buildRealisticEnvMap() {
  const size = 256;
  const data = new Float32Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const u = x / size;
      const v = y / size;
      const sunGlow = Math.max(0, 1.0 - Math.sqrt((u - 0.5) ** 2 + (v - 0.15) ** 2) * 3.0);
      const spaceR = 0.005 + v * 0.02;
      const spaceG = 0.008 + v * 0.015;
      const spaceB = 0.025 + v * 0.04;
      data[i] = spaceR + sunGlow * 2.5;
      data[i + 1] = spaceG + sunGlow * 1.8;
      data[i + 2] = spaceB + sunGlow * 0.8;
      data[i + 3] = 1.0;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.FloatType);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.needsUpdate = true;
  return tex;
}

// ==================== PLANET CONFIG (PBR) — preset NASA Eyes + órbitas 2x mais distantes ====================
const PLANETS = {
  // Tamanho, órbita e movimento de cada planeta; cor, rough e metal valem para a esfera de espera
  Mercury: { size: 0.38, orbit: 20,  speed: 0.048, rot: 0.005, color: 0x8C7E6D, rough: 0.88, metal: 0.06, envMapIntensity: 0.20 },
  Venus:   { size: 0.95, orbit: 28,  speed: 0.035, rot: -0.002, color: 0xC4A35A, rough: 0.70, metal: 0.04, envMapIntensity: 0.18, atmo: true, atmoColor: 0xddaa44 },
  Earth:   { size: 1.0,  orbit: 36,  speed: 0.029, rot: 0.02,  color: 0x2E6B9E, rough: 0.55, metal: 0.15, envMapIntensity: 0.35, atmo: true, clouds: true },
  Mars:    { size: 0.53, orbit: 48,  speed: 0.024, rot: 0.018, color: 0xA0522D, rough: 0.90, metal: 0.03, envMapIntensity: 0.15 },
  Jupiter: { size: 2.8,  orbit: 84,  speed: 0.013, rot: 0.045, color: 0xC4A45A, rough: 0.50, metal: 0.02, envMapIntensity: 0.40 },
  Saturn:  { size: 2.3,  orbit: 116, speed: 0.0097, rot: 0.038, color: 0xD4C07A, rough: 0.48, metal: 0.02, envMapIntensity: 0.45 },
  Uranus:  { size: 1.6,  orbit: 148, speed: 0.0068, rot: -0.03, color: 0x7EC8C8, rough: 0.42, metal: 0.03, envMapIntensity: 0.50, atmo: true, atmoColor: 0x4fa9b8 },
  Neptune: { size: 1.5,  orbit: 180, speed: 0.0054, rot: 0.032, color: 0x3366BB, rough: 0.40, metal: 0.03, envMapIntensity: 0.55 },
  Pluto:   { size: 0.18, orbit: 200, speed: 0.004, rot: 0.008, color: 0x9E8E7E, rough: 0.90, metal: 0.02, envMapIntensity: 0.12 }
};

const NATURAL_MOONS = {
  Earth: [
    { name: 'Lua', size: 0.27, orbit: 2.8, speed: 0.5, color: 0xA0A0A0, rough: 0.9 }
  ],
  Mars: [
    { name: 'Phobos', size: 0.06, orbit: 1.4, speed: 0.8, color: 0x8B7355, rough: 0.95 },
    { name: 'Deimos', size: 0.04, orbit: 2.0, speed: 0.6, color: 0x7A6B5A, rough: 0.95 }
  ],
  Jupiter: [
    { name: 'Io', size: 0.18, orbit: 5.5, speed: 0.45, color: 0xCCB050, rough: 0.8 },
    { name: 'Europa', size: 0.15, orbit: 6.8, speed: 0.35, color: 0xC4BCA0, rough: 0.25 },
    { name: 'Ganymede', size: 0.22, orbit: 8.2, speed: 0.25, color: 0x9A8B7A, rough: 0.7 },
    { name: 'Callisto', size: 0.20, orbit: 9.8, speed: 0.18, color: 0x6B5E4F, rough: 0.85 }
  ],
  Saturn: [
    { name: 'Titan', size: 0.22, orbit: 6.5, speed: 0.3, color: 0xE0A848, rough: 0.45 },
    { name: 'Enceladus', size: 0.08, orbit: 4.5, speed: 0.55, color: 0xDEDEDE, rough: 0.15 },
    { name: 'Mimas', size: 0.05, orbit: 3.8, speed: 0.65, color: 0xBBBBBB, rough: 0.85 },
    { name: 'Rhea', size: 0.10, orbit: 5.5, speed: 0.4, color: 0xCCCCCC, rough: 0.8 }
  ],
  Uranus: [
    { name: 'Titania', size: 0.12, orbit: 4.0, speed: 0.35, color: 0xA8B8C8, rough: 0.7 },
    { name: 'Oberon', size: 0.11, orbit: 5.0, speed: 0.28, color: 0x8899AA, rough: 0.75 },
    { name: 'Miranda', size: 0.06, orbit: 3.0, speed: 0.5, color: 0xBBCCDD, rough: 0.6 }
  ],
  Neptune: [
    { name: 'Triton', size: 0.14, orbit: 4.2, speed: 0.32, color: 0x8BA8C4, rough: 0.5 },
    { name: 'Proteus', size: 0.06, orbit: 3.0, speed: 0.55, color: 0x4A4743, rough: 0.95, escurece: 0x4A4743 }
  ],
  Pluto: [
    { name: 'Charon', size: 0.09, orbit: 1.2, speed: 0.4, color: 0x9E8E7E, rough: 0.85 }
  ]
};

const ASTEROID_BELT_INNER = 60;  // 30 * 2
const ASTEROID_BELT_OUTER = 76;  // 38 * 2

// ==================== SATELLITE CONFIG (luas + Jason-2) ====================
// O módulo que cada satélite representa (o texto do rótulo) vem da ficha do corpo, em public/dados/corpos.json
const SATELLITES = [
  { name: 'Phobos',    color: 0x8B7355, size: 0.10, rough: 0.95, metal: 0.05, irregular: true },
  { name: 'Deimos',    color: 0x7A6B5A, size: 0.07, rough: 0.95, metal: 0.05, irregular: true },
  { name: 'Europa',    color: 0xC4BCA0, size: 0.18, rough: 0.25, metal: 0.05, irregular: false },
  { name: 'Ganymede',  color: 0x9A8B7A, size: 0.22, rough: 0.70, metal: 0.10, irregular: false },
  { name: 'Callisto',  color: 0x6B5E4F, size: 0.20, rough: 0.85, metal: 0.05, irregular: false },
  { name: 'Titan',     color: 0xE0A848, size: 0.22, rough: 0.45, metal: 0.00, irregular: false },
  { name: 'Enceladus', color: 0xDEDEDE, size: 0.10, rough: 0.15, metal: 0.10, irregular: false },
  { name: 'Moon',      color: 0xA0A0A0, size: 0.27, rough: 0.90, metal: 0.05, irregular: false },
  { name: 'Jason-2',   color: 0x1e88e5, size: 0.18, rough: 0.6, metal: 0.4, irregular: false, style: 'jason2' }
];

// Textura redonda para estrelas (glow suave, nunca quadrado)
function createStarPointTexture(size = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const gradient = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
  gradient.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  gradient.addColorStop(0.08, 'rgba(255, 255, 255, 0.95)');
  gradient.addColorStop(0.2, 'rgba(255, 255, 255, 0.6)');
  gradient.addColorStop(0.4, 'rgba(255, 255, 255, 0.2)');
  gradient.addColorStop(0.7, 'rgba(255, 255, 255, 0.04)');
  gradient.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

const STAR_POINT_TEX = createStarPointTexture(128);

// Gera campo de estrelas 3D com cores astronômicas realistas
function generateStarField(count, innerRadius, outerRadius) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const r = innerRadius + Math.random() * (outerRadius - innerRadius);
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i3]     = r * Math.sin(phi) * Math.cos(theta);
    positions[i3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    positions[i3 + 2] = r * Math.cos(phi);
    const spectral = Math.random();
    if (spectral < 0.05) { colors[i3] = 1.0; colors[i3+1] = 0.42; colors[i3+2] = 0.28; }
    else if (spectral < 0.15) { colors[i3] = 1.0; colors[i3+1] = 0.72; colors[i3+2] = 0.45; }
    else if (spectral < 0.35) { colors[i3] = 1.0; colors[i3+1] = 0.95; colors[i3+2] = 0.72; }
    else if (spectral < 0.55) { colors[i3] = 1.0; colors[i3+1] = 0.98; colors[i3+2] = 0.90; }
    else if (spectral < 0.80) { colors[i3] = 1.0; colors[i3+1] = 1.0; colors[i3+2] = 1.0; }
    else if (spectral < 0.95) { colors[i3] = 0.75; colors[i3+1] = 0.85; colors[i3+2] = 1.0; }
    else { colors[i3] = 0.55; colors[i3+1] = 0.70; colors[i3+2] = 1.0; }
    const mag = Math.random();
    if (mag < 0.75) sizes[i] = 0.5 + Math.random() * 1.5;
    else if (mag < 0.93) sizes[i] = 2.0 + Math.random() * 3.0;
    else if (mag < 0.99) sizes[i] = 4.0 + Math.random() * 4.0;
    else sizes[i] = 7.0 + Math.random() * 5.0;
  }
  return { positions, colors, sizes };
}

// Custom shader para estrelas perfeitamente redondas com glow
function createStarShaderMaterial(texture) {
  return new THREE.ShaderMaterial({
    uniforms: { pointTexture: { value: texture }, globalOpacity: { value: 1.0 } },
    vertexShader: `
      attribute float size;
      varying vec3 vColor;
      void main() {
        vColor = color;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = size * (280.0 / -mvPosition.z);
        gl_PointSize = clamp(gl_PointSize, 0.5, 32.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform sampler2D pointTexture;
      uniform float globalOpacity;
      varying vec3 vColor;
      void main() {
        vec4 texColor = texture2D(pointTexture, gl_PointCoord);
        if (texColor.a < 0.01) discard;
        gl_FragColor = vec4(vColor * texColor.rgb, texColor.a * globalOpacity);
      }
    `,
    blending: THREE.AdditiveBlending,
    depthTest: true,
    depthWrite: false,
    transparent: true,
    vertexColors: true
  });
}

// ==================== SCENE BUILDERS ====================
// Estrelas da exploração: três camadas de pontos, das distantes às próximas
function createStarLayers(scene) {
  // Distantes (10.000)
  const farStars = generateStarField(10000, 1500, 4000);
  const farGeo = new THREE.BufferGeometry();
  farGeo.setAttribute('position', new THREE.BufferAttribute(farStars.positions, 3));
  farGeo.setAttribute('color', new THREE.BufferAttribute(farStars.colors, 3));
  farGeo.setAttribute('size', new THREE.BufferAttribute(farStars.sizes, 1));
  const farPoints = new THREE.Points(farGeo, createStarShaderMaterial(STAR_POINT_TEX));
  farPoints.name = 'Stars_Far';
  farPoints.renderOrder = -7;
  scene.add(farPoints);

  // Médias (8.000)
  const midStars = generateStarField(8000, 400, 1500);
  const midGeo = new THREE.BufferGeometry();
  midGeo.setAttribute('position', new THREE.BufferAttribute(midStars.positions, 3));
  midGeo.setAttribute('color', new THREE.BufferAttribute(midStars.colors, 3));
  midGeo.setAttribute('size', new THREE.BufferAttribute(midStars.sizes, 1));
  const midPoints = new THREE.Points(midGeo, createStarShaderMaterial(STAR_POINT_TEX));
  midPoints.name = 'Stars_Mid';
  midPoints.renderOrder = -6;
  scene.add(midPoints);

  // Próximas (5.000)
  const nearStars = generateStarField(5000, 50, 400);
  const nearGeo = new THREE.BufferGeometry();
  nearGeo.setAttribute('position', new THREE.BufferAttribute(nearStars.positions, 3));
  nearGeo.setAttribute('color', new THREE.BufferAttribute(nearStars.colors, 3));
  nearGeo.setAttribute('size', new THREE.BufferAttribute(nearStars.sizes, 1));
  const nearMat = createStarShaderMaterial(STAR_POINT_TEX);
  nearMat.uniforms.globalOpacity.value = 0.85;
  const nearPoints = new THREE.Points(nearGeo, nearMat);
  nearPoints.name = 'Stars_Near';
  nearPoints.renderOrder = -5;
  scene.add(nearPoints);

  return nearPoints;
}

// Programação completa do Sol com logo (spec): fotosfera → core + camadas internas + logo B4 + FX → glow.
// Logo visível através do Sol: depthTest false, renderOrder 999.
// Halo do Sol: brilho radial num sprite que fica sempre atrás do disco (o Sol e o corte passam na frente)
const HALO_DISCO = 0.3; // raio do disco do Sol, em fração da metade da textura
const CORES_DO_HALO = degrade([[0, 255, 176, 84, 0.9], [0.07, 255, 150, 56, 0.5], [0.2, 255, 120, 34, 0.13], [0.45, 255, 96, 20, 0.03], [1, 255, 80, 10, 0]]);
const criarTexturaHalo = () => texturaRadial(256, (r) => CORES_DO_HALO((r - HALO_DISCO * 0.9) / (1 - HALO_DISCO * 0.9)));

// O filtro de cor da cena, igual no passe final e na marca
const LEVANTA = new THREE.Vector3(0.02, 0.03, 0.04), FILTRO = { uLift: { value: LEVANTA.clone() }, uGamma: { value: 0.95 }, uGain: { value: new THREE.Vector3(1.08, 1.0, 0.96) } }; // ligeiro teal nas sombras, laranja nos realces
// As cores da marca são oficiais: aqui entra a conta inversa da que o filtro e a curva de filme (ACES) vão fazer com elas
function comCorOficial(material) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, FILTRO, { uExposicao: { value: EXPOSICAO } });
    shader.fragmentShader = `uniform vec3 uLift, uGain; uniform float uGamma, uExposicao;\n${shader.fragmentShader}`.replace('#include <map_fragment>', `#include <map_fragment>
      vec3 y = inverse(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602)) * diffuseColor.rgb;
      vec3 a = 0.983729 * y - 1.0, b = 0.432951 * y - 0.0245786, c = 0.238081 * y + 0.000090537, v = (-b - sqrt(max(b * b - 4.0 * a * c, 0.0))) / (2.0 * a);
      vec3 x = inverse(mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777)) * max(v, 0.0) / (uExposicao / 0.6);
      diffuseColor.rgb = max(pow(max(x, 0.0) / uGain, vec3(1.0 / uGamma)) - uLift, 0.0);`);
  };
  return material;
}
// Sombra escura rente às letras: o logo e o FX ficam legíveis em cima do Sol sem uma placa tapando o disco
const SOMBRA_MARGEM = 48, SOMBRA_DO_FILME = 150; // no filme, com o Sol mais claro, ela é larga como a penumbra de uma mancha solar
const SOMBRAS = { [SOMBRA_MARGEM]: [[38.4, 2], [12, 3]], [SOMBRA_DO_FILME]: [[140, 5], [60, 4], [14, 3]] }; // [desfoque, passadas]: uma larga e suave, outra curta e forte
function comSombra(largura, altura, desenhar, margem = SOMBRA_MARGEM) {
  const canvas = document.createElement('canvas');
  canvas.width = largura + margem * 2;
  canvas.height = altura + margem * 2;
  const ctx = canvas.getContext('2d');
  ctx.translate(margem, margem);
  ctx.shadowColor = 'rgb(10, 3, 0)';
  // cada passada escurece mais
  SOMBRAS[margem].forEach(([desfoque, passadas]) => {
    ctx.shadowBlur = desfoque;
    for (let i = 0; i < passadas; i++) desenhar(ctx, margem === SOMBRA_DO_FILME);
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
// A marca com a sombra da exploração ou, no filme, com a larga. As letras ficam do mesmo tamanho nas duas. tamanho: o delas, na cena
function comDuasSombras(sprite, [largura, altura], tamanho, desenhar) {
  let feitas = {}, qual = SOMBRA_MARGEM, desenho = desenhar;
  const pintar = (margem) => {
    qual = margem;
    sprite.material.map = feitas[margem] ??= comSombra(largura, altura, desenho, margem);
    sprite.scale.set((tamanho[0] * (largura + margem * 2)) / largura, (tamanho[1] * (altura + margem * 2)) / altura, 1);
  };
  sprite.userData.sombra = pintar;
  sprite.userData.redesenhar = (novo) => { Object.values(feitas).forEach((t) => t.dispose()); feitas = {}; desenho = novo; pintar(qual); };
  pintar(qual);
}

// O halo fica logo atrás do Sol, visto da câmera, e respira devagar
function posicionarHalo(R, camera) {
  const halo = R.sunLayers.glow;
  if (!halo) return;
  halo.position.copy(camera.position).normalize().multiplyScalar(-SUN_RADIUS * 1.05);
  R.solarGroup.worldToLocal(halo.position);
  halo.material.opacity = 0.92 + 0.08 * Math.sin(R.elapsed * 0.5);
}

function createSun(scene, loader, R) {
  const group = new THREE.Group();
  group.name = 'SunGroup';

  // 1. FOTOSFERA — foto do Sol (GLB do Blender) animada no shader; emissão acima de 1 para o bloom pegar
  const sunMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uTex: { value: null },
      uHasTex: { value: 0 },
      uEmission: { value: BRILHO_DO_SOL }, uBorda: bordaDaNoite, uAbre: { value: 1 }
    },
    vertexShader: VERT_DO_SOL,
    fragmentShader: SUN_FRAG
  });
  R.sunMat = sunMat;
  carregarGlb('sol')
    .then((cena) => {
      const foto = cena.getObjectByName('Sol')?.material?.emissiveMap;
      if (!foto) return;
      sunMat.uniforms.uTex.value = foto;
      sunMat.uniforms.uHasTex.value = 1;
    })
    .catch(() => {}); // sem a foto, o shader segue com o plasma procedural

  const photo = new THREE.Mesh(new THREE.SphereGeometry(SUN_RADIUS, 64, 64), sunMat);
  photo.name = 'Sun';
  photo.userData = { clickable: true, name: 'Sun' };
  photo.renderOrder = 1;
  group.add(photo);
  R.sunLayers.photosphere = photo;
  R.planets['Sun'] = photo;

  // 2. LOGO B4 — sprite à frente do núcleo do Sol; enquanto a imagem não chega, o texto "B4"
  const LOGO_LARGURA = 688, LOGO_ALTURA = 363; // proporção do logo-b4-branco.png
  const logoSprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, opacity: 1 }));
  comDuasSombras(logoSprite, [LOGO_LARGURA, LOGO_ALTURA], [5, (5 * LOGO_ALTURA) / LOGO_LARGURA], (ctx) => {
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.font = 'bold 260px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('B4', LOGO_LARGURA / 2, LOGO_ALTURA / 2);
  });
  loader.load(API ? `${API}/api/textures/logo_b4.png` : `${getBaseUrl()}/logo-b4-branco.png`, (t) => {
    logoSprite.userData.redesenhar((ctx) => ctx.drawImage(t.image, 0, 0, LOGO_LARGURA, LOGO_ALTURA));
    logoSprite.material.needsUpdate = true;
  });
  logoSprite.position.set(0, 0.3, 0.9);
  // Na viagem a marca vem para a frente do Sol, no mesmo tamanho aparente, e respeita a profundidade: a nave passa na frente dela
  const paraFrente = (sprite) => (_, __, camera) => {
    if (!sprite.material.depthTest) return;
    const m = sprite.matrixWorld.elements, c = camera.position, d = Math.hypot(m[12] - c.x, m[13] - c.y, m[14] - c.z), k = Math.max(d - SUN_RADIUS * 1.4, 1) / d;
    [c.x, c.y, c.z].forEach((x, n) => { m[12 + n] = x + (m[12 + n] - x) * k; });
    for (const n of [0, 1, 2, 4, 5, 6]) m[n] *= k;
  };
  comCorOficial(logoSprite.material);
  logoSprite.onBeforeRender = paraFrente(logoSprite);
  logoSprite.renderOrder = 999;

  // 3. FX — texto dourado
  const FX_LARGURA = 512, FX_ALTURA = 128;
  const fxSprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false }));
  comDuasSombras(fxSprite, [FX_LARGURA, FX_ALTURA], [4.2, 1.8], (ctx, noFilme) => {
    ctx.fillStyle = noFilme ? '#FFF1D2' : '#F3AE3E'; // no filme o Sol é mais claro, e o saffron sumiria nele
    ctx.font = "700 120px 'Exo 2', Arial, sans-serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FX', 256, 64);
  });
  fxSprite.position.set(0, -1.95, 0.4);
  comCorOficial(fxSprite.material);
  fxSprite.renderOrder = 999; fxSprite.onBeforeRender = paraFrente(fxSprite);

  // 4. CORE GROUP — logo + FX, por cima do Sol enquanto o corte está ligado
  const coreGroup = new THREE.Group();
  coreGroup.name = 'SolarCore';
  coreGroup.add(logoSprite);
  coreGroup.add(fxSprite);
  coreGroup.visible = true;
  group.add(coreGroup);
  R.sunLayers.coreGroup = coreGroup;
  R.sunLayers.logoPlane = logoSprite;
  R.sunLayers.fxSprite = fxSprite;

  // 5. INTERIOR EM CORTE — faces com núcleo, zona radiativa e zona convectiva nas proporções reais,
  // mais o núcleo em relevo, modelados no Blender. Filho da fotosfera: gira junto com o corte.
  const interior = new THREE.Group();
  interior.name = 'SolarInterior';
  interior.scale.setScalar(SUN_RADIUS);
  interior.visible = false;
  photo.add(interior);
  R.sunLayers.interior = interior;
  // A fatia que falta, do avesso: com o corte virado para o lado de lá, o disco continua inteiro, e não com uma mordida escura na beira
  interior.add(new THREE.Mesh(new THREE.SphereGeometry(1, 22, 64, 0, -Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { ...sunMat.uniforms, uAbre: { value: 0 } }, vertexShader: VERT_DO_SOL, fragmentShader: SUN_FRAG })));
  carregarGlb('sol_corte')
    .then((cena) => {
      const modelo = cena.clone(true);
      modelo.traverse((no) => {
        if (no.isMesh) no.userData = { clickable: true, name: 'Sun' };
      });
      interior.add(modelo);
      aparecerPronto([modelo]);
    })
    .catch((erro) => console.warn('[Sol] corte não carregou:', erro?.message || erro));

  // 6. HALO — brilho em volta do disco
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: criarTexturaHalo(),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  }));
  halo.scale.setScalar((SUN_RADIUS * 2) / HALO_DISCO);
  group.add(halo);
  R.sunLayers.glow = halo;

  scene.add(group);
  R.sunLayers.group = group;
}

// O arquivo da NASA separa a cápsula em nove materiais, mas todos vêm com o mesmo cinza. Aqui cada um ganha o seu:
// [tom, metal, rugosidade]
const ACABAMENTO_DA_AURORA = {
  blinn1: [[0.36, 0.365, 0.38], 0.74, 0.44], // casco: chapas de metal escurecidas pelo calor
  lambert3: [[0.10, 0.10, 0.10], 0.10, 0.90], // forro, atrás das frestas
  lambert2: [[0.16, 0.15, 0.14], 0.35, 0.62], // retrofoguetes, na base
  lambert6: [[0.50, 0.46, 0.40], 0.85, 0.40], // aro da base
  blinn2: [[0.46, 0.45, 0.43], 0.90, 0.34], // parafusos
  blinn3: [[0.17, 0.17, 0.18], 0.40, 0.52], // cinta do pescoço
  blinn5: [[0.34, 0.34, 0.35], 0.55, 0.44], // topo
  blinn6: [[0.42, 0.42, 0.43], 0.88, 0.32], // pescoço canelado e moldura da janela
  anisotropic1: [[0.02, 0.022, 0.03], 0.20, 0.08] // vidro
};

function createAurora(radius, color) {
  const geometry = new THREE.SphereGeometry(radius * 1.02, 128, 128);

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      time: { value: 0 },
      color: { value: new THREE.Color(color) }
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vPosition;

      void main() {
        vNormal = normalize(normalMatrix * normal);
        vPosition = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float time;
      uniform vec3 color;

      varying vec3 vNormal;
      varying vec3 vPosition;

      float noise(vec3 p){
        return sin(p.x*6.0 + time*0.8) *
               sin(p.y*6.0 + time*0.6) *
               sin(p.z*6.0 + time*0.7);
      }

      void main() {
        float polar = pow(abs(vNormal.y), 6.0);
        float wave  = noise(vPosition * 2.0) * 0.5 + 0.5;

        float intensity = polar * wave;

        vec3 finalColor = color * intensity * 1.8;

        gl_FragColor = vec4(finalColor, intensity * 0.6);
      }
    `
  });

  return new THREE.Mesh(geometry, material);
}

function updateAuroras(auroras, delta) {
  auroras.forEach(a => {
    if (a.material?.uniforms?.time) {
      a.material.uniforms.time.value += delta;
    }
  });
}

const SATELLITE_SCALE_FACTOR = 0.55; // Luas visíveis e proporcionais, maiores que antes

function createSatelliteModel(cfg) {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xa0a8b0,
    metalness: 0.8,
    roughness: 0.3,
    emissive: 0x1a1d22,
    emissiveIntensity: 0.25
  });
  const panelMat = new THREE.MeshStandardMaterial({
    color: 0x2a3a5a,
    metalness: 0.3,
    roughness: 0.6,
    emissive: 0x0a1225,
    emissiveIntensity: 0.4
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x6f757b,
    metalness: 0.55,
    roughness: 0.4,
    emissive: 0x15181c,
    emissiveIntensity: 0.2
  });

  // Corpo principal: caixa compacta (não cilindro/dish tipo Jason-2)
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.45, 1), bodyMat);
  body.rotation.x = Math.PI / 2;
  body.rotation.z = Math.PI / 6;
  group.add(body);

  // Painéis solares finos e menores (2 lados)
  const panelW = 0.5, panelH = 0.35, panelD = 0.02;
  const panelGeo = new THREE.BoxGeometry(panelW, panelD, panelH);
  const panelLeft = new THREE.Mesh(panelGeo, panelMat);
  panelLeft.position.set(-0.38, 0, 0);
  const panelRight = new THREE.Mesh(panelGeo, panelMat);
  panelRight.position.set(0.38, 0, 0);
  group.add(panelLeft, panelRight);

  // Pequena antena (haste)
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.25, 8), accentMat);
  antenna.position.set(0, 0.18, 0);
  group.add(antenna);

  // Pequeno “sensor” frontal (cubo)
  const sensor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.05, 1), accentMat);
  sensor.position.z = 0.28;
  group.add(sensor);

  const scale = (0.6 + cfg.size) * SATELLITE_SCALE_FACTOR;
  group.scale.setScalar(scale);
  group.rotation.y = Math.random() * Math.PI * 2;

  return group;
}

// Luzes das cidades (emissão) só no lado sem Sol. O Sol fica na origem do mundo.
function luzesSoDeNoite(material) {
  material.emissiveIntensity = 1.5;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCidadeEmAlta = cidadeEmAlta;
    shader.fragmentShader = `uniform float uCidadeEmAlta;\n${shader.fragmentShader}`.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      vec2 noMapa = vec2(vEmissiveMapUv.x * 360.0 - 180.0, 90.0 - vEmissiveMapUv.y * 180.0) - vec2(${SUDESTE.oeste.toFixed(1)}, ${SUDESTE.sul.toFixed(1)});
      vec2 noRecorte = noMapa / vec2(${(SUDESTE.leste - SUDESTE.oeste).toFixed(1)}, ${(SUDESTE.norte - SUDESTE.sul).toFixed(1)}), ateABeira = min(noRecorte, 1.0 - noRecorte);
      totalEmissiveRadiance *= 1.0 - uCidadeEmAlta * smoothstep(0.02, 0.04, min(ateABeira.x, ateABeira.y));
      vec3 paraSol = normalize((viewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz + vViewPosition);
      totalEmissiveRadiance *= 1.0 - smoothstep(-0.20, 0.12, dot(normalize(vNormal), paraSol));`
    );
  };
}

// Inclinação do plano dos anéis em relação ao plano da órbita, em radianos (as mesmas de antes).
// Os anéis vêm do GLB de cada planeta, feitos no Blender com os raios reais (tools/blender).
const RING_TILT = {
  Saturn: -Math.PI / 10, // 18°
  Jupiter: Math.PI / 2.1 - Math.PI / 2, // 4°
  Neptune: Math.PI / 2.1 - Math.PI / 2,
  Uranus: 0.3 - Math.PI / 2 // Urano gira quase deitado: os anéis ficam em pé
};

function createPlanet(scene, name, cfg, R) {
  if (!R.auroraMats) R.auroraMats = [];
  // Orbit ring
  const orbitPts = [];
  for (let i = 0; i <= 128; i++) {
    const a = (i / 128) * Math.PI * 2;
    orbitPts.push(new THREE.Vector3(Math.cos(a) * cfg.orbit, 0, Math.sin(a) * cfg.orbit));
  }
  const orbitLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(orbitPts),
    new THREE.LineBasicMaterial({ color: '#818181', transparent: true, opacity: 0.2 })
  );
  orbitLine.userData.isOrbit = true;
  scene.add(orbitLine);

  // Esfera de espera na cor do planeta; o corpo feito no Blender entra por cima quando o GLB chega
  const envIntensity = cfg.envMapIntensity ?? 0.3;
  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(cfg.size, 64, 64),
    new THREE.MeshStandardMaterial({ color: cfg.color, roughness: cfg.rough, metalness: cfg.metal, envMapIntensity: envIntensity })
  );
  planet.name = name; planet.userData = { clickable: true, name };
  planet.userData.noMundo = { centro: new THREE.Vector3(), normal: new THREE.Vector3(0, 1, 0), luas: (NATURAL_MOONS[name] || []).map((lua) => new THREE.Vector4(0, 0, 0, lua.size)) };

  R.angles[name] = Math.random() * Math.PI * 2;
  planet.position.x = Math.cos(R.angles[name]) * cfg.orbit;
  planet.position.z = Math.sin(R.angles[name]) * cfg.orbit;

  const group = new THREE.Group();
  group.name = `${name}Group`;
  group.add(planet);
  R.planets[name] = planet;

  planet.add(R.nomes.criar(name, { raio: cfg.size, chave: name, mundo: true, parada: true }));

  // O anel fica filho do planeta, que gira no próprio eixo: a ordem YXZ deixa a animação desfazer esse giro
  // e a inclinação do anel fica parada no espaço
  const prenderAnel = (anel, inclinacao) => {
    anel.rotation.order = 'YXZ';
    anel.rotation.x = inclinacao;
    anel.material.depthWrite = false;
    Object.assign(anel.material, { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ConstantAlphaFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, blendAlpha: 0.997 }); // a cor é a de sempre; o alfa leva a marca de quem passa na frente do planeta (./mundos), onde ele é denso
    anel.material.forceSinglePass = true; // plano e sem espessura: uma passada basta
    planet.add(anel);
    planet.userData.extensao = anel.geometry.boundingSphere.radius; // até onde o anel vai: a câmera de foco afasta para ele caber
    R.rings.push({ anel, planeta: planet, inclinacao });
  };

  vestirCorpo(planet, GLB_DO_CORPO[name], cfg.size, (material, cena) => {
    material.envMapIntensity = envIntensity;
    if (name === 'Earth') {
      luzesSoDeNoite(material);
      const nuvens = novaMalha(cena.getObjectByName('Terra_Nuvens'), cfg.size);
      nuvens.material.depthWrite = false;
      nuvensEmCinza(nuvens.material);
      planet.add(nuvens);
      R.planets['EarthClouds'] = nuvens;
    }
    // Anéis nas proporções reais, com a faixa radial de transparência: Saturno (do anel D ao A) e os anéis
    // finos de Júpiter, Urano e Netuno
    const pecaDoAnel = pecaDoGlb(cena, GLB_DO_CORPO[name], '_Anel');
    if (pecaDoAnel) prenderAnel(novaMalha(pecaDoAnel, cfg.size), RING_TILT[name]);
    // As sombras saem de conta: o Sol é um ponto na origem. `noMundo` é atualizado a cada quadro
    const { centro, normal, luas } = planet.userData.noMundo;
    const doAnel = R.rings.find(({ planeta }) => planeta === planet);
    if (doAnel) {
      sombraNoAnel(doAnel.anel.material, centro, cfg.size);
      if (name === 'Saturn') sombraDoAnel(material, { centro, normal, textura: { value: doAnel.anel.material.map }, faixa: new THREE.Vector4(1.11 * cfg.size, 2.33 * cfg.size, 0, 1) });
    }
    if (name === 'Jupiter') sombraDasLuas(material, luas);
  });

  // Atmosfera: halo fino rente ao limbo, aceso do lado do Sol — Terra azul, Vênus âmbar
  if (cfg.atmo) {
    const atmo = criarAtmosfera(cfg.size, { escala: { Venus: 1.06, Uranus: 1.035 }[name], cor: cfg.atmoColor });
    planet.add(atmo);
    planet.userData.corDaAtmosfera = atmo.material.uniforms.uAtmoColor.value;
  }

  const auroraColors = {
    Earth: 0x55ffcc,
    Jupiter: 0x66aaff,
    Saturn: 0x88bbff
  };
  if (  auroraColors[name]) {
    const aurora = createAurora(cfg.size, auroraColors[name]);
    aurora.name = `${name}Aurora`;
    aurora.renderOrder = 3;
    if (name === 'Earth') aurora.visible = false;
    planet.add(aurora);
    R.auroras.push(aurora);
  }

  scene.add(group);
}

function createNaturalMoons(R) {
  if (!R.moons) R.moons = [];

  Object.entries(NATURAL_MOONS).forEach(([planetName, moons]) => {
    const parentPlanet = R.planets[planetName];
    if (!parentPlanet) return;

    moons.forEach((moonCfg, i) => {
      // Esfera de espera na cor da lua; as que têm GLB (texturas NASA) são vestidas quando ele chega
      const moonMesh = new THREE.Mesh(
        new THREE.SphereGeometry(moonCfg.size, 32, 32),
        new THREE.MeshStandardMaterial({ color: moonCfg.color, roughness: moonCfg.rough || 0.8, metalness: 0.05 })
      );
      moonMesh.name = moonCfg.name;
      moonMesh.userData = { clickable: true, name: moonCfg.name };
      if (GLB_DO_CORPO[moonCfg.name]) vestirCorpo(moonMesh, GLB_DO_CORPO[moonCfg.name], moonCfg.size, moonCfg.escurece && ((material) => material.color.set(moonCfg.escurece)));

      moonMesh.add(R.nomes.criar(moonCfg.name, { raio: moonCfg.size, chave: moonCfg.name === 'Lua' ? 'Moon' : moonCfg.name, natural: true }));

      const startAngle = (i / moons.length) * Math.PI * 2 + Math.random() * 0.5;
      moonMesh.position.set(
        Math.cos(startAngle) * moonCfg.orbit,
        0,
        Math.sin(startAngle) * moonCfg.orbit
      );

      parentPlanet.add(moonMesh);

      R.moons.push({
        mesh: moonMesh,
        raio: moonCfg.size,
        angle: startAngle,
        orbitRadius: moonCfg.orbit,
        speed: moonCfg.speed,
        yOffset: 0,
        bobAmp: 0
      });
    });
  });
}

function createSatellites(scene, R) {
  const satOrbit = (PLANETS.Earth.orbit + ASTEROID_BELT_INNER) * 0.5;

  // Dotted orbit ring (white)
  const orbitPts = [];
  for (let i = 0; i <= 128; i++) {
    const a = (i / 128) * Math.PI * 2;
    orbitPts.push(new THREE.Vector3(Math.cos(a) * satOrbit, 0, Math.sin(a) * satOrbit));
  }
  const orbitGeo = new THREE.BufferGeometry().setFromPoints(orbitPts);
  const orbitMat = new THREE.LineDashedMaterial({
    color: '#F3AE3E',
    transparent: true,
    opacity: 0.6,
    dashSize: 1.2,
    gapSize: 0.8
  });
  const orbitLine = new THREE.Line(orbitGeo, orbitMat);
  orbitLine.computeLineDistances();
  orbitLine.userData.isOrbit = true;
  scene.add(orbitLine);

  const dotPts = [];
  for (let i = 0; i <= 128; i += 2) {
    const a = (i / 128) * Math.PI * 2;
    dotPts.push(new THREE.Vector3(Math.cos(a) * satOrbit, 0, Math.sin(a) * satOrbit));
  }
  const dotGeo = new THREE.BufferGeometry().setFromPoints(dotPts);
  const dotMat = new THREE.PointsMaterial({
    color: '#FFFFFF',
    map: STAR_POINT_TEX, // ponto redondo: de perto o ponto sem textura é um quadrado
    size: 0.18,
    sizeAttenuation: true,
    transparent: true,
    depthWrite: false,
    opacity: 0.9
  });
  const orbitDots = new THREE.Points(dotGeo, dotMat);
  orbitDots.userData.isOrbit = true;
  scene.add(orbitDots);

  // Satélite com nome de lua aparece como a própria lua (GLB do Blender); o Jason-2, como o modelo da NASA
  SATELLITES.forEach((cfg, i) => {
    const a = (i / SATELLITES.length) * Math.PI * 2;
    const clique = { clickable: true, name: cfg.name };
    const arquivo = GLB_DO_CORPO[cfg.name];
    const raio = (0.6 + cfg.size) * SATELLITE_SCALE_FACTOR * 0.62; // ocupa o mesmo espaço do satélite de antes

    let sat;
    if (arquivo) {
      sat = new THREE.Mesh(
        new THREE.SphereGeometry(raio, 32, 32),
        new THREE.MeshStandardMaterial({ color: cfg.color, roughness: cfg.rough, metalness: cfg.metal })
      );
      vestirCorpo(sat, arquivo, raio);
    } else {
      sat = createSatelliteModel(cfg); // peças de espera até o modelo chegar
      if (cfg.style === 'jason2') {
        trocarPorModelo(sat, 'jason2', 1.5, clique)
          .then((modelo) => { modelo.traverse((no) => { if (no.isMesh) no.material.envMapIntensity = 1.4; }); aparecerPronto([modelo]); })
          .catch((erro) => console.warn('[Jason-2] modelo não carregou:', erro?.message || erro));
      }
    }
    sat.name = cfg.name;
    sat.position.set(Math.cos(a) * satOrbit, 0, Math.sin(a) * satOrbit);
    sat.rotation.y = Math.random() * Math.PI * 2;
    sat.traverse((child) => {
      if (child.isMesh) child.userData = { ...clique };
    });

    sat.add(R.nomes.criar(cfg.name, { raio: arquivo ? raio : 0.75, chave: cfg.name, parada: ['Moon', 'Titan'].includes(cfg.name) })); // o Crédito e o Contrato são paradas do filme

    scene.add(sat);
    R.satellites.push({ mesh: sat, angle: a, orbitRadius: satOrbit, raio: arquivo ? raio : 0.75 }); // o Jason-2 mede 1,5
  });
}

function createAsteroids(scene, R) {
  const count = 3000, inner = ASTEROID_BELT_INNER, outer = ASTEROID_BELT_OUTER, beltH = 2;
  // Pedra arredondada e torta: a viagem guiada passa perto, e as facetas de um dodecaedro apareciam
  const pedra = mergeVertices(new THREE.IcosahedronGeometry(1, 1).deleteAttribute('normal').deleteAttribute('uv'));
  const v3 = new THREE.Vector3(), ponto = pedra.attributes.position;
  for (let i = 0; i < ponto.count; i++) {
    v3.fromBufferAttribute(ponto, i);
    const calombo = 0.82 + 0.16 * Math.sin(v3.x * 3.1 + 1) * Math.cos(v3.y * 2.7) + 0.09 * Math.sin(v3.z * 6.3 + v3.x * 4.1);
    ponto.setXYZ(i, v3.x * calombo * 1.15, v3.y * calombo * 0.86, v3.z * calombo);
  }
  pedra.computeVertexNormals();
  const mesh = new THREE.InstancedMesh(
    pedra,
    new THREE.MeshStandardMaterial({
      color: 0xa89078,
      roughness: 0.75,
      metalness: 0.08,
      envMapIntensity: 0.4
    }),
    count
  );
  mesh.name = 'AsteroidBelt';
  const dummy = new THREE.Object3D(), color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = inner + Math.random() * (outer - inner);
    const s = 0.02 + Math.random() * 0.08;
    dummy.position.set(Math.cos(a) * r, (Math.random() - 0.5) * beltH, Math.sin(a) * r);
    dummy.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    dummy.scale.setScalar(s); dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    const v = 0.72 + Math.random() * 0.28;
    color.setRGB(0.68 * v, 0.58 * v, 0.45 * v);
    mesh.setColorAt(i, color);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  scene.add(mesh);
  R.planets['AsteroidBelt'] = mesh;
}

// Cometas removidos para um look mais \"limpo\"/cinematográfico

const PARKER_ORBIT_RADIUS = 6;
const PARKER_SPEED = 0.04;

function createParkerSolarProbe(solarGroup, R) {
  const group = new THREE.Group();
  group.name = 'ParkerSolarProbe';
  group.userData = { clickable: true, name: 'Parker Solar Probe' };
  R.parkerAngle = Math.random() * Math.PI * 2;
  group.position.x = Math.cos(R.parkerAngle) * PARKER_ORBIT_RADIUS;
  group.position.z = Math.sin(R.parkerAngle) * PARKER_ORBIT_RADIUS;

  const montar = (model) => {
    model.traverse((c) => {
      if (c.isMesh) {
        c.userData = { clickable: true, name: 'Parker Solar Probe' };
      }
    });
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);
    const scale = 0.25 / maxDim;
    model.scale.setScalar(scale);
    group.add(model);
    aparecerPronto([model]);
  };
  carregarGlb('parker').then((cena) => montar(cena.clone(true))).catch((erro) => console.warn('[corpos] a sonda Parker não carregou:', erro?.message || erro));

  group.add(R.nomes.criar('Parker Solar Probe', { raio: 0.125, chave: 'Parker Solar Probe' }));
  solarGroup.add(group);
  R.parkerGroup = group;
}

// Onde estão, neste quadro, os corpos que fazem sombra: as contas de ./perto usam estes vetores
function acompanharSombras(R) {
  ['Jupiter', 'Saturn', 'Uranus', 'Neptune'].forEach((nome) => {
    const planeta = R.planets[nome];
    if (!planeta?.visible) return;
    const { centro, normal, luas } = planeta.userData.noMundo;
    planeta.updateWorldMatrix(true, true);
    centro.setFromMatrixPosition(planeta.matrixWorld);
    const anel = R.rings.find((r) => r.planeta === planeta)?.anel;
    if (anel) normal.set(0, 1, 0).transformDirection(anel.matrixWorld);
    if (nome === 'Jupiter') R.moons.filter(({ mesh }) => mesh.parent === planeta && !mesh.name.startsWith('Curso')).slice(0, luas.length).forEach(({ mesh }, n) => { const m = mesh.matrixWorld.elements; luas[n].x = m[12]; luas[n].y = m[13]; luas[n].z = m[14]; });
  });
}

// Fase das luas que apareceriam no meio de um quadro do filme: a Lua atrás do comandante, Caronte colado na janela
const FASE_DAS_LUAS = { Lua: 4.97, Charon: 5.41 };

// A hora da imagem: a da trilha ou, com movimento reduzido, a da foto do plano em que ela está
const horaDaImagem = () => (semAnimacao() ? fotoDe(instante()) : instante());

// ==================== COMPONENT ====================
export default function SolarSystemPhotorealistic() {
  const containerRef = useRef(null);
  const refs = useRef({
    scene: null, renderer: null, camera: null, controls: null, composer: null,
    clock: new THREE.Clock(), planets: {}, satellites: [], moons: [], sunLayers: {},
    angles: {}, frameId: null, sunMat: null, rings: [], elapsed: 0,
    auroras: [], foco: null, solarGroup: null, outlinePass: null,
    userInteracting: false, initialZoomDone: false,
    aurora7: null
  });

  const { objects, setSelectedObject, setSceneReady, timeSpeed, isPaused, viewMode, showOrbits, showLabels, showCrossSectionSun, cameraPreset, cameraPresetRequest, focoPedido, infoPopupOpen, viagem, navePedida, navePronta, terminarViagem } = useSolarSystemStore();
  // Pedido de foco já atendido: a cena é montada de novo quando os dados são recarregados e não repete o último
  const focoAtendido = useRef(focoPedido?.n || 0);
  const [semWebGL, setSemWebGL] = useState(null); // 'falta': o navegador não abre 3D; 'perdeu': a placa de vídeo ficou sem memória no caminho
  refs.current.latestObjects = objects;
  refs.current.latestSetSelectedObject = setSelectedObject;
  refs.current.latestIsPaused = isPaused;
  refs.current.latestViagem = viagem;
  refs.current.latestShowLabels = showLabels;

  // ===== INIT SCENE =====
  useEffect(() => {
    if (!containerRef.current) return;
    const R = refs.current;
    // Reset mutable refs for re-init
    R.planets = {}; R.satellites = []; R.moons = []; R.rings = []; R.sunLayers = {}; R.angles = {}; R.elapsed = 0; R.auroras = [];
    R.foco = null; R.solarGroup = null; R.dustLayer = null; R.outlinePass = null; R.userInteracting = false; R.initialZoomDone = false;
    R.parkerGroup = null; R.parkerAngle = 0;
    R.aurora7 = null; R.aurora7Pivo = null;
    const container = containerRef.current;
    const w = container.clientWidth, h = container.clientHeight;

    // Scene
    const scene = new THREE.Scene();
    const PRETO = new THREE.Color(0x000000);
    scene.background = PRETO;
    scene.environment = buildRealisticEnvMap();
    R.scene = scene;
    const solarGroup = new THREE.Group();
    solarGroup.name = 'SolarSystemRoot';
    scene.add(solarGroup);
    R.solarGroup = solarGroup;

    // Camera — lente mais "cinematográfica": FOV menor, profundidade mais comprimida
    const LENTE_DA_CENA = 36, camera = new THREE.PerspectiveCamera(LENTE_DA_CENA, w / h, 0.1, 2000);
    camera.position.set(0, 60, 140).multiplyScalar(recuoParaTelaEmPe(camera.aspect, 152));
    R.camera = camera;

    // Renderer - NASA-grade constraints; alpha: false = fundo opaco preto (evita branco no Produção)
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: false, powerPreference: 'high-performance', // quem suaviza é o SMAA, no fim
        logarithmicDepthBuffer: true, stencil: false,
        alpha: false
      });
    } catch (erro) {
      // Sem WebGL (navegador antigo, aceleração desligada): o erro derrubava a página inteira.
      // Fica o aviso no lugar da cena; a lista e as fichas continuam funcionando.
      R.scene = null; R.camera = null;
      setSemWebGL('falta');
      useSolarSystemStore.setState({ viagem: 'livre', sem3D: true }); // sem 3D não há viagem
      setSceneReady(true);
      return undefined;
    }
    texturasLeves(renderer.getContext());
    renderer.debug.checkShaderErrors = Boolean(process.env.REACT_APP_AJUSTE); // conferir cada programa faz a página esperar a placa: quem confere são as montagens de ajuste
    const compactador = criarCompactador(renderer);
    renderer.setSize(w, h);
    // Em monitor 4K, mais pontos do que isto só pesam. A máquina fraca desenha até uma tela de 1920 x 1080 inteira; se nem assim acompanhar, perde pontos aos poucos (./ritmo)
    const fraca = maquinaFraca();
    const ritmo = criarRitmo();
    const nitidez = (largura, altura) => ritmo.alivio() * Math.min(window.devicePixelRatio, modoLeve() ? 1 : 2, Math.sqrt((fraca ? 2.1e6 : 4.2e6) / (largura * altura)));
    renderer.setPixelRatio(nitidez(w, h));
    renderer.setClearColor(0x000000, 1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = EXPOSICAO;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.style.pointerEvents = 'auto';
    renderer.domElement.style.backgroundColor = '#000000';
    renderer.domElement.style.background = '#000000';
    container.appendChild(renderer.domElement);
    R.renderer = renderer;
    const estudio = criarEstudio(renderer); // o que os metais das naves e o traje refletem
    dia.value = 1; fino.value = ESPESSA; luzPrincipal.direcao = null; // se a página saiu no meio do filme, a cena nova não herda a luz dele

    // Luz do Sol sem queda com a distância: Mercúrio não estoura e Netuno não some, como numa foto bem exposta de cada um
    const LUZ_DO_SOL = 4.5, sunLight = new THREE.PointLight(0xFFF4E0, LUZ_DO_SOL, 0, 0);
    sunLight.position.set(0, 0, 0);
    solarGroup.add(sunLight);
    // Fill: suficiente para ver a parte de trás dos planetas (não perder no escuro)
    const ambientFill = new THREE.AmbientLight(0x8899bb, 0.15);
    scene.add(ambientFill);
    const hemilight = new THREE.HemisphereLight(0x6688cc, 0x1a1020, 0.28);
    scene.add(hemilight);
    // Rim light — contorno estilo NASA Eyes
    const rimLight = new THREE.DirectionalLight(0x4488ff, 0.28);
    rimLight.position.set(-200, 80, -150);
    scene.add(rimLight);
    // Back fill — ilumina a face de trás para não sumir no preto
    const backFill = new THREE.DirectionalLight(0x334466, 0.14);
    backFill.position.set(100, -50, 200);
    scene.add(backFill);

    // Post-processing: Bloom + SMAA + Output
    const pr = renderer.getPixelRatio();
    const composer = new EffectComposer(renderer);
    composer.renderTarget1.depthBuffer = false; // nele só entram imagens prontas
    composer.addPass(new RenderPass(scene, camera));
    const outlinePass = new OutlinePass(new THREE.Vector2(w, h), scene, camera);
    outlinePass.edgeStrength = 2.0;
    outlinePass.edgeGlow = 0.2;
    outlinePass.edgeThickness = 1.0;
    outlinePass.visibleEdgeColor.set('#FFFFFF');
    outlinePass.hiddenEdgeColor.set('#FFFFFF');
    // O contorno é branco, com outro corpo na frente ou sem. Para saber quem está na frente, o passe desenhava a cena inteira outra vez, a cada quadro com o mouse num planeta: aqui, essa volta sai vazia
    let camadas = 1;
    outlinePass.changeVisibilityOfSelectedObjects = (sim) => { if (sim) { camera.layers.mask = camadas; return; } camadas = camera.layers.mask; camera.layers.set(SO_AS_LUZES); };
    composer.addPass(outlinePass);
    // Bloom — preset NASA Eyes: só o Sol brilha (threshold alto)
    // Bloom — Reduzido para não ofuscar planetas, threshold alto para focar no Sol
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.28, 0.5, 0.88);
    // Um ponto sem valor (a normal que se anula numa dobra da malha) vira, no desfoque, um retângulo preto que cobre meio quadro: ele fica de fora
    const claros = bloomPass.materialHighPassFilter;
    claros.fragmentShader = claros.fragmentShader.replace('texture2D( tDiffuse, vUv );', 'texture2D( tDiffuse, vUv );\n if (!(dot(texel.rgb, texel.rgb) < 1e9)) texel = vec4(0.0);');
    [bloomPass.renderTargetBright, ...bloomPass.renderTargetsHorizontal, ...bloomPass.renderTargetsVertical].forEach((alvo) => { alvo.depthBuffer = false; }); // só imagem: a profundidade ocupava 8 MB à toa
    const amostras = criarAmostras(renderer, composer.renderTarget2);
    composer.addPass(amostras.passe);
    composer.addPass(bloomPass);
    Object.assign(bloomPass.blendMaterial, { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); // o brilho soma cor, mas não mexe no alfa, que diz onde há planeta (./mundos)
    const smaa = verAlfa(new SMAAPass(w * pr, h * pr));
    [smaa.edgesRT, smaa.weightsRT].forEach(({ texture }) => { texture.type = THREE.UnsignedByteType; }); // onde há beira e quanto misturar: oito bits bastam, na metade da memória
    composer.addPass(smaa);
    FILTRO.uLift.value.copy(LEVANTA);
    const saida = comFiltro(new OutputPass(), FILTRO), mundo = criarMundo({ saida, camera, renderer, corpoDe: (chave) => alvoPorChave(chave) });
    composer.addPass(comGrao(saida));
    R.composer = composer;
    R.outlinePass = outlinePass;
    const cenaNoAlvo = () => { composer.writeBuffer = composer.renderTarget1; composer.readBuffer = composer.renderTarget2; amostras.comecarQuadro(); }; // a cena sempre no mesmo alvo: as trocas por quadro são ímpares
    // As quatro amostras do filme (./acabamento). A placa que não der conta perde isto, e não a fluidez; em 390 × 844 seriam mais 63 MB de memória de vídeo
    const suavizar = (sim) => amostras.ligar(Boolean(sim && !fraca && !R.placaLenta && cabeDePerto()));
    let lentos = 0, quadroDeAntes = 0;
    const medirFluidez = () => {
      const passou = performance.now() - quadroDeAntes; quadroDeAntes += passou;
      lentos = passou > 26 && !document.hidden ? lentos + 1 : Math.max(lentos - 1, 0);
      if (lentos > 45 && !(process.env.REACT_APP_AJUSTE && window.__ajuste?.suave)) { R.placaLenta = true; suavizar(false); }
    };

    // Controls — órbita mais lenta/suave, sensação de câmera de filme
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.18;
    controls.minDistance = DISTANCIA_MINIMA;
    controls.maxDistance = DISTANCIA_MAXIMA;
    controls.enablePan = true;
    controls.screenSpacePanning = true;
    controls.maxPolarAngle = Math.PI;
    controls.panSpeed = 0.4;
    controls.rotateSpeed = 0.32;
    controls.zoomSpeed = 1.2;
    R.controls = controls;

    const onControlStart = () => {
      R.userInteracting = true;
      // O gesto do usuário vence a animação de preset em curso
      R.cancelPresetAnim?.();
      R.foco?.gestoDoUsuario(); // a aproximação para; o corpo em foco continua sendo acompanhado
    };
    const onControlEnd = () => {
      R.userInteracting = false;
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('end', onControlEnd);

    // Texture loader
    const loader = new THREE.TextureLoader();
    loader.crossOrigin = 'anonymous';

    R.dustLayer = createStarLayers(scene);
    R.ceuReal = criarCeuReal(scene); // o da viagem

    R.nomes = criarNomes(container);
    // Build scene — satellites FIRST, then planets
    createSun(solarGroup, loader, R);
    solarGroup.add(R.nomes.criar('Sun', { raio: SUN_RADIUS, chave: 'Sun', mundo: true, de: R.sunLayers.photosphere })); // no filme ele já traz a marca: não é parada
    createSatellites(solarGroup, R);
    Object.entries(PLANETS).forEach(([name, cfg]) => createPlanet(solarGroup, name, cfg, R));
    createAsteroids(solarGroup, R);
    createNaturalMoons(R);
    createParkerSolarProbe(solarGroup, R);
    // A malha de um planeta ou de um satélite do anel
    const malhaDe = (chave) => R.planets[chave] || R.satellites.find(({ mesh }) => mesh.name === chave)?.mesh;
    R.cursos = criarCursos(malhaDe, (chave, raio) => R.nomes.criar(chave, { raio, chave }), estudio);
    R.moons.push(...R.cursos);
    let disposed = false, naveChegou;
    const naveNaCena = new Promise((sim) => { naveChegou = sim; });
    // ===== AURORA 7: a cápsula Mercury de 1962, do acervo da NASA =====
    {
      const a7Group = new THREE.Group();
      a7Group.name = 'Aurora7';
      a7Group.userData = { clickable: true, name: 'Aurora 7' };
      const a7Light = new THREE.PointLight(0xffffff, 1.5, 8);
      a7Group.add(a7Light);
      R.luzDaAurora = a7Light;
      // Órbita local em torno da Terra, abaixo da órbita visual da Lua
      R.orbitaDaAurora = { mesh: a7Group, angle: 2.5, orbitRadius: 3.8, yOffset: -0.6, bobAmp: 0.08, speed: 0.25 };
      a7Group.position.set(Math.cos(2.5) * 3.8, -0.6, Math.sin(2.5) * 3.8);
      R.planets.Earth.add(a7Group);
      R.aurora7 = a7Group;
      R.moons.push(R.orbitaDaAurora);
      const nome = R.nomes.criar('Aurora 7', { raio: 0.5, chave: 'Aurora 7' });
      carregarGlb('aurora').then((cena) => {
        if (disposed) return;
        const model = cena.clone(true), b = new THREE.Box3().setFromObject(model), md = Math.max(...b.getSize(new THREE.Vector3()).toArray()) || 1;
        model.position.sub(b.getCenter(new THREE.Vector3()));
        model.scale.setScalar(1.0 / md);
        // A centralização acima vem antes da escala, então a cápsula é desenhada fora do centro do grupo
        // (uns 4,9 abaixo do rótulo). A posição na cena fica como sempre foi; o pivô marca onde a cápsula
        // está de fato, que é para onde a câmera de foco olha.
        const pivo = new THREE.Group();
        pivo.position.copy(b.getCenter(new THREE.Vector3())).multiplyScalar(1 / md - 1);
        model.position.sub(pivo.position);
        pivo.add(model);
        model.traverse((n) => {
          if (!n.isMesh) return;
          n.userData = { clickable: true, name: 'Aurora 7', moduleName: 'Nave B4 ERD-FX' };
          const [cor, metal, rugoso] = ACABAMENTO_DA_AURORA[n.material.name.split('SG')[0]] || [[0.3, 0.3, 0.3], 0.6, 0.5];
          n.material.color.setRGB(...cor); n.material.metalness = metal; n.material.roughness = rugoso;
        });
        darAcabamento(pivo, estudio, { modoDe: ({ name }) => (name.startsWith('blinn1') ? 'casco' : 'liso') });
        model.traverse((n) => { if (n.isMesh && n.material.name.startsWith('anisotropic1')) n.material.envMapIntensity = 0.25; }); // no vidro, o painel de luz viraria um quadrado branco
        a7Group.add(pivo);
        R.aurora7Pivo = pivo;
        aparecerPronto([pivo]);
        pivo.add(nome);
      }).catch((erro) => console.warn('[corpos] a Aurora 7 não carregou:', erro?.message || erro)).finally(naveChegou); // com os materiais já prontos, para o ensaio montar os programas certos
    }

    // Raycaster — hover: só outline + pointer (não move câmera); clique: ficha + foco da câmera
    const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();

    const getCollisionBodies = () => {
      const bodies = [{ center: new THREE.Vector3(0, 0, 0), radius: 6.5 }];
      Object.entries(PLANETS).forEach(([name, cfg]) => {
        const mesh = R.planets[name];
        if (mesh) {
          const center = new THREE.Vector3();
          mesh.getWorldPosition(center);
          bodies.push({ center, radius: cfg.size * 1.3 });
        }
      });
      return bodies;
    };

    const pushCameraOutOfBodies = () => {
      const bodies = getCollisionBodies();
      const camPos = camera.position.clone();
      for (const { center, radius } of bodies) {
        const d = camPos.distanceTo(center);
        if (d < radius) {
          const dir = camPos.clone().sub(center).normalize();
          camPos.copy(center).add(dir.multiplyScalar(radius));
          camera.position.copy(camPos);
        }
      }
    };

    // ===== FOCO: a câmera vai até o corpo e passa a acompanhá-lo (Esc, clique no vazio ou um preset soltam) =====
    let recuo = 1; // quanto mais longe a câmera de foco fica para o corpo caber na parte livre da tela (ver enquadrar)
    const foco = criarFoco({
      camera, controls, distanciaMinimaPadrao: DISTANCIA_MINIMA, obstaculos: getCollisionBodies, semAnimacao, recuo: () => recuo
    });
    R.foco = foco;
    const agora = () => performance.now() / 1000;

    // Corpo da cena para cada chave das fichas: é para onde vão os itens da lista e os presets de foco
    const alvoPorChave = (chave) => {
      if (chave === 'Sun') return R.sunLayers.photosphere ? { objeto: R.sunLayers.photosphere, raio: SUN_RADIUS } : null;
      if (PLANETS[chave] && R.planets[chave]) {
        return { objeto: R.planets[chave], raio: PLANETS[chave].size, extensao: R.planets[chave].userData.extensao };
      }
      const satelite = [...R.satellites, ...R.cursos].find(({ mesh }) => mesh.name === chave);
      if (satelite) return { objeto: satelite.mesh, raio: satelite.raio, miudo: Boolean(satelite.cfg) };
      if (chave === 'Aurora 7' && R.aurora7) return { objeto: R.aurora7Pivo || R.aurora7, raio: 0.5 };
      if (chave === 'Parker Solar Probe' && R.parkerGroup) return { objeto: R.parkerGroup, raio: 0.125 };
      const lua = R.moons.find(({ mesh }) => mesh.name === chave); // as que só existem em volta do planeta delas
      return lua ? { objeto: lua.mesh, raio: lua.raio, miudo: true } : null;
    };
    // Peça clicada na cena: o corpo registrado a que ela pertence ou, para as luas em volta dos planetas, a própria malha
    const alvoDaMalha = (malha) => {
      const registrado = alvoPorChave(malha.userData.name);
      for (let no = malha; registrado && no; no = no.parent) {
        if (no === registrado.objeto) return registrado;
      }
      if (!malha.geometry.boundingSphere) malha.geometry.computeBoundingSphere();
      return { objeto: malha, raio: malha.geometry.boundingSphere.radius * malha.getWorldScale(new THREE.Vector3()).x };
    };
    const focar = (alvo) => {
      if (!alvo) return;
      R.cancelPresetAnim?.();
      foco.focar(alvo.objeto, alvo, agora());
      R.perto?.vestir([alvo.objeto.name], alvo.objeto);
    };
    R.focarPorChave = (chave) => {
      const alvo = alvoPorChave(chave);
      if (!alvo) console.warn(`[foco] a cena não tem corpo com a chave "${chave}" (confira o sceneKey em dados/corpos.json)`);
      focar(alvo);
    };
    // Anel de satélites: um satélite por vez, de longe o bastante para aparecerem o rótulo com o módulo e o anel
    R.focarSatelite = (vez) => {
      const satelite = R.satellites[(vez + R.satellites.length - 1) % R.satellites.length]; // o primeiro clique vale 1
      focar({ objeto: satelite.mesh, raio: satelite.raio, distancia: 10 });
    };

    // Quem está sob o ponteiro: o nome tocado ou, senão, o centro e o tamanho de cada corpo com ficha, na tela, com 24 px de folga para o dedo (lib/toque).
    // São umas contas por corpo: bem mais leve que cruzar o raio com todas as malhas a cada movimento do mouse
    const centro = new THREE.Vector3();
    const apontado = (e) => {
      const { left, top, width, height } = renderer.domElement.getBoundingClientRect(), pxPorUnidade = height / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), nome = R.nomes.sob(e.clientX - left, e.clientY - top);
      if (nome) return { ficha: findBySceneKey(R.latestObjects || [], nome.chave), alvo: nome.natural ? { objeto: nome.no.parent, raio: nome.raio } : alvoPorChave(nome.chave) };
      const alvos = (R.latestObjects || []).flatMap((ficha) => {
        const alvo = alvoPorChave(ficha.sceneKey || ficha.name);
        if (!alvo) return [];
        const longe = alvo.objeto.getWorldPosition(centro).distanceTo(camera.position), raio = (alvo.raio * pxPorUnidade) / longe;
        centro.project(camera);
        if (centro.z > 1 || (alvo.miudo && raio < 6 && !R.nomes.escrito(alvo.objeto))) return []; // atrás da câmera; e de longe, a lua e o satélite sem nome à vista não roubam o toque do planeta
        return [{ ficha, alvo, longe, raio, x: ((centro.x + 1) / 2) * width, y: ((1 - centro.y) / 2) * height }];
      });
      return alvoNoPonto(alvos, e.clientX - left, e.clientY - top);
    };
    // O que não é redondo (o anel) e as luas sem ficha, só no clique: aí vale o raio
    const malhaSob = (e) => {
      const { left, top, width, height } = renderer.domElement.getBoundingClientRect();
      ray.setFromCamera(mouse.set(((e.clientX - left) / width) * 2 - 1, 1 - ((e.clientY - top) / height) * 2), camera);
      return ray.intersectObjects(scene.children, true).find((hit) => hit.object.userData?.clickable)?.object || null;
    };

    // Soltar o botão depois de girar a cena também dispara "click": só conta o clique que não arrastou
    let apertouEm = null;
    const onPointerDown = (e) => { apertouEm = { x: e.clientX, y: e.clientY }; };
    const onClick = (e) => {
      if (apertouEm && Math.hypot(e.clientX - apertouEm.x, e.clientY - apertouEm.y) > 6) return;
      const achado = apontado(e), malha = !achado && malhaSob(e), ficha = achado ? achado.ficha : malha && findBySceneKey(R.latestObjects || [], malha.userData.name);
      if (ficha) R.latestSetSelectedObject?.(ficha);
      if (achado || malha) focar(achado ? achado.alvo : alvoDaMalha(malha));
      else foco.soltar();
    };
    let sobOMouse = null;
    const apontar = (achado) => {
      const objeto = achado?.alvo?.objeto || null;
      if (objeto === sobOMouse) return;
      sobOMouse = objeto;
      useSolarSystemStore.getState().setHoveredObject(R.nomes.apontar(objeto) ? null : achado?.ficha || null); // o nome que está na cena acende; o que não está, a página escreve ao lado do ponteiro (ui/Dica.jsx)
      if (R.outlinePass) { marcarLuzes(scene); R.outlinePass.selectedObjects = achado ? [achado.alvo.objeto] : []; } // o filme traz luzes novas
      renderer.domElement.style.cursor = achado ? 'pointer' : 'grab';
    };
    // O mouse manda dezenas de avisos por quadro: a busca do que está embaixo dele é feita uma vez, no desenho
    let moveu = null;
    const onMove = (e) => { moveu = e; };
    const passarPorCima = () => { const e = moveu; moveu = null; apontar(e.buttons ? null : apontado(e)); }; // arrastando, ninguém está sendo apontado
    const onLeave = () => apontar(null);
    // Girar e aproximar sem arrastar (WCAG 2.5.1 e 2.5.7): os botões e as setas mandam o gesto por lib/gestos
    let movendo = false;
    const soltarGestos = aoGesto(({ girar = 0, subir = 0, zoom = 1 }) => {
      if (movendo || !controls.enabled) return;
      const passos = semAnimacao() ? 1 : 14, lugar = new THREE.Spherical();
      let n = 0;
      movendo = true;
      onControlStart();
      const passo = () => {
        lugar.setFromVector3(centro.copy(camera.position).sub(controls.target));
        lugar.set(
          THREE.MathUtils.clamp(lugar.radius * zoom ** (1 / passos), controls.minDistance, controls.maxDistance),
          THREE.MathUtils.clamp(lugar.phi + subir / passos, 0.05, controls.maxPolarAngle - 0.05),
          lugar.theta + girar / passos
        );
        camera.position.setFromSpherical(lugar).add(controls.target);
        n += 1;
        if (n < passos && controls.enabled) requestAnimationFrame(passo); else { movendo = false; onControlEnd(); }
      };
      passo();
    });
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        foco.soltar();
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('click', onClick);
    renderer.domElement.addEventListener('mousemove', onMove);
    renderer.domElement.addEventListener('mouseleave', onLeave);
    // A placa ficou sem memória, ou o sistema a reiniciou: a cena viraria um branco com a narração por cima. A viagem para, e o
    // aviso oferece abrir de novo, mais leve
    const onContextLost = () => {
      cancelAnimationFrame(R.frameId);
      renderer.domElement.style.display = 'none';
      pedirModoLeve();
      setSemWebGL('perdeu');
      useSolarSystemStore.setState({ viagem: 'livre', sem3D: true });
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    window.addEventListener('keydown', onKeyDown);
    renderer.domElement.style.cursor = 'grab';

    // Resize: observa o contêiner, porque abrir e fechar a lateral muda a largura sem evento de janela
    let lastW = w, lastH = h;
    const onResize = () => {
      const nw = container.clientWidth, nh = container.clientHeight;
      if (!nw || !nh || (nw === lastW && nh === lastH)) return;
      lastW = nw; lastH = nh;
      camera.aspect = nw / nh; camera.updateProjectionMatrix();
      renderer.setPixelRatio(nitidez(nw, nh)); composer.setPixelRatio(nitidez(nw, nh));
      renderer.setSize(nw, nh); composer.setSize(nw, nh);
      renderer.setClearColor(0x000000, 1);
      renderer.domElement.style.backgroundColor = '#000000';
      R.enquadrar();
    };
    let mudouDeTamanho = false; // o ajuste espera o próximo quadro: fora dele, o canvas ficaria um instante apagado
    const resizeObserver = new ResizeObserver(() => { mudouDeTamanho = true; });
    resizeObserver.observe(container);

    // Com a ficha aberta, a imagem desliza para o meio da cena cair na parte livre: a faixa acima da ficha
    // (celular, folha embaixo) ou a faixa à esquerda dela (computador e tablet), a que for maior.
    // Em fração do tamanho da cena. offsetTop e offsetLeft não contam a animação de entrada da ficha.
    const desvio = new THREE.Vector2(), desviado = new THREE.Vector2();
    R.enquadrar = () => {
      desvio.set(0, 0);
      const cena = container.getBoundingClientRect();
      if (!cena.width || !cena.height) return; // cena ainda sem tamanho: as contas abaixo não teriam resultado
      const livre = { largura: cena.width, altura: cena.height };
      const ficha = document.querySelector('[data-ficha]');
      if (ficha) {
        const acima = Math.max(0, ficha.offsetTop - cena.top);
        const aEsquerda = Math.max(0, ficha.offsetLeft - cena.left);
        if (acima * cena.width > aEsquerda * cena.height) livre.altura = acima;
        else livre.largura = aEsquerda;
        desvio.set((cena.width - livre.largura) / 2 / cena.width, (cena.height - livre.altura) / 2 / cena.height);
      }
      // O corpo em foco cabe em 60% do lado menor da parte livre; com a ficha cobrindo quase tudo, para em 4 vezes
      const paraCaber = fracaoDaAlturaOcupada(camera) * cena.height / (0.6 * Math.min(livre.largura, livre.altura));
      recuo = Math.min(Math.max(paraCaber, 1), 4);
    };
    R.enquadrar();
    const desviarImagem = (delta) => {
      if (desviado.equals(desvio)) return;
      if (semAnimacao() || desviado.distanceTo(desvio) < 0.002) desviado.copy(desvio);
      else desviado.lerp(desvio, Math.min(1, delta * 10));
      // setViewOffset refaz a proporção da câmera a partir da largura e da altura cheias: vão na proporção atual
      const { aspect } = camera;
      if (desviado.lengthSq()) camera.setViewOffset(aspect, 1, desviado.x * aspect, desviado.y, aspect, 1);
      else camera.clearViewOffset();
    };

    // De longe basta a textura do GLB; de perto, cada corpo veste os mapas oficiais em tamanho grande (./perto)
    R.perto = criarPerto(renderer, (chave) => malhaDe(chave === 'EarthNight' ? 'Earth' : chave));

    // Como um corpo fica pronto (./corpos3d)
    const ensaio = criarEnsaio(renderer, scene, camera, () => composer.renderTarget1);
    prepararCom(async (pecas) => {
      await ensaio.programas(pecas, () => disposed);
      const fotos = new Set(pecas.flatMap(({ material }) => Object.values(material).filter((x) => x?.isTexture && x.image && !x.isRenderTargetTexture)));
      for (const foto of fotos) { await quadro(); if (disposed) return; renderer.initTexture(foto); }
    });

    // ===== VIAGEM GUIADA: enquanto dura, é ela quem move a câmera; ao acabar, a vista já é a da exploração =====
    const vistaFinal = () => ({ pos: vistaDoSistema(camera.aspect), alvo: new THREE.Vector3() });
    const giroDe = (malha) => malha.rotation.y + solarGroup.rotation.y;
    let semEstrelas = 0; // quanto o céu de estrelas do filme está apagado
    // O que a viagem pede à cena
    const palco = R.palco = {
      // Só estes corpos aparecem: no filme, planeta vizinho não cruza o quadro. Sem lista, todos voltam
      soCorpos(chaves) {
        const vale = (nome) => !chaves || chaves.includes(nome);
        Object.keys(PLANETS).forEach((nome) => { if (R.planets[nome]) R.planets[nome].visible = vale(nome); });
        R.satellites.forEach(({ mesh }) => { mesh.visible = vale(mesh.name); });
        if (R.planets.AsteroidBelt) R.planets.AsteroidBelt.visible = !chaves;
      },
      // Luas e satélites de curso fora do quadro, na chegada: lá só cabem a Terra, o comandante e a nave
      semVizinhos(sim) { R.moons.forEach((m) => { if (m !== R.orbitaDaAurora) m.mesh.visible = !sim; }); },
      // Só o satélite do plano: outro que passasse rente à câmera tomaria o quadro. true = todos; null = nenhum
      soSonda(chave) { R.cursos.forEach(({ mesh }) => { mesh.visible = chave === true || mesh.name === chave; }); },
      // O começo do filme é escuro; o Sol nasce, e a Terra com ele. k: 0 = noite, 1 = dia
      amanhecer(k) { sunLight.intensity = LUZ_DO_SOL * k; dia.value = k; },
      mostrarATerra() { R.planets.Earth.visible = true; }, // cada mundo esconde os outros corpos, e a nave, filha dela, sumiria na porta
      acenderATerra(k) { // 0 = no escuro; 1 = como no resto do filme
        terraAparece.value = k; R.planets.EarthClouds?.material.color.copy(COR_DA_TERRA).multiplyScalar(k);
      },
      mostrarOSol(sim) { R.sunLayers.group.visible = sim; }, // só o que se vê dele: a luz continua
      // Põe o satélite de um curso no lado do corpo que a direção aponta
      porSonda(chave, direcao) {
        const c = R.cursos.find(({ mesh }) => mesh.name === chave);
        if (!c) return;
        c.angle = Math.atan2(direcao.z, direcao.x) + giroDe(c.pai);
        c.mesh.position.set(Math.cos(c.angle) * c.orbitRadius, c.yOffset, Math.sin(c.angle) * c.orbitRadius);
      },
      // Vira o corpo até a longitude pedida olhar para a direção dada (nos GLB, a longitude 0 é o +x e cresce para o -z)
      mostrarFace(chave, longitude, direcao) {
        const malha = malhaDe(chave);
        if (!malha) return;
        malha.rotation.y = Math.atan2(-direcao.z, direcao.x) - THREE.MathUtils.degToRad(longitude) - solarGroup.rotation.y;
        R.rings.forEach(({ anel, planeta }) => { if (planeta === malha) anel.rotation.y = -malha.rotation.y; });
      },
      vestir: (chaves) => R.perto.vestir(chaves),
      girar(chave, quanto) {
        const malha = malhaDe(chave);
        if (!malha) return;
        malha.rotation.y += quanto;
        R.rings.forEach(({ anel, planeta }) => { if (planeta === malha) anel.rotation.y = -malha.rotation.y; });
      },
      noAlvo(fazer) { const antes = renderer.getRenderTarget(); renderer.setRenderTarget(composer.renderTarget1); try { fazer(renderer); } finally { renderer.setRenderTarget(antes); } }, // o programa de um material depende de onde se desenha: com outro alvo, montaria a variante errada
      prever: pedirCorpo, // o mundo vizinho chega antes de ser visto, já com o programa e as fotos na placa: a troca não pode engasgar
      // Na jornada, o céu do mundo enche a sombra do planeta, com a cor de cima e a de baixo; e, por trás, do lado da noite, um contorno. Sem cores, volta a luz do filme
      banhar(cores, direita, atras, { enche = 0.6, contorno = 1.2, cima = PARA_CIMA } = {}) {
        hemilight.position.copy(cima);
        if (!cores) { hemilight.groundColor.copy(CHAO); rimLight.position.copy(DE_TRAS); clarear(claro); return; }
        ambientFill.intensity = 0; backFill.intensity = 0;
        hemilight.color.set(cores.alto); hemilight.groundColor.set(cores.baixo); hemilight.intensity = enche;
        rimLight.color.set(cores.alto); rimLight.intensity = contorno; rimLight.position.copy(direita).multiplyScalar(0.9).addScaledVector(atras, 0.8).setY(0.35).multiplyScalar(100);
      },
      mundo, // a cor, as letras e as nuvens de cada parada (./mundos)
      semCeu(k) { semEstrelas = Number(k); R.ceuReal.apagar(semEstrelas >= 1); }, // as estrelas e a Via Láctea: num céu claro não se veem, e atrás de uma pintura só custam. De 0 a 1, elas se apagam aos poucos
      virarOCeu: (angulo) => R.ceuReal.virar(angulo),
      estudio,
      // Quanto o Sol brilha a mais. k: 0 = o brilho de sempre
      clarao(k) { R.sunMat.uniforms.uEmission.value = BRILHO_DO_SOL * (1 + 0.9 * k); },
      // 0 = o Sol da jornada e do filme, inteiro, com a marca maior; 1 = o da exploração, com o corte, se o visitante não o fechou. No fim do filme, ele se abre aos poucos
      abrirOSol(k) {
        const { interior, coreGroup } = R.sunLayers, corta = useSolarSystemStore.getState().showCrossSectionSun;
        R.sunMat.uniforms.uAbre.value = corta ? k : 0; interior.visible = corta && k > 0;
        coreGroup.visible = corta || k < 1; coreGroup.scale.setScalar(corta ? 1.5 - 0.5 * k : 1.5 * (1 - k)); // sem o corte, a exploração não mostra a marca
      },
      // A marca no Sol, e o FX embaixo dela. 0 = nenhuma, 1 = inteira
      marca(k, fx = k) { [[R.sunLayers.logoPlane, k], [R.sunLayers.fxSprite, fx]].forEach(([m, quanto]) => { if (m) { m.material.opacity = quanto; m.visible = quanto > 0; } }); },
      luz(chave) { luzDoFilme = chave === 'Aurora 7' ? 1 : 0.28; clarear(claro); }, // o lado da noite fica escuro, mas não some no céu: sem ele, o planeta vira um ovo
      clarear: (u) => clarear(u),
      nomes(u) { nomesDoFilme = u; } // no filme, os nomes somem antes do corte: eles são da página, e a imagem que se desfaz não os leva
    };
    // 0 = filme: céu preto com as estrelas de verdade, lado escuro escuro, sem linhas de órbita. 1 = exploração, como sempre
    const orbitas = new Map(), estrelas = ['Stars_Far', 'Stars_Mid', 'Stars_Near'].map((nome) => scene.getObjectByName(nome));
    const COR_DA_TERRA = new THREE.Color(0.80, 1.0, 1.28); // no filme: a luz quente do Sol, de perto, a deixava parda
    const NEUTRO = [0x7d8796, 0x8a93a2].map((c) => new THREE.Color(c)), AZUL = [hemilight, rimLight].map((l) => l.color.clone());
    const CHAO = hemilight.groundColor.clone(), DE_TRAS = rimLight.position.clone(), PARA_CIMA = hemilight.position.clone(); let claro = 1, luzDoFilme = 1, nomesDoFilme = 1;
    const clarear = (u) => {
      claro = u; bordaDaNoite.value = 1 - u; grao.uGrao.value = (1.6 / 255) * (1 - u);
      bloomPass.highPassUniforms.smoothWidth.value = THREE.MathUtils.lerp(0.35, 0.01, u); // no filme, o brilho entra aos poucos: de uma vez, desenhava uma mancha de beira reta nas nuvens claras de Saturno
      const entre = (filme, livre) => THREE.MathUtils.lerp(filme * luzDoFilme, livre, u);
      fino.value = THREE.MathUtils.lerp(FINA, ESPESSA, u);
      FILTRO.uLift.value.copy(LEVANTA).multiplyScalar(THREE.MathUtils.lerp(0.07, 1, u));
      ambientFill.intensity = entre(0.12, 0.15); hemilight.intensity = entre(0.22, 0.28); rimLight.intensity = entre(0, 0.28); backFill.intensity = entre(0, 0.14);
      [hemilight, rimLight].forEach((l, n) => l.color.copy(NEUTRO[n]).lerp(AZUL[n], u));
      orbitas.forEach((opaca, material) => { material.opacity = opaca * u; material.visible = u > 0; });
      if (R.parkerGroup) R.parkerGroup.visible = u > 0.3; // na frente do Sol, com a marca, seria um cisco
      estrelas.forEach((e) => { e.visible = u > 0; e.material.uniforms.globalOpacity.value = e.userData.opaca * u; });
    };
    estrelas.forEach((e) => { e.userData.opaca = e.material.uniforms.globalOpacity.value; });
    scene.traverse((no) => { if (no.userData.isOrbit && no.material) orbitas.set(no.material, no.material.opacity); });
    scene.traverse((no) => { if (no.isPoints || no.isLine || no.isInstancedMesh) no.raycast = () => {}; }); // estrelas, órbitas e pedras não são clicáveis, e são muitas
    // O filme ao vivo pesa mais que todo o resto do site: o código e as peças dele só chegam quando alguém o pede. Atrás do véu (ui/Viagem.jsx), com a cena parada, tudo se arruma um
    // pouco por vez: a nave, os programas, as texturas e, a cada partida, o primeiro quadro. Passados 8 s de ensaio, o filme parte assim mesmo
    let guia = null, chegando = null;
    const estado = useSolarSystemStore.getState, avancar = palco.avancar = (k) => document.querySelector('.viagem-veu')?.style.setProperty('--preparo', k); // a luz do véu anda com isto
    const trazerAsPecas = async () => {
      const { criarViagem } = await import('./viagem/viagem');
      if (disposed) return;
      const { fov, near } = camera; Object.assign(camera, { fov: LENTE_DA_CENA, near: 0.1 }); // é a lente da exploração que ele guarda, e não a da jornada
      guia = criarViagem({ scene, camera, composer, alvo: alvoPorChave, vistaFinal, palco });
      Object.assign(camera, { fov, near });
      amostras.juntarDepoisDe(guia.passe, scene);
      await Promise.all([guia.pronta, naveNaCena]);
      if (disposed) return;
      const folego = criarFolego(0); await folego();
      if (estado().viagem === 'voando') { assumir(); await folego(); } // com as luzes da exploração, os programas montados no ensaio não serviriam
      const demora = new Promise((fim) => { setTimeout(fim, 8000); }), aTerraVale = () => ['convite', 'voando'].includes(estado().viagem);
      await Promise.race([guia.ensaiar(aTerraVale, (k) => avancar(0.5 + 0.4 * k)), demora]).catch((erro) => console.warn('[viagem] ensaio:', erro?.message || erro));
    };
    // O primeiro quadro de cada partida: a escotilha se prende ao casco, o visor é fotografado, e tudo o que é novo passa pela placa. De uma vez, parava um PC fraco por um segundo
    const decolar = async () => {
      const folego = criarFolego(0), passos = [assumir, () => guia.atualizar(0, 1), () => guia.atualizar(0, 2), () => { palco.noAlvo(() => renderer.compile(scene, camera)); return programasProntos(renderer, { prazo: 1500, acabou: () => disposed }); }, () => guia.atualizar(0), () => { cenaNoAlvo(); desenhar(); }];
      for (const [n, passo] of passos.entries()) { await folego(); if (disposed || estado().viagem !== 'voando') return; await passo(); avancar(0.9 + 0.016 * (n + 1)); }
    };
    R.trazerAViagem = async () => {
      avancar(0.05);
      try { await (chegando ??= trazerAsPecas()); } catch (erro) { console.warn('[viagem] o filme não chegou:', erro?.message || erro); chegando = null; if (!disposed) useSolarSystemStore.setState({ navePedida: false }); return; }
      await decolar().catch((erro) => console.warn('[viagem] partida:', erro?.message || erro)); if (disposed) return; // sem ela, o filme parte do mesmo jeito, com um tranco
      useSolarSystemStore.setState({ navePronta: true });
      liberarOsOutros(); // só agora, para não disputar a rede e a página com o preparo: vêm em fila, e sobem para a placa antes da vez deles (./corpos3d)
    };
    let guiando = false;
    // Os corpos, quando a câmera deixa de ser do visitante. Na jornada eles chegam aos poucos: o que chega depois passa por aqui também
    let calmos = false;
    const acalmarCorpos = (sim) => {
      calmos = sim;
      // Vista de perto, a luz quente do Sol deixava a Terra parda. A cor de antes fica no material: o GLB pode chegar no meio
      const terra = R.planets.Earth; terraAparece.value = 1; // quem sai no começo do filme não leva a Terra apagada
      [terra, R.planets.EarthClouds].forEach((malha) => {
        const m = malha?.material; // as nuvens só existem depois que o GLB chega
        if (!m?.color) return;
        m.userData.corDeAntes ??= m.color.clone();
        if (sim) m.color.copy(COR_DA_TERRA); else m.color.copy(m.userData.corDeAntes);
      });
      forcaDoRelevo(terra?.material, sim ? 0.35 : 0.8);
      if (terra) terra.material.roughness = sim ? 2.4 : 1; // sem reflexo de verniz nas costas dos continentes
      ['Mercury', 'Moon', 'Pluto'].forEach((nome) => forcaDoRelevo(malhaDe(nome)?.material, 1)); // relevo medido: vale como veio
      forcaDoRelevo(malhaDe('Mars')?.material, sim ? 0.65 : 1); // com o Sol rente, no filme, o de Marte viraria uma casca de laranja
      // O ambiente da exploração clareia o lado escuro dos planetas; no filme, só o Sol ilumina. Quem tem estúdio próprio (./acabamento) fica como está
      scene.traverse(({ material: m }) => { if (!m?.isMeshStandardMaterial || m.envMap) return; m.userData.reflexo ??= m.envMapIntensity; m.envMapIntensity = sim ? 0 : m.userData.reflexo; });
      forcaDaSombraDasLuas.value = sim ? 0 : 1;
      R.auroras.forEach((a) => { a.visible = !sim && a.name !== 'EarthAurora'; }); // no meio da janela, viram um fio azul na borda
      R.rings.forEach(({ anel, planeta, inclinacao }) => {
        if (planeta.name === 'Saturn') { planeta.rotation.x = sim ? inclinacao : 0; anel.rotation.x = sim ? 0 : inclinacao; } // de perto, as faixas têm de acompanhar o anel: é o planeta que está inclinado
        if (['Jupiter', 'Uranus'].includes(planeta.name)) anel.visible = !sim; // de perto, o anel tênue corta o planeta
        else if (planeta.name === 'Saturn') anel.material.color.setScalar(sim ? 1.6 : 1); // sem a luz do ambiente, o gelo dele ficava com metade do brilho do globo
      });
      R.planets.Uranus?.userData.corDaAtmosfera?.setHex(PLANETS.Uranus.atmoColor).multiplyScalar(sim ? 0.14 : 1); // contra o preto, o halo de Urano vira um contorno de néon
    };
    new Set(Object.values(GLB_DO_CORPO)).forEach((glb) => { carregarGlb(glb).then(() => { if (calmos && !disposed) acalmarCorpos(true); }, () => {}); });
    const vestirDeFilme = (sim) => {
      [R.sunLayers.logoPlane, R.sunLayers.fxSprite].forEach((marca) => { if (marca) { marca.material.depthTest = sim; marca.userData.sombra(sim ? SOMBRA_DO_FILME : SOMBRA_MARGEM); } });
      acalmarCorpos(sim);
      R.cursos.forEach(({ mesh, luz }) => { mesh.scale.setScalar(sim ? 0.42 : 1); luz.visible = !sim; }); // na exploração são grandes para o dedo acertar; no filme, proporcionais
    };
    palco.comoNoSite = (sim) => { if (calmos === sim) vestirDeFilme(!sim); }; // o último plano do filme já é a vista da exploração
    const aquietar = (sim) => {
      vestirDeFilme(sim);
      // A nave gira com a Terra: a luz branca presa nela clareava ora um lado, ora outro. Na viagem só o Sol e o apoio dela contam
      // Ela também sai de dentro da Terra: escondida junto com o planeta, mudaria o número de luzes, e a placa remontaria os materiais no meio do filme
      if (R.luzDaAurora) { R.luzDaAurora.intensity = sim ? 0 : 1.5; (sim ? scene : R.aurora7).add(R.luzDaAurora); }
      clarear(sim ? 0 : 1);
      if (!sim) { // o que o filme mexeu no palco volta ao que era
        palco.amanhecer(1); palco.clarao(0); palco.marca(1); palco.mostrarOSol(true);
        estudio.longeDaTerra(false);
        palco.semVizinhos(false); palco.soCorpos(null);
      }
    };
    // Leva todos os corpos à posição de partida, com a tela ainda preta
    const alinhar = () => {
      const girar = (corpo, angulo, raio) => { corpo.position.x = Math.cos(angulo) * raio; corpo.position.z = Math.sin(angulo) * raio; };
      Object.entries(PLANETS).forEach(([nome, { orbit }]) => { if (R.planets[nome]) girar(R.planets[nome], R.angles[nome] = PARTIDA[nome], orbit); });
      const lua = R.satellites.find(({ mesh }) => mesh.name === 'Moon'), volta = lua ? PARTIDA.Moon - lua.angle : 0;
      R.satellites.forEach((s) => { s.angle += volta; girar(s.mesh, s.angle, s.orbitRadius); });
      R.planets.Earth.rotation.y = NAVE.oceano;
      R.cursos.forEach((c) => { c.angle = c.cfg.angulo + c.pai.rotation.y; }); // o corpo gira e leva o satélite junto
      R.moons.forEach((m) => { const fase = FASE_DAS_LUAS[m.mesh.name]; if (fase !== undefined) m.angle = fase + m.mesh.parent.rotation.y; });
      const nave = R.orbitaDaAurora;
      // A nave paira logo acima da Terra, que enche o fundo da chegada. O pivô da cápsula fica fora do centro do grupo: desconta
      nave.antes ??= { orbitRadius: nave.orbitRadius, yOffset: nave.yOffset, bobAmp: nave.bobAmp };
      const fora = R.aurora7Pivo?.position || new THREE.Vector3(), angulo = PARTIDA.Earth + NAVE.angulo + R.planets.Earth.rotation.y;
      const x = Math.cos(angulo) * NAVE.raio - fora.x, z = Math.sin(angulo) * NAVE.raio - fora.z;
      Object.assign(nave, { angle: Math.atan2(z, x), orbitRadius: Math.hypot(x, z), yOffset: NAVE.alto - fora.y, bobAmp: 0 });
      nave.mesh.position.set(x, nave.yOffset, z);
    };
    const jornada = criarJornada({ scene, camera, palco, corpoDe: alvoPorChave, nave: () => R.aurora7Pivo, aberta: () => useSolarSystemStore.getState().sceneReady, ficha: () => useSolarSystemStore.getState().infoPopupOpen });
    if (process.env.REACT_APP_AJUSTE) window.__placa = renderer;
    let jornando = false, antesDoVoo = 'livre'; // a jornada está na tela; e o que se via quando o filme foi pedido, para esperar por ele
    const aprontar = () => { // o que o filme e a jornada têm em comum: a câmera deixa de ser do visitante, e as luzes e os nomes da exploração saem
      aquietar(true);
      suavizar(true); lentos = 0; quadroDeAntes = performance.now();
      foco.soltar();
      R.cancelPresetAnim?.();
      controls.enableDamping = false; controls.update(); controls.enableDamping = true; // o embalo de quem girou a cena e já pediu o filme ficaria guardado, e empurraria a câmera no fim dele
      controls.target.set(0, 0, 0); // o do último corpo visitado daria um tranco na câmera, no fim
      camera.clearViewOffset();
      desviado.set(0, 0); desvio.set(0, 0);
      controls.enabled = false;
      outlinePass.enabled = false;
    };
    const devolver = () => { // a câmera e as luzes voltam ao que eram
      aquietar(false);
      suavizar(false);
      if (!foco.ativo) R.perto.vestir([]); // quem escolheu uma parada já pediu a textura dela
      outlinePass.enabled = true;
      controls.enabled = true;
      camera.near = 0.1; camera.fov = LENTE_DA_CENA; camera.updateProjectionMatrix();
      if (foco.ativo) return; // escolheu uma parada no painel do fim: a câmera já está a caminho dela
      camera.position.copy(vistaFinal().pos);
      controls.target.set(0, 0, 0);
      controls.minDistance = DISTANCIA_MINIMA;
    };
    const entrarNaJornada = () => {
      jornando = true;
      aprontar();
      palco.semVizinhos(true); palco.soSonda(null); R.ceuReal.apagar(true); R.aurora7.visible = false;
      jornada.entrar();
    };
    const sairDaJornada = () => {
      jornando = false;
      jornada.sair();
      R.ceuReal.apagar(false); R.aurora7.visible = true;
      devolver();
    };
    const assumir = () => { if (jornando) sairDaJornada(); if (!guiando) { guiando = true; aprontar(); alinhar(); } }; // a cena passa a ser do filme
    const conduzir = (delta) => {
      const pedido = R.latestViagem, voa = pedido === 'voando' && guia && useSolarSystemStore.getState().navePronta, vendo = pedido === 'voando' && !voa ? antesDoVoo : pedido;
      if (pedido !== 'voando') antesDoVoo = pedido;
      if (!voa && guiando) {
        // Acabou, ou o visitante saiu
        guiando = false;
        const nave = R.orbitaDaAurora;
        Object.assign(nave, nave.antes);
        nave.mesh.position.set(Math.cos(nave.angle) * nave.orbitRadius, nave.yOffset, Math.sin(nave.angle) * nave.orbitRadius); // com o céu pausado, ninguém mais a levaria
        guia.encerrar();
        devolver();
      }
      if (vendo === 'convite' || vendo === 'jornada') {
        if (!jornando) entrarNaJornada();
        if (amostras.ligadas()) medirFluidez();
        jornada.atualizar(delta);
        return true;
      }
      if (!voa) { if (jornando) sairDaJornada(); return false; }
      assumir();
      if (amostras.ligadas()) medirFluidez();
      if (!guia.atualizar(delta)) terminarViagem();
      else if (guia.saltou()) { R.girarOCeu?.(); guia.atualizar(0); } // num salto, os planetas andam o tempo pulado antes de a câmera se pôr: senão o primeiro quadro da parada sairia com o céu da outra
      return true;
    };

    // Só num build de ajuste: ?mundo=Mars mostra um mundo sozinho, sem interface. &inundar=0.5, &titulo=0 e &ar={"halo":0.3} mexem em cada peça
    const pedido = new URLSearchParams(process.env.REACT_APP_AJUSTE ? window.location.search : ''), soEste = pedido.get('mundo');
    if (soEste && pedido.has('ar')) Object.assign(MUNDOS[soEste], JSON.parse(pedido.get('ar')));
    let quantos = 0;
    if (soEste) pedirCorpo(soEste);
    const mostrarSoOMundo = soEste ? () => {
      const corpo = alvoPorChave(soEste), chegou = soEste === 'Sun' || corpo?.objeto.geometry?.userData.redonda !== undefined;
      if (!quantos && corpo && !chegou) return true;
      if (!quantos) {
        Object.assign(container.style, { position: 'fixed', inset: 0, zIndex: 99999 });
        aquietar(true); controls.enabled = false; outlinePass.enabled = false; suavizar(true);
        palco.soCorpos([soEste]); palco.semVizinhos(true); palco.soSonda(null); palco.mostrarOSol(soEste === 'Sun'); R.ceuReal.apagar(true);
        palco.vestir(corpo ? [soEste] : []).then(() => mundo.pronta()).then(() => { quantos = 2; });
        mundo.vestir(soEste); mundo.forca(1); mundo.inundar(Number(pedido.get('inundar') || 0)); mundo.letreiro(Number(pedido.get('titulo') ?? 1));
        window.addEventListener('mousemove', (e) => mundo.mexer((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2));
        quantos = 1; window.__mundo = mundo;
      }
      if (quantos > 1) quantos += 1;
      if (quantos > 150) window.__mundoPronto = true; // com as texturas já comprimidas
      const pose = mundo.pose();
      if (corpo && pose) {
        const t = R.elapsed, olho = mundo.olho(), centro = corpo.objeto.getWorldPosition(new THREE.Vector3()); if (soEste === 'Sun') centro.z += 1e-3; // na origem, não há direção até ele mesmo
        const visto = olharDoMundo(soEste, pose.planeta, { centro, raio: corpo.raio, lado: 1.6 * Math.sin(t * 0.17) + olho.x * 4, altura: 0.9 * Math.sin(t * 0.13 + 1) + olho.y * 3 });
        camera.position.copy(visto.pos); camera.quaternion.copy(visto.giro); camera.fov = visto.fov; camera.near = 0.02; camera.updateProjectionMatrix();
        if (quantos === 1) palco.mostrarFace(soEste, Number(pedido.get('face') ?? ambienteDe(soEste).face), visto.pos.clone().sub(centro));
        const numero = (nome) => (pedido.has(nome) ? Number(pedido.get(nome)) : undefined);
        palco.banhar(MUNDOS[soEste], new THREE.Vector3(1, 0, 0).applyQuaternion(visto.giro), visto.pos.clone().sub(centro).normalize().negate(), { enche: numero('enche'), contorno: numero('contorno') });
      }
      return true;
    } : null;

    // Na máquina fraca, o ritmo se adapta (./ritmo). Pede o ritmo cheio: a mão de alguém, a câmera voando ou a passagem entre mundos
    const cronometro = fraca && renderer.getContext().getExtension('EXT_disjoint_timer_query_webgl2'), giroAntes = new THREE.Quaternion(), bracoAntes = new THREE.Vector3(), braco = new THREE.Vector3();
    const aoMexer = (e) => { if (e.type !== 'pointermove' || e.buttons) ritmo.agitar(performance.now()); }, GESTOS = ['pointermove', 'wheel', 'touchmove', 'keydown'];
    if (fraca) GESTOS.forEach((gesto) => window.addEventListener(gesto, aoMexer, { passive: true }));
    let naPlaca = 0, subiuAlgo = 0, medida = null, custo = 0;
    const desenhar = () => { // mede quanto a placa leva: o relógio da página não diz se sobra folga, nem se quem atrasa é o processador
      const gl = cronometro ? renderer.getContext() : null;
      if (gl && medida && gl.getQueryParameter(medida, gl.QUERY_RESULT_AVAILABLE)) { if (!gl.getParameter(cronometro.GPU_DISJOINT_EXT)) custo += (gl.getQueryParameter(medida, gl.QUERY_RESULT) / 1e6 - custo) * (custo ? 0.2 : 1); gl.deleteQuery(medida); medida = null; }
      const mede = gl && !medida && !gl.getQuery(cronometro.TIME_ELAPSED_EXT, gl.CURRENT_QUERY);
      if (mede) { medida = gl.createQuery(); gl.beginQuery(cronometro.TIME_ELAPSED_EXT, medida); }
      composer.render();
      if (mede) gl.endQuery(cronometro.TIME_ELAPSED_EXT);
    };
    const acompanharRitmo = (hora, delta) => {
      braco.copy(camera.position).sub(controls.target); // seguindo um corpo, a câmera e o alvo andam juntos: isso não é voo
      const rapidez = (camera.quaternion.angleTo(giroAntes) + braco.distanceTo(bracoAntes) / Math.max(braco.length(), 1e-3)) / Math.max(delta, 1e-3); // quanto a vista muda por segundo
      giroAntes.copy(camera.quaternion); bracoAntes.copy(braco);
      if (rapidez > 0.05 || mundo.passando()) ritmo.agitar(hora);
      const jaTem = renderer.info.memory.textures + renderer.info.programs.length; if (jaTem !== naPlaca) { naPlaca = jaTem; subiuAlgo = hora; }
      if (ritmo.avaliar(hora, { pronta: hora - subiuAlgo > 2000, custo, calma: rapidez < 0.6 })) { lastW = 0; mudouDeTamanho = true; }
    };

    // Os nomes: na exploração e, no fim do filme, com a cena que clareia. O que está por cima da cena se mede de vez em quando: abre, fecha e muda de lugar sem avisar
    let ocupado = [], topo = 0, faltaMedir = 0;
    const nomear = (delta) => {
      const filme = guiando && claro < 0.99, doFilme = THREE.MathUtils.clamp(window.innerHeight / 650, 1, 1.7); // no fim do filme, a vista e os nomes já são os da exploração
      faltaMedir -= delta;
      if (filme) { ocupado = []; topo = 0; faltaMedir = 0; } else if (faltaMedir <= 0) {
        const cena = container.getBoundingClientRect(); // com a lista aberta, a cena começa ao lado dela
        faltaMedir = 0.3; topo = Math.max(0, (document.querySelector('.topo nav')?.getBoundingClientRect().bottom || 0) - cena.top);
        ocupado = [...document.querySelectorAll('.topo img, .topo button, .lista, .ficha, .comandos > div, .ver-tudo, .dica, .viagem-fim, .no-site .viagem-legenda')].map((no) => { const { left, top, right, bottom } = no.getBoundingClientRect(); return [left - cena.left, top - cena.top, right - cena.left, bottom - cena.top]; });
      }
      R.nomes.arrumar(renderer, camera, { quanto: mundo.cobre() ? 0 : filme ? nomesDoFilme * THREE.MathUtils.smoothstep(claro, 0.1, 0.55) : claro, menores: Number(R.latestShowLabels), filme, topo, ocupado, delta, escala: guiando ? THREE.MathUtils.lerp(doFilme, 1, THREE.MathUtils.smoothstep(claro, 0.7, 1)) : 1 });
    };

    // Render loop
    let firstFrameFired = false;
    const animate = (hora = 0) => {
      R.frameId = requestAnimationFrame(animate);
      if (firstFrameFired && cenaParada()) return; // o filme está na tela: a placa descansa
      if (fraca && hora && ritmo.pular(hora, guiando)) return;
      if (mudouDeTamanho) { mudouDeTamanho = false; onResize(); }
      const delta = R.clock.getDelta();
      R.elapsed += delta;
      // A rotação do grupo move os planetas na tela: para junto com a pausa
      if (R.solarGroup && !R.latestIsPaused && !emPausa()) {
        R.solarGroup.rotation.y += delta * GLOBAL_ROTATION_SPEED;
      }
      const emViagem = mostrarSoOMundo ? mostrarSoOMundo() : conduzir(delta);
      if (!firstFrameFired) { // a abertura só aparece inteira: a Terra, as nuvens e a letra. Numa rede ruim, em seis segundos ela vem com o que houver
        firstFrameFired = true;
        Promise.race([Promise.all([pedirCorpo('Earth'), mundo.pronta()]), new Promise((f) => { setTimeout(f, 6000); })]).then(() => {
          if (disposed) return;
          setSceneReady(true);
          const daImagem = [bloomPass.materialHighPassFilter, ...bloomPass.separableBlurMaterials, bloomPass.compositeMaterial, bloomPass.blendMaterial, ...['materialCopy', 'edgeDetectionMaterial', 'separableBlurMaterial1', 'separableBlurMaterial2', 'overlayMaterial'].map((m) => outlinePass[m])];
          setTimeout(() => ensaio.explorar(() => disposed || !jornando || cenaParada(), { daImagem, porCima: [outlinePass.prepareMaskMaterial] }).catch((erro) => console.warn('[ensaio]', erro?.message || erro)), 1500); // deixa a abertura entrar em paz
        });
      }
      if (!emViagem) {
        if (moveu) passarPorCima();
        foco.atualizar(agora()); // depois do giro do grupo: a câmera acompanha o corpo onde ele será desenhado neste quadro
        desviarImagem(delta);
        controls.update();
      }
      if (R.dustLayer) {
        R.dustLayer.rotation.y += delta * 0.002;
        R.dustLayer.rotation.x += delta * 0.0006;
      }
      if (R.sunMat) R.sunMat.uniforms.uTime.value = R.elapsed;
      posicionarHalo(R, camera);
      R.ceuReal.atualizar(camera, (1 - claro) * (1 - semEstrelas), renderer.domElement.height);
      acompanharSombras(R);
      if (R.auroras?.length) {
        updateAuroras(R.auroras, delta);
        // Aurora boreal na Terra: visível 60s a cada 7 minutos (420s)
        const auroraCycle = 420;
        const auroraVisibleDuration = 60;
        R.auroras.forEach((a) => {
          if (a.name === 'EarthAurora') {
            const t = R.elapsed % auroraCycle;
            a.visible = t < auroraVisibleDuration && !emViagem;
          }
        });
      }
      if (R.sunLayers.photosphere) R.sunLayers.photosphere.rotation.y += 0.06 * delta;
      // Hover: desabilitado para não travar navegação do usuário

      if (!emViagem) pushCameraOutOfBodies();
      // Fundo preto; ou, com um mundo ligado, vazio: é ele que pinta em volta. As luzes dele já vêm na pintura, sem o passe do brilho
      mundo.atualizar(semAnimacao() ? 0 : delta); // quem pede menos movimento vê o céu parado
      renderer.setClearColor(0x000000, mundo.ligado() ? 0 : 1);
      scene.background = mundo.ligado() ? null : PRETO;
      bloomPass.enabled = !mundo.inteiro() || Boolean(emViagem && !jornando); // no filme, as luzes da história brilham também dentro de um mundo
      R.rings.forEach(({ anel, planeta }) => { if (planeta === R.planets.Neptune) anel.visible = !mundo.inteiro(); }); // os anéis de Netuno, finos e escuros, riscariam as letras
      compactador.andar(...[scene, guia?.passe.scene].filter(Boolean));
      cenaNoAlvo();
      desenhar();
      if (guiando) guia.fundir(renderer);
      nomear(delta);
      if (fraca && hora) acompanharRitmo(hora, delta);
    };
    animate();

    return () => {
      disposed = true;
      guia?.descartar(); jornada.descartar();
      R.perto.descartar();
      compactador.descartar();
      mundo.descartar(); R.nomes.descartar();
      prepararCom(null);
      esquecerGlbs();
      resizeObserver.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      GESTOS.forEach((gesto) => window.removeEventListener(gesto, aoMexer));
      soltarGestos();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('end', onControlEnd);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('click', onClick);
      renderer.domElement.removeEventListener('mousemove', onMove);
      renderer.domElement.removeEventListener('mouseleave', onLeave);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      cancelAnimationFrame(R.frameId);
      if (scene) {
        scene.traverse((object) => {
          if (object.geometry) object.geometry.dispose();
          if (object.material) {
            const materials = Array.isArray(object.material) ? object.material : [object.material];
            materials.forEach((m) => {
              if (m.map) m.map.dispose();
              if (m.lightMap) m.lightMap.dispose();
              if (m.bumpMap) m.bumpMap.dispose();
              if (m.normalMap) m.normalMap.dispose();
              if (m.roughnessMap) m.roughnessMap.dispose();
              if (m.metalnessMap) m.metalnessMap.dispose();
              if (m.envMap) m.envMap.dispose();
              if (m.uniforms) {
                Object.keys(m.uniforms).forEach((k) => {
                  const v = m.uniforms[k]?.value;
                  if (v && v.isTexture) v.dispose();
                });
              }
              m.dispose();
            });
          }
        });
      }
      controls.dispose();
      composer.passes.forEach((pass) => pass.dispose());
      composer.dispose();
      estudio.descartar();
      renderer.dispose();
      // Libera o que o dispose do three.js não apaga (texturas internas, programas do PMREM)
      renderer.forceContextLoss();
      if (container.contains(renderer.domElement)) container.removeChild(renderer.domElement);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- init once on mount
  }, []);

  // ===== ANIMATION (planets, satellites, asteroids) =====
  useEffect(() => {
    const R = refs.current;
    if (!R.scene) return;
    let lastTime = 0, voava = null, animId;
    const girar = () => {
      // No filme o céu segue o relógio do filme: pausa, aba escondida ou trilha atrasada param os dois juntos
      const voando = R.latestViagem === 'voando', now = voando ? horaDaImagem() * 1000 : performance.now();
      if (voando !== voava) { lastTime = voando && voava !== null ? 0 : now; voava = voando; } // o filme conta do zero, e trocar de relógio não vira salto
      if (isPaused && !voando) { lastTime = now; return; } // o filme anda mesmo com o céu parado pelo visitante
      const dt = (now - lastTime) / 1000 * (voando ? 1 / timeSpeed : 1); // e não muda com a velocidade escolhida
      lastTime = now;
      Object.entries(PLANETS).forEach(([name, cfg]) => {
        const p = R.planets[name];
        if (p) {
          R.angles[name] += cfg.speed * timeSpeed * dt;
          p.position.x = Math.cos(R.angles[name]) * cfg.orbit;
          p.position.z = Math.sin(R.angles[name]) * cfg.orbit;
          p.rotation.y += cfg.rot * timeSpeed * dt;
        }
      });
      // Anel não gira com o planeta: a inclinação fica parada no espaço
      R.rings.forEach(({ anel, planeta }) => { anel.rotation.y = -planeta.rotation.y; });
      if (R.moons && R.moons.length) {
        R.moons.forEach(m => {
          m.angle += (voando && m.mesh === R.aurora7 ? GIRO_DA_NAVE + PLANETS.Earth.rot : m.speed) * timeSpeed * dt;
          m.mesh.position.set(
            Math.cos(m.angle) * m.orbitRadius,
            (m.yOffset || 0) + (m.bobAmp ? Math.sin(m.angle * 8) * m.bobAmp : 0),
            Math.sin(m.angle) * m.orbitRadius
          );
        });
      }
      if (R.planets['EarthClouds']) R.planets['EarthClouds'].rotation.y += 0.001 * timeSpeed * dt;
      R.satellites.forEach(s => {
        s.angle += 0.03 * timeSpeed * dt;
        s.mesh.position.x = Math.cos(s.angle) * s.orbitRadius;
        s.mesh.position.z = Math.sin(s.angle) * s.orbitRadius;
        s.mesh.rotation.y += 0.02 * timeSpeed * dt;
      });
      if (R.parkerGroup) {
        R.parkerAngle += PARKER_SPEED * timeSpeed * dt;
        R.parkerGroup.position.x = Math.cos(R.parkerAngle) * PARKER_ORBIT_RADIUS;
        R.parkerGroup.position.z = Math.sin(R.parkerAngle) * PARKER_ORBIT_RADIUS;
        R.parkerGroup.rotation.y += 0.01 * timeSpeed * dt;
      }
      if (R.planets['AsteroidBelt']) R.planets['AsteroidBelt'].rotation.y += 0.0002 * timeSpeed * dt;
    };
    const update = () => { animId = requestAnimationFrame(update); girar(); };
    R.girarOCeu = girar; // duas vezes no mesmo instante, a segunda não anda nada
    update();
    return () => cancelAnimationFrame(animId);
  }, [isPaused, timeSpeed]);

  // O corte do Sol é assunto da exploração: na jornada e no filme ele aparece inteiro, só com a marca
  useEffect(() => { refs.current.palco?.abrirOSol(viagem === 'livre' ? 1 : 0);
  }, [showCrossSectionSun, viagem]);

  // Alguém pediu o filme, ou a exploração, onde aparecem todos os corpos
  useEffect(() => { if (navePedida && !navePronta) refs.current.trazerAViagem?.(); }, [navePedida, navePronta]);
  useEffect(() => { if (viagem === 'livre') liberarOsOutros(); }, [viagem]);

  // ===== ÓRBITAS =====
  useEffect(() => {
    const R = refs.current;
    if (!R.scene) return;
    R.scene.traverse((object) => {
      if (object.userData.isOrbit) object.visible = showOrbits;
    });
  }, [showOrbits]);

  // Os nomes acompanham as fichas: o corpo e a área. A letra do site pode chegar depois deles
  useEffect(() => {
    const escrever = () => refs.current.nomes?.escrever(objects);
    escrever(); document.fonts?.ready.then(escrever);
  }, [objects]);

  // Item escolhido na lista: a câmera vai até o corpo
  useEffect(() => {
    if (!focoPedido || focoPedido.n === focoAtendido.current) return;
    focoAtendido.current = focoPedido.n;
    refs.current.focarPorChave?.(focoPedido.chave);
  }, [focoPedido]);

  // A ficha abriu ou fechou: confere se ela cobre o meio da cena
  useEffect(() => {
    refs.current.enquadrar?.();
  }, [infoPopupOpen]);

  // ===== CAMERA PRESETS =====
  useEffect(() => {
    const R = refs.current;
    if (!R.camera || !R.controls) return undefined;
    // A montagem mantém a vista inicial, a não ser que o painel já marque 2D ou um preset pedido:
    // a cena é montada de novo ao tentar a API outra vez e a escolha do painel continua valendo
    const isMount = !R.initialZoomDone;
    R.initialZoomDone = true;
    if (isMount && cameraPresetRequest === 0 && viewMode === '3D') return undefined;
    // No 2D a rotação fica presa à vista de cima (TEST_PLAN, TC-6.3); no 3D gira livre. O limite só entra quando
    // a animação termina ou é cancelada: valendo desde o início, ela viraria um corte seco para a vista de cima
    const { controls } = R;
    const polarLimit = viewMode === '2D' ? 0.1 : Math.PI;
    controls.maxPolarAngle = Math.PI;
    // A Terra, a Aurora 7 e os satélites do anel andam: o preset vai até onde eles estão agora e passa a
    // acompanhá-los. No anel, cada clique no botão leva ao satélite seguinte.
    const corpoDoPreset = { 'Earth Focus': 'Earth', 'Aurora Focus': 'Aurora 7' }[cameraPreset];
    if (viewMode === '3D' && (corpoDoPreset || cameraPreset === 'Satellite Ring')) {
      // O cancelamento do preset anterior já rodou na limpeza do efeito; guardado, ele prenderia a câmera na
      // vista de cima ao voltar do 2D
      R.cancelPresetAnim = null;
      if (corpoDoPreset) R.focarPorChave?.(corpoDoPreset);
      else R.focarSatelite?.(cameraPresetRequest);
      return undefined;
    }
    const presets = {
      'Overview': { pos: vistaDoSistema(R.camera.aspect).toArray(), target: [0, 0, 0], pronta: true },
      'Sun Focus': { pos: [0, 15, 35], target: [0, 0, 0] },
      // Vista de cima: mais afastada para caber o sistema inteiro (órbitas 2x)
      'Top View': { pos: [0, 260, 1], target: [0, 0, 0] },
      'Olho de Deus': { pos: [0, 180, 0.01], target: [0, 0, 0] }
    };
    const preset = viewMode === '2D' ? presets['Top View'] : (presets[cameraPreset] || presets['Overview']);
    // O preset solta o corpo que a câmera estava acompanhando e devolve o zoom mínimo da cena
    R.foco?.soltar();
    controls.minDistance = DISTANCIA_MINIMA;
    const startPos = R.camera.position.clone();
    const alvo = new THREE.Vector3(...preset.target);
    const ateOAlvo = new THREE.Vector3(...preset.pos).sub(alvo);
    const endPos = alvo.clone().addScaledVector(ateOAlvo, preset.pronta ? 1 : recuoParaTelaEmPe(R.camera.aspect, ateOAlvo.length()));
    const startTime = performance.now();
    const duracao = semAnimacao() ? 0 : 1000;
    let frame;
    const anim = () => {
      const t = duracao ? Math.min((performance.now() - startTime) / duracao, 1) : 1;
      const e = 1 - Math.pow(1 - t, 3);
      R.camera.position.lerpVectors(startPos, endPos, e);
      controls.target.set(...preset.target);
      controls.update();
      if (t < 1) frame = requestAnimationFrame(anim);
      else controls.maxPolarAngle = polarLimit;
    };
    anim();
    R.cancelPresetAnim = () => {
      cancelAnimationFrame(frame);
      controls.maxPolarAngle = polarLimit;
    };
    return R.cancelPresetAnim;
  }, [cameraPreset, cameraPresetRequest, viewMode]);

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative', background: '#000000' }}>
      {/* Camada preta atrás do canvas — garante fundo preto mesmo se WebGL atrasar ou falhar */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: '#000000',
          zIndex: 0
        }}
      />
      {semWebGL && (
        <div
          role="alert"
          data-testid="aviso-sem-webgl"
          style={{ position: 'absolute', inset: 0, zIndex: 2, display: 'flex', flexDirection: 'column', gap: '1rem', alignItems: 'center', justifyContent: 'center', padding: '1.5rem', textAlign: 'center', color: '#B8B8B8' }}
        >
          <p style={{ maxWidth: '34rem' }}>
            {semWebGL === 'falta'
              ? 'Este navegador não conseguiu abrir a cena 3D (WebGL desligado ou sem suporte). A lista e as fichas continuam funcionando.'
              : 'A placa de vídeo deste aparelho ficou sem memória, e a cena 3D parou. Feche abas e programas que não estiver usando e abra de novo: a cena volta mais leve.'}
          </p>
          {semWebGL === 'perdeu' && <button type="button" onClick={() => window.location.reload()} data-testid="abrir-mais-leve" className="viagem-principal">Abrir de novo</button>}
        </div>
      )}
      <div
        ref={containerRef}
        data-testid="solar-system-canvas"
        role="img"
        aria-label="Sistema solar em 3D. Os mesmos planetas e luas, com as fichas, estão na lista."
        style={{
          width: '100%',
          height: '100%',
          position: 'relative',
          zIndex: 1,
          background: '#000000',
          pointerEvents: 'auto',
          isolation: 'isolate'
        }}
      />
    </div>
  );
}
