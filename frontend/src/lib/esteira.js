// Esteira de crédito e cursos da Academia: leitura dos campos que o arquivo de dados traz em cada corpo.

// Corpos que entram numa etapa: os que trazem o id do gate na lista `customFields.gates`.
export const corposDoGate = (objects, gateId) =>
  objects.filter((obj) => Array.isArray(obj?.customFields?.gates) && obj.customFields.gates.includes(gateId));

// Cursos da Academia B4: os corpos do tipo "curso". O arquivo é editado à mão: só passa o curso com nome em texto,
// módulos em número e, se houver link, link de página segura.
export const cursosDe = (objects) => objects
  .filter((obj) => obj?.type === 'curso' && typeof obj.customFields?.curso?.nome === 'string' && typeof obj.customFields.curso.modulos === 'number')
  .map((obj) => {
    const { link, titulos, ...curso } = obj.customFields.curso;
    return { ...curso, id: obj.id, titulos: Array.isArray(titulos) ? titulos.filter((t) => typeof t === 'string') : [], link: typeof link === 'string' && link.startsWith('https://') ? link : null };
  });

// Que cursos a ficha de um corpo mostra: o próprio, se for um satélite de curso; todos, na nave da Academia; os da área,
// no corpo dela; e, onde a área não tem curso próprio, os que valem para toda a equipe.
export function cursosDaFicha(objects, obj) {
  const cursos = cursosDe(objects), chave = obj?.sceneKey || obj?.name;
  if (obj?.type === 'curso') return cursos.filter(({ id }) => id === obj.id);
  if (chave === 'Aurora 7') return cursos;
  if (!obj?.customFields?.moduleName) return [];
  const daArea = cursos.filter(({ area }) => area === chave);
  return daArea.length ? daArea : cursos.filter(({ grupo }) => grupo === 'toda a equipe');
}

// Os cursos em fila, na ordem em que a viagem passa por eles: para andar de um para o anterior ou o próximo
const NA_ORDEM = ['Mercury', 'Moon', 'Mars', 'Saturn', 'Earth'];
export const cursosEmFila = (objects) => cursosDe(objects).sort((a, b) => NA_ORDEM.indexOf(a.area) - NA_ORDEM.indexOf(b.area));
