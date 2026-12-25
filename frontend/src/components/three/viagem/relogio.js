// Relógio da viagem. Com som, quem manda é a trilha (câmera, telas e legenda seguem o áudio); sem som, ou se o
// áudio falhar, manda o relógio do navegador. O tempo nunca volta: enquanto a trilha carrega, a viagem espera.
import tempos from './tempos.json';

const ORIGEM = `${process.env.PUBLIC_URL || ''}/viagem/trilha.m4a?v=${tempos.total}`; // gravou de novo, muda o endereço: a trilha guardada de ontem sairia do compasso
const FOLGA = 0.35; // atraso em relação à trilha que se corrige mudando de leve a velocidade; acima dele, salta ou espera
const ESPERA_MAXIMA = 5; // segundos sem a trilha andar até desistir dela e seguir com a legenda
let audio = null;
let pronto = false; // a trilha já está no ponto certo e pode mandar no tempo
let tempo = 0;
let marca = null; // null = parado
let esperando = 0;
let pausado = false; // pausa pedida pelo visitante

const segundos = () => performance.now() / 1000;
const aoMudarAba = () => (document.hidden ? parado() : andar());

function largarAudio() {
  if (!audio) return;
  audio.pause();
  audio.removeAttribute('src');
  audio = null;
}

function tocar() {
  const deste = audio;
  // AbortError é só uma pausa que chegou antes de a trilha começar; qualquer outra recusa deixa a viagem muda
  deste?.play()?.catch((erro) => { if (erro?.name !== 'AbortError' && audio === deste) largarAudio(); });
}

function abrirAudio() {
  audio = new Audio(ORIGEM);
  audio.preload = 'auto';
  pronto = tempo === 0;
  esperando = 0;
  const deste = audio;
  // Embarque com a aba escondida ou trilha que demora: quando ela enfim toca, entra no ponto em que a viagem está
  deste.addEventListener('playing', () => { if (audio === deste && pronto && tempo - deste.currentTime > 1) deste.currentTime = tempo; });
  if (pronto) return;
  let pedido = 0, saltos = 0;
  const posicionar = () => { pedido = tempo; saltos += 1; deste.currentTime = pedido; };
  if (deste.readyState > 0) posicionar(); else deste.addEventListener('loadedmetadata', posicionar, { once: true });
  deste.addEventListener('seeked', () => {
    if (pronto || audio !== deste) return;
    // Servidor ou aparelho que não sabe pular para o meio tocaria do começo: aí é melhor seguir sem som
    if (Math.abs(deste.currentTime - pedido) > 1.5) largarAudio();
    else if (tempo - deste.currentTime > 1 && saltos < 3) posicionar(); // o salto demorou e a viagem já passou dali
    else pronto = true;
  });
}

function parado() {
  if (marca === null) return;
  agora();
  marca = null;
  audio?.pause();
}

function andar() {
  if (pausado || document.hidden) return;
  marca = segundos();
  tocar();
}

export function iniciar(comSom) {
  parar();
  tempo = 0;
  pausado = false;
  if (comSom) abrirAudio();
  document.addEventListener('visibilitychange', aoMudarAba);
  andar();
}

export function parar() {
  document.removeEventListener('visibilitychange', aoMudarAba);
  marca = null;
  pausado = false;
  largarAudio();
}

// Pausa pedida pelo visitante durante a viagem
export const emPausa = () => pausado;

export function agora() {
  if (marca === null) return tempo;
  const s = segundos(), passou = s - marca;
  marca = s;
  const manda = audio && pronto && !audio.paused && !audio.ended;
  if (manda && audio.readyState <= 2) {
    esperando += passou;
    if (esperando < ESPERA_MAXIMA) return tempo;
    largarAudio();
  } else if (manda) {
    esperando = 0;
    // Correção macia: seguir a trilha a cada leitura fazia o tempo travar e andar, e a câmera tremia
    const atraso = audio.currentTime - (tempo + passou);
    tempo = Math.abs(atraso) > FOLGA ? Math.max(tempo, audio.currentTime) : tempo + passou * (1 + Math.min(Math.max(atraso * 0.6, -0.08), 0.08));
    return Math.min(tempo, tempos.total);
  }
  tempo = Math.min(tempo + passou, tempos.total);
  return tempo;
}

export const temSom = () => Boolean(audio) && !audio.muted;

// Liga e desliga o som no meio do caminho; quem embarcou sem som pode ligar depois, já no ponto certo
export function alternarSom() {
  if (audio) audio.muted = !audio.muted;
  else { abrirAudio(); if (marca !== null) tocar(); }
}

export function alternarPausa() {
  pausado = !pausado;
  if (pausado) parado(); else andar();
  return pausado;
}
