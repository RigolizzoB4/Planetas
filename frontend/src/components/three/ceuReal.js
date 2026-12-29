// O céu da viagem: 7 mil estrelas nas posições verdadeiras e a Via Láctea, tiradas do Deep Star Maps 2020 da NASA
// (tools/blender/mapas_nasa.py). Na exploração continua o céu de sempre; no fim do filme um dá lugar ao outro.
import * as THREE from 'three';
import { arquivo } from '../../lib/arquivo';
import { abrirFoto } from './texturasLeves';

const PASTA = '/textures/alta';
const LONGE = 1500; // dentro do alcance da câmera, que é 2000
const NEVOA = LONGE * 1.05; // a Via Láctea fica logo atrás das estrelas
// Ponto do mapa -> direção, visto de dentro da esfera
const direcao = (u, v, alvo) => {
  const a = (u - 0.5) * Math.PI * 2, b = (0.5 - v) * Math.PI;
  return alvo.set(Math.sin(a) * Math.cos(b), Math.sin(b), -Math.cos(a) * Math.cos(b));
};

export function criarCeuReal(cena) {
  const grupo = new THREE.Group(), giro = new THREE.Group(), p = new THREE.Vector3();
  grupo.name = 'CeuReal'; grupo.visible = false;
  giro.rotation.set(0.41, 2.1, 0.25); // a inclinação do eixo da Terra põe a Via Láctea de pé, atravessando o plano dos planetas
  grupo.add(giro); cena.add(grupo);
  const uForca = { value: 1 }, uPonto = { value: 1 };

  // Os pontos da esfera vão para onde o mapa manda, com a mesma conta das estrelas: névoa e estrelas casam
  const esfera = new THREE.SphereGeometry(NEVOA, 96, 64), uv = esfera.attributes.uv, lugar = esfera.attributes.position;
  for (let n = 0; n < uv.count; n++) {
    direcao(uv.getX(n), 1 - uv.getY(n), p).multiplyScalar(NEVOA);
    lugar.setXYZ(n, p.x, p.y, p.z);
  }
  // A névoa vem do mapa. As estrelas pequenas demais para ele, que de longe são a própria névoa, são sorteadas aqui: quanto
  // mais claro o lugar, mais delas. Do tamanho de um ponto da tela, em qualquer lente
  const leite = new THREE.Mesh(esfera, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { tMapa: { value: null }, uForca },
    vertexShader: `#include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec2 vUv;
      void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `#include <common>
      #include <logdepthbuf_pars_fragment>
      uniform sampler2D tMapa; uniform float uForca; varying vec2 vUv;
      #define ONDA(x) (1.7 * sin((x) * 311.0) + 1.1 * sin((x) * 787.0 + 1.3))
      vec4 sorte(vec2 p){ vec4 q = fract(vec4(p.xyxy) * vec4(0.1031, 0.1030, 0.0973, 0.1099)); q += dot(q, q.wzxy + 33.33); return fract((q.xxyz + q.yzzw) * q.zywx); }
      void main(){
        #include <logdepthbuf_fragment>
        vec3 nevoa = texture2D(tMapa, vUv).rgb; float claro = dot(nevoa, vec3(0.3, 0.5, 0.2));
        // Cada casa tem uma estrela. As fileiras ondulam, para a grade não aparecer; a distância até a estrela é medida no céu, e ela sai redonda
        const float LINHAS = 1500.0; float ondula = vUv.y * LINHAS + ONDA(vUv.x), linha = floor(ondula), colunas = floor(2.0 * LINHAS * sin((linha + 0.5) / LINHAS * PI));
        float naFila = vUv.x * colunas + 7.31 * linha; vec2 casa = vec2(floor(naFila), linha); vec4 s = sorte(casa);
        float u = (casa.x + 0.14 + 0.72 * s.x - 7.31 * linha) / colunas, v = (linha + 0.14 + 0.72 * s.y - ONDA(u)) / LINHAS;
        float ponto = length(vec2(dFdx(vUv.y), dFdy(vUv.y))) * LINHAS, longe = length(vec2((vUv.x - u) * 2.0 * sin(vUv.y * PI), vUv.y - v)) * LINHAS / ponto; // em pontos da tela
        float estrela = step(s.z, claro * 1.1) * (0.05 + 1.9 * pow(s.w, 9.0)) * exp(-longe * longe * 1.6) * (1.0 - smoothstep(0.30, 0.60, ponto));
        gl_FragColor = vec4((nevoa * 0.11 + estrela * mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.80, 0.60), s.x) * 0.30) * uForca, 1.0); }`
  }));
  leite.raycast = () => {}; leite.renderOrder = -10; leite.frustumCulled = false; leite.visible = false;
  giro.add(leite);
  abrirFoto(arquivo(`${PASTA}/via_lactea.webp`), true).then((t) => {
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
    leite.material.uniforms.tMapa.value = t;
    leite.visible = true; // sem o mapa, nem névoa nem estrelas sorteadas
  }).catch(() => {});

  const estrelas = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uForca, uPonto },
    vertexShader: `#include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec4 aCor; uniform float uPonto; varying vec3 vCor; varying float vTam;
      void main(){ vCor = aCor.rgb * (0.30 + 1.9 * aCor.a * aCor.a); vTam = max((1.05 + 3.1 * pow(aCor.a, 2.2)) * uPonto, 1.5);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = vTam;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `#include <common>
      #include <logdepthbuf_pars_fragment>
      uniform float uForca; varying vec3 vCor; varying float vTam;
      void main(){
        #include <logdepthbuf_fragment>
        float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vCor * uForca, exp(-d * d * 3.2) * (1.0 - smoothstep(0.8, 1.0, d))); }`
  }));
  estrelas.raycast = () => {}; estrelas.renderOrder = -9; estrelas.frustumCulled = false; estrelas.visible = false;
  giro.add(estrelas);
  // Cada estrela ocupa 8 bytes do arquivo: o lugar no mapa, em dois inteiros de 16 bits, e a cor com o brilho, em quatro de 8
  const POR_ESTRELA = 8;
  fetch(arquivo(`${PASTA}/estrelas.bin`)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status)))).then((dados) => {
    const n = Math.floor(dados.byteLength / POR_ESTRELA), v = new DataView(dados), pos = new Float32Array(n * 3), cor = new Uint8Array(n * 4);
    for (let k = 0; k < n; k++) {
      const aqui = k * POR_ESTRELA;
      direcao(v.getUint16(aqui, true) / 65535, v.getUint16(aqui + 2, true) / 65535, p).multiplyScalar(LONGE).toArray(pos, k * 3);
      for (let c = 0; c < 4; c++) cor[k * 4 + c] = v.getUint8(aqui + 4 + c);
    }
    estrelas.geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3)).setAttribute('aCor', new THREE.BufferAttribute(cor, 4, true));
    estrelas.visible = true;
  }).catch((erro) => console.warn('[céu] as estrelas não chegaram:', erro?.message || erro));

  let apagado = false;
  return {
    apagar(sim) { apagado = sim; }, // num mundo (./mundos), o céu é outro
    virar(angulo) { grupo.rotation.y = angulo; }, // em volta do eixo dos planetas, para um plano escuro ter a Via Láctea atrás
    // forca: 1 na viagem, 0 na exploração
    atualizar(camera, forca, altura) {
      grupo.visible = forca > 0.01 && !apagado;
      grupo.position.copy(camera.position); // o céu não tem fundo: nunca se chega perto dele
      uForca.value = forca; uPonto.value = Math.max(altura / 1080, 0.7);
    }
  };
}
