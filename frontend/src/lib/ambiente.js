// O som da jornada, só para quem liga: a trilha baixinha e, por cima, a voz que lê a parada. Os arquivos ficam em public/viagem/jornada: trilha.m4a e um por mundo (abertura.m4a,
// sun.m4a, mars.m4a, fim.m4a...). Sem a voz, fica a trilha; sem a trilha, um vento e um acorde grave, feitos na hora pelo navegador. A passagem é um sopro
import { arquivo, existe } from './arquivo';

const caminho = (nome) => `/viagem/jornada/${nome.toLowerCase()}.m4a`, TRILHA = caminho('trilha');
const TONS = [55, 65.4, 73.4, 82.4, 61.7, 49, 55, 73.4, 87.3, 46.2, 58.3, 65.4, 55, 73.4]; // Hz, da abertura ao fim: notas da mesma escala, para uma passar bem para a outra
const VOLUME = 0.5, SOB_A_VOZ = 0.35; // o mestre, e quanto dele fica enquanto a voz lê
let ar = null, voz = null, ligado = false;

function montar() {
  const Contexto = window.AudioContext || window.webkitAudioContext;
  if (!Contexto) return null;
  const c = new Contexto(), mestre = c.createGain(), chiado = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), onda = chiado.getChannelData(0), ligar = (...nos) => nos.reduce((a, b) => { a.connect(b); return b; });
  let grave = 0;
  for (let n = 0; n < onda.length; n += 1) { grave = grave * 0.97 + (Math.random() * 2 - 1) * 0.03; onda[n] = grave * 6 * Math.min(1, n / 4000, (onda.length - n) / 4000); } // as pontas se apagam: a volta não estala
  mestre.gain.value = 0; mestre.connect(c.destination);
  if (existe(TRILHA)) {
    const musica = new Audio(arquivo(TRILHA)); musica.loop = true;
    ligar(c.createMediaElementSource(musica), mestre);
    return { c, mestre, chiado, ligar, musica };
  }
  const vento = c.createBufferSource(), filtro = c.createBiquadFilter(), forca = c.createGain();
  vento.buffer = chiado; vento.loop = true; filtro.type = 'bandpass'; filtro.Q.value = 0.5; forca.gain.value = 0.22;
  ligar(vento, filtro, forca, mestre); vento.start();
  const cordas = [[1, 0.10], [1.5, 0.05], [2, 0.035], [3, 0.012]].map(([vezes, volume]) => { const nota = c.createOscillator(), g = c.createGain(); g.gain.value = volume; ligar(nota, g, mestre); nota.start(); return { nota, vezes }; });
  return { c, mestre, chiado, ligar, filtro, cordas };
}
const volume = (quanto, pressa = 0.5) => ar?.mestre.gain.setTargetAtTime(quanto, ar.c.currentTime, pressa);
function calar() { if (!voz) return; voz.pause(); voz = null; volume(ligado ? VOLUME : 0); }

// onde: a posição na jornada, de 0 (abertura) a 13 (fim); chave: o nome do mundo
export function ligarAmbiente(sim, onde, chave) {
  ligado = sim; calar();
  if (!sim && !ar) return;
  ar ??= montar();
  if (!ar) return;
  if (sim) { ar.c.resume(); ar.musica?.play().catch(() => {}); afinar(onde); lerParada(chave); }
  volume(!sim ? 0 : voz ? VOLUME * SOB_A_VOZ : VOLUME, sim ? 0.8 : 0.15);
  if (!sim) setTimeout(() => { if (!ligado) { ar.musica?.pause(); ar.c.suspend(); } }, 900);
}
function afinar(onde) {
  if (!ar.cordas) return;
  const agora = ar.c.currentTime;
  ar.cordas.forEach(({ nota, vezes }) => nota.frequency.setTargetAtTime(TONS[onde] * vezes, agora, 0.5));
  ar.filtro.frequency.setTargetAtTime(TONS[onde] * 5, agora, 0.6);
}
// A passagem: a voz para no meio, se ainda falava, e o ar assobia
export function soprar(onde) {
  if (!ligado || !ar) return;
  calar();
  const { c, chiado, ligar, mestre } = ar, agora = c.currentTime, sopro = c.createBufferSource(), filtro = c.createBiquadFilter(), forca = c.createGain();
  sopro.buffer = chiado; filtro.type = 'bandpass'; filtro.Q.value = 0.8;
  filtro.frequency.setValueAtTime(180, agora); filtro.frequency.exponentialRampToValueAtTime(1500, agora + 0.6); filtro.frequency.exponentialRampToValueAtTime(260, agora + 1.5);
  forca.gain.setValueAtTime(0.0001, agora); forca.gain.exponentialRampToValueAtTime(0.9, agora + 0.55); forca.gain.exponentialRampToValueAtTime(0.0001, agora + 1.5);
  ligar(sopro, filtro, forca, mestre); sopro.start(agora, Math.random() * 2, 1.6);
  afinar(onde);
}
export function lerParada(chave) {
  calar();
  if (!ligado || !existe(caminho(chave))) return;
  const esta = new Audio(arquivo(caminho(chave))), acabou = () => { if (voz === esta) calar(); };
  voz = esta; volume(VOLUME * SOB_A_VOZ);
  esta.addEventListener('ended', acabou); esta.play().catch(acabou);
}
