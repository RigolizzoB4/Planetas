import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Ellipsis, Minus, Pause, Play, Plus, Tag } from 'lucide-react';
import { useSolarSystemStore } from '../../store/solarSystemStore';
import { cn } from '../../lib/utils';
import { fazerGesto, GESTOS } from '../../lib/gestos';

// O nome fica sempre à vista, ao lado do desenho ou, no celular, embaixo dele: no toque não existe "apontar"
const Comando = ({ Icone, ligado, children, ...resto }) => <button type="button" aria-pressed={ligado} {...resto}>{Icone && <Icone aria-hidden="true" />}{children}</button>;

const GIROS = [['esquerda', 'Girar para a esquerda', ArrowLeft], ['direita', 'Girar para a direita', ArrowRight], ['cima', 'Ver mais de cima', ArrowUp], ['baixo', 'Ver mais de baixo', ArrowDown]];

export default function ControlsPanel({ isFullscreen, toggleFullscreen }) {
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
        <button type="button" onClick={verTudo} data-testid="ver-tudo" className={cn('capsula ver-tudo', sidebarOpen && 'com-lista')}><ArrowLeft aria-hidden="true" />Ver o sistema inteiro</button>
      )}
      <div
        data-testid="controls-panel"
        onKeyDown={(e) => { if (e.key === 'Escape' && mais) { e.stopPropagation(); setMais(false); } }}
        className={cn('comandos', mais && 'na-frente', sidebarOpen && 'com-lista', infoPopupOpen && 'com-ficha')}
      >
        {mais && (
          <div id="mais-comandos" data-testid="mais-comandos">
            {GIROS.map(([lado, nome, Icone]) => <Comando key={lado} Icone={Icone} onClick={() => fazerGesto(GESTOS[lado])} aria-label={nome} title={nome} data-testid={`girar-${lado}`} />)}
            <Comando ligado={deCima} onClick={() => setCameraPreset(deCima ? 'Overview' : 'Top View')} data-testid="vista-de-cima">Vista de cima</Comando>
            <Comando ligado={showOrbits} onClick={toggleOrbits} data-testid="toggle-orbits">Órbitas</Comando>
            <Comando ligado={showCrossSectionSun} onClick={toggleCrossSectionSun} data-testid="cross-section">Corte do Sol</Comando>
            {/* O iPhone não tem tela cheia */}
            {document.fullscreenEnabled && <Comando ligado={isFullscreen} onClick={toggleFullscreen} data-testid="fullscreen-btn">Tela cheia</Comando>}
          </div>
        )}
        <div role="group" aria-label="Comandos da cena" className="principais">
          <Comando Icone={isPaused ? Play : Pause} onClick={togglePause} data-testid="play-pause">{isPaused ? 'Continuar' : 'Pausar'}</Comando>
          <Comando Icone={Tag} ligado={showLabels} onClick={toggleLabels} title="Nomes das luas e dos satélites" data-testid="toggle-labels">Nomes</Comando>
          <Comando Icone={Plus} onClick={() => fazerGesto(GESTOS.perto)} data-testid="aproximar">Aproximar</Comando>
          <Comando Icone={Minus} onClick={() => fazerGesto(GESTOS.longe)} data-testid="afastar">Afastar</Comando>
          <Comando Icone={Ellipsis} aria-expanded={mais} aria-controls={mais ? 'mais-comandos' : undefined} onClick={() => setMais(!mais)} data-testid="mais">Mais</Comando>
        </div>
      </div>
    </>
  );
}
