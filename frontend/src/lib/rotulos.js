// Textos da interface em português. As chaves em inglês são as que o código e os dados usam.
export const TIPO_PT = { sun: 'Estrela', planet: 'Planeta', satellite: 'Satélite', asteroid: 'Asteroide', curso: 'Curso' };

export const STATUS_PT = { active: 'ativo', inactive: 'inativo' };

export const PRESET_PT = {
  'Overview': 'Visão geral',
  'Sun Focus': 'Foco no Sol',
  'Earth Focus': 'Foco na Terra',
  'Satellite Ring': 'Anel de satélites',
  'Top View': 'Vista de cima',
  'Olho de Deus': 'Olho de Deus'
};

// Nome de cada corpo da cena, para o rótulo de quem não tem ficha (as luas em volta dos planetas)
export const NOME_PT = {
  Sun: 'Sol', Mercury: 'Mercúrio', Venus: 'Vênus', Earth: 'Terra', Mars: 'Marte', Jupiter: 'Júpiter',
  Saturn: 'Saturno', Uranus: 'Urano', Neptune: 'Netuno', Pluto: 'Plutão',
  Moon: 'Lua', Phobos: 'Fobos', Ganymede: 'Ganimedes', Callisto: 'Calisto', Titan: 'Titã', Enceladus: 'Encélado',
  Rhea: 'Reia', Titania: 'Titânia', Triton: 'Tritão', Proteus: 'Proteu', Charon: 'Caronte'
};

// Textos de cada módulo da B4 na ficha, na ordem em que aparecem. A busca da lista também olha para eles.
export const CAMPOS_DO_MODULO = [['papel', 'O que faz'], ['esteira', 'Área e etapa'], ['ligacao', 'Ligação com o FX']];

// As linhas que o registro traz de fato. O arquivo de dados é editado à mão: o que não for texto fica de fora.
export const linhasDoModulo = (campos = {}) =>
  CAMPOS_DO_MODULO.filter(([campo]) => typeof campos[campo] === 'string' && campos[campo]);

// Busca da lista. Gate (G1, G10) casa como palavra inteira, para G1 não trazer G10 nem G14;
// o hífen digitado vale pelo travessão dos dados (G0–G1) e o acento não faz falta (jupiter acha Júpiter). Campo que não é texto não casa.
const GATE = /^g\d+$/;
const simples = (texto) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/–/g, '-');
export function casaBusca(texto, busca) {
  if (typeof texto !== 'string') return false;
  const onde = simples(texto);
  const oQue = simples(busca);
  return GATE.test(oQue) ? new RegExp(`(^|[^a-z0-9])${oQue}(?![0-9])`).test(onde) : onde.includes(oQue);
}

// O que a cena escreve em cada rótulo: o planeta mostra o nome e, embaixo, o módulo que ele representa;
// o satélite do anel mostra só o módulo. Módulo ilustrativo (`exemplo: true`) leva a mesma marca da ficha.
export function textoDoRotulo(ficha, registro) {
  const campos = registro?.customFields || {};
  const modulo = campos.moduleName ? `${campos.moduleName}${campos.exemplo ? ' (exemplo)' : ''}` : '';
  const nome = registro?.name || NOME_PT[ficha.chave] || ficha.chave;
  return ficha.modulo ? { texto: modulo || nome, sub: '' } : { texto: nome, sub: modulo };
}

// Desenha o rótulo no canvas da cena (512 × 256): o nome e, quando há, o módulo numa segunda linha, menor e na cor da marca.
// O último argumento de fillText encolhe o texto comprido para caber, em vez de cortar nas pontas.
export function desenharRotulo(ctx, texto, sub) {
  ctx.clearRect(0, 0, 512, 256);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'white';
  ctx.font = '60px Arial';
  ctx.fillText(texto, 256, 140, 500);
  if (sub) {
    ctx.fillStyle = '#F3AE3E';
    ctx.font = '38px Arial';
    ctx.fillText(sub, 256, 196, 500);
  }
}
