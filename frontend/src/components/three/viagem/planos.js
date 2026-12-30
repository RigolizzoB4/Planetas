// A montagem do filme: um plano por linha, cortados nas falas da Dora. Cada um vale até o começo do seguinte.
//   dentro  a cabine: { fov, frente, alto, lado, olha, vira } no começo e no fim do plano (metros e graus, a partir da cadeira).
//           piloto: contraplano, com o comandante na cadeira e o que ele vê refletido no visor; pose: o gesto dele, em [de, para, quando, quanto dura]; de e para são [quanto ele vira, quanto se inclina], em radianos
//   espaco  num plano de dentro, o que se vê pela janela: o corpo do plano, armado com cam e centro, como em fora. Sem ele, o que a nave tem à frente
//   fora    um corpo visto de fora. cam: [ângulo até o Sol, altura, distância] em graus e raios do corpo; centro: onde o
//           corpo fica na tela (ou, com mira: [longitude, latitude], onde fica esse ponto dele); nave: [x, y, distância
//           da câmera] e tam, a altura dela no quadro; deitado: o alto do quadro é o céu daquele lugar, e não o norte; emPe: outro centro ou outro caminho, para a tela de celular
//   sonda   de perto do satélite de um curso, com o corpo atrás. poe: em que ângulo da órbita ele está; cam: [volta, altura, distância]
//   chegada num mundo novo, o planeta na frente do letreiro dele (../mundos e passagens.js); nave: o caminho dela no cartaz
//   trilho  a chegada até a porta: quem conduz é voo.js
//   chao    o que foi pintado (fabrica.js): a fábrica, o contrato na tela, as notas, a estrada, a doca do comprador e a mesa das provas; cada nome é uma cena de lá
//   leva    o instante em que o dinheiro, vindo da direita, entra no corpo do plano
//   comandante  o fim: ele, sentado na porta aberta, chama para dentro. vira: quantos graus a porta gira, a partir do lado oposto ao Sol; terra: onde ela fica, em raios dela (terraEmPe, no celular em pé); cam e mira: tudo a partir da nave: [para fora da porta, para a direita, altura]
//   prazo   de perto de uma das telas dos lados: a dos dias que faltam, à direita, ou o mapa da rota, à esquerda; painel: de perto da do meio, onde acende o que a voz conta
//   anda    [quando, quanto dura]: a câmera espera parada e só então se move; sem ele, ela anda devagar o plano inteiro
//   ritmo   [[quando, quanto], ...]: quanto do caminho a câmera já fez em cada instante, sem nunca parar entre um e outro. É o que junta num movimento só o que seriam dois cortes na mesma imagem:
//           cortar de um enquadramento para outro quase igual parece um tremido, uma falha
//   funde   em quantos segundos o plano anterior some por cima deste (fusao.js): quando os dois mostram o mesmo corpo, e a câmera não tem como ir de um ao outro
//   sistema o Sol e todos os planetas, com as órbitas
//   quadro  de que lado da tela fica o quadro que a Dora comenta (ui/Quadro.jsx): 'e' ou 'd'. O corpo passa do outro lado; em pé, embaixo dele
//   semLuas sem as luas do corpo no quadro (as de Urano só têm mapa de metade: a sonda que passou por lá viu o sul delas)
//   ceu     quanto o céu gira para este plano, em radianos: a Via Láctea atrás de um quadro que seria só preto; soCeu: nada além dela
//   foto    o instante que representa o plano para quem pediu menos movimento
// Na tela, 1 é meia altura do quadro, a partir do centro. Os números vão do começo ao fim do plano, sempre em movimento.
// Eixo: na ida, a nave anda da esquerda para a direita; na volta, ao contrário.
import * as THREE from 'three';
import { CAPITULOS, INICIO, TOTAL, capituloEm, falaDe, palavra } from './capitulos';
import { DESCE, ABERTURA } from './voo';
import { ambienteDe } from '../mundos';

export { palavra };
const { lerp, degToRad, radToDeg, smootherstep, smoothstep, clamp } = THREE.MathUtils;
const CIMA = new THREE.Vector3(0, 1, 0);
const vista = new THREE.Matrix4();
const corte = (id, n) => falaDe(id, n).t - 0.3; // a imagem chega um pouco antes da voz
const naFrase = (id, n, k) => falaDe(id, n).frases[k].t - 0.1; // dentro de uma fala, o corte cai na virada da frase: a legenda não muda de lugar no meio dela

export const PARTEM = palavra('prologo', 1, 'matéria-prima'); // "precisa de matéria-prima em quinze": as três luzes saem da fábrica
export const APROVADA = palavra('credito', 2, 'aprovou'); // depois da espera pelo Comitê
export const NEGOU = falaDe('verdade', 1).t + 0.25, FALSA = palavra('verdade', 2, 'falsa'); // "nunca compramos": a falsa perde a cor; em "falsa", ela se apaga
export const DIVIDE = palavra('fundo', 1, 'compra') + 0.15; // "o fundo compra as duas luzes": o dinheiro dele sai de Júpiter
export const DINHEIRO = falaDe('fundo', 2).t; // "dia quinze: a nova produção começa"
export const TOQUE = DINHEIRO - 0.35; // antes da voz, a luz toca o telhado: a frase já é dita com o galpão aceso
export const PRIMEIRA = palavra('entrega', 0, 'ligar'), LIGA = palavra('entrega', 2, 'liga'), RESPONDE = falaDe('entrega', 3).t - 0.2, CHEGOU = falaDe('entrega', 3).frases[1].t - 0.15, ENTREGOU = corte('entrega', 4); // a Checagem liga de novo, o comprador atende, e a doca acende na mercadoria; e o quadro que compara o que ele ditou
export const ASSINA = palavra('contrato', 0, 'assina na'), SELA = falaDe('contrato', 0).fim + 0.35; // a assinatura corre na tela, e o selo a confirma
export const TRAVA = palavra('verdade', 2, 'trava'), LIBERA = palavra('mesa', 1, 'libera'), E_MAIL = palavra('mesa', 1, 'fábrica') - 0.3; // "tudo trava": a luz da nave cai pela metade, e só volta quando a Diretoria libera
export const PROVAS = [palavra('cobranca', 3, 'contrato'), palavra('cobranca', 3, 'XML'), palavra('cobranca', 3, 'nome'), palavra('cobranca', 3, 'canhoto')]; // cada prova ganha a luz dela, na mesa
export const ASSINATURA = palavra('cobranca', 3, 'assinatura'), EU_PAGO = falaDe('cobranca', 4).frases[1].t; // o nome dele, no canhoto; e, depois do silêncio, a decisão
export const NO_REGISTRO = [palavra('registro', 0, 'paga'), palavra('registro', 0, 'maior'), palavra('registro', 0, 'falsa')]; // ao amanhecer: as duas pagas descem em ouro, e a falsa some no céu
export const FALHAS = [palavra('credito', 5, 'falsa'), palavra('checagem', 0, 'terceira')], GARANTE = palavra('comercial', 3, 'garante'); // quem assiste vê antes da nave: a terceira luz falha de leve
export const falha = (t, ...quando) => quando.reduce((k, q) => (t > q && t < q + 0.34 ? Math.min(k, 1 - 0.7 * Math.sin(((t - q) / 0.34) * Math.PI) ** 2) : k), 1); // ela fraqueja e volta, em um terço de segundo: apagada de uma vez, com um terço da tela, parecia defeito do vídeo
export const VENCE = falaDe('atraso', 0).t, UMA_PAGA = palavra('atraso', 1, 'paga'); // "dia noventa"; e a luz menor vira dinheiro
export const ATRASO = palavra('atraso', 2, 'Sino') - 0.2, NOSSA = falaDe('atraso', 3).t; // "o Sino toca": a cabine perde a luz; "a maior atrasou": tudo fica vermelho
export const COBRA = palavra('cobranca', 1, 'A Cobrança') - 0.1, ATENDE = falaDe('cobranca', 2).t - 0.35; // a Cobrança liga: o celular do comprador toca; e ele atende
export const DIA_92 = falaDe('ri', 0).t, PAGOU = palavra('ri', 1, 'paga'), NO_FUNDO = falaDe('ri', 1).fim + 0.35; // o celular dele avisa, e o dinheiro sai, direto para Júpiter, de onde o fundo tinha adiantado
export const PASSA = falaDe('ri', 2).t - 1.35, APAGA = falaDe('ri', 2).fim + 0.35; // sem voz, na nave, o vermelho acaba: a venda virou dinheiro. Cumprida, ela se apaga
export const RECUA = falaDe('livre', 1).t - 0.2, CHEGA = RECUA + 3.2; // "agora, quem confere é você": a câmera recua até o sistema inteiro, como o site o mostra, e fica nele cinco segundos
export const OFERECE = falaDe('livre', 2).t - 0.3; // "faça os cursos": só aqui, no fim, a tela vira o site, e os cursos entram
export const FABRICA = [-49.6, -21.9]; // longitude e latitude. É um exemplo: um ponto qualquer do interior paulista

const CADEIRA = { fov: 60, frente: 0, alto: 0, lado: 0, olha: -6.7, vira: 0 };
const VIDRO = { ...CADEIRA, fov: 52, frente: 0.55, olha: -2.6 }; // perto da janela: o planeta manda, as luzes da carga ficam embaixo dele e a legenda, embaixo delas
const NO_BERCO = { ...CADEIRA, fov: 27, frente: 0.55, olha: -7.4 }; // as luzes no berço, de perto
const NO_PRAZO = { fov: 25, frente: 0.45, alto: -0.10, lado: 0.50, olha: -26, vira: -3.9 }; // a tela da direita, de frente e de perto: os dias que faltam
const NO_PAINEL = { ...CADEIRA, fov: 27, frente: 0.45, alto: -0.10, olha: -25.6 }; // a tela do meio, de perto: o que acende com a voz
const DE_FRENTE = { fov: 32, frente: 2.02, alto: 0.02, lado: 0.26, olha: -5.6, vira: 172 }; // do lado de fora do vidro, para o comandante
const mais = (base, ...ajustes) => ajustes.map((a) => ({ ...base, ...a }));
const PINTADA = { cam: [[-140, -30, 2.4], [-140, -30, 2.4]], centro: [[0, 0], [0, 0]], fov: 45 }; // a pintura cobre o quadro: daqui só vale a lente

// Os satélites dos cursos, cada um do melhor ângulo dele; aqui, só paisagem: curso é assunto do fim
const SONDAS = {
  Mercury: { chave: 'Curso Comercial', poe: 50, cam: [[33, 10, 2.8], [22, 7, 2.5]], tela: [0.86, 0.0], fov: 34 },
  Moon: { chave: 'Curso Credito', poe: 52, cam: [[26, 14, 2.5], [12, 8, 2.2]], tela: [0.84, 0.06], fov: 34 },
  Mars: { chave: 'Curso Antifraude', poe: 48, cam: [[-30, 8, 2.35], [-16, 12, 2.1]], tela: [0.80, 0.04], fov: 34 },
  Saturn: { chave: 'Curso Checagem', poe: 40, cam: [[-24, 12, 2.6], [-8, 6, 2.3]], tela: [0.80, 0.02], fov: 38 },
  Earth: { chave: 'Curso Etica', poe: -40, face: -155, cam: [[30, 9, 2.5], [36, 8, 2.35]], tela: [0.80, 0.02], fov: 34 } // o painel de frente e com o Sol por trás: batendo de frente, ele fica rosa
};
// O que passa atrás do quadro. x: de que lado o corpo fica (1 = direita). O lado aceso dele é o que olha para o quadro: a beira clara contra o céu
// preto desenha o corpo inteiro. Em pé, o quadro ocupa a metade de cima, e o corpo, a de baixo
const embaixo = (y, dy = 0.05) => [[0.06, y], [-0.02, y + dy]];
const FUNDOS = {
  cheio: (x) => ({ fora: { cam: [[-62 * x, 9, 3.3], [-54 * x, 11, 3.1]], centro: [[1.18 * x, 0.02], [1.10 * x, 0]], emPe: embaixo(-0.52), fov: 38 } }),
  longe: (x) => ({ fora: { cam: [[-58 * x, 8, 5.4], [-52 * x, 9, 5.0]], centro: [[1.02 * x, 0.06], [0.94 * x, 0.03]], emPe: embaixo(-0.46), fov: 38 } }),
  canto: (x) => ({ fora: { cam: [[-58 * x, 8, 6.2], [-52 * x, 9, 5.9]], centro: [[1.36 * x, 0.06], [1.30 * x, 0.03]], emPe: embaixo(-0.56), fov: 38 } }), // para o quadro largo
  meia: (x) => ({ fora: { cam: [[-98 * x, 7, 2.9], [-90 * x, 9, 2.75]], camEmPe: [[-52, 7, 2.9], [-46, 9, 2.75]], centro: [[1.26 * x, 0.0], [1.18 * x, -0.03]], emPe: embaixo(-0.56), fov: 38 } }),
  borda: (x) => ({ fora: { cam: [[-72 * x, 5, 1.80], [-64 * x, 7, 1.70]], centro: [[2.26 * x, -0.10], [2.14 * x, -0.12]], emPe: embaixo(-1.42, 0.08), fov: 40 } }),
  chao: () => ({ fora: { cam: [[82, 14, 1.34], [70, 12, 1.30]], centro: [[0.10, -3.35], [0, -3.28]], emPe: embaixo(-2.35, 0.05), fov: 44, rola: [2, -1] } }),
  // Saturno: os anéis pedem mais distância, para não passarem por trás das palavras
  aneis: (x) => ({ fora: { cam: [[-60 * x, 12, 4.4], [-54 * x, 14, 4.1]], centro: [[1.25 * x, 0.02], [1.16 * x, 0]], emPe: embaixo(-0.52), fov: 38 } }),
  rasante: (x) => ({ fora: { cam: [[-80 * x, 18, 2.6], [-72 * x, 20, 2.5]], centro: [[1.70 * x, -0.30], [1.60 * x, -0.28]], emPe: embaixo(-0.80), fov: 40, rola: [4, 0] } }),
  ceu: () => ({ soCeu: true, ceu: 2.05 }),
  sonda: (x, corpo) => { const { face = FACE[corpo], tela: [lado, alto], ...sonda } = SONDAS[corpo]; return { face, sonda: { ...sonda, tela: [[(lado + 0.06) * x, alto], [(lado - 0.04) * x, alto + 0.02]] } }; },
  // Lugares e objetos. As pinturas têm o assunto de um lado só, e o outro escurece para o quadro (fabrica.js)
  ...Object.fromEntries(['papeis', 'nota', 'mesa', 'tablet', 'recibo', 'estrada', 'noturna'].map((chao) => [chao, () => ({ corpo: 'Earth', chao, fora: PINTADA })])),
  mapa: () => ({ prazo: true, dentro: mais(NO_PRAZO, { lado: -0.50, vira: 13.4, fov: 31 }, { lado: -0.50, vira: 12.6, fov: 29 }) }), // a rota, na tela da esquerda: pede o quadro à esquerda
  relogio: () => ({ prazo: true, dentro: mais(NO_PRAZO, { vira: -13.4, fov: 31 }, { vira: -12.6, fov: 29 }) }), // os dias, na da direita: pede o quadro à direita
  cabine: (x) => ({ espaco: { cam: [[58 * x, 5, 3.4], [54 * x, 6, 3.2]], centro: [[0.70 * x, 0.50], [0.66 * x, 0.52]], emPe: [[0.10, -0.10], [0.08, -0.08]] }, dentro: mais(VIDRO, { fov: 40, frente: 0.50, olha: -4.1, lado: -0.33 * x }, { fov: 37, frente: 0.53, olha: -4.9, lado: -0.31 * x }) }), // as luzes no berço e o corpo na janela
  // O comandante escuta: ele num terço do quadro, o quadro da Dora no outro
  capacete: (x, corpo, de, ate) => ({ piloto: corpo, pose: [[-0.10 * x, 0.0], [0.06 * x, 0.04], de + (ate - de) * 0.35, Math.min((ate - de) * 0.4, 1.8)], dentro: mais(DE_FRENTE, { fov: 34, olha: -5.2, lado: 0.12, vira: 172 + 13 * x }, { fov: 31, olha: -4.8, lado: 0.10, vira: 172.8 + 12 * x }) })
};
const FACE = { Callisto: -55, Ganymede: -170, Europa: 110, Earth: -20, Pluto: 25 }; // o lado que as sondas fotografaram de perto: do outro, o mapa é um borrão
// Cada fala de uma lição tem o fundo dela, escolhido em roteiro.json (fundos): o nome, e às vezes /d, com o quadro à direita, @ e outro corpo, ou +
// e o segundo, que entra na virada de frase mais perto do meio da fala
const DAS_LICOES = CAPITULOS.filter(({ aula }) => aula).flatMap(({ id, corpo: daqui, falas, fundos, inicio, fim }) => fundos.flatMap((escrito, n) => {
  const fala = falas[n], de = n ? fala.t - 0.3 : inicio, ate = n < falas.length - 1 ? falas[n + 1].t - 0.3 : fim, [nome, lado] = escrito.split('/'), partes = nome.split('+');
  const meio = partes.length > 1 && fala.frases.slice(1).map(({ t }) => t - 0.1).sort((a, b) => Math.abs(a - (de + ate) / 2) - Math.abs(b - (de + ate) / 2))[0];
  return partes.map((parte, k) => {
    const [qual, outro] = parte.split('@'), corpo = outro || daqui, [a, b] = [k ? meio : de, k || !meio ? ate : meio], x = lado === 'd' ? -1 : 1;
    return { id: `${id}-${n}${k ? 'b' : ''}`, de: a, corpo, quadro: lado || 'e', face: FACE[corpo], semLuas: true, carteira: corpo === 'Uranus', aula: true, ...(n || k ? { funde: 0.7 } : {}), ...(corpo === 'Sun' ? { de_: 'Mercury' } : {}), ...FUNDOS[qual](x, corpo, a, b) };
  });
}));

const nave = (tela, tam, emPe = [[-1.25, 0.96, 0.8], [-0.34, 0.98, 1.8]], mais_ = {}) => ({ tela, emPe, tam, ...mais_ });
const NO_CARTAZ = [[-0.90, -0.66, 0.6], [-0.30, -0.50, 1.9]]; // em pé, a nave passa por baixo do planeta
const chegada = (corpo, tela, tam, mais_) => ({ corpo, face: ambienteDe(corpo).face, semLuas: true, chegada: { nave: nave(tela, tam, NO_CARTAZ, mais_) } });
// O dia do vencimento, em Urano: o mesmo enquadramento antes e depois de o Sino tocar; o que muda de um plano para o outro é o ritmo
const NO_VENCIMENTO = { corpo: 'Uranus', escuro: true, carteira: true, semLuas: true, espaco: { cam: [[76, 6, 4.6], [71, 6, 4.4]], centro: [[0.46, 0.46], [0.20, 1.46]], emPe: [[0.24, 0.60], [0.05, 0.94]] }, dentro: [{ ...NO_BERCO, fov: 35, olha: -6.0, vira: 2 }, { ...VIDRO, fov: 22, frente: 0.50, olha: -8.8 }] };
const DA_HISTORIA = [
  // A fábrica apagada, vista da estrada, à direita das frases. Em "matéria-prima", as três luzes saem dela, e a terceira falha; do alto, elas deixam a cidade
  { id: 'partida', de: 0, foto: PARTEM + 0.5, corpo: 'Earth', chao: 'partida', fora: PINTADA },
  { id: 'noite', de: PARTEM + 0.95, foto: PARTEM + 1.5, corpo: 'Earth', noite: true, fora: { cam: [[-160.6, -40.4, 1.165], [-162, -39, 1.15]], mira: FABRICA, deitado: true, centro: [[0.62, -0.42], [0.56, -0.36]], emPe: [[0.03, -0.40], [0.02, -0.34]], fov: 42 } },
  { id: 'trilho', de: DESCE, trilho: true },
  // A entrada pela porta acaba na cadeira; dali, na mesma tomada, a câmera vai às três luzes, o direito de receber, e chega mais perto no nome dele: elas respondem
  { id: 'cadeira', de: INICIO.cabine, foto: [[0, INICIO.cabine + 2.4], [corte('cabine', 1), falaDe('cabine', 1).t + 2.4]], dentro: [CADEIRA, { ...NO_BERCO, fov: 20.5, lado: 0.03, olha: -7.8, vira: -1.4 }],
    ritmo: [[INICIO.cabine, 0], [falaDe('cabine', 0).fim - 0.2, 0.03], [falaDe('cabine', 1).t + 2.0, 0.64], [naFrase('cabine', 1, 1) - 0.2, 0.74], [naFrase('cabine', 1, 1) + 1.0, 0.95], [corte('cabine', 2), 1]] },
  { id: 'piloto', de: corte('cabine', 2), piloto: 'Sun', pose: [[0.04, 0.065], [0.07, -0.035], falaDe('cabine', 2).fim - 0.6, 1.1], dentro: mais(DE_FRENTE, {}, { fov: 29, lado: 0.21, vira: 173.5 }) },
  { id: 'sol', de: corte('fx', 0), corpo: 'Sun', de_: 'Mercury', fora: { cam: [[176, 5, 4.6], [170, 6, 4.4]], centro: [[0.42, 0.05], [0.36, 0]], emPe: [[0.03, 0.05], [0, 0.03]], fov: 36, nave: { tela: [[-1.35, -0.34, 2.6], [2.7, -1.15, 0.5]], tam: 0.13 } } }, // por baixo da marca e do FX; e já saiu do quadro quando a câmera recua
  // "Em volta dele, cada planeta": o Sol no mesmo lugar da tela em que o corte o deixou. A câmera recua até caberem os nove planetas e fica: são mais de cinco segundos para ler os nomes
  { id: 'recua', de: naFrase('fx', 0, 1), corpo: 'Sun', de_: 'Mercury', sistema: true, anda: [naFrase('fx', 0, 1), 3.4], fora: { cam: [[170, 6, 4.4], [180, 30, 50]], centro: [[0.36, 0], [0, -0.10]], emPe: [[0, 0.03], [0, 0.10]], fov: 36 } },

  { id: 'mercurio', de: INICIO.comercial - 0.5, ...chegada('Mercury', [[-1.70, -0.10, 0.8], [-0.72, -0.44, 1.5]], 0.24), fora: { cam: [[98, 10, 2.15], [82, 13, 1.95]], centro: [[0.30, -1.05], [0.10, -0.92]], fov: 40, nave: { tela: [[-1.45, 0.34, 0.7], [-0.52, 0.72, 1.5]], tam: 0.15 } } },
  { id: 'quinze-dias', de: naFrase('comercial', 0, 1) - 0.1, prazo: true, dentro: mais(NO_PRAZO, {}, { fov: 22 }) }, // a tela dos dias, com a voz
  { id: 'prospecta', de: corte('comercial', 1), painel: true, dentro: mais(NO_PAINEL, {}, { fov: 23.5 }) }, // o gerente, o primeiro da esteira: na tela, a prospecção acende
  { id: 'visita', de: corte('comercial', 2), corpo: 'Earth', chao: 'visita', fora: PINTADA }, // o que a voz conta: os dois capacetes de quem veio e os documentos, na fábrica ainda apagada
  { id: 'apagada', de: naFrase('comercial', 2, 1), corpo: 'Earth', chao: 'apagada', fora: PINTADA }, // sem a visita, nada anda: o galpão no escuro, no mesmo quadro em que o dinheiro vai acendê-lo
  { id: 'tres-vendas', de: corte('comercial', 3), corpo: 'Earth', chao: 'vendas', fora: PINTADA }, // as três, em cima dos papéis dela. "Garante as três": e a terceira falha
  { id: 'debatem', de: corte('comercial', 4), painel: true, dentro: mais(NO_PAINEL, { fov: 25.5 }, { fov: 22.5 }) },

  // A nave parte de perto de quem olha e voa para a Lua; a sonda pesquisa. A fábrica fala pelo rádio, e o comandante escuta
  { id: 'lua', de: INICIO.mercado - 0.4, ...chegada('Moon', [[-1.66, 0.04, 0.9], [-0.92, -0.16, 1.6]], 0.26), fora: { cam: [[66, 8, 3.7], [55, 9, 2.75]], centro: [[0.62, 0.16], [0.40, 0.04]], fov: 36, nave: nave([[-0.86, -0.78, 0.46], [-0.06, -0.20, 1.35]], 0.44) } },
  { id: 'pesquisa', de: naFrase('mercado', 0, 1), corpo: 'Moon', sonda: { ...SONDAS.Moon, tela: [[0.40, 0.02], [0.28, 0.05]] } },
  { id: 'nunca', de: falaDe('mercado', 1).t - 0.45, piloto: 'Moon', pose: [[0.10, -0.01], [-0.06, 0.03], falaDe('mercado', 1).t + 0.2, 1.4], dentro: mais(DE_FRENTE, { fov: 27, olha: -4.8, lado: 0.22, vira: 173 }, { fov: 24, olha: -4.2, lado: 0.18, vira: 174 }) },
  { id: 'atrasos', de: corte('mercado', 2), funde: 0.6, corpo: 'Moon', quadro: 'e', semLuas: true, fora: { ...FUNDOS.borda(1).fora, cam: [[-76, 4, 1.88], [-61, 8, 1.66]], nave: nave([[-0.12, -1.90, 0.9], [0.16, -0.06, 0.92]], 0.15, [[-0.30, -1.3, 0.9], [0.30, -0.12, 0.92]], { apagada: true }) } }, // "a nave espera": ela sobe, de motor apagado, entre o quadro e a Lua
  { id: 'credito', de: INICIO.credito - 0.3, funde: 0.9, corpo: 'Moon', face: -110, semLuas: true, fora: { cam: [[-60, 7, 4.4], [-50, 9, 3.7]], centro: [[0.52, 0.06], [0.34, 0.02]], emPe: [[0.04, 0.04], [0, 0.02]], fov: 38, nave: nave([[-1.40, -0.16, 1.4], [-0.56, 0.04, 2.0]], 0.10) } }, // o outro lado dela, só de crateras; a nave passa acima do chão
  { id: 'comite', de: corte('credito', 1), painel: true, dentro: mais(NO_PAINEL, {}, { fov: 23.5 }) }, // "ninguém decide sozinho": na tela, o Comitê acende
  { id: 'espera-comite', de: falaDe('credito', 1).fim - 0.1, piloto: 'Moon', pose: [[-0.12, 0.01], [0.04, 0.05], falaDe('credito', 1).fim + 0.3, 1.3], dentro: mais(DE_FRENTE, { fov: 26, olha: -4.5, lado: -0.20, vira: 186.4 }, { fov: 22.5, olha: -3.8, lado: -0.16, vira: 185 }) }, // sem voz, a espera pela decisão, no rosto dele
  // O pedido, a decisão e o que dela fica liberado: um quadro, e atrás dele uma tomada só, com a Lua crescendo devagar
  { id: 'limite', de: corte('credito', 2), funde: 0.8, corpo: 'Moon', quadro: 'e', semLuas: true, fora: { ...FUNDOS.meia(1).fora, cam: [[-106, 5, 3.35], [-86, 10, 2.62]], camEmPe: [[-56, 6, 3.1], [-44, 9, 2.7]], centro: [[1.32, 0.0], [1.14, -0.04]] } },
  { id: 'documentos', de: corte('credito', 4), corpo: 'Earth', chao: 'papeis', fora: PINTADA }, // de volta ao gerente: os papéis que faltam
  { id: 'ninguem-viu', de: corte('credito', 5), foto: FALHAS[0] + 0.17, corpo: 'Moon', semLuas: true, espaco: { cam: [[58, 5, 3.4], [54, 6, 3.2]], centro: [[0.62, 0.90], [0.58, 0.93]], emPe: [[0.30, 0.72], [0.28, 0.74]] }, dentro: mais(NO_BERCO, { fov: 32, olha: -6.6 }, { fov: 27 }) }, // a terceira falha no berço, e só quem assiste repara

  { id: 'tita', de: INICIO.contrato - 0.4, ...chegada('Titan', [[-1.60, -0.62, 0.7], [-0.78, -0.36, 1.4]], 0.20), fora: { cam: [[66, 8, 3.5], [56, 10, 3.0]], centro: [[0.48, 0.04], [0.34, 0]], fov: 38, nave: nave([[-1.5, -0.55, 0.6], [-0.70, -0.16, 1.3]], 0.20) } },
  { id: 'tres-dias', de: naFrase('contrato', 0, 1), prazo: true, dentro: mais(NO_PRAZO, {}, { fov: 22 }) },
  { id: 'assina', de: naFrase('contrato', 0, 2), foto: SELA + 0.4, corpo: 'Earth', chao: 'assina', fora: PINTADA, ritmo: [[naFrase('contrato', 0, 2), 0], [palavra('contrato', 0, 'e a fábrica') - 0.6, 0.20], [ASSINA + 0.5, 0.88], [corte('contrato', 1), 1]] }, // o contrato na tela: o olhar de quem o revisa desce por ele; a câmera chega, a assinatura corre, e vem o selo
  { id: 'clausula', de: corte('contrato', 1), quadro: 'e', ...FUNDOS.noturna() }, // "a fábrica responde": é dela que se fala
  { id: 'portao', de: corte('contrato', 2), corpo: 'Titan', quadro: 'e', semLuas: true, ...FUNDOS.borda(1) },
  { id: 'pode-vender', de: corte('contrato', 3), corpo: 'Earth', chao: 'assina', fora: PINTADA }, // o contrato, assinado e com o selo

  { id: 'venus', de: INICIO.notas - 0.4, ...chegada('Venus', [[-1.60, -0.30, 0.7], [-0.72, -0.10, 1.5]], 0.22), fora: { cam: [[70, 8, 3.2], [60, 10, 2.8]], centro: [[0.46, 0.02], [0.32, 0]], fov: 38, nave: nave([[-1.5, -0.55, 0.6], [-0.70, -0.16, 1.3]], 0.20) } },
  { id: 'dois-dias', de: naFrase('notas', 0, 1), prazo: true, dentro: mais(NO_PRAZO, {}, { fov: 21 }) },
  { id: 'emite', de: naFrase('notas', 0, 2), corpo: 'Earth', chao: 'notas', fora: PINTADA }, // três notas, uma luz sobre cada; e a terceira falha
  { id: 'xml', de: corte('notas', 1), corpo: 'Venus', quadro: 'e', ...FUNDOS.meia(1) },
  { id: 'ate-a-falsa', de: corte('notas', 2), corpo: 'Venus', espaco: { cam: [[70, 6, 3.0], [66, 7, 2.9]], centro: [[-0.60, 0.92], [-0.56, 0.95]], emPe: [[-0.30, 0.72], [-0.28, 0.74]] }, dentro: mais(NO_BERCO, { fov: 32, olha: -6.6 }, { fov: 27 }) }, // as três, iguais; e uma delas pisca

  // Metade de Marte no escuro. O telefone toca; uma voz diz o que ninguém perguntou. No silêncio, ele percebe
  { id: 'marte', de: INICIO.checagem - 0.4, ...chegada('Mars', [[-1.60, -0.16, 0.9], [-0.80, -0.02, 1.7]], 0.26), fora: { cam: [[90, 7, 3.1], [78, 9, 2.85]], centro: [[0.62, 0.04], [0.46, 0.0]], emPe: [[-0.02, -0.10], [-0.10, -0.14]], fov: 40, rola: [5, 0], nave: nave([[-1.75, -0.52, 0.42], [-0.86, -0.24, 1.15]], 0.42, [[-1.25, 0.90, 0.6], [-0.34, 0.96, 1.4]]) } },
  { id: 'confirma', de: palavra('checagem', 0, 'comprador') - 0.1, painel: true, dentro: mais(NO_PAINEL, {}, { fov: 23.5 }) }, // as duas ligações da casa, na tela
  { id: 'terceira', de: naFrase('checagem', 0, 2), foto: FALHAS[1] + 0.17, corpo: 'Mars', semLuas: true, espaco: { cam: [[82, 6, 2.9], [76, 6.5, 2.75]], centro: [[-0.62, 0.86], [-0.58, 0.42]], emPe: [[-0.30, 0.70], [-0.28, 0.56]] }, dentro: [{ ...NO_BERCO, fov: 28.5, lado: 0.05, olha: -7.0, vira: -3 }, { ...VIDRO, fov: 39, frente: 0.50, olha: -3.6, vira: -4.4 }],
    ritmo: [[naFrase('checagem', 0, 2), 0], [FALHAS[1] + 0.5, 0.05], [falaDe('checagem', 1).t + 0.7, 0.86], [falaDe('checagem', 1).fim + 0.1, 1]] }, // a terceira falha, o telefone toca, e a câmera recua até a janela
  { id: 'percebe', de: falaDe('checagem', 1).fim + 0.1, quadro: 'e', piloto: 'Mars', pose: [[-0.10, 0.0], [0.09, 0.06], falaDe('checagem', 1).fim + 1.0, 1.6], dentro: mais(DE_FRENTE, { fov: 34, olha: -5.2, lado: 0.12, vira: 185 }, { fov: 20.5, olha: -3.5, lado: 0.13, vira: 177.4 }),
    ritmo: [[falaDe('checagem', 1).fim + 0.1, 0], [corte('checagem', 2) - 0.3, 0.10], [corte('checagem', 2) + 1.6, 0.82], [INICIO.verdade - 0.3, 1]] }, // o silêncio: o que essa voz não devia saber? Sem corte, a câmera chega ao rosto dele
  { id: 'fonte', de: INICIO.verdade - 0.3, corpo: 'Mars', semLuas: true, espaco: { cam: [[76, 6.5, 2.8], [70, 7, 2.65]], centro: [[0.66, 0.42], [0.62, 0.44]], emPe: [[0.30, 0.54], [0.28, 0.56]] }, dentro: mais(VIDRO, { fov: 41, frente: 0.50, olha: -3.4, vira: 5 }, { fov: 37.5, frente: 0.54, olha: -4.6, vira: 5.6 }) },
  { id: 'disca', de: naFrase('verdade', 0, 1), painel: true, dentro: mais(NO_PAINEL, { fov: 25 }, { fov: 22.5 }) }, // na tela, o telefone que a Checagem achou
  { id: 'negou', de: falaDe('verdade', 0).fim + 0.1, piloto: 'Mars', pose: [[0.04, 0.0], [-0.13, 0.05], falaDe('verdade', 1).t + 0.5, 1.4], dentro: mais(DE_FRENTE, { fov: 24, olha: -4.0, lado: -0.20, vira: 186.4 }, { fov: 20, olha: -3.2, lado: -0.15, vira: 184.8 }) }, // três planos do mesmo tamanho, e este demora: a reação, e não o telefone. No visor, a terceira luz perde a cor
  { id: 'apaga', de: corte('verdade', 2), foto: FALSA - 0.7, corpo: 'Mars', semLuas: true, espaco: { cam: [[70, 7, 2.7], [66, 7, 2.6]], centro: [[-0.86, 1.0], [-0.82, 1.03]], emPe: [[-0.34, 0.78], [-0.32, 0.80]] }, dentro: mais(NO_BERCO, { fov: 30, lado: 0.05, olha: -7.0, vira: -3 }, { fov: 24, lado: 0.06, vira: -3.6 }),
    ritmo: [[corte('verdade', 2), 0], [FALSA - 0.4, 0.86], [naFrase('verdade', 2, 2), 1]] }, // a falsa, fria, falha e se apaga; ficam duas. A câmera chega com a palavra
  { id: 'sabia', de: naFrase('verdade', 2, 2), foto: TRAVA + 0.4, piloto: 'Mars', pose: [[0.07, 0.01], [-0.07, -0.06], falaDe('verdade', 2).frases[2].t + 0.3, 1.3], dentro: mais(DE_FRENTE, { fov: 27, olha: -4.8, lado: 0.22, vira: 173 }, { fov: 23, olha: -4.0, lado: 0.17, vira: 174.2 }) }, // "a fábrica sabia?": a dúvida, no rosto dele. "Tudo trava", e a luz da nave cai

  { id: 'cinturao', de: INICIO.mesa - 0.4, corpo: 'Jupiter', semLuas: true, cinturao: true, ceu: 4.75 },
  { id: 'um-dia', de: corte('mesa', 0), prazo: true, dentro: mais(NO_PRAZO, {}, { fov: 21 }) },
  { id: 'jupiter', de: naFrase('mesa', 0, 1) - 0.1, ...chegada('Jupiter', [[-1.62, -0.52, 0.9], [-0.60, -0.40, 1.7]], 0.085), fora: { cam: [[-50, 4, 2.9], [-42, 6, 2.7]], centro: [[0.62, 0.02], [0.46, 0]], emPe: [[0.10, 0.04], [0.04, 0.02]], fov: 40, nave: nave([[-1.62, -0.62, 0.9], [-0.30, -0.50, 1.6]], 0.085, [[-1.25, -0.30, 0.8], [-0.10, -0.42, 1.6]]) } },
  { id: 'confere', de: palavra('mesa', 0, 'antes') - 0.15, painel: true, dentro: mais(NO_PAINEL, {}, { fov: 24 }) }, // o que ela confere acende na tela
  { id: 'enganada', de: E_MAIL, painel: true, dentro: mais(NO_PAINEL, {}, { fov: 23.5 }) }, // o e-mail que enganou a fábrica, na tela, até o remetente se revelar falso (telas.js)
  { id: 'duas-luzes', de: naFrase('mesa', 1, 1), semLuas: true, corpo: 'Jupiter', espaco: { cam: [[58, 4, 3.3], [54, 5, 3.2]], centro: [[0.60, 0.44], [0.56, 0.46]], emPe: [[0.26, 0.58], [0.24, 0.60]] }, dentro: mais(VIDRO, { fov: 40, frente: 0.50, olha: -4.1, vira: 3 }, { fov: 35, frente: 0.54, olha: -5.6, vira: 3.4 }) }, // "a Diretoria libera", e a luz da nave volta
  { id: 'peso', de: corte('mesa', 2), corpo: 'Jupiter', quadro: 'e', semLuas: true, ...FUNDOS.borda(1) },
  { id: 'assinam', de: INICIO.preco, painel: true, anda: [naFrase('preco', 0, 1) - 0.25, 1.1], corpo: 'Jupiter', semLuas: true, espaco: { cam: [[52, 4, 3.3], [50, 5, 3.2]], centro: [[0.10, 1.05], [0.06, 1.05]], emPe: [[0.10, 0.90], [0.08, 0.90]] }, dentro: [NO_PAINEL, { ...NO_BERCO, fov: 30, olha: -6.8 }] }, // as duas assinaturas acendem na tela; dela, sem corte, o olhar sobe para as duas luzes
  { id: 'desagio', de: corte('preco', 1), corpo: 'Jupiter', quadro: 'e', semLuas: true, ...FUNDOS.cheio(1) },
  { id: 'registra', de: INICIO.fundo - 0.1, corpo: 'Jupiter', semLuas: true, fora: { ...FUNDOS.cheio(1).fora, cam: [[-54, 11, 3.1], [-45, 13, 2.8]], centro: [[1.10, 0], [0.66, 0.02]], emPe: [[-0.02, -0.47], [0, -0.10]], nave: nave([[-2.05, -0.42, 0.7], [-0.74, -0.10, 1.4]], 0.10) } }, // começa onde o plano do deságio acabou
  { id: 'autoriza', de: naFrase('fundo', 0, 1), painel: true, dentro: mais(NO_PAINEL, {}, { fov: 24 }) }, // a gestora, na tela
  { id: 'jupiter-dentro', de: corte('fundo', 1), foto: DIVIDE + 1.0, semLuas: true, corpo: 'Jupiter', espaco: { cam: [[50, 5, 4.7], [47, 5, 4.6]], centro: [[0.03, 0.32], [0.0, 0.33]] }, dentro: mais(VIDRO, { fov: 47, frente: 0.57, olha: -2.0 }, { fov: 43, frente: 0.61, olha: -3.0 }) },
  // O dinheiro cai sobre o Sudeste, de noite; depois, do chão, chega ao telhado da fábrica, e o galpão acende
  { id: 'orbita', de: DIVIDE + 2.4, face: -43, corpo: 'Earth', noite: true, fora: { cam: [[-134, -36, 1.16], [-135, -33, 1.11]], mira: FABRICA, deitado: true, centro: [[0.06, -0.46], [0.02, -0.36]], fov: 42 } },
  { id: 'fabrica', de: TOQUE - 1.2, corpo: 'Earth', chao: 'dinheiro', fora: PINTADA },
  { id: 'boletos', de: corte('fundo', 3), painel: true, dentro: mais(NO_PAINEL, {}, { fov: 23.5 }) }, // o Financeiro, logo depois do pagamento

  { id: 'saturno', de: INICIO.entrega - 0.4, ...chegada('Saturn', [[-1.62, -0.62, 0.9], [-0.96, -0.50, 1.5]], 0.10), fora: { cam: [[58, -8, 4.5], [44, 10, 3.9]], centro: [[0.42, 0.06], [0.22, 0.0]], fov: 40, rola: [9, 3], nave: nave([[-1.62, 0.78, 0.7], [-1.04, 0.52, 1.3]], 0.12) } },
  { id: 'primeira', de: naFrase('entrega', 0, 1), foto: PRIMEIRA + 0.1, corpo: 'Earth', chao: 'primeira', fora: PINTADA }, // a primeira ligação: a doca escura, e só o telefone aceso
  { id: 'nao-chegou', de: falaDe('entrega', 1).t - 0.45, corpo: 'Saturn', semLuas: true, espaco: { cam: [[62, 10, 5.4], [58, 11, 5.2]], centro: [[0.10, 0.40], [0.06, 0.42]], emPe: [[0.02, 0.56], [0, 0.58]] }, dentro: mais(VIDRO, { fov: 42, frente: 0.48, olha: -2.6, vira: -2 }, { fov: 39.5, frente: 0.52, olha: -3.6, vira: -2.4 }) },
  { id: 'greve', de: corte('entrega', 2), corpo: 'Earth', chao: 'greve', fora: PINTADA }, // a fila de caminhões, por trás, parada na estrada molhada, com o pisca-alerta ligado
  // Do telefone à mercadoria e, com o quadro ao lado, ao canhoto assinado, que vai decidir tudo em Netuno: uma tomada só
  { id: 'doca', de: naFrase('entrega', 2, 1), quadro: 'e', foto: [[0, RESPONDE + 0.1], [CHEGOU - 0.2, CHEGOU + 1.2], [corte('entrega', 4), corte('entrega', 4) + 1.6]], corpo: 'Earth', chao: 'doca', fora: PINTADA,
    ritmo: [[naFrase('entrega', 2, 1), 0], [CHEGOU - 0.3, 0.20], [CHEGOU + 1.5, 0.60], [corte('entrega', 4) - 0.2, 0.68], [corte('entrega', 4) + 1.4, 0.94], [INICIO.monitoramento - 0.4, 1]] },

  { id: 'urano', de: INICIO.monitoramento - 0.4, carteira: true, ...chegada('Uranus', [[0.86, -0.52, 1.2], [1.12, -0.40, 1.5]], 0.13, { apagada: true }), fora: { cam: [[86, 9, 3.0], [92, 7, 2.75]], centro: [[-0.70, 0.04], [-0.80, 0.0]], emPe: [[-0.24, 0.02], [-0.30, 0.0]], fov: 40, nave: nave([[0.52, -0.18, 1.0], [0.98, 0.02, 1.4]], 0.155, [[-0.90, 0.96, 0.8], [0.40, 0.98, 1.8]], { apagada: true }) } }, // a carteira inteira em volta dele: uma vai atrasar
  { id: 'vigia', de: naFrase('monitoramento', 0, 1), piloto: 'Uranus', pose: [[-0.30, 0], [-0.11, -0.03], naFrase('monitoramento', 0, 1) + 0.1, 2.0], escuro: true, dentro: mais(DE_FRENTE, { fov: 29, lado: -0.27, vira: 188.5 }, { fov: 25, olha: -4.6, lado: -0.21, vira: 186.5 }) },
  { id: 'sino', de: corte('monitoramento', 1), painel: true, dentro: mais(NO_PAINEL, {}, { fov: 23 }) }, // o Sino, ligado: a tela é quem ouve
  // Dia noventa: o celular do comprador espera. Na nave, a luz menor vira dinheiro; a outra, não. A cabine perde a luz, e só então
  // tudo fica vermelho, até o visor dele
  { id: 'espera', de: INICIO.atraso - 0.1, foto: VENCE + 0.6, corpo: 'Earth', chao: 'espera', fora: PINTADA },
  { id: 'uma-paga', de: corte('atraso', 1), foto: UMA_PAGA + 0.6, ...NO_VENCIMENTO,
    ritmo: [[corte('atraso', 1), 0], [corte('atraso', 2), 0.12]] },
  { id: 'sino-toca', de: corte('atraso', 2), foto: ATRASO + 0.7, painel: true, escuro: true, dentro: mais(NO_PAINEL, { fov: 25 }, { fov: 22.5 }) }, // o Sino, no FX
  { id: 'falta-a-maior', de: corte('atraso', 3), foto: NOSSA + 0.5, ...NO_VENCIMENTO,
    ritmo: [[corte('atraso', 3), 0.20], [NOSSA + 0.8, 0.90], [INICIO.cobranca - 0.4, 1]] },

  // Um respiro antes da cobrança: ninguém fala, nada acontece. A nave, pequena e de motor apagado, e o planeta imenso
  { id: 'deriva', de: INICIO.cobranca - 0.4, ...chegada('Neptune', [[-0.98, -0.52, 1.5], [-0.82, -0.48, 1.52]], 0.06, { apagada: true }), fora: { cam: [[-96, 4, 2.7], [-92, 5, 2.62]], centro: [[0.92, -0.30], [0.86, -0.28]], emPe: [[0.20, -0.42], [0.14, -0.40]], fov: 40, nave: nave([[-0.98, 0.26, 1.5], [-0.80, 0.24, 1.52]], 0.045, [[-0.80, 0.52, 1.5], [-0.30, 0.50, 1.52]], { apagada: true }) } },
  { id: 'nossa', de: naFrase('cobranca', 0, 1), piloto: 'Neptune', pose: [[0.01, -0.025], [0.14, 0.08], naFrase('cobranca', 0, 1) + 0.5, 1.0], escuro: true, dentro: mais(DE_FRENTE, { fov: 27, olha: -4.8, lado: 0.23, vira: 172.8 }, { fov: 22, olha: -3.8, lado: 0.18, vira: 174.2 }) },
  { id: 'recupera', de: corte('cobranca', 1), painel: true, escuro: true, dentro: mais(NO_PAINEL, {}, { fov: 24 }) }, // para onde o caso vai, se não houver acordo
  { id: 'cobra', de: COBRA - 0.35, foto: ATENDE + 0.6, corpo: 'Earth', chao: 'cobra', fora: PINTADA },
  { id: 'provas', de: corte('cobranca', 3), foto: [[0, PROVAS[0] + 0.4], ...PROVAS.slice(1).map((t) => [t, t + 0.4]), [ASSINATURA, ASSINATURA + 0.4]], corpo: 'Earth', chao: 'provas', fora: PINTADA, ritmo: [[corte('cobranca', 3), 0], [PROVAS[3] - 0.5, 0.14], [ASSINATURA + 0.1, 0.90], [falaDe('cobranca', 3).fim + 0.5, 1]] }, // o que cada parada guardou, na mesma mesa: cada prova acende quando a voz a diz, e a câmera chega à assinatura dele
  // A espera: a câmera parada, só o vermelho batendo no visor, que o corte põe onde estava a tela do celular. Ela vai até ele, e ele ergue a cabeça, quando o comprador decide: "Eu pago"
  { id: 'espera-dele', de: falaDe('cobranca', 3).fim + 0.5, foto: EU_PAGO - 0.2, piloto: 'Neptune', anda: [EU_PAGO, 1.5], pose: [[0.12, 0.08], [0.0, -0.03], EU_PAGO, 0.9], escuro: true, dentro: mais(DE_FRENTE, { fov: 25, olha: -4.4, lado: -0.20, vira: 196.5 }, { fov: 20.5, olha: -3.4, lado: -0.15, vira: 187 }) },

  // Dia noventa e dois. O dinheiro sai do comprador e entra em Júpiter, direto, sem passar pela nave. Nela, o vermelho acaba e a venda vira ouro, no rosto do comandante
  { id: 'paga', de: INICIO.ri - 0.4, foto: [[0, falaDe('ri', 0).t + 0.4], [PAGOU, PAGOU + 0.25]], corpo: 'Earth', chao: 'paga', fora: PINTADA },
  { id: 'fundo', de: palavra('ri', 1, 'direto') - 0.15, foto: NO_FUNDO - 0.25, face: -60, corpo: 'Jupiter', leva: NO_FUNDO, fora: { cam: [[38, 5, 2.7], [44, 6, 2.5]], centro: [[-0.62, -0.08], [-0.52, -0.10]], emPe: [[-0.46, -0.10], [-0.40, -0.12]], fov: 40 } }, // Júpiter é a Mesa: foi de lá que o fundo adiantou
  { id: 'virou', de: PASSA - 0.65, foto: PASSA + 0.5, corpo: 'Pluto', face: ambienteDe('Pluto').face, semLuas: true, espaco: { cam: [[58, 8, 6.4], [55, 8, 6.1]], centro: [[0.46, 0.50], [0.44, 0.52]], emPe: [[0.20, 0.60], [0.18, 0.62]] }, dentro: mais(VIDRO, { fov: 40, frente: 0.55, olha: -5.4 }, { fov: 36, frente: 0.60, olha: -5.0 }) },
  { id: 'ouro', de: corte('ri', 2), foto: falaDe('ri', 2).t + 0.3, piloto: 'Pluto', pose: [[0.10, -0.02], [0.17, 0.075], falaDe('ri', 2).t - 0.05, 1.2], dentro: mais(DE_FRENTE, { fov: 27, lado: 0.24, vira: 172.6 }, { fov: 24, lado: 0.20, vira: 173.8 }) },
  { id: 'plutao', de: corte('ri', 3), ...chegada('Pluto', [[1.60, -0.56, 0.9], [0.84, -0.36, 1.6]], 0.20), fora: { cam: [[-58, 6, 3.4], [-50, 8, 3.0]], centro: [[0.44, 0.03], [0.30, 0]], emPe: [[0.04, 0.02], [0, 0]], fov: 38 } },
  { id: 'extrato', de: naFrase('ri', 3, 1), painel: true, dentro: mais(NO_PAINEL, {}, { fov: 24 }) }, // a conta fecha
  { id: 'parte', de: naFrase('ri', 3, 2), corpo: 'Pluto', face: ambienteDe('Pluto').face, semLuas: true, fora: { cam: [[-52, 10, 3.0], [-60, 12, 3.3]], centro: [[0.52, -0.02], [0.62, -0.04]], emPe: [[0.10, -0.12], [0.16, -0.14]], fov: 38, nave: nave([[0.02, 0.18, 1.2], [-1.25, 0.40, 0.9]], 0.12) } }, // e a nave toma o rumo de casa

  { id: 'terra', de: INICIO.academia, ...chegada('Earth', [[1.62, -0.10, 0.9], [0.76, -0.34, 1.7]], 0.12), fora: { cam: [[-62, 9, 5.8], [-54, 11, 4.8]], centro: [[0, 0], [0, 0]], fov: 38 } },
  { id: 'esteira', de: palavra('academia', 0, 'esta') - 0.35, funde: 1.0, face: -50, corpo: 'Earth', quadro: 'e', semLuas: true, fora: { cam: [[-62, 9, 5.8], [-54, 11, 5.0]], centro: [[1.62, 0.10], [1.54, 0.06]], emPe: embaixo(-0.92), fov: 38 } }, // a casa no canto, e a esteira completa ao lado
  { id: 'casa', de: corte('academia', 5), funde: 1.0, face: -50, corpo: 'Earth', quadro: 'e', semLuas: true, fora: { cam: [[-60, 9, 5.0], [-54, 11, 4.6]], centro: [[1.06, 0.04], [0.98, 0.02]], emPe: embaixo(-0.52), fov: 38, nave: { tela: [[1.70, 0.70, 1.6], [1.00, 0.60, 2.4]], emPe: [[1.30, 0.10, 1.4], [0.20, 0.02, 2.2]], tam: 0.07 } } }, // quem sustenta a viagem, um nome por vez
  { id: 'hubble', de: naFrase('academia', 5, 1), funde: 1.0, face: -50, corpo: 'Earth', sonda: { chave: 'Curso FIDC', poe: 58, cam: [[-24, -5, 3.0], [-14, -8, 2.8]], tela: [[0.62, 0.10], [0.52, 0.10]], fov: 34 } },
  // Travessia feita: a vista da abertura, agora acesa, e o dia nasce até o fim da frase. Duas luzes voltam em ouro; a terceira some no céu
  { id: 'folha-paga', de: INICIO.registro - 0.4, corpo: 'Earth', chao: 'folha', fora: PINTADA },

  // "A fábrica manda outra luz": ele, inteiro, sentado na porta da nave, balança as pernas; com a luz nova numa mão, chama para dentro com a outra; a Terra atrás, ao amanhecer. Depois, a câmera recua até a vista da exploração, fica nela, e a página vira o site
  { id: 'comando', de: INICIO.livre - 0.3, foto: INICIO.livre + 2.75, corpo: 'Earth', face: -50, semLuas: true, comandante: { vira: -142, terra: [-1.25, -1.35, -0.62], cam: [[1.46, 0.10, 0.03], [1.32, 0.16, 0.0]], mira: [[0.28, -0.16, -0.02], [0.28, -0.14, -0.03]], fov: 32, emPe: [[[1.96, 0.08, 0.04], [1.80, 0.12, 0.02]], [[0.28, -0.04, 0.0], [0.28, -0.04, -0.01]]], terraEmPe: [-1.30, -0.55, -1.10] } },
  { id: 'fim', de: RECUA, funde: 0.8, foto: CHEGA + 1, final: true }
];
const LISTA = [...DA_HISTORIA, ...DAS_LICOES].sort((a, b) => a.de - b.de);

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

// De que lado fica o quadro: o do plano em que ele entra. Os cortes seguintes, com ele na tela, não o mudam de lugar
export const ladoDoQuadro = ({ de }) => planoEm(de + 0.4)?.quadro || 'e';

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
// Por todos os pontos [quando, quanto], sem parar neles nem passar deles (Hermite, com a média harmônica das inclinações vizinhas)
function noRitmo(pontos, t) {
  const fim = pontos.length - 1;
  if (t <= pontos[0][0]) return pontos[0][1];
  if (t >= pontos[fim][0]) return pontos[fim][1];
  const i = pontos.findIndex(([quando]) => t < quando) - 1, sobe = (k) => (pontos[k + 1][1] - pontos[k][1]) / (pontos[k + 1][0] - pontos[k][0]);
  const em = (k) => { if (!k || k === fim) return sobe(Math.min(k, fim - 1)); const a = sobe(k - 1), b = sobe(k); return a * b > 0 ? (2 * a * b) / (a + b) : 0; };
  const h = pontos[i + 1][0] - pontos[i][0], x = (t - pontos[i][0]) / h, y = x * x * (3 - 2 * x);
  return lerp(pontos[i][1], pontos[i + 1][1], y) + h * x * (1 - x) * ((1 - x) * em(i) - x * em(i + 1));
}
const aCamera = (plano, t, constante) => (plano.ritmo ? noRitmo(plano.ritmo, t) : plano.anda ? smootherstep(t, plano.anda[0], plano.anda[0] + plano.anda[1]) : constante); // quanto do caminho ela já fez
export const avanco = (plano, t) => aCamera(plano, t, andamento(plano, t));

// Onde ficam as três luzes da cabine, em metros a partir da cadeira, cada uma no berço dela, no alto da viseira do painel: a maior, a menor e a falsa
export const BERCO = new THREE.Vector3(0, -0.150, -1.38);
const PE_DA_TELA = { abaixo: 0.566, longe: 1.136 }; // a beira de baixo da tela do meio (cabine.glb), vista da cadeira
export const LUGARES = [BERCO, new THREE.Vector3(-0.165, -0.163, -1.375), new THREE.Vector3(0.165, -0.163, -1.375)];
// De a até c, puxada por b (curva de Bézier de três pontos)
export const curvaEntre = (a, b, c, u) => a.clone().multiplyScalar((1 - u) ** 2).addScaledVector(b, 2 * u * (1 - u)).addScaledVector(c, u * u);

// Para onde e com que lente se olha dentro da cabine. desvio: quanto o olhar saiu do da cadeira, igual para a cabine e para o espaço
export function quadroDeDentro(plano, t, emPe, aspecto = 16 / 9) {
  const [a, b] = plano?.dentro || [CADEIRA, CADEIRA];
  const u = plano?.dentro ? aCamera(plano, t, smoothstep(andamento(plano, t), -0.25, 1.25)) : 0; // quase constante: corta em movimento
  const q = Object.fromEntries(Object.keys(CADEIRA).map((k) => [k, lerp(a[k], b[k], u)]));
  // De perto, a tela da cabine vai de ponta a ponta do quadro: numa janela mais estreita que 16:9, a lente abre até caber a mesma largura
  if (!emPe && (q.lado || plano?.painel)) {
    const maisEstreita = Math.max(16 / 9 / aspecto, 1);
    q.fov = 2 * radToDeg(Math.atan(Math.tan(degToRad(q.fov / 2)) * maisEstreita));
  }
  // Em pé a tela é estreita: a lente abre e a câmera se mexe menos
  if (emPe && (plano?.prazo || plano?.painel)) { // a mesma tela, de beira a beira; com um quadro em cima, ela desce
    const larga = plano.painel ? lerp(1.5, 1.15, plano.anda ? u : 0) : 1.15; // a do meio é mais larga que as outras; e, quando o olhar sobe para as luzes, elas cabem com menos
    Object.assign(q, { fov: 2 * radToDeg(Math.atan((Math.tan(degToRad(q.fov / 2)) * larga) / aspecto)), olha: q.olha + (plano.quadro ? 15 : 0), vira: q.lado * -7.8 });
  }
  else if (emPe && plano?.quadro && plano.piloto) Object.assign(q, { fov: q.fov * 1.6, olha: q.olha + 11, lado: 0, vira: 180 }); // o quadro em cima, ele embaixo
  else if (emPe && plano?.quadro) Object.assign(q, { fov: 62, frente: q.frente * 0.45, olha: 11.5, lado: 0, vira: 0 }); // as luzes no berço, embaixo do quadro, e a legenda no couro, antes da tela
  else if (emPe && plano?.piloto) Object.assign(q, { fov: q.fov * 1.45, lado: q.lado * 0.4, vira: 180 + (q.vira - 180) * 0.4 });
  else if (emPe) {
    const fov = Math.max(71 - (60 - q.fov) * 0.62, q.frente > 0.42 ? 58 : 0), frente = q.frente * 0.45; // junto do vidro, uma lente mais fechada cortaria as palavras da tela, embaixo
    // De perto, a tela do meio acaba logo acima da legenda, e os botões começam logo abaixo dela
    const olha = frente ? radToDeg(Math.atan(0.85 * Math.tan(degToRad(fov / 2))) - Math.atan2(PE_DA_TELA.abaixo + q.alto, PE_DA_TELA.longe - frente)) : -6.5 + (q.olha + 6.7) * 0.8;
    Object.assign(q, { fov, frente, olha, lado: 0, vira: 0 });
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
  const { cam: deitada, camEmPe, centro: naTela, emPe: noCelular, mira, deitado, fov: lente, rola = [0, 0], nave } = plano.fora, cam = (emPe && camEmPe) || deitada, u = avanco(plano, t);
  const { centro, raio, pontoEm } = corpo(plano.corpo);
  // No Sol, que está na origem, o ângulo é contado a partir da direção do corpo indicado em de_
  const eixos = eixosDoSol(plano.corpo === 'Sun' ? corpo(plano.de_).centro.clone().negate() : centro);
  const [ang, alt] = andar(cam[0], cam[1], u), longe = cam[0][2] ** (1 - u) * cam[1][2] ** u, fov = emPe ? lente * 1.52 : lente; // a distância muda em razão constante: o recuo não dispara nem arrasta
  const pos = centro.clone().addScaledVector(direcaoDe(eixos, ang, alt), longe * raio);
  const [x, y] = andar(...(emPe && noCelular ? noCelular : naTela), u);
  const alvo = mira ? pontoEm(...mira) : centro, ondeNaTela = emPe && !noCelular ? [x * 0.35, y * 0.8] : [x, y];
  const cima = deitado ? pos.clone().sub(centro).normalize() : CIMA;
  const giro = enquadrar(pos, alvo, ondeNaTela, fov, lerp(rola[0], rola[1], u), cima);
  return comNave(plano, nave, u, { pos, giro, fov }, corpo, emPe, aspecto);
}
function comNave(plano, nave, u, { pos, giro, fov }, corpo, emPe, aspecto) {
  if (!nave) return { pos, giro, fov };
  const { centro, raio } = corpo(plano.corpo);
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

// A chegada num mundo (../mundos): o planeta cresce até o lugar dele no cartaz, na frente do letreiro, que não se mexe. olhar: a câmera do cartaz, com desvios em graus
export function vooDaChegada(plano, t, corpo, olhar, emPe, aspecto = 16 / 9) {
  const { centro, raio } = corpo(plano.corpo), u = andamento(plano, t), falta = (1 - clamp((t - plano.de) / 2.8, 0, 1)) ** 3; // chega depressa e pousa devagar
  const visto = olhar({ centro, raio, lado: 16 * falta - 3 * u, altura: 6 * falta });
  visto.pos.sub(centro).multiplyScalar(1 + 0.75 * falta - 0.04 * u).add(centro);
  return comNave(plano, plano.chegada.nave, u, visto, corpo, emPe, aspecto);
}

// O que se vê pela janela num plano de dentro, armado para ele: o corpo no lugar pedido da tela, na lente do plano
export function vooDaJanela(plano, t, corpo, fov, emPe) {
  const { cam, centro: naTela, emPe: noCelular } = plano.espaco, u = plano.ritmo ? noRitmo(plano.ritmo, t) : andamento(plano, t), { centro, raio } = corpo(plano.corpo);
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
  return { pos, giro: enquadrar(pos, sonda, emPe ? [0, plano.quadro ? -0.42 : 0.1] : [x, y], fov), fov };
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

// O fim: do Sol, com a marca, a câmera recua até a vista que o visitante recebe, e espera por ele
export function vooFinal(plano, t, final, fovDeFora, emPe) {
  const u = smootherstep(t, plano.de + 0.1, CHEGA);
  const longe = final.pos.length(), alto = Math.asin(final.pos.y / longe), h = lerp(degToRad(7), alto, u);
  const perto = 23 * (emPe ? 1.45 : 1); // no celular em pé, a marca inteira também cabe
  const d = Math.exp(lerp(Math.log(perto), Math.log(longe), u)); // recuo em razão constante: não dispara nem arrasta
  const pos = new THREE.Vector3(0, Math.sin(h), Math.cos(h)).multiplyScalar(d);
  return { pos, giro: new THREE.Quaternion().setFromRotationMatrix(vista.lookAt(pos, final.alvo, CIMA)), fov: fovDeFora };
}
