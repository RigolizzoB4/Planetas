import React, { useEffect } from 'react';
import { Film, Menu, Route, Volume2, VolumeX } from 'lucide-react';
import { useSolarSystemStore } from '../../store/solarSystemStore';
import { ligarAmbiente } from '../../lib/ambiente';
import { HISTORIA, emMinutos } from '../three/viagem/capitulos';
import { assistirLicao } from './Viagem';

// As cápsulas da jornada, nos mesmos lugares (.jornada-marca e .jornada-topo): quem troca de tela não procura de novo
export default function Header() {
  const { toggleSidebar, sidebarOpen, convidarParaViagem, sem3D, soFilme, som } = useSolarSystemStore();
  const Som = som ? Volume2 : VolumeX;
  // Quem ligou o som na jornada continua a ouvir a trilha aqui. Não há parada para a voz ler
  useEffect(() => { ligarAmbiente(som === true, 0, ''); return () => ligarAmbiente(false); }, [som]);
  return (
    <header className="topo" data-testid="app-header">
      <img className="jornada-marca" src={`${process.env.PUBLIC_URL || ''}/logo-b4-branco.png`} alt="Grupo B4" data-testid="header-logo" />
      <nav className="jornada-topo" aria-label="Atalhos">
        {(!sem3D || soFilme) && ( // soFilme: sem 3D, a viagem passa em vídeo
          <>
            <button type="button" onClick={() => useSolarSystemStore.setState({ som: !som })} aria-pressed={som === true} title={som ? 'Desligar o som' : 'Ligar o som'} data-testid="topo-som"><Som aria-hidden="true" /><span>Som</span></button>
            <button type="button" onClick={() => assistirLicao('historia')} aria-label={`Assistir ao filme, ${emMinutos(HISTORIA.duracao)}`} data-testid="topo-filme"><Film aria-hidden="true" /><span>Filme <em>{emMinutos(HISTORIA.duracao)}</em></span></button>
            <button type="button" onClick={convidarParaViagem} aria-label="Jornada pelos mundos" data-testid="rever-viagem"><Route aria-hidden="true" /><span>Jornada</span></button>
          </>
        )}
        <button type="button" onClick={toggleSidebar} aria-expanded={sidebarOpen} data-testid="sidebar-toggle"><Menu aria-hidden="true" /><span>Menu</span></button>
      </nav>
    </header>
  );
}
