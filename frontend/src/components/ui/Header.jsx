import React from 'react';
import { ExternalLink, List, Maximize2, Minimize2, Rocket } from 'lucide-react';
import { useSolarSystemStore } from '../../store/solarSystemStore';
import { cn } from '../../lib/utils';

const BOTAO = 'inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-sm font-medium transition-colors hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FFE08F]';

export default function Header({ isFullscreen, toggleFullscreen }) {
  const { toggleSidebar, sidebarOpen, convidarParaViagem, sem3D, soFilme } = useSolarSystemStore(); // soFilme: sem 3D, a viagem passa em vídeo
  const TelaCheia = isFullscreen ? Minimize2 : Maximize2, nomeDaTela = isFullscreen ? 'Sair da tela cheia' : 'Tela cheia';

  return (
    <header data-testid="app-header" className="fixed top-0 left-0 right-0 z-50 h-14 glass-panel rounded-none border-0 border-b border-border/30">
      <div className="flex h-full items-center justify-between gap-1 px-1.5 sm:px-4">
        <div className="flex min-w-0 items-center gap-1 sm:gap-3">
          <button type="button" onClick={toggleSidebar} aria-expanded={sidebarOpen} className={cn(BOTAO, sidebarOpen && 'text-[#F3AE3E]')} data-testid="sidebar-toggle">
            <List className="h-5 w-5" aria-hidden="true" />Lista
          </button>
          <img src={`${process.env.PUBLIC_URL || ''}/logo-b4-branco.png`} alt="Grupo B4" className="h-8 w-auto shrink-0 sm:h-10" data-testid="header-logo" />
          <p className="hidden min-w-0 truncate font-display text-sm font-semibold tracking-wide md:block" data-testid="header-title">A operação de crédito em um sistema solar</p>
        </div>

        <div className="flex shrink-0 items-center sm:gap-2">
          {(!sem3D || soFilme) && (
            <button type="button" onClick={convidarParaViagem} className={BOTAO} data-testid="rever-viagem">
              <Rocket className="h-5 w-5 max-[359px]:hidden" aria-hidden="true" />Viagem
            </button>
          )}
          <a href="https://www.b4.com.br" target="_blank" rel="noopener noreferrer" className={cn(BOTAO, 'text-[#F3AE3E]')} data-testid="site-da-b4">
            Site da B4<ExternalLink className="h-4 w-4 max-[359px]:hidden" aria-hidden="true" /><span className="sr-only">(abre em outra aba)</span>
          </a>
          {/* O iPhone não tem tela cheia, e no celular em pé não sobra lugar */}
          {document.fullscreenEnabled && (
            <button type="button" onClick={toggleFullscreen} title={nomeDaTela} aria-label={nomeDaTela} className={cn(BOTAO, 'max-sm:hidden')} data-testid="fullscreen-btn">
              <TelaCheia className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
