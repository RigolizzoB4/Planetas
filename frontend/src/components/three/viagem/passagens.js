// De que mundo é cada plano (../mundos): a cor que enche a tela, o letreiro na chegada e a passagem de um para o outro. O preto do espaço fica para a viagem entre as
// paradas, e a cor cai nos momentos de tensão. As pinturas (fabrica.js) têm o céu delas.
import * as THREE from 'three';
import { CAPITULOS, HISTORIA, capituloEm, falaDe } from './capitulos';
import { PLANOS, NEGOU, TRAVA, LIBERA, ATRASO, planoEm } from './planos';

const { smoothstep } = THREE.MathUtils;
const DO_CORPO = { Callisto: 'Moon', Ganymede: 'Jupiter', Europa: 'Jupiter' };
const SAI = 0.45, ENTRA = 0.75; // a passagem: a cor cobre o fim de um plano e se abre no começo do outro
const SEM_MUNDO = ['chao', 'noite', 'cinturao', 'trilho', 'comandante', 'final', 'sistema'];

export function mundoDo(plano) {
  if (!plano || SEM_MUNDO.some((q) => plano[q])) return null;
  const chave = plano.corpo || CAPITULOS[capituloEm(plano.de + 0.6)].corpo; // o plano começa um pouco antes do capítulo dele
  return chave && chave !== 'Sun' ? DO_CORPO[chave] || chave : null;
}
// Na história, as lições são puladas: o plano da chegada começa onde a história volta, e o de antes acaba onde ela saiu
const CHEGADAS = PLANOS.filter(({ chegada }) => chegada).map((plano) => {
  const { trechos } = HISTORIA, n = trechos.findIndex(([, fim]) => fim > plano.de + 1), pulou = n > 0 && trechos[n][0] > plano.de;
  return { chave: mundoDo(plano), de: pulou ? trechos[n][0] : plano.de, sai: pulou ? trechos[n - 1][1] : plano.de };
});

// Quanto da cor fica: "nunca compramos" escurece Marte; "tudo trava" quase o apaga, até a Diretoria liberar; e, quando o Sino toca, a de Urano cai
const cai = (t, de, ate, piso) => 1 - (1 - piso) * smoothstep(t, de, de + 0.8) * (1 - smoothstep(t, ate, ate + 0.8));
const FIM_DE_MARTE = falaDe('verdade', 2).fim, FIM_DE_URANO = falaDe('cobranca', 0).t;
export const forcaEm = (t) => cai(t, NEGOU, FIM_DE_MARTE, 0.5) * cai(t, TRAVA, LIBERA, 0.35) * cai(t, ATRASO, FIM_DE_URANO, 0.3);

// -> { chave: o mundo, ou null; forca: quanto ele toma do céu preto; inunda: quanto a passagem cobre; letras: o letreiro }
export function mundoEm(t, plano = planoEm(t)) {
  const daqui = mundoDo(plano), letras = Number(Boolean(plano?.chegada)), forca = daqui ? (letras ? 1 : forcaEm(t)) : 0;
  const entra = CHEGADAS.find(({ de }) => t >= de && t < de + ENTRA), sai = CHEGADAS.find((c) => t < c.sai && t > c.sai - SAI);
  if (entra) return { chave: entra.chave, forca: 1, inunda: 1 - smoothstep(t, entra.de, entra.de + ENTRA), letras };
  if (!sai) return { chave: daqui, forca, inunda: 0, letras };
  const cobre = smoothstep(t, sai.sai - SAI, sai.sai);
  return { chave: daqui || sai.chave, forca: Math.max(forca, smoothstep(cobre, 0, 0.45)), inunda: cobre, letras }; // vindo do preto, a cor já é a do mundo que vem
}
