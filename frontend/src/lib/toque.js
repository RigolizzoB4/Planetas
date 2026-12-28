// Quem está sob o ponteiro. Cada alvo é um disco na tela: x, y e raio em px, e longe, a distância até a câmera. A folga em volta existe
// para o dedo: de longe, um planeta tem 3 px. Dentro de dois discos, vale o da frente; só na folga, o mais próximo.
export function alvoNoPonto(alvos, x, y, folga = 24) {
  let melhor = null, menor = Infinity;
  alvos.forEach((alvo) => {
    const sobra = Math.hypot(alvo.x - x, alvo.y - y) - alvo.raio;
    const nota = sobra <= 0 ? alvo.longe - 1e6 : sobra; // quem está debaixo do ponteiro ganha de quem está só perto
    if (sobra <= folga && nota < menor) { melhor = alvo; menor = nota; }
  });
  return melhor;
}
