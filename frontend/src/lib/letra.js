// A cor da letra sobre um mundo: clara ou escura, a que se lê melhor sobre o que há ali. No alto e no meio, é o céu; no pé, as nuvens da frente
export const CLARA = '#FFFFFF', ESCURA = '#17100A';
export const canais = (hex) => [1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16));
const luz = (cor) => cor.reduce((soma, c, n) => { const v = c / 255; return soma + (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) * [0.2126, 0.7152, 0.0722][n]; }, 0);
const entre = (a, b, k) => a.map((c, n) => c + (b[n] - c) * k);
export const contraste = (a, b) => { const [menor, maior] = [luz(a), luz(b)].sort((x, y) => x - y); return (maior + 0.05) / (menor + 0.05); };
// y: 0 no pé da tela, 1 no alto. A mesma conta do céu em three/mundos.js
export const ceuEm = ({ alto, meio, baixo }, y) => [0, 1, 2].map((n) => canais(baixo)[n] * (1 - y) ** 2 + (meio ? canais(meio)[n] : (canais(alto)[n] + canais(baixo)[n]) / 2) * 2 * y * (1 - y) + canais(alto)[n] * y * y);
const sobre = (cor) => (contraste(canais(CLARA), cor) >= contraste(canais(ESCURA), cor) ? CLARA : ESCURA);
export const letraEm = (mundo, y) => sobre(ceuEm(mundo, y));
// No meio da beira esquerda, onde fica o índice, há mundos em que a nuvem sobe por cima do céu: vale a letra que, no pior dos dois, se lê melhor. Uma aura da cor das nuvens a cerca (index.css), e a conta a leva em parte
export function letraDaBeira(mundo) {
  const { luz: clara, sombra, bancos, lados } = mundo, ceu = ceuEm(mundo, 0.52), nuvem = bancos.some(([, base, altura, cobre], n) => cobre > 0.5 && base + altura * 0.72 + lados[n] > -0.02);
  const fundos = nuvem ? [ceu, entre(canais(sombra), canais(clara), 0.6)] : [ceu];
  return [[CLARA, sombra], [ESCURA, clara]].map(([letra, aura]) => ({ letra, aura, pior: Math.min(...fundos.map((f) => contraste(canais(letra), entre(f, canais(aura), 0.35)))) })).sort((a, b) => b.pior - a.pior)[0];
}
// O pé: a letra e o véu que assenta o que há atrás dela, da cor das próprias nuvens. noite: ali embaixo não há nuvem, e sim a Terra apagada
const COBRE = 0.62;
export function peDe({ luz: clara, sombra }, noite) {
  if (noite) return { letra: CLARA, veu: 'rgba(8,11,30,.5)', piores: [21] };
  const letra = sobre(entre(canais(sombra), canais(clara), 0.55)), veu = letra === CLARA ? entre(canais(sombra), [0, 0, 0], 0.5) : canais(clara);
  return { letra, veu: `rgba(${veu.map(Math.round).join(',')},${COBRE})`, piores: [sombra, clara].map((hex) => contraste(canais(letra), entre(canais(hex), veu, COBRE))) };
}
