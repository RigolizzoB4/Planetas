// A jornada: um mundo por vez. Aqui ficam a câmera, a luz do planeta e a troca de um pelo outro, que a passagem esconde. A posição vem de lib/rolagem.js; a cor, as
// letras e as nuvens, de ./mundos.js
import * as THREE from 'three';
import { semAnimacao } from '../../lib/tela';
import { rolagem, chaveEm, TROCA } from '../../lib/rolagem';
import { MUNDOS, ambienteDe, olharDoMundo } from './mundos';
import { contraluz, luzPrincipal, virarOEstudio } from './acabamento';
import { brilho } from './viagem/brilho';
import { criarCidade } from './viagem/cidade';

const { clamp, lerp, smoothstep, degToRad } = THREE.MathUtils, CIMA = new THREE.Vector3(0, 1, 0);
const corpoDoMundo = (chave) => (chave === 'Abertura' ? 'Earth' : chave === 'Fim' ? null : chave);
const NITIDO = { Abertura: 'EarthNight', Pluto: 'Pluto' }; // quem precisa de textura maior que a do modelo: as cidades de perto, e Plutão, que veio pequeno
const GIRO = 0.012; // rad/s, além do giro de cada corpo: o planeta nunca está parado

// A câmera rente à Terra, antes de o Sol nascer: a noite embaixo, o leste na frente, as luzes do Sudeste no meio do quadro
const NOITE = { longe: 1.36, ang: -134, alt: -22, lon: -67, fov: 34, alto: '#4F7DF0', baixo: '#16265E' };
function olharDaAbertura({ centro, raio, lado, altura, topo, perto }) { // topo: onde o horizonte corta a tela, em meias alturas
  const aoSol = centro.clone().setY(0).negate().normalize(), leste = CIMA.clone().cross(aoSol).normalize(), a = degToRad(NOITE.ang + lado), b = degToRad(NOITE.alt + altura);
  const dir = aoSol.clone().multiplyScalar(Math.cos(a) * Math.cos(b)).addScaledVector(leste, Math.sin(a) * Math.cos(b)).addScaledVector(CIMA, Math.sin(b));
  const longe = 1 + (NOITE.longe - 1) / perto, frente = aoSol.addScaledVector(dir, -aoSol.dot(dir)).normalize(), meia = Math.tan(degToRad(NOITE.fov / 2));
  const mira = Math.asin(1 / longe) - Math.atan(topo * meia); // do chão, reto para baixo, até o meio da tela
  const pos = centro.clone().addScaledVector(dir, longe * raio), olha = dir.clone().multiplyScalar(-Math.cos(mira)).addScaledVector(frente, Math.sin(mira));
  return { pos, giro: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), olha, dir)), fov: NOITE.fov, dir };
}

// Com a ficha aberta (0 a 1), letras e planeta encolhem juntos e vão para o que sobra da tela: em pé, acima dela; deitado, entre o índice e ela. As medidas são as do CSS
function aoLadoDaFicha(q, aspecto) {
  if (aspecto < 1) return [1 - 0.2 * q, 0, 0.34 * q];
  const { innerWidth: w, innerHeight: h } = window, canto = clamp(w * 0.022, 14, 40), de = canto + 62, ate = w - canto - clamp(w * 0.27, 320, 560) - 20;
  return [lerp(1, Math.min(0.86, (ate - de) / (0.84 * w)), q), ((de + ate - w) / h) * q, 0.05 * q];
}

// A nave da abertura atravessa as letras, com o motor aceso. As letras são claras: a chama cobre, em vez de somar, ou sumiria nelas
function copiarNave(pivo) {
  const grupo = new THREE.Group(), copia = pivo.clone(true), chama = brilho(new THREE.Color(0.30, 0.62, 1.6), 1.1), nucleo = brilho(new THREE.Color(2.4, 2.9, 3.6), 0.42);
  copia.position.set(0, 0, 0); copia.quaternion.identity(); copia.scale.copy(pivo.getWorldScale(new THREE.Vector3()));
  copia.traverse((no) => { no.raycast = () => {}; if (no.isMesh) no.onBeforeRender = virarOEstudio; });
  [chama, nucleo].forEach((x) => { x.position.set(0, -0.62, 0); x.material.blending = THREE.NormalBlending; });
  grupo.add(copia, chama, nucleo);
  return grupo;
}

// corpoDe(chave) -> { objeto, raio }; nave() -> a cápsula, quando ela chegar; aberta() -> a página já saiu do carregamento; ficha() -> a ficha está aberta por cima
export function criarJornada({ scene, camera, palco, corpoDe, nave, aberta, ficha }) {
  const { mundo } = palco, luz = new THREE.Group(), halo = brilho(new THREE.Color(1.0, 0.72, 0.36), 1), miolo = brilho(new THREE.Color(2.6, 2.3, 1.9), 0.34), cidade = criarCidade(), centro = new THREE.Vector3(), direita = new THREE.Vector3(), atras = new THREE.Vector3();
  luz.add(halo, miolo); luz.visible = false; scene.add(luz);
  let dentro = false, emCena = null, nascendo = 0, t = 0, solto = 0, sobe = 0, aLado = 0, capsula = null, virado = 0;

  // Quem aparece, e com que face
  function trocar(n) {
    emCena = n;
    const chave = chaveEm(n), corpo = corpoDoMundo(chave);
    mundo.vestir(chave);
    palco.soCorpos([corpo]); palco.mostrarOSol(chave === 'Sun'); palco.marca(chave === 'Sun' ? 1 : 0, 0); // o FX já está nas letras do céu
    luz.visible = chave === 'Fim'; solto = sobe = virado = 0;
    if (capsula) capsula.visible = chave === 'Abertura';
    if (chave !== 'Abertura') cidade.atualizar(null);
    contraluz.value.setRGB(1, 0.62, 0.36).multiplyScalar(chave === 'Abertura' ? 1.1 : 0); luzPrincipal.direcao = null;
    if (chave === 'Earth') corpoDe(corpo).objeto.material.roughness = 2.4;
    palco.vestir([n, n + 1, n - 1].map((k) => NITIDO[chaveEm(k)]).filter(Boolean)); // desde o mundo vizinho: na chegada, já está nítido
    [corpo, ...[n + 1, n - 1].map(chaveEm).map((c) => c && corpoDoMundo(c))].forEach((c) => c && palco.prever(c));
  }
  const lugarNaTela = (visto, x, y, z) => new THREE.Vector3(x * Math.tan(degToRad(visto.fov / 2)) * z, y * Math.tan(degToRad(visto.fov / 2)) * z, -z).applyQuaternion(visto.giro).add(visto.pos);

  return {
    entrar() {
      dentro = true; emCena = null; nascendo = 0;
      camera.near = 0.02; mundo.forca(1);
    },
    atualizar(delta) {
      if (!dentro) this.entrar();
      rolagem.andar(delta);
      const { r } = rolagem, { de, para, u } = r, virou = u >= TROCA, n = virou ? para : de, calmo = semAnimacao();
      const a = clamp(u / TROCA, 0, 1), b = clamp((u - TROCA) / (1 - TROCA), 0, 1);
      const chegou = n !== emCena; if (chegou) trocar(n);
      t += calmo || !aberta() ? 0 : delta; if (aberta()) nascendo = Math.min(nascendo + delta / (calmo ? 0.01 : 1.6), 1);
      const chave = chaveEm(n), corpo = corpoDe(corpoDoMundo(chave)), pose = mundo.pose(), olho = mundo.olho();
      // Na ida a câmera mergulha no planeta que sai, e o seguinte vem de longe; na volta, ao contrário
      const cresce = (para > de) !== virou, q = virou ? (1 - b) ** 3 : a ** 2.2, escala = cresce ? 1 + 1.7 * q : 1 - 0.62 * q;
      mundo.inundar(u ? (virou ? 1 - smoothstep(b, 0.10, 0.70) : smoothstep(a, 0.24, 1) ** 1.3) : 1 - smoothstep(nascendo, 0, 0.8), chaveEm(virou ? n : para));
      mundo.letreiro(u ? (virou ? smoothstep(b, 0.30, 0.95) : 1 - smoothstep(a, 0, 0.5)) : smoothstep(nascendo, 0.3, 1));
      mundo.mexer(calmo ? 0 : r.x, calmo ? 0 : r.y);
      if (!pose) return;
      // A mão gira o planeta, que continua um pouco depois de largado
      if (r.giro || r.subida) { solto = r.giro / Math.max(delta, 0.008); sobe = clamp(sobe + r.subida, -0.6, 0.6); r.giro = r.subida = 0; } else solto *= Math.exp(-delta * 2.4);
      const falta = virou && !cresce ? -1.0 * (1 - b) ** 3 : 0; // quem vem de longe chega girando, e para com a face certa
      if (corpo && chave !== 'Abertura') palco.girar(corpoDoMundo(chave), (calmo ? 0 : GIRO) * delta + solto * delta + falta - virado);
      virado = falta;
      const quer = ficha() ? 1 : 0; // a ficha aberta empurra o planeta para o lado livre
      aLado += (quer - aLado) * (calmo ? 1 : 1 - Math.exp(-delta * 5));
      const [k, ex, ey] = aoLadoDaFicha(aLado, camera.aspect); mundo.encaixar(k, ex, ey);
      const emPe = camera.aspect < 1, lado = 1.6 * Math.sin(t * 0.17) + olho.x * 4, altura = 0.9 * Math.sin(t * 0.13 + 1) + olho.y * 3 + THREE.MathUtils.radToDeg(sobe);
      let visto;
      if (chave === 'Abertura') {
        visto = olharDaAbertura({ centro: corpo.objeto.getWorldPosition(centro), raio: corpo.raio, lado: lado * 0.5, altura: altura * 0.5, topo: pose.base + pose.fonte * 0.18 - 0.5 * (cresce ? 0 : q) + (cresce ? 0.6 * q : 0), perto: cresce ? 1 + 0.5 * q : 1 });
        corpo.objeto.material.roughness = 6; // com o Sol rente, a água dos rios faiscava em riscos brancos
        palco.mostrarFace('Earth', NOITE.lon + 2 * Math.sin(t * 0.045), visto.dir); // ela quase não gira: as cidades ficam no quadro
        cidade.atualizar(corpo.objeto, { t: 0, sobe: 1, camera }); cidade.grupo.children.forEach((x, k) => { x.visible = !k; }); // só o mapa das luzes: as que sobem da fábrica são do filme
        if (!capsula && nave()) { capsula = copiarNave(nave()); scene.add(capsula); }
        if (capsula) { // da esquerda para a direita, na altura das letras, uma vez a cada 40 s. Em pé, a palavra é estreita e ela a taparia: passeia no céu, logo acima
          const volta = calmo ? 0.70 : (t / 40 + 0.36) % 1, x = (emPe ? 0.30 * Math.sin(t * 0.14 - 0.8) : lerp(-1.35, 1.35, volta)) * camera.aspect, z = 0.8;
          const y = (emPe ? pose.letras.y + pose.letras.meiaAltura + 0.11 : pose.base + pose.fonte * (0.40 + 0.10 * Math.sin(volta * Math.PI))) + 0.012 * Math.sin(t * 0.8);
          direita.set(1, 0, 0).applyQuaternion(visto.giro);
          luzPrincipal.direcao = visto.pos.clone().sub(capsula.position).normalize().addScaledVector(direita, -0.7); // a luz do estúdio fica do nosso lado: contra o Sol, ela seria uma silhueta
          capsula.position.copy(lugarNaTela(visto, x, y, z)); capsula.scale.setScalar(z * (emPe ? 0.085 : 0.17));
          capsula.quaternion.setFromUnitVectors(CIMA, direita.addScaledVector(visto.dir, 0.16).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(CIMA, t * 0.16));
        }
      } else if (chave === 'Fim') {
        visto = { pos: new THREE.Vector3(0, 700, 0), giro: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.6), fov: 30 };
        const pulso = 1 + 0.05 * Math.sin(t * 1.7) + 0.03 * Math.sin(t * 3.1 + 1);
        luz.position.copy(lugarNaTela(visto, pose.planeta.x, pose.planeta.y, 6)); luz.scale.setScalar(1.5 * escala * pulso);
      } else {
        corpo.objeto.getWorldPosition(centro); if (chave === 'Sun') centro.x += 1e-3; // ele está na origem, e dela não há direção até ele mesmo; deste lado, a marca fica de frente
        const { x, y, raio } = pose.planeta;
        visto = olharDoMundo(chave, { x: x * k + ex, y: y * k + ey - (cresce ? 0.55 : -0.12) * q, raio: raio * escala * k }, { centro, raio: corpo.raio, lado, altura });
        if (chegou) palco.mostrarFace(chave, ambienteDe(chave).face, visto.pos.clone().sub(centro));
      }
      camera.position.copy(visto.pos); camera.quaternion.copy(visto.giro); camera.fov = visto.fov; camera.updateProjectionMatrix();
      direita.set(1, 0, 0).applyQuaternion(visto.giro); atras.set(0, 0, -1).applyQuaternion(visto.giro);
      if (chave === 'Abertura') palco.banhar(NOITE, direita, atras, { enche: 1, contorno: 0, cima: visto.dir }); else palco.banhar(MUNDOS[chave], direita, atras);
    },
    sair() {
      if (!dentro) return;
      dentro = false; aLado = 0; mundo.encaixar(1, 0, 0); luz.visible = false; cidade.atualizar(null); if (capsula) capsula.visible = false;
      contraluz.value.setRGB(0, 0, 0); luzPrincipal.direcao = null; mundo.forca(0); palco.banhar(null);
    },
    descartar() { cidade.descartar(); [halo, miolo].forEach((s) => s.material.dispose()); }
  };
}
