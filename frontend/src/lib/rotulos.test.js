import { textoDoRotulo, desenharRotulo, casaBusca, achado, nomeNaB4 } from './rotulos';

describe('rótulo de cada corpo na cena', () => {
  test('planeta: o nome do corpo e, embaixo, o módulo da B4', () => {
    // Nome diferente do da tabela NOME_PT de propósito: com 'Júpiter' o teste passaria mesmo se o rótulo ignorasse os dados
    const jupiter = { name: 'Júpiter, o gigante', customFields: { moduleName: 'Gestor de Recursos' } };
    expect(textoDoRotulo({ chave: 'Jupiter' }, jupiter)).toEqual({ texto: 'Júpiter, o gigante', sub: 'Gestor de Recursos' });
  });

  test('módulo ilustrativo (exemplo: true) leva a marca "(exemplo)"', () => {
    const terra = { name: 'Terra', customFields: { moduleName: 'User Interface', exemplo: true } };
    expect(textoDoRotulo({ chave: 'Earth' }, terra)).toEqual({ texto: 'Terra', sub: 'User Interface (exemplo)' });
  });

  test('sem registro ou sem módulo nos dados, vale o nome do corpo em português', () => {
    expect(textoDoRotulo({ chave: 'Mercury' }, undefined)).toEqual({ texto: 'Mercúrio', sub: '' });
    expect(textoDoRotulo({ chave: 'Moon' }, { name: 'Lua', customFields: {} })).toEqual({ texto: 'Lua', sub: '' });
    expect(textoDoRotulo({ chave: 'Jason-2' }, undefined)).toEqual({ texto: 'Jason-2', sub: '' });
  });
});

test('o nome no site inteiro é "planeta · área"; o curso e a sonda ficam só com o próprio nome', () => {
  expect(nomeNaB4({ name: 'Marte', type: 'planet', customFields: { moduleName: 'Checagem' } })).toBe('Marte · Checagem');
  expect(nomeNaB4({ name: 'Antifraude', type: 'curso', customFields: { moduleName: 'Curso · 7 módulos' } })).toBe('Antifraude');
  expect(nomeNaB4({ name: 'Parker Solar Probe', type: 'satellite', customFields: {} })).toBe('Parker Solar Probe');
});

describe('desenho do rótulo na tela da cena', () => {
  const tela = () => {
    const escritos = [];
    return { escritos, clearRect: () => {}, fillText: (...args) => escritos.push(args) };
  };

  test('sem módulo embaixo, escreve só a linha do nome', () => {
    const ctx = tela();
    desenharRotulo(ctx, 'Birô de Crédito', '');
    expect(ctx.escritos).toEqual([['Birô de Crédito', 256, 140, 500]]);
  });

  test('com módulo, escreve o nome e a segunda linha', () => {
    const ctx = tela();
    desenharRotulo(ctx, 'Saturno', 'Agendamento de Checagem');
    expect(ctx.escritos).toEqual([['Saturno', 256, 140, 500], ['Agendamento de Checagem', 256, 196, 500]]);
  });
});

describe('busca da lista', () => {
  test('acha um pedaço do texto, sem ligar para maiúsculas', () => {
    expect(casaBusca('Birô de Crédito', 'biro')).toBe(true);
    expect(casaBusca('Júpiter', 'jupiter')).toBe(true);
    expect(casaBusca('Titã', 'tita')).toBe(true);
    expect(casaBusca('Birô de Crédito', 'cadastrais')).toBe(false);
  });

  test('gate é palavra inteira: G1 não traz G10 nem G14', () => {
    expect(casaBusca('G0–G1 · Comercial.', 'g1')).toBe(true);
    expect(casaBusca('G10 · Monitoramento.', 'g1')).toBe(false);
    expect(casaBusca('Toda a esteira (G0–G14).', 'G1')).toBe(false);
    expect(casaBusca('G10 · Monitoramento.', 'g10')).toBe(true);
  });

  test('hífen digitado acha o travessão dos dados', () => {
    expect(casaBusca('G0–G1 · Comercial.', 'g0-g1')).toBe(true);
  });

  test('com mais de uma palavra, cada uma precisa aparecer em algum texto do item', () => {
    expect(achado(['Marte', 'Checagem'], ' checagem marte ')).toBe(true);
    expect(achado(['Marte', 'Checagem'], 'checagem vênus')).toBe(false);
  });

  test('campo que não é texto não casa nem derruba a busca', () => {
    [5, null, undefined, ['G2'], { gate: 'G2' }].forEach((valor) => expect(casaBusca(valor, 'g2')).toBe(false));
  });
});
