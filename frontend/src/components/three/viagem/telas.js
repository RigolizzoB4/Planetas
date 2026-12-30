// As três telas da cabine, desenhadas em canvas: navegação (esquerda), operação (centro) e prazo (direita).
import * as THREE from 'three';
import { telaPintada } from '../texturasLeves';
import { CAPITULOS, INICIO, falaDe } from './capitulos';
import { palavra, DINHEIRO, TOQUE, VENCE, ATRASO, NOSSA, PASSA, E_MAIL } from './planos';

const { smoothstep, lerp, clamp } = THREE.MathUtils;

const AREIA = '#EDEDEA', SAFFRON = '#F3AE3E', FUNDO = '#0A0D12';
const VERMELHO = '#FF4A33', APAGADO = '#2C323B', JA_FEITO = '#7A6030'; // nas barras de andamento: o que falta e o que já passou
const FONTE = "'Space Grotesk', Arial, sans-serif", GRANDE = { peso: 700, fonte: "'Exo 2', Arial, sans-serif" };
const ETAPAS = Array.from({ length: 15 }, (_, n) => `G${n}`);
const etapasDe = (gates) => [...new Set(gates.flatMap((g) => g.split('-')).map((g) => g.split('.')[0]))]; // os comitês (G3.5) contam junto com a G3
const ORBITAS = { Mercury: 1, Venus: 2, Earth: 3, Mars: 4, Jupiter: 5, Saturn: 6, Uranus: 7, Neptune: 8, Pluto: 9 }, PERTO_DE = { Moon: 'Earth', Titan: 'Saturn' }; // no mapa, a lua acende o planeta dela
const DISTANCIAS = [0, 20, 28, 36, 48, 84, 116, 148, 180, 200]; // do Sol a cada órbita, na cena

export const telaPequena = () => typeof window !== 'undefined' && window.innerWidth * (window.devicePixelRatio || 1) < 1300;

// nitidez: pontos de textura por unidade do desenho
function criar(w, h, nitidez) {
  const canvas = document.createElement('canvas');
  canvas.width = w * nitidez; canvas.height = h * nitidez;
  canvas.getContext('2d').setTransform(nitidez, 0, 0, nitidez * 0.95, 0, nitidez * 11); // a moldura cobre um pouco em cima e embaixo: o desenho fica para dentro, com respiro
  const textura = telaPintada(canvas);
  textura.anisotropy = 16;
  return { ctx: canvas.getContext('2d'), textura, w, h };
}

const texto = (ctx, t, x, y, tam, cor, { peso = 500, fonte = FONTE, alinha = 'left' } = {}) => {
  ctx.font = `${peso} ${tam}px ${fonte}`; ctx.fillStyle = cor; ctx.textAlign = alinha;
  ctx.fillText(t, x, y);
};
// O maior tamanho, até tam, em que todas estas palavras cabem na largura: as de uma lista ficam iguais, e nenhuma é espremida
function queCabe(ctx, palavras, largura, tam, { peso = 500, fonte = FONTE } = {}) {
  ctx.font = `${peso} ${tam}px ${fonte}`;
  return Math.min(tam, (tam * largura) / Math.max(...palavras.map((p) => ctx.measureText(p).width)));
}

const MARGEM = 56;
function fundo({ ctx, w, h }, nome, menor) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = FUNDO; ctx.fillRect(0, -20, w, h + 50); // a folha inteira, também o respiro
  const x = menor ? MARGEM : 26; // a do prazo é vista de lado: rente à beira, a moldura comia a primeira letra
  texto(ctx, nome, x, menor ? 46 : 58, queCabe(ctx, [nome], w - 2 * x, menor ? 50 : 66, { peso: 600 }), AREIA, { peso: 600 });
  ctx.fillStyle = '#2A2F37'; ctx.fillRect(26, menor ? 62 : 78, w - 52, 3);
}

// O prazo que corre: até a matéria-prima ser paga, os dias que faltam; depois, os noventa do comprador. Os dias são da história: quinze, na
// visita; na segunda do Comitê, quatro; e, quando a Dora os conta, três, dois e um
const SEMANA = ['S', 'T', 'Q', 'Q', 'S'], SEXTA = 4;
const VIRAM = [INICIO.mercado, palavra('contrato', 0, 'três'), palavra('notas', 0, 'dois'), palavra('mesa', 0, 'um')];
// O Sino do FX: surge na tela quando a voz o apresenta, no Monitoramento, e toca, vermelho, quando uma venda atrasa -> { toca, desde: há quantos segundos está na tela,
// pende: quanto ele está fora do prumo, em radianos: bate e vai parando; no alarme, bate de novo a cada meio segundo, como o som }, ou null
const SURGE = palavra('monitoramento', 1, 'Sino') - 0.4, DORME = falaDe('atraso', 0).t - 0.3, TOCA = ATRASO - 0.25, CALA = NOSSA + 0.4;
export function sinoEm(t) {
  const toca = t >= TOCA && t < CALA; if (!toca && (t < SURGE || t >= DORME)) return null;
  const s = t - (toca ? ATRASO - 0.05 : SURGE + 0.4), bateu = toca ? s % 0.52 : s;
  return { toca, desde: t - (toca ? TOCA : SURGE), pende: s < 0 ? 0 : 0.34 * Math.cos(bateu * 17) * Math.exp(-bateu * (toca ? 1.6 : 2.4)) };
}

export function prazoEm(t, i) {
  const { corpo } = CAPITULOS[i];
  if (t < TOQUE) {
    const nome = 'Matéria-prima na sexta', dia = VIRAM.filter((quando) => t >= quando).length - 1;
    if (dia < 0) return { nome: 'Matéria-prima', antes: 'faltam', grande: '15 dias', andou: 0 };
    if (t > DINHEIRO - 1) return { nome, antes: 'é', grande: 'hoje', dia: SEXTA };
    const faltam = SEXTA - dia;
    return { nome, antes: faltam > 1 ? 'faltam' : 'falta', grande: `${faltam} dia${faltam > 1 ? 's' : ''}`, dia };
  }
  if (t >= PASSA) return { nome: '90 dias para pagar', antes: 'dia 92', grande: 'pago', andou: 1 };
  if (t >= ATRASO) return { nome: '90 dias para pagar', antes: 'atrasou: hoje é o', grande: t >= falaDe('ri', 0).t ? 'dia 92' : 'dia 91', andou: 1, atrasou: true };
  // O dinheiro sai no dia quinze; em Saturno, a ligação; e no Monitoramento os dias passam diante dos olhos
  const dia = corpo === 'Uranus' ? Math.round(lerp(24, 90, clamp((t - INICIO.monitoramento) / (VENCE - INICIO.monitoramento), 0, 1))) : { Saturn: 20 }[corpo] || 15;
  return { nome: '90 dias para pagar', antes: 'hoje é o', grande: `dia ${dia}`, andou: dia / 90 };
}

export function criarTelas() {
  const nitidez = telaPequena() ? 1.4 : 1.6;
  const E = criar(640, 420, nitidez), C = criar(960, 480, telaPequena() ? 1.4 : 2); // a do meio é a que se lê: mais nítida
  const D = criar(712, 420, nitidez); // a do prazo é 11% mais larga

  function navegacao(t, i, corpo, nave, soSinais) {
    fundo(E, soSinais ? '' : 'Navegação');
    const { ctx } = E, cx = 320, cy = 246, achata = 0.62, passo = 23.5, VOLTA = 7; // um pouco mais que 2π: fecha o círculo
    const ponto = (a, r) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r * achata];
    const raioDe = (orbita) => 22 + orbita * passo;
    const bola = (x, y, raio) => { ctx.beginPath(); ctx.arc(x, y, raio, 0, VOLTA); };
    ctx.lineWidth = 2; ctx.strokeStyle = '#3A424E';
    Object.values(ORBITAS).forEach((n) => { ctx.beginPath(); ctx.ellipse(cx, cy, raioDe(n), raioDe(n) * achata, 0, 0, VOLTA); ctx.stroke(); });
    ctx.fillStyle = SAFFRON; bola(cx, cy, 17); ctx.fill();
    const destino = PERTO_DE[CAPITULOS[i].corpo] || CAPITULOS[i].corpo;
    Object.entries(ORBITAS).forEach(([chave, n]) => {
      const { centro } = corpo(chave), [x, y] = ponto(Math.atan2(centro.z, centro.x), raioDe(n)), alvo = chave === destino;
      ctx.fillStyle = alvo ? SAFFRON : '#C9C8C2'; bola(x, y, alvo ? 13 : 8); ctx.fill();
      if (!alvo) return;
      const onda = (t * 0.7) % 1; // em volta do destino, um anel que abre e some
      ctx.strokeStyle = SAFFRON; ctx.globalAlpha = 1 - onda; ctx.lineWidth = 5;
      bola(x, y, 14 + onda * 34); ctx.stroke();
      ctx.globalAlpha = 1;
    });
    // a nave: distância real passada para a escala do mapa, em que as órbitas têm o mesmo espaço entre si
    const d = Math.hypot(nave.x, nave.z);
    let proxima = 1;
    while (proxima < 9 && DISTANCIAS[proxima] < d) proxima += 1;
    const n = proxima - 1 + Math.min((d - DISTANCIAS[proxima - 1]) / (DISTANCIAS[proxima] - DISTANCIAS[proxima - 1]), 1.1);
    const [x, y] = ponto(Math.atan2(nave.z, nave.x), n * passo + 22 * Math.min(n, 1));
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); // um losango branco
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(-10, -10, 20, 20);
    ctx.strokeStyle = FUNDO; ctx.lineWidth = 3; ctx.strokeRect(-10, -10, 20, 20);
    ctx.restore();
    E.textura.needsUpdate = true;
  }

  // O que a Dora vai contando acende aqui, linha a linha, na hora em que ela diz
  const ITENS = CAPITULOS.map(({ id, itens = [] }) => itens.map(([nome, n, trecho, seForPreciso]) => ({ nome, seForPreciso, quando: palavra(id, n, trecho) })));
  // O desenho da tela do meio entra logo depois da virada do capítulo
  const entrada = (t, i) => smoothstep(t - CAPITULOS[i].inicio, 0.3, 0.9);
  function tituloDaOperacao(etapas) {
    const ultima = etapas[etapas.length - 1];
    if (!etapas.length) return 'Aurora 7';
    if (etapas.length === 1) return `Esteira de crédito · ${ultima}`;
    return `Esteira de crédito · ${etapas[0]} ${etapas.length === 2 ? 'e' : 'a'} ${ultima}`;
  }
  // O e-mail que enganou a fábrica, enquanto a voz o conta. Quando ela diz quem o mandou, o remetente fica vermelho
  const SAI = falaDe('mesa', 1).frases[1].t, GOLPE = palavra('mesa', 1, 'enganada'), noEmail = (t) => t >= E_MAIL && t < SAI, falso = (t) => smoothstep(t, GOLPE, GOLPE + 0.35);
  function email(t) {
    const { ctx, w } = C, k = falso(t);
    fundo(C, 'E-mail recebido pela fábrica');
    [['De', 'Financeiro do comprador', 150], ['Assunto', 'Pedido de R$ 100 mil', 214]].forEach(([rotulo, valor, y], n) => {
      texto(ctx, rotulo, 40, y, 38, '#8D939C'); texto(ctx, valor, 210, y, queCabe(ctx, [valor], w - 250, 50, { peso: 600 }), n || !k ? AREIA : VERMELHO, { peso: 600 });
      if (!n && k) { ctx.fillStyle = VERMELHO; ctx.fillRect(210, y - 18, 590 * k, 5); }
    });
    texto(ctx, 'Está aprovado. Pode emitir a nota.', 40, 306, 48, k ? '#8D939C' : AREIA);
    ctx.globalAlpha = k; ctx.strokeStyle = VERMELHO; ctx.lineWidth = 6; ctx.strokeRect(43, 346, 620, 96);
    texto(ctx, 'Remetente falso', 72, 416, 66, VERMELHO, GRANDE); ctx.globalAlpha = 1;
    C.textura.needsUpdate = true;
  }
  function sino(t) {
    const { ctx, w } = C, { toca, desde, pende } = sinoEm(t), cor = toca ? VERMELHO : SAFFRON, forca = Math.min(Math.abs(pende) * 4, 1);
    fundo(C, 'FX · Sino');
    ctx.globalAlpha = smoothstep(desde, 0.05, 0.35);
    ctx.save(); ctx.translate(206, 142); ctx.rotate(pende); ctx.fillStyle = cor;
    ctx.beginPath(); ctx.arc(0, -10, 15, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(-pende * 90, 222, 22, 0, 7); ctx.fill(); // o badalo
    ctx.beginPath(); ctx.moveTo(-104, 200); ctx.bezierCurveTo(-74, 172, -78, 128, -72, 84); ctx.bezierCurveTo(-64, 24, -34, 0, 0, 0); ctx.bezierCurveTo(34, 0, 64, 24, 72, 84); ctx.bezierCurveTo(78, 128, 74, 172, 104, 200); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = cor; ctx.lineWidth = 8; ctx.lineCap = 'round'; // o som que ele espalha
    [1, 2].forEach((n) => { ctx.globalAlpha = forca / n; [0, Math.PI].forEach((lado) => { ctx.beginPath(); ctx.arc(206, 250, 118 + 34 * n, lado - 0.55, lado + 0.55); ctx.stroke(); }); });
    ctx.globalAlpha = smoothstep(desde, 0.15, 0.5);
    const [diz, conta] = toca ? ['Uma venda atrasou', 'Venceu no dia noventa'] : ['De vigia', 'Toca quando algo atrasa'];
    texto(ctx, diz, 430, 246, queCabe(ctx, [diz], w - 470, 96, GRANDE), toca ? VERMELHO : AREIA, GRANDE); texto(ctx, conta, 430, 326, queCabe(ctx, [conta], w - 470, 56), '#C9C8C2');
    ctx.globalAlpha = 1; C.textura.needsUpdate = true;
  }
  function operacao(t, i) {
    if (noEmail(t)) { email(t); return; }
    if (sinoEm(t)) { sino(t); return; }
    const capitulo = CAPITULOS[i], { ctx, w } = C, etapas = etapasDe(capitulo.gates), itens = ITENS[i];
    fundo(C, tituloDaOperacao(etapas));
    ctx.globalAlpha = entrada(t, i);
    if (!itens.length) {
      texto(ctx, capitulo.area, 40, 226, queCabe(ctx, [capitulo.area], w - 80, 124, GRANDE), AREIA, GRANDE);
      texto(ctx, capitulo.titulo, 40, 318, queCabe(ctx, [capitulo.titulo], w - 80, 66), SAFFRON);
    } else {
      texto(ctx, capitulo.area, 40, 178, queCabe(ctx, [capitulo.area], w - 80, 88, GRANDE), AREIA, GRANDE);
      const colunas = itens.length > 3 ? 2 : 1, linhas = Math.ceil(itens.length / colunas), passo = linhas > 3 ? 58 : 68;
      const letra = queCabe(ctx, itens.map(({ nome }) => nome), w / colunas - 116, 50);
      itens.forEach(({ nome, quando, seForPreciso }, n) => {
        const x = 40 + Math.floor(n / linhas) * 452, y = 262 + (n % linhas) * passo;
        const acende = smoothstep(t, quando, quando + 0.25), aceso = acende > 0.5;
        const clarao = acende * Math.exp(-Math.max(t - quando - 0.2, 0) * 3); // a linha pisca quando a Dora a diz
        if (clarao > 0.02) { ctx.fillStyle = `rgba(243,174,62,${0.26 * clarao})`; ctx.fillRect(x - 12, y - 48, w / colunas - 46, 62); }
        ctx.fillStyle = aceso && !seForPreciso ? SAFFRON : APAGADO;
        ctx.fillRect(x, y - 32, 32, 32);
        if (aceso && seForPreciso) { ctx.strokeStyle = SAFFRON; ctx.lineWidth = 4; ctx.strokeRect(x + 2, y - 30, 28, 28); } // a vez dela pode não chegar: sem o visto
        else if (aceso) { // o visto dentro do quadradinho
          ctx.strokeStyle = FUNDO; ctx.lineWidth = 6;
          ctx.beginPath(); ctx.moveTo(x + 7, y - 16); ctx.lineTo(x + 14, y - 8); ctx.lineTo(x + 26, y - 24); ctx.stroke();
        }
        if (aceso || capitulo.corpo !== 'Mars') texto(ctx, nome, x + 50, y, letra, aceso ? AREIA : '#7D838C'); // em Marte, a tela não conta antes da hora quem ligou nem o que o comprador vai dizer
      });
      if (capitulo.id === 'credito') [0, 1, 2].forEach((k) => { // ninguém decide sozinho: três, no mínimo, e um acende depois do outro
        ctx.fillStyle = t > itens[1].quando + 0.35 * (k + 1) ? SAFFRON : APAGADO; ctx.beginPath(); ctx.arc(112 + k * 58, 396, 20, 0, 7); ctx.fill();
      });
    }
    if (etapas.length) {
      // A régua das quinze etapas: as deste capítulo, as que já passaram e as que faltam
      const lado = (w - 80 - (ETAPAS.length - 1) * 6) / ETAPAS.length, feitas = etapasDe(CAPITULOS.slice(0, i).flatMap((c) => c.gates));
      ETAPAS.forEach((etapa, n) => {
        if (etapas.includes(etapa)) ctx.fillStyle = SAFFRON;
        else ctx.fillStyle = feitas.includes(etapa) ? JA_FEITO : '#232830';
        ctx.fillRect(40 + n * (lado + 6), 450, lado, 14);
      });
    }
    ctx.globalAlpha = 1;
    C.textura.needsUpdate = true;
  }
  // Tudo o que muda a tela, em poucas partes: ela só é refeita quando uma delas muda, e saltar no tempo não a deixa pela metade
  const estadoDaOperacao = (t, i) => {
    if (noEmail(t)) return `e-mail ${Math.round(falso(t) * 10)}`;
    const doSino = sinoEm(t); if (doSino) return `sino ${Math.round(Math.min(doSino.desde, 0.5) * 12)} ${Math.round(doSino.pende * 40)}`;
    const linhas = ITENS[i].map(({ quando }) => (t < quando ? 0 : Math.min(Math.round((t - quando) * 12), 14)));
    return `${i} ${Math.round(entrada(t, i) * 8)} ${linhas.join()}`;
  };

  function prazo({ nome, antes, grande, dia, andou, atrasou }, soSinais) {
    fundo(D, soSinais ? '' : 'Prazo', true);
    const { ctx } = D;
    if (!soSinais) {
      texto(ctx, nome, MARGEM, 130, 56, '#D6D5CF');
      texto(ctx, antes, MARGEM, 196, 48, atrasou ? VERMELHO : '#BEBEBB');
      texto(ctx, grande, MARGEM, 306, 118, atrasou ? VERMELHO : SAFFRON, GRANDE);
    }
    const y = soSinais ? 190 : 340;
    if (dia === undefined) { // noventa dias, numa barra só
      ctx.fillStyle = APAGADO; ctx.fillRect(MARGEM, y + 10, 600, 26);
      ctx.fillStyle = atrasou ? VERMELHO : SAFFRON; ctx.fillRect(MARGEM, y + 10, 600 * andou, 26);
    } else SEMANA.forEach((letra, n) => { // a semana, com a sexta marcada
      const x = MARGEM + n * 92, hoje = n === dia;
      if (hoje) ctx.fillStyle = SAFFRON;
      else ctx.fillStyle = n < dia ? JA_FEITO : APAGADO;
      ctx.fillRect(x, y, 80, 52);
      if (n === 4 && !hoje) { ctx.strokeStyle = SAFFRON; ctx.lineWidth = 4; ctx.strokeRect(x + 2, y + 2, 76, 48); }
      texto(ctx, letra, x + 40, y + 39, 38, hoje ? FUNDO : '#D6D5CF', { alinha: 'center', peso: 600 });
    });
    D.textura.needsUpdate = true;
  }

  let operacaoDe = null, prazoDe = null;
  return {
    texturas: { Tela_E: E.textura, Tela_C: C.textura, Tela_D: D.textura },
    // Cada tela só é redesenhada quando muda: o mapa sempre, a do meio quando uma linha acende, o prazo quando o dia vira.
    // soSinais: no celular em pé as laterais aparecem cortadas, então ficam sem texto
    // relogio: a hora da voz, que com movimento reduzido não é a da imagem. As linhas acendem com ela
    desenhar(t, relogio, i, corpo, nave, soSinais) {
      navegacao(t, i, corpo, nave, soSinais);
      const estado = estadoDaOperacao(relogio, i);
      if (operacaoDe !== estado) { operacao(relogio, i); operacaoDe = estado; }
      const dia = prazoEm(t, i), qual = `${dia.antes}${dia.grande}${soSinais}`;
      if (prazoDe !== qual) { prazo(dia, soSinais); prazoDe = qual; }
    },
    descartar() { [E, C, D].forEach(({ textura }) => textura.dispose()); }
  };
}
