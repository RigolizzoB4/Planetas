// O contraplano da cabine: o comandante na cadeira, visto do lado de fora do vidro, com o que ele vê refletido no visor.
// O traje é o mesmo da chegada; aqui ele recebe só a luz da carga, no painel, e a do astro que está na janela.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils';
import { BERCO } from './planos';
import { segurarBrilho } from '../acabamento';
import { batidaDoAlerta } from './brilho';

// O que o astro da janela joga nele e no fundo: a força e a cor da luz, e quanto da pintura de trás aparece
const DA_JANELA = {
  Sun: { forca: 1.5, cor: [1, 0.55, 0.24], fundo: [0.62, 0.62, 0.62] },
  Uranus: { forca: 0.95, cor: [0.50, 0.90, 1], fundo: [0.20, 0.27, 0.30] },
  Pluto: { forca: 0.65, cor: [0.95, 0.80, 0.70], fundo: [0.30, 0.25, 0.19] },
  Moon: { forca: 1.0, cor: [0.92, 0.96, 1], fundo: [0.30, 0.28, 0.25] },
  Mars: { forca: 1.1, cor: [1, 0.56, 0.36], fundo: [0.40, 0.25, 0.17] }
};
const BRANCA = new THREE.Color(0xfff2e0), DOURADA = new THREE.Color(0xffa93a), RUBRA = new THREE.Color(0xff2412); // a luz da carga: a receber, já em dinheiro e atrasada

const NO_ALERTA = new THREE.Color(0.62, 0.05, 0.03); // o corredor, com a cabine em vermelho
// O visor é um espelho: além da foto do que há na frente dele, só as luzes da história brilham ali, cada uma no lugar dela. A do astro, que não tem forma, pareceria mais uma
const NO_VISOR = ['#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('( NUM_DIR_LIGHTS > 0 )', '( NUM_DIR_LIGHTS > 99 )')
  .replace('pointLight = pointLights[ i ];', 'pointLight = pointLights[ i ];\n if ( UNROLLED_LOOP_INDEX == 0 ) { pointLight.position = ( viewMatrix * vec4( uBerco, 1.0 ) ).xyz; pointLight.color *= uNoVisor; }')];
const NO_BERCO = new THREE.Vector3(0, 0.06, 0.06).add(BERCO), PERTO_DELE = -0.52, FORCA = 1.05; // onde a luz da carga está e, para iluminar o traje, até onde ela vem, no rumo em que a câmera a vê: assim o braço ao lado dela, na tela, é o mais claro

// atras: a cabine fora de foco atrás dele, já pintada (tools/viagem/fundo_do_piloto.py)
export function criarPiloto(modelo, medida, atras) {
  const grupo = new THREE.Group(), copia = modelo.clone(true), visores = [], panos = [], fotos = {};
  const alto = medida.getSize(new THREE.Vector3()).y, escala = 1.9 / alto; // na cabine, ele mede 1,9 de altura
  const noVisor = { value: 1 };
  let gerador = null;
  grupo.add(copia); grupo.scale.setScalar(escala); grupo.rotation.y = Math.PI; grupo.visible = false;
  grupo.position.set(0, -0.035 - 0.76 * escala * (alto / 1.9355), 0.05); // o capacete na altura dos olhos de quem estava na cadeira
  copia.traverse((no) => {
    no.layers.set(0);
    if (!no.isMesh) return;
    if (no.morphTargetInfluences) no.morphTargetInfluences[0] = 1; // a luz está no painel, e não na mão dele: o braço desce
    no.material = no.material.clone(); segurarBrilho(no.material);
    no.frustumCulled = false; no.onBeforeRender = () => {};
    (no.material.name === 'Visor' ? visores : panos).push(no.material);
  });
  visores.forEach((m) => {
    const comum = m.onBeforeCompile;
    m.onBeforeCompile = (shader) => {
      comum(shader); Object.assign(shader.uniforms, { uBerco: { value: NO_BERCO }, uNoVisor: noVisor });
      shader.fragmentShader = `uniform vec3 uBerco; uniform float uNoVisor;\n${shader.fragmentShader}`.replace(...NO_VISOR);
    };
    m.customProgramCacheKey = () => 'visor na cabine';
  });
  const daCarga = new THREE.PointLight(0xffe0b4, 0, 6, 1.7);
  daCarga.position.copy(NO_BERCO);
  const daFalsa = new THREE.PointLight(0xffe0b4, 0, 6, 1.7); // a nota falsa: na dúvida, o visor mostra duas luzes iguais. Mais para o lado que lá fora: a curva do visor juntaria as duas
  daFalsa.position.set(1.05, 0.02, -1.45);
  const daJanela = new THREE.DirectionalLight(0xffffff, 0), alvo = new THREE.Object3D();
  daJanela.position.set(-2.2, 1.2, -1.0); alvo.position.set(0, -0.1, 0); daJanela.target = alvo;
  const pintura = new THREE.MeshBasicMaterial({ map: atras });
  pintura.onBeforeCompile = (shader) => { // a beira dela se perde no escuro, e o piso também: não há moldura a ver
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n vec2 beira = smoothstep(vec2(0.0), vec2(0.16, 0.24), min(vMapUv, 1.0 - vMapUv)); diffuseColor.rgb *= beira.x * beira.y * smoothstep(0.22, 0.46, vMapUv.y);');
  };
  const fundo = new THREE.Mesh(new THREE.PlaneGeometry(14, 8.75), pintura);
  fundo.position.set(0, 0, 2.6); fundo.rotation.y = Math.PI; fundo.visible = false;
  // O encosto da poltrona, em couro escuro: as abas dos lados dos ombros e a do capacete separam o traje claro da parede ao longe
  const almofada = (l, a, f, x, y, z, vira = 0) => new RoundedBoxGeometry(l, a, f, 4, 0.045).rotateY(vira).translate(x, y, z);
  const encosto = new THREE.Mesh(mergeGeometries([almofada(0.96, 1.25, 0.12, 0, -0.78, 0.52), ...[-1, 1].flatMap((l) => [almofada(0.13, 1.05, 0.30, 0.50 * l, -0.70, 0.42, -0.30 * l), almofada(0.10, 0.36, 0.22, 0.335 * l, 0.00, 0.44, -0.35 * l)]), almofada(0.62, 0.40, 0.10, 0, 0.0, 0.54)]),
    new THREE.MeshStandardMaterial({ color: 0x17130f, roughness: 0.62 }));
  encosto.visible = false;
  const espelhar = ({ texture }) => [...visores, ...panos].forEach((m) => { m.envMap = texture; });
  return {
    grupo, luzes: [daCarga, daFalsa, daJanela, alvo, fundo, encosto],
    // No ensaio, um reflexo vazio do mesmo tamanho: os programas da placa ficam prontos e o corte não engasga
    preparar(renderer) {
      gerador = new THREE.PMREMGenerator(renderer); gerador.compileCubemapShader();
      fotos.vazia = gerador.fromScene(new THREE.Scene()); espelhar(fotos.vazia);
      panos.forEach((m) => {
        m.envMapIntensity = m.metalness ? 0.5 : 0.05; m.color.setScalar(0.72); m.emissiveIntensity = m.userData.acesa || 0.04; m.needsUpdate = true;
        if (m.userData.cor) m.color.multiply(new THREE.Color(...m.userData.cor));
      });
      visores.forEach((m) => { m.envMapIntensity = 0.95; m.roughness = 0.05; m.metalness = 1; m.color.setRGB(1, 0.74, 0.42); m.needsUpdate = true; });
    },
    // O visor espelha o que está na frente dele: o espaço, visto da nave, e a cabine por cima. Uma foto por corte
    fotografar(renderer, astro, espaco, nave, cabine) {
      if (!gerador) this.preparar(renderer); // chegou depois do ensaio
      const cubo = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }), olho = new THREE.CubeCamera(0.02, 900, cubo);
      const de = (cena, pos, giro) => {
        olho.position.copy(pos); olho.quaternion.copy(giro); olho.updateMatrixWorld(true);
        olho.update(renderer, cena);
      };
      grupo.visible = fundo.visible = encosto.visible = false;
      de(espaco, nave.pos, nave.giro);
      const limpa = renderer.autoClearColor;
      renderer.autoClearColor = false; // a cabine entra por cima do espaço, sem apagá-lo
      de(cabine, new THREE.Vector3(0, 0, -0.1), new THREE.Quaternion());
      renderer.autoClearColor = limpa;
      fotos[astro]?.dispose();
      fotos[astro] = gerador.fromCubemap(cubo.texture);
      cubo.dispose();
      espelhar(fotos[astro]);
    },
    // astro: um de DA_JANELA, ou null (fora do contraplano); pulso: a luz respondendo à fala; vigilia: as luzes baixas do Monitoramento;
    // ouro: 1 = ela virou dinheiro; foi: 1 = já deixou a nave; vermelha: 1 = atrasada; falsa: há outra, igual, do lado de fora; olho: onde a câmera está; pose: [quanto ele vira, quanto se inclina para a luz], em radianos
    atualizar(astro, t, { pulso = 0, vigilia = false, ouro = 0, foi = 0, vermelha = 0, falsa = false, olho = null, pose = [0.07, 0] } = {}) {
      grupo.visible = fundo.visible = encosto.visible = Boolean(astro && gerador);
      daCarga.intensity = grupo.visible ? FORCA * (1 + pulso * 0.8) * (vigilia ? 0.55 : 1) * (1 + 0.8 * ouro) * (1 - foi) * (1 + vermelha * (0.9 * batidaDoAlerta(t) - 0.55)) : 0; // vermelha e forte demais, o branco do traje fica cor-de-rosa
      daCarga.color.copy(BRANCA).lerp(DOURADA, ouro).lerp(RUBRA, vermelha);
      noVisor.value = 5.2 / FORCA; daFalsa.intensity = falsa ? daCarga.intensity * noVisor.value * 1.6 : 0; // está mais longe
      const janela = DA_JANELA[astro] || DA_JANELA.Uranus;
      daJanela.intensity = grupo.visible ? janela.forca : 0;
      if (!grupo.visible) return;
      panos.forEach((m) => { if (!m.userData.acesa) m.emissiveIntensity = 0.04 * (1 - 0.9 * vermelha); });
      if (olho) {
        fundo.position.x = olho.x < 0 ? -3.6 : 3.6; // só a parede do corredor: fora de foco, o volante da escotilha parecia um rosto, e o aro dela, uma auréola no capacete
        daCarga.position.copy(olho).lerp(NO_BERCO, (PERTO_DELE - olho.z) / (NO_BERCO.z - olho.z));
        daJanela.position.x = olho.x < 0 ? -2.2 : 2.2; // a do astro vem do outro lado: um lado do traje é da luz, o outro, do planeta, e no meio há sombra
      }
      daJanela.color.setRGB(...janela.cor);
      fundo.material.color.setRGB(...janela.fundo).lerp(NO_ALERTA, vermelha * (0.45 + 0.55 * batidaDoAlerta(t)));
      grupo.rotation.set(Math.sin(t * 0.6) * 0.012 + pose[1], Math.PI + pose[0] + Math.sin(t * 0.37) * 0.03, 0, 'YXZ'); // respira e vira a cabeça de leve
    },
    descartar() {
      gerador?.dispose();
      Object.values(fotos).forEach((f) => f.dispose());
      [...visores, ...panos].forEach((m) => m.dispose());
      [fundo, encosto].forEach((x) => { x.geometry.dispose(); x.material.dispose(); }); atras.dispose();
      grupo.removeFromParent();
    }
  };
}
