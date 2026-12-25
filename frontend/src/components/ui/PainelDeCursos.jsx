import React from 'react';
import { ExternalLink } from 'lucide-react';
import { findBySceneKey } from '../../store/solarSystemStore';
import { cursosEmFila } from '../../lib/esteira';
import { CAPITULOS } from '../three/viagem/capitulos';
import { PAINEL_DOS_CURSOS, palavra } from '../three/viagem/planos';

// Parada cuja área não tem curso próprio mostra um dos que valem para toda a equipe
const GERAL = { mesa: 'curso-fidc', monitoramento: 'curso-etica', ri: 'curso-conselho' };

// O curso de cada parada, na ordem da viagem. A última, a Terra, é a Academia: a lista inteira. Capítulo sem curso
// (a abertura, o Sol) fica de fora sozinho: nenhum curso tem a área dele.
export function roteiroDeCursos(objects) {
  const fila = cursosEmFila(objects);
  return CAPITULOS.flatMap(({ id: parada, corpo, inicio, fim }) => {
    const geral = GERAL[parada], daqui = fila.filter(({ id, area }) => (geral ? id === geral : area === corpo));
    if (!daqui.length) return [];
    const [de, ate] = PAINEL_DOS_CURSOS[parada] || [inicio + 1.2, fim], comum = { onde: findBySceneKey(objects, corpo)?.name, de, ate };
    const comSatelite = (c) => ({ ...c, satelite: objects.find(({ id }) => id === c.id).sceneKey });
    return [parada === 'academia' ? { ...comum, todos: fila.map(comSatelite) } : { ...comum, curso: daqui[0], geral: Boolean(geral) }];
  });
}
export const vezDoCurso = (roteiro, t) => roteiro.findIndex(({ de, ate }) => t >= de && t < ate);

const Vizinhos = ({ antes, depois }) => (
  <p className="vc-vizinhos">
    <span>{antes ? <>Antes: <b>{antes.onde}</b></> : 'Primeira parada'}</span>
    <span>{depois ? <>Depois: <b>{depois.onde}</b></> : 'Última parada'}</span>
  </p>
);
const Aula = ({ curso, aoSair, children }) => (
  <a href={curso.link} target="_blank" rel="noopener noreferrer" onClick={aoSair} aria-label={`Fazer o curso ${curso.nome} (abre em outra aba e pede o login da empresa)`}>{children}</a>
);

// Painel à direita: o curso desta parada, com os módulos, e as paradas de antes e depois; na Terra, os sete cursos, com o do satélite que
// está em cena aceso (sonda). Quem entra nele com o teclado ou abre uma aula pausa a viagem, para o painel não trocar no meio da leitura.
export default function PainelDeCursos({ roteiro, vez, sonda, aoSair }) {
  const agora = roteiro[vez];
  if (!agora) return null;
  const { curso, todos, onde, geral, de } = agora;
  return (
    <aside className="viagem-cursos" aria-label="Cursos da Academia nesta parada. Pause a viagem para ler." onFocus={aoSair} data-testid="viagem-cursos">
      <div key={de}>
        {todos ? (
          <section>
            <span className="vc-onde">Academia B4 · {onde}</span>
            <h3>Os sete cursos</h3>
            <ul className="vc-todos">{todos.map((c) => <li key={c.id} className={sonda === c.satelite ? 'vc-em-cena' : undefined}><Aula curso={c} aoSair={aoSair}><span>{c.nome}</span><small>{c.modulos} módulos · {c.sonda}</small></Aula></li>)}</ul>
          </section>
        ) : (
          <section>
            <span className="vc-onde">Academia B4 · {onde}{geral ? '' : `, ${curso.sonda}`}</span>
            <h3>{curso.nome}</h3>
            <ol>{curso.titulos.map((titulo) => <li key={titulo}>{titulo}</li>)}</ol>
            <Aula curso={curso} aoSair={aoSair}>Fazer o curso <ExternalLink size="1em" aria-hidden="true" /></Aula>
          </section>
        )}
        <Vizinhos antes={roteiro[vez - 1]} depois={roteiro[vez + 1]} />
      </div>
    </aside>
  );
}

// No fim, as oito paradas, uma a uma, enquanto a Dora pergunta por qual começar. Um toque termina a viagem ali
const PARADAS = CAPITULOS.filter(({ corpo }) => corpo && corpo !== 'Sun');
export const MOSTRA_AS_PARADAS = palavra('livre', 1, 'Por');
export function PainelDeParadas({ objects, aoEscolher, aoSair }) {
  return (
    <aside className="viagem-cursos paradas" aria-label="As paradas da viagem" onFocus={aoSair} data-testid="viagem-paradas">
      <div>
        <p className="vc-marca">As paradas <span>toque numa para começar</span></p>
        <section>
          <ul className="vc-todos">{PARADAS.map(({ id, corpo, area }) => {
            const objeto = findBySceneKey(objects, corpo);
            return objeto && <li key={id}><button type="button" onClick={() => aoEscolher(objeto)}><span>{area}</span><small>{objeto.name}</small></button></li>;
          })}</ul>
        </section>
      </div>
    </aside>
  );
}
