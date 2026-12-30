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
        <div data-testid="dica" className={`dica${sidebarOpen ? ' com-lista' : ''}`}>
          <p>Toque num planeta, numa lua ou num nome. Arraste para girar.</p>
          {!sidebarOpen && <button type="button" onClick={abrirLista} data-testid="dica-lista" className="capsula">Abrir a lista</button>}
          <button type="button" onClick={() => setFechada(true)} aria-label="Fechar a dica" className="redondo"><X aria-hidden="true" /></button>
        </div>
      )}
    </div>
  );
}

// O nome de quem está sob o mouse, ao lado dele, quando a cena não o traz escrito: o botão Nomes apagou, ou não há lugar. Quem diz qual é o corpo é a cena (hoveredObject)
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
      {apontado && <span className="whitespace-nowrap rounded-full bg-[#0A0D13]/95 px-3.5 py-1.5 text-sm font-semibold text-foreground">{nomeNaB4(apontado)}</span>}
    </div>
  );
}
