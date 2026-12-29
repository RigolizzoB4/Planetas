// Capítulos da viagem: o texto vem de roteiro.json e o tempo de cada fala de tempos.json (gravado junto com a voz).
import roteiro from './roteiro.json';
import tempos from './tempos.json';
import { NOME_PT } from '../../../lib/rotulos';

export const TOTAL = tempos.total;
export const CAPITULOS = roteiro.capitulos.map((capitulo, i) => {
  if (tempos.capitulos[i]?.id !== capitulo.id) throw new Error(`roteiro.json mudou sem regravar a narração (capítulo ${capitulo.id})`);
  return { gates: [], ...capitulo, ...tempos.capitulos[i] }; // gates: as etapas da esteira; lição não tem
});
export const INICIO = Object.fromEntries(CAPITULOS.map(({ id, inicio }) => [id, inicio]));

// O instante em que uma palavra começa, medido no som por gerar_audio.py
const daPalavra = ({ texto, palavras }, trecho) => {
  const dito = texto.replace(/^— /, '');
  return palavras[dito.slice(0, Math.max(dito.indexOf(trecho), 0)).split(' ').length - 1];
};
export const falaDe = (id, n) => CAPITULOS.find((c) => c.id === id).falas[n];
export const palavra = (id, n, trecho) => daPalavra(falaDe(id, n), trecho);

// Os quadros que a Dora comenta (ui/Quadro.jsx). Cada item acende quando ela diz a palavra dele; o quadro sai quando entra a fala
// seguinte à última que ele usa. Na história, ele entra só na frase do primeiro item: antes dela, a tela é de outra imagem. Com entra, um pouco antes dessa
// palavra; com depois: 1, no silêncio, com a fala já dita
export const QUADROS = CAPITULOS.flatMap(({ id, corpo, falas, fim, aula, quadros = [] }, n) => quadros.map((q) => {
  const vem = !aula && CAPITULOS.slice(n + 1).find((c) => !c.aula)?.corpo, sobra = vem && vem !== corpo ? 0.85 : 0.42; // na história, a passagem para outro mundo começa 0,85 s antes do fim do capítulo: o quadro já saiu
  const comHora = ({ t: texto, ...i }) => ({ ...i, texto, t: daPalavra(falas[i.n], i.em) }), itens = q.itens.map(comHora), casos = (q.casos || []).map(comHora);
  const ultima = Math.max(q.n, ...itens.map(({ n }) => n)), depois = falas[ultima + 1], frase = falas[q.n].frases.filter(({ t }) => t <= itens[0].t).length - 1;
  return { ...q, chave: `${id}-${q.n}`, itens, casos, de: q.entra ? daPalavra(falas[q.n], q.entra) - 0.35 : q.depois ? falas[q.n].fim + 0.15 : aula || frase < 1 ? falas[q.n].t - 0.3 : falas[q.n].frases[frase].t - 0.2, ate: q.sai ? daPalavra(falas[ultima], q.sai) - 0.35 : depois ? depois.t - 0.3 : fim - sobra }; // sai: a palavra em que ele já não está na tela
}));
export const quadroEm = (t) => QUADROS.find(({ de, ate }) => t >= de && t < ate) || null;

// Quem fala pelo telefone, enquanto fala: a tela mostra o nome e o número de onde vem a voz
export const CHAMADAS = CAPITULOS.flatMap(({ quem = {}, falas }) => Object.entries(quem).map(([n, voz]) => ({ voz, de: falas[n].t - 0.45, ate: falas[n].fim + 0.35 })));
export const chamadaEm = (t) => CHAMADAS.find(({ de, ate }) => t >= de && t < ate) || null;

// As paradas: os capítulos seguidos no mesmo corpo. É por elas que o visitante anda na viagem
export const PARADAS = CAPITULOS.reduce((lista, { id, corpo, area, inicio, fim }) => {
  const antes = lista[lista.length - 1];
  if (antes && antes.corpo === corpo) antes.fim = fim;
  else lista.push({ id, corpo, area, inicio, fim });
  return lista;
}, []);

// O que toca de uma vez é um programa: a história, ou a lição de um planeta. Ele é feito de trechos [começo, fim] da linha do tempo, em ordem
const trechosDe = (capitulos) => capitulos.reduce((lista, { inicio, fim }) => {
  const antes = lista[lista.length - 1];
  if (antes && Math.abs(antes[1] - inicio) < 0.02) antes[1] = fim; else lista.push([inicio, fim]);
  return lista;
}, []);
const duracaoDe = (trechos) => trechos.reduce((soma, [de, ate]) => soma + ate - de, 0);
// Quantos segundos do programa já passaram no instante t da linha do tempo; e a volta: em que instante ela está depois de tantos segundos dele
export const noPrograma = (trechos, t) => trechos.reduce((soma, [de, ate]) => soma + Math.min(Math.max(t - de, 0), ate - de), 0);
export function doPrograma(trechos, segundos) {
  let falta = Math.max(segundos, 0);
  for (const [de, ate] of trechos) { if (falta < ate - de) return de + falta; falta -= ate - de; }
  return trechos[trechos.length - 1][1] - 0.01; // no fim, o último instante dele: o seguinte já é de outro
}
const programa = (capitulos) => { const trechos = trechosDe(capitulos); return { capitulos: capitulos.map(({ id }) => id), trechos, duracao: duracaoDe(trechos) }; };
export const HISTORIA = { id: 'historia', ...programa(CAPITULOS.filter(({ aula }) => !aula)) };
// Uma lição por planeta, na ordem da rota. O filme de cada uma é viagem/filme/<id em minúsculas>.mp4; o endereço direto, ?licao=<nome, sem acento>
export const EPISODIOS = [...new Set(PARADAS.map(({ corpo }) => corpo))]
  .map((corpo) => ({ id: corpo, corpo, nome: NOME_PT[corpo], titulo: roteiro.episodios?.[corpo], ...programa(CAPITULOS.filter(({ aula, episodio }) => aula && episodio === corpo)) }))
  .filter(({ duracao }) => duracao);
export const programaDe = (id) => EPISODIOS.find((e) => e.id === id) || HISTORIA;

// Como o tempo, os planetas e as lições são ditos na tela: "6 min", "3:10", "de Marte", "Lição de Marte: a ligação e os golpes · 2:46"
export const emMinutos = (s) => `${Math.round(s / 60)} min`;
export const minutagem = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const deCorpo = (corpo) => ({ Sun: 'do Sol', Moon: 'da Lua', Earth: 'da Terra' })[corpo] || `de ${NOME_PT[corpo]}`;
export const chamadaDaLicao = ({ corpo, titulo, duracao }) => `Lição ${deCorpo(corpo)}: ${titulo[0].toLowerCase()}${titulo.slice(1)} · ${minutagem(duracao)}`;

export function capituloEm(t) {
  let i = CAPITULOS.length - 1;
  while (i > 0 && t < CAPITULOS[i].inicio) i -= 1;
  return i;
}

// Uma frase por legenda, no tempo dela: a imagem não conta antes da voz. Uma ou duas palavras soltas ("Mercúrio.", "— Chegou, sim.") passariam rápido demais: saem junto com a frase seguinte
const LEGENDAS = CAPITULOS.flatMap(({ falas }) => falas.flatMap(({ frases }) => frases.flatMap(({ t, fim, texto }, n) => {
  const solta = (k) => frases[k + 1] && frases[k] && frases[k].texto.replace(/^— /, '').split(' ').length < 3 && frases[k].fim - frases[k].t < 0.9;
  if (solta(n)) return [];
  return solta(n - 1) ? { t: frases[n - 1].t, fim, texto: `${frases[n - 1].texto} ${texto}` } : { t, fim, texto };
})));
// Ela fica um instante depois da voz, para dar tempo de ler o fim, ou até a seguinte. Mais que isso, ela passaria do corte para outro mundo, e a letra trocaria de cor no último quadro
export const falaEm = (t) => LEGENDAS.filter((l) => t >= l.t - 0.1 && t < l.fim + 0.35).pop() || null;
export const legendaEm = (t) => semSobra(falaEm(t)?.texto || '');
// Palavra de até três letras anda com a seguinte: "É", "A" ou "Por" sozinhos no fim da linha parecem resto. Duas passadas,
// porque a primeira pula a segunda de duas seguidas, como em "e o dinheiro". E o nome da casa não se parte: "Grupo B4"
export function semSobra(texto) {
  const curta = /(^|\s)([\p{L}—]{1,3}) (?=\S)/gu, junta = '$1$2\u00a0';
  return texto.replace(/ (?=B4\b)/g, '\u00a0').replace(curta, junta).replace(curta, junta);
}
