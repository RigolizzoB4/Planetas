import { readFileSync } from 'fs';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import Quadro, { Chamada, pintar } from './Quadro';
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
  cada((quadro, folha) => { const n = palavras(folha).length; if (n > 14 || quadro.ate - quadro.de < n * 0.35) ruins.push(`${quadro.chave}: ${n} palavras em ${(quadro.ate - quadro.de).toFixed(1)} s`); });
  CAPITULOS.forEach(({ id, falas, quadros = [] }) => quadros.forEach(({ itens, casos = [] }) => [...itens, ...casos].forEach(({ n, em }) => { if (!falas[n]?.texto.includes(em)) ruins.push(`${id}: “${em}” não está na fala ${n}`); })));
  expect(ruins).toEqual([]);
});

test('nos doze mundos, o texto do quadro tem contraste de 4,5:1 sobre qualquer fundo, do preto da cabine à nuvem branca', () => {
  const css = readFileSync('src/index.css', 'utf8'), regras = [...css.matchAll(/\.viagem-voo(?:\[data-mundo=(\w+)\])? \{ --legenda([^}]+)\}/g)], ruins = [];
  const cor = (x) => (x[0] === '#' ? [1, 3, 5].map((n) => parseInt(x.slice(n, n + 2), 16)) : x.split(' ').map(Number)), luz = (c) => c.reduce((soma, v, n) => soma + [0.2126, 0.7152, 0.0722][n] * (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4), 0);
  const contraste = (a, b) => { const [x, y] = [luz(a), luz(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const espaco = Object.fromEntries([...regras[0][2].matchAll(/--(\w+): ([^;]+);/g)].map(([, nome, v]) => [nome, v]));
  regras.forEach(([, mundo = 'espaço', corpo]) => {
    const v = { ...espaco, ...Object.fromEntries([...corpo.matchAll(/--(\w+): ([^;]+);/g)].map(([, nome, x]) => [nome, x])) }, veu = cor(v.veu);
    [0, 255].forEach((fundo) => { const atras = veu.map((x) => x * v.denso + fundo * (1 - v.denso)); Object.entries({ tinta: 4.5, fraco: 4.5, acende: 4.5, perigo: 4.5, fio: 3, cheio: 3 }).forEach(([nome, minimo]) => { const c = contraste(cor(v[nome]), atras); if (c < minimo) ruins.push(`${mundo}: ${nome} ${c.toFixed(1)} sobre ${fundo ? 'branco' : 'preto'}`); }); });
    ['acende', 'perigo', 'cheio'].forEach((nome) => { const c = contraste(veu, cor(v[nome])); if (c < 4.5) ruins.push(`${mundo}: letra sobre ${nome} ${c.toFixed(1)}`); });
  });
  expect(regras.length).toBe(13); expect(ruins).toEqual([]);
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
