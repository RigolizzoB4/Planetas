// O Sudeste à noite, visto do espaço: luzes de verdade (Black Marble 2016, 500 m por ponto) sobre o globo, e a luz da
// história, que sai da fábrica no começo do filme e volta para ela, em ouro, quando o fundo paga. A fábrica é um exemplo:
// fica num ponto qualquer do interior paulista.
import * as THREE from 'three';
import { arquivo } from '../../../lib/arquivo';
import { abrirFoto } from '../texturasLeves';
import { FABRICA, falha } from './planos';
import { brilho, criarFita } from './brilho';
import { SUDESTE as MAPA, cidadeEmAlta } from '../perto';

const { smoothstep, degToRad, lerp, clamp } = THREE.MathUtils;
// Ponto do globo no referencial da malha da Terra (longitude 0 = +x, crescendo para o -z)
export const noGlobo = (lon, lat, raio) => { const a = degToRad(lon), b = degToRad(lat); return new THREE.Vector3(Math.cos(b) * Math.cos(a), Math.sin(b), -Math.cos(b) * Math.sin(a)).multiplyScalar(raio); };

export function criarCidade() {
  const grupo = new THREE.Group();
  grupo.visible = false;
  const LADO = 48, g = new THREE.PlaneGeometry(1, 1, LADO, LADO), uv = g.attributes.uv, p = g.attributes.position;
  for (let n = 0; n < uv.count; n++) { const q = noGlobo(lerp(MAPA.oeste, MAPA.leste, uv.getX(n)), lerp(MAPA.sul, MAPA.norte, uv.getY(n)), 1.0025); p.setXYZ(n, q.x, q.y, q.z); }
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { tLuzes: { value: null }, uForca: { value: 1 } },
    vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);\n#include <logdepthbuf_vertex>\n}',
    fragmentShader: `#include <common>
      #include <logdepthbuf_pars_fragment>
      uniform sampler2D tLuzes; uniform float uForca; varying vec2 vUv;
      void main(){
        #include <logdepthbuf_fragment>
        vec3 c = texture2D(tLuzes, vUv).rgb; float cidade = max(c.r - c.b * 0.55, 0.0);
        vec2 d = min(vUv, 1.0 - vUv); float borda = smoothstep(0.02, 0.04, min(d.x, d.y)); // na borda do recorte, troca de lugar com as luzes do globo
        vec3 luz = c * c * vec3(1.0, 0.80, 0.52) * 2.6 + cidade * vec3(1.0, 0.70, 0.34) * 1.2 + c * vec3(0.10, 0.12, 0.22);
        gl_FragColor = vec4(luz * borda * uForca, 1.0); }`
  });
  const malha = new THREE.Mesh(g, material);
  malha.raycast = () => {}; malha.renderOrder = 2; grupo.add(malha);
  // Na subida, são três: a maior, a menor e a falsa. O dinheiro desce numa só
  const lugar = noGlobo(...FABRICA, 1.004), normal = lugar.clone().normalize(), PASSOS = 40;
  const luzes = [0, 1, 2].map(() => {
    const halo = brilho(0xffffff, 1), miolo = brilho(0xffffff, 1), cauda = criarFita(PASSOS), rastro = Array.from({ length: PASSOS }, () => new THREE.Vector3());
    [halo, miolo].forEach((s) => { s.material.depthTest = false; s.renderOrder = 5; grupo.add(s); });
    cauda.malha.renderOrder = 4; grupo.add(cauda.malha);
    return { halo, miolo, cauda, rastro };
  });
  // O caminho entre a fábrica (0) e um ponto logo acima da câmera (1): sai reto do chão e passa por cima de quem olha
  const alto = new THREE.Vector3(), q = new THREE.Vector3(), olho = new THREE.Vector3();
  const aoLado = new THREE.Vector3(0, 1, 0).cross(normal).normalize(); // as outras duas abrem para os lados
  const caminho = (u, n = 0) => q.copy(lugar).lerp(alto, u ** 1.5).addScaledVector(normal, 0.10 * Math.sin(Math.PI * Math.min(u, 1))).addScaledVector(aoLado, [0, -0.0085, 0.0085][n] * (1 + 2.2 * u));

  const pronta = abrirFoto(arquivo('/textures/alta/sudeste_noite.webp'), true)
    .then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; material.uniforms.tLuzes.value = t; })
    .catch((erro) => console.warn('[viagem] as luzes da cidade não carregaram:', erro?.message || erro));
  return {
    grupo, pronta,
    // terra: a malha do globo, ou null fora destas cenas. sobe: quando a luz sai da fábrica; desce: [começo, fim] da queda, já em ouro,
    // que o corte interrompe perto do chão.
    atualizar(terra, { t, sobe, desce, camera } = {}) {
      grupo.visible = Boolean(terra && material.uniforms.tLuzes.value); cidadeEmAlta.value = Number(grupo.visible);
      if (!grupo.visible) return;
      if (grupo.parent !== terra) terra.add(grupo);
      terra.updateWorldMatrix(true, false);
      const cima = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion), frente = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      terra.worldToLocal(alto.copy(camera.position).addScaledVector(cima, 0.115).addScaledVector(frente, 0.10));
      const subindo = sobe !== undefined; olho.copy(camera.position); terra.worldToLocal(olho);
      material.uniforms.uForca.value = subindo ? 0.55 : 0.62;
      luzes.forEach(({ halo, miolo, cauda, rastro }, n) => {
        const some = n && !subindo; [halo, miolo, cauda.malha].forEach((x) => { x.visible = !some; });
        if (some) return;
        const u = subindo ? smoothstep(t, sobe + n * 0.22, sobe + n * 0.22 + 2.5) : lerp(0.38, 0.03, clamp((t - desce[0]) / (desce[1] - desce[0]), 0, 1) ** 0.85), respira = 1 + 0.10 * Math.sin(t * 2.6 + n * 2), porte = n ? 0.64 : 1;
        const onde = caminho(u, n).clone(), longe = grupo.localToWorld(onde.clone()).distanceTo(camera.position), aqui = (u < 0.995 ? 1 : 0) * (n === 2 && subindo ? falha(t, sobe + 0.80, sobe + 1.04) : 1);
        [halo, miolo].forEach((s) => s.position.copy(onde));
        halo.scale.setScalar(longe * 0.20 * respira * porte); miolo.scale.setScalar(longe * 0.052 * porte);
        if (subindo) { halo.material.color.setRGB(0.92, 0.90, 0.86).multiplyScalar(0.75 * aqui); miolo.material.color.setRGB(2.4, 2.35, 2.25).multiplyScalar(aqui); } else { halo.material.color.setRGB(1, 0.60, 0.17).multiplyScalar(1.25 * aqui); miolo.material.color.setRGB(3.0, 2.2, 1.0).multiplyScalar(aqui); }
        // a cauda fica do lado de onde a luz veio
        rastro.forEach((r, k) => r.copy(caminho(clamp(u + (subindo ? -0.24 : 0.24) * (k / PASSOS), 0, 1), n)));
        cauda.atualizar(rastro, olho, 0.012 * porte);
        if (subindo) cauda.cor.setRGB(0.92, 0.90, 0.86).multiplyScalar(1.1 * smoothstep(u, 0, 0.15) * aqui); else cauda.cor.setRGB(2.2, 1.35, 0.42).multiplyScalar(aqui);
      });
    },
    descartar() { grupo.removeFromParent(); material.uniforms.tLuzes.value?.dispose(); g.dispose(); material.dispose(); luzes.forEach(({ halo, miolo, cauda }) => { cauda.descartar(); halo.material.dispose(); miolo.material.dispose(); }); }
  };
}
