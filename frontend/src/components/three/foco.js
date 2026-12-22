// Foco da câmera: vai até um corpo da cena e passa a acompanhá-lo enquanto ele se move em volta do Sol (na origem).
// Só mexe em camera.position, controls.target e controls.minDistance; quem desenha continua sendo a cena.
import * as THREE from 'three';

const DURACAO = 1.8; // segundos da aproximação
const DISTANCIA_EM_RAIOS = 6; // com a lente de 36° da cena, o corpo ocupa perto de metade da altura da tela
const DISTANCIA_EM_EXTENSOES = 4; // planeta com anel: o anel inteiro cabe na tela, com folga para a ficha aberta
const ABERTURA = THREE.MathUtils.degToRad(40); // ângulo, visto do corpo, entre a câmera e o Sol
const ELEVACAO = 0.28; // a câmera olha um pouco de cima (cerca de 15°)
const EIXO_Y = new THREE.Vector3(0, 1, 0);
const LONGE_DO_SOL = 1e-3; // mais perto do centro que isto, o corpo é o próprio Sol e não tem "volta" para dar

// Fração da altura da tela que um corpo ocupa visto da distância padrão
export const fracaoDaAlturaOcupada = (camera) => 1 / (DISTANCIA_EM_RAIOS * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));

// recuo: quantas vezes mais longe ficar para o corpo caber na parte livre da tela (1 = distância padrão)
export function criarFoco({ camera, controls, distanciaMinimaPadrao, obstaculos, semAnimacao, recuo = () => 1 }) {
  let foco = null;
  const centro = new THREE.Vector3();
  const direcao = new THREE.Vector3();
  const giro = new THREE.Quaternion();

  // De onde olhar: do lado do corpo que o Sol (na origem) ilumina, 40° para o lado em que a câmera já está.
  // Se esse ponto cair dentro de outro corpo (sonda colada no Sol), vale o lado de fora.
  function direcaoDeChegada(c, atual, distancia) {
    const noPlano = Math.hypot(c.x, c.z);
    if (noPlano < LONGE_DO_SOL) { // o próprio Sol: fica do lado em que a câmera já está
      const horizontal = new THREE.Vector3(atual.x, 0, atual.z);
      if (horizontal.lengthSq() < 1e-8) horizontal.set(0, 0, 1);
      return horizontal.normalize().setY(ELEVACAO).normalize();
    }
    const paraOSol = new THREE.Vector3(-c.x / noPlano, 0, -c.z / noPlano);
    const lado = new THREE.Vector3(-paraOSol.z, 0, paraOSol.x);
    if (lado.dot(atual) < 0) lado.negate();
    const candidato = (sentido) => new THREE.Vector3()
      .addScaledVector(paraOSol, sentido * Math.cos(ABERTURA))
      .addScaledVector(lado, Math.sin(ABERTURA))
      .setY(ELEVACAO)
      .normalize();
    const livre = (dir) => {
      const ponto = c.clone().addScaledVector(dir, distancia);
      return obstaculos().every(({ center, radius }) => center.distanceTo(c) < 1e-3 || ponto.distanceTo(center) >= radius);
    };
    const iluminado = candidato(1);
    return livre(iluminado) ? iluminado : candidato(-1);
  }

  return {
    get ativo() { return foco !== null; },

    // raio: tamanho do corpo; extensao: até onde vai o que gira com ele (anéis); distancia: só para quem quer outra
    focar(objeto, { raio, extensao = raio, distancia = Math.max(raio * DISTANCIA_EM_RAIOS, extensao * DISTANCIA_EM_EXTENSOES) }, agora) {
      const c = objeto.getWorldPosition(new THREE.Vector3());
      controls.minDistance = Math.min(distanciaMinimaPadrao, raio * 2.5);
      const daqui = camera.position.clone().sub(c);
      const distanciaInicial = daqui.length() || distancia;
      const direcaoInicial = daqui.lengthSq() > 0 ? daqui.divideScalar(distanciaInicial) : new THREE.Vector3(0, 0, 1);
      foco = {
        objeto,
        chegando: true,
        inicio: agora,
        duracao: semAnimacao() ? 0 : DURACAO,
        distanciaInicial,
        distancia,
        direcaoInicial,
        giro: new THREE.Quaternion().setFromUnitVectors(direcaoInicial, direcaoDeChegada(c, direcaoInicial, distancia)),
        alvoInicial: controls.target.clone().sub(c),
        ultimo: c
      };
    },

    soltar() { foco = null; },

    // Girar ou dar zoom com a mão interrompe a aproximação; o acompanhamento continua
    gestoDoUsuario() { if (foco) foco.chegando = false; },

    // A cada quadro, antes de controls.update()
    atualizar(agora) {
      if (!foco) return;
      foco.objeto.getWorldPosition(centro);
      if (foco.chegando) {
        const t = foco.duracao > 0 ? Math.min((agora - foco.inicio) / foco.duracao, 1) : 1;
        const e = 1 - (1 - t) ** 3;
        // Gira em volta do corpo enquanto chega perto, sem atravessá-lo; a distância cai em proporção (zoom uniforme)
        direcao.copy(foco.direcaoInicial).applyQuaternion(giro.identity().slerp(foco.giro, e));
        const distancia = foco.distanciaInicial * (foco.distancia * recuo() / foco.distanciaInicial) ** e;
        camera.position.copy(centro).addScaledVector(direcao, distancia);
        controls.target.copy(centro).addScaledVector(foco.alvoInicial, 1 - e);
        if (t >= 1) foco.chegando = false;
      } else {
        // Anda junto com o corpo e gira com ele em volta do Sol: a câmera continua do lado iluminado.
        // Só andando junto, meia volta depois ela estaria do lado da noite, com o Sol na cara.
        const antes = foco.ultimo;
        const daVolta = Math.hypot(centro.x, centro.z) > LONGE_DO_SOL && Math.hypot(antes.x, antes.z) > LONGE_DO_SOL;
        const volta = daVolta ? Math.atan2(centro.z, centro.x) - Math.atan2(antes.z, antes.x) : 0;
        [camera.position, controls.target].forEach((ponto) => {
          ponto.sub(antes).applyAxisAngle(EIXO_Y, -volta).add(centro);
        });
      }
      foco.ultimo.copy(centro);
    }
  };
}
