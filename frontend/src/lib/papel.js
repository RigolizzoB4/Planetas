// A ficha aberta num mundo da jornada é uma folha: o papel é o céu dele, clareado; a tinta é a do letreiro ou, onde o letreiro é claro, a cor do chão, escurecida
import { canais, contraste, ESCURA } from './letra';

const entre = (a, b, k) => a.map((c, n) => Math.round(c + (b[n] - c) * k));
export function papelDe({ alto, baixo, letra }) {
  const papel = entre(canais(alto), [255, 255, 255], 0.5), dele = canais(letra);
  return { papel, tinta: contraste(dele, papel) >= 4.5 ? dele : entre(canais(baixo), canais(ESCURA), 0.45) };
}
