import React, { useRef, useEffect, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass';
import { OutlinePass } from 'three/examples/jsm/postprocessing/OutlinePass';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader';
import { useSolarSystemStore, findBySceneKey } from '../../store/solarSystemStore';
import { NOME_PT } from '../../lib/rotulos';
import { semAnimacao } from '../../lib/tela';
import { GLB_DO_CORPO, carregarGlb, vestirCorpo, novaMalha, pecaDoGlb, trocarPorModelo } from './corpos3d';
import { criarFoco, fracaoDaAlturaOcupada } from './foco';

// ==================== GLSL SHADERS ====================
const VERT = `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec2 vUv;
  varying vec3 vObjDir;      // direção do ponto a partir do centro do corpo
  varying vec3 vNormal;      // normal no espaço da câmera
  varying vec3 vViewDir;     // do ponto para a câmera, no espaço da câmera
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vObjDir = normalize(position);
    vNormal = normalize(normalMatrix * normal);
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vViewDir = -mv.xyz;
    gl_Position = projectionMatrix * mv;
    #include <logdepthbuf_vertex>
  }
`;

// Fotosfera: a foto do Sol (GLB do Blender) fervendo devagar, com granulação e borda mais fria
const SUN_FRAG = `
  #include <common>
  #include <logdepthbuf_pars_fragment>
  uniform float uTime;
  uniform sampler2D uTex;
  uniform float uHasTex;
  uniform float uEmission;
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
    float mu = clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);
    c *= mix(vec3(0.82, 0.44, 0.20), vec3(1.0), pow(mu, 0.5)) * (0.36 + 0.64 * pow(mu, 0.55));

    gl_FragColor = vec4(c * uEmission, 1.0);
    #include <logdepthbuf_fragment>
  }
`;

// Atmosfera: casca por fora do planeta, vista pelo lado de dentro. Mais forte rente ao limbo,
// some na borda de fora e acende só do lado do Sol (que fica na origem do mundo).
const ATMO_FRAG = `
  #include <common>
  #include <logdepthbuf_pars_fragment>
  uniform vec3 uAtmoColor;
  uniform float uLimbo;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  void main() {
    float d = -dot(normalize(vNormal), normalize(vViewDir));
    float halo = pow(clamp(d / uLimbo, 0.0, 1.0), 2.4);
    float sol = smoothstep(-0.30, 0.45, dot(normalize(vWorldNormal), normalize(-vWorldPos)));
    gl_FragColor = vec4(uAtmoColor * (0.15 + 1.35 * sol), halo * (0.12 + 0.88 * sol));
    #include <logdepthbuf_fragment>
  }
`;

// ==================== MODELOS ====================
// Sol, planetas e luas vêm dos GLB feitos no Blender (./corpos3d). Da NASA ficam os modelos reserva das sondas.
const API = process.env.REACT_APP_BACKEND_URL || '';
const NASA_3D_BASE = 'https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master';
const PARKER_SOLAR_PROBE_GLB = `${NASA_3D_BASE}/3D%20Models/Parker%20Solar%20Probe/Parker%20Solar%20Probe.glb`;
const ATLAS_7_AURORA_7_GLB = `${NASA_3D_BASE}/3D%20Models/Atlas%207%20(Aurora%207)/Atlas%207%20(Aurora%207).glb`;
// Base URL para assets: no Produção e localmente. PUBLIC_URL é definido no build (ex: '' ou '/Planetas').
const getBaseUrl = () => (typeof window !== 'undefined' ? window.location.origin : '') + (process.env.PUBLIC_URL || '');
// Aurora 7 — caminhos absolutos simples (sem getBaseUrl) para máxima compatibilidade Vercel/Produção/local
const AURORA_7_GLB_ALT = `${process.env.PUBLIC_URL || ''}/models/aurora.glb`;
const AURORA_7_GLB_LOCAL = `${process.env.PUBLIC_URL || ''}/models/Aurora_7.glb`;

// Skybox 4 camadas: 8K star map + nebulae sutis + star particles + Via Láctea leve (sem repetição, estático)
const SKYBOX_RADIUS = 5000;
const STARMAP_8K = `${getBaseUrl()}/textures/starmap_8k.jpg`;
const STARMAP_8K_PNG = `${getBaseUrl()}/textures/starmap_8k.png`;
const STARMAP_FALLBACK = `${getBaseUrl()}/textures/galaxy_hd_bg.jpg`;
const NEBULA_OVERLAY = `${getBaseUrl()}/textures/nebula_overlay.png`;
const MILKY_WAY_BAND = `${getBaseUrl()}/textures/milky_way_band.png`;

const SUN_RADIUS = 5.5;
// Limites do zoom da câmera, em unidades da cena
const DISTANCIA_MINIMA = 5;
const DISTANCIA_MAXIMA = 260;
// Tela em pé (celular) enxerga uma faixa estreita: a câmera recua na mesma proporção, até o limite do zoom
const recuoParaTelaEmPe = (aspecto, distancia) => Math.min(1 / Math.min(1, aspecto), DISTANCIA_MAXIMA / distancia);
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
  Uranus:  { size: 1.6,  orbit: 148, speed: 0.0068, rot: -0.03, color: 0x7EC8C8, rough: 0.42, metal: 0.03, envMapIntensity: 0.50 },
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
    { name: 'Proteus', size: 0.06, orbit: 3.0, speed: 0.55, color: 0x7799AA, rough: 0.8 }
  ],
  Pluto: [
    { name: 'Charon', size: 0.09, orbit: 1.2, speed: 0.4, color: 0x9E8E7E, rough: 0.85 }
  ]
};

const SYSTEM_LIMIT_RADIUS = PLANETS.Jupiter.orbit + 20;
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

// Aplica configuração de textura para skybox: sRGB, sem repetição, boa filtragem
function applySkyboxTex(t) {
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 16;
  t.generateMipmaps = true;
}

// ==================== SCENE BUILDERS ====================
// Skybox imersivo 7 camadas: 8K star map + nebulosa + Via Lactea + 3 camadas estrelas 3D + Olho de Deus
function createSkyboxLayers(scene, loader) {
  const segments = 64;
  const skyGeo = new THREE.SphereGeometry(SKYBOX_RADIUS, segments, segments);

  // ====== CAMADA 1: Mapa de estrelas 8K equirectangular ======
  const layer1Mat = new THREE.MeshBasicMaterial({
    map: null, side: THREE.BackSide, depthWrite: false, fog: false
  });
  const layer1 = new THREE.Mesh(skyGeo.clone(), layer1Mat);
  layer1.name = 'SkyboxLayer1_StarMap';
  layer1.renderOrder = -10;
  scene.add(layer1);

  const applyProceduralStarfield = () => {
    const w = 2048, h = 1024;
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#030510';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 18000; i++) {
      const x = Math.floor(Math.random() * w);
      const y = Math.floor(Math.random() * h);
      const brightness = Math.random();
      const rad = brightness > 0.97 ? 2.0 : brightness > 0.85 ? 1.2 : brightness > 0.5 ? 0.6 : 0.3;
      const temp = Math.random();
      if (temp < 0.15) ctx.fillStyle = 'rgba(255,200,150,' + (0.4 + brightness * 0.6) + ')';
      else if (temp < 0.4) ctx.fillStyle = 'rgba(255,250,220,' + (0.4 + brightness * 0.6) + ')';
      else if (temp < 0.85) ctx.fillStyle = 'rgba(255,255,255,' + (0.3 + brightness * 0.7) + ')';
      else ctx.fillStyle = 'rgba(180,210,255,' + (0.4 + brightness * 0.6) + ')';
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
      if (brightness > 0.92) {
        const grad = ctx.createRadialGradient(x, y, 0, x, y, rad * 4);
        grad.addColorStop(0, 'rgba(255,255,255,' + (brightness * 0.3) + ')');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, rad * 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    applySkyboxTex(tex);
    layer1Mat.map = tex;
    layer1Mat.needsUpdate = true;
  };

  loader.load(STARMAP_8K, (t) => {
    applySkyboxTex(t); layer1Mat.map = t; layer1Mat.needsUpdate = true;
  }, undefined, () => {
    loader.load(STARMAP_8K_PNG, (t) => {
      applySkyboxTex(t); layer1Mat.map = t; layer1Mat.needsUpdate = true;
    }, undefined, () => {
      loader.load(STARMAP_FALLBACK, (t) => {
        applySkyboxTex(t); layer1Mat.map = t; layer1Mat.needsUpdate = true;
      }, undefined, () => {});
    });
  });
  applyProceduralStarfield();

  // ====== CAMADA 2: Nebulosa sutil ======
  const layer2Mat = new THREE.MeshBasicMaterial({
    map: null, side: THREE.BackSide, transparent: true, opacity: 0.22, depthWrite: false, fog: false
  });
  const layer2 = new THREE.Mesh(skyGeo.clone(), layer2Mat);
  layer2.name = 'SkyboxLayer2_Nebula';
  layer2.renderOrder = -9;
  scene.add(layer2);
  loader.load(NEBULA_OVERLAY, (t) => {
    applySkyboxTex(t); layer2Mat.map = t; layer2Mat.needsUpdate = true;
  }, undefined, () => {});

  // ====== CAMADA 3: Via Lactea ======
  const layer3Mat = new THREE.MeshBasicMaterial({
    map: null, side: THREE.BackSide, transparent: true, opacity: 0.20, depthWrite: false, fog: false
  });
  const layer3 = new THREE.Mesh(skyGeo.clone(), layer3Mat);
  layer3.name = 'SkyboxLayer3_MilkyWay';
  layer3.renderOrder = -8;
  scene.add(layer3);
  loader.load(MILKY_WAY_BAND, (t) => {
    applySkyboxTex(t); layer3Mat.map = t; layer3Mat.needsUpdate = true;
  }, undefined, () => {});

  // ====== CAMADA 4: Estrelas DISTANTES 3D (10.000) ======
  const farStars = generateStarField(10000, 1500, 4000);
  const farGeo = new THREE.BufferGeometry();
  farGeo.setAttribute('position', new THREE.BufferAttribute(farStars.positions, 3));
  farGeo.setAttribute('color', new THREE.BufferAttribute(farStars.colors, 3));
  farGeo.setAttribute('size', new THREE.BufferAttribute(farStars.sizes, 1));
  const farPoints = new THREE.Points(farGeo, createStarShaderMaterial(STAR_POINT_TEX));
  farPoints.name = 'Stars_Far';
  farPoints.renderOrder = -7;
  scene.add(farPoints);

  // ====== CAMADA 5: Estrelas MEDIAS 3D (8.000) ======
  const midStars = generateStarField(8000, 400, 1500);
  const midGeo = new THREE.BufferGeometry();
  midGeo.setAttribute('position', new THREE.BufferAttribute(midStars.positions, 3));
  midGeo.setAttribute('color', new THREE.BufferAttribute(midStars.colors, 3));
  midGeo.setAttribute('size', new THREE.BufferAttribute(midStars.sizes, 1));
  const midPoints = new THREE.Points(midGeo, createStarShaderMaterial(STAR_POINT_TEX));
  midPoints.name = 'Stars_Mid';
  midPoints.renderOrder = -6;
  scene.add(midPoints);

  // ====== CAMADA 6: Estrelas PROXIMAS 3D (5.000) ======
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

  // ====== CAMADA 7: Olho de Deus procedural ======
  const eyeCanvas = document.createElement('canvas');
  const eyeW = 512, eyeH = 256;
  eyeCanvas.width = eyeW; eyeCanvas.height = eyeH;
  const eyeCtx = eyeCanvas.getContext('2d');
  const eyeGrad = eyeCtx.createRadialGradient(eyeW * 0.5, eyeH * 0.5, 0, eyeW * 0.5, eyeH * 0.5, eyeW * 0.45);
  eyeGrad.addColorStop(0, 'rgba(180, 200, 255, 0.30)');
  eyeGrad.addColorStop(0.4, 'rgba(120, 140, 200, 0.10)');
  eyeGrad.addColorStop(0.7, 'rgba(80, 100, 160, 0.03)');
  eyeGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  eyeCtx.fillStyle = eyeGrad;
  eyeCtx.fillRect(0, 0, eyeW, eyeH);
  const eyeTex = new THREE.CanvasTexture(eyeCanvas);
  applySkyboxTex(eyeTex);
  const eyeMat = new THREE.MeshBasicMaterial({
    map: eyeTex, side: THREE.BackSide, transparent: true, opacity: 0.4, depthWrite: false, fog: false
  });
  const eyeMesh = new THREE.Mesh(skyGeo.clone(), eyeMat);
  eyeMesh.name = 'SkyboxLayer_EyeOfGod';
  eyeMesh.renderOrder = -4;
  eyeMesh.rotation.y = Math.PI * 0.35;
  eyeMesh.rotation.x = 0.12;
  scene.add(eyeMesh);

  return nearPoints;
}

// Programação completa do Sol com logo (spec): fotosfera → core + camadas internas + logo B4 + ERD-FX → glow.
// Logo visível através do Sol: depthTest false, renderOrder 999; breathing 0.85 + 0.15*sin(elapsed*0.8).
// Halo do Sol: brilho radial num sprite que fica sempre atrás do disco (o Sol e o corte passam na frente)
const HALO_DISCO = 0.3; // raio do disco do Sol, em fração da metade da textura
function criarTexturaHalo(tamanho = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = tamanho;
  const ctx = canvas.getContext('2d');
  const meio = tamanho / 2;
  const grad = ctx.createRadialGradient(meio, meio, meio * HALO_DISCO * 0.9, meio, meio, meio);
  grad.addColorStop(0.0, 'rgba(255, 176, 84, 0.9)');
  grad.addColorStop(0.07, 'rgba(255, 150, 56, 0.5)');
  grad.addColorStop(0.2, 'rgba(255, 120, 34, 0.13)');
  grad.addColorStop(0.45, 'rgba(255, 96, 20, 0.03)');
  grad.addColorStop(1.0, 'rgba(255, 80, 10, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, tamanho, tamanho);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Sombra escura rente às letras: o logo e o ERD-FX ficam legíveis em cima do Sol sem uma placa tapando o disco
const SOMBRA_MARGEM = 48;
function comSombra(largura, altura, desenhar) {
  const canvas = document.createElement('canvas');
  canvas.width = largura + SOMBRA_MARGEM * 2;
  canvas.height = altura + SOMBRA_MARGEM * 2;
  const ctx = canvas.getContext('2d');
  ctx.translate(SOMBRA_MARGEM, SOMBRA_MARGEM);
  ctx.shadowColor = 'rgb(10, 3, 0)';
  // uma sombra larga e suave e outra curta e forte; cada passada escurece mais
  [[SOMBRA_MARGEM * 0.7, 3], [SOMBRA_MARGEM * 0.2, 6]].forEach(([desfoque, passadas]) => {
    ctx.shadowBlur = desfoque;
    for (let i = 0; i < passadas; i++) desenhar(ctx);
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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
      uEmission: { value: 1.6 }
    },
    vertexShader: VERT,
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
  const logoSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: comSombra(LOGO_LARGURA, LOGO_ALTURA, (ctx) => {
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.font = 'bold 260px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('B4', LOGO_LARGURA / 2, LOGO_ALTURA / 2);
    }),
    transparent: true,
    depthTest: false,
    depthWrite: false,
    opacity: 1
  }));
  loader.load(API ? `${API}/api/textures/logo_b4.png` : `${getBaseUrl()}/logo-b4-branco.png`, (t) => {
    logoSprite.material.map.dispose();
    logoSprite.material.map = comSombra(LOGO_LARGURA, LOGO_ALTURA, (ctx) => ctx.drawImage(t.image, 0, 0, LOGO_LARGURA, LOGO_ALTURA));
    logoSprite.material.needsUpdate = true;
    t.dispose();
  });
  const escalaLogo = 5 / LOGO_LARGURA;
  logoSprite.scale.set((LOGO_LARGURA + SOMBRA_MARGEM * 2) * escalaLogo, (LOGO_ALTURA + SOMBRA_MARGEM * 2) * escalaLogo, 1);
  logoSprite.position.set(0, 0.3, 0.9);
  logoSprite.renderOrder = 999;

  // 3. ERD-FX — texto dourado
  const FX_LARGURA = 512, FX_ALTURA = 128;
  const fxSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: comSombra(FX_LARGURA, FX_ALTURA, (ctx) => {
      ctx.fillStyle = '#F3AE3E';
      ctx.font = 'bold 72px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('ERD-FX', 256, 90);
    }),
    transparent: true,
    depthTest: false,
    depthWrite: false
  }));
  fxSprite.scale.set(4.2 * (FX_LARGURA + SOMBRA_MARGEM * 2) / FX_LARGURA, 1.8 * (FX_ALTURA + SOMBRA_MARGEM * 2) / FX_ALTURA, 1);
  fxSprite.position.set(0, -2.1, 0.4);
  fxSprite.renderOrder = 999;

  // 4. CORE GROUP — logo + ERD-FX, por cima do Sol enquanto o corte está ligado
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
  carregarGlb('sol_corte')
    .then((cena) => {
      const modelo = cena.clone(true);
      modelo.traverse((no) => {
        if (no.isMesh) no.userData = { clickable: true, name: 'Sun' };
      });
      interior.add(modelo);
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

// Rótulo de um corpo. Com `ficha`, o texto acompanha a ficha do corpo (o nome ou, nos satélites, o módulo);
// sem ela, fica o nome em português.
function createLabel(text, ficha) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  canvas.width = 512;
  canvas.height = 256;
  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false })
  );
  sprite.scale.set(2, 1, 1);
  sprite.position.y = 1.2;
  sprite.userData.isLabel = true;
  sprite.userData.ficha = ficha;
  sprite.userData.escrever = (texto) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'white';
    ctx.font = '60px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(texto, 256, 140, 500); // texto comprido encolhe para caber, em vez de cortar nas pontas
    texture.needsUpdate = true;
  };
  sprite.userData.escrever(NOME_PT[text] || text);
  return sprite;
}

function escreverRotulos(scene, objects) {
  scene.traverse((no) => {
    const { ficha, escrever } = no.userData;
    if (!ficha) return;
    const registro = findBySceneKey(objects, ficha.chave);
    const modulo = registro?.customFields?.moduleName;
    // Módulo que ainda é do modelo inicial aparece na cena com a mesma marca da ficha
    const texto = ficha.modulo ? modulo && `${modulo}${registro.customFields.exemplo ? ' (exemplo)' : ''}` : registro?.name;
    escrever(texto || NOME_PT[ficha.chave] || ficha.chave);
  });
}

function createStaticConstellations(scene) {
  const skyMat = new THREE.LineBasicMaterial({
    color: 0xaaaacc, transparent: true, opacity: 0.06, depthWrite: false, linewidth: 1
  });
  const R = 2800;
  const toVec = (ra, dec) => {
    const phi = (90 - dec) * Math.PI / 180;
    const theta = ra * Math.PI / 180;
    return new THREE.Vector3(
      R * Math.sin(phi) * Math.cos(theta),
      R * Math.cos(phi),
      R * Math.sin(phi) * Math.sin(theta)
    );
  };
  const constellations = [
    [[80, 7], [82, 2], [84, 7], [82, 12], [80, 7], [82, 2], [83, -4], [82, -8]],
    [[5, 59], [12, 62], [18, 58], [25, 62], [32, 58]],
    [[160, 62], [165, 58], [175, 56], [185, 58], [192, 55], [198, 50], [188, 48]],
    [[190, -58], [195, -63], [200, -58], [195, -53], [190, -58]],
    [[245, -25], [248, -28], [252, -32], [255, -36], [258, -38], [262, -35], [265, -32]],
    [[150, 20], [155, 24], [162, 20], [168, 24], [175, 20], [168, 14], [162, 10], [150, 20]]
  ];
  constellations.forEach(pts => {
    const vectors = pts.map(p => toVec(p[0], p[1]));
    const geometry = new THREE.BufferGeometry().setFromPoints(vectors);
    const line = new THREE.Line(geometry, skyMat);
    line.renderOrder = -3;
    scene.add(line);
  });
}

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

// Estilo dos satélites artificiais: "compact" (cubo + painéis discretos) — não é mais Jason-2
const SATELLITE_STYLE = 'compact'; // 'compact' = estilo moderno; mantido código legado comentado se precisar Jason-2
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

  if (SATELLITE_STYLE === 'compact') {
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
  } else {
    // Fallback estilo legado (Jason-2-like) — mantido para compatibilidade
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 1.1, 32), bodyMat);
    body.rotation.x = Math.PI / 2;
    group.add(body);
    const dish = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.55, 32, 1, true), accentMat);
    dish.rotation.x = Math.PI / 2;
    dish.position.z = 0.8;
    group.add(dish);
    const panelGeo = new THREE.BoxGeometry(1.6, 0.05, 0.8);
    const pl = new THREE.Mesh(panelGeo, panelMat);
    pl.position.set(-1.25, 0, 0);
    const pr = new THREE.Mesh(panelGeo, panelMat);
    pr.position.set(1.25, 0, 0);
    group.add(pl, pr);
  }

  const scale = (0.6 + cfg.size) * SATELLITE_SCALE_FACTOR;
  group.scale.setScalar(scale);
  group.rotation.y = Math.random() * Math.PI * 2;

  return group;
}

// Luzes das cidades (emissão) só no lado sem Sol. O Sol fica na origem do mundo.
function luzesSoDeNoite(material) {
  material.emissiveIntensity = 1.5;
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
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
  planet.castShadow = true; planet.receiveShadow = true;

  R.angles[name] = Math.random() * Math.PI * 2;
  planet.position.x = Math.cos(R.angles[name]) * cfg.orbit;
  planet.position.z = Math.sin(R.angles[name]) * cfg.orbit;

  const group = new THREE.Group();
  group.name = `${name}Group`;
  group.add(planet);
  R.planets[name] = planet;

  // Label above planet
  const label = createLabel(name, { chave: name });
  label.position.y = cfg.size + 1.2;
  planet.add(label);

  // O anel fica filho do planeta, que gira no próprio eixo: a ordem YXZ deixa a animação desfazer esse giro
  // e a inclinação do anel fica parada no espaço
  const prenderAnel = (anel, inclinacao) => {
    anel.rotation.order = 'YXZ';
    anel.rotation.x = inclinacao;
    anel.receiveShadow = true;
    anel.material.depthWrite = false;
    planet.add(anel);
    planet.userData.extensao = anel.geometry.boundingSphere.radius; // até onde o anel vai: a câmera de foco afasta para ele caber
    R.rings.push({ anel, planeta: planet });
  };

  vestirCorpo(planet, GLB_DO_CORPO[name], cfg.size, (material, cena) => {
    material.envMapIntensity = envIntensity;
    if (name === 'Earth') {
      luzesSoDeNoite(material);
      const nuvens = novaMalha(cena.getObjectByName('Terra_Nuvens'), cfg.size);
      nuvens.material.depthWrite = false;
      planet.add(nuvens);
      R.planets['EarthClouds'] = nuvens;
    }
    // Anéis nas proporções reais, com a faixa radial de transparência: Saturno (do anel D ao A) e os anéis
    // finos de Júpiter, Urano e Netuno
    const pecaDoAnel = pecaDoGlb(cena, GLB_DO_CORPO[name], '_Anel');
    if (pecaDoAnel) prenderAnel(novaMalha(pecaDoAnel, cfg.size), RING_TILT[name]);
  });

  // Atmosfera: halo fino rente ao limbo, aceso do lado do Sol — Terra azul, Vênus âmbar
  if (cfg.atmo) {
    const atmoScale = name === 'Venus' ? 1.06 : 1.08;
    const atmoMat = new THREE.ShaderMaterial({
      uniforms: {
        uAtmoColor: { value: cfg.atmoColor ? new THREE.Color(cfg.atmoColor) : new THREE.Color(0.3, 0.6, 1.0) },
        uLimbo: { value: Math.sqrt(1 - 1 / (atmoScale * atmoScale)) }
      },
      vertexShader: VERT,
      fragmentShader: ATMO_FRAG,
      transparent: true, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending
    });
    const atmo = new THREE.Mesh(new THREE.SphereGeometry(cfg.size * atmoScale, 64, 64), atmoMat);
    atmo.castShadow = false; atmo.receiveShadow = false;
    planet.add(atmo);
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
      moonMesh.receiveShadow = true; // entra na sombra do planeta, mas não projeta: lua pequena vira bloco no mapa de sombras
      if (GLB_DO_CORPO[moonCfg.name]) vestirCorpo(moonMesh, GLB_DO_CORPO[moonCfg.name], moonCfg.size);

      const label = createLabel(moonCfg.name);
      label.position.y = moonCfg.size + 0.4;
      moonMesh.add(label);

      const startAngle = (i / moons.length) * Math.PI * 2 + Math.random() * 0.5;
      moonMesh.position.set(
        Math.cos(startAngle) * moonCfg.orbit,
        0,
        Math.sin(startAngle) * moonCfg.orbit
      );

      parentPlanet.add(moonMesh);

      R.moons.push({
        mesh: moonMesh,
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
      sat.receiveShadow = true;
      vestirCorpo(sat, arquivo, raio);
    } else {
      sat = createSatelliteModel(cfg); // peças de espera até o modelo chegar
      if (cfg.style === 'jason2') {
        trocarPorModelo(sat, 'jason2', 1.5, clique)
          .then((modelo) => modelo.traverse((no) => {
            if (no.isMesh) no.material.envMapIntensity = 1.4;
          }))
          .catch((erro) => console.warn('[Jason-2] modelo não carregou:', erro?.message || erro));
      }
    }
    sat.name = cfg.name;
    sat.position.set(Math.cos(a) * satOrbit, 0, Math.sin(a) * satOrbit);
    sat.rotation.y = Math.random() * Math.PI * 2;
    sat.traverse((child) => {
      if (child.isMesh) child.userData = { ...clique };
    });

    // O rótulo do satélite mostra o módulo que ele representa
    const label = createLabel(cfg.name, { chave: cfg.name, modulo: true });
    label.position.y = arquivo ? raio + 0.5 : 0.5 + cfg.size * 2.5;
    sat.add(label);

    scene.add(sat);
    R.satellites.push({ mesh: sat, angle: a, orbitRadius: satOrbit, raio: arquivo ? raio : 0.75 }); // o Jason-2 mede 1,5
  });
}

function createAsteroids(scene, R) {
  const count = 3000, inner = ASTEROID_BELT_INNER, outer = ASTEROID_BELT_OUTER, beltH = 2;
  const mesh = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({
      color: 0xa89078,
      roughness: 0.75,
      metalness: 0.08,
      flatShading: true,
      envMapIntensity: 0.4
    }),
    count
  );
  mesh.name = 'AsteroidBelt'; mesh.receiveShadow = true; // sem sombra projetada: no mapa de sombras cada pedra virava um bloco escuro nos planetas de fora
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
        // Sem sombra projetada: colada no Sol, a sombra da sonda abria até cobrir a Terra inteira
        c.receiveShadow = true;
        c.userData = { clickable: true, name: 'Parker Solar Probe' };
      }
    });
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);
    const scale = 0.25 / maxDim;
    model.scale.setScalar(scale);
    group.add(model);
  };
  // Cópia local otimizada do modelo da NASA; se faltar, busca o original no repositório da NASA
  carregarGlb('parker')
    .then((cena) => montar(cena.clone(true)))
    .catch(() => new GLTFLoader().load(PARKER_SOLAR_PROBE_GLB, (gltf) => montar(gltf.scene), undefined, () => {}));

  solarGroup.add(group);
  R.parkerGroup = group;
}

// ==================== COMPONENT ====================
export default function SolarSystemPhotorealistic() {
  const containerRef = useRef(null);
  const refs = useRef({
    scene: null, renderer: null, camera: null, controls: null, composer: null,
    clock: new THREE.Clock(), planets: {}, satellites: [], moons: [], sunLayers: {},
    angles: {}, frameId: null, sunMat: null, rings: [], elapsed: 0,
    auroras: [], foco: null, solarGroup: null, outlinePass: null,
    userInteracting: false, initialZoomDone: false,
    auroraPanelShown: false, aurora7: null,
    auroraEngineGlow: null, auroraEngineHalo: null, auroraTrail: [], auroraFallbackBody: null
  });

  const { objects, setSelectedObject, setAuroraPanelOpen, setSceneReady, timeSpeed, isPaused, viewMode, showOrbits, showLabels, showCrossSectionSun, cameraPreset, cameraPresetRequest, focoPedido, infoPopupOpen } = useSolarSystemStore();
  // Pedido de foco já atendido: a cena é montada de novo quando os dados são recarregados e não repete o último
  const focoAtendido = useRef(focoPedido?.n || 0);
  const [semWebGL, setSemWebGL] = useState(false);
  refs.current.latestObjects = objects;
  refs.current.latestSetSelectedObject = setSelectedObject;
  refs.current.latestSetAuroraPanelOpen = setAuroraPanelOpen;
  refs.current.latestIsPaused = isPaused;

  // ===== INIT SCENE =====
  useEffect(() => {
    if (!containerRef.current) return;
    const R = refs.current;
    // Reset mutable refs for re-init
    R.planets = {}; R.satellites = []; R.moons = []; R.rings = []; R.sunLayers = {}; R.angles = {}; R.elapsed = 0; R.auroras = [];
    R.foco = null; R.solarGroup = null; R.dustLayer = null; R.outlinePass = null; R.userInteracting = false; R.initialZoomDone = false;
    R.parkerGroup = null; R.parkerAngle = 0;
    R.aurora7 = null; R.aurora7Pivo = null; R.auroraPanelShown = false;
    R.auroraEngineGlow = null; R.auroraEngineHalo = null; R.auroraTrail = []; R.auroraFallbackBody = null;
    R.comets = null;
    const container = containerRef.current;
    const w = container.clientWidth, h = container.clientHeight;

    // Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);
    scene.environment = buildRealisticEnvMap();
    R.scene = scene;
    const solarGroup = new THREE.Group();
    solarGroup.name = 'SolarSystemRoot';
    scene.add(solarGroup);
    R.solarGroup = solarGroup;

    // Camera — lente mais "cinematográfica": FOV menor, profundidade mais comprimida
    const camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 2000);
    camera.position.set(0, 60, 140).multiplyScalar(recuoParaTelaEmPe(camera.aspect, 152));
    R.camera = camera;

    // Renderer - NASA-grade constraints; alpha: false = fundo opaco preto (evita branco no Produção)
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true, powerPreference: 'high-performance',
        logarithmicDepthBuffer: true, stencil: false,
        alpha: false
      });
    } catch (erro) {
      // Sem WebGL (navegador antigo, aceleração desligada): o erro derrubava a página inteira.
      // Fica o aviso no lugar da cena; a lista e as fichas continuam funcionando.
      R.scene = null; R.camera = null;
      setSemWebGL(true);
      setSceneReady(true);
      return undefined;
    }
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.65; // Reduzir exposição global para evitar estouro de luz
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.physicallyCorrectLights = true;
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.style.pointerEvents = 'auto';
    renderer.domElement.style.backgroundColor = '#000000';
    renderer.domElement.style.background = '#000000';
    container.appendChild(renderer.domElement);
    R.renderer = renderer;

    // Luz do Sol sem queda com a distância: Mercúrio não estoura e Netuno não some, como numa foto bem exposta de cada um
    const sunLight = new THREE.PointLight(0xFFF4E0, 4.5, 0, 0);
    sunLight.position.set(0, 0, 0);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 0.5;
    sunLight.shadow.camera.far = 500;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.radius = 4;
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
    composer.addPass(new RenderPass(scene, camera));
    const outlinePass = new OutlinePass(new THREE.Vector2(w, h), scene, camera);
    outlinePass.edgeStrength = 2.0;
    outlinePass.edgeGlow = 0.2;
    outlinePass.edgeThickness = 1.0;
    outlinePass.visibleEdgeColor.set('#FFFFFF');
    outlinePass.hiddenEdgeColor.set('#FFFFFF');
    composer.addPass(outlinePass);
    // Bloom — preset NASA Eyes: só o Sol brilha (threshold alto)
    // Bloom — Reduzido para não ofuscar planetas, threshold alto para focar no Sol
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.28, 0.5, 0.88);
    composer.addPass(bloomPass);
    composer.addPass(new SMAAPass(w * pr, h * pr));

    // Vignette + color grading suave (look cyan/laranja em S-curve)
    const filmShader = {
      uniforms: {
        tDiffuse: { value: null },
        uVignetteStrength: { value: 0.35 },
        uVignetteFeather: { value: 0.8 },
        uLift: { value: new THREE.Vector3(0.02, 0.03, 0.04) },
        uGamma: { value: 0.95 },
        uGain: { value: new THREE.Vector3(1.08, 1.0, 0.96) } // ligeiro teal nas sombras, laranja nos highlights
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float uVignetteStrength;
        uniform float uVignetteFeather;
        uniform vec3 uLift;
        uniform float uGamma;
        uniform vec3 uGain;
        varying vec2 vUv;
        void main() {
          vec4 c = texture2D(tDiffuse, vUv);
          // Vignette radial
          vec2 center = vec2(0.5, 0.5);
          float d = distance(vUv, center);
          float vig = smoothstep(1.0 - uVignetteFeather, 1.0, d);
          float vigFactor = mix(1.0, 1.0 - uVignetteStrength, vig);
          // Lift-Gamma-Gain simples
          vec3 col = c.rgb;
          col = max(col + uLift, 0.0);
          col = pow(col, vec3(uGamma));
          col *= uGain;
          col *= vigFactor;
          gl_FragColor = vec4(col, c.a);
        }
      `
    };
    const filmPass = new ShaderPass(filmShader);
    composer.addPass(filmPass);

    composer.addPass(new OutputPass());
    R.composer = composer;
    R.outlinePass = outlinePass;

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

    // Fundo: 4 camadas (8K star map + nebulae + star particles + Via Láctea leve)
    R.dustLayer = createSkyboxLayers(scene, loader);
    createStaticConstellations(scene);

    // Build scene — satellites FIRST, then planets
    createSun(solarGroup, loader, R);
    createSatellites(solarGroup, R);
    Object.entries(PLANETS).forEach(([name, cfg]) => createPlanet(solarGroup, name, cfg, R));
    createAsteroids(solarGroup, R);
    createNaturalMoons(R);
    createParkerSolarProbe(solarGroup, R);
    // Fora do bloco da Aurora para a desmontagem encerrar os workers do Draco
    let disposed = false;
    const a7DracoLoader = new DRACOLoader();
    a7DracoLoader.setDecoderPath(`${process.env.PUBLIC_URL || ''}/draco/`); // cópia local do decodificador que vem com o three
    // ===== AURORA 7 — visual final (sem marcadores de debug) =====
    {
      const earthMesh = R.planets['Earth'];
      if (!earthMesh) return;

      const a7Group = new THREE.Group();
      a7Group.name = 'Aurora7';
      a7Group.userData = { clickable: true, name: 'Aurora 7' };
      const a7Label = createLabel('Aurora 7');
      a7Label.position.y = 1.4;
      a7Group.add(a7Label);
      const a7Light = new THREE.PointLight(0xffffff, 1.5, 8);
      a7Group.add(a7Light);

      // Fallback discreto (só aparece se o GLB falhar)
      const fallbackBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.35, 0.16, 0.9),
        new THREE.MeshStandardMaterial({
          color: 0x9da9b5,
          metalness: 0.72,
          roughness: 0.32,
          emissive: new THREE.Color(0x111111),
          emissiveIntensity: 0.08
        })
      );
      a7Group.add(fallbackBody);
      R.auroraFallbackBody = fallbackBody;

      // Intencionalmente sem glow/trilha laranja para manter a cena limpa.
      R.auroraEngineGlow = null;
      R.auroraEngineHalo = null;
      R.auroraTrail = [];

      // Órbita local em torno da Terra (abaixo da órbita visual da Lua)
      const a7Angle = 2.5;
      const a7Orbit = 3.8;
      const a7YOffset = -0.6;
      a7Group.position.set(Math.cos(a7Angle) * a7Orbit, a7YOffset, Math.sin(a7Angle) * a7Orbit);
      earthMesh.add(a7Group);

      R.aurora7 = a7Group;
      if (!R.moons) R.moons = [];
      R.moons.push({ mesh: a7Group, angle: a7Angle, orbitRadius: a7Orbit, yOffset: a7YOffset, bobAmp: 0.08, speed: 0.25 });

      // Carrega modelo GLB da Aurora (visual original)
      const a7Loader = new GLTFLoader();
      a7Loader.setDRACOLoader(a7DracoLoader);
      
      // Fallback chain: aurora.glb (local) → Aurora_7.glb (local) → NASA GitHub
      const loadAurora7 = (urls, index = 0) => {
        if (index >= urls.length) {
          console.warn('Aurora 7 não carregou de nenhuma URL');
          return;
        }
        
        console.log(`[Aurora 7] Tentando carregar de: ${urls[index]}`);
        
        a7Loader.load(
          urls[index],
          (gltf) => {
            // Carga que terminou depois da desmontagem: workers criados depois do dispose também saem
            if (disposed) { a7DracoLoader.dispose(); return; }
            const model = gltf.scene;
            let meshCount = 0;
            model.traverse(n => { if (n.isMesh) meshCount++; });
            if (meshCount === 0) {
              console.warn(`[Aurora 7] Arquivo de ${urls[index]} não contém meshes, tentando próxima URL`);
              loadAurora7(urls, index + 1);
              return;
            }

            const b = new THREE.Box3().setFromObject(model);
            const md = Math.max(...b.getSize(new THREE.Vector3()).toArray()) || 1;
            model.position.sub(b.getCenter(new THREE.Vector3()));
            model.scale.setScalar(1.0 / md);
            // A centralização acima vem antes da escala, então a cápsula é desenhada fora do centro do grupo
            // (uns 4,9 abaixo do rótulo). A posição na cena fica como sempre foi; o pivô marca onde a cápsula
            // está de fato, que é para onde a câmera de foco olha.
            const pivo = new THREE.Group();
            pivo.position.copy(b.getCenter(new THREE.Vector3())).multiplyScalar(1 / md - 1);
            model.position.sub(pivo.position);
            pivo.add(model);
            R.aurora7Pivo = pivo;

            model.traverse(n => {
              if (!n.isMesh) return;
              n.userData = { clickable: true, name: 'Aurora 7', moduleName: 'Nave B4 ERD-FX' };
              n.castShadow = true;
              n.receiveShadow = true;
              const mats = Array.isArray(n.material) ? n.material : [n.material];
              mats.forEach((mat, i) => {
                if (!mat) return;
                if (mat.isMeshStandardMaterial) {
                  mat.emissiveIntensity = Math.max(mat.emissiveIntensity || 0, 0.15);
                  mat.needsUpdate = true;
                  return;
                }
                const converted = new THREE.MeshStandardMaterial({
                  map: mat.map || null,
                  color: mat.map ? 0xffffff : 0xd8dde0,
                  metalness: 0.65,
                  roughness: 0.28,
                  emissive: new THREE.Color(0x141414),
                  emissiveIntensity: 0.12
                });
                if (Array.isArray(n.material)) n.material[i] = converted; else n.material = converted;
              });
            });

            a7Group.add(pivo);
            if (R.auroraFallbackBody) R.auroraFallbackBody.visible = false;
            console.log(`[Aurora 7] ✓ Carregada com sucesso de: ${urls[index]}`);
          },
          undefined,
          (err) => {
            if (disposed) { a7DracoLoader.dispose(); return; }
            console.warn(`[Aurora 7] Falha ao carregar de ${urls[index]}:`, err.message || err);
            loadAurora7(urls, index + 1);
          }
        );
      };
      
      // URLs em ordem de prioridade:
      // 1. aurora.glb (arquivo que existe no Git e no Vercel)
      // 2. Aurora_7.glb (caso seja adicionado no futuro)
      // 3. Modelo NASA (GitHub)
      const aurora7Urls = [
        AURORA_7_GLB_ALT,      // /models/aurora.glb
        AURORA_7_GLB_LOCAL,    // /models/Aurora_7.glb
        ATLAS_7_AURORA_7_GLB   // NASA GitHub
      ];
      loadAurora7(aurora7Urls);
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
      const satelite = R.satellites.find((sat) => sat.mesh.name === chave);
      if (satelite) return { objeto: satelite.mesh, raio: satelite.raio };
      if (chave === 'Aurora 7' && R.aurora7) return { objeto: R.aurora7Pivo || R.aurora7, raio: 0.5 };
      if (chave === 'Parker Solar Probe' && R.parkerGroup) return { objeto: R.parkerGroup, raio: 0.125 };
      return null;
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

    let intersected = null;
    const apontar = (e) => {
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      ray.setFromCamera(mouse, camera);
      intersected = ray.intersectObjects(scene.children, true).find((hit) => hit.object.userData?.clickable)?.object || null;
    };

    // Soltar o botão depois de girar a cena também dispara "click": só conta o clique que não arrastou
    let apertouEm = null;
    const onPointerDown = (e) => { apertouEm = { x: e.clientX, y: e.clientY }; };
    const onClick = (e) => {
      if (apertouEm && Math.hypot(e.clientX - apertouEm.x, e.clientY - apertouEm.y) > 6) return;
      apontar(e); // no toque não há movimento do mouse antes do clique
      if (!intersected) {
        foco.soltar();
        return;
      }
      const obj = findBySceneKey(R.latestObjects || [], intersected.userData.name);
      if (obj && R.latestSetSelectedObject) R.latestSetSelectedObject(obj);
      focar(alvoDaMalha(intersected));
    };
    const onMove = (e) => {
      apontar(e);
      if (R.outlinePass) {
        R.outlinePass.selectedObjects = intersected ? [intersected] : [];
      }
      renderer.domElement.style.cursor = intersected ? 'pointer' : 'grab';
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        foco.soltar();
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('click', onClick);
    renderer.domElement.addEventListener('mousemove', onMove);
    window.addEventListener('keydown', onKeyDown);
    renderer.domElement.style.cursor = 'grab';

    // Resize: observa o contêiner, porque abrir e fechar a lateral muda a largura sem evento de janela
    let lastW = w, lastH = h;
    const onResize = () => {
      const nw = container.clientWidth, nh = container.clientHeight;
      if (!nw || !nh || (nw === lastW && nh === lastH)) return;
      lastW = nw; lastH = nh;
      camera.aspect = nw / nh; camera.updateProjectionMatrix();
      renderer.setSize(nw, nh); composer.setSize(nw, nh);
      renderer.setClearColor(0x000000, 1);
      renderer.domElement.style.backgroundColor = '#000000';
      R.enquadrar();
    };
    const resizeObserver = new ResizeObserver(onResize);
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

    // Render loop
    let firstFrameFired = false;
    const animate = () => {
      R.frameId = requestAnimationFrame(animate);
      const delta = R.clock.getDelta();
      R.elapsed += delta;
      if (!firstFrameFired) {
        firstFrameFired = true;
        setSceneReady(true);
      }
      // A rotação do grupo move os planetas na tela: para junto com a pausa
      if (R.solarGroup && !R.latestIsPaused) {
        R.solarGroup.rotation.y += delta * GLOBAL_ROTATION_SPEED;
      }
      foco.atualizar(agora()); // depois do giro do grupo: a câmera acompanha o corpo onde ele será desenhado neste quadro
      desviarImagem(delta);
      controls.update();
      if (R.dustLayer) {
        R.dustLayer.rotation.y += delta * 0.002;
        R.dustLayer.rotation.x += delta * 0.0006;
      }
      if (R.sunMat) R.sunMat.uniforms.uTime.value = R.elapsed;
      posicionarHalo(R, camera);
      if (R.auroras?.length) {
        updateAuroras(R.auroras, delta);
        // Aurora boreal na Terra: visível 60s a cada 7 minutos (420s)
        const auroraCycle = 420;
        const auroraVisibleDuration = 60;
        R.auroras.forEach((a) => {
          if (a.name === 'EarthAurora') {
            const t = R.elapsed % auroraCycle;
            a.visible = t < auroraVisibleDuration;
          }
        });
      }
      if (R.sunLayers.photosphere) R.sunLayers.photosphere.rotation.y += 0.001;
      // Logo + ERD-FX: breathing (pulsação suave) 0.85 + 0.15*sin(elapsed*0.8)
      const logoPulse = 0.85 + 0.15 * Math.sin(R.elapsed * 0.8);
      if (R.sunLayers.logoPlane) R.sunLayers.logoPlane.material.opacity = logoPulse;
      if (R.sunLayers.fxSprite) R.sunLayers.fxSprite.material.opacity = logoPulse;
      // Hover: desabilitado para não travar navegação do usuário

      pushCameraOutOfBodies();
      // Garantir fundo preto a cada frame (evita branco no Produção/cache)
      renderer.setClearColor(0x000000, 1);
      if (scene.background) scene.background.setHex(0x000000);
      composer.render();
    };
    animate();

    return () => {
      disposed = true;
      resizeObserver.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('end', onControlEnd);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('click', onClick);
      renderer.domElement.removeEventListener('mousemove', onMove);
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
      a7DracoLoader.dispose();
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
    let lastTime = performance.now(), animId;
    const update = () => {
      animId = requestAnimationFrame(update);
      if (isPaused) return;
      const now = performance.now();
      
      const dt = (now - lastTime) / 1000;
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
          m.angle += m.speed * timeSpeed * dt;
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
      // Aurora "emergent": glow pulsante + trail de fogo
      if (R.auroraEngineGlow) {
        const t = performance.now() * 0.001;
        const pulse = 0.5 + 0.5 * Math.sin(t * 12);
        R.auroraEngineGlow.scale.setScalar(0.9 + pulse * 0.9);
        if (R.auroraEngineGlow.material) R.auroraEngineGlow.material.opacity = 0.55 + pulse * 0.45;
        if (R.auroraEngineHalo) {
          R.auroraEngineHalo.scale.setScalar(1.0 + pulse * 1.6);
          R.auroraEngineHalo.material.opacity = 0.12 + pulse * 0.22;
        }
        if (R.auroraTrail && R.auroraTrail.length) {
          R.auroraTrail.forEach((p, i) => {
            const ph = t * 15 - i * 0.55;
            const flick = Math.max(0, Math.sin(ph));
            p.material.opacity = 0.05 + flick * 0.55;
            p.scale.setScalar(0.55 + flick * 0.95);
            p.position.x = (Math.sin(ph * 0.7) * 0.08) * (1 + i * 0.02);
            p.position.y = (Math.cos(ph * 0.8) * 0.06) * (1 + i * 0.02);
            p.position.z = -0.9 - i * 0.22 - flick * 0.18;
          });
        }
      }
      if (R.parkerGroup) {
        R.parkerAngle += PARKER_SPEED * timeSpeed * dt;
        R.parkerGroup.position.x = Math.cos(R.parkerAngle) * PARKER_ORBIT_RADIUS;
        R.parkerGroup.position.z = Math.sin(R.parkerAngle) * PARKER_ORBIT_RADIUS;
        R.parkerGroup.rotation.y += 0.01 * timeSpeed * dt;
      }
      if (R.planets['AsteroidBelt']) R.planets['AsteroidBelt'].rotation.y += 0.0002 * timeSpeed * dt;
    };
    update();
    return () => cancelAnimationFrame(animId);
  }, [isPaused, timeSpeed]);

  // ===== CROSS-SECTION SUN ===== a fotosfera perde um quarto e mostra o interior feito no Blender
  useEffect(() => {
    const L = refs.current.sunLayers;
    if (!L.photosphere) return;
    L.photosphere.geometry.dispose();
    L.photosphere.geometry = showCrossSectionSun
      ? new THREE.SphereGeometry(SUN_RADIUS, 64, 64, 0, Math.PI * 1.5)
      : new THREE.SphereGeometry(SUN_RADIUS, 64, 64);
    if (L.interior) L.interior.visible = showCrossSectionSun;
    if (L.coreGroup) L.coreGroup.visible = showCrossSectionSun;
  }, [showCrossSectionSun]);

  // ===== ÓRBITAS E RÓTULOS =====
  useEffect(() => {
    const R = refs.current;
    if (!R.scene) return;
    R.scene.traverse((object) => {
      if (object.userData.isOrbit) object.visible = showOrbits;
      if (object.userData.isLabel) object.visible = showLabels;
    });
  }, [showOrbits, showLabels]);

  // Os rótulos acompanham as fichas: nome do corpo e, nos satélites, o módulo
  useEffect(() => {
    if (refs.current.scene) escreverRotulos(refs.current.scene, objects);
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
      'Overview': { pos: [0, 50, 120], target: [0, 0, 0] },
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
    const endPos = alvo.clone().addScaledVector(ateOAlvo, recuoParaTelaEmPe(R.camera.aspect, ateOAlvo.length()));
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
        <p
          role="alert"
          data-testid="aviso-sem-webgl"
          style={{ position: 'absolute', inset: 0, zIndex: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem', textAlign: 'center', color: '#B8B8B8' }}
        >
          Este navegador não conseguiu abrir a cena 3D (WebGL desligado ou sem suporte). A lista de corpos e as fichas continuam funcionando.
        </p>
      )}
      <div
        ref={containerRef}
        data-testid="solar-system-canvas"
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
