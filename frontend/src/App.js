import React, { useEffect, useState } from 'react';
import SolarSystemPhotorealistic from './components/three/SolarSystemPhotorealistic';
import Header from './components/ui/Header';
import Sidebar from './components/ui/Sidebar';
import ControlsPanel from './components/ui/ControlsPanel';
import InfoPopup from './components/ui/InfoPopup';
import Viagem from './components/ui/Viagem';
import CinematicIntro from './components/ui/CinematicIntro';
import Creditos from './components/ui/Creditos';
import Dica, { NomeApontado } from './components/ui/Dica';
import { Toaster } from './components/ui/sonner';
import { useSolarSystemStore } from './store/solarSystemStore';
import { fazerGesto, GESTO_DA_TECLA } from './lib/gestos';

function App() {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const { fetchObjects, fetchScene, isLoading, error, sidebarOpen, useOfflineFallback, viagem, noSite, sceneReady, sem3D } = useSolarSystemStore();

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

  // Na jornada e no filme só existe a cena: os menus são da exploração. A ficha também abre por cima de um mundo da jornada
  const soACena = viagem === 'jornada' || (viagem === 'voando' && !noSite) || (viagem === 'convite' && sceneReady);

  // Com o foco na cena, as setas giram, e + e − aproximam e afastam: o mesmo que arrastar e pinçar
  const aoTeclar = (e) => {
    const gesto = GESTO_DA_TECLA[e.key];
    if (!gesto || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    fazerGesto(gesto);
  };
  const comTeclado = soACena || viagem === 'voando' || sem3D ? {} : {
    tabIndex: 0, role: 'region', onKeyDown: aoTeclar, 'aria-label': 'Sistema solar em 3D. As setas giram a cena; + aproxima e − afasta.'
  };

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
      {!soACena && <Header />}

      {useOfflineFallback && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-20 w-max max-w-[calc(100vw-1rem)] flex items-center gap-3 px-4 py-2 rounded-lg text-sm shadow-lg" style={{ background: 'rgba(243, 174, 62, 0.15)', color: '#F3AE3E', border: '1px solid rgba(243, 174, 62, 0.4)' }}>
          <span>Backend indisponível: exibindo os dados do site, sem edição.</span>
          <button onClick={() => fetchObjects()} className="px-2 py-1 rounded bg-primary/20 hover:bg-primary/30 transition-colors" style={{ color: '#F3AE3E' }}>Tentar novamente</button>
        </div>
      )}

      {/* A lateral só empurra a cena em tela larga e alta; no celular, em pé ou deitado, ela abre por cima (ver telaPequena) */}
      <main className={`absolute inset-0 ${!soACena && sidebarOpen ? '[@media(min-width:768px)_and_(min-height:500px)]:pl-72' : ''}`} style={{ background: '#000000' }}>
        <div className="h-full w-full focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#FFE08F]" style={{ background: '#000000' }} {...comTeclado}>
          {!isLoading && <SolarSystemPhotorealistic />}
        </div>
      </main>

      {!soACena && <><Dica /><NomeApontado /><Sidebar /><ControlsPanel isFullscreen={isFullscreen} toggleFullscreen={toggleFullscreen} /></>}
      <Viagem />
      {(!soACena || viagem === 'jornada') && <InfoPopup />}
      <Creditos />

      <Toaster theme="dark" position="top-center" toastOptions={{ className: 'glass-panel border-border/50' }} /> {/* no meio: nos cantos ficam os comandos */}

      {!soACena && (
        <footer className="pointer-events-none fixed inset-x-0 bottom-0 z-10 flex justify-center whitespace-nowrap text-xs text-muted-foreground">
          <p className="rounded-t-md bg-[#05070B]/80 px-3">
            Imagens: NASA e Solar System Scope{' · '}
            <a href="#creditos" className="pointer-events-auto inline-flex min-h-[32px] items-center text-[#F3AE3E] underline underline-offset-2">Créditos</a>
          </p>
        </footer>
      )}
    </div>
  );
}

export default App;
