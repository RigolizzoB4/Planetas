import React, { useEffect, useRef } from 'react';

const Fora = ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer" className="text-[#F3AE3E] underline underline-offset-2">{children}</a>;

// O painel dos créditos que as licenças pedem. Abre com qualquer link para #creditos, e por isso também tem endereço próprio
export default function Creditos() {
  const painel = useRef(null), deUmLink = useRef(false);
  useEffect(() => {
    const conferir = (mudou) => {
      const pedido = window.location.hash === '#creditos';
      if (pedido && !painel.current.open) { deUmLink.current = Boolean(mudou); painel.current.showModal(); }
      else if (!pedido && painel.current.open) painel.current.close(); // o Voltar do celular fecha o painel
    };
    conferir();
    window.addEventListener('hashchange', conferir);
    return () => window.removeEventListener('hashchange', conferir);
  }, []);
  // Fechar desfaz o passo que o link deu no histórico. Quem abriu o site já neste endereço não tem passo para desfazer
  const aoFechar = () => {
    if (window.location.hash !== '#creditos') return;
    if (deUmLink.current) window.history.back();
    else window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
  };
  return (
    <dialog
      ref={painel}
      aria-labelledby="creditos-titulo"
      data-testid="creditos"
      onClose={aoFechar}
      onKeyDown={(e) => e.stopPropagation()} // o Esc fecha o painel, e não a viagem
      onClick={(e) => { if (e.target === painel.current) painel.current.close(); }}
      className="w-[min(40rem,calc(100vw-1.5rem))] max-h-[85vh] overflow-y-auto overscroll-contain rounded-[14px] border border-border bg-[#0A0D13] p-0 text-foreground backdrop:bg-black/70"
    >
      <div className="space-y-4 p-6 text-sm leading-relaxed">
        <h2 id="creditos-titulo" className="text-2xl">Créditos</h2>
        <p><strong>Modelos e mapas:</strong> NASA. <strong>Plutão:</strong> NASA/Johns Hopkins APL/SwRI. <strong>Estrelas:</strong> NASA/Goddard SVS e ESA/Gaia/DPAC. <strong>Relevo de Mercúrio e Plutão:</strong> cortesia do U.S. Geological Survey. <strong>Proteu:</strong> sem mapa publicado, a superfície é ilustrativa.</p>
        <p><strong>Sol, Mercúrio, Vênus, nuvens da Terra, Marte, Júpiter, Saturno, Urano e Netuno:</strong> <Fora href="https://www.solarsystemscope.com/textures/">Solar System Scope</Fora>, <Fora href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</Fora>, com cor e nitidez alteradas.</p>
        <p><strong>Fontes Exo 2 e Space Grotesk:</strong> SIL Open Font License 1.1.</p>
        <p>NASA, USGS e ESA não participam deste site nem o endossam. As marcas citadas pertencem a seus donos. As vozes foram geradas por computador.</p>
        <form method="dialog"><button type="submit" className="min-h-[44px] rounded-full bg-[#F3AE3E] px-6 font-semibold text-[#17130a] hover:bg-[#ffc25c]">Fechar</button></form>
      </div>
    </dialog>
  );
}
