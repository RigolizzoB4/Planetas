// Relógio da viagem: conta os segundos já tocados do programa (a história ou uma lição) e diz em que instante da linha do tempo ele está.
// Com som, quem manda é a trilha (câmera, telas e legenda seguem o áudio); no modo filme (ui/Filme.jsx), o vídeo; sem som, ou se ele
// falhar, o relógio do navegador. O tempo nunca volta sozinho: enquanto o som ou o vídeo carrega, a viagem espera.
import { arquivo } from '../../../lib/arquivo';
import { HISTORIA, programaDe, noPrograma, doPrograma } from './capitulos';

// A trilha em Opus soa igual e pesa um terço menos; o navegador que não o toca dentro do MP4 fica com a AAC
const origem = () => arquivo(document.createElement('audio').canPlayType('audio/mp4; codecs="opus"') ? '/viagem/trilha-leve.m4a' : '/viagem/trilha.m4a');
const FOLGA = 0.35; // atraso em relação à trilha que se corrige mudando de leve a velocidade; acima dele, salta ou espera
const ESPERA_MAXIMA = 5; // segundos sem a trilha andar até desistir dela e seguir com a legenda
let midia = null; // a trilha ou o vídeo
let filme = false; // é o vídeo: o tempo dele já é o do programa, e não o da linha do tempo inteira
let pronto = false; // a trilha já está no ponto certo e pode mandar no tempo
let programa = HISTORIA;
let tempo = 0; // segundos já tocados do programa
let marca = null; // null = parado
let esperando = 0;
let segura = false; // o programa começa no meio da trilha: sem esperar por ela, as primeiras palavras sairiam mudas
let pausado = false; // pausa pedida pelo visitante
let preso = false; // as peças do filme ainda estão chegando
let saltou = -9; // quando foi o último salto: o som volta aos poucos, sem estalo
const VOLTA_DO_SOM = 0.25;

const segundos = () => performance.now() / 1000;
const aoMudarAba = () => (document.hidden ? parado() : andar());
const naMidia = () => (filme ? tempo : doPrograma(programa.trechos, tempo));
const daMidia = () => (filme ? midia.currentTime : noPrograma(programa.trechos, midia.currentTime));

function largarMidia() {
  if (!midia) return;
  midia.pause();
  if (!filme) midia.removeAttribute('src');
  midia = null; filme = false;
}

function tocar() {
  const desta = midia;
  desta?.play()?.catch((erro) => {
    // AbortError é só uma pausa que chegou antes de ela começar; qualquer outra recusa deixa a viagem muda
    if (erro?.name === 'AbortError' || midia !== desta) return;
    if (!filme) largarMidia();
    else if (!desta.muted) { desta.muted = true; tocar(); } // sem um clique antes, o navegador só aceita o vídeo mudo: o botão do som o traz de volta
    else if (!pausado) alternarPausa();
  });
}

function abrirTrilha() {
  midia = new Audio(origem());
  midia.preload = 'auto';
  pronto = naMidia() === 0;
  esperando = 0;
  const desta = midia;
  // Embarque com a aba escondida ou trilha que demora: quando ela enfim toca, entra no ponto em que a viagem está
  desta.addEventListener('playing', () => { if (midia === desta && pronto && naMidia() - desta.currentTime > 1) desta.currentTime = naMidia(); });
  if (pronto) return;
  let pedido = 0, saltos = 0;
  const posicionar = () => { pedido = naMidia(); saltos += 1; desta.currentTime = pedido; };
  if (desta.readyState > 0) posicionar(); else desta.addEventListener('loadedmetadata', posicionar, { once: true });
  desta.addEventListener('seeked', () => {
    if (pronto || midia !== desta) return;
    // Servidor ou aparelho que não sabe pular para o meio tocaria do começo: aí é melhor seguir sem som
    if (Math.abs(desta.currentTime - pedido) > 1.5) largarMidia();
    else if (Math.abs(naMidia() - desta.currentTime) > 1 && saltos < 3) posicionar(); // o salto demorou e a viagem já não está ali
    else pronto = true;
  });
}

// O filme no lugar do 3D ao vivo, no mesmo segundo; e de volta
export function usarFilme(video, comSom = temSom()) {
  largarMidia();
  midia = video; filme = true; pronto = true; segura = false; esperando = 0;
  video.muted = !comSom; video.volume = 1;
  if (Math.abs(video.currentTime - tempo) > 1) video.currentTime = tempo;
  if (preso) prender(false); else if (marca !== null) tocar();
}
export function largarFilme() {
  const comSom = temSom();
  largarMidia();
  if (comSom) alternarSom();
}

function parado() {
  if (marca === null) return;
  agora();
  marca = null;
  midia?.pause();
}

function andar() {
  if (pausado || preso || document.hidden) return;
  marca = segundos();
  tocar();
}

// qual: o id do programa; desde: em que segundo dele começar
export function iniciar(comSom, qual = 'historia', desde = 0) {
  parar();
  programa = programaDe(qual);
  tempo = desde;
  if (comSom) { abrirTrilha(); segura = !pronto; }
  document.addEventListener('visibilitychange', aoMudarAba);
  andar();
}

export function parar() {
  document.removeEventListener('visibilitychange', aoMudarAba);
  marca = null;
  pausado = segura = preso = false;
  largarMidia();
}

// O filme foi pedido, e o som já tem a licença do clique, mas o tempo só corre com a nave pronta
export function prender(sim) { preso = sim; if (sim) parado(); else if (marca === null) andar(); }

// Pausa pedida pelo visitante durante a viagem
export const emPausa = () => pausado;

// Leva a trilha ou o vídeo para onde o relógio está
function levar() {
  saltou = segundos();
  if (!midia || !pronto) return; // a trilha que ainda não chegou entra sozinha no ponto certo
  midia.volume = 0;
  midia.currentTime = naMidia();
}
// Vai para outro ponto: em segundos do programa, ou num instante da linha do tempo (o que não é deste programa cai no trecho seguinte dele)
export function irPara(s) {
  tempo = Math.min(Math.max(s, 0), programa.duracao - 0.1);
  esperando = 0;
  if (marca !== null) marca = segundos();
  levar();
}
export const saltar = (instante) => irPara(noPrograma(programa.trechos, instante));

export function agora() {
  const antes = tempo;
  passar();
  // Entre um trecho e o seguinte há outra coisa na trilha: ela vai junto
  if (!filme && doPrograma(programa.trechos, tempo) - doPrograma(programa.trechos, antes) > tempo - antes + 0.02) levar();
  return doPrograma(programa.trechos, tempo);
}
export const decorrido = () => tempo;
export const acabou = () => tempo >= programa.duracao - 0.06; // um nada antes da cena, que para a 0,05 do fim
function passar() {
  if (marca === null) return;
  const s = segundos(), passou = s - marca, manda = midia && pronto && !midia.paused && !midia.ended;
  marca = s;
  if ((manda && midia.readyState <= 2) || (segura && midia && !pronto)) {
    esperando += passou;
    if (filme || esperando < ESPERA_MAXIMA) return; // sem a imagem do filme não há o que seguir
    if (!segura) largarMidia();
  } else if (manda) {
    esperando = 0;
    if (midia.volume < 1) midia.volume = Math.min((s - saltou) / VOLTA_DO_SOM, 1);
    // Correção macia: seguir a trilha a cada leitura fazia o tempo travar e andar, e a câmera tremia
    const atraso = daMidia() - (tempo + passou);
    tempo = Math.min(Math.abs(atraso) > FOLGA ? Math.max(tempo, daMidia()) : tempo + passou * (1 + Math.min(Math.max(atraso * 0.6, -0.08), 0.08)), programa.duracao);
    return;
  }
  segura = false;
  tempo = Math.min(tempo + passou, programa.duracao);
}
export const carregando = () => preso || (filme && esperando > 0.6);

// Com o filme na tela, ou atrás do véu enquanto as peças dele chegam, a cena 3D não desenha: é ela que pesa (SolarSystemPhotorealistic pergunta a cada quadro)
let filmeNaTela = false;
export const cobrirACena = (sim) => { filmeNaTela = sim; };
export const cenaParada = () => filmeNaTela || preso;

export const temSom = () => Boolean(midia) && !midia.muted;

// Liga e desliga o som no meio do caminho; quem embarcou sem som pode ligar depois, já no ponto certo
export function alternarSom() {
  if (midia) midia.muted = !midia.muted;
  else { abrirTrilha(); if (marca !== null) tocar(); }
}

export function alternarPausa() {
  pausado = !pausado;
  if (pausado) parado(); else andar();
  return pausado;
}
if (process.env.REACT_APP_AJUSTE) window.__relogio = { decorrido, irPara }; // tools/viagem/filmar.mjs põe o filme no zero
