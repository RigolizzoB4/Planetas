import { CAPITULOS, HISTORIA, INICIO, capituloEm, falaDe, legendaEm } from './capitulos';
import { PLANOS, NEGOU, TRAVA, LIBERA, ATRASO, planoEm } from './planos';
import { MUNDOS } from '../mundos';
import { mundoDo, mundoEm, forcaEm } from './passagens';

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
    chegadas.forEach((p) => expect(mundoEm((p.de + p.ate) / 2 + 0.2, p)).toEqual({ chave: mundoDo(p), forca: 1, luz: 1, inunda: 0, letras: 1, estrelas: 0 }));
    PLANOS.filter(({ chegada }) => !chegada).forEach((p) => expect(mundoEm((p.de + p.ate) / 2, p).letras).toBe(0));
  });
  test('na história, a cor já cobre a tela dos dois lados do corte para um mundo novo', () => {
    PLANOS.filter(({ chegada }) => chegada).forEach((p) => {
      const n = HISTORIA.trechos.findIndex(([, ate]) => ate > p.de + 1), [volta] = HISTORIA.trechos[n], entra = Math.max(volta, p.de), sai = volta > p.de ? HISTORIA.trechos[n - 1][1] : p.de;
      expect(mundoEm(entra + 0.02).inunda).toBeGreaterThan(0.95); expect(mundoEm(sai - 0.02).inunda).toBeGreaterThan(0.95);
      expect(mundoEm(sai - 0.02).vem).toBe(mundoDo(p)); // e já é a cor de quem vem: no corte, nada muda
    });
  });
  test('nenhuma legenda passa do corte para outro mundo: a letra trocaria de cor no meio dela', () => {
    const presas = PLANOS.filter(({ chegada, de }) => chegada && daHistoria(de) && legendaEm(de + 0.01) && legendaEm(de + 0.01) === legendaEm(de - 0.02) && mundoEm(de + 0.01).chave !== mundoEm(de - 0.02).chave);
    expect(presas.map(({ id }) => id)).toEqual([]);
  });
  test('do preto do espaço para um mundo, a pintura só clareia depois que as estrelas, que a tapam, sumiram: sem clarão de um quadro só', () => {
    const { chegada, de } = PLANOS.find((p) => p.chegada && mundoDo(p) === 'Mercury'), quadros = []; expect(chegada).toBeTruthy();
    for (let t = de - 0.5; t < de; t += 1 / 30) quadros.push(mundoEm(t));
    quadros.forEach(({ forca, estrelas }) => expect(Math.min(forca, estrelas)).toBeLessThan(0.05));
    quadros.slice(1).forEach(({ forca }, n) => expect(forca - quadros[n].forca).toBeLessThan(0.3));
  });
  test('a cor cai nos momentos de tensão, e só na história: nas lições, que ficam no meio das horas dela, é inteira', () => {
    expect(forcaEm(NEGOU + 1)).toBeCloseTo(0.5, 2); expect(forcaEm(falaDe('verdade', 2).frases.at(-1).fim)).toBeLessThan(0.36); expect(forcaEm(LIBERA + 1)).toBeCloseTo(1, 2);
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
