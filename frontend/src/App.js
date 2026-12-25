import React, { useEffect, useState } from 'react';
import SolarSystemPhotorealistic from './components/three/SolarSystemPhotorealistic';
import Header from './components/ui/Header';
import Sidebar from './components/ui/Sidebar';
import ControlsPanel from './components/ui/ControlsPanel';
import InfoPopup from './components/ui/InfoPopup';
import Viagem from './components/ui/Viagem';
import CinematicIntro from './components/ui/CinematicIntro';
import { Toaster } from './components/ui/sonner';
import { useSolarSystemStore } from './store/solarSystemStore';

function App() {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const { fetchObjects, fetchScene, isLoading, error, sidebarOpen, useOfflineFallback, viagem, sceneReady } = useSolarSystemStore();

  useEffect(() => {
    fetchObjects();
    fetchScene();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount
  }, []);

  useEffect(() => {
    const handleFullscreenChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
    else document.exitFullscreen();
  };

  // Durante o convite e o voo só existe a cena: menus e fichas voltam quando a exploração é liberada
  const soACena = viagem === 'voando' || (viagem === 'convite' && sceneReady);

  if (error) {
    return (
      <div className="w-screen h-screen bg-background flex items-center justify-center">
        <div className="text-center p-8 glass-panel rounded-xl">
          <h2 className="text-xl font-display font-semibold text-destructive mb-2">Erro ao carregar</h2>
          <p className="text-muted-foreground mb-4">{error}</p>
          <button onClick={() => window.location.reload()} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors">
            Tentar novamente
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-screen h-screen overflow-hidden bg-background" style={{ background: '#000000' }}>
      <CinematicIntro />

      <h1 className="sr-only">Grupo B4: a operação de crédito em um sistema solar</h1>
      {!soACena && <Header isFullscreen={isFullscreen} toggleFullscreen={toggleFullscreen} />}

      {useOfflineFallback && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-20 w-max max-w-[calc(100vw-1rem)] flex items-center gap-3 px-4 py-2 rounded-lg text-sm shadow-lg" style={{ background: 'rgba(243, 174, 62, 0.15)', color: '#F3AE3E', border: '1px solid rgba(243, 174, 62, 0.4)' }}>
          <span>Backend indisponível: exibindo os dados do site, sem edição.</span>
          <button onClick={() => fetchObjects()} className="px-2 py-1 rounded bg-primary/20 hover:bg-primary/30 transition-colors" style={{ color: '#F3AE3E' }}>Tentar novamente</button>
        </div>
      )}

      {/* A lateral só empurra a cena em tela larga; no celular ela abre por cima */}
      <main className={`absolute inset-0 ${soACena ? '' : `pt-14 ${sidebarOpen ? 'md:pl-72' : 'pl-0'}`}`} style={{ background: '#000000' }}>
        <div className="w-full h-full" style={{ background: '#000000' }}>
          {!isLoading && <SolarSystemPhotorealistic />}
        </div>
      </main>

      {!soACena && <><Sidebar /><ControlsPanel /><InfoPopup /></>}
      <Viagem />

      <Toaster position="top-right" toastOptions={{ className: 'glass-panel border-border/50' }} />

      {/* No celular ficam só os créditos das texturas e dos modelos, que a licença pede; o resto não cabe numa linha */}
      {!soACena && <footer className="fixed bottom-0 left-0 right-0 py-2 text-center text-xs whitespace-nowrap pointer-events-none z-10" style={{ color: '#B4B4B4' }}>
        <span className="px-3 sm:px-4 py-1 rounded-full backdrop-blur-sm" style={{ background: '#05070BCC' }}>
          Mapas e modelos:{' '}
          <a href="https://science.nasa.gov" target="_blank" rel="noopener noreferrer" className="hover:underline pointer-events-auto" style={{ color: '#F3AE3E' }}>NASA</a>
          {' '}e{' '}
          <a href="https://www.solarsystemscope.com" target="_blank" rel="noopener noreferrer" className="hover:underline pointer-events-auto" style={{ color: '#F3AE3E' }}>Solar System Scope</a>
          <span className="hidden sm:inline">{' '}&middot; A NASA não participa deste site nem o endossa &middot; Grupo B4</span>
        </span>
      </footer>}
    </div>
  );
}

export default App;
