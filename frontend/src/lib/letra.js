// A cor da letra sobre um mundo: clara ou escura, a que se lê melhor naquela altura da tela, onde o céu dele já mudou de cor
export const CLARA = '#FFFFFF', ESCURA = '#17100A';
const canais = (hex) => [1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16));
const luz = (cor) => cor.reduce((soma, c, n) => { const v = c / 255; return soma + (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) * [0.2126, 0.7152, 0.0722][n]; }, 0);
export const contraste = (a, b) => { const [menor, maior] = [luz(a), luz(b)].sort((x, y) => x - y); return (maior + 0.05) / (menor + 0.05); };
// y: 0 no pé da tela, 1 no alto. A mesma conta do céu em three/mundos.js
export const ceuEm = ({ alto, baixo }, y) => { const k = y * y * (3 - 2 * y), a = canais(alto); return canais(baixo).map((c, n) => c + (a[n] - c) * k); };
export const letraEm = (mundo, y) => { const ceu = ceuEm(mundo, y); return contraste(canais(CLARA), ceu) >= contraste(canais(ESCURA), ceu) ? CLARA : ESCURA; };
