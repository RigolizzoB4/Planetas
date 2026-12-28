import React from 'react';
import { useSolarSystemStore } from '../../store/solarSystemStore';

// Enquanto a abertura não está inteira: a cor dela e uma luz que atravessa
export default function CinematicIntro() {
  const { sceneReady } = useSolarSystemStore();
  return sceneReady ? null : <div className="cin-overlay" role="status"><i aria-hidden="true" /><p>Preparando a travessia</p></div>;
}
