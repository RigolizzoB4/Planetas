import * as THREE from 'three';
import { CAPITULOS, INICIO, TOTAL, capituloEm, legendaEm, semSobra } from './capitulos';
import { vooEm, encarar, QUADROS, ATRAVESSA, eixoEm } from './voo';

// Sistema de mentira com as órbitas da cena; os planetas andam, como lá
const ORBITAS = { Mercury: [20, 0.38], Earth: [36, 1], Moon: [38, 0.27], Mars: [48, 0.53], Jupiter: [84, 2.8], Saturn: [116, 2.3], Uranus: [148, 1.6], Pluto: [200, 0.18], 'Aurora 7': [37.5, 0.5] };
const sistema = (giro) => (t) => (chave) => {
  if (chave === 'Sun') return { centro: new THREE.Vector3(), raio: 5.5 };
  const [r, raio] = ORBITAS[chave], a = giro + r * 1.7 + t * 0.002;
  return { centro: new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r), raio };
};
const GIROS = [0, 0.9, 2.1, 3.3, 4.6, 5.8];

describe('capítulos', () => {
  test('todo capítulo tem começo depois do anterior e fala dentro do próprio tempo', () => {
    CAPITULOS.forEach((c, i) => {
      if (i) expect(c.inicio).toBeGreaterThanOrEqual(CAPITULOS[i - 1].fim - 0.01);
      c.falas.forEach((f) => { expect(f.t).toBeGreaterThanOrEqual(c.inicio); expect(f.fim).toBeLessThanOrEqual(c.fim + 0.01); });
    });
    expect(CAPITULOS[capituloEm(TOTAL)].id).toBe('livre');
  });
  const lida = (t) => legendaEm(t).replaceAll('\u00a0', ' ');
  test('a legenda é a frase daquele instante, e a seguinte só aparece quando a voz chega nela', () => {
    const fala = CAPITULOS.find(({ id }) => id === 'registro').falas[0]; // de uma frase só
    expect(lida((fala.t + fala.fim) / 2)).toBe(fala.texto);
    expect(legendaEm(0)).toBe('');
    const [custou, falta] = CAPITULOS.find(({ id }) => id === 'checagem').falas[4].frases;
    expect(lida(custou.fim)).toBe('Conferir custou dois dias.'); expect(lida(falta.t)).toBe('Falta um.');
  });
  test('toda palavra narrada passa pela legenda, e palavra solta sai junto com a frase seguinte', () => {
    CAPITULOS.flatMap(({ falas }) => falas).forEach(({ texto, frases }) => {
      expect(frases.map((f) => f.texto).join(' ')).toBe(texto);
      const vistas = [...new Set(frases.map((f) => lida((f.t + f.fim) / 2)))];
      expect(vistas.join(' ')).toBe(texto);
      vistas.forEach((v) => expect(v).toMatch(/ /));
    });
  });
  test('na legenda, palavra curta não sobra sozinha no fim da linha, e o nome da casa não se parte', () => {
    expect(semSobra('É ele quem paga, e o dinheiro volta para o fundo.')).toBe('É\u00a0ele\u00a0quem paga, e\u00a0o\u00a0dinheiro volta para o\u00a0fundo.');
    expect(semSobra('Agora, o comando é seu. Por qual parada?')).toBe('Agora, o\u00a0comando é\u00a0seu. Por\u00a0qual parada?');
    expect(semSobra('Quem prepara é a Academia B4: sete cursos.')).toBe('Quem prepara é\u00a0a\u00a0Academia\u00a0B4: sete cursos.');
    expect(semSobra('— Chegou.')).toBe('—\u00a0Chegou.');
  });
  test('as quinze etapas da esteira aparecem, cada uma num planeta só', () => {
    const gates = CAPITULOS.flatMap((c) => c.gates);
    expect(gates).toHaveLength(15);
    expect(new Set(gates).size).toBe(15);
  });
});

describe.each(GIROS)('voo com os planetas girados %p rad', (giro) => {
  const corpo = sistema(giro);
  const lados = {};
  const voo = (t) => vooEm(t, corpo(t), { lados });

  test('nunca atravessa o Sol nem entra num planeta', () => {
    for (let t = INICIO.cabine; t < TOTAL; t += 0.1) {
      const { pos } = voo(t);
      expect(pos.length()).toBeGreaterThan(8);
      Object.entries(ORBITAS).forEach(([chave, [, raio]]) => {
        if (chave !== 'Aurora 7') expect(pos.distanceTo(corpo(t)(chave).centro)).toBeGreaterThan(raio * 1.4);
      });
    }
  });

  test('não dá salto entre quadros, nem ao passar pela escotilha', () => {
    const passo = 1 / 30;
    let antes = voo(0);
    for (let t = passo; t < TOTAL; t += passo) {
      const agora = voo(t);
      expect(agora.pos.distanceTo(antes.pos)).toBeLessThan(t < INICIO.fx - 1.2 ? 0.1 : 6.5);
      expect(THREE.MathUtils.radToDeg(agora.giro.angleTo(antes.giro))).toBeLessThan(5);
      expect(Math.abs(agora.janela - antes.janela)).toBeLessThan(0.02);
      antes = agora;
    }
  });

  test('em cada parada o corpo do capítulo está no lugar marcado da janela', () => {
    CAPITULOS.filter((c) => c.id === 'fx' || QUADROS[c.id]).forEach((c) => { // nos outros, quem conduz é o trilho ou os planos de fora
      const t = Math.max(c.inicio + 5, c.fim - 2);
      const { pos, giro } = voo(t);
      const frente = new THREE.Vector3(0, 0, -1).applyQuaternion(giro);
      expect(THREE.MathUtils.radToDeg(frente.angleTo(corpo(t)(c.corpo).centro.sub(pos)))).toBeCloseTo(Math.abs(QUADROS[c.id]?.lado || 0), 0);
    });
  });
});

test('a porta continua de frente para o caminho enquanto a Terra gira e leva a capsula junto', () => {
  const terra = new THREE.Object3D(), pivo = new THREE.Object3D(), porta = new THREE.Object3D();
  terra.rotation.z = 0.4; terra.add(pivo); pivo.add(porta); porta.position.set(0, 0, 0.3);
  const azimute = () => { terra.updateMatrixWorld(true); const n = new THREE.Vector3(0, 0, 1).transformDirection(porta.matrixWorld); return Math.atan2(n.x, n.z); };
  for (let t = 0; t < 14; t += 0.5) {
    terra.rotation.y = t * 0.7;
    const caminho = new THREE.Vector3(Math.sin(1 + t * 0.02), 0.05, Math.cos(1 + t * 0.02));
    terra.updateMatrixWorld(true);
    encarar(pivo, new THREE.Vector3(0, 0, 1).transformDirection(porta.matrixWorld), caminho);
    expect(Math.cos(azimute() - Math.atan2(caminho.x, caminho.z))).toBeGreaterThan(0.9999);
  }
});

test('a câmera só anda para a frente pela porta e termina na cadeira do piloto', () => {
  let antes = eixoEm(0);
  for (let t = 0; t < INICIO.fx; t += 0.05) { expect(eixoEm(t)).toBeLessThanOrEqual(antes + 1e-9); antes = eixoEm(t); }
  expect(eixoEm(INICIO.fx)).toBeCloseTo(0, 5);
  expect(ATRAVESSA).toBeGreaterThan(INICIO.cabine - 3); expect(ATRAVESSA).toBeLessThan(INICIO.cabine + 1);
});
