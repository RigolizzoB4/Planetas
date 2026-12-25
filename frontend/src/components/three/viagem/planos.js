// A montagem do filme: um plano por linha, cortados nas falas da Dora. Cada um vale até o começo do seguinte.
//   dentro  a cabine: { fov, frente, alto, lado, olha, vira } no começo e no fim do plano (metros e graus, a partir da cadeira).
//           piloto: contraplano, com o comandante na cadeira e o que ele vê refletido no visor; pose: o gesto dele, em [de, para, quando, quanto dura]; de e para são [quanto ele vira, quanto se inclina], em radianos
//   espaco  num plano de dentro, o que se vê pela janela: o corpo do plano, armado com cam e centro, como em fora. Sem ele, o que a nave tem à frente
//   fora    um corpo visto de fora. cam: [ângulo até o Sol, altura, distância] em graus e raios do corpo; centro: onde o
//           corpo fica na tela (ou, com mira: [longitude, latitude], onde fica esse ponto dele); nave: [x, y, distância
//           da câmera] e tam, a altura dela no quadro; deitado: o alto do quadro é o céu daquele lugar, e não o norte; emPe: outro centro ou outro caminho, para a tela de celular
//   sonda   de perto do satélite do curso, com o corpo atrás. poe: em que ângulo da órbita ele está; cam: [volta, altura, distância]
//   trilho  a chegada até a porta: quem conduz é voo.js
//   chao    o que foi pintado (fabrica.js): a fábrica, em 'partida', 'visita', 'dinheiro' e 'folha'; e a doca do comprador, em 'doca', 'liga', 'espera', 'cobra' e 'paga'
//   leva    o instante em que o dinheiro, vindo da direita, entra no corpo do plano
//   falsa   uma segunda luz, igual à nossa; de fora, o caminho dela no quadro: { tela: [de, até], emPe, tam } em [x, y, distância], como o da nave
//   comandante  de fora da nave, de frente para ele, com o Sol atrás. cam e mira: [para longe do Sol, para a direita, altura], a partir da nave; emPe: os mesmos dois, com o Sol acima dele
//   tela    o desenho que ocupa a tela do meio da cabine (telas.js): 'liga' ou 'ganho'
//   prazo   de perto da tela da direita, a dos dias que faltam
//   semLuas sem as luas do corpo no quadro (as de Urano só têm mapa de metade: a sonda que passou por lá viu o sul delas)
//   ceu     quanto o céu gira para este plano, em radianos: a Via Láctea atrás de um quadro que seria só preto
//   foto    o instante que representa o plano para quem pediu menos movimento
// Na tela, 1 é meia altura do quadro, a partir do centro. Os números vão do começo ao fim do plano, sempre em movimento.
// Eixo: na ida, a nave anda da esquerda para a direita; na volta, ao contrário.
import * as THREE from 'three';
import { CAPITULOS, INICIO, TOTAL, capituloEm } from './capitulos';
import { DESCE, ABERTURA } from './voo';

const { lerp, degToRad, radToDeg, smootherstep, smoothstep, clamp } = THREE.MathUtils;
const CIMA = new THREE.Vector3(0, 1, 0);
const vista = new THREE.Matrix4();
const falaDe = (id, n) => CAPITULOS.find((c) => c.id === id).falas[n];
const corte = (id, n) => falaDe(id, n).t - 0.3; // a imagem chega um pouco antes da voz
const naFrase = (id, n, k) => falaDe(id, n).frases[k].t - 0.1; // dentro de uma fala, o corte cai na virada da frase: a legenda não muda de lugar no meio dela

// O instante em que uma palavra começa, medido no som por gerar_audio.py
export function palavra(id, n, trecho) {
  const { texto, palavras } = falaDe(id, n), dito = texto.replace(/^— /, '');
  return palavras[dito.slice(0, Math.max(dito.indexOf(trecho), 0)).split(' ').length - 1];
}
export const SALARIOS = palavra('prologo', 1, 'salários'); // "os salários vencem na sexta": a luz sai da fábrica
export const CONFERE = palavra('checagem', 1, 'confere') + 0.15, FALSA = palavra('checagem', 2, 'nunca'); // "a Checagem confere": a nossa ganha o visto, e a outra, igual a ela, perde a cor; em "nunca existiu", ela se apaga
export const DIVIDE = palavra('mesa', 2, 'compra') + 0.15; // "o fundo compra essa luz": o dinheiro dele sai de Júpiter
export const DINHEIRO = falaDe('mesa', 5).t; // "na sexta, o salário sai em dia"
export const TOQUE = DINHEIRO - 0.35; // antes da voz, a luz toca o telhado: a frase já é dita com o galpão aceso
export const CHEGOU = falaDe('entrega', 1).t - 0.12, LIGA = palavra('entrega', 1, 'liga'); // "a mercadoria chegou": a doca do comprador acende; "a Checagem liga": o celular dele toca
export const APROVADA = falaDe('credito', 3).t; // depois da espera pelo comitê, "fábrica aprovada"
export const VENCE = falaDe('monitoramento', 3).t, DIA_92 = falaDe('ri', 0).t; // "dia noventa": o comprador não paga; "dia noventa e dois"
export const ATRASO = falaDe('monitoramento', 4).t, NOSSA = falaDe('monitoramento', 5).t; // "uma delas não foi paga": a cabine perde a luz; "é a nossa": tudo fica vermelho
export const COBRA = falaDe('monitoramento', 6).t - 0.15, ATENDE = falaDe('monitoramento', 7).t - 0.35; // "a Cobrança liga": o celular do comprador toca de novo; e ele atende
export const PAGOU = palavra('ri', 1, 'paga'), NO_FUNDO = falaDe('ri', 1).fim + 0.35; // "o comprador paga": o celular dele avisa, e o dinheiro sai, direto para Júpiter, de onde o fundo tinha adiantado
export const PASSA = falaDe('ri', 2).t - 1.35, APAGA = falaDe('ri', 2).fim + 0.35; // sem voz, na nave, o vermelho acaba: a venda virou dinheiro. Cumprida, ela se apaga
export const FABRICA = [-49.6, -21.9]; // longitude e latitude. É um exemplo: um ponto qualquer do interior paulista

const CADEIRA = { fov: 60, frente: 0, alto: 0, lado: 0, olha: -6.7, vira: 0 };
const VIDRO = { ...CADEIRA, fov: 52, frente: 0.55, olha: -2.6 }; // perto da janela: o planeta manda, a luz da carga fica embaixo dele e a legenda, embaixo da luz
const PAINEL = { ...CADEIRA, fov: 27, frente: 0.05, alto: 0.02, olha: -19.6 };
const NO_PRAZO = { fov: 25, frente: 0.45, alto: -0.10, lado: 0.50, olha: -26, vira: -3.9 }; // a tela da direita, de frente e de perto: os dias que faltam
const DA_ESQUERDA = { fov: 45, frente: 0.30, alto: 0.12, lado: -0.46, olha: -24.5, vira: -40 }; // de lado, por cima da luz; a tela do meio vai para a esquerda e deixa a direita para os cursos
const DA_DIREITA = { fov: 45, frente: 0.30, alto: 0.12, lado: 0.46, olha: -24.5, vira: 14 };
const DE_FRENTE = { fov: 32, frente: 2.02, alto: 0.02, lado: 0.26, olha: -5.6, vira: 172 }; // do lado de fora do vidro, para o comandante
const mais = (base, ...ajustes) => ajustes.map((a) => ({ ...base, ...a }));
const SETE = falaDe('academia', 0).t + 0.9, UM_SATELITE = (INICIO.registro - 0.4 - SETE) / 3; // os três satélites da Terra, um a um, cada qual com o curso dele aceso na lista

const PINTADA = { cam: [[-140, -30, 2.4], [-140, -30, 2.4]], centro: [[0, 0], [0, 0]], fov: 45 }; // a pintura cobre o quadro: daqui só vale a lente

const LISTA = [
  // A fábrica apagada, vista da estrada, à direita do texto que sobe. Em "os salários", a luz sai dela; do alto, ela deixa a cidade
  { id: 'partida', de: 0, foto: SALARIOS + 0.5, corpo: 'Earth', chao: 'partida', fora: PINTADA },
  { id: 'noite', de: SALARIOS + 0.95, foto: SALARIOS + 1.5, corpo: 'Earth', noite: true, fora: { cam: [[-160.6, -40.4, 1.165], [-162, -39, 1.15]], mira: FABRICA, deitado: true, centro: [[0.62, -0.42], [0.56, -0.36]], emPe: [[0.03, -0.40], [0.02, -0.34]], fov: 42 } },
  { id: 'trilho', de: DESCE, trilho: true },
  { id: 'cadeira', de: INICIO.cabine, dentro: mais(CADEIRA, {}, {}) },
  { id: 'piloto', de: corte('cabine', 1), piloto: 'Sun', pose: [[0.04, 0.065], [0.07, -0.035], falaDe('cabine', 1).fim + 0.5, 1.1], dentro: mais(DE_FRENTE, {}, { fov: 29, lado: 0.21, vira: 173.5 }) },
  { id: 'sol', de: corte('fx', 0), corpo: 'Sun', de_: 'Mercury', fora: { cam: [[96, 5, 4.6], [90, 6, 4.4]], centro: [[0.42, 0.05], [0.36, 0]], emPe: [[0.03, 0.05], [0, 0.03]], fov: 36, nave: { tela: [[-1.35, -0.34, 2.6], [1.55, -0.86, 0.5]], tam: 0.13 } } }, // por baixo da marca e do FX
  { id: 'fx-painel', de: corte('fx', 1), dentro: mais(PAINEL, { fov: 32, olha: -18.4 }, {}) },

  { id: 'mercurio', de: INICIO.comercial - 0.5, face: 30, corpo: 'Mercury', fora: { cam: [[98, 10, 2.15], [82, 13, 1.95]], centro: [[0.30, -1.05], [0.10, -0.92]], fov: 40, nave: { tela: [[-1.45, 0.34, 0.7], [-0.52, 0.72, 1.5]], tam: 0.15 } } },
  { id: 'visita', de: corte('comercial', 1), corpo: 'Earth', chao: 'visita', fora: PINTADA }, // o que a voz conta: o capacete de quem veio e os documentos, na fábrica ainda apagada
  { id: 'messenger', de: falaDe('comercial', 1).fim + 0.1, corpo: 'Mercury', painel: true, sonda: { chave: 'Curso Comercial', poe: 50, cam: [[33, 10, 2.8], [22, 7, 2.5]], tela: [[-0.74, -0.02], [-0.64, 0.0]], fov: 34 } },
  { id: 'tres-dias', de: corte('comercial', 2), prazo: true, dentro: mais(NO_PRAZO, {}, { fov: 21 }) }, // o relógio vira na tela, com a voz

  // A nave parte de perto de quem olha e voa para a Lua
  { id: 'lua', de: INICIO.credito - 0.4, face: -10, corpo: 'Moon', ceu: 2.05, fora: { cam: [[66, 8, 3.7], [55, 9, 2.75]], centro: [[0.62, 0.16], [0.40, 0.04]], fov: 36, nave: { tela: [[-0.86, -0.78, 0.46], [-0.06, -0.20, 1.35]], emPe: [[-1.25, 0.96, 0.8], [-0.34, 0.98, 1.8]], tam: 0.44 } } },
  // O trabalho acende na tela, verbo por verbo; a decisão, no rosto do comandante, com o coração batendo antes do sim; e, com o contrato assinado, a sonda do curso
  { id: 'lua-dentro', de: corte('credito', 1), corpo: 'Moon', espaco: { cam: [[62, 6, 2.6], [56, 7, 2.5]], centro: [[0.95, 0.42], [0.85, 0.46]], emPe: [[0.34, 0.60], [0.28, 0.63]] }, dentro: mais(DA_ESQUERDA, {}, { fov: 42, lado: -0.40, vira: -37 }) },
  { id: 'comite', de: falaDe('credito', 2).t - 0.15, piloto: 'Moon', pose: [[0.11, -0.01], [0.05, 0.055], falaDe('credito', 2).fim, 2.2], dentro: mais(DE_FRENTE, { fov: 28, olha: -4.8, lado: -0.25, vira: 188 }, { fov: 21, olha: -3.4, lado: -0.17, vira: 185.4 }) },
  { id: 'aprovada', de: APROVADA - 0.25, corpo: 'Moon', espaco: { cam: [[50, 6, 2.5], [44, 7, 2.4]], centro: [[-0.10, 0.60], [-0.20, 0.64]] }, dentro: mais(DA_ESQUERDA, { fov: 38, lado: -0.42, olha: -27.4, vira: -37.6 }, { fov: 35, lado: -0.40, olha: -28, vira: -37 }) },
  { id: 'lro', de: falaDe('credito', 3).fim + 0.3, corpo: 'Moon', painel: true, sonda: { chave: 'Curso Credito', poe: 52, cam: [[26, 14, 2.5], [12, 8, 2.2]], tela: [[-0.62, 0.12], [-0.50, 0.10]], fov: 34 } },

  // Metade de Marte no escuro, e uma luz que ninguém chamou. Da janela, as duas lado a lado, iguais; a conferência esfria uma e a apaga
  { id: 'marte', de: INICIO.checagem - 0.4, face: -65, corpo: 'Mars', falsa: { tela: [[-0.02, 0.66, 1.7], [-0.40, 0.40, 1.3]], emPe: [[0.36, 0.62, 1.7], [0.14, 0.52, 1.3]] }, fora: { cam: [[90, 7, 3.1], [78, 9, 2.85]], centro: [[0.62, 0.04], [0.46, 0.0]], emPe: [[-0.02, -0.10], [-0.10, -0.14]], fov: 40, rola: [5, 0], nave: { tela: [[-1.75, -0.52, 0.42], [-0.86, -0.24, 1.15]], emPe: [[-1.25, 0.90, 0.6], [-0.34, 0.96, 1.4]], tam: 0.42 } } },
  { id: 'duas', de: corte('checagem', 0), falsa: true, corpo: 'Mars', espaco: { cam: [[80, 6, 2.9], [77, 6.5, 2.8]], centro: [[-0.62, 0.34], [-0.59, 0.35]], emPe: [[-0.30, 0.52], [-0.28, 0.53]] }, dentro: mais(VIDRO, { fov: 40, frente: 0.50, olha: -5.0, vira: -4 }, { fov: 38, frente: 0.52, olha: -5.2, vira: -4.5 }) },
  { id: 'espelho', de: falaDe('checagem', 0).fim + 0.45, falsa: true, piloto: 'Mars', pose: [[-0.16, 0.01], [0.05, 0.045], falaDe('checagem', 0).fim + 0.55, 1.4], dentro: mais(DE_FRENTE, { fov: 25, olha: -4.2, lado: 0.20, vira: 173.6 }, { fov: 20, olha: -3.0, lado: 0.14, vira: 175.4 }) }, // a dúvida: as duas no visor dele, sem voz
  { id: 'confere', de: corte('checagem', 1), foto: CONFERE + 0.8, falsa: true, corpo: 'Mars', espaco: { cam: [[76, 6.5, 2.8], [70, 7, 2.65]], centro: [[-0.58, 0.35], [-0.52, 0.37]], emPe: [[-0.28, 0.53], [-0.24, 0.55]] }, dentro: mais(VIDRO, { fov: 36, frente: 0.52, olha: -6.0, vira: -5 }, { fov: 33, frente: 0.55, olha: -7.2, vira: -5.6 }) }, // no fim, mais baixo: a legenda de duas linhas cabe embaixo do berço
  { id: 'fria', de: naFrase('checagem', 2, 1), foto: FALSA - 0.7, corpo: 'Mars', semLuas: true, falsa: { tela: [[0.78, 0.26, 0.95], [0.60, 0.20, 1.0]], emPe: [[0.24, 0.44, 0.95], [0.20, 0.40, 1.0]], tam: 0.056 }, fora: { cam: [[62, 5, 2.9], [58, 6, 2.8]], centro: [[-1.15, -0.35], [-1.06, -0.38]], emPe: [[-0.20, -0.50], [-0.16, -0.52]], fov: 38, nave: { tela: [[-0.80, 0.02, 0.62], [-0.42, 0.06, 0.80]], emPe: [[-0.55, 0.26, 0.70], [0.05, 0.32, 0.90]], tam: 0.30 } } }, // de fora: ao lado da nossa nave, ela falha e se apaga
  { id: 'marte-dentro', de: corte('checagem', 3), corpo: 'Mars', semLuas: true, espaco: { cam: [[70, 6, 2.6], [64, 7, 2.5]], centro: [[-0.95, 0.30], [-0.88, 0.34]] }, dentro: mais(PAINEL, { fov: 38, olha: -15.6 }, { fov: 33, olha: -17 }) }, // quem comprou, linha por linha
  { id: 'mro', de: falaDe('checagem', 3).fim + 0.1, corpo: 'Mars', painel: true, semLuas: true, sonda: { chave: 'Curso Antifraude', poe: 48, cam: [[-30, 8, 2.35], [-16, 12, 2.1]], tela: [[-0.42, 0.06], [-0.34, 0.08]], fov: 34 } },
  { id: 'um-dia', de: corte('checagem', 4), prazo: true, dentro: mais(NO_PRAZO, {}, { fov: 20 }) },

  { id: 'cinturao', de: INICIO.mesa - 0.4, corpo: 'Jupiter', semLuas: true, cinturao: true, ceu: 4.75 },
  { id: 'jupiter', de: falaDe('mesa', 0).t - 1.7, face: -60, corpo: 'Jupiter', painel: true, semLuas: true, fora: { cam: [[44, 4, 2.05], [36, 6, 1.90]], centro: [[0.62, -0.10], [0.42, -0.16]], fov: 46, nave: { tela: [[-1.62, -0.52, 0.7], [-1.16, -0.16, 1.2]], emPe: [[-1.25, 0.96, 0.8], [-0.34, 0.98, 1.8]], tam: 0.085 } } },
  { id: 'jupiter-painel', de: naFrase('mesa', 0, 1), foto: falaDe('mesa', 1).fim, tela: 'liga', corpo: 'Jupiter', espaco: { cam: [[58, 4, 3.3], [54, 5, 3.2]], centro: [[-0.72, 0.52], [-0.66, 0.55]] }, dentro: mais(DA_DIREITA, { fov: 40, olha: -25.5, vira: 13 }, { fov: 36, lado: 0.40, olha: -26.5, vira: 11 }) },
  { id: 'jupiter-dentro', de: corte('mesa', 2), foto: DIVIDE + 1.0, semLuas: true, corpo: 'Jupiter', espaco: { cam: [[50, 5, 4.7], [47, 5, 4.6]], centro: [[0.03, 0.32], [0.0, 0.33]] }, dentro: mais(VIDRO, { olha: -3.6 }, { fov: 47, frente: 0.60, olha: -4.2 }) },
  { id: 'o-nome', de: corte('mesa', 4), foto: falaDe('mesa', 4).fim - 0.2, tela: 'liga', corpo: 'Jupiter', espaco: { cam: [[54, 5, 3.2], [52, 5, 3.1]], centro: [[-0.66, 0.55], [-0.62, 0.57]] }, dentro: mais(PAINEL, { fov: 26 }, { fov: 24, olha: -19.2 }) }, // "isso se chama antecipação de recebíveis": o nome acende na tela, de frente
  // O dinheiro cai sobre o Sudeste, de noite; depois, do chão, chega ao telhado da fábrica, e o galpão acende
  { id: 'orbita', de: falaDe('mesa', 4).fim + 0.05, face: -43, corpo: 'Earth', noite: true, fora: { cam: [[-134, -36, 1.16], [-135, -33, 1.11]], mira: FABRICA, deitado: true, centro: [[0.06, -0.46], [0.02, -0.36]], fov: 42 } },
  { id: 'fabrica', de: TOQUE - 1.2, corpo: 'Earth', chao: 'dinheiro', fora: PINTADA },

  { id: 'saturno', de: INICIO.entrega - 0.4, corpo: 'Saturn', fora: { cam: [[58, -8, 4.5], [44, 10, 3.9]], centro: [[0.42, 0.06], [0.22, 0.0]], fov: 40, rola: [9, 3], nave: { tela: [[-1.62, 0.78, 0.7], [-1.04, 0.52, 1.3]], emPe: [[-1.25, 0.96, 0.8], [-0.34, 0.98, 1.8]], tam: 0.12 } } },
  // A luz da doca acende na mercadoria e no comprovante assinado; o celular do comprador toca, e ele responde; e a sonda do curso, enquanto o tempo passa
  { id: 'doca', de: corte('entrega', 1), foto: CHEGOU + 1, corpo: 'Earth', chao: 'doca', fora: PINTADA },
  { id: 'ligacao', de: palavra('entrega', 1, 'e a Checagem') - 0.12, foto: LIGA + 1.6, corpo: 'Earth', chao: 'liga', fora: PINTADA },
  { id: 'cassini', de: falaDe('entrega', 2).fim + 0.6, corpo: 'Saturn', painel: true, sonda: { chave: 'Curso Checagem', poe: 40, cam: [[-24, 12, 2.6], [-8, 6, 2.3]], tela: [[-0.60, 0.02], [-0.50, 0.05]], fov: 38 } },

  { id: 'urano', de: INICIO.monitoramento - 0.4, corpo: 'Uranus', semLuas: true, fora: { cam: [[86, 9, 3.0], [92, 7, 2.75]], centro: [[-0.70, 0.04], [-0.80, 0.0]], emPe: [[-0.24, 0.02], [-0.30, 0.0]], fov: 40, nave: { tela: [[0.52, -0.18, 1.0], [0.98, 0.02, 1.4]], emPe: [[-0.90, 0.96, 0.8], [0.40, 0.98, 1.8]], tam: 0.155, apagada: true } } },
  { id: 'vigia', de: palavra('monitoramento', 1, 'E alguém') - 0.15, piloto: 'Uranus', pose: [[-0.30, 0], [-0.11, -0.03], palavra('monitoramento', 1, 'E alguém'), 2.0], escuro: true, dentro: mais(DE_FRENTE, { fov: 29, lado: -0.27, vira: 188.5 }, { fov: 25, olha: -4.6, lado: -0.21, vira: 186.5 }) },
  { id: 'urano-dentro', de: corte('monitoramento', 2), painel: true, escuro: true, semLuas: true, corpo: 'Uranus', espaco: { cam: [[78, 6, 4.7], [75, 6, 4.5]], centro: [[-0.04, 0.30], [-0.06, 0.31]] }, dentro: mais(VIDRO, {}, { fov: 47, frente: 0.60, olha: -3.4 }) },
  // Dia noventa: o celular do comprador espera, e nada acontece. A cabine perde a luz, com todas as vendas na janela: qual delas? É a nossa, e só então
  // tudo fica vermelho, até o visor dele. A Cobrança liga: o celular toca, e o comprador atende
  { id: 'espera', de: corte('monitoramento', 3), foto: VENCE + 0.6, corpo: 'Earth', chao: 'espera', fora: PINTADA },
  { id: 'alerta', de: ATRASO - 0.3, corpo: 'Uranus', escuro: true, semLuas: true, espaco: { cam: [[74, 6, 4.5], [72, 6, 4.4]], centro: [[-0.40, 0.46], [-0.42, 0.48]] }, dentro: mais(VIDRO, { fov: 46, frente: 0.57, olha: -4.0, vira: -3 }, { fov: 43, frente: 0.60, olha: -4.3, vira: -3.5 }) },
  { id: 'e-nossa', de: NOSSA - 0.12, foto: NOSSA + 0.5, corpo: 'Uranus', escuro: true, semLuas: true, espaco: { cam: [[72, 6, 4.4], [71, 6, 4.4]], centro: [[-0.38, 1.44], [-0.40, 1.52]], emPe: [[-0.32, 0.88], [-0.34, 0.94]] }, dentro: mais(VIDRO, { fov: 25, frente: 0.47, olha: -8.6 }, { fov: 22, frente: 0.50, olha: -8.8 }) },
  { id: 'nossa', de: falaDe('monitoramento', 5).fim + 0.35, piloto: 'Uranus', pose: [[0.01, -0.025], [0.14, 0.08], falaDe('monitoramento', 5).fim + 0.55, 1.0], escuro: true, dentro: mais(DE_FRENTE, { fov: 27, olha: -4.8, lado: 0.23, vira: 172.8 }, { fov: 22, olha: -3.8, lado: 0.18, vira: 174.2 }) },
  { id: 'cobra', de: corte('monitoramento', 6), foto: COBRA + 0.6, corpo: 'Earth', chao: 'cobra', fora: PINTADA },
  { id: 'recupera', de: corte('monitoramento', 8), corpo: 'Uranus', escuro: true, semLuas: true, espaco: { cam: [[70, 6, 3.4], [68, 7, 3.3]], centro: [[-1.42, 0.62], [-1.38, 0.65]], emPe: [[-0.62, 0.66], [-0.58, 0.68]] }, dentro: mais(PAINEL, { fov: 34, olha: -17 }, { fov: 31 }) },

  // Dia noventa e dois. O dinheiro sai do comprador e entra em Júpiter, direto, sem passar pela nave. Nela, o vermelho acaba e a venda vira ouro, no rosto do comandante
  { id: 'paga', de: INICIO.ri - 0.4, foto: [[0, falaDe('ri', 0).t + 0.4], [PAGOU, PAGOU + 0.25]], corpo: 'Earth', chao: 'paga', fora: PINTADA },
  { id: 'fundo', de: palavra('ri', 1, 'direto') - 0.15, foto: NO_FUNDO - 0.25, face: -60, corpo: 'Jupiter', leva: NO_FUNDO, fora: { cam: [[38, 5, 2.7], [44, 6, 2.5]], centro: [[-0.62, -0.08], [-0.52, -0.10]], emPe: [[-0.46, -0.10], [-0.40, -0.12]], fov: 40 } }, // Júpiter é a Mesa: foi de lá que o fundo adiantou
  { id: 'virou', de: PASSA - 0.65, foto: PASSA + 0.5, dentro: mais(VIDRO, { fov: 40, frente: 0.55, olha: -5.4 }, { fov: 36, frente: 0.60, olha: -5.0 }) },
  { id: 'ouro', de: corte('ri', 2), foto: falaDe('ri', 2).t + 0.3, piloto: 'Pluto', pose: [[0.10, -0.02], [0.17, 0.075], falaDe('ri', 2).t - 0.05, 1.2], dentro: mais(DE_FRENTE, { fov: 27, lado: 0.24, vira: 172.6 }, { fov: 24, lado: 0.20, vira: 173.8 }) },
  { id: 'ri-painel', de: corte('ri', 3), foto: falaDe('ri', 3).fim + 0.1, face: -60, tela: 'ganho', corpo: 'Pluto', espaco: { cam: [[70, 6, 3.4], [66, 7, 3.3]], centro: [[-0.74, 0.50], [-0.70, 0.53]] }, dentro: mais(PAINEL, { fov: 31, olha: -19 }, { fov: 28 }) }, // "a diferença cobre custos e perdas"
  { id: 'plutao-dentro', de: falaDe('ri', 4).t - 0.15, painel: true, corpo: 'Pluto', espaco: { cam: [[64, 6, 4.7], [60, 7, 4.5]], centro: [[-0.04, 0.30], [-0.06, 0.31]] }, dentro: mais(VIDRO, {}, { fov: 48, frente: 0.60, olha: -3.2 }) },
  { id: 'terra', de: INICIO.academia - 0.4, face: -50, corpo: 'Earth', painel: true, fora: { cam: [[66, 9, 2.35], [55, 12, 2.15]], centro: [[-0.16, -1.05], [-0.28, -0.98]], emPe: [[0.04, -0.16], [-0.04, -0.10]], fov: 42, nave: { tela: [[0.98, 0.52, 0.7], [-0.62, 0.36, 1.2]], emPe: [[1.30, 0.98, 0.55], [-0.30, 0.90, 0.9]], tam: 0.11 } } },
  { id: 'hubble', de: SETE, face: -50, corpo: 'Earth', painel: true, sonda: { chave: 'Curso FIDC', poe: 58, cam: [[-24, -5, 2.6], [-14, -8, 2.4]], tela: [[-0.55, 0.08], [-0.48, 0.08]], fov: 34 } },
  { id: 'landsat', de: SETE + UM_SATELITE, corpo: 'Earth', painel: true, sonda: { chave: 'Curso Etica', poe: 40, cam: [[-24, 10, 2.5], [-33, 8, 2.35]], tela: [[-0.60, 0.04], [-0.54, 0.02]], fov: 34 } },
  { id: 'tdrs', de: SETE + UM_SATELITE * 2, corpo: 'Earth', painel: true, sonda: { chave: 'Curso Conselho', poe: 70, cam: [[-22, 6, 2.6], [-10, 4, 2.4]], tela: [[-0.55, 0.10], [-0.48, 0.08]], fov: 34 } },
  // Travessia feita: a vista da abertura, agora acesa, e o dia nasce até o fim da frase
  { id: 'folha-paga', de: INICIO.registro - 0.4, corpo: 'Earth', chao: 'folha', fora: PINTADA },

  // "O comando é seu": o comandante estende a mão para quem olha, com uma luz nova na palma e o Sol da B4 atrás. Depois, a câmera recua até a vista da exploração
  { id: 'comando', de: INICIO.livre - 0.3, corpo: 'Earth', semLuas: true, comandante: { cam: [[2.02, -0.10, 0.12], [1.90, -0.14, 0.10]], mira: [[1.10, -0.42, 0.10], [1.10, -0.43, 0.10]], fov: 38, emPe: [[[2.06, -0.44, 0.46], [1.98, -0.46, 0.43]], [[1.10, -0.50, 0.26], [1.10, -0.51, 0.24]]] } },
  { id: 'fim', de: falaDe('livre', 1).t - 0.1, foto: TOTAL - 0.1, final: true }
];

const AJUSTE = process.env.REACT_APP_AJUSTE && typeof window !== 'undefined' ? window.__ajuste || {} : {};
export const PLANOS = LISTA.map((p, n) => ({ ...p, ...AJUSTE[p.id], ate: LISTA[n + 1]?.de ?? TOTAL }));
// O gesto do comandante no contraplano: olha para a luz, para a janela, de uma luz para a outra
export function gestoEm({ pose }, t) {
  if (!pose) return undefined;
  const [de, para, quando, dura] = pose, u = smootherstep(t, quando, quando + dura);
  return de.map((x, n) => lerp(x, para[n], u));
}
// Se o traje não carregou, o contraplano vira a vista da cadeira
export const SEM_PILOTO = Object.fromEntries(PLANOS.filter((p) => p.piloto).map((p) => [p.id, { ...p, piloto: null, dentro: null }]));
// O plano que está na tela, ou null na chegada, que é do trilho
export const planoEm = (t) => PLANOS.find(({ de, ate, trilho }) => !trilho && t >= de && t < ate) || null;
// O nome da parada troca junto com o corte, que vem um pouco antes ou depois do capítulo
export const paradaEm = (t) => {
  const p = planoEm(t);
  return capituloEm(p ? (p.de + p.ate) / 2 : t);
};

// Com movimento reduzido, cada plano é uma foto: a cena inteira para no instante que o representa, e só a voz, a legenda e
// os cortes seguem. A chegada é uma tomada só; aqui vira cinco: [desde, instante]. E o celular do comprador, duas: à espera e pago
const NA_CHEGADA = [
  [DESCE, falaDe('prologo', 2).t + 1],
  [falaDe('prologo', 3).t - 0.3, falaDe('prologo', 3).t + 2.4],
  [INICIO.chegada, falaDe('chegada', 0).t + 1.6],
  [falaDe('chegada', 1).t - 0.3, falaDe('chegada', 1).t + 1.2],
  [ABERTURA.porta, ABERTURA.aberta + 0.1]
];
export function fotoDe(t) {
  const p = planoEm(Math.min(t, TOTAL - 0.01)), foto = p ? p.foto ?? lerp(p.de, p.ate, 0.6) : NA_CHEGADA;
  return Array.isArray(foto) ? foto.filter(([desde]) => t >= desde).pop()[1] : foto;
}

// O painel dos cursos entra no primeiro plano que o pede e sai no corte para o primeiro que não pede: [de, até]
export const PAINEL_DOS_CURSOS = Object.fromEntries(CAPITULOS.map(({ id, inicio, fim }) => {
  const dela = PLANOS.filter((p) => p.painel && p.de >= inicio - 0.6 && p.de < fim - 0.6);
  return [id, dela.length ? [dela[0].de, dela[dela.length - 1].ate] : null];
}));

// O cinturão de asteroides, a caminho de Júpiter: onde o trecho começa e onde acaba
// Chega de lado, e não na linha do Sol: a luz pega as pedras de viés, e elas ganham volume
export const CINTURAO = (jupiter) => {
  const a = Math.atan2(jupiter.z, jupiter.x);
  // graus: quanto falta, na órbita, para chegar a Júpiter; longe: a distância até o Sol
  const em = (graus, longe, y) => new THREE.Vector3(Math.cos(a - degToRad(graus)) * longe, y, Math.sin(a - degToRad(graus)) * longe);
  return [em(17, 65, 0.5), em(7.5, 73, 0.7)];
};

const andar = (de, ate, u) => de.map((v, k) => lerp(v, ate[k], u));
export const andamento = (plano, t) => clamp((t - plano.de) / (plano.ate - plano.de), 0, 1);

// Onde ficam as luzes da cabine, em metros a partir da cadeira: a nossa, no berço, no alto da viseira do painel; a falsa, ao lado
// dela, do lado de fora do vidro
export const BERCO = new THREE.Vector3(0, -0.150, -1.38), LUZ_FALSA = new THREE.Vector3(0.28, -0.07, -1.95);
// De a até c, puxada por b (curva de Bézier de três pontos)
export const curvaEntre = (a, b, c, u) => a.clone().multiplyScalar((1 - u) ** 2).addScaledVector(b, 2 * u * (1 - u)).addScaledVector(c, u * u);

// Para onde e com que lente se olha dentro da cabine. desvio: quanto o olhar saiu do da cadeira, igual para a cabine e para o espaço
export function quadroDeDentro(plano, t, emPe, aspecto = 16 / 9) {
  const [a, b] = plano?.dentro || [CADEIRA, CADEIRA];
  const u = plano?.dentro ? smoothstep(andamento(plano, t), -0.25, 1.25) : 0; // quase constante: corta em movimento
  const q = Object.fromEntries(Object.keys(CADEIRA).map((k) => [k, lerp(a[k], b[k], u)]));
  // De lado, a tela da cabine vai de ponta a ponta do quadro: numa janela mais estreita que 16:9, a lente abre até caber a mesma largura
  if (!emPe && q.lado) {
    const maisEstreita = Math.max(16 / 9 / aspecto, 1);
    q.fov = 2 * radToDeg(Math.atan(Math.tan(degToRad(q.fov / 2)) * maisEstreita));
  }
  // Em pé a tela é estreita: a lente abre e a câmera se mexe menos
  if (emPe && plano?.painel && q.lado) Object.assign(q, VIDRO, { fov: lerp(60, 54, u), frente: lerp(0.35, 0.53, u) }); // o painel dos cursos cobre a mesa da nave: em vez dela, a janela
  if (emPe && plano?.prazo) q.fov = 2 * radToDeg(Math.atan((Math.tan(degToRad(q.fov / 2)) * 1.15) / aspecto)); // a mesma tela, de beira a beira
  else if (emPe && plano?.piloto) Object.assign(q, { fov: q.fov * 1.45, lado: q.lado * 0.4, vira: 180 + (q.vira - 180) * 0.4 });
  else if (emPe) {
    const olha = -6.5 + (q.olha + 6.7) * 0.8;
    const fov = Math.max(71 - (60 - q.fov) * 0.62, q.frente > 0.42 ? 58 : 0); // junto do vidro, uma lente mais fechada cortaria as palavras da tela, embaixo
    Object.assign(q, { fov, frente: q.frente * 0.45, olha, lado: 0, vira: 0 });
  }
  // Desfaz o olhar da cadeira e põe o deste plano no lugar
  const base = emPe ? -6.5 : CADEIRA.olha;
  const semODaCadeira = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), degToRad(-base));
  const oDoPlano = new THREE.Quaternion().setFromEuler(new THREE.Euler(degToRad(q.olha), degToRad(q.vira), 0, 'YXZ'));
  q.desvio = semODaCadeira.multiply(oDoPlano);
  return q;
}

// Direção horizontal do corpo até o Sol, e a que fica a 90 graus dela
export function eixosDoSol(centro) {
  const paraOSol = centro.lengthSq() > 1e-6 ? new THREE.Vector3(-centro.x, 0, -centro.z).normalize() : new THREE.Vector3(0, 0, 1);
  return { paraOSol, lado: new THREE.Vector3(-paraOSol.z, 0, paraOSol.x) };
}
export const direcaoDe = ({ paraOSol, lado }, ang, alt) => {
  const a = degToRad(ang), h = degToRad(alt);
  return paraOSol.clone().multiplyScalar(Math.cos(a) * Math.cos(h)).addScaledVector(lado, Math.sin(a) * Math.cos(h)).addScaledVector(CIMA, Math.sin(h));
};
// Gira a câmera até o alvo cair no ponto pedido da tela
function enquadrar(pos, alvo, [x, y], fov, rola = 0, cima = CIMA) {
  const T = Math.tan(degToRad(fov / 2)), giro = new THREE.Quaternion().setFromRotationMatrix(vista.lookAt(pos, alvo, cima));
  const volta = Math.atan(x * T), sobe = -Math.atan(y * T * Math.cos(volta));
  return giro.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(sobe, volta, degToRad(rola), 'YXZ')));
}

// O nariz da nave aponta para onde ela anda na tela, e ela aparece sempre de três quartos: vista bem de trás ou bem de
// frente, a cápsula vira um disco
function rumoNaTela(a, b, largura, giro) {
  const x = (b[0] - a[0]) * largura, y = b[1] - a[1], z = clamp((a[2] - b[2]) / Math.max(a[2], b[2]), -0.45, 0.45);
  const k = Math.sqrt(1 - z * z) / Math.hypot(x, y); // o vetor sai com tamanho 1
  return new THREE.Vector3(x * k, y * k, z).applyQuaternion(giro);
}

// Câmera e nave de um plano de fora. Em pé, a lente abre e tudo se aproxima do meio da tela; em tela quase quadrada, só a nave
export function vooDeFora(plano, t, corpo, emPe, aspecto = 16 / 9) {
  const { cam, centro: naTela, emPe: noCelular, mira, deitado, fov: lente, rola = [0, 0], nave } = plano.fora, u = andamento(plano, t);
  const { centro, raio, pontoEm } = corpo(plano.corpo);
  // No Sol, que está na origem, o ângulo é contado a partir da direção do corpo indicado em de_
  const eixos = eixosDoSol(plano.corpo === 'Sun' ? corpo(plano.de_).centro.clone().negate() : centro);
  const [ang, alt, longe] = andar(cam[0], cam[1], u), fov = emPe ? lente * 1.52 : lente;
  const pos = centro.clone().addScaledVector(direcaoDe(eixos, ang, alt), longe * raio);
  const [x, y] = andar(...(emPe && noCelular ? noCelular : naTela), u);
  const alvo = mira ? pontoEm(...mira) : centro, ondeNaTela = emPe && !noCelular ? [x * 0.35, y * 0.8] : [x, y];
  const cima = deitado ? pos.clone().sub(centro).normalize() : CIMA;
  const giro = enquadrar(pos, alvo, ondeNaTela, fov, lerp(rola[0], rola[1], u), cima);
  if (!nave) return { pos, giro, fov };
  // A nave: o caminho dela na tela, apertado para dentro numa tela mais estreita que 16:9
  const T = Math.tan(degToRad(fov / 2)), largura = emPe ? 0.42 : Math.min((aspecto * 9) / 16, 1);
  const [parte, chega] = (emPe && nave.emPe) || nave.tela;
  const lugar = (q) => {
    const [nx, ny, nz] = andar(parte, chega, q);
    const p = new THREE.Vector3(nx * largura * T * nz, ny * (emPe ? 0.75 : 1) * T * nz, -nz).multiplyScalar(raio).applyQuaternion(giro).add(pos);
    // Rasante: perto do chão a nave desliza por cima dele, em vez de atravessar
    const daqui = p.clone().sub(centro), alto = daqui.length() / raio;
    return centro.clone().add(daqui.setLength((1.07 + Math.log1p(Math.exp((alto - 1.07) / 0.03)) * 0.03) * raio));
  };
  const escala = (nave.tam * (emPe ? 0.8 : 1) * 2 * T * parte[2] * raio) / 1.1;
  return { pos, giro, fov, nave: lugar(u), escala, apagada: Boolean(nave.apagada), rumo: rumoNaTela(parte, chega, largura, giro) };
}

// O que se vê pela janela num plano de dentro, armado para ele: o corpo no lugar pedido da tela, na lente do plano
export function vooDaJanela(plano, t, corpo, fov, emPe) {
  const { cam, centro: naTela, emPe: noCelular } = plano.espaco, u = andamento(plano, t), { centro, raio } = corpo(plano.corpo);
  const [ang, alt, longe] = andar(cam[0], cam[1], u), onde = andar(...((emPe && noCelular) || naTela), u);
  const pos = centro.clone().addScaledVector(direcaoDe(eixosDoSol(centro), ang, alt), longe * raio);
  return { pos, giro: enquadrar(pos, centro, onde, fov) };
}

// Câmera perto do satélite de um curso. A distância é em tamanhos dele; volta 0 = o corpo exatamente atrás
export function vooDaSonda(plano, t, corpo, emPe) {
  const { chave, cam, tela, fov: lente } = plano.sonda, u = andamento(plano, t);
  const { centro } = corpo(plano.corpo), { centro: sonda, raio } = corpo(chave);
  const fora = sonda.clone().sub(centro).normalize(), lado = CIMA.clone().cross(fora).normalize(), cima = fora.clone().cross(lado);
  const [volta, alt, longe] = andar(cam[0], cam[1], u), a = degToRad(volta), h = degToRad(alt), fov = emPe ? lente * 1.5 : lente;
  const direcao = fora.multiplyScalar(Math.cos(a) * Math.cos(h)).addScaledVector(lado, Math.sin(a) * Math.cos(h)).addScaledVector(cima, Math.sin(h));
  const pos = sonda.clone().addScaledVector(direcao, longe * raio * 1.7);
  const [x, y] = andar(tela[0], tela[1], u);
  return { pos, giro: enquadrar(pos, sonda, emPe ? [0, 0.42] : [x, y], fov), fov };
}

// A nave no meio das pedras, vista de trás e de lado: por trás, a cápsula é um disco. Ela fica num terço do quadro e Júpiter,
// crescendo, no outro; em pé, ela embaixo e ele em cima
export function vooNoCinturao(plano, t, corpo, emPe) {
  const u = andamento(plano, t), [de, ate] = CINTURAO(corpo('Jupiter').centro);
  const rumo = ate.clone().sub(de).normalize(), lado = rumo.clone().cross(CIMA).normalize();
  const nave = de.clone().lerp(ate, 0.10 + 0.55 * u).addScaledVector(lado, Math.sin(u * 3.0) * 0.16).addScaledVector(CIMA, Math.sin(u * 2.2 + 0.6) * 0.10);
  // Onde a câmera fica em relação à nave: atrás dela, para o lado e acima
  const atras = lerp(0.58, 0.80, u);
  const afastada = emPe ? lerp(0.26, 0.24, u) : lerp(0.80, 0.74, u), acima = emPe ? lerp(0.52, 0.58, u) : lerp(-0.02, 0.12, u);
  const pos = nave.clone().addScaledVector(rumo, -atras).addScaledVector(lado, afastada).addScaledVector(CIMA, acima);
  const alvo = nave.clone().sub(pos).normalize().add(rumo).add(pos); // no meio do caminho entre a nave e o rumo dela
  const inclina = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), degToRad(lerp(-7, 4, u)));
  const giro = new THREE.Quaternion().setFromRotationMatrix(vista.lookAt(pos, alvo, CIMA)).multiply(inclina);
  return { pos, giro, fov: emPe ? 74 : 50, nave, escala: 0.15, apagada: false, rumo };
}

// O fim: do Sol, com a marca, a câmera recua até a vista que o visitante recebe, enquanto a Dora passa o comando
export function vooFinal(plano, t, final, fovDeFora, emPe) {
  const u = smootherstep(t, plano.de + 0.2, TOTAL - 1.6);
  const longe = final.pos.length(), alto = Math.asin(final.pos.y / longe), h = lerp(degToRad(7), alto, u);
  const perto = 23 * (emPe ? 1.45 : 1); // no celular em pé, a marca inteira também cabe
  const d = Math.exp(lerp(Math.log(perto), Math.log(longe), u)); // recuo em razão constante: não dispara nem arrasta
  const pos = new THREE.Vector3(0, Math.sin(h), Math.cos(h)).multiplyScalar(d);
  return { pos, giro: new THREE.Quaternion().setFromRotationMatrix(vista.lookAt(pos, final.alvo, CIMA)), fov: fovDeFora };
}
