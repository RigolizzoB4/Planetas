import * as THREE from 'three';
import { criarFoco, fracaoDaAlturaOcupada } from './foco';

const DURACAO = 1.8;

function montar({ obstaculos = [], semAnimacao = false, camera = [0, 50, 120], recuo } = {}) {
  const cam = new THREE.PerspectiveCamera(36, 1.6, 0.1, 2000);
  cam.position.set(...camera);
  const controls = { target: new THREE.Vector3(), minDistance: 5 };
  const foco = criarFoco({
    camera: cam, controls, distanciaMinimaPadrao: 5, obstaculos: () => obstaculos, semAnimacao: () => semAnimacao, recuo,
  });
  return { cam, controls, foco };
}

const corpoEm = (x, y, z) => {
  const corpo = new THREE.Object3D();
  corpo.position.set(x, y, z);
  return corpo;
};
const distancia = (a, b) => a.distanceTo(b);
// Percorre a aproximação inteira, quadro a quadro
const chegar = (foco, de = 0) => {
  for (let t = de; t <= de + DURACAO + 0.05; t += 1 / 30) foco.atualizar(t);
};

describe('foco da câmera', () => {
  test('vai até o corpo: no fim a câmera olha para ele, a 6 raios de distância', () => {
    const { cam, controls, foco } = montar();
    const terra = corpoEm(36, 0, 0);

    foco.focar(terra, { raio: 1 }, 0);
    chegar(foco);

    expect(distancia(controls.target, terra.position)).toBeLessThan(1e-6);
    expect(distancia(cam.position, terra.position)).toBeCloseTo(6, 5);
    expect(foco.ativo).toBe(true);
  });

  test('chega pelo lado iluminado e um pouco de cima, com o Sol atrás da câmera', () => {
    const { cam, foco } = montar({ camera: [140, 20, 10] }); // câmera do lado da noite da Terra
    const terra = corpoEm(36, 0, 0);

    foco.focar(terra, { raio: 1 }, 0);
    chegar(foco);

    const daTerraParaACamera = cam.position.clone().sub(terra.position).normalize();
    const daTerraParaOSol = terra.position.clone().negate().normalize();
    expect(daTerraParaACamera.dot(daTerraParaOSol)).toBeGreaterThan(0.6);
    expect(daTerraParaACamera.y).toBeGreaterThan(0.2);
  });

  test('planeta com anel: afasta o bastante para o anel caber', () => {
    const { cam, foco } = montar();
    const saturno = corpoEm(116, 0, 0);

    foco.focar(saturno, { raio: 2.3, extensao: 2.3 * 2.33 }, 0);
    chegar(foco);

    expect(distancia(cam.position, saturno.position)).toBeCloseTo(2.3 * 2.33 * 4, 4);
  });

  test('quem pede pode dizer a distância: o satélite do anel aparece de mais longe, com o rótulo', () => {
    const { cam, foco } = montar();
    const satelite = corpoEm(48, 0, 0);

    foco.focar(satelite, { raio: 0.5, distancia: 10 }, 0);
    chegar(foco);

    expect(distancia(cam.position, satelite.position)).toBeCloseTo(10, 5);
  });

  test('tela com pouco espaço livre (celular, ficha aberta): fica mais longe, na proporção que a cena pede', () => {
    const { cam, foco } = montar({ recuo: () => 2.5 });
    const terra = corpoEm(36, 0, 0);

    foco.focar(terra, { raio: 1 }, 0);
    chegar(foco);

    expect(distancia(cam.position, terra.position)).toBeCloseTo(15, 5);
  });

  test('a lente da cena e a distância padrão dizem que fração da altura da tela o corpo ocupa', () => {
    const { cam } = montar();
    expect(fracaoDaAlturaOcupada(cam)).toBeCloseTo(1 / (6 * Math.tan(Math.PI / 10)), 6); // lente de 36°
  });

  test('acompanha o corpo em volta do Sol: mesma distância e o mesmo lado iluminado, mesmo um quarto de volta depois', () => {
    const { cam, controls, foco } = montar();
    const terra = corpoEm(36, 0, 0);
    foco.focar(terra, { raio: 1 }, 0);
    chegar(foco);
    // 1 = a câmera está entre o corpo e o Sol (vê o dia); -1 = está do lado da noite, com o Sol na cara
    const ladoDoDia = () => cam.position.clone().sub(terra.position).normalize().dot(terra.position.clone().negate().normalize());
    const antes = ladoDoDia();

    for (let i = 1; i <= 90; i += 1) {
      const angulo = (i / 90) * (Math.PI / 2);
      terra.position.set(36 * Math.cos(angulo), 0, 36 * Math.sin(angulo));
      foco.atualizar(3 + i / 30);
    }

    expect(distancia(controls.target, terra.position)).toBeLessThan(1e-6);
    expect(distancia(cam.position, terra.position)).toBeCloseTo(6, 5);
    expect(ladoDoDia()).toBeCloseTo(antes, 5);
    expect(antes).toBeGreaterThan(0.6);
  });

  test('corpo que só se afasta do Sol, sem dar a volta: câmera e alvo andam junto com ele, sem girar', () => {
    const { cam, controls, foco } = montar();
    const terra = corpoEm(36, 0, 0);
    foco.focar(terra, { raio: 1 }, 0);
    chegar(foco);
    const antes = cam.position.clone();

    terra.position.x += 4;
    foco.atualizar(3);

    expect(distancia(controls.target, terra.position)).toBeLessThan(1e-6);
    expect(cam.position.clone().sub(antes).toArray()).toEqual([4, 0, 0].map((v) => expect.closeTo(v, 5)));
  });

  test('corpo que se move durante a aproximação termina no centro do mesmo jeito', () => {
    const { cam, controls, foco } = montar();
    const terra = corpoEm(36, 0, 0);
    foco.focar(terra, { raio: 1 }, 0);
    for (let t = 0; t <= DURACAO + 0.05; t += 1 / 30) {
      terra.position.x += 0.05;
      foco.atualizar(t);
    }

    expect(distancia(controls.target, terra.position)).toBeLessThan(1e-6);
    expect(distancia(cam.position, terra.position)).toBeCloseTo(6, 5);
  });

  test('gesto do usuário no meio da aproximação: a aproximação para, mas a câmera segue acompanhando', () => {
    const { cam, controls, foco } = montar();
    const terra = corpoEm(36, 0, 0);
    foco.focar(terra, { raio: 1 }, 0);
    foco.atualizar(0.3);
    const camera = cam.position.clone();
    const alvo = controls.target.clone();

    foco.gestoDoUsuario();
    foco.atualizar(0.6);
    expect(distancia(cam.position, camera)).toBeLessThan(1e-6);

    terra.position.x += 3;
    foco.atualizar(0.9);
    expect(cam.position.x - camera.x).toBeCloseTo(3, 5);
    expect(controls.target.x - alvo.x).toBeCloseTo(3, 5);
  });

  test('soltar: a câmera fica onde está e deixa de acompanhar', () => {
    const { cam, foco } = montar();
    const terra = corpoEm(36, 0, 0);
    foco.focar(terra, { raio: 1 }, 0);
    chegar(foco);
    const antes = cam.position.clone();

    foco.soltar();
    terra.position.x += 10;
    foco.atualizar(5);

    expect(foco.ativo).toBe(false);
    expect(distancia(cam.position, antes)).toBe(0);
  });

  test('com movimento reduzido chega no primeiro quadro, sem animação', () => {
    const { cam, controls, foco } = montar({ semAnimacao: true });
    const terra = corpoEm(36, 0, 0);

    foco.focar(terra, { raio: 1 }, 0);
    foco.atualizar(0);

    expect(distancia(controls.target, terra.position)).toBeLessThan(1e-6);
    expect(distancia(cam.position, terra.position)).toBeCloseTo(6, 5);
  });

  test('sonda colada no Sol: o lado iluminado cairia dentro do Sol, então olha pelo lado de fora', () => {
    const sol = { center: new THREE.Vector3(), radius: 6.5 };
    const { cam, foco } = montar({ obstaculos: [sol] });
    const sonda = corpoEm(6, 0, 0);

    foco.focar(sonda, { raio: 0.125 }, 0);
    chegar(foco);

    expect(cam.position.length()).toBeGreaterThanOrEqual(6.5);
    expect(distancia(cam.position, sonda.position)).toBeCloseTo(0.75, 5);
  });

  test('o Sol, no centro: aproxima pelo lado em que a câmera já está', () => {
    const { cam, controls, foco } = montar({ camera: [-80, 30, 0] });
    const sol = corpoEm(0, 0, 0);

    foco.focar(sol, { raio: 5.5 }, 0);
    chegar(foco);

    expect(controls.target.length()).toBeLessThan(1e-6);
    expect(cam.position.length()).toBeCloseTo(33, 4);
    expect(cam.position.x).toBeLessThan(-25);
  });

  test('o zoom mínimo acompanha o tamanho do corpo, sem passar do padrão da cena', () => {
    const { controls, foco } = montar();

    foco.focar(corpoEm(20, 0, 0), { raio: 0.38 }, 0);
    expect(controls.minDistance).toBeCloseTo(0.95, 5);

    foco.focar(corpoEm(0, 0, 0), { raio: 5.5 }, 0);
    expect(controls.minDistance).toBe(5);
  });
});
