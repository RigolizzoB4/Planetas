// As três telas da cabine, desenhadas em canvas: navegação (esquerda), operação (centro) e prazo (direita).
import * as THREE from 'three';
import { CAPITULOS } from './capitulos';
import { palavra, planoEm, DINHEIRO, TOQUE, VENCE, ATRASO, PASSA } from './planos';

const { smoothstep, smootherstep, lerp, clamp } = THREE.MathUtils;

const AREIA = '#EDEDEA', SAFFRON = '#F3AE3E', FUNDO = '#0A0D12';
const VERMELHO = '#FF4A33', APAGADO = '#2C323B', JA_FEITO = '#7A6030'; // nas barras de andamento: o que falta e o que já passou
const FONTE = "'Space Grotesk', Arial, sans-serif", GRANDE = { peso: 700, fonte: "'Exo 2', Arial, sans-serif" };
const ETAPAS = Array.from({ length: 15 }, (_, n) => `G${n}`);
const etapasDe = (gates) => [...new Set(gates.flatMap((g) => g.split('-')).map((g) => g.split('.')[0]))]; // os comitês (G3.5) contam junto com a G3
const ORBITAS = { Mercury: 1, Venus: 2, Earth: 3, Mars: 4, Jupiter: 5, Saturn: 6, Uranus: 7, Neptune: 8, Pluto: 9 };
const DISTANCIAS = [0, 20, 28, 36, 48, 84, 116, 148, 180, 200]; // do Sol a cada órbita, na cena

export const telaPequena = () => typeof window !== 'undefined' && window.innerWidth * (window.devicePixelRatio || 1) < 1300;

// nitidez: pontos de textura por unidade do desenho
function criar(w, h, nitidez) {
  const canvas = document.createElement('canvas');
  canvas.width = w * nitidez; canvas.height = h * nitidez;
  canvas.getContext('2d').scale(nitidez, nitidez);
  const textura = new THREE.CanvasTexture(canvas);
  textura.colorSpace = THREE.SRGBColorSpace;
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
  ctx.fillStyle = FUNDO; ctx.fillRect(0, 0, w, h);
  const x = menor ? MARGEM : 26; // a do prazo é vista de lado: rente à beira, a moldura comia a primeira letra
  texto(ctx, nome, x, menor ? 46 : 58, queCabe(ctx, [nome], w - 2 * x, menor ? 50 : 66, { peso: 600 }), AREIA, { peso: 600 });
  ctx.fillStyle = '#2A2F37'; ctx.fillRect(26, menor ? 62 : 78, w - 52, 3);
}

// O prazo que corre: até os salários saírem, os dias que faltam para sexta; depois, os noventa do comprador. Os dias são da história e viram
// quando a Dora os conta: "faltam três dias" e, depois da nota fria, "custou" e "dois dias"
const SEMANA = ['S', 'T', 'Q', 'Q', 'S'], VIRAM = [palavra('comercial', 2, 'três'), palavra('checagem', 4, 'custou'), palavra('checagem', 4, 'dias')];
export function prazoEm(t, i) {
  const { id, inicio } = CAPITULOS[i], SEXTA = 4;
  if (t < TOQUE) {
    const dia = t > DINHEIRO - 1 ? SEXTA : VIRAM.filter((quando) => t >= quando).length, faltam = SEXTA - dia, nome = 'Salários na sexta';
    if (!faltam) return { nome, antes: 'é', grande: 'hoje', dia };
    return { nome, antes: faltam > 1 ? 'faltam' : 'falta', grande: `${faltam} dia${faltam > 1 ? 's' : ''}`, dia };
  }
  if (t >= PASSA) return { nome: '90 dias para pagar', antes: 'dia 92', grande: 'pago', andou: 1 };
  if (t >= ATRASO) return { nome: '90 dias para pagar', antes: 'atrasou: hoje é o', grande: id === 'monitoramento' ? 'dia 91' : 'dia 92', andou: 1, atrasou: true };
  // No Monitoramento os dias passam diante dos olhos
  const dia = id === 'monitoramento' ? Math.round(lerp(12, 90, clamp((t - inicio) / (VENCE - inicio), 0, 1))) : 1;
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
    const destino = CAPITULOS[i].corpo;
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

  // Dois desenhos: o que a Dora explica e lá fora não se vê
  const FABRICA_X = 150, B4_X = 480, FUNDO_X = 810, MEIO = 224;
  const luzinha = (ctx, x, y, raio, cor) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, raio);
    g.addColorStop(0, `rgb(${cor})`); g.addColorStop(0.3, `rgb(${cor})`); g.addColorStop(1, `rgba(${cor},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, raio, 0, 7); ctx.fill();
  };
  const VENDA = '246,246,242', OURO = '255,190,84'; // branca, a venda a receber; dourado, o dinheiro (DINHEIRO, aqui, é o instante da fala)
  const passo = (t, de, dura) => clamp((t - de) / dura, 0, 1);
  const porFora = (u) => [lerp(FUNDO_X - 82, FABRICA_X + 88, u), MEIO + 30 + 60 * Math.sin(Math.PI * u) ** 0.8]; // o caminho do dinheiro, do fundo (0) à fábrica (1)
  const DESENHOS = {
    // "O Grupo B4 liga a fábrica ao fundo": a venda passa pelo Grupo B4; o dinheiro vai do fundo direto para a fábrica, por fora dele
    liga(ctx, t) {
      const doFundo = palavra('mesa', 0, 'um fundo'), investem = palavra('mesa', 0, 'que reúne'), doB4 = palavra('mesa', 1, 'O Grupo B4');
      const une = smootherstep(t, doB4, doB4 + 0.6), temFundo = smoothstep(t, doFundo - 0.1, doFundo + 0.3), temB4 = smoothstep(t, doB4 - 0.1, doB4 + 0.3);
      ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = 6;
      if (une) {
        ctx.strokeStyle = `rgba(${VENDA},0.5)`; ctx.beginPath(); // sai do Grupo B4 e chega aos dois lados
        [[-74, FABRICA_X + 88], [74, FUNDO_X - 82]].forEach(([sai, chega]) => { ctx.moveTo(B4_X + sai, MEIO - 14); ctx.lineTo(lerp(B4_X + sai, chega, une), MEIO - 14); });
        ctx.stroke();
        ctx.strokeStyle = `rgba(${OURO},0.55)`; ctx.beginPath(); ctx.moveTo(...porFora(0));
        for (let n = 1; n <= 40; n++) ctx.lineTo(...porFora((n / 40) * une));
        ctx.stroke();
      }
      // A fábrica: três dentes no telhado e três janelas
      ctx.fillStyle = AREIA; ctx.beginPath(); ctx.moveTo(FABRICA_X - 66, MEIO + 56);
      [0, 1, 2].forEach((n) => { ctx.lineTo(FABRICA_X - 66 + n * 44, MEIO - 56); ctx.lineTo(FABRICA_X - 22 + n * 44, MEIO - 14); });
      ctx.lineTo(FABRICA_X + 66, MEIO + 56); ctx.closePath(); ctx.fill();
      ctx.fillStyle = FUNDO; [-1, 0, 1].forEach((n) => ctx.fillRect(FABRICA_X - 11 + n * 40, MEIO + 10, 22, 22));
      // O fundo: uma pilha de moedas, que cresce com o que os investidores põem nela
      const cheia = 1 + 3 * passo(t, investem, 1.6);
      ctx.globalAlpha *= temFundo;
      for (let n = 0; n < Math.ceil(cheia); n++) {
        const y = MEIO + 42 - n * 26 - 30 * (1 - Math.min(cheia - n, 1)); // a moeda nova cai de um palmo acima
        [[y + 13, '#A9721B'], [y, SAFFRON]].forEach(([em, cor]) => { ctx.fillStyle = cor; ctx.beginPath(); ctx.ellipse(FUNDO_X, em, 62, 17, 0, 0, 7); ctx.fill(); });
      }
      for (let n = 0; n < 6; n++) { // vêm de vários lados, uma atrás da outra
        const u = passo(t, investem + n * 0.2, 0.75), a = -2.5 + n * 0.42;
        if (u > 0 && u < 1) luzinha(ctx, FUNDO_X + Math.cos(a) * 150 * (1 - u), MEIO - 20 + Math.sin(a) * 118 * (1 - u), 17, OURO);
      }
      ctx.restore(); ctx.save();
      // O Grupo B4, no meio: o que liga os dois
      ctx.globalAlpha *= temB4;
      ctx.lineWidth = 9; ctx.strokeStyle = SAFFRON; ctx.beginPath(); ctx.arc(B4_X, MEIO, 62, 0, 7); ctx.stroke();
      ctx.lineWidth = 7; ctx.lineCap = ctx.lineJoin = 'round';
      [[-16, 1, AREIA], [16, -1, SAFFRON]].forEach(([dy, para, cor]) => {
        ctx.strokeStyle = cor; ctx.beginPath(); ctx.moveTo(B4_X - 28 * para, MEIO + dy); ctx.lineTo(B4_X + 28 * para, MEIO + dy);
        ctx.moveTo(B4_X + 14 * para, MEIO + dy - 12); ctx.lineTo(B4_X + 28 * para, MEIO + dy); ctx.lineTo(B4_X + 14 * para, MEIO + dy + 12); ctx.stroke();
      });
      ctx.restore();
      const vai = passo(t, doB4 + 0.65, 0.85), volta = passo(t, doB4 + 1.45, 0.85), x = lerp(FABRICA_X + 88, FUNDO_X - 82, smoothstep(vai, 0, 1));
      if (vai > 0 && vai < 1 && Math.abs(x - B4_X) > 74) luzinha(ctx, x, MEIO - 14, 26, VENDA);
      if (volta > 0 && volta < 1) luzinha(ctx, ...porFora(smoothstep(volta, 0, 1)), 26, OURO);
      [['Fábrica', FABRICA_X, 1, AREIA], ['Grupo B4', B4_X, temB4, SAFFRON], ['Fundo', FUNDO_X, temFundo, AREIA]].forEach(([nome, x, some, cor]) => {
        ctx.save(); ctx.globalAlpha *= some; texto(ctx, nome, x, 372, 54, cor, { alinha: 'center', peso: 600 });
        if (x === FUNDO_X) texto(ctx, 'FIDC', x, 420, 40, '#A6A9AE', { alinha: 'center' }); // a sigla fica na tela; a Dora diz "um fundo que reúne investidores"
        ctx.restore();
      });
    },
    // "A diferença cobre custos e perdas": o que o fundo pagou, o que recebeu quando o comprador pagou, e o que sobra
    ganho(ctx, t) {
      const { de } = planoEm(t), sobra = palavra('ri', 3, 'diferença') - 0.1, x = 40, cheia = 880, paga = 0.94 * cheia; // a proporção é só um desenho
      const barra = (y, largura, cor) => { ctx.fillStyle = cor; ctx.fillRect(x, y, largura, 58); };
      texto(ctx, 'O fundo pagou', x, 134, 48, AREIA);
      barra(150, paga * smootherstep(t, de + 0.05, de + 0.45), '#B97F28');
      texto(ctx, 'No dia 92, ele recebeu', x, 266, 48, AREIA); texto(ctx, 'exemplo, fora de escala', x, 402, 38, '#8B8F96');
      barra(282, cheia * smootherstep(t, de + 0.35, de + 0.85), '#B97F28');
      const u = smoothstep(t, sobra, sobra + 0.25);
      if (!u) return;
      const pisca = 1 + 0.6 * Math.exp(-Math.max(t - sobra - 0.2, 0) * 4);
      ctx.fillStyle = `rgba(255,${Math.round(196 + 40 * (pisca - 1))},${Math.round(92 + 110 * (pisca - 1))},${u})`; ctx.fillRect(x + paga, 282, cheia - paga, 58);
      ctx.strokeStyle = `rgba(243,174,62,${u})`; ctx.lineWidth = 4; ctx.setLineDash([10, 9]);
      ctx.beginPath(); ctx.moveTo(x + paga, 140); ctx.lineTo(x + paga, 352); ctx.stroke(); ctx.setLineDash([]);
      ctx.save(); ctx.globalAlpha *= u; texto(ctx, 'diferença', x + cheia, 404, 52, SAFFRON, { alinha: 'right', peso: 700 }); ctx.restore();
    }
  };

  // O que a Dora vai contando acende aqui, linha a linha, na hora em que ela diz
  const ITENS = CAPITULOS.map(({ id, itens = [] }) => itens.map(([nome, n, trecho, seForPreciso]) => ({ nome, seForPreciso, quando: palavra(id, n, trecho) })));
  const NOME_DO_NEGOCIO = palavra('mesa', 4, 'antecipação') - 0.1; // "isso se chama"
  // O desenho da tela do meio entra logo depois da virada do capítulo
  const entrada = (t, i) => smoothstep(t - CAPITULOS[i].inicio, 0.3, 0.9);
  function tituloDaOperacao(capitulo, etapas, t) {
    if (capitulo.id === 'mesa' && t > NOME_DO_NEGOCIO) return 'Antecipação de recebíveis';
    const ultima = etapas[etapas.length - 1];
    if (capitulo.id === 'fx') return 'Sistema central';
    if (!etapas.length) return 'Aurora 7';
    if (etapas.length === 1) return `Esteira de crédito · ${ultima}`;
    return `Esteira de crédito · ${etapas[0]} ${etapas.length === 2 ? 'e' : 'a'} ${ultima}`;
  }
  function operacao(t, i, desenho) {
    const capitulo = CAPITULOS[i], { ctx, w } = C, etapas = etapasDe(capitulo.gates), itens = ITENS[i];
    fundo(C, tituloDaOperacao(capitulo, etapas, t));
    ctx.globalAlpha = entrada(t, i);
    if (desenho) DESENHOS[desenho](ctx, t);
    else if (capitulo.id === 'academia') {
      texto(ctx, 'Academia B4', 40, 196, 104, AREIA, GRANDE);
      [['7', 'cursos', 40], ['55', 'módulos', 400]].forEach(([n, nome, x]) => {
        texto(ctx, n, x, 390, 150, SAFFRON, GRANDE);
        texto(ctx, nome, x + (n.length > 1 ? 196 : 104), 390, 54, AREIA);
      });
    } else if (!itens.length) {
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
        if (capitulo.id === 'fx') { ctx.beginPath(); ctx.arc(x + 16, y - 16, 12, 0, 7); ctx.fill(); } // aqui são lugares, e não tarefas cumpridas
        else ctx.fillRect(x, y - 32, 32, 32);
        if (aceso && seForPreciso) { ctx.strokeStyle = SAFFRON; ctx.lineWidth = 4; ctx.strokeRect(x + 2, y - 30, 28, 28); } // a vez dela pode não chegar: sem o visto
        else if (aceso && capitulo.id !== 'fx') { // o visto dentro do quadradinho
          ctx.strokeStyle = FUNDO; ctx.lineWidth = 6;
          ctx.beginPath(); ctx.moveTo(x + 7, y - 16); ctx.lineTo(x + 14, y - 8); ctx.lineTo(x + 26, y - 24); ctx.stroke();
        }
        texto(ctx, nome, x + 50, y, letra, aceso ? AREIA : '#7D838C');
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
    const linhas = ITENS[i].map(({ quando }) => (t < quando ? 0 : Math.min(Math.round((t - quando) * 12), 14)));
    return `${i} ${Math.round(entrada(t, i) * 8)} ${linhas.join()} ${t > NOME_DO_NEGOCIO}`;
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
    // relogio: a hora da voz, que com movimento reduzido não é a da imagem. As linhas acendem com ela; os desenhos, que se mexem, seguem a imagem
    desenhar(t, relogio, i, corpo, nave, soSinais) {
      navegacao(t, i, corpo, nave, soSinais);
      const desenho = planoEm(t)?.tela, estado = desenho ? `${desenho} ${t.toFixed(2)}` : estadoDaOperacao(relogio, i);
      if (operacaoDe !== estado) { operacao(desenho ? t : relogio, i, desenho); operacaoDe = estado; }
      const dia = prazoEm(t, i), qual = `${dia.antes}${dia.grande}${soSinais}`;
      if (prazoDe !== qual) { prazo(dia, soSinais); prazoDe = qual; }
    },
    descartar() { [E, C, D].forEach(({ textura }) => textura.dispose()); }
  };
}
