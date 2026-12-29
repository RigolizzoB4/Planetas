import { alvoNoPonto } from './toque';
import { aoGesto, fazerGesto, GESTOS, GESTO_DA_TECLA } from './gestos';

describe('quem está sob o ponteiro', () => {
  const marte = { nome: 'Marte', x: 100, y: 100, raio: 3, longe: 120 }, fobos = { nome: 'Fobos', x: 130, y: 100, raio: 1, longe: 118 };
  const sol = { nome: 'Sol', x: 300, y: 300, raio: 60, longe: 130 };

  test('o planeta de 3 px vale até 24 px em volta, e não mais que isso', () => {
    expect(alvoNoPonto([marte], 100, 126)).toBe(marte);
    expect(alvoNoPonto([marte], 100, 128)).toBeNull();
  });

  test('entre dois próximos, vale o mais perto do ponteiro', () => {
    expect(alvoNoPonto([marte, fobos], 112, 100)).toBe(marte);
    expect(alvoNoPonto([marte, fobos], 121, 100)).toBe(fobos);
  });

  test('debaixo do ponteiro ganha de quem está só perto; entre dois debaixo dele, o da frente', () => {
    const vizinho = { nome: 'vizinho', x: 365, y: 300, raio: 3, longe: 90 }, naFrente = { nome: 'Mercúrio', x: 310, y: 300, raio: 4, longe: 90 }, atras = { ...naFrente, longe: 170 };
    expect(alvoNoPonto([vizinho, sol], 350, 300)).toBe(sol);
    expect(alvoNoPonto([sol, naFrente], 310, 300)).toBe(naFrente);
    expect(alvoNoPonto([sol, atras], 310, 300)).toBe(sol);
  });
});

test('o gesto dos botões e das teclas chega à cena só enquanto ela está inscrita', () => {
  const mover = jest.fn(), sair = aoGesto(mover);
  fazerGesto(GESTO_DA_TECLA.ArrowLeft); fazerGesto(GESTOS.perto);
  expect(mover.mock.calls).toEqual([[GESTOS.esquerda], [GESTOS.perto]]);
  sair(); fazerGesto(GESTOS.longe);
  expect(mover).toHaveBeenCalledTimes(2);
});
