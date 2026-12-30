import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import Quadro, { Chamada, pintar, coresDoTexto } from './Quadro';
import { MUNDOS, ambienteDe } from '../three/mundos';
import { ESCURA, ceuEm, contraste, letraEm } from '../../lib/letra';
import { CAPITULOS, QUADROS, CHAMADAS, legendaEm } from '../three/viagem/capitulos';
import { ideias } from '../three/viagem/legenda';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let casa, raiz;
beforeEach(() => { casa = document.body.appendChild(document.createElement('div')); raiz = createRoot(casa); });
afterEach(() => { act(() => raiz.unmount()); casa.remove(); });
const limpo = (texto) => texto.replace(/\s+/g, ' ').trim();

const cada = (olhar) => QUADROS.forEach((quadro) => { act(() => raiz.render(<Quadro key={quadro.chave} quadro={quadro} lado="e" />)); olhar(quadro, casa.children[0]); });
const palavras = (folha) => { const nos = document.createTreeWalker(folha, NodeFilter.SHOW_TEXT), lista = []; while (nos.nextNode()) lista.push(...nos.currentNode.data.split(/\s+/)); return lista.filter((p) => /[\p{L}\d]/u.test(p) && p !== 'R$'); }; // "R$ 5 mi" se lê "cinco milhões": o cifrão não conta

test('todo quadro do roteiro sabe se desenhar, com o título e todas as partes', () => {
  const faltas = [];
  cada((quadro, folha) => {
    const lido = limpo(casa.textContent);
    [quadro.titulo.replace(': ', ' '), quadro.termo, ...[...quadro.itens, ...quadro.casos].flatMap(({ texto, d }) => [texto, d])].filter((parte) => parte && !lido.includes(limpo(parte))).forEach((parte) => faltas.push(`${quadro.chave} (${quadro.tipo}): ${parte}`));
    if (quadro.tipo === 'pergunta') return; // só o título
    pintar(folha, quadro, quadro.itens[0].t - 0.05); const antes = [...folha.querySelectorAll('[data-t]')].filter((e) => Number(e.style.getPropertyValue('--a')) > 0).length;
    pintar(folha, quadro, quadro.ate - 0.3); const acesas = [...folha.querySelectorAll('[data-t]')].map((e) => Number(e.style.getPropertyValue('--a')));
    expect([quadro.chave, acesas.every((a) => a > 0.9), antes < acesas.length]).toEqual([quadro.chave, true, true]); // no fim, tudo aceso; antes da voz, não
  });
  expect(faltas).toEqual([]);
});

test('dá tempo de ler: até 14 palavras por quadro, com 0,35 s para cada uma, e o trecho que acende existe na fala', () => {
  const ruins = [];
  // Nos portões, o último é desenhado duas vezes, fechado e aberto. A esteira inteira é a exceção: a voz lê junto, e cada etapa, curta, acende quando é dita
  cada((quadro, folha) => { const n = palavras(folha).length, [cabem, cada] = quadro.tipo === 'esteira' ? [quadro.itens.length * 9, 0.3] : [quadro.tipo === 'portoes' ? 15 : 14, 0.35]; if (n > cabem || quadro.ate - quadro.de < n * cada) ruins.push(`${quadro.chave}: ${n} palavras em ${(quadro.ate - quadro.de).toFixed(1)} s`); });
  CAPITULOS.forEach(({ id, falas, quadros = [] }) => quadros.forEach(({ itens, casos = [] }) => [...itens, ...casos].forEach(({ n, em }) => { if (!falas[n]?.texto.includes(em)) ruins.push(`${id}: “${em}” não está na fala ${n}`); })));
  expect(ruins).toEqual([]);
});

test('em todo mundo, o texto do quadro e a legenda têm contraste de 4,5:1: no céu dele, com nuvem ou sem, e sobre pintura, cabine e espaço', () => {
  const cor = (x) => (x[0] === '#' ? [1, 3, 5].map((n) => parseInt(x.slice(n, n + 2), 16)) : x.match(/\d+/g).map(Number)), sobre = (fundo, veu, quanto) => fundo.map((c, n) => c + (veu[n] - c) * quanto), ruins = [], VEU = 0.86; // a força dele do lado do texto (index.css)
  [undefined, ...Object.keys(MUNDOS)].forEach((mundo) => [true, false].forEach((noCeu) => {
    if (noCeu && !mundo) return; const v = coresDoTexto(mundo, noCeu), dia = noCeu && letraEm(MUNDOS[mundo], 0.7) === ESCURA, // no alto de um céu escuro, a letra é a clara
      veu = cor(v['--veu']), alturas = [0.15, 0.3, 0.5, 0.7, 0.9], onde = `${mundo || 'espaço'}, ${noCeu ? 'no céu' : 'no escuro'}`;
    const conferir = (nome, fundo, minimo) => { const c = contraste(cor(v[nome]), fundo); if (c < minimo) ruins.push(`${onde}: ${nome} ${c.toFixed(1)}`); };
    (dia ? [...alturas.map((y) => ceuEm(MUNDOS[mundo], y)), [255, 255, 255]] : [[0, 0, 0], [96, 84, 72], [200, 196, 190]]).forEach((fundo) => Object.entries({ '--tinta': 4.5, '--fraco': 4.5, '--acende': 4.5, '--perigo': 4.5, '--fio': 3, '--cheio': 3 }).forEach(([nome, minimo]) => conferir(nome, sobre(fundo, veu, VEU), minimo)));
    ['--acende', '--perigo', '--cheio'].forEach((nome) => { if (contraste(veu, cor(v[nome])) < 4.5) ruins.push(`${onde}: letra sobre ${nome}`); }); // o texto dentro das formas é da cor do véu
    conferir('--legenda', cor(v['--sombra']), 7); if (dia) ['luz', 'sombra'].forEach((lado) => conferir('--legenda', sobre(cor(ambienteDe(mundo)[lado]), cor(v['--sombra']), 0.5), 4.5)); // no pé, as nuvens da frente, na luz e na sombra
  }));
  expect(ruins).toEqual([]); expect(coresDoTexto('Io', true)).toEqual(coresDoTexto(undefined, false)); // um corpo sem mundo fica com as cores do espaço
});

test('o sinal certo: o x vermelho só marca o erro, e nunca a conduta certa', () => {
  expect(QUADROS.flatMap(({ itens }) => itens).filter(({ m, texto }) => m === 'nao' && /^(pare|parar|recus|não |cheque|confir|avise |registr)/i.test(texto))).toEqual([]);
});

test('a legenda vira a linha numa pausa ou entre ideias, sem perder palavra', () => {
  expect(ideias('Quem responde é a fábrica, que assinou o contrato-mãe.')).toEqual(['Quem responde é a fábrica,', 'que assinou o contrato-\u2060mãe.']);
  expect(ideias('Registrada, a duplicata tem um dono só no registro do banco')).toEqual(['Registrada,', 'a duplicata tem um dono só no registro do banco']);
  CAPITULOS.flatMap(({ falas }) => falas).forEach(({ t, texto }) => { const frase = legendaEm(t + 0.01), partes = ideias(frase); expect(partes.length).toBeLessThan(3); expect([texto, partes.join(' ').replaceAll('\u2060', '')]).toEqual([texto, frase]); });
});

test('quem fala pelo telefone aparece com o nome e com a origem do número', () => {
  CHAMADAS.forEach(({ voz }) => { act(() => raiz.render(<Chamada voz={voz} />)); expect(casa.querySelector('b').textContent.length).toBeGreaterThan(5); expect(casa.querySelector('span').textContent.length).toBeGreaterThan(5); });
});
