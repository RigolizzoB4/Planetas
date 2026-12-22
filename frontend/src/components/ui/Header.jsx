import React from 'react';
import { Maximize2, Minimize2, Download, Menu, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from './button';
import { useSolarSystemStore, API_URL } from '../../store/solarSystemStore';

const VIEW_ONLINE_URL = process.env.REACT_APP_VIEW_ONLINE_URL || (typeof window !== 'undefined' ? window.location.origin : '');

const getJson = async (path) => {
  const response = await fetch(`${API_URL}${path}`);
  if (!response.ok) throw new Error(`${path} respondeu ${response.status}`);
  return response.json();
};

export default function Header({ isFullscreen, toggleFullscreen }) {
  const { toggleSidebar, sidebarOpen, somenteLeitura, objects, sceneManifest } = useSolarSystemStore();

  const handleExport = async () => {
    try {
      // Sem backend, exporta o que está na tela; com backend, o que está gravado nele
      const sceneData = somenteLeitura ? (sceneManifest || {}) : await getJson('/api/scene');
      const objectsData = somenteLeitura ? objects : await getJson('/api/objects');
      if (!sceneData || typeof sceneData !== 'object' || Array.isArray(sceneData) || !Array.isArray(objectsData)) {
        throw new Error('resposta da API fora do formato esperado');
      }
      const exportData = { scene: sceneData, objects: objectsData, exportedAt: new Date().toISOString(), version: '1.0.0' };
      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'b4_solar_system_export.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Export failed:', error);
      toast.error('Não foi possível exportar a cena.');
    }
  };

  return (
    <header
      data-testid="app-header"
      className="fixed top-0 left-0 right-0 z-50 h-14 glass-panel border-b border-border/30"
    >
      <div className="flex items-center justify-between h-full px-2 sm:px-4">
        {/* Left: hamburger + logo + title */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleSidebar}
            className="control-btn"
            data-testid="sidebar-toggle"
            aria-label={sidebarOpen ? 'Fechar barra lateral' : 'Abrir barra lateral'}
          >
            <Menu className="w-5 h-5" />
          </Button>

          <div className="flex items-center gap-3 min-w-0">
            <img
              src={`${process.env.PUBLIC_URL || ''}/logo-b4-branco.png`}
              alt="Grupo B4"
              className="h-8 sm:h-10 w-auto shrink-0"
              data-testid="header-logo"
            />
            <div className="hidden sm:block leading-tight min-w-0">
              <h1
                className="text-sm font-display font-semibold tracking-wide"
                data-testid="header-title"
                style={{ color: '#FFFFFF' }}
              >
                Representação STACK SATÉLITES DE TECNOLOGIA — Sistema Solar B4-ERD-FX
              </h1>
            </div>
          </div>
        </div>

        {/* Mobile title */}
        <div className="sm:hidden min-w-0 px-2">
          <h1 className="text-[11px] leading-tight font-display font-semibold" style={{ color: '#FFFFFF' }}>
            Representação STACK SATÉLITES — B4-ERD-FX
          </h1>
        </div>

        {/* Right: actions */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {VIEW_ONLINE_URL && (
            <a
              href={VIEW_ONLINE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors hover:opacity-90"
              style={{ color: '#F3AE3E', background: 'rgba(243, 174, 62, 0.12)' }}
              title="Ver online"
            >
              <ExternalLink className="w-4 h-4" />
              Ver online
            </a>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={handleExport}
            className="control-btn"
            title="Exportar Cena"
            data-testid="export-btn"
          >
            <Download className="w-5 h-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleFullscreen}
            className="control-btn"
            title={isFullscreen ? 'Sair Tela Cheia' : 'Tela Cheia'}
            data-testid="fullscreen-btn"
          >
            {isFullscreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
          </Button>
        </div>
      </div>
    </header>
  );
}
