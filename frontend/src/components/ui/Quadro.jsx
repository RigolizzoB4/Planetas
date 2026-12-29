// O quadro que a Dora comenta: o título em cima e as partes que vão acendendo, cada uma na hora em que ela diz a palavra. A tela dá o nome, a voz explica:
// até 14 palavras por quadro. O texto vem de roteiro.json (quadros) e os instantes, da voz (viagem/capitulos.js). Nada aqui anda sozinho: pintar() escreve
// o tempo em variáveis de CSS, então pausar, voltar e filmar quadro a quadro dão sempre a mesma imagem.
// Em cada item: t, o texto; d, o detalhe; m, o sinal (ok na conduta certa, nao só no erro, alerta). termo: uma palavra difícil explicada, na última linha
import React from 'react';
import { MUNDOS, ambienteDe } from '../three/mundos';
import { CLARA, ESCURA, canais, contraste, letraEm, peDe } from '../../lib/letra';

export const de0a1 = (x) => Math.min(Math.max(x, 0), 1);
const macio = (x) => 1 - (1 - de0a1(x)) ** 3;

// As cores do texto conforme o que está atrás dele: no céu claro de um mundo (three/mundos.js), letra escura e um véu no tom do alto; numa pintura, na cabine ou num céu escuro, letra clara
// e um véu no tom fundo. A legenda fica no pé da tela, sobre as nuvens da frente: a letra dela é a que se lê ali, e a sombra tem a cor delas. São as variáveis de .viagem-voo (index.css)
const entre = (a, b, k) => a.map((c, n) => Math.round(c + (b[n] - c) * k)), css = (c) => `rgb(${c.join(' ')})`;
const ESPACO = { alto: '#C9D0DE', baixo: '#1A2233' }, OURO = { dia: '#7A3E00', noite: '#F3AE3E' }, ERRO = { dia: '#9A1500', noite: '#FF9A8A' };
// O tom mais próximo do da tabela em que o ouro ainda se lê
const tom = (cor, para, ouro, minimo) => { for (let k = 0.1; k < 1; k += 0.04) { const c = entre(canais(cor), para, k); if (contraste(canais(ouro), c) > minimo) return c; } return para; };
export function coresDoTexto(mundo, noCeu) {
  const m = MUNDOS[mundo] || ESPACO, dia = Boolean(noCeu && MUNDOS[mundo]) && letraEm(m, 0.7) === ESCURA, claro = tom(m.alto, [255, 255, 255], OURO.dia, 5.8), fundo = tom(m.baixo, [0, 0, 0], OURO.noite, 7.6), veu = dia ? claro : fundo;
  const tinta = canais(dia ? ESCURA : CLARA), qual = dia ? 'dia' : 'noite', nuvem = dia && ambienteDe(mundo), legenda = nuvem ? peDe(nuvem).letra : CLARA;
  return { '--tinta': css(tinta), '--fraco': css(entre(tinta, veu, 0.2)), '--fio': css(entre(tinta, veu, 0.41)), '--cheio': css(entre(tinta, veu, dia ? 0.32 : 0.2)), '--acende': OURO[qual], '--perigo': ERRO[qual], '--veu': veu.join(' '),
    '--legenda': legenda, '--sombra': (legenda === CLARA ? fundo : canais(nuvem.luz)).join(' '), '--nevoa': nuvem?.chao ? 0.84 : 0.6 }; // num chão de crateras a letra some entre as sombras: a névoa do pé é mais densa
}

// raiz: o elemento do quadro; t: a hora da voz. --a: quanto cada parte já acendeu, de 0 a 1; --s: há quantos segundos
export function pintar(raiz, { de, ate }, t) {
  const entra = macio((t - de) / 0.7), sai = de0a1((ate - t) / 0.45);
  raiz.style.setProperty('--entra', entra); raiz.style.setProperty('--sai', sai); // na saída, primeiro as partes, depois o título (index.css)
  raiz.classList.toggle('forte', entra * sai > 0.5); // o véu já cobre: a legenda passa para a tinta do quadro
  raiz.partes ??= [...raiz.querySelectorAll('[data-t]')];
  raiz.partes.forEach((e) => {
    const s = t - Number(e.dataset.t);
    e.style.setProperty('--a', macio(s / Number(e.dataset.dura || 0.5))); e.style.setProperty('--s', Math.max(s, 0).toFixed(3));
    e.style.setProperty('--brilha', s < 0 ? 0 : Math.exp(-s * 2.6)); // o clarão de quem acabou de acender
  });
}

const SINAIS = {
  ok: <path d="M4 12.5l5 5L20 6.5" />,
  nao: <path d="M5.5 5.5l13 13M18.5 5.5l-13 13" />,
  alerta: <path d="M12 4.5v9M12 18.4v1" />
};
const Sinal = ({ m }) => <svg className={`vq-sinal ${m || 'ponto'}`} viewBox="0 0 24 24" aria-hidden="true">{SINAIS[m] || <path d="M12 7l5 5-5 5-5-5z" />}</svg>;
const Item = ({ i, como: Como = 'div', className = '', children, ...resto }) => <Como data-t={i.t} className={`vq-i ${i.m || ''} ${className}`} {...resto}>{children || <><b>{i.texto}</b>{i.d && <span>{i.d}</span>}</>}</Como>;

// Uma folha de papel, como a dos documentos pintados: nota, contrato, registro
const Folha = ({ cabeca, children, className = '' }) => <div className={`vq-folha ${className}`}><header><strong>{cabeca}</strong><i /><i /></header>{children}</div>;
const ONDA = [0.35, 0.7, 0.5, 1, 0.62, 0.84, 0.4, 0.95, 0.55, 0.75, 0.3, 0.88, 0.66, 0.45, 1, 0.58, 0.78, 0.36, 0.7, 0.5, 0.92, 0.42, 0.64, 0.3];
const Onda = ({ i, cor }) => <svg data-t={i.t} data-dura="1.1" className="vq-onda" viewBox="0 0 240 40" preserveAspectRatio="none" aria-hidden="true" style={{ color: cor }}>{ONDA.map((h, n) => <rect key={n} x={n * 10 + 2} y={20 - h * 18} width="5" height={h * 36} rx="2.5" />)}</svg>;
const Desenho = ({ alto, de = 0, ate = 640, children }) => <svg viewBox={`${de} 0 ${ate - de} ${alto}`} preserveAspectRatio="xMinYMin" className="vq-svg">{children}</svg>; // no prumo do título
const Texto = ({ i, x, y, lado = 'middle', className = '', children }) => <text data-t={i.t} className={`vq-i ${i.m || ''} ${className}`} x={x} y={y} textAnchor={lado}>{children || i.texto}</text>;
const Aparelho = ({ x, y }) => <g><rect x={x - 25} y={y - 44} width="50" height="88" rx="9" className="fone" /><path d={`M${x - 7} ${y + 32}h14`} className="corta fina" /></g>;
const Fabrica = ({ x, y }) => <path d={`M${x - 42} ${y}v-56l28 18v-18l28 18v-18l28 18v38z`} className="cheio" />;

// As paradas, na ordem da viagem, de Mercúrio à Terra: onde cada uma fica no mapa, a cor e o raio
const ROTA = [[90, 40, '#A39488', 15], [246, 40, '#CFCDC7', 13], [402, 40, '#DB9A3C', 14], [558, 40, '#EBCF92', 20], [480, 160, '#D4643C', 17], [324, 160, '#DDB891', 32], [168, 160, '#E6CF9A', 25], [88, 280, '#A4DADE', 22], [246, 280, '#4F7DDB', 22], [400, 280, '#CBB59C', 11], [562, 280, '#4E9ADB', 21]];

// O título em cartaz: antes dos dois-pontos, o nome, grande, e embaixo dele o que quer dizer; em duas frases, a grande é a última, a pergunta
const emCartaz = (titulo) => {
  const [a, b] = titulo.split(/(?<=[:.]”?) /);
  if (!b) return [[a, true]];
  return a.endsWith(':') ? [[a.slice(0, -1), true], [b, false]] : [[a, false], [b, true]];
};
// O corpo do cartaz, em letras do quadro: o maior com que ele cabe na coluna, em uma linha, em duas ou, na pergunta, em três. A largura é a da Exo 2 mais pesada, em maiúsculas
const largura = (palavras) => [...palavras.join(' ')].reduce((soma, x) => soma + (/[ ,.]/.test(x) ? 0.22 : /[ií1]/i.test(x) ? 0.38 : /[mw%]/i.test(x) ? 0.94 : 0.66), 0);
const corpoDe = (texto, linhas) => {
  const palavras = texto.split(' '), maior = (de, n) => (n < 2 ? largura(palavras.slice(de)) : Math.min(...palavras.slice(de + 1).map((_, k) => Math.max(largura(palavras.slice(de, de + k + 1)), maior(de + k + 1, n - 1))), Infinity));
  return Math.min(5, 26 / maior(0, Math.min(texto.length < 12 ? 1 : linhas, palavras.length)));
};

// A assinatura, que corre no papel enquanto a voz a conta
const Rubrica = ({ t }) => <svg viewBox="0 0 160 40" className="vq-rubrica" aria-hidden="true"><path data-t={t} data-dura="1.2" pathLength="1" className="vq-traco" d="M6 28c8-22 14-24 14-8s6 10 11-2 9-10 10 2 9 8 13-3 9-8 10 3 10 6 15-2 10-8 12 1 14 5 22 0 20-6 26-4" /></svg>;
const TIPOS = {
  pergunta: () => null, // só o título, no silêncio antes da resposta
  lista: ({ itens }) => <ul className="vq-lista">{itens.map((i, n) => <Item key={n} i={i} como="li"><Sinal m={i.m} /><b>{i.texto}</b></Item>)}</ul>,
  golpe: ({ itens }) => <ul className="vq-pistas">{itens.map((i, n) => <Item key={n} i={i} como="li">{i.m && <Sinal m={i.m} />}<b>{i.texto}</b></Item>)}</ul>,
  passos: ({ itens }) => <ol className="vq-passos">{itens.map((i, n) => <Item key={n} i={i} como="li" className={i.d ? 'com-d' : ''}><i>{i.m && <Sinal m={i.m} />}</i><div><b>{i.texto}</b>{i.d && <span>{i.d}</span>}</div></Item>)}</ol>,
  numeros: ({ itens }) => <div className="vq-numeros">{itens.map((i, n) => <Item key={n} i={i} />)}</div>,
  ferramentas: ({ itens }) => <ul className="vq-ferramentas">{itens.map((i, n) => <Item key={n} i={i} como="li"><i /><b>{i.texto}</b>{i.d && <span>{i.d}</span>}</Item>)}</ul>,
  versus: ({ itens, sinal }) => (
    <div className={`vq-versus${itens.some(({ texto }) => texto.length > 17 || /\S{13}/.test(texto)) || itens.length > 2 ? ' empilha' : ''}`}>
      {itens.map((i, n) => <React.Fragment key={n}>{n > 0 && <em data-t={i.t} className="vq-i">{sinal || ''}</em>}<Item i={i} /></React.Fragment>)}
    </div>
  ),
  // A régua das alçadas: o nome de quem decide em cada faixa, e na divisa o valor até onde ela vai; casos: exemplos apontados, em % da largura
  faixas: ({ itens, casos }) => (
    <div className="vq-faixas">
      {casos.length > 0 && <div className="vq-casos">{casos.map((c, n) => <Item key={n} i={c} style={{ left: `${c.x}%` }}><b>{c.texto}</b></Item>)}</div>}
      <div>{itens.map((i, n) => <Item key={n} i={i}><i style={{ opacity: 0.38 + n * 0.31 }} /><span>{i.texto}</span><b>{i.d}</b></Item>)}</div>
    </div>
  ),
  nota: ({ itens, cabeca }) => (
    <Folha cabeca={cabeca || 'NF-e'} className="nota">
      {!cabeca && <svg viewBox="0 0 300 22" preserveAspectRatio="none" aria-hidden="true">{Array.from({ length: 58 }, (_, n) => <rect key={n} x={n * 5.2} width={1 + ((n * 7) % 3)} height="22" />)}</svg>}
      <ul>{itens.map((i, n) => <Item key={n} i={i} como="li"><b>{i.texto}</b><Sinal m={i.m} /></Item>)}</ul>
    </Folha>
  ),
  contrato: ({ itens: [clausula, nome, digital] }) => (
    <Folha cabeca="CONTRATO" className="contrato">
      <i /><i />
      <Item i={clausula} como="p">{clausula.texto} <em data-t={nome.t} className="vq-i">{nome.texto}</em></Item><i /><i />
      <footer><Rubrica t={digital.t} /><Item i={digital} como="span">{digital.texto}</Item></footer>
    </Folha>
  ),
  // Ele dita de um lado; do outro, a nota diz se bate. Embaixo, o canhoto, com o nome dele
  compara: ({ itens }) => (
    <div className="vq-compara">
      <header><span>ele ditou</span><span>na nota</span></header>
      {itens.slice(0, -1).map((i, n) => <Item key={n} i={i}><b>{i.texto}</b><u><i /><Sinal m="ok" /></u></Item>)}
      <Item i={itens[itens.length - 1]} className="assinado"><Rubrica t={itens[itens.length - 1].t} /><span>{itens[itens.length - 1].texto}</span><Sinal m="ok" /></Item>
    </div>
  ),
  voz: ({ itens }) => <div className="vq-vozes">{itens.map((i, n) => <Item key={n} i={i}><Onda i={i} cor={n ? 'var(--perigo)' : 'var(--tinta)'} /><span>{i.texto}</span></Item>)}</div>,
  // O calendário, só com os dias úteis: acendem os que têm dia
  agenda: ({ itens, semanas }) => {
    const uma = semanas === 1, [w, h, g] = uma ? [112, 92, 20] : [54, 42, 10], canto = (dia) => [(dia % 5) * (w + g), Math.floor(dia / 5) * (h + g)];
    return (
      <Desenho alto={uma ? 176 : 256}>
        {Array.from({ length: semanas * 5 }, (_, dia) => { const [x, y] = canto(dia); return <rect key={dia} x={x} y={y} width={w} height={h} rx="4" className="soquete" />; })}
        {itens.map((i, n) => { const [x, y] = canto(i.dia), [tx, ty] = uma ? [x, h + 38] : [346, y + (i.d ? 12 : 31)]; return <g key={n} data-t={i.t} className="vq-i"><rect x={x} y={y} width={w} height={h} rx="4" className={uma || !n ? 'moeda' : 'cheio'} /><text x={tx} y={ty} className={uma || !n ? 'ouro' : ''}>{i.texto}</text>{i.d && <text x={tx} y={ty + 32} className="fraco">{i.d}</text>}</g>; })}
      </Desenho>
    );
  },
  // Seis portões em fila: a linha passa pelos abertos e para no último, até ele abrir (o item com m: 'ok')
  portoes: ({ itens }) => {
    const abre = itens.find(({ m }) => m === 'ok'), fila = itens.filter((i) => i !== abre);
    const portao = (i, n, aberto) => {
      const x = 10 + n * 108, fecha = i.m === 'nao', cor = fecha && !aberto ? ' perigo' : '', nota = aberto || i.d, [tx, lado] = n === 0 ? [0, 'start'] : fecha ? [640, 'end'] : [x + 31, 'middle'], ty = n % 2 ? 228 : 62;
      return (
        <g key={n} data-t={aberto ? abre.t : i.t + (fecha ? 0 : n * 0.16)} className="vq-i">
          <path d={`M${x} 192V96H${x + 62}V192`} className={`arco${cor}`} />{cor && <path d={`M${x + 12} 192V108M${x + 31} 192V108M${x + 50} 192V108`} className="arco perigo" />}
          <text x={tx} y={ty} textAnchor={lado} className="pequeno">{i.texto}</text>{nota && <text x={tx} y={ty + 34} textAnchor={lado} className={cor ? 'perigo' : 'ouro'}>{nota}</text>}
        </g>
      );
    };
    return (
      <Desenho alto={290}>
        <path data-t={itens[0].t} data-dura="1.2" pathLength="1" className="vq-traco grosso ouro" d="M0 146H548" />
        {fila.map((i, n) => (abre && i.m === 'nao' ? <g key={n} data-t={abre.t} className="vq-sai">{portao(i, n)}</g> : portao(i, n)))}
        {abre && <><path data-t={abre.t} data-dura="0.6" pathLength="1" className="vq-traco grosso ouro" d="M548 146H640" />{portao(fila[fila.length - 1], fila.length - 1, abre.texto)}</>}
      </Desenho>
    );
  },
  // Barras na mesma escala (v, de 0 a 100). corte: a marca que não se passa, e o que passa dela fica vermelho; quem não tem v é o nome da marca
  barras: ({ itens, corte }) => {
    const barra = itens.filter(({ v }) => v), marca = itens.find(({ v }) => !v), passo = barra.length > 3 ? 82 : 116, fim = barra.length * passo;
    return (
      <Desenho alto={fim + (marca ? 36 : 0)}>
        {barra.map((i, n) => (
          <g key={n}><Texto i={i} x="0" y={n * passo + 26} lado="start" /><rect data-t={i.t} data-dura="0.8" x="0" y={n * passo + 38} width={i.v * 6.4} height={passo - 54} className={`vq-estica ${corte && i.v <= corte ? 'cheio' : 'moeda'}`} />
            {i.v > corte && <rect data-t={i.t + 0.5} x={corte * 6.4} y={n * passo + 38} width={(i.v - corte) * 6.4} height={passo - 54} className="vq-i vq-pulsa perigo" />}</g>
        ))}
        {corte && <path data-t={(marca || barra[barra.length - 1]).t} data-dura="0.7" pathLength="1" className="vq-traco grosso perigo" d={`M${corte * 6.4} 6V${fim}`} />}
        {marca && <Texto i={marca} x={corte * 6.4} y={fim + 28} className="perigo" />}
      </Desenho>
    );
  },
  // Um quinto: a barra inteira é o faturamento do mês; a parte pintada, o limite
  quintos: ({ itens }) => (
    <Desenho alto={262}>
      {[0, 1].map((k) => { const inteira = itens[k * 2], parte = itens[k * 2 + 1], w = inteira.v, y = k * 138; return (
        <g key={k}>
          {[0, 1, 2, 3, 4].map((n) => <rect key={n} data-t={inteira.t + n * 0.09} x={n * w} y={y} width={w - 5} height="64" className="vq-i cheio apagado" />)}<Texto i={inteira} x={w * 5 + 12} y={y + 43} lado="start" />
          <rect data-t={parte.t} data-dura="0.6" x="0" y={y} width={w - 5} height="64" className="vq-sobe moeda" /><Texto i={parte} x="0" y={y + 100} lado="start" className="ouro" />
        </g>
      ); })}
    </Desenho>
  ),
  // Colunas de valores reais, na mesma escala; a vazia fica só com o contorno. Um texto por coluna, ou um em cada ponta
  colunas: ({ itens, valores }) => {
    const cada = itens.length === valores.length, passo = 640 / valores.length, cheia = Math.max(...valores), alta = (v) => Math.max(((v || cheia) / cheia) * 190, 4); // sem valor, o contorno da coluna cheia
    return (
      <Desenho alto={272}>
        {valores.map((v, n) => <rect key={n} data-t={cada ? itens[n].t : itens[v ? 0 : 1].t + n * 0.06} data-dura="0.7" x={(n + 0.13) * passo} width={passo * 0.74} y={232 - alta(v)} height={alta(v)} className={v ? 'vq-sobe moeda' : 'vq-i vazio'} />)}
        {itens.map((i, n) => (cada ? <Texto key={n} i={i} x={(n + 0.5) * passo} y={218 - alta(valores[n])} /> : <Texto key={n} i={i} x={n * 640} y="268" lado={n ? 'end' : 'start'} className={n ? 'perigo' : 'ouro'} />))}
      </Desenho>
    );
  },
  // Quem liga para quem: a chamada que entra não prova nada; a que sai, sim
  setas: ({ itens: [entra, sai] }) => (
    <Desenho alto={300}>
      <Aparelho x={34} y={158} />
      <path data-t={entra.t} data-dura="0.9" pathLength="1" className="vq-traco grosso perigo" d="M636 112H92M116 90L92 112L116 134" /><Texto i={entra} x="92" y="40" lado="start" className="perigo grande" /><text data-t={entra.t} className="vq-i fraco" x="92" y="74">{entra.d}</text>
      <path data-t={sai.t} data-dura="0.9" pathLength="1" className="vq-traco grosso ouro" d="M92 212H636M612 190L636 212L612 234" /><Texto i={sai} x="92" y="272" lado="start" className="ouro grande" />
    </Desenho>
  ),
  // Quatro telefones atenderam: dois vieram de fonte nossa, e dois fios voltam para quem vendeu
  telefones: ({ itens: [nossa, dele] }) => (
    <Desenho alto={320}>
      {[[80, 160, nossa, 'ouro'], [240, 160, nossa, 'ouro'], [400, 480, dele, 'perigo'], [560, 480, dele, 'perigo']].map(([x, para, i, cor], n) => <path key={n} data-t={i.t + (n % 2) * 0.2} data-dura="0.8" pathLength="1" className={`vq-traco grosso ${cor}`} d={`M${x} 98C${x} 160 ${para} 140 ${para} 206`} />)}
      {[80, 240, 400, 560].map((x) => <Aparelho key={x} x={x} y={48} />)}
      <g data-t={nossa.t} className="vq-i"><circle cx="160" cy="234" r="26" className="anel fundo" /><path d="M148 235l9 9 16-18" className="corta certo" /></g><g data-t={dele.t} className="vq-i"><Fabrica x={480} y={262} /></g>
      <Texto i={nossa} x="160" y="308" className="ouro" /><Texto i={dele} x="480" y="308" className="perigo" />
    </Desenho>
  ),
  // A régua da cobrança: cinco marcos em ordem, do lembrete à Justiça; acendem os que têm dia
  regua: ({ itens }) => {
    const MARCOS = [-3, 15, 30, 60, 90], x = (dia) => 58 + MARCOS.indexOf(dia) * 129;
    return (
      <Desenho alto={190}>
        <path d="M0 74H640" className="trilha" />{MARCOS.map((dia) => <circle key={dia} cx={x(dia)} cy="74" r="8" className="ponto" />)}
        {itens.map((i, n) => (
          <g key={n} data-t={i.t} className="vq-i"><circle cx={x(i.dia)} cy="74" r="15" className="moeda" />
            {i.dia < 90 && <text x={x(i.dia)} y="38" textAnchor="middle" className="ouro">{String(i.dia).replace('-', '−')}{n ? '' : ' dias'}</text>}
            <text x={x(i.dia)} y="130" textAnchor="middle" className="pequeno">{i.texto}</text>{i.d && <text x={x(i.dia)} y="162" textAnchor="middle" className="fraco">{i.d}</text>}</g>
        ))}
      </Desenho>
    );
  },
  // O mapa da rota: cada parada com o nome da área embaixo
  mapa: ({ itens }) => (
    <Desenho alto={344}>
      <path d="M90 40H558C650 40 640 160 480 160H168C40 160 -10 230 90 280H558" className="trilha" />
      {itens.map((i, n) => { const [x, y, cor, r] = ROTA[n], antes = itens.slice(0, n).filter(({ t }) => t === i.t).length; return ( // na mesma palavra, acendem em fila
        <g key={n}><circle cx={x} cy={y} r={r} fill={cor} opacity="0.35" />
          <g data-t={i.t + antes * 0.16} className="vq-i vq-pulsa"><circle cx={x} cy={y} r={r} fill={cor} />{n === 6 && <ellipse cx={x} cy={y} rx={r * 1.75} ry={r * 0.5} transform={`rotate(-14 ${x} ${y})`} fill="none" stroke={cor} strokeWidth="5" />}<text x={x} y={y + 58} textAnchor="middle" className="pequeno">{i.texto}</text></g></g>
      ); })}
    </Desenho>
  ),
  // Quem é quem no fundo
  elenco: ({ itens: [fidc, cotistas, cedente, sacado, cessao] }) => (
    <Desenho alto={336}>
      {[[cotistas, 'M320 86V146', 'ouro'], [cessao, 'M162 236H244', 'clara'], [sacado, 'M478 236H396', 'ouro']].map(([i, d, cor], n) => <path key={n} data-t={i.t + (n === 1 ? 0 : 0.35)} data-dura="0.7" pathLength="1" className={`vq-traco grosso ${cor}`} d={d} />)}
      <g data-t={fidc.t} className="vq-i"><circle cx="320" cy="220" r="70" className="anel" /><text x="320" y="230" textAnchor="middle">{fidc.texto}</text></g>
      <g data-t={cotistas.t} className="vq-i">{[-34, 0, 34].map((x) => <circle key={x} cx={320 + x} cy="58" r="11" className="moeda" />)}<text x="320" y="30" textAnchor="middle">Cotistas</text></g>
      <g data-t={cedente.t} className="vq-i"><Fabrica x={94} y={262} /><text x="94" y="298" textAnchor="middle">Cedente</text><text x="94" y="328" textAnchor="middle" className="fraco">vende</text></g>
      <g data-t={sacado.t} className="vq-i"><path d="M504 262v-46l42-18 42 18v46z" className="cheio" /><text x="546" y="298" textAnchor="middle">Sacado</text><text x="546" y="328" textAnchor="middle" className="fraco">paga</text></g>
      <Texto i={cessao} x="203" y="222" className="ouro pequeno" />
    </Desenho>
  ),
  grupo: ({ itens }) => (
    <Desenho alto={330}>
      <ellipse data-t={itens[3].t} data-dura="0.9" pathLength="1" className="vq-traco grosso ouro" cx="320" cy="150" rx="316" ry="140" />
      {itens.slice(0, 3).map((i, n) => <g key={n} data-t={i.t + n * 0.22} className="vq-i"><rect x={102 + n * 160} y={80 + (n === 1 ? -14 : 0)} width="96" height={92 + (n === 1 ? 14 : 0)} rx="4" className="cheio" />{[0, 1, 2, 3].map((k) => <rect key={k} x={120 + n * 160 + (k % 2) * 34} y={98 + (k >> 1) * 34} width="22" height="18" className="vazado" />)}<text x={150 + n * 160} y="208" textAnchor="middle" className="fraco">{i.texto}</text></g>)}
      <Texto i={itens[3]} x="320" y="326" className="ouro grande" />
    </Desenho>
  ),
  rede: ({ itens, modo }) => (modo === 'um' ? (
    <Desenho alto={360}>
      {Array.from({ length: 46 }, (_, n) => { const a = n * 2.4, r = 118 + (n % 5) * 13; return <circle key={n} cx={320 + Math.cos(a) * r * 1.55} cy={160 + Math.sin(a) * r * 0.86} r="6" className="ponto" />; })}
      <circle data-t={itens[0].t} data-dura="0.9" cx="320" cy="160" r="96" className="vq-i vq-cresce perigo" />
      <circle data-t={itens[1].t} data-dura="0.9" pathLength="1" className="vq-traco grosso ouro" cx="320" cy="160" r="62" />
      <Texto i={itens[0]} x="150" y="348" className="perigo" /><Texto i={itens[1]} x="490" y="348" className="ouro" />
    </Desenho>
  ) : (
    <Desenho alto={376}>
      <g data-t={itens[0].t} className="vq-i">{Array.from({ length: 200 }, (_, n) => <circle key={n} cx={28 + (n % 16) * 16} cy={46 + Math.floor(n / 16) * 18} r="5.4" className={n === 91 ? 'perigo' : 'ponto'} />)}<text x="148" y="312" textAnchor="middle">{itens[0].texto}</text></g>
      <g data-t={itens[1].t} className="vq-i"><circle cx="488" cy="156" r="112" className="anel" /><path d="M488 156L488 44A112 112 0 0 1 553.8 246.6Z" className="perigo" /><text x="488" y="312" textAnchor="middle">{itens[1].texto}</text></g>
      <Texto i={itens[2]} x="320" y="366" className="ouro" />
    </Desenho>
  )),
  // As cotas empilhadas: a perda come a de baixo primeiro. fim: de quem ela é
  camadas: ({ itens: [senior, sub, perda, sobra], fim }) => (
    <Desenho alto={320}>
      <rect x="0" y="0" width="330" height="190" className="cheio" /><Texto i={senior} x="165" y="104" className="escuro" />
      <rect data-t={sub.t} x="0" y="198" width="330" height="120" className="vq-i ouro" />
      {fim ? <><Texto i={sub} x="165" y="267" className="escuro pequeno" /><Texto i={perda} x="352" y="267" lado="start" className="ouro" /></> : <>
        <Texto i={sub} x="352" y="267" lado="start" className="ouro grande" />
        <rect data-t={perda.t} data-dura="1" x="0" y="246" width="330" height="72" className="vq-sobe perigo" /><Texto i={perda} x="165" y="292" className="escuro" /><Texto i={sobra} x="165" y="232" className="escuro" />
      </>}
    </Desenho>
  ),
  desagio: ({ itens: [nota, hoje, dif] }) => (
    <Desenho alto={276} de={20} ate={620}>
      <text data-t={nota.t} className="vq-i" x="20" y="150">{nota.texto}</text><rect data-t={nota.t} data-dura="0.8" x="20" y="164" width="600" height="58" className="vq-estica cheio" />
      <text data-t={hoje.t} className="vq-i" x="20" y="34">{hoje.texto}</text><rect data-t={hoje.t} data-dura="0.8" x="20" y="48" width="540" height="58" className="vq-estica moeda" />
      <rect data-t={dif.t} x="563" y="51" width="54" height="52" className="vq-i vq-pulsa falta" /><Texto i={dif} x="620" y="34" lado="end" className="ouro grande" />
      <text x="20" y="264" className="fraco">exemplo, fora de escala</text>
    </Desenho>
  ),
  triangulo: ({ itens }) => (
    <Desenho alto={356}>
      <path data-t={itens[2].t + 0.3} data-dura="1.2" pathLength="1" className="vq-traco clara" d="M320 34L128 246H512Z" />
      {[[320, 34], [128, 246], [512, 246]].map(([x, y], n) => <g key={n} data-t={itens[n].t} className="vq-i"><circle cx={x} cy={y} r="30" className="anel fundo" /><circle cx={x} cy={y} r="11" className="moeda" /><text x={n ? x : x + 48} y={n ? y + 66 : y + 2} textAnchor={n ? 'middle' : 'start'}>{itens[n].texto}</text><text x={n ? x : x + 48} y={n ? y + 98 : y + 34} textAnchor={n ? 'middle' : 'start'} className="fraco">{itens[n].d}</text></g>)}
    </Desenho>
  ),
  dono: ({ itens: [a, b, registro] }) => (
    <Desenho alto={336}>
      <g data-t={a.t} className="vq-i"><rect x="40" y="104" width="120" height="84" rx="3" className="papel" />{[0, 1, 2].map((n) => <rect key={n} x="58" y={124 + n * 18} width={84 - n * 18} height="5" className="linha" />)}<text x="100" y="224" textAnchor="middle" className="fraco">o mesmo título</text></g>
      {[[a, 62, 0.35], [b, 230, 0]].map(([i, y, atraso], n) => <g key={n}><path data-t={i.t + atraso} data-dura="0.7" pathLength="1" className={`vq-traco grosso ${n ? 'perigo' : 'ouro'}`} d={`M172 146C260 146 290 ${y} 372 ${y}`} /><g data-t={i.t + atraso + 0.3} className="vq-i"><circle cx="410" cy={y} r="28" className="anel fundo" /><text x="456" y={y + 9} className={n ? 'perigo' : ''}>{i.texto}</text></g></g>)}
      <g data-t={registro.t} className="vq-i"><path d="M262 226l44 -54M262 172l44 54" className="corta" /></g>
      <Texto i={registro} x="320" y="324" className="ouro" />
    </Desenho>
  ),
  linha: ({ itens }) => (
    <Desenho alto={100}>
      <path data-t={Math.min(...itens.map(({ t }) => t))} data-dura="2.6" pathLength="1" className="vq-traco clara" d="M0 24H640" />
      {itens.map((i, n) => <g key={n} data-t={i.t} className="vq-i"><circle cx={[18, 320, 622][n]} cy="24" r="16" className={i.m === 'nao' ? 'perigo' : 'moeda'} /><text x={n * 320} y="82" textAnchor={['start', 'middle', 'end'][n]} className={i.m === 'nao' ? 'perigo' : ''}>{i.texto}</text></g>)}
    </Desenho>
  ),
  escada: ({ itens: [sem, nome] }) => (
    <Desenho alto={340} de={30} ate={630}>
      {[40, 72, 112, 160, 216, 280].map((h, n) => <rect key={n} data-t={sem.t - 1.3 + n * 0.32} data-dura="0.5" x={30 + n * 100} y={296 - h} width="76" height={h} className={`vq-sobe ${n ? 'moeda' : 'perigo'}`} />)}
      <Texto i={sem} x="30" y="334" lado="start" className="perigo" /><Texto i={nome} x="70" y="70" lado="start" className="grande ouro" />
    </Desenho>
  ),
  fatias: ({ itens: [linha, nome, pare] }) => (
    <Desenho alto={372}>
      {Array.from({ length: 8 }, (_, n) => <rect key={n} data-t={linha.t - 1.9 + n * 0.17} data-dura="0.4" x={26 + n * 75} y={92 + (n * 5) % 9} width="56" height={186 - (n * 5) % 9} className="vq-sobe moeda" />)}
      <path data-t={linha.t} data-dura="0.7" pathLength="1" className="vq-traco grosso perigo" d="M10 80H630" /><Texto i={linha} x="14" y="62" lado="start" className="perigo" />
      <Texto i={nome} x="320" y="322" className="perigo grande" /><Texto i={pare} x="320" y="364" className="ouro" />
    </Desenho>
  ),
  // Doze meses de pagamentos no birô: dois atrasados
  biro: ({ itens }) => (
    <div className="vq-biro">
      <div>{Array.from({ length: 12 }, (_, n) => { const falhou = n === 4 || n === 7; return <span key={n} data-t={itens[0].t - (falhou ? 0 : 1.4 - n * 0.07)} className={`vq-i ${falhou ? 'falhou' : ''}`} />; })}</div>
      {itens.map((i, n) => <Item key={n} i={i} como="p"><Sinal m={i.m} />{i.texto}</Item>)}
    </div>
  ),
  limite: ({ itens: [pediu, aprovou, tranche] }) => (
    <Desenho alto={300} de={20} ate={620}>
      <Texto i={pediu} x="20" y="40" lado="start" className="fraco" /><rect data-t={pediu.t} data-dura="0.8" x="20" y="58" width="600" height="62" className="vq-estica vazio" />
      <Texto i={aprovou} x="20" y="172" lado="start" /><rect data-t={aprovou.t} data-dura="0.8" x="20" y="190" width="400" height="62" className="vq-estica apagada" />
      <path data-t={aprovou.t} pathLength="1" className="vq-traco clara" d="M420 50V130M420 186V262" />
      <rect data-t={tranche.t} data-dura="0.8" x="20" y="190" width="100" height="62" className="vq-estica moeda" /><Texto i={tranche} x="20" y="288" lado="start" className="ouro" />
    </Desenho>
  )
};

export default function Quadro({ quadro, lado, raiz }) {
  const Tipo = TIPOS[quadro.tipo];
  return (
    <section ref={raiz} className={`vq vq-${lado} tipo-${quadro.tipo}`} aria-hidden="true" data-testid="viagem-quadro">
      <h3>{emCartaz(quadro.titulo).map(([parte, grande], n) => <React.Fragment key={n}>{n > 0 && ' '}<span className={grande ? 'grande' : 'menor'} style={grande ? { '--corpo': corpoDe(parte, quadro.tipo === 'pergunta' ? 3 : 2) } : undefined}>{parte}</span></React.Fragment>)}</h3>
      <Tipo {...quadro} />
      {quadro.termo && <p className="vq-termo">{quadro.termo}</p>}
    </section>
  );
}

// De quem é a voz ao telefone, e de onde veio o número: é o que decide se ela vale
const QUEM = { fabrica: ['A fábrica', 'pelo telefone'], falso: ['Número desconhecido', 'ligou para a Checagem'], empresa: ['Telefone do site oficial', 'foi a Checagem que ligou'], comprador: ['O comprador', 'pelo telefone'] };
export function Chamada({ voz, raiz }) {
  const [nome, origem] = QUEM[voz];
  return <div ref={raiz} className={`vq-chamada ${voz}`} aria-hidden="true" data-testid="viagem-chamada"><div>{ONDA.slice(0, 9).map((h, n) => <i key={n} style={{ '--h': h, '--f': 1 + ((n * 5) % 4) * 0.3 }} />)}</div><b>{nome}</b><span>{origem}</span></div>;
}
