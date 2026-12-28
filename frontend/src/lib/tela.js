// O que a interface precisa saber sobre a tela de quem está vendo.

// No celular, em pé ou deitado, a lateral vira gaveta por cima da cena, em vez de empurrar a cena. As classes de App.js usam a mesma medida
export const telaPequena = () => typeof window !== 'undefined' && (window.innerWidth < 768 || window.innerHeight < 500);

// Quem pediu menos movimento ao sistema: a câmera troca de lugar sem animação, e a viagem passa em quadros parados.
// Muito computador de empresa vem com isso ligado para poupar a máquina; o convite deixa pedir o movimento de volta.
export const pedeMenosMovimento = () => typeof window !== 'undefined'
  && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
let comMovimento = false;
export const ligarMovimento = (sim) => { comMovimento = sim; };
export const semAnimacao = () => !comMovimento && pedeMenosMovimento();

// A placa de vídeo já ficou sem memória nesta aba: a cena abre com texturas menores. Vale até a aba fechar
const LEVE = 'planetas-leve';
export const modoLeve = () => { try { return window.sessionStorage.getItem(LEVE) === '1'; } catch { return false; } };
export const pedirModoLeve = () => { try { window.sessionStorage.setItem(LEVE, '1'); } catch { /* sem onde guardar, abre como antes */ } };
