import React from 'react';
import { useSolarSystemStore } from '../../store/solarSystemStore';
import { corposDoGate } from '../../lib/esteira';
import { cn } from '../../lib/utils';

// Painel da esteira de crédito, no alto da lista: um botão por etapa (G0 a G14). A etapa escolhida mostra
// o seu texto e deixa na lista só os corpos que entram nela. Sem esteira nos dados, o painel não aparece.
export default function Esteira() {
  const { esteira, gateAtivo, setGateAtivo, objects } = useSolarSystemStore();
  if (!esteira.length) return null;

  const etapa = esteira.find((gate) => gate.id === gateAtivo);
  const quantos = etapa ? corposDoGate(objects, etapa.id).length : 0;

  return (
    <section data-testid="esteira" aria-label="Esteira de crédito">
      <h2 className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: '#B4B4B4' }}>
        Esteira de crédito
      </h2>
      <div className="flex flex-wrap gap-1.5">
        {esteira.map((gate) => (
          <button
            key={gate.id}
            type="button"
            data-testid={`gate-${gate.id}`}
            aria-pressed={gate.id === gateAtivo}
            title={gate.nome}
            onClick={() => setGateAtivo(gate.id)}
            className={cn(
              'min-h-[40px] min-w-[40px] px-2.5 rounded-md border text-xs font-mono transition-colors',
              gate.id === gateAtivo
                ? 'bg-[#F3AE3E]/20 border-[#F3AE3E]/60 text-[#F3AE3E]'
                : 'border-border/40 text-[#B4B4B4] hover:bg-white/5'
            )}
          >
            {gate.rotulo}
          </button>
        ))}
      </div>

      {etapa && (
        <div data-testid="gate-ativo" className="mt-3 p-3 rounded-lg border border-[#F3AE3E]/30 bg-[#F3AE3E]/5">
          <p className="text-sm font-medium" style={{ color: '#EDEDEA' }}>{etapa.rotulo} · {etapa.nome}</p>
          <p className="text-xs" style={{ color: '#B4B4B4' }}>{etapa.area}</p>
          <p className="mt-2 text-xs leading-relaxed" style={{ color: '#D1D5DB' }}>{etapa.texto}</p>
          <p className="mt-2 text-xs" style={{ color: '#B4B4B4' }}>
            {quantos > 0
              ? `${quantos} ${quantos === 1 ? 'corpo entra' : 'corpos entram'} nesta etapa: na lista abaixo.`
              : 'Esta etapa não tem planeta próprio no mapa.'}
          </p>
        </div>
      )}
    </section>
  );
}
