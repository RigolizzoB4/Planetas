import React from 'react';
import { ChevronRight } from 'lucide-react';
import { nomeNaB4 } from '../../lib/rotulos';
import { corposDoGate } from '../../lib/esteira';

// Uma etapa da operação ou uma área de apoio: o nome grande e o código miúdo. Aberta, conta o que acontece ali e, na lista
// (com `irPara`), leva aos planetas, luas e satélites onde ela fica.
export function Etapa({ etapa, objects = [], irPara, aberta }) {
  return (
    <details open={aberta} data-testid={`gate-${etapa.id}`} className="etapa">
      <summary>
        <span>{etapa.apoio ? etapa.rotulo : etapa.nome}</span>
        {!etapa.apoio && <small>{etapa.rotulo}</small>}
        <ChevronRight aria-hidden="true" />
      </summary>
      <p>{etapa.texto}</p>
      {irPara && (
        <div className="etapa-corpos">
          {corposDoGate(objects, etapa.id).map((corpo) => <button key={corpo.id} type="button" onClick={() => irPara(corpo)}>{nomeNaB4(corpo)}</button>)}
        </div>
      )}
    </details>
  );
}

// As quinze etapas e as áreas de apoio, fechadas no alto da lista. Sem esteira nos dados, nada aparece
export default function Esteira({ esteira, objects, irPara }) {
  const daOperacao = esteira.filter(({ apoio }) => !apoio), deApoio = esteira.filter(({ apoio }) => apoio);
  return [[`As ${daOperacao.length} etapas da operação`, daOperacao], ['Áreas de apoio', deApoio]].filter(([, etapas]) => etapas.length > 0).map(([titulo, etapas]) => (
    <details key={titulo} data-testid="esteira" className="etapa grupo">
      <summary><h2>{titulo}</h2><ChevronRight aria-hidden="true" /></summary>
      {etapas.map((etapa) => <Etapa key={etapa.id} etapa={etapa} objects={objects} irPara={irPara} />)}
    </details>
  ));
}
