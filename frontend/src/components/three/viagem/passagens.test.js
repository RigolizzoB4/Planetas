import { CAPITULOS, HISTORIA, INICIO, capituloEm, falaDe, legendaEm } from './capitulos';
import { PLANOS, NEGOU, TRAVA, LIBERA, ATRASO, planoEm } from './planos';
import { MUNDOS } from '../mundos';
import { mundoDo, mundoEm, forcaEm, trocaEm, tamanhoDaQueSai } from './passagens';

const daHistoria = (t) => HISTORIA.trechos.some(([de, ate]) => t >= de && t < ate);

describe('os mundos no filme', () => {
  test('todo plano, também os das lições, cai num mundo que existe ou no preto do espaço', () => {
    const quais = [...new Set(PLANOS.map(mundoDo))].filter(Boolean);
    expect(quais.filter((q) => !MUNDOS[q])).toEqual([]);
    expect(Object.keys(MUNDOS).filter((q) => !['Abertura', 'Sun'].includes(q) && !quais.includes(q))).toEqual([]);
    PLANOS.filter((p) => p.aula && mundoDo(p)).forEach((p) => { const { corpo } = CAPITULOS[capituloEm((p.de + p.ate) / 2)]; expect([p.id, mundoDo(p)]).toEqual([p.id, corpo === 'Sun' ? 'Brasa' : corpo]); });
    PLANOS.filter(({ chao, noite, cinturao, final }) => chao || noite || cinturao || final).forEach((p) => expect(mundoDo(p)).toBeNull());
  });
  test('cada parada tem uma chegada, com o letreiro e a cor inteira, e nenhum outro plano tem letras', () => {
    const chegadas = PLANOS.filter(({ chegada }) => chegada);
    expect(chegadas.map(mundoDo)).toEqual(['Mercury', 'Moon', 'Titan', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto', 'Earth']);
    chegadas.forEach((p) => expect(mundoEm(Math.max((p.de + p.ate) / 2 + 0.2, p.de + 1.45), p)).toEqual({ chave: mundoDo(p), forca: 1, luz: 1, inunda: 0, letras: 1, estrelas: 0 }));
    PLANOS.filter(({ chegada }) => !chegada).forEach((p) => expect(mundoEm((p.de + p.ate) / 2, p).letras).toBe(0));
  });
  // Na história, as lições ficam puladas: entre a parada que sai e a que entra, o relógio salta
  const TROCAS = PLANOS.filter(({ chegada }) => chegada).map((p) => { const n = HISTORIA.trechos.findIndex(([, ate]) => ate > p.de + 1), [volta] = HISTORIA.trechos[n]; return { p, de: Math.max(volta, p.de), sai: volta > p.de ? HISTORIA.trechos[n - 1][1] : p.de }; });
  test('a passagem de um mundo para outro não acende a tela: a cor de quem vem tinge pouco, devagar, e igual dos dois lados do corte', () => {
    TROCAS.forEach(({ p, de, sai }) => {
      const antes = mundoEm(sai - 0.001), depois = mundoEm(de + 0.001); expect(antes.vem).toBe(mundoDo(p)); expect(depois.chave).toBe(mundoDo(p));
      if (antes.forca) expect(antes.inunda).toBeCloseTo(depois.inunda, 2);
      const tons = [...Array.from({ length: 30 }, (_, k) => sai - 1 + k / 30), ...Array.from({ length: 50 }, (_, k) => de + k / 30)].map((t) => mundoEm(t).inunda);
      expect(Math.max(...tons)).toBeLessThan(0.4); tons.slice(1).forEach((q, k) => expect(Math.abs(q - tons[k])).toBeLessThan(antes.forca || k !== 29 ? 0.03 : 0.4)); // vindo do preto, quem esconde o corte é a imagem que se desfaz
    });
  });
  test('a imagem que sai cresce sem parar: a mesma velocidade antes e depois do corte, e nunca além da beira do que foi guardado', () => {
    TROCAS.forEach(({ de, sai }) => {
      const corte = trocaEm(sai - 0.01), tam = (t) => tamanhoDaQueSai(t, corte), v = (t) => (tam(t + 0.005) - tam(t - 0.005)) / 0.01; expect(corte).toBe(trocaEm(de + 0.01));
      expect(tam(sai - corte.empurra)).toBeCloseTo(1, 5); expect(tam(sai - 1e-6)).toBeCloseTo(tam(de), 4); expect(v(sai - 0.006)).toBeCloseTo(v(de + 0.006), 1); expect(tam(de + corte.dura)).toBeLessThan(1.25);
    });
    expect(tamanhoDaQueSai(9.9, { sai: 10, de: 10, dura: 1 })).toBe(1); // na fusão comum, ninguém empurra
  });
  test('nenhuma legenda passa do corte para outro mundo: a letra trocaria de cor no meio dela', () => {
    const presas = PLANOS.filter(({ chegada, de }) => chegada && daHistoria(de) && legendaEm(de + 0.01) && legendaEm(de + 0.01) === legendaEm(de - 0.02) && mundoEm(de + 0.01).chave !== mundoEm(de - 0.02).chave);
    expect(presas.map(({ id }) => id)).toEqual([]);
  });
  test('do preto do espaço para um mundo, a pintura espera o corte: antes dele, o céu ainda é o das estrelas', () => {
    const { de } = PLANOS.find((p) => p.chegada && mundoDo(p) === 'Mercury'); for (let t = de - 0.5; t < de; t += 1 / 30) { const { forca, estrelas, inunda } = mundoEm(t); expect([forca, estrelas, inunda]).toEqual([0, 1, 0]); }
  });
  test('a cor cai nos momentos de tensão, e só na história: nas lições, que ficam no meio das horas dela, é inteira', () => {
    expect(forcaEm(NEGOU + 1)).toBeCloseTo(0.5, 2); expect(forcaEm(falaDe('verdade', 2).frases.at(-1).fim)).toBeLessThan(0.4); expect(forcaEm(LIBERA + 1)).toBeCloseTo(1, 2);
    expect(TRAVA).toBeGreaterThan(NEGOU); expect(forcaEm(ATRASO + 1)).toBeCloseTo(0.3, 2);
    PLANOS.filter((p) => p.aula && mundoDo(p) && mundoDo(p) !== 'Brasa').forEach((p) => { const t = (p.de + p.ate) / 2; expect(Boolean(CAPITULOS[capituloEm(t)].aula)).toBe(true); expect(forcaEm(t)).toBe(1); });
  });
  test('perto do Sol o ar se aquece aos poucos, sem salto entre a porta e a cadeira nem quando a câmera recua', () => {
    expect(forcaEm(INICIO.cabine + 0.01)).toBeLessThan(0.02);
    const doSol = []; for (let t = INICIO.cabine + 0.02; t < INICIO.comercial - 1; t += 0.05) if (daHistoria(t) && mundoDo(planoEm(t)) === 'Brasa') doSol.push(mundoEm(t));
    expect(Math.max(...doSol.map(({ forca }) => forca))).toBeCloseTo(1, 2);
    doSol.slice(1).forEach((m, n) => ['forca', 'estrelas'].forEach((q) => expect(Math.abs(m[q] - doSol[n][q])).toBeLessThan(0.1)));
    doSol.forEach(({ forca, estrelas }) => expect(Math.min(forca, estrelas)).toBeLessThan(0.05)); // o céu de estrelas tapa a pintura: um só entra quando o outro já saiu
  });
});
