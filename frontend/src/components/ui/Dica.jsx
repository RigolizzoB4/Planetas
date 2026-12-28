import React, { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { X } from 'lucide-react';
import { useSolarSystemStore } from '../../store/solarSystemStore';
import { nomeNaB4 } from '../../lib/rotulos';

// Quem entra na exploração lê, uma vez, o que dá para fazer. A dica sai no X ou quando a primeira ficha abre
export default function Dica() {
  const { sidebarOpen, toggleSidebar, infoPopupOpen, sem3D } = useSolarSystemStore();
  const [fechada, setFechada] = useState(false);
  useEffect(() => { if (infoPopupOpen) setFechada(true); }, [infoPopupOpen]);
  // O botão some junto com a dica: o foco vai para a lista que ele abriu
  const abrirLista = () => { flushSync(() => { toggleSidebar(); setFechada(true); }); document.querySelector('[data-testid=sidebar]')?.focus(); };
  return (
    <div role="status">
      {!fechada && !sem3D && (
        <div data-testid="dica" className={`dica glass-panel fixed left-1/2 top-[4.25rem] z-40 flex w-[min(34rem,calc(100vw-1rem))] -translate-x-1/2 items-center gap-2 py-2 pl-4 pr-2 text-sm ${sidebarOpen ? '[@media(min-width:768px)_and_(min-height:500px)]:left-[calc(50%+9rem)]' : ''}`}>
          <p className="flex-1 text-pretty">Toque num planeta para ver o que ele é na B4. Arraste para girar.</p>
          {!sidebarOpen && <button type="button" onClick={abrirLista} data-testid="dica-lista" className="min-h-[44px] shrink-0 rounded-md px-3 font-semibold text-[#F3AE3E] hover:bg-white/10">Abrir a lista</button>}
          <button type="button" onClick={() => setFechada(true)} aria-label="Fechar a dica" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md hover:bg-white/10"><X className="h-4 w-4" aria-hidden="true" /></button>
        </div>
      )}
    </div>
  );
}

// O nome de quem está sob o mouse, ao lado dele: de longe, o rótulo da cena tem 3 px. Quem diz qual é o corpo é a cena (hoveredObject)
export function NomeApontado() {
  const apontado = useSolarSystemStore((s) => (s.hoveredObject === s.selectedObject ? null : s.hoveredObject)); // o da ficha aberta já tem o nome nela
  const caixa = useRef(null);
  useEffect(() => {
    const seguir = (e) => { caixa.current.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 14}px)`; };
    window.addEventListener('pointermove', seguir, { passive: true });
    return () => window.removeEventListener('pointermove', seguir);
  }, []);
  return (
    <div ref={caixa} aria-hidden="true" data-testid="nome-apontado" className="pointer-events-none fixed left-0 top-0 z-30 [@media(hover:none)]:hidden">
      {apontado && <span className="whitespace-nowrap rounded-md bg-[#05070B]/90 px-2.5 py-1.5 text-sm font-medium text-foreground">{nomeNaB4(apontado)}</span>}
    </div>
  );
}
