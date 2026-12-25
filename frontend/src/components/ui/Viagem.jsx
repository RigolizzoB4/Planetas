import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSolarSystemStore } from '../../store/solarSystemStore';
import { paradaEm, planoEm } from '../three/viagem/planos';
import PainelDeCursos, { PainelDeParadas, MOSTRA_AS_PARADAS, roteiroDeCursos, vezDoCurso } from './PainelDeCursos';
import { semAnimacao, pedeMenosMovimento, ligarMovimento } from '../../lib/tela';
import { iniciar, parar, agora, alternarSom, alternarPausa, temSom } from '../three/viagem/relogio';
import { CAPITULOS, TOTAL, ABERTURA_ESCRITA, capituloEm, legendaEm, naAbertura } from '../three/viagem/capitulos';
import { lugarDaLegenda } from '../three/viagem/legenda';
import { escuridaoEm } from '../three/viagem/voo';

const DURACAO = `${Math.floor(TOTAL / 60)} min ${Math.round(TOTAL % 60)} s`;

// Pop-up de embarque. Além de convidar, ele resolve o som: navegador nenhum toca narração sem um clique antes.
function Convite({ pronta, embarcar, pular }) {
  const caixa = useRef(null);
  // O foco começa no pop-up, não num botão, e fica onde o visitante puser: a nave ficar pronta não o arrasta
  useEffect(() => { caixa.current?.focus(); }, []);
  const aoTeclar = (e) => {
    if (e.key === 'Escape') { pular(); return; }
    if (e.key !== 'Tab') return;
    // O foco dá a volta dentro do pop-up
    const botoes = [...caixa.current.querySelectorAll('button:not(:disabled), input')];
    const ponta = e.shiftKey ? botoes[0] : botoes[botoes.length - 1];
    const noComeco = e.shiftKey && document.activeElement === caixa.current;
    if (!noComeco && document.activeElement !== ponta && caixa.current.contains(document.activeElement)) return;
    e.preventDefault();
    (e.shiftKey ? botoes[botoes.length - 1] : botoes[0]).focus();
  };
  return (
    <div ref={caixa} tabIndex={-1} className="viagem-convite" role="dialog" aria-modal="true" aria-labelledby="viagem-titulo" aria-describedby="viagem-texto" onKeyDown={aoTeclar} data-testid="viagem-convite">
      <div className="viagem-cartao">
        <img src={`${process.env.PUBLIC_URL || ''}/logo-b4-branco.png`} alt="Grupo B4" />
        <h2 id="viagem-titulo">Embarque na Aurora 7</h2>
        <p id="viagem-texto">
          Há mais de 25 anos, o Grupo B4 liga empresas que precisam de capital de giro a investidores. Nesta viagem você acompanha uma operação
          de exemplo, do primeiro contato à prestação de contas. O Sol é o FX, o sistema central da casa.
        </p>
        <button type="button" className="viagem-principal" disabled={!pronta} onClick={() => embarcar(true)} data-testid="embarcar-com-som">
          {pronta ? 'Embarcar com som' : 'Preparando a nave…'}
        </button>
        <div className="viagem-outras">
          <button type="button" disabled={!pronta} onClick={() => embarcar(false)} data-testid="embarcar-sem-som">Embarcar sem som</button>
          <button type="button" onClick={pular} data-testid="pular-viagem">Explorar direto</button>
        </div>
        {pedeMenosMovimento() && (
          <label className="viagem-movimento"><input type="checkbox" defaultChecked={!semAnimacao()} onChange={(e) => ligarMovimento(e.target.checked)} data-testid="com-movimento" />
            <span>Mostrar com movimento. Este aparelho está com as animações desligadas; sem marcar, a viagem passa em quadros parados.</span></label>
        )}
        <p className="sr-only" role="status">{pronta ? 'Nave pronta. Já dá para embarcar.' : 'Preparando a nave…'}</p>
        <small>{DURACAO}, com legenda. Dá para pausar ou sair quando quiser.<br />Prazos e condições dependem de análise e contrato. Não é oferta de investimento.</small>
      </div>
    </div>
  );
}

// Texto de abertura: sobe pela tela em perspectiva e some no céu. Anda com o relógio da viagem, então para na pausa.
function Abertura({ palco }) {
  return (
    <div className="viagem-abertura" ref={palco} aria-hidden="true" data-testid="viagem-abertura">
      <div>
        <h2>{ABERTURA_ESCRITA.titulo}</h2>
        {ABERTURA_ESCRITA.paragrafos.map((p) => <p key={p}>{p}</p>)}
      </div>
    </div>
  );
}
const de0a1 = (x) => Math.min(Math.max(x, 0), 1);
const FIM_DO_TEXTO = CAPITULOS[0].falas[ABERTURA_ESCRITA.paragrafos.length].t; // quando a câmera desce, o texto já se foi
function subirAbertura(palco, t, quieto) {
  const texto = palco.firstElementChild;
  palco.style.opacity = de0a1((t - 0.6) / 1.0) * de0a1((FIM_DO_TEXTO + 0.5 - t) / 1.2); // surge e some
  const altura = palco.clientHeight * 0.80 - (t / FIM_DO_TEXTO) * (texto.offsetHeight + palco.clientHeight * 0.52);
  // com movimento reduzido o texto fica parado, inteiro na tela
  texto.style.transform = quieto ? 'translateY(8vh)' : `rotateX(32deg) translateY(${altura}px)`;
}

// Durante o voo: tarjas de cinema, nome da área, legenda, progresso, pausa, som e saída
function EmVoo({ sair }) {
  const [quadro, setQuadro] = useState({ i: 0, legenda: '', som: temSom(), escondida: true, vez: -1, noFim: false });
  const [pausada, setPausada] = useState(false);
  const objetos = useSolarSystemStore((s) => s.objects), focarObjeto = useSolarSystemStore((s) => s.focarObjeto);
  const cursos = useMemo(() => roteiroDeCursos(objetos), [objetos]);
  const escuro = useRef(null);
  const barra = useRef(null);
  const palco = useRef(null);
  const pausa = useRef(null);
  useEffect(() => {
    pausa.current?.focus({ preventScroll: true }); // a barra de espaço pausa, e não encerra
    let id;
    const passo = () => {
      id = requestAnimationFrame(passo);
      const t = agora();
      // Quem termina a viagem é a cena; se ela parou de desenhar, o visitante não fica preso aqui
      if (t >= TOTAL) { sair(); return; }
      if (escuro.current) escuro.current.style.opacity = escuridaoEm(t);
      if (barra.current) barra.current.style.transform = `scaleX(${t / TOTAL})`;
      if (palco.current) subirAbertura(palco.current, t, semAnimacao());
      const { naCabine, aBordo } = lugarDaLegenda;
      const novo = { i: aBordo ? paradaEm(t) : capituloEm(t), legenda: legendaEm(t), som: temSom(), escondida: naCabine || naAbertura(t), vez: aBordo ? vezDoCurso(cursos, t) : -1, sonda: planoEm(t)?.sonda?.chave, noFim: t >= MOSTRA_AS_PARADAS };
      setQuadro((antes) => (Object.keys(novo).every((k) => antes[k] === novo[k]) ? antes : novo)); // só redesenha quando algo muda
    };
    passo();
    const tecla = (e) => { if (e.key === 'Escape') sair(); };
    window.addEventListener('keydown', tecla);
    return () => { cancelAnimationFrame(id); window.removeEventListener('keydown', tecla); };
  }, [sair, cursos]);
  const capitulo = CAPITULOS[quadro.i], noPrologo = capitulo.id === 'prologo';
  // Quem entra num painel com o teclado ou abre a aula em outra aba pausa a viagem: ela espera a volta
  const esperar = () => { if (!pausada) setPausada(alternarPausa()); };
  return (
    <div className={`viagem-voo${pausada ? ' em-pausa' : ''}${quadro.escondida ? ' legenda-na-cena' : ''}${quadro.vez >= 0 || quadro.noFim ? ' com-cursos' : ''}${semAnimacao() ? ' sem-movimento' : ''}`} role="region" aria-label="Viagem guiada" data-testid="viagem-voo">
      <div ref={escuro} className="viagem-escuro" style={{ opacity: 1 }} />
      <div className="viagem-tarja" />
      {noPrologo && <Abertura palco={palco} />}
      <div key={capitulo.id} className="viagem-area" data-testid="viagem-area">
        <strong>{capitulo.area}</strong>
        <span>{capitulo.titulo}</span>
      </div>
      {/* Com a narração ligada, o leitor de tela não fala por cima dela */}
      <p className="viagem-legenda" aria-live={quadro.som ? 'off' : 'polite'} data-testid="viagem-legenda">{quadro.legenda}</p>
      <PainelDeCursos roteiro={cursos} vez={quadro.vez} sonda={quadro.sonda} aoSair={esperar} />
      {quadro.noFim && <PainelDeParadas objects={objetos} aoSair={esperar} aoEscolher={(objeto) => { sair(); focarObjeto(objeto); }} />}
      <div className="viagem-comandos">
        <button ref={pausa} type="button" onClick={() => setPausada(alternarPausa())} data-testid="viagem-pausa">{pausada ? 'Continuar' : 'Pausar'}</button>
        <button type="button" onClick={alternarSom} data-testid="viagem-som">{quadro.som ? 'Desligar som' : 'Ligar som'}</button>
        <button type="button" onClick={sair} data-testid="viagem-sair">Pular<span> viagem</span></button>
      </div>
      <div className="viagem-progresso" aria-hidden="true"><i ref={barra} /></div>
    </div>
  );
}

export default function Viagem() {
  const { viagem, sceneReady, navePronta, comecarViagem, terminarViagem, sidebarOpen } = useSolarSystemStore();
  const [dica, setDica] = useState(false);
  const antes = useRef(viagem);

  // Quem termina a viagem é a cena (fim do caminho) ou o visitante (pular): nos dois casos o relógio para aqui
  useEffect(() => {
    const vinhaDe = antes.current;
    antes.current = viagem;
    if (viagem === 'convite') setDica(false);
    if (viagem !== 'livre' || vinhaDe === 'livre') return;
    if (vinhaDe === 'voando') parar();
    // Escolheu uma parada: a ficha dela já abriu, com o foco. Ou a placa de vídeo parou: quem fala é o aviso da cena
    const { infoPopupOpen, sem3D } = useSolarSystemStore.getState();
    if (infoPopupOpen || sem3D) return;
    if (vinhaDe === 'voando') setDica(true);
    document.querySelector('[data-testid=rever-viagem]')?.focus({ preventScroll: true });
  }, [viagem]);
  useEffect(() => parar, []);
  // A dica manda abrir o menu: aberto, ela já cumpriu o papel e cobriria a busca
  useEffect(() => { if (sidebarOpen) setDica(false); }, [sidebarOpen]);

  if (viagem === 'convite' && sceneReady) {
    return <Convite pronta={navePronta} pular={terminarViagem} embarcar={(som) => { iniciar(som); setDica(false); comecarViagem(); }} />;
  }
  if (viagem === 'voando') return <EmVoo sair={terminarViagem} />;
  return (
    <div role="status">
      {dica && (
        <div className="viagem-dica" data-testid="viagem-dica">
          <strong>Exploração liberada</strong>
          <span>Arraste para girar, aproxime com a roda do mouse ou com dois dedos e toque num planeta para abrir a ficha. No menu, à esquerda, ficam a lista e a esteira.</span>
          <button type="button" onClick={() => setDica(false)}>Entendi</button>
        </div>
      )}
    </div>
  );
}
