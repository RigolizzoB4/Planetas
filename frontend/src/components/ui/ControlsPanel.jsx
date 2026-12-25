import React from 'react';
import {
  Play, Pause, SkipBack, SkipForward,
  Eye, EyeOff, Layers, Grid3X3, Box,
  RotateCcw, Globe, Sun, Target, Orbit, ScanEye
} from 'lucide-react';
import { Button } from './button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './tooltip';
import { useSolarSystemStore } from '../../store/solarSystemStore';
import { cn } from '../../lib/utils';
import { PRESET_PT } from '../../lib/rotulos';

const presetIcons = {
  'Overview': Globe,
  'Sun Focus': Sun,
  'Earth Focus': Target,
  'Satellite Ring': Orbit,
  'Top View': ScanEye,
  'Olho de Deus': Eye
};
const cameraPresets = Object.keys(presetIcons);

// De meio em meio: do piso (0,1) a subida volta para 0,5, e não para 0,6
const passoAcima = (v) => Math.floor(v * 2 + 1.01) / 2;
const passoAbaixo = (v) => Math.ceil(v * 2 - 1.01) / 2;

export default function ControlsPanel() {
  const {
    timeSpeed, setTimeSpeed, isPaused, togglePause,
    viewMode, setViewMode, showOrbits, toggleOrbits,
    showLabels, toggleLabels, showCrossSectionSun, toggleCrossSectionSun,
    cameraPreset, setCameraPreset, sidebarOpen, infoPopupOpen
  } = useSolarSystemStore();

  return (
    <TooltipProvider delayDuration={300}>
      {/* Em tela estreita a barra quebra em duas linhas (tempo e vista em cima, câmeras embaixo) em vez de sair da tela */}
      {/* Com a lista aberta, ela se centra no espaço que sobra; no celular, a ficha aberta ocupa o lugar dela */}
      <div className={cn('fixed bottom-10 sm:bottom-6 -translate-x-1/2 z-40 w-max left-1/2 max-w-[calc(100vw-1rem)]', sidebarOpen && 'md:left-[calc(50%+9rem)] md:max-w-[calc(100vw-19rem)]', infoPopupOpen && 'max-sm:hidden', infoPopupOpen && sidebarOpen && '[@media(max-height:560px)]:hidden')} data-testid="controls-panel">
        <div className="glass-panel p-2 sm:p-3 flex flex-wrap items-center justify-center gap-x-3 sm:gap-x-4 gap-y-2">
          {/* Time Controls */}
          <div className="flex items-center gap-1 sm:gap-2 sm:pr-4 sm:border-r border-border/30">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" onClick={() => setTimeSpeed(Math.max(0.1, passoAbaixo(timeSpeed)))} className="control-btn w-10 h-10" data-testid="speed-down" aria-label="Diminuir velocidade">
                  <SkipBack className="w-4 h-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Diminuir velocidade</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" onClick={togglePause} className={cn("control-btn w-10 h-10", isPaused && "active")} data-testid="play-pause" aria-label={isPaused ? 'Reproduzir' : 'Pausar'}>
                  {isPaused ? <Play className="w-5 h-5" /> : <Pause className="w-5 h-5" />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>{isPaused ? 'Reproduzir' : 'Pausar'}</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" onClick={() => setTimeSpeed(Math.min(5, passoAcima(timeSpeed)))} className="control-btn w-10 h-10" data-testid="speed-up" aria-label="Aumentar velocidade">
                  <SkipForward className="w-4 h-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Aumentar velocidade</TooltipContent>
            </Tooltip>

            <div className="flex flex-col items-center gap-1 ml-2">
              <span className="hidden sm:inline text-xs" style={{ color: '#B4B4B4' }}>Velocidade</span>
              <span className="text-sm font-mono" style={{ color: '#F3AE3E' }} data-testid="speed-display">{timeSpeed.toFixed(1)}x</span>
            </div>
          </div>

          {/* View Controls */}
          <div className="flex items-center gap-1 sm:gap-2 sm:pr-4 sm:border-r border-border/30">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" onClick={() => setViewMode(viewMode === '3D' ? '2D' : '3D')} className={cn("control-btn w-10 h-10", viewMode === '2D' && "active")} data-testid="view-mode" aria-label={`Modo ${viewMode === '3D' ? '2D' : '3D'}`}>
                  {viewMode === '3D' ? <Box className="w-4 h-4" /> : <Grid3X3 className="w-4 h-4" />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>Modo {viewMode === '3D' ? '2D' : '3D'}</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" onClick={toggleOrbits} className={cn("control-btn w-10 h-10", showOrbits && "active")} data-testid="toggle-orbits" aria-label={`${showOrbits ? 'Ocultar' : 'Mostrar'} Órbitas`}>
                  <RotateCcw className="w-4 h-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>{showOrbits ? 'Ocultar' : 'Mostrar'} Órbitas</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" onClick={toggleLabels} className={cn("control-btn w-10 h-10", showLabels && "active")} data-testid="toggle-labels" aria-label={`${showLabels ? 'Ocultar' : 'Mostrar'} Rótulos`}>
                  {showLabels ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>{showLabels ? 'Ocultar' : 'Mostrar'} Rótulos</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" onClick={toggleCrossSectionSun} className={cn("control-btn w-10 h-10", showCrossSectionSun && "active")} aria-pressed={showCrossSectionSun} data-testid="cross-section" aria-label="Corte do Sol">
                  <Layers className="w-4 h-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Corte do Sol</TooltipContent>
            </Tooltip>
          </div>

          {/* Camera Presets - Lucide icons, no emoji */}
          <div className="flex items-center gap-1">
            {cameraPresets.map((preset) => {
              const Icon = presetIcons[preset];
              return (
                <Tooltip key={preset}>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setCameraPreset(preset)}
                      data-testid={`preset-${preset.toLowerCase().replace(/\s/g, '-')}`}
                      aria-label={PRESET_PT[preset]}
                      aria-pressed={cameraPreset === preset}
                      className={cn(
                        "w-10 h-10 rounded-lg transition-all",
                        cameraPreset === preset
                          ? "bg-[#F3AE3E] text-[#05070B]"
                          : "text-[#B4B4B4] hover:text-[#EDEDEA]"
                      )}
                    >
                      <Icon className="w-4 h-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{PRESET_PT[preset]}</TooltipContent>
                </Tooltip>
              );
            })}
          </div>
        </div>
      </div>
    </TooltipProvider>
  );
}
