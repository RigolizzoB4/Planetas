import { CAPITULOS, HISTORIA, EPISODIOS, TOTAL, programaDe, minutagem, deCorpo, chamadaDaLicao } from './capitulos';

test('a história é o que não é lição, e cada lição mora num só episódio: juntos, são o roteiro inteiro', () => {
  const lidos = [HISTORIA, ...EPISODIOS].flatMap(({ capitulos }) => capitulos);
  expect([...lidos].sort()).toEqual(CAPITULOS.map(({ id }) => id).sort());
  expect(HISTORIA.capitulos).toEqual(CAPITULOS.filter(({ aula }) => !aula).map(({ id }) => id));
  expect([HISTORIA, ...EPISODIOS].reduce((soma, { duracao }) => soma + duracao, 0)).toBeCloseTo(TOTAL, 0);
});
test('os oito episódios vêm na ordem da rota, com título e nome em português', () => {
  expect(EPISODIOS.map(({ id }) => id)).toEqual(['Mercury', 'Moon', 'Titan', 'Venus', 'Mars', 'Jupiter', 'Uranus', 'Earth']);
  EPISODIOS.forEach(({ nome, titulo, capitulos }) => { expect(nome).toBeTruthy(); expect(titulo).toBeTruthy(); expect(capitulos.length).toBeGreaterThan(0); });
  expect(programaDe('Mars').nome).toBe('Marte'); expect(programaDe('historia')).toBe(HISTORIA);
});
test('a chamada da lição diz de quem ela é, o assunto e quanto dura', () => {
  expect(chamadaDaLicao({ corpo: 'Mars', titulo: 'A ligação e os golpes', duracao: 130.4 })).toBe('Lição de Marte: a ligação e os golpes · 2:10');
  expect([deCorpo('Moon'), deCorpo('Earth'), deCorpo('Sun'), deCorpo('Titan')]).toEqual(['da Lua', 'da Terra', 'do Sol', 'de Titã']);
  expect([minutagem(0), minutagem(59.9), minutagem(190), minutagem(600)]).toEqual(['0:00', '0:59', '3:10', '10:00']);
});
