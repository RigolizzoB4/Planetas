// Capítulos da viagem: o texto vem de roteiro.json e o tempo de cada fala de tempos.json (gravado junto com a voz).
import roteiro from './roteiro.json';
import tempos from './tempos.json';

export const ABERTURA_ESCRITA = roteiro.abertura;
export const TOTAL = tempos.total;
export const CAPITULOS = roteiro.capitulos.map((capitulo, i) => {
  if (tempos.capitulos[i]?.id !== capitulo.id) throw new Error(`roteiro.json mudou sem regravar a narração (capítulo ${capitulo.id})`);
  return { ...capitulo, ...tempos.capitulos[i] };
});
export const INICIO = Object.fromEntries(CAPITULOS.map(({ id, inicio }) => [id, inicio]));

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
// Ela fica um instante depois da voz, para dar tempo de ler o fim, ou até a seguinte
export const falaEm = (t) => LEGENDAS.filter((l) => t >= l.t - 0.1 && t < l.fim + 0.4).pop() || null;
export const legendaEm = (t) => semSobra(falaEm(t)?.texto || '');
// Palavra de até três letras anda com a seguinte: "É", "A" ou "Por" sozinhos no fim da linha parecem resto. Duas passadas,
// porque a primeira pula a segunda de duas seguidas, como em "e o dinheiro". E o nome da casa não se parte: "Grupo B4"
export function semSobra(texto) {
  const curta = /(^|\s)([\p{L}—]{1,3}) (?=\S)/gu, junta = '$1$2\u00a0';
  return texto.replace(/ (?=B4\b)/g, '\u00a0').replace(curta, junta).replace(curta, junta);
}
// As primeiras frases já estão escritas no céu: repeti-las embaixo seria ler duas vezes
export const naAbertura = (t) => t < CAPITULOS[0].falas[ABERTURA_ESCRITA.paragrafos.length].t - 0.3;
