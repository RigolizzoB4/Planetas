// De que mundo é cada plano (../mundos): a cor que enche a tela, o letreiro na chegada e a passagem de um para o outro. O preto do espaço fica para a viagem entre as
// paradas, e a cor cai nos momentos de tensão. As pinturas (fabrica.js) têm o céu delas.
import * as THREE from 'three';
import { CAPITULOS, HISTORIA, INICIO, capituloEm, falaDe } from './capitulos';
import { PLANOS, NEGOU, TRAVA, LIBERA, ATRASO, planoEm } from './planos';

const { smoothstep } = THREE.MathUtils;
const DO_CORPO = { Sun: 'Brasa', Callisto: 'Moon', Ganymede: 'Jupiter', Europa: 'Jupiter', Phobos: 'Mars' };
const SAI = 0.45, ENTRA = 0.75; // a passagem: a cor cobre o fim de um plano e se abre no começo do outro
const SEM_MUNDO = ['chao', 'noite', 'cinturao', 'trilho', 'final'];

export function mundoDo(plano) {
  if (!plano || SEM_MUNDO.some((q) => plano[q])) return null;
  if (plano.comandante) return 'Fim'; // o céu do amanhecer, com a Terra na frente dele
  const daqui = CAPITULOS[capituloEm(plano.de + 0.6)].corpo, chave = plano.aula ? daqui : plano.corpo || daqui; // o plano começa um pouco antes do capítulo dele. A lição inteira tem o céu do planeta dela, mesmo quando mostra outro
  return DO_CORPO[chave] || chave || null;
}
// Na história, as lições são puladas: o plano da chegada começa onde a história volta, e o de antes acaba onde ela saiu
const CHEGADAS = PLANOS.filter(({ chegada }) => chegada).map((plano) => {
  const { trechos } = HISTORIA, n = trechos.findIndex(([, fim]) => fim > plano.de + 1), pulou = n > 0 && trechos[n][0] > plano.de;
  return { chave: mundoDo(plano), de: pulou ? trechos[n][0] : plano.de, sai: pulou ? trechos[n - 1][1] : plano.de };
});

// Quanto da cor fica: "nunca compramos" escurece Marte; "tudo trava" quase o apaga, até a Diretoria liberar; e, quando o Sino toca, a de Urano cai
const cai = (t, de, ate, piso) => 1 - (1 - piso) * smoothstep(t, de, de + 0.8) * (1 - smoothstep(t, ate, ate + 0.8));
const FIM_DE_MARTE = falaDe('verdade', 2).fim, FIM_DE_URANO = falaDe('cobranca', 0).t;
// O ar em brasa em volta do Sol: já dentro da nave, as estrelas se apagam e ele acende; quando a câmera recua até caberem os planetas, ele se apaga e elas voltam: [brasa, estrelas]
const pertoDoSol = (t, { sistema, anda }) => (sistema ? [1 - smoothstep(t, anda[0], anda[0] + 1.3), smoothstep(t, anda[0] + 1.2, anda[0] + 2.6)]
  : [smoothstep(t, INICIO.cabine + 0.6, INICIO.cabine + 3), 1 - smoothstep(t, INICIO.cabine, INICIO.cabine + 0.8)]);
// Quanto o céu daquele mundo ilumina. As lições ficam no meio das horas da história, e nelas não há tensão; na chegada, a cor é inteira; o do Sol é escuro, e ilumina menos
export function forcaEm(t, plano = planoEm(t)) {
  const daqui = mundoDo(plano);
  if (daqui === 'Brasa') return 0.42 * pertoDoSol(t, plano)[0];
  return !daqui ? 0 : plano.aula || plano.chegada ? 1 : cai(t, NEGOU, FIM_DE_MARTE, 0.5) * cai(t, TRAVA, LIBERA, 0.35) * cai(t, ATRASO, FIM_DE_URANO, 0.3);
}

// -> { chave: o mundo, ou null; forca: quanto ele toma do céu preto; luz: quanto ilumina; inunda: quanto a passagem cobre; letras: o letreiro; estrelas: quanto delas se vê; vem: na saída, o mundo que vem, que dá a cor da passagem }
export function mundoEm(t, plano = planoEm(t)) {
  const daqui = mundoDo(plano), letras = Number(Boolean(plano?.chegada)), luz = forcaEm(t, plano), [forca, estrelas] = daqui === 'Brasa' ? pertoDoSol(t, plano) : [luz, Number(!luz)];
  const entra = CHEGADAS.find(({ de }) => t >= de && t < de + ENTRA), sai = CHEGADAS.find((c) => t < c.sai && t > c.sai - SAI);
  if (entra) return { chave: entra.chave, forca: 1, luz: 1, inunda: 1 - smoothstep(t, entra.de, entra.de + ENTRA), letras, estrelas: 0 };
  if (!sai) return { chave: daqui, forca, luz, inunda: 0, letras, estrelas };
  const cobre = smoothstep(t, sai.sai - SAI, sai.sai), nasce = smoothstep(cobre, 0.08, 0.8); // as estrelas tapam a pintura: primeiro elas somem, com ela ainda no escuro, e aí ela clareia
  return { chave: daqui || sai.chave, forca: Math.max(forca, nasce), luz: Math.max(luz, nasce), inunda: cobre, letras, estrelas: Math.min(estrelas, 1 - smoothstep(cobre, 0, 0.1)), vem: sai.chave }; // vindo do preto, a cor já é a do mundo que vem
}
