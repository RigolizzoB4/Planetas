import React from 'react';
import { ChevronRight } from 'lucide-react';
import { nomeNaB4 } from '../../lib/rotulos';
import { corposDoGate } from '../../lib/esteira';

// Uma etapa da operação ou uma área de apoio: o nome grande e o código miúdo. Aberta, conta o que acontece ali e, na lista
// (com `irPara`), leva aos planetas, luas e satélites onde ela fica.
export function Etapa({ etapa, objects = [], irPara, aberta }) {
  return (
    <details open={aberta} data-testid={`gate-${etapa.id}`} className="group border-t border-border/40 first:border-t-0">
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-3 rounded-md py-2 text-sm hover:text-[#F3AE3E] group-open:text-[#F3AE3E] [&::-webkit-details-marker]:hidden">
        <span className="flex-1">{etapa.apoio ? etapa.rotulo : etapa.nome}</span>
        {!etapa.apoio && <small className="text-xs tabular-nums text-muted-foreground">{etapa.rotulo}</small>}
        <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" />
      </summary>
      <p className="pb-2 text-sm leading-relaxed text-foreground/80">{etapa.texto}</p>
      {irPara && (
        <div className="flex flex-wrap gap-2 pb-3">
          {corposDoGate(objects, etapa.id).map((corpo) => (
            <button key={corpo.id} type="button" onClick={() => irPara(corpo)} className="min-h-[40px] rounded-md bg-[#F3AE3E]/10 px-2.5 py-1 text-left text-xs text-[#F3AE3E] hover:bg-[#F3AE3E]/20">{nomeNaB4(corpo)}</button>
          ))}
        </div>
      )}
    </details>
  );
}

// As quinze etapas e as áreas de apoio, fechadas no alto da lista. Sem esteira nos dados, nada aparece
export default function Esteira({ esteira, objects, irPara }) {
  const daOperacao = esteira.filter(({ apoio }) => !apoio), deApoio = esteira.filter(({ apoio }) => apoio);
  return [[`As ${daOperacao.length} etapas da operação`, daOperacao], ['Áreas de apoio', deApoio]].filter(([, etapas]) => etapas.length > 0).map(([titulo, etapas]) => (
    <details key={titulo} data-testid="esteira" className="group/lista rounded-md bg-muted/40 px-3">
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between text-sm font-medium hover:text-[#F3AE3E] [&::-webkit-details-marker]:hidden">
        <h2 className="font-sans font-medium">{titulo}</h2>
        <ChevronRight aria-hidden="true" className="h-4 w-4 text-muted-foreground transition-transform group-open/lista:rotate-90" />
      </summary>
      {etapas.map((etapa) => <Etapa key={etapa.id} etapa={etapa} objects={objects} irPara={irPara} />)}
    </details>
  ));
}
