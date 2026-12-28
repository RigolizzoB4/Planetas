import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Ellipsis, Minus, Pause, Play, Plus, Tag } from 'lucide-react';
import { useSolarSystemStore } from '../../store/solarSystemStore';
import { cn } from '../../lib/utils';
import { fazerGesto, GESTOS } from '../../lib/gestos';

const LIGADO = 'bg-[#F3AE3E]/15 text-[#F3AE3E]', FOCO = 'transition-colors hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FFE08F]';

// O nome fica sempre à vista, embaixo do desenho: no toque não existe "apontar"
function Comando({ Icone, ligado, children, ...resto }) {
  return (
    <button type="button" aria-pressed={ligado} className={cn('flex min-h-[52px] min-w-[62px] flex-col items-center justify-center gap-1 rounded-md px-1.5 text-xs leading-none', FOCO, 'aria-expanded:bg-white/10', ligado && LIGADO)} {...resto}>
      <Icone className="h-5 w-5" aria-hidden="true" />{children}
    </button>
  );
}
const Opcao = ({ ligado, children, ...resto }) => (
  <button type="button" aria-pressed={ligado} className={cn('min-h-[44px] rounded-md px-3 text-sm', FOCO, ligado && LIGADO)} {...resto}>{children}</button>
);

const GIROS = [['esquerda', 'Girar para a esquerda', ArrowLeft], ['direita', 'Girar para a direita', ArrowRight], ['cima', 'Ver mais de cima', ArrowUp], ['baixo', 'Ver mais de baixo', ArrowDown]];

export default function ControlsPanel() {
  const {
    isPaused, togglePause, showLabels, toggleLabels, showOrbits, toggleOrbits, showCrossSectionSun, toggleCrossSectionSun,
    cameraPreset, setCameraPreset, sidebarOpen, infoPopupOpen, selectedObject, closeInfoPopup, sem3D
  } = useSolarSystemStore();
  const [mais, setMais] = useState(false);
  // Abrir uma ficha leva a câmera até o corpo, e fechar não a traz de volta: quem traz é o "Ver o sistema inteiro"
  const [perto, setPerto] = useState(false);
  useEffect(() => { if (selectedObject) { setPerto(true); setMais(false); } }, [selectedObject]);
  if (sem3D) return null; // não há cena para comandar

  const verTudo = () => { setCameraPreset('Overview'); closeInfoPopup(); setPerto(false); };
  const deCima = cameraPreset === 'Top View';
  // No celular, em pé ou deitado, a ficha aberta ocupa o lugar da barra. Com a lista aberta em tela larga, tudo se centra no que sobra
  return (
    <>
      {perto && (
        <button type="button" onClick={verTudo} data-testid="ver-tudo" className={cn('glass-panel fixed left-2 top-16 z-40 flex min-h-[44px] items-center gap-2 px-3 text-sm sm:left-4', FOCO, sidebarOpen && '[@media(min-width:768px)_and_(min-height:500px)]:left-[19rem]')}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />Ver o sistema inteiro
        </button>
      )}
      <div
        data-testid="controls-panel"
        onKeyDown={(e) => { if (e.key === 'Escape' && mais) { e.stopPropagation(); setMais(false); } }}
        className={cn('fixed bottom-9 left-1/2 flex w-max max-w-[calc(100vw-1rem)] -translate-x-1/2 flex-col items-center gap-2', mais ? 'z-[55]' : 'z-40', sidebarOpen && '[@media(min-width:768px)_and_(min-height:500px)]:left-[calc(50%+9rem)]', infoPopupOpen && 'max-sm:hidden [@media(max-height:500px)]:hidden')}
      >
        {mais && (
          <div id="mais-comandos" data-testid="mais-comandos" className="glass-panel flex max-w-full flex-wrap items-center justify-center gap-1 p-2">
            {GIROS.map(([lado, nome, Icone]) => (
              <Opcao key={lado} onClick={() => fazerGesto(GESTOS[lado])} aria-label={nome} title={nome} data-testid={`girar-${lado}`}><Icone className="h-5 w-5" aria-hidden="true" /></Opcao>
            ))}
            <Opcao ligado={deCima} onClick={() => setCameraPreset(deCima ? 'Overview' : 'Top View')} data-testid="vista-de-cima">Vista de cima</Opcao>
            <Opcao ligado={showOrbits} onClick={toggleOrbits} data-testid="toggle-orbits">Órbitas</Opcao>
            <Opcao ligado={showCrossSectionSun} onClick={toggleCrossSectionSun} data-testid="cross-section">Corte do Sol</Opcao>
          </div>
        )}
        <div role="group" aria-label="Comandos da cena" className="glass-panel flex gap-0.5 p-1.5">
          <Comando Icone={isPaused ? Play : Pause} onClick={togglePause} data-testid="play-pause">{isPaused ? 'Continuar' : 'Pausar'}</Comando>
          <Comando Icone={Tag} ligado={showLabels} onClick={toggleLabels} data-testid="toggle-labels">Nomes</Comando>
          <Comando Icone={Plus} onClick={() => fazerGesto(GESTOS.perto)} data-testid="aproximar">Aproximar</Comando>
          <Comando Icone={Minus} onClick={() => fazerGesto(GESTOS.longe)} data-testid="afastar">Afastar</Comando>
          <Comando Icone={Ellipsis} aria-expanded={mais} aria-controls={mais ? 'mais-comandos' : undefined} onClick={() => setMais(!mais)} data-testid="mais">Mais</Comando>
        </div>
      </div>
    </>
  );
}
