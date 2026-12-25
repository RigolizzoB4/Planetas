// Órbita de cada satélite de curso em volta do corpo da área. Arquivo à parte para o teste conferir com os dados.
// modelo: a sonda real (NASA 3D Resources) que visitou aquele corpo; na Terra, três que trabalham em volta dela
// em: corpo que ele acompanha; angulo: onde está quando a viagem guiada começa; dobras: quantas dobras a manta tem de ponta a ponta;
// azul: a partir de que azul a cor vale como célula solar (os pratos do TDRS também são azulados); rede: 1 = pratos de tela dourada
export const ORBITAS_DOS_CURSOS = [
  { chave: 'Curso Comercial', modelo: 'messenger', em: 'Mercury', orbita: 1.15, alto: 0.22, tamanho: 0.5, velocidade: 0.16, angulo: 0.6 },
  { chave: 'Curso Credito', modelo: 'lro', em: 'Moon', orbita: 0.95, alto: 0.2, tamanho: 0.44, velocidade: 0.16, angulo: 2.2 },
  { chave: 'Curso Antifraude', modelo: 'mro', em: 'Mars', orbita: 1.02, alto: 0.34, tamanho: 0.5, velocidade: 0.15, angulo: 0.9 },
  { chave: 'Curso Checagem', modelo: 'cassini', em: 'Saturn', orbita: 3.4, alto: 1.7, tamanho: 0.9, velocidade: 0.08, angulo: 1.4 },
  { chave: 'Curso FIDC', modelo: 'hubble', em: 'Earth', orbita: 1.75, alto: 0.35, tamanho: 0.56, velocidade: 0.03, angulo: 2.9, dobras: 140 },
  { chave: 'Curso Etica', modelo: 'landsat', em: 'Earth', orbita: 2.0, alto: -0.45, tamanho: 0.6, velocidade: 0.03, angulo: 4.6 },
  { chave: 'Curso Conselho', modelo: 'tdrs', em: 'Earth', orbita: 1.9, alto: 0.75, tamanho: 0.62, velocidade: 0.03, angulo: 6.3, azul: 1.4, rede: 1 }
];
