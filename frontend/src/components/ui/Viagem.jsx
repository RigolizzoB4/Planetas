import React, { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { toast } from 'sonner';
import { ArrowLeft, Box, Film, List, Maximize, Pause, Play, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { useSolarSystemStore, findBySceneKey } from '../../store/solarSystemStore';
import { maquinaFraca } from '../three/maquinaFraca';
import { paradaEm, planoEm, ladoDoQuadro, OFERECE } from '../three/viagem/planos';
import CursosDoFim, { ProximaLicao } from './CursosDoFim';
import Jornada from './Jornada';
import Filme from './Filme';
import Quadro, { Chamada, pintar } from './Quadro';
import { semAnimacao, pedeMenosMovimento, ligarMovimento } from '../../lib/tela';
import { iniciar, parar, prender, agora, decorrido, acabou, alternarSom, alternarPausa, temSom, emPausa, irPara, saltar, usarFilme, largarFilme, carregando } from '../three/viagem/relogio';
import textos from '../three/viagem/jornada.json';
import { rolagem } from '../../lib/rolagem';
import { arquivo } from '../../lib/arquivo';
import { CAPITULOS, PARADAS, HISTORIA, EPISODIOS, ABERTURA_ESCRITA, programaDe, noPrograma, minutagem, emMinutos, deCorpo, capituloEm, legendaEm, naAbertura, quadroEm, chamadaEm } from '../three/viagem/capitulos';
import { lugarDaLegenda, ideias } from '../three/viagem/legenda';
import { escuridaoEm } from '../three/viagem/voo';

// Endereço direto: ?licao=marte e ?historia=1 abrem o convite daquele programa, só com o começar; ?ao-vivo=1 prende o 3D ao vivo e nem procura o vídeo
const noEndereco = (nome) => new URLSearchParams(window.location.search).get(nome);
const semAcento = (texto) => (texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const programaDoEndereco = () => EPISODIOS.find(({ nome }) => semAcento(nome) === semAcento(noEndereco('licao')))?.id || (noEndereco('historia') ? 'historia' : null);

// Onde a pessoa parou na história, para continuar depois. A página pode estar dentro de outra, sem onde guardar: aí vale até ela fechar
const GUARDA = 'planetas-viagem';
let lugar = null;
function guardarLugar(novo) {
  lugar = novo;
  try { if (novo) window.localStorage.setItem(GUARDA, JSON.stringify(novo)); else window.localStorage.removeItem(GUARDA); } catch { /* fica só na memória */ }
}
function lugarGuardado() {
  try { lugar = JSON.parse(window.localStorage.getItem(GUARDA)) || lugar; } catch { /* idem */ }
  return lugar?.s > 10 && lugar.s < HISTORIA.duracao - 15 ? lugar : null;
}
const deOnde = (s) => { const { corpo } = PARADAS.find(({ fim }) => s < noPrograma(HISTORIA.trechos, fim)); return corpo ? `${deCorpo(corpo)}, ` : 'de '; };

// O mesmo conteúdo, para ler: as falas em ordem, cada quadro logo depois da fala que o comenta
function Leitura({ programa }) {
  const { capitulos } = programaDe(programa);
  return (
    <details className="viagem-leitura" data-testid="viagem-leitura">
      <summary>{programa === 'historia' ? 'Ler a história' : 'Ler a lição'}</summary>
      {CAPITULOS.filter(({ id }) => capitulos.includes(id)).map(({ id, area, titulo, falas, quadros = [] }) => (
        <section key={id}>
          <h3>{area}: {titulo}</h3>
          {falas.map(({ texto }, n) => (
            <React.Fragment key={texto}>
              <p>{texto}</p>
              {quadros.filter((q) => q.n === n).map((q) => <p key={q.titulo} className="quadro"><b>{q.titulo}</b> {q.itens.map(({ t, d }) => (d ? `${t}: ${d}` : t)).join('; ')}.</p>)}
            </React.Fragment>
          ))}
        </section>
      ))}
    </details>
  );
}

// A entrada da jornada, por cima do primeiro mundo. O clique daqui também dá a licença do som: navegador nenhum toca narração sem um antes. direto: veio de um endereço com
// o programa já escolhido, e espera a nave ficar pronta; parou: onde a pessoa parou da outra vez; semCena: o título, que é da cena, sai aqui
function Convite({ programa, direto, pronta, parou, semCena, comecar }) {
  const { titulo, duracao } = programaDe(programa), historia = programa === 'historia';
  return (
    <div className="jornada-convite" data-testid="viagem-convite">
      <h2 className={semCena ? 'jornada-titulo' : 'sr-only'}>{historia ? 'A Travessia' : `Lição ${deCorpo(programa)}`}</h2>
      <p className="jornada-frase">{historia ? textos.abertura.frase : `${titulo}.`}</p>
      <div className="jornada-botoes">
        {parou && <button type="button" className="viagem-principal" onClick={() => comecar({ comVoz: parou.som, desde: parou.s })} data-testid="continuar-viagem"><Play aria-hidden="true" />Continuar {deOnde(parou.s)}{minutagem(parou.s)}</button>}
        <button type="button" className={parou ? '' : 'viagem-principal'} disabled={!pronta} onClick={() => comecar()} data-testid="embarcar-com-som">
          {!parou && <Play aria-hidden="true" />}{!pronta ? 'Preparando a nave…' : parou ? 'Do começo' : historia ? `${textos.botoes.filme} · ${emMinutos(duracao)}` : `${textos.botoes.licao} · ${minutagem(duracao)}`}
        </button>
        {direto && <button type="button" disabled={!pronta} onClick={() => comecar({ comVoz: false })} data-testid="embarcar-sem-som">Assistir sem som</button>}
      </div>
      {pedeMenosMovimento() && (
        <label className="jornada-movimento"><input type="checkbox" defaultChecked={!semAnimacao()} onChange={(e) => ligarMovimento(e.target.checked)} data-testid="com-movimento" />
          <span>Mostrar com movimento. Este aparelho está com as animações desligadas.</span></label>
      )}
      <small>Uso interno da B4. Com legenda.</small>
    </div>
  );
}

// As frases da abertura, paradas ao lado da fábrica, uma por vez. Andam com o relógio da viagem, então param na pausa
const DITAS = CAPITULOS[0].falas.slice(0, ABERTURA_ESCRITA.paragrafos.length).flatMap(({ frases }) => frases);
function Abertura({ palco }) {
  return (
    <div className="viagem-abertura" ref={palco} aria-hidden="true" data-testid="viagem-abertura">
      <div>
        <h2>{ABERTURA_ESCRITA.titulo}</h2>
        {DITAS.map(({ texto }) => <p key={texto}>{texto}</p>)}
      </div>
    </div>
  );
}
const de0a1 = (x) => Math.min(Math.max(x, 0), 1);
const FIM_DO_TEXTO = CAPITULOS[0].falas[ABERTURA_ESCRITA.paragrafos.length].t; // quando a câmera desce, o texto já se foi
function pintarAbertura(palco, t) { // a frase anterior já saiu quando a seguinte entra
  const [titulo, ...frases] = palco.firstElementChild.children;
  titulo.style.opacity = de0a1((t - 0.6) / 1) * de0a1((FIM_DO_TEXTO - 0.4 - t) / 0.6);
  frases.forEach((p, n) => { p.style.opacity = de0a1((t - DITAS[n].t + 0.15) / 0.45) * de0a1(((DITAS[n + 1]?.t ?? FIM_DO_TEXTO - 0.4) - 0.1 - t) / 0.35); });
}
// A voz ao telefone: o nome entra e sai com ela, e as barras se mexem
function pintarChamada(caixa, { de, ate }, t) {
  caixa.style.setProperty('--entra', de0a1((t - de) / 0.3)); caixa.style.setProperty('--sai', de0a1((ate - t) / 0.3));
  [...caixa.firstElementChild.children].forEach((b, n) => b.style.setProperty('--v', 0.35 + 0.65 * Math.abs(Math.sin(t * (5 + ((n * 5) % 4)) + n * 1.9))));
}

const ESCOLHAS = PARADAS.filter(({ corpo }) => corpo), NOME_DA_NAVE = 'Aurora 7';
// Os pedaços da barra, em segundos do programa: as paradas da história, ou os capítulos da lição
const pedacosDe = ({ id: programa, trechos, capitulos }, nomeDe) => (programa === 'historia' ? PARADAS : CAPITULOS.filter(({ id }) => capitulos.includes(id)))
  .map(({ id, corpo, titulo, inicio, fim }) => ({ id, nome: programa === 'historia' ? nomeDe(corpo) : titulo, de: noPrograma(trechos, inicio), ate: noPrograma(trechos, fim) }));

// A barra: quanto passou de cada pedaço, o tempo, e o toque que leva a outro ponto. andar: por onde o laço da viagem a pinta, sem redesenhar a página
function Barra({ pedacos, inteiro, andar, aoIr }) {
  const [ponta, setPonta] = useState(null); // o segundo que o mouse ou o dedo aponta
  const campo = useRef(null), trechos = useRef(null), tempo = useRef(null), arrasta = useRef(false);
  useEffect(() => {
    // O "change" do navegador só vem quando o dedo solta: no meio do arrasto, a cena não corre de um planeta a outro
    const barra = campo.current, soltou = () => { arrasta.current = false; setPonta(null); aoIr(Number(barra.value)); };
    barra.addEventListener('change', soltou);
    andar.current = (s) => {
      [...trechos.current.children].forEach((e, n) => { const { de, ate } = pedacos[n]; e.firstElementChild.style.transform = `scaleX(${de0a1((s - de) / (ate - de))})`; });
      const dito = minutagem(s);
      if (tempo.current.textContent === dito) return;
      tempo.current.textContent = dito;
      if (arrasta.current) return;
      barra.value = s; barra.setAttribute('aria-valuetext', `${dito} de ${minutagem(inteiro)}, ${pedacos.find(({ ate }) => s < ate)?.nome || ''}`);
    };
    return () => barra.removeEventListener('change', soltou);
  }, [andar, aoIr, inteiro, pedacos]);
  const largou = () => { arrasta.current = false; setPonta(null); }; // o gesto foi interrompido: a barra volta a acompanhar a viagem
  const apontar = (e) => { const { left, width } = e.currentTarget.getBoundingClientRect(); setPonta(de0a1((e.clientX - left) / width) * inteiro); };
  return (
    <div className="viagem-progresso">
      <span className="viagem-tempo" aria-hidden="true"><b ref={tempo} /> / {minutagem(inteiro)}</span>
      <div ref={trechos} className="viagem-trechos" aria-hidden="true">{pedacos.map(({ id, de, ate }) => <div key={id} style={{ flexGrow: ate - de }}><i /></div>)}</div>
      <input ref={campo} type="range" min="0" max={inteiro} step="1" defaultValue="0" aria-label="Ponto da viagem" onInput={(e) => { arrasta.current = true; setPonta(Number(e.target.value)); }}
        onPointerMove={(e) => { if (e.pointerType === 'mouse' && !arrasta.current) apontar(e); }} onPointerLeave={() => { if (!arrasta.current) setPonta(null); }} onPointerCancel={largou} onBlur={largou} data-testid="viagem-barra" />
      {ponta !== null && <output className="viagem-ponta" style={{ '--onde': ponta / inteiro }}>{minutagem(ponta)} · {(pedacos.find(({ ate }) => ponta < ate) || pedacos[pedacos.length - 1]).nome}</output>}
    </div>
  );
}

const MINIMO = 24, POR = 3; // o 3D ao vivo com média abaixo de 24 quadros por segundo, por 3 s, dá lugar ao filme
// Durante o voo: tarjas de cinema, nome da área, quadro, legenda, progresso e comandos. filme: ele está na tela, e o que já vem desenhado nele sai da página
function EmVoo({ programa, filme, trocar, aoPesar, sair, terminar, aoVoltar, fim, aoOferecer }) {
  const [quadro, setQuadro] = useState({ i: 0, legenda: '', som: temSom(), escondida: true, q: null, chamada: null, espera: false });
  const [pausada, setPausada] = useState(false);
  const [paradas, setParadas] = useState(false);
  const objetos = useSolarSystemStore((s) => s.objects);
  const escuro = useRef(null), andar = useRef(null), palco = useRef(null), pausa = useRef(null), noVidro = useRef(null), telefone = useRef(null), lista = useRef(null), daLista = useRef(null);
  const daVez = useRef({}), fluidez = useRef({ de: Infinity });
  const este = programaDe(programa), [pedacos] = useState(() => pedacosDe(este, (corpo) => findBySceneKey(objetos, corpo)?.name || NOME_DA_NAVE));
  const pausar = () => setPausada(alternarPausa());
  // Quem abre a lista de paradas ou algo em outra aba pausa a viagem: ela espera a volta
  const esperar = () => { if (!emPausa()) pausar(); };
  const continuar = () => { if (emPausa()) pausar(); };
  const fecharParadas = () => { setParadas(false); continuar(); daLista.current?.focus({ preventScroll: true }); };
  const ir = useCallback((s) => { irPara(s); fluidez.current.de = Infinity; }, []); // a cena nova ainda sobe para a placa: a conta da fluidez recomeça
  daVez.current = { ...quadro, filme, fim, paradas, fecharParadas, pausar, sair, terminar, aoPesar, aoOferecer };
  useEffect(() => {
    pausa.current?.focus({ preventScroll: true }); // a barra de espaço pausa, e não encerra
    const partiu = performance.now();
    let id, antes = partiu;
    const pesado = () => {
      const f = fluidez.current, s = performance.now(), parou = emPausa() || s - antes > 1000; antes = s; // parou: a pausa, ou a aba que voltou agora
      if (parou || f.de === Infinity) { f.de = s + 2000; f.quadros = 0; return false; }
      if (s > f.de) f.quadros += 1;
      if (s - f.de < POR * 1000) return false;
      const media = (f.quadros * 1000) / (s - f.de); f.de = s; f.quadros = 0;
      return media < MINIMO;
    };
    const passo = () => {
      id = requestAnimationFrame(passo);
      const t = agora(), segundos = decorrido(), v = daVez.current;
      // Quem termina a viagem é a cena; se ela parou de desenhar, o visitante não fica preso aqui. A lição, que acaba no meio da linha do tempo, termina aqui
      if (acabou()) { v.terminar(); return; }
      andar.current?.(segundos);
      if (programa === 'historia' && Math.floor(segundos) % 5 === 0 && lugar?.s !== Math.floor(segundos)) guardarLugar({ s: Math.floor(segundos), som: temSom() });
      if (programa === 'historia' && !v.fim && t >= OFERECE) v.aoOferecer(true); else if (v.fim && t < OFERECE) v.aoOferecer(false);
      setPausada(emPausa());
      const novo = { i: !v.filme && lugarDaLegenda.aBordo ? paradaEm(t) : capituloEm(t), legenda: legendaEm(t), som: temSom(), escondida: v.filme, q: null, chamada: null, espera: carregando() };
      if (!v.filme) {
        if (v.aoPesar && pesado()) v.aoPesar();
        if (escuro.current) escuro.current.style.opacity = carregando() ? 0 : Math.max(escuridaoEm(t), 1 - (performance.now() - partiu) / 900); // enquanto a nave chega, o mundo continua à vista
        if (palco.current) pintarAbertura(palco.current, t);
        novo.q = quadroEm(t); novo.chamada = planoEm(t)?.chao ? null : chamadaEm(t); // na doca pintada, quem mostra a chamada é o celular dele
        novo.escondida = lugarDaLegenda.naCabine || naAbertura(t);
        if (noVidro.current && v.q) pintar(noVidro.current, v.q, t);
        if (telefone.current && v.chamada) pintarChamada(telefone.current, v.chamada, t);
      }
      setQuadro((a) => (Object.keys(novo).every((k) => a[k] === novo[k]) ? a : novo)); // só redesenha quando algo muda
    };
    passo();
    const tecla = (e) => {
      const v = daVez.current, onde = e.target.closest?.('button, a, summary') ? 'botao' : e.target.type;
      if (e.key === 'Escape') { if (v.paradas) v.fecharParadas(); else v.sair(); }
      else if (e.key === ' ' && onde !== 'botao' && onde !== 'radio') { e.preventDefault(); v.pausar(); }
      else if (['ArrowLeft', 'ArrowRight'].includes(e.key) && onde !== 'radio') { e.preventDefault(); ir(decorrido() + (e.key === 'ArrowLeft' ? -10 : 10)); }
    };
    window.addEventListener('keydown', tecla);
    return () => { cancelAnimationFrame(id); window.removeEventListener('keydown', tecla); };
  }, [programa, ir]);
  useEffect(() => { if (paradas) lista.current?.querySelector('[aria-current], button')?.focus(); }, [paradas]);
  const capitulo = CAPITULOS[quadro.i], noPrologo = capitulo.id === 'prologo', { q, chamada } = quadro;
  const irParaParada = (inicio) => { saltar(inicio); fluidez.current.de = Infinity; setParadas(false); continuar(); pausa.current?.focus({ preventScroll: true }); };
  const telaCheia = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); }; // recusada, quem avisa é o "fullscreenerror", lá embaixo
  const Som = quadro.som ? Volume2 : VolumeX, doSom = quadro.som ? 'Desligar som' : 'Ligar som', Qualidade = filme ? Film : Box;
  return (
    <div className={`viagem-voo${pausada ? ' em-pausa' : ''}${quadro.escondida ? ' legenda-na-cena' : ''}${semAnimacao() ? ' sem-movimento' : ''}${filme ? ' em-filme' : ''}`} role="region" aria-label="Viagem guiada" data-testid="viagem-voo">
      {!filme && (
        <>
          <div ref={escuro} className="viagem-escuro" style={{ opacity: 1 }} />
          <div className="viagem-tarja" />
          {noPrologo && <Abertura palco={palco} />}
          <div key={capitulo.id} className="viagem-area" data-testid="viagem-area">
            <strong>{capitulo.area}</strong>
            <span>{capitulo.titulo}</span>
          </div>
          {q && <Quadro key={q.chave} quadro={q} lado={ladoDoQuadro(q)} raiz={(e) => { noVidro.current = e; if (e) pintar(e, q, agora()); }} />}
          {chamada && <Chamada key={chamada.de} voz={chamada.voz} raiz={(e) => { telefone.current = e; if (e) pintarChamada(e, chamada, agora()); }} />}
        </>
      )}
      {/* Com a narração ligada, o leitor de tela não fala por cima dela */}
      <p className={`viagem-legenda${quadro.legenda.length > 90 ? ' comprida' : ''}`} aria-live={quadro.som ? 'off' : 'polite'} data-testid="viagem-legenda"><span>{quadro.legenda && ideias(quadro.legenda).map((parte, n) => <React.Fragment key={parte}>{n > 0 && ' '}<i>{parte}</i></React.Fragment>)}</span></p>
      {quadro.espera && <p className="viagem-espera" role="status">Carregando o filme…</p>}
      {paradas && (
        <nav ref={lista} className="viagem-paradas" aria-label="Paradas da viagem" data-testid="viagem-paradas">
          <ol>{ESCOLHAS.map(({ id, corpo, area, inicio }) => (
            <li key={id}><button type="button" aria-current={capitulo.corpo === corpo ? 'step' : undefined} onClick={() => irParaParada(inicio)}><span>{findBySceneKey(objetos, corpo)?.name || area}</span><small>{corpo === 'Sun' ? 'FX' : area.split(' · ').pop()}</small></button></li>
          ))}</ol>
        </nav>
      )}
      {/* Tudo o que se toca fica nestes dois: tools/viagem/filmar.mjs os esconde para gravar o filme */}
      <div className="viagem-comandos">
        {aoVoltar && <button type="button" className="com-nome volta" title="Voltar à história" onClick={aoVoltar} aria-label="Voltar à história" data-testid="voltar-a-historia"><ArrowLeft aria-hidden="true" /><span>Voltar à história</span></button>}
        <button type="button" onClick={() => ir(decorrido() - 10)} aria-label="10 segundos para trás" title="10 segundos para trás" data-testid="viagem-atras"><RotateCcw aria-hidden="true" /><span>10 s</span></button>
        <button ref={pausa} type="button" className="com-nome" onClick={pausar} aria-label={pausada ? 'Continuar' : 'Pausar'} data-testid="viagem-pausa">{pausada ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}<span>{pausada ? 'Continuar' : 'Pausar'}</span></button>
        <button type="button" onClick={alternarSom} aria-label={doSom} title={doSom} data-testid="viagem-som"><Som aria-hidden="true" /><span>{doSom}</span></button>
        {programa === 'historia' && !noPrologo && <button ref={daLista} type="button" className="com-nome" aria-expanded={paradas} onClick={() => { if (paradas) fecharParadas(); else { esperar(); setParadas(true); } }} aria-label="Paradas" data-testid="viagem-lista"><List aria-hidden="true" /><span>Paradas</span></button>}
        {trocar && <button type="button" className="so-largo" onClick={trocar} aria-label={`Qualidade: ${filme ? 'filme' : '3D ao vivo'}. Trocar para ${filme ? '3D ao vivo' : 'filme'}`} title={`Trocar para ${filme ? '3D ao vivo' : 'filme'}`} data-testid="viagem-qualidade"><Qualidade aria-hidden="true" /><span>Qualidade: {filme ? 'filme' : '3D ao vivo'}</span></button>}
        {document.documentElement.requestFullscreen && <button type="button" className="so-largo" onClick={telaCheia} aria-label="Tela cheia" title="Tela cheia" data-testid="viagem-tela-cheia"><Maximize aria-hidden="true" /><span>Tela cheia</span></button>}
        <button type="button" className="com-nome" onClick={sair} aria-label="Sair da viagem" data-testid="viagem-sair"><X aria-hidden="true" /><span>Sair</span></button>
        {fim && fim(esperar)}
      </div>
      <Barra pedacos={pedacos} inteiro={este.duracao} andar={andar} aoIr={ir} />
    </div>
  );
}

// A ficha de cada planeta abre a lição dele por aqui; quem sabe abrir é a Viagem, que está sempre na página
let abrirLicao = () => {};
export const assistirLicao = (id) => abrirLicao(id);

const emPe = () => window.innerHeight > window.innerWidth;
export default function Viagem() {
  const { viagem, sceneReady, navePedida, navePronta, sem3D, soFilme, pedirNave, comecarViagem, voltarDaViagem, terminarViagem, convidarParaViagem, focarObjeto, closeInfoPopup, sidebarOpen, infoPopupOpen, objects } = useSolarSystemStore();
  const [direto, setDireto] = useState(programaDoEndereco); // só a primeira abertura é a do endereço
  const [programa, setPrograma] = useState(() => direto || 'historia');
  const [som, setSom] = useState(null); // o que a pessoa pediu na jornada (ver Jornada.jsx); o do filme, no ar, é o do relógio
  const [fim, setFim] = useState(null); // a tela do fim, e o que ela mostra (CursosDoFim)
  const [proxima, setProxima] = useState(null); // a lição que acabou, aberta por uma ficha
  const [modo, setModo] = useState('ao vivo'); // ou 'filme'; 'trocando': o vídeo está chegando, e o 3D ainda é quem mostra
  const [noAr, setNoAr] = useState(false); // o vídeo existe neste endereço
  const video = useRef(null), antes = useRef(viagem), deFicha = useRef(null);
  const escolha = useRef(null), pesou = useRef(false), viuAHistoria = useRef(false); // escolha: 'filme' ou 'ao vivo', pedida no botão; pesou: nesta visita o 3D já ficou lento

  const voando = viagem === 'voando', filme = noAr && modo === 'filme' && voando;
  // O vídeo é de uso interno e nem sempre está no ar. Sem ele, ninguém avisa nada: o 3D, mais leve na máquina fraca, faz o trabalho
  useEffect(() => {
    let vale = !noEndereco('ao-vivo');
    if (vale) fetch(arquivo('/viagem/filme/historia.mp4'), { method: 'HEAD' }).then((r) => { if (vale) setNoAr(r.ok && (r.headers.get('content-type') || '').startsWith('video/')); }).catch(() => {});
    return () => { vale = false; };
  }, []);
  // Sem WebGL, o vídeo é a viagem inteira
  useEffect(() => { if (sem3D && noAr && !soFilme && !voando) { useSolarSystemStore.setState({ soFilme: true }); convidarParaViagem(); } }, [sem3D, noAr, soFilme, voando, convidarParaViagem]);
  // Quem decide sozinho: sem WebGL, só o filme; em pé, o 3D, em que os quadros se adaptam; e a máquina fraca fica com o filme
  const modoDaMaquina = () => (noAr && (useSolarSystemStore.getState().sem3D || (escolha.current ? escolha.current === 'filme' : !emPe() && (pesou.current || maquinaFraca()))) ? 'filme' : 'ao vivo');

  const comecar = (qual, { comVoz = som !== false, desde = 0, ficha = null } = {}) => {
    const qualModo = modoDaMaquina();
    deFicha.current = ficha;
    iniciar(comVoz && qualModo !== 'filme', qual, desde);
    if (qualModo !== 'filme' && !navePronta) { pedirNave(); prender(true); } // o som já tem a licença do clique; o tempo espera
    // O vídeo deste programa entra na página agora: com som, ele só toca se partir de dentro do clique
    flushSync(() => { setPrograma(qual); setDireto(null); setFim(null); setProxima(null); setModo(qualModo); comecarViagem(); });
    if (qualModo === 'filme') usarFilme(video.current, comVoz);
  };
  abrirLicao = (id) => comecar(id, { ficha: useSolarSystemStore.getState().infoPopupOpen ? findBySceneKey(objects, programaDe(id).corpo) : null });
  const historia = () => comecar('historia', { desde: lugarGuardado()?.s || 0 });
  useEffect(() => { // o endereço de uma lição já abre no mundo dela
    if (!direto) return;
    pedirNave();
    if (direto !== 'historia') rolagem.pousar(textos.paradas.findIndex(({ corpo }) => corpo === programaDe(direto).corpo));
  }, [direto, pedirNave]);
  useEffect(() => { if (voando && navePronta) prender(false); }, [voando, navePronta]);
  useEffect(() => { // as peças do filme não chegaram: a cena desistiu do pedido
    if (!voando || modo !== 'ao vivo' || navePedida || navePronta) return;
    voltarDaViagem(); toast.error('O filme não carregou. Confira a internet e tente de novo.');
  }, [voando, modo, navePedida, navePronta, voltarDaViagem]);

  // Quem termina a viagem é a cena (fim do caminho), o relógio (fim da lição) ou a pessoa (sair): em todos os casos o relógio para aqui
  useEffect(() => {
    const vinhaDe = antes.current, foiAteOFim = acabou();
    antes.current = viagem;
    if (viagem === 'convite') { setProxima(null); setPrograma(direto || 'historia'); }
    if (vinhaDe !== 'voando' || voando) return;
    const parou = { s: Math.floor(decorrido()), som: temSom() };
    if (!parou.som) setSom(false); else if (som === false) setSom(true);
    parar(); setModo('ao vivo');
    if (programa === 'historia') { guardarLugar(foiAteOFim ? null : parou); viuAHistoria.current ||= foiAteOFim; }
    if (viagem !== 'livre') return; // de volta ao mundo de onde ela saiu
    // A placa de vídeo parou agora: havendo vídeo, ele segue do mesmo segundo; senão, quem fala é o aviso da cena
    if (sem3D && !soFilme) { if (noAr) { useSolarSystemStore.setState({ soFilme: true }); comecar(programa, { comVoz: parou.som, desde: parou.s, ficha: deFicha.current }); } return; }
    if (programa !== 'historia') {
      if (!deFicha.current) { setFim({ licoes: true, depoisDe: foiAteOFim ? programa : null }); return; }
      focarObjeto(deFicha.current);
      if (foiAteOFim) setProxima(programa);
    } else if (foiAteOFim) setFim((f) => f || {});
    else { setFim(null); document.querySelector('[data-testid=rever-viagem]')?.focus({ preventScroll: true }); }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só a troca de estado da viagem interessa
  }, [viagem]);
  useEffect(() => parar, []);
  useEffect(() => { if (infoPopupOpen || sidebarOpen) setFim(null); }, [infoPopupOpen, sidebarOpen]);

  // O Voltar do celular fecha a viagem, e não o site
  useEffect(() => {
    if (!voando) return undefined;
    const { hash } = window.location, aoVoltar = () => { if (!window.history.state?.viagem && window.location.hash === hash) voltarDaViagem(); };
    window.history.pushState({ viagem: true }, '');
    window.addEventListener('popstate', aoVoltar);
    return () => { window.removeEventListener('popstate', aoVoltar); if (window.history.state?.viagem) window.history.back(); };
  }, [voando, voltarDaViagem]);
  // Dentro de outra página (o SharePoint, por exemplo), a tela cheia pode estar proibida: vale também para o botão do topo
  useEffect(() => {
    const avisar = () => toast.error('Aqui não dá para abrir em tela cheia.', { action: { label: 'Abrir em outra aba', onClick: () => window.open(window.location.href, '_blank', 'noopener') } });
    document.addEventListener('fullscreenerror', avisar);
    return () => document.removeEventListener('fullscreenerror', avisar);
  }, []);

  const videoFalhou = () => { // existe, mas parou de abrir
    setNoAr(false); setModo('ao vivo');
    if (sem3D) { useSolarSystemStore.setState({ soFilme: false }); if (voando) terminarViagem(); toast.error('O vídeo parou de carregar. Confira a internet e abra a página de novo.'); return; }
    if (!voando || modo !== 'filme') return;
    largarFilme();
    if (!navePronta) { pedirNave(); prender(true); }
  };
  const trocar = () => {
    const paraOFilme = modo === 'ao vivo';
    escolha.current = paraOFilme ? 'filme' : 'ao vivo';
    if (modo === 'filme') largarFilme();
    setModo(paraOFilme ? 'trocando' : 'ao vivo');
  };
  const pesar = noAr && modo === 'ao vivo' && !escolha.current && !emPe() ? () => { pesou.current = true; setModo('trocando'); } : null;

  const explorar = () => { closeInfoPopup(); setFim(null); if (viagem !== 'livre') terminarViagem(); };
  const telaDoFim = (juntou, aoAbrir) => (
    <CursosDoFim objects={objects} fim={fim} aoMudar={setFim} aoAssistir={(id) => comecar(id)} aoAbrir={aoAbrir} aoRever={historia} semHistoria={!viuAHistoria.current && !voando} focar={juntou} aoExplorar={explorar} />
  );
  return (
    <>
      {noAr && modo !== 'ao vivo' && voando && <Filme key={`filme-${programa}`} video={video} programa={programa} naTela={filme} trocando={modo === 'trocando'} aoEntrar={() => setModo('filme')} aoFalhar={videoFalhou} />}
      {['convite', 'jornada'].includes(viagem) && sceneReady && (
        <Jornada direto={Boolean(direto)} semCena={sem3D} som={som} aoMudarSom={() => setSom(!som)} aoSairDaAbertura={() => { if (direto) { setDireto(null); setPrograma('historia'); } if (fim) setFim(null); }}
          aoFilme={historia} aoLicao={(id) => comecar(id)} aoExplorar={explorar} aoVerCursos={() => setFim({})} leitura={<Leitura programa="historia" />}
          abertura={<Convite programa={programa} direto={Boolean(direto)} pronta={!direto || navePronta || noAr} parou={programa === 'historia' && !direto ? lugarGuardado() : null} semCena={sem3D} comecar={(como) => comecar(programa, como)} />} />
      )}
      {voando && (
        <EmVoo key={`voo-${programa}`} programa={programa} filme={filme} trocar={noAr && !sem3D && navePronta ? trocar : null} aoPesar={pesar} sair={voltarDaViagem} terminar={programa === 'historia' ? terminarViagem : voltarDaViagem}
          aoVoltar={programa === 'historia' || useSolarSystemStore.getState().antesDoVoo !== 'livre' ? null : () => (viuAHistoria.current && !deFicha.current ? voltarDaViagem() : historia())} fim={fim && ((aoAbrir) => telaDoFim(false, aoAbrir))} aoOferecer={(sim) => { viuAHistoria.current ||= sim; setFim((f) => (sim ? f || {} : null)); }} />
      )}
      {fim && !voando && telaDoFim(true)}
      {proxima && viagem === 'livre' && <ProximaLicao depoisDe={proxima} aoAssistir={assistirLicao} aoFechar={() => setProxima(null)} />}
    </>
  );
}
