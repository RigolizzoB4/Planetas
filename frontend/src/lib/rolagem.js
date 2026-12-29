// Onde a pessoa está na jornada: −1 é a abertura, 0 a 11 são os mundos, 12 é o fim. A roda, o dedo, as teclas e o índice pedem um destino; a passagem até ele dura pouco
// mais de um segundo e nunca para no meio. Quem a desenha são a cena (three/jornada.js) e a página (ui/Jornada.jsx)
import textos from '../components/three/viagem/jornada.json';
import { semAnimacao } from './tela';

export const ABERTURA = -1, FIM = textos.paradas.length;
const CHAVES = ['Abertura', ...textos.paradas.map(({ corpo }) => corpo), 'Fim'];
export const chaveEm = (n) => CHAVES[n - ABERTURA]; // o mundo de cada posição
export const TROCA = 0.42; // o ponto da passagem, de 0 a 1, em que um mundo dá lugar ao outro, com a tela coberta
const DURA = 1.4; // segundos de uma passagem
const CEDE = 0.14; // quanto a passagem chega a andar com a pessoa ainda só puxando
const ESPERA = 0.12, VOLTA = 7; // sem decidir, em 0,12 s o mundo puxado começa a voltar ao lugar, nesta pressa

export function criarRolagem() {
  // de e para: as duas pontas da passagem, iguais quando ninguém anda; u: quanto dela já passou. x e y: o mouse, de −1 a 1. giro e subida: o que a mão pediu ao planeta
  const r = { de: ABERTURA, para: ABERTURA, u: 0, indo: false, x: 0, y: 0, giro: 0, subida: 0 };
  let fila = null, puxada = 0, parada = 0, naMao = false;
  const existe = (n) => n >= ABERTURA && n <= FIM;
  const largar = () => { puxada = 0; naMao = false; r.para = r.de; r.u = 0; };
  function ir(n) {
    if (!existe(n)) return false;
    if (r.indo) { fila = n === r.para ? null : n; return true; } // quem tem pressa não perde o pedido: ele sai assim que esta passagem acaba
    if (n === r.de) { largar(); return false; }
    if (n !== r.para) r.u = 0; // puxado para o mesmo lado, segue de onde a mão o deixou
    r.para = n; r.indo = true; puxada = 0; naMao = false;
    return true;
  }
  function puxarAte(q) {
    if (r.indo) return;
    const n = r.de + Math.sign(q);
    if (!q || !existe(n)) { puxada = 0; r.para = r.de; r.u = 0; return; }
    puxada = Math.min(Math.max(q, -1), 1); parada = 0; r.para = n; r.u = Math.abs(puxada) * CEDE;
  }
  return {
    r, ir,
    passo(sentido) { return ir((r.indo ? fila ?? r.para : r.de) + sentido); },
    // A roda soma empurrões; em 1, está decidido
    puxar(q) { puxarAte(puxada + q); if (Math.abs(puxada) === 1) ir(r.para); },
    // O dedo leva o mundo junto; ao soltar, ele segue ou volta
    segurar(q) { naMao = true; puxarAte(q); },
    soltar(decidiu) { naMao = false; if (decidiu && r.para !== r.de) ir(r.para); },
    andar(dt) {
      if (process.env.REACT_APP_AJUSTE && r.presa) return; // para fotografar o meio de uma passagem
      if (r.indo) {
        r.u = semAnimacao() ? 1 : Math.min(r.u + (dt / DURA) * (fila === null ? 1 : 1.8), 1);
        if (r.u < 1) return;
        r.de = r.para; r.u = 0; r.indo = false;
        if (fila !== null) { const n = fila; fila = null; ir(n); }
      } else if (puxada && !naMao) {
        parada += dt;
        if (parada < ESPERA) return;
        puxada *= Math.exp(-VOLTA * dt);
        if (Math.abs(puxada) < 0.02) largar(); else r.u = Math.abs(puxada) * CEDE;
      }
    },
    // Sem passagem: a volta de um filme, de uma lição ou da exploração
    pousar(n) { fila = null; r.indo = false; r.de = n; largar(); }
  };
}

export const rolagem = criarRolagem();
if (process.env.REACT_APP_AJUSTE) window.__rolagem = rolagem;
