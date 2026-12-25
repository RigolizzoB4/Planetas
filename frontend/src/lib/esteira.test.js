import { corposDoGate, cursosDe, cursosDaFicha } from './esteira';

describe('corpos de cada etapa da esteira', () => {
  const lua = { sceneKey: 'Moon', customFields: { gates: ['G2', 'G10'] } };
  const marte = { sceneKey: 'Mars', customFields: { gates: ['G5', 'G9'] } };
  const terra = { sceneKey: 'Earth', customFields: {} };

  test('entra na etapa o corpo que traz o gate na sua lista', () => {
    expect(corposDoGate([lua, marte, terra], 'G10')).toEqual([lua]);
    expect(corposDoGate([lua, marte, terra], 'G5')).toEqual([marte]);
  });

  test('G1 não puxa quem está no G10: a lista é comparada por inteiro, não por pedaço de texto', () => {
    expect(corposDoGate([lua], 'G1')).toEqual([]);
  });

  test('corpo sem lista de gates, ou com a lista fora do formato, não entra em etapa nenhuma', () => {
    expect(corposDoGate([terra, { customFields: { gates: 'G5' } }, {}], 'G5')).toEqual([]);
  });
});

describe('cursos da Academia', () => {
  const curso = (id, area, grupo, link = `https://portal/${id}.html`) => ({ id, type: 'curso', customFields: { moduleName: id, curso: { nome: id, modulos: 7, area, grupo, link } } });
  const etica = curso('etica', 'Earth', 'toda a equipe'), antifraude = curso('antifraude', 'Mars', 'por área');
  const marte = { id: 'marte', sceneKey: 'Mars', customFields: { moduleName: 'Lastro' } }, urano = { id: 'urano', sceneKey: 'Uranus', customFields: { moduleName: 'Monitoramento' } };
  const aurora = { id: 'aurora-7', sceneKey: 'Aurora 7', customFields: { moduleName: 'Academia B4' } };
  const todos = [marte, urano, aurora, etica, antifraude];
  const ids = (obj) => cursosDaFicha(todos, obj).map(({ id }) => id);

  test('só passa o curso com nome em texto e módulos em número, e o link só se for de página segura', () => {
    expect(cursosDe([{ type: 'curso', customFields: { curso: { nome: 'Sem número' } } }, { type: 'curso' }, null, marte])).toEqual([]);
    expect(cursosDe([curso('x', 'Mars', 'por área', 'javascript:alert(1)')])[0].link).toBeNull();
    expect(cursosDe([antifraude])[0].link).toBe('https://portal/antifraude.html');
  });

  test('a ficha mostra o próprio curso, os da área ou, sem curso da área, os de toda a equipe', () => {
    expect(ids(antifraude)).toEqual(['antifraude']);
    expect(ids(marte)).toEqual(['antifraude']);
    expect(ids(urano)).toEqual(['etica']);
    expect(ids(aurora)).toEqual(['etica', 'antifraude']);
    expect(ids({ id: 'parker', sceneKey: 'Parker', customFields: {} })).toEqual([]);
  });
});
