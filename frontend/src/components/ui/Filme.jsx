import React, { useEffect, useRef } from 'react';
import { arquivo } from '../../lib/arquivo';
import { cobrirACena, decorrido, usarFilme } from '../three/viagem/relogio';

// O filme pronto no lugar do 3D ao vivo: para a máquina fraca, para o navegador sem WebGL ou a pedido. A voz, os quadros, a legenda e o nome da
// área já vêm nele; os comandos são os da página. trocando: a viagem já anda em 3D, e o vídeo só entra quando alcança o segundo em que ela está
export default function Filme({ video, programa, naTela, trocando, aoAbrir, aoEntrar, aoFalhar }) {
  const saltos = useRef(0);
  useEffect(() => { cobrirACena(naTela); return () => cobrirACena(false); }, [naTela]);
  const alcancar = () => { saltos.current += 1; video.current.currentTime = decorrido(); };
  const chegou = () => {
    if (!trocando) return;
    if (Math.abs(decorrido() - video.current.currentTime) > 1 && saltos.current < 4) { alcancar(); return; } // o salto demorou, e a viagem já passou dali
    usarFilme(video.current); aoEntrar();
  };
  return (
    <video ref={video} className={`viagem-filme${naTela ? ' na-tela' : ''}`} src={arquivo(`/viagem/filme/${programa.toLowerCase()}.mp4`)} poster={programa === 'historia' ? arquivo('/viagem/filme/historia.webp') : undefined}
      preload="metadata" playsInline disablePictureInPicture tabIndex={-1} aria-hidden="true" onLoadedMetadata={() => { aoAbrir(); if (trocando) alcancar(); }} onSeeked={chegou} onError={aoFalhar} data-testid="viagem-filme" />
  );
}
