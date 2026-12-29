import React, { useEffect, useRef, useState } from 'react';
import { Compass, Film, Menu, Play, Volume2, VolumeX, X } from 'lucide-react';
import { useSolarSystemStore, findBySceneKey } from '../../store/solarSystemStore';
import { rolagem, chaveEm, ABERTURA, FIM, TROCA } from '../../lib/rolagem';
import { letraEm, letraDaBeira, peDe, CLARA, ESCURA } from '../../lib/letra';
import { papelDe } from '../../lib/papel';
import { ligarAmbiente, lerParada, soprar } from '../../lib/ambiente';
import { MUNDOS, ambienteDe } from '../three/mundos';
import { EPISODIOS, HISTORIA, emMinutos, minutagem, semSobra } from '../three/viagem/capitulos';
import textos from '../three/viagem/jornada.json';

const { paradas, fim, abertura: { dica }, botoes } = textos, numero = (n) => String(n + 1).padStart(2, '0');
const PUXAO = 70, DEDO = 0.24; // o que decide uma passagem: pontos de roda, e fração da altura da tela que o dedo percorre
const ADIANTE = ['ArrowDown', 'ArrowRight', 'PageDown', ' '], ATRAS = ['ArrowUp', 'ArrowLeft', 'PageUp'];

// A roda do mouse vem em dentes; a do touchpad, em centenas de avisos que continuam depois de o dedo sair: a cauda de um empurrão já atendido não vale por outro
function criarRoda() {
  let quando = -1e9, antes = 0, gasta = false;
  return (e) => {
    if (e.ctrlKey) return; // é o zoom da página
    if (e.cancelable) e.preventDefault(); // dentro de outra página, ela rolaria junto
    const d = (Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * ({ 1: 33, 2: window.innerHeight }[e.deltaMode] || 1), hora = performance.now();
    const novo = hora - quando > 140 || Math.abs(d) >= 90 || Math.abs(d) > Math.abs(antes) * 1.3 + 4;
    quando = hora; antes = d;
    if (rolagem.r.indo) { gasta = true; return; }
    if (gasta && !novo) return;
    gasta = false;
    rolagem.puxar(d / PUXAO);
  };
}

// A primeira coisa que se vê do site: um mundo por tela, no ritmo de quem rola. O título gigante é da cena (three/mundos.js); aqui ficam os gestos, o índice e o texto.
// som: true, quem ligou ouve o ambiente e o filme com voz; false, nada; null, ninguém mexeu: a jornada é muda, e o filme fala. abertura: o que a tela de entrada diz; no lugar dela, um endereço direto põe o convite da lição dele. semCena: não há 3D, e a jornada é só a abertura
export default function Jornada({ abertura, direto, aoSairDaAbertura, semCena, som, aoMudarSom, aoFilme, aoLicao, aoExplorar, aoVerCursos, leitura }) {
  const { objects, setSelectedObject, closeInfoPopup, infoPopupOpen } = useSolarSystemStore();
  const [{ n, some }, setVista] = useState({ n: rolagem.r.de, some: false });
  const [menu, setMenu] = useState(false);
  const raiz = useRef(null), doMenu = useRef(null), gesto = useRef(null), daVez = useRef({});
  daVez.current = { menu, infoPopupOpen, aoSairDaAbertura, closeInfoPopup, fecharMenu: () => { setMenu(false); doMenu.current?.focus({ preventScroll: true }); } };

  useEffect(() => {
    const caixa = raiz.current, rodar = criarRoda();
    caixa.focus({ preventScroll: true });
    if (semCena) return undefined;
    const aoRodar = (e) => { if (!e.target.closest('.jornada-menu')) rodar(e); };
    const aoTeclar = (e) => {
      const v = daVez.current;
      if (e.key === 'Escape' && v.menu) { v.fecharMenu(); return; }
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || v.menu || v.infoPopupOpen || e.target.closest?.('input, textarea, dialog, .viagem-fim')) return;
      if (e.key === ' ' && e.target.closest?.('button, a, summary')) return; // ali o espaço aperta o botão
      const sentido = ADIANTE.includes(e.key) ? (e.shiftKey ? -1 : 1) : ATRAS.includes(e.key) ? -1 : 0;
      if (!sentido && !['Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      if (sentido) rolagem.passo(sentido); else rolagem.ir(e.key === 'Home' ? ABERTURA : FIM);
    };
    let id, foi = false;
    const passo = () => {
      id = requestAnimationFrame(passo);
      const { de, para, u, indo } = rolagem.r, v = daVez.current, vista = { n: indo && u >= TROCA ? para : de, some: indo && u < 0.66 };
      setVista((a) => (a.n === vista.n && a.some === vista.some ? a : vista));
      if (indo && !foi) soprar(para - ABERTURA); else if (foi && !indo) lerParada(chaveEm(de));
      foi = indo;
      if (!indo) return;
      const estado = para === ABERTURA ? 'convite' : 'jornada';
      if (useSolarSystemStore.getState().viagem !== estado) useSolarSystemStore.setState({ viagem: estado });
      v.aoSairDaAbertura();
      if (v.infoPopupOpen) v.closeInfoPopup();
    };
    passo();
    caixa.addEventListener('wheel', aoRodar, { passive: false }); window.addEventListener('keydown', aoTeclar);
    return () => { cancelAnimationFrame(id); caixa.removeEventListener('wheel', aoRodar); window.removeEventListener('keydown', aoTeclar); };
  }, [semCena]);

  useEffect(() => { ligarAmbiente(som === true, rolagem.r.para - ABERTURA, chaveEm(rolagem.r.para)); }, [som]);
  useEffect(() => () => ligarAmbiente(false), []); // o filme tem o som dele

  // O dedo rola, para cima e para baixo; de lado, e com o mouse em qualquer sentido, a mão gira o planeta
  const aoApertar = (e) => {
    if (semCena || e.button > 0 || e.target.closest('button, a, summary, input, .jornada-menu')) return;
    gesto.current = { x: e.clientX, y: e.clientY, ax: e.clientX, ay: e.clientY, hora: e.timeStamp, dedo: e.pointerType !== 'mouse', oQue: null };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const aoMover = (e) => {
    const { r } = rolagem, g = gesto.current;
    if (e.pointerType === 'mouse') { r.x = (e.clientX / window.innerWidth) * 2 - 1; r.y = 1 - (e.clientY / window.innerHeight) * 2; }
    if (!g) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.oQue && Math.hypot(dx, dy) > 8) g.oQue = g.dedo && Math.abs(dy) > Math.abs(dx) ? 'rolar' : 'girar';
    if (g.oQue === 'rolar') rolagem.segurar(-dy / (window.innerHeight * DEDO));
    if (g.oQue === 'girar') { r.giro += (e.clientX - g.ax) * 0.005; if (!g.dedo) r.subida += (e.clientY - g.ay) * 0.003; }
    g.ax = e.clientX; g.ay = e.clientY;
  };
  const aoSoltar = (e) => {
    const g = gesto.current; gesto.current = null;
    if (g?.oQue !== 'rolar') return;
    const andou = Math.abs(e.clientY - g.y) / window.innerHeight;
    rolagem.soltar(e.type === 'pointerup' && (andou > DEDO * 0.45 || (andou > 0.03 && andou / Math.max(e.timeStamp - g.hora, 1) > 0.0004)));
  };

  const chave = chaveEm(direto ? rolagem.r.de : n), mundo = MUNDOS[chave], naAbertura = direto || n === ABERTURA, noFim = !naAbertura && n === FIM, parada = naAbertura || noFim ? null : paradas[n];
  const nomeDe = (corpo) => findBySceneKey(objects, corpo)?.name || corpo, licao = parada && EPISODIOS.find(({ corpo }) => corpo === parada.corpo), registro = parada && findBySceneKey(objects, parada.corpo);
  const topo = letraEm(mundo, 0.94), beira = letraDaBeira(ambienteDe(chave)), noPe = peDe(mundo, chave === 'Abertura'), pe = noPe.letra === CLARA ? mundo.letra : ESCURA, Som = som ? Volume2 : VolumeX;
  const folha = parada && papelDe(mundo); // o menu é da família da ficha: papel na cor do mundo. Na abertura e no fim, que são noite, ele é escuro
  const ir = (i) => { setMenu(false); rolagem.ir(i); };
  return (
    <section ref={raiz} tabIndex={-1} className={`jornada${some ? ' passando' : ''}${naAbertura ? ' na-abertura' : ''}${semCena ? ' sem-cena' : ''}`} aria-label="Jornada pelos mundos do Grupo B4" data-testid="jornada" data-mundo={chave}
      style={{ '--topo': topo, '--meio': beira.letra, '--aura': beira.aura, '--pe': pe, '--no-pe': pe === ESCURA ? CLARA : ESCURA, '--veu': noPe.veu, ...(semCena && { background: `linear-gradient(${mundo.alto}, ${mundo.baixo})` }) }}
      onPointerDown={aoApertar} onPointerMove={aoMover} onPointerUp={aoSoltar} onPointerCancel={aoSoltar}>
      <img className="jornada-marca" src={`${process.env.PUBLIC_URL || ''}/logo-b4-branco.png`} alt="Grupo B4" />
      <nav className="jornada-topo" aria-label="Atalhos">
        <button type="button" onClick={aoMudarSom} aria-pressed={som === true} title={som ? 'Desligar o som' : 'Ligar o som'} data-testid="jornada-som"><Som aria-hidden="true" /><span>Som</span></button>
        <button type="button" onClick={aoFilme} aria-label={`${botoes.filme}, ${emMinutos(HISTORIA.duracao)}`} data-testid="jornada-filme"><Film aria-hidden="true" /><span>Filme <em>{emMinutos(HISTORIA.duracao)}</em></span></button>
        <button type="button" onClick={aoExplorar} data-testid="pular-viagem"><Compass aria-hidden="true" /><span>Explorar</span></button>
        {!semCena && <button ref={doMenu} type="button" aria-expanded={menu} onClick={() => setMenu(!menu)} data-testid="jornada-menu"><Menu aria-hidden="true" /><span>Menu</span></button>}
      </nav>
      {!semCena && (
        <nav className="jornada-indice" aria-label="Os doze mundos">
          <ol>{paradas.map(({ corpo, area }, i) => (
            <li key={corpo}><button type="button" aria-current={!naAbertura && i === n ? 'step' : undefined} aria-label={`${nomeDe(corpo)}: ${area}`} onClick={() => ir(i)} data-testid={`mundo-${corpo}`}><i /><span>{numero(i)}</span><b>{nomeDe(corpo)}</b></button></li>
          ))}</ol>
        </nav>
      )}
      <div key={naAbertura ? 'abertura' : n} className="jornada-texto" data-testid="jornada-texto">
        {naAbertura && abertura}
        {parada && (
          <>
            <h2 className="jornada-area"><span className="sr-only">{nomeDe(parada.corpo)}: </span><b aria-hidden="true">{numero(n)}</b> {parada.area}</h2>
            <p className="jornada-frase">{parada.frase}</p>
            <p>{semSobra(parada.texto)}</p>
            <div className="jornada-botoes">
              {licao && <button type="button" className="cheio" onClick={() => aoLicao(licao.id)} data-testid="jornada-licao"><Play aria-hidden="true" />{botoes.licao} · {minutagem(licao.duracao)}</button>}
              {registro && <button type="button" className={licao ? undefined : 'cheio'} onClick={() => setSelectedObject(registro)} data-testid="jornada-ficha">{botoes.ficha}</button>}
            </div>
          </>
        )}
        {noFim && (
          <>
            <h2 className="sr-only">Agora é com você</h2>
            <p className="jornada-frase">{fim.frase}</p>
            <p>{semSobra(fim.texto)}</p>
            <div className="jornada-botoes">
              <button type="button" className="cheio" onClick={aoVerCursos} data-testid="jornada-cursos">{botoes.cursos}</button>
              <button type="button" onClick={aoExplorar} data-testid="jornada-explorar">{botoes.explorar}</button>
            </div>
          </>
        )}
      </div>
      {n === ABERTURA && !direto && !semCena && <button type="button" className="jornada-dica" onClick={() => rolagem.passo(1)} data-testid="jornada-dica">{dica}</button>}
      <p className="sr-only" role="status">{!some && parada ? `Mundo ${n + 1} de ${paradas.length}: ${nomeDe(parada.corpo)}` : ''}</p>
      {menu && (
        <div className="jornada-menu" role="dialog" aria-label="Menu" style={folha ? { '--papel': `rgb(${folha.papel})`, '--tinta': `rgb(${folha.tinta})` } : undefined}>
          <button type="button" autoFocus onClick={daVez.current.fecharMenu} aria-label="Fechar o menu"><X aria-hidden="true" /></button>
          <ol>{paradas.map(({ corpo, area }, i) => <li key={corpo}><button type="button" onClick={() => ir(i)}><span>{numero(i)}</span><b>{nomeDe(corpo)}</b><small>{area}</small></button></li>)}</ol>
          {leitura}
          <p>Uso interno da B4. Com legenda. <a href="#creditos">Créditos</a></p>
        </div>
      )}
    </section>
  );
}
