import fs from 'fs';
import path from 'path';
import * as THREE from 'three';
import { CAPITULOS, HISTORIA, INICIO, TOTAL, QUADROS, CHAMADAS, falaDe, falaEm } from './capitulos';
import { mundoEm } from './passagens';
import { PARTIDA, referencial, vooDoComandante } from './voo';
import { BERCO, LUGARES, falha, palavra, PLANOS, SEM_PILOTO, DINHEIRO, TOQUE, NEGOU, FALSA, FALHAS, GARANTE, ASSINA, SELA, TRAVA, LIBERA, PRIMEIRA, PROVAS, ASSINATURA, ENTREGOU, EU_PAGO, NO_REGISTRO, DIVIDE, NO_FUNDO, PAGOU, PASSA, APAGA, LIGA, RESPONDE, CHEGOU, VENCE, UMA_PAGA, ATRASO, NOSSA, COBRA, ATENDE, APROVADA, OFERECE, CHEGA, planoEm, gestoEm, fotoDe, paradaEm, ladoDoQuadro, quadroDeDentro, vooDeFora, vooDaSonda, vooDaJanela, vooNoCinturao, vooFinal } from './planos';
import { noGlobo } from './cidade';

// Os corpos onde o filme os põe: raio da órbita e do corpo
const CORPOS = { Mercury: [20, 0.38], Venus: [28, 0.95], Earth: [36, 1], Moon: [48, 0.6], Mars: [48, 0.53], Jupiter: [84, 2.8], Saturn: [116, 2.3], Uranus: [148, 1.6], Neptune: [180, 1.5], Pluto: [200, 0.18] };
const LUAS = { Titan: 'Saturn', Enceladus: 'Saturn', Europa: 'Jupiter', Ganymede: 'Jupiter', Callisto: 'Jupiter', Phobos: 'Mars', Deimos: 'Mars' };
const corpo = (chave) => {
  if (chave === 'Sun') return { centro: new THREE.Vector3(), raio: 5.5 };
  if (chave.startsWith('Curso')) return { centro: corpo('Mars').centro.add(new THREE.Vector3(0.7, 0.2, 0.5)), raio: 0.12 };
  if (LUAS[chave]) { const planeta = corpo(LUAS[chave]); return { centro: planeta.centro.add(new THREE.Vector3(planeta.raio * 2.2, 0.3, planeta.raio)), raio: 0.3 }; }
  const [r, raio] = CORPOS[chave], a = PARTIDA[chave], centro = new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r);
  return { centro, raio, pontoEm: (lon, lat) => noGlobo(lon, lat, raio).add(centro) };
};
const final = { pos: new THREE.Vector3(0, 50, 120), alvo: new THREE.Vector3() };
// A câmera (e a nave) de um plano filmado de fora; null para os de dentro da cabine
const voo = (p, t, emPe, aspecto) => {
  if (p.fora) return vooDeFora(p, t, corpo, emPe, aspecto);
  if (p.sonda) return vooDaSonda(p, t, corpo, emPe);
  if (p.cinturao) return vooNoCinturao(p, t, corpo, emPe);
  return p.final ? vooFinal(p, t, final, 45, emPe) : null;
};
// Onde um ponto cai na tela: 1 = a borda
const naTela = ({ pos, giro, fov }, ponto, aspecto) => {
  const v = ponto.clone().sub(pos).applyQuaternion(giro.clone().invert()), T = Math.tan(THREE.MathUtils.degToRad(fov / 2));
  return { x: v.x / -v.z / T / aspecto, y: v.y / -v.z / T, z: v.z };
};
// Quanto as lições ocupam entre dois instantes: quem vê a história pula essas partes
const licoesEntre = (de, ate) => CAPITULOS.filter(({ aula, inicio }) => aula && inicio >= de && inicio < ate).reduce((soma, { inicio, fim }) => soma + fim - inicio, 0);
const emCada = (f) => PLANOS.forEach((p) => [0.02, 0.25, 0.5, 0.75, 0.98].forEach((u) => f(p, p.de + (p.ate - p.de) * u, u)));

describe('montagem', () => {
  test('os planos cobrem a viagem inteira, sem buraco, e nenhum se arrasta', () => {
    expect(PLANOS[0].de).toBe(0);
    expect(PLANOS[PLANOS.length - 1].ate).toBe(TOTAL);
    PLANOS.forEach((p, n) => {
      if (n) expect(p.de).toBeCloseTo(PLANOS[n - 1].ate, 6);
      expect([p.id, p.ate - p.de > 1.1]).toEqual([p.id, true]);
      const cabe = p.id === 'esteira' ? 33 : p.trilho ? 26 : p.final ? 24 : p.sistema ? 14 : p.quadro || ['partida', 'folha-paga', 'provas'].includes(p.id) ? 20 : p.ritmo ? 12 : p.painel ? 9 : 8; // a esteira inteira tem quinze etapas, lidas uma a uma; as frases da abertura, o dia que nasce, as quatro provas e os quadros precisam do tempo deles; a tela da cabine, de uma linha a mais acender; e a tomada que anda de um enquadramento a outro vale por duas
      expect([p.id, p.ate - p.de < cabe]).toEqual([p.id, true]);
    });
  });
  test('cada plano tem um jeito só de ser filmado', () => {
    PLANOS.forEach((p) => expect([p.dentro, p.fora, p.sonda, p.cinturao, p.comandante, p.final, p.trilho, p.soCeu].filter(Boolean)).toHaveLength(1));
  });
  test('o nome da parada troca no corte, e não no meio do plano', () => {
    PLANOS.filter((p) => !p.trilho).forEach((p) => expect(paradaEm(p.de + 0.01)).toBe(paradaEm(p.ate - 0.01)));
    expect(CAPITULOS[paradaEm(planoEm(INICIO.checagem).de + 0.01)].id).toBe('checagem');
  });
  test('a câmera nunca entra num corpo, e a nave nunca encosta nele', () => {
    const batidas = [];
    [false, true].forEach((emPe) => emCada((p, t, u) => {
      const v = p.chao ? null : voo(p, t, emPe); // no chão da fábrica não há corpo em volta
      if (!v) return;
      const { centro, raio } = corpo(p.corpo || 'Sun');
      const longe = (x) => x.distanceTo(centro) / raio;
      if (longe(v.pos) < 1.05) batidas.push(`${p.id}: câmera a ${longe(v.pos).toFixed(2)} raio, em ${u}${emPe ? ', em pé' : ''}`);
      if (v.nave && longe(v.nave) < 1.04) batidas.push(`${p.id}: nave a ${longe(v.nave).toFixed(2)} raio, em ${u}${emPe ? ', em pé' : ''}`);
    }));
    expect(batidas).toEqual([]);
  });
  test('o corpo que se vê pela janela entra no quadro, e a câmera não entra nele', () => {
    const fora = [];
    [[false, 16 / 9], [false, 4 / 3], [true, 390 / 844]].forEach(([emPe, aspecto]) => PLANOS.filter((p) => p.espaco).forEach((p) => [0, 0.5, 1].forEach((u) => {
      const t = p.de + (p.ate - p.de) * u, { fov } = quadroDeDentro(p, t, emPe, aspecto), v = { ...vooDaJanela(p, t, corpo, fov, emPe), fov }, { centro, raio } = corpo(p.corpo);
      const longe = v.pos.distanceTo(centro) / raio, { x, y, z } = naTela(v, centro, aspecto), meia = 1 / Math.sqrt(longe ** 2 - 1) / Math.tan(THREE.MathUtils.degToRad(fov / 2)); // meio disco, em meias alturas do quadro
      if (longe < 1.5 || z > 0 || Math.abs(x) - meia / aspecto > 0.75 || Math.abs(y) - meia > 0.75) fora.push(`${p.id} em ${u}, ${aspecto.toFixed(2)}: ${[longe, x, y, meia].map((n) => n.toFixed(2))}`);
    })));
    expect(fora).toEqual([]);
  });
  test('nos planos de fora, a nave chega ao quadro e aparece de perfil', () => {
    [[false, 16 / 9], [false, 4 / 3], [true, 390 / 844]].forEach(([emPe, aspecto]) => PLANOS.filter((p) => p.fora?.nave || p.cinturao).forEach((p) => {
      const t = p.de + (p.ate - p.de) * (p.id === 'sol' ? 0.5 : 0.72), v = voo(p, t, emPe, aspecto), { x, y, z } = naTela(v, v.nave, aspecto); // na frente do Sol, ela passa e sai do quadro antes do corte
      expect([p.id, aspecto, z < 0 && Math.abs(x) < 1 && Math.abs(y) < 0.85]).toEqual([p.id, aspecto, true]);
      if (p.fora) expect([p.id, Math.abs(v.rumo.clone().applyQuaternion(v.giro.clone().invert()).z) < 0.5]).toEqual([p.id, true]);
    }));
  });
  test('a tela da nave já entra com o texto da parada dela: nenhuma começa antes do capítulo', () => {
    const cedo = PLANOS.filter((p) => p.dentro?.[0].olha < -12 && CAPITULOS.some(({ inicio }) => inicio > p.de + 0.01 && inicio < Math.min(p.de + 1, p.ate))).map(({ id }) => id);
    expect(cedo).toEqual([]); // por um instante, ela mostraria o da parada anterior
  });
  test('a luz falsa fraqueja sem apagar de uma vez: num vídeo de 30 quadros, nenhum passo é um tranco', () => {
    const luz = Array.from({ length: 40 }, (_, n) => falha(n / 30, 0.2, 0.42)), passos = luz.slice(1).map((k, n) => Math.abs(k - luz[n]));
    expect(luz[0]).toBe(1); expect(luz.at(-1)).toBe(1); expect(Math.min(...luz)).toBeLessThan(0.4); expect(Math.max(...passos)).toBeLessThan(0.25);
  });
  test('do começo ao fim do plano, o nariz da nave aponta para onde ela anda na tela', () => {
    const tortas = [];
    [[false, 16 / 9], [true, 390 / 844]].forEach(([emPe, aspecto]) => PLANOS.filter((p) => p.fora?.nave).forEach((p) => [0.02, 0.3, 0.6, 0.94].forEach((u) => {
      const em = (k) => { const t = p.de + (p.ate - p.de) * k, v = voo(p, t, emPe); return { v, ...naTela(v, v.nave, aspecto) }; }, a = em(u), b = em(u + 0.04);
      const nariz = a.v.rumo.clone().applyQuaternion(a.v.giro.clone().invert()), anda = [(b.x - a.x) * aspecto, b.y - a.y];
      const junto = (nariz.x * anda[0] + nariz.y * anda[1]) / Math.hypot(nariz.x, nariz.y) / Math.hypot(...anda);
      if (junto < 0.8) tortas.push(`${p.id} em ${u}${emPe ? ', em pé' : ''}: ${junto.toFixed(2)}`);
    })));
    expect(tortas).toEqual([]);
  });
  test('na ida a nave anda para a direita da tela; na volta, para a esquerda', () => {
    PLANOS.filter((p) => p.fora?.nave).forEach((p) => { const [[a], [b]] = p.fora.nave.tela; expect([p.id, Math.sign(b - a)]).toEqual([p.id, p.de < INICIO.ri - 1 ? 1 : -1]); });
  });
  test('cada luz chega com a imagem certa na tela, e com tempo de ser vista antes e depois', () => {
    const conferir = (quando, qual, antes, depois) => {
      const p = planoEm(quando);
      expect([p.id, quando - p.de > antes, p.ate - quando > depois]).toEqual([qual, true, true]);
    };
    conferir(NEGOU, 'negou', 0.3, 1.2); conferir(FALSA, 'apaga', 1.0, 0.8); // "nunca compramos", no rosto dele; e a falsa se apaga, de perto
    conferir(APROVADA, 'limite', 1, 4);
    conferir(DIVIDE, 'jupiter-dentro', 0.3, 2.3); // o dinheiro do fundo sai de Júpiter e passa por cima da nave
    conferir(TOQUE, 'fabrica', 1.1, 2); // toca o telhado, e o galpão acende
    conferir(PAGOU, 'paga', 2, 1.2); // o celular do comprador confirma, e o dinheiro sobe dele
    conferir(LIGA, 'doca', 0.6, 1.0); conferir(RESPONDE, 'doca', 1.0, 0.4); conferir(CHEGOU, 'doca', 1.5, 6); conferir(ENTREGOU, 'doca', 4, 4); // o celular toca, e ele responde; a doca acende na mercadoria; e o quadro compara, tudo numa tomada
    conferir(NO_FUNDO, 'fundo', 0.9, 0.5); // e entra em Júpiter, direto
    conferir(PASSA, 'virou', 0.4, 0.8); conferir(APAGA, 'ouro', 0.9, 0.2); // sem voz, na nave, o vermelho acaba; a venda é dinheiro, no rosto dele, e se apaga
    conferir(VENCE + 0.9, 'espera', 1, 1.2); conferir(UMA_PAGA, 'uma-paga', 0.4, 1.5); conferir(ATRASO, 'sino-toca', 0.05, 1.5); // no dia noventa, um segundo e tanto de nada; uma vira dinheiro; e a cabine perde a luz
    conferir(NOSSA, 'falta-a-maior', 0.05, 0.9); conferir(COBRA, 'cobra', 0.1, 1.4); conferir(ATENDE, 'cobra', 0.6, 1.2); // é a maior, de perto; o celular dele toca de novo, e ele atende
    conferir(palavra('notas', 0, 'dois'), 'dois-dias', 0.4, 0.5); conferir(palavra('mesa', 0, 'um'), 'um-dia', 0.2, 0.5); // o relógio anda na tela, com a voz
    conferir(GARANTE + 0.45, 'tres-vendas', 1, 0.4); conferir(FALHAS[0], 'ninguem-viu', 0.5, 0.4); conferir(FALHAS[1], 'terceira', 0.3, 0.4); // quem assiste vê a terceira falhar antes da nave
    conferir(ASSINA, 'assina', 0.1, 1.2); conferir(SELA, 'assina', 1, 0.4); // a assinatura corre na tela, e o selo a confirma
    conferir(TRAVA, 'sabia', 0.8, 0.4); conferir(LIBERA, 'duas-luzes', 1, 0.6); // a luz da nave cai no rosto dele, e volta sobre as duas luzes
    conferir(PRIMEIRA, 'primeira', 0.4, 0.5); conferir(ASSINATURA, 'provas', 4, 0.6); PROVAS.forEach((quando) => conferir(quando, 'provas', 0.3, 0.6)); NO_REGISTRO.forEach((quando) => conferir(quando, 'folha-paga', 0.3, 2));
  });
  test('quem decide é o Comitê, na tela; a espera por ele, no rosto do comandante, dura o bastante para dar medo', () => {
    const dito = palavra('credito', 1, 'Comitê'), espera = planoEm(falaDe('credito', 1).fim + 0.5);
    expect([planoEm(dito).id, planoEm(dito).painel, planoEm(dito).ate - dito > 1.5]).toEqual(['comite', true, true]);
    expect([espera.id, Boolean(espera.piloto), espera.ate <= APROVADA, espera.ate - falaDe('credito', 1).fim > 1.8]).toEqual(['espera-comite', true, true, true]);
  });
  test('a espera pela resposta do comprador cabe num plano só, no rosto dele, com a câmera parada até o "Eu pago"', () => {
    const calou = falaDe('cobranca', 3).fim, p = planoEm(calou + 0.8), antes = quadroDeDentro(p, p.de + 0.01, false), depois = quadroDeDentro(p, EU_PAGO - 0.01, false), fim = quadroDeDentro(p, p.ate, false);
    expect([p.id, Boolean(p.piloto), p.de < calou + 0.8, p.ate > falaDe('cobranca', 4).fim]).toEqual(['espera-dele', true, true, true]);
    expect([depois.fov, depois.lado, depois.olha]).toEqual([antes.fov, antes.lado, antes.olha]); expect(fim.fov).toBeLessThan(antes.fov - 1);
    expect(INICIO.academia - licoesEntre(falaDe('ri', 2).t, INICIO.academia) - falaDe('ri', 2).t).toBeLessThan(18); // do ouro à volta, com o nome da administradora e o da CVM no meio
  });
  test('a imagem varia: nunca mais de três meio-planetas com quadro em seguida, e um terço das lições é lugar ou objeto', () => {
    const meioPlaneta = (p) => Boolean(p.quadro && !p.chao && (p.fora || p.sonda)), sequencias = [...new Set(CAPITULOS.map(({ episodio }) => episodio))].map((qual) => PLANOS.filter((p) => CAPITULOS[p.trilho ? 1 : paradaEm(p.de + 0.01)].episodio === qual));
    const compridas = sequencias.flatMap((lista) => lista.filter((p, n) => n > 2 && lista.slice(n - 3, n + 1).every(meioPlaneta)).map(({ id }) => id));
    expect(compridas).toEqual([]);
    const licoes = PLANOS.filter(({ aula }) => aula);
    expect(licoes.filter((p) => p.chao || p.dentro).length / licoes.length).toBeGreaterThan(1 / 3);
    const ladoDele = ({ chao, prazo, dentro }) => (chao === 'papeis' || (prazo && dentro[0].lado > 0) ? 'd' : 'e'); // os documentos e o relógio ficam à esquerda; os outros lugares, à direita
    expect(licoes.filter((p) => (p.chao || p.prazo) && p.quadro !== ladoDele(p)).map(({ id }) => id)).toEqual([]);
  });
  test('cada gesto do comandante cabe no plano dele, e se vê', () => {
    PLANOS.filter((p) => p.piloto).forEach((p) => {
      const [, , quando, dura] = p.pose, [antes, depois] = [gestoEm(p, p.de), gestoEm(p, p.ate)];
      expect([p.id, quando >= p.de - 0.01, quando + dura <= p.ate + 0.01]).toEqual([p.id, true, true]);
      expect(Math.hypot(depois[0] - antes[0], depois[1] - antes[1])).toBeGreaterThan(0.07);
    });
  });
  test('a frase da folha é dita com a fábrica já acesa', () => { expect(DINHEIRO - TOQUE).toBeGreaterThan(0.3); expect(planoEm(DINHEIRO).id).toBe('fabrica'); });
  test('na hora do dinheiro a fábrica está no meio do quadro, de noite', () => {
    const t = TOQUE - 1.4, p = planoEm(t), { centro } = corpo('Earth');
    expect(p.id).toBe('orbita');
    const v = voo(p, t, false), onde = corpo('Earth').pontoEm(...p.fora.mira), { x, y } = naTela(v, onde, 16 / 9);
    expect(Math.abs(x)).toBeLessThan(0.2); expect(Math.abs(y)).toBeLessThan(0.45); // no terço de baixo, com o céu por cima, de onde a luz vem
    expect(v.pos.clone().sub(centro).dot(centro.clone().negate())).toBeLessThan(0); // a câmera fica do lado sem Sol
  });
  test('o filme termina na vista em que o visitante assume', () => {
    const p = PLANOS[PLANOS.length - 1], v = voo(p, TOTAL - 0.05, false);
    expect(v.pos.distanceTo(final.pos)).toBeLessThan(0.05); expect(v.fov).toBe(45);
  });
  test('com movimento reduzido cada plano é uma foto dele mesmo, e nada anda entre um corte e outro', () => {
    let antes = fotoDe(0), cortes = 0;
    for (let t = 0; t < TOTAL; t += 0.05) {
      const agora = fotoDe(t), p = planoEm(t);
      if (p) expect([p.id, planoEm(agora)?.id]).toEqual([p.id, p.id]); else expect([agora >= PLANOS[1].de, agora < INICIO.cabine]).toEqual([true, true]); // a chegada, até a porta
      if (agora !== antes) cortes += 1;
      expect(agora).toBeGreaterThanOrEqual(antes); antes = agora;
    }
    expect(cortes).toBe(PLANOS.length + 4 + PLANOS.reduce((soma, { foto }) => soma + (Array.isArray(foto) ? foto.length - 1 : 0), 0) - 1); // os planos, com a chegada em cinco fotos, e as tomadas que pedem mais de uma
  });
  test('com movimento reduzido, o celular do comprador só confirma quando ele paga', () => {
    expect(fotoDe(PAGOU - 0.1)).toBeLessThan(PAGOU); expect(fotoDe(PAGOU + 0.1)).toBeGreaterThan(PAGOU);
  });
  test('na tela de celular em pé, a marca inteira cabe no Sol do fim', () => {
    const p = PLANOS[PLANOS.length - 1], v = voo(p, p.de + 1, true), d = v.pos.length() - 5.5 * 1.4, meia = Math.tan(THREE.MathUtils.degToRad(45 / 2)) * (390 / 844) * d;
    expect(meia).toBeGreaterThan(5 * 1.5 / 2);
  });
});

// palavra() devolve o começo da fala quando não acha o trecho: mudou o texto, a deixa dispara antes da hora, sem avisar
test('toda deixa marcada numa palavra existe na fala dela', () => {
  const pastas = [__dirname, path.join(__dirname, '../../ui')];
  const fontes = pastas.flatMap((pasta) => fs.readdirSync(pasta).filter((f) => /\.jsx?$/.test(f) && !f.includes('.test.')).map((f) => fs.readFileSync(path.join(pasta, f), 'utf8')));
  const noCodigo = fontes.flatMap((texto) => [...texto.matchAll(/palavra\('([\w-]+)', (\d+), '([^']+)'\)/g)].map(([, id, n, trecho]) => [id, Number(n), trecho]));
  const nosItens = CAPITULOS.flatMap(({ id, itens = [] }) => itens.map(([, n, trecho]) => [id, n, trecho]));
  expect(noCodigo.length).toBeGreaterThan(10);
  const perdidas = [...noCodigo, ...nosItens].filter(([id, n, trecho]) => !CAPITULOS.find((c) => c.id === id).falas[n]?.texto.includes(trecho));
  expect(perdidas).toEqual([]);
});

test('a legenda não muda de lugar no meio de uma frase', () => {
  const naCabine = (p) => Boolean(p.dentro && !p.piloto && !p.dentro[0].lado && p.dentro[0].olha > -12); // na borda da janela, de frente; nos outros ângulos, na tarja
  const pulou = [];
  for (let t = INICIO.cabine + 2, antes = null; t < INICIO.livre; t += 0.02) {
    const fala = falaEm(t), agora = fala && t <= fala.fim ? { texto: fala.texto, onde: naCabine(planoEm(t)) } : null;
    if (agora && antes && agora.texto === antes.texto && agora.onde !== antes.onde) pulou.push(`${agora.texto} em ${t.toFixed(2)}`);
    antes = agora;
  }
  expect(pulou).toEqual([]);
});

describe('os quadros da narração', () => {
  test('cada parte acende na hora em que é dita, com o quadro já na tela, e sobra tempo de ler a última', () => {
    const erradas = [];
    QUADROS.forEach(({ chave, de, ate, itens, casos, depois }) => [...itens, ...casos].forEach(({ t: dita, texto }) => { const t = depois ? de : dita; if (!(t >= de && ate - t > 1.2)) erradas.push(`${chave}: ${texto}, ${(ate - t).toFixed(2)} s antes de sair`); }));
    expect(erradas).toEqual([]);
  });
  test('na história, nenhum quadro fica por cima da passagem de um mundo para outro', () => {
    const tapam = QUADROS.filter(({ de }) => HISTORIA.trechos.some(([a, b]) => de >= a && de < b)).filter(({ de, ate }) => { for (let t = de; t < ate; t += 1 / 30) if (mundoEm(t).inunda) return true; return false; });
    expect(tapam.map(({ chave }) => chave)).toEqual([]);
  });
  test('um quadro de cada vez, e nunca junto com a voz de quem está ao telefone', () => {
    QUADROS.forEach(({ chave, de }, n) => { if (n) expect([chave, de >= QUADROS[n - 1].ate - 0.001]).toEqual([chave, true]); });
    CHAMADAS.forEach(({ voz, de, ate }) => expect([voz, QUADROS.filter((q) => q.de < ate - 0.3 && q.ate > de + 0.3).map(({ chave }) => chave)]).toEqual([voz, []]));
  });
  test('enquanto ele está na tela, todo plano deixa livre o lado dele', () => {
    const tapados = new Set();
    QUADROS.forEach((q) => { for (let t = q.de + 0.35; t < q.ate - 0.3; t += 0.1) { const p = planoEm(t); if (p?.quadro !== ladoDoQuadro(q)) tapados.add(`${q.chave} em ${p?.id}`); } });
    expect([...tapados]).toEqual([]);
  });
  test('os cursos só aparecem no fim: antes disso, ninguém fala neles', () => {
    expect(CAPITULOS.slice(0, -1).flatMap(({ falas }) => falas).filter(({ texto }) => /\bcursos?\b/i.test(texto))).toEqual([]);
    expect(planoEm(OFERECE).final).toBe(true); expect(TOTAL - OFERECE).toBeGreaterThan(5);
  });
  test('o sistema inteiro fica parado na tela por cinco segundos, no começo e no fim, para dar tempo de ler os nomes', () => {
    const { anda, ate } = PLANOS.find(({ id }) => id === 'recua'); expect(ate - anda[0] - anda[1]).toBeGreaterThan(5);
    expect(OFERECE - CHEGA).toBeGreaterThan(5); const parada = voo(planoEm(CHEGA + 1), CHEGA + 0.1, false).pos; expect(voo(planoEm(CHEGA + 1), OFERECE, false).pos.distanceTo(parada)).toBeLessThan(0.01);
  });
  test('no primeiro quadro do sistema inteiro estão os nove planetas, com folga para o nome, do fim do recuo ao corte', () => {
    const ANDA = { Mercury: 0.048, Venus: 0.035, Earth: 0.029, Mars: 0.024, Jupiter: 0.013, Saturn: 0.0097, Uranus: 0.0068, Neptune: 0.0054, Pluto: 0.004 }, p = PLANOS.find(({ id }) => id === 'recua'); // as órbitas da cena
    const noCeu = (t) => (chave) => { const c = corpo(chave), [r] = CORPOS[chave] || []; if (r) c.centro.set(Math.cos(PARTIDA[chave] + ANDA[chave] * t) * r, 0, Math.sin(PARTIDA[chave] + ANDA[chave] * t) * r); return c; };
    [16 / 9, 1366 / 657, 1280 / 720].forEach((aspecto) => [p.anda[0] + p.anda[1], p.ate].forEach((t) => {
      const v = vooDeFora(p, t, noCeu(t), false, aspecto), fora = Object.keys(ANDA).filter((chave) => { const { x, y, z } = naTela(v, noCeu(t)(chave).centro, aspecto); return z > 0 || Math.abs(x) > 0.91 || y < -0.55 || y > 0.8; });
      expect(fora).toEqual([]);
    }));
  });
  test('a história segue a esteira na ordem, da prospecção à prestação de contas', () => {
    const etapas = CAPITULOS.filter(({ aula }) => !aula).flatMap(({ gates }) => gates.flatMap((g) => g.split('-')).map((g) => Number(g.slice(1))));
    expect(etapas).toEqual([...etapas].sort((a, b) => a - b)); expect(new Set(etapas.map(Math.floor)).size).toBe(15);
  });
});

describe('o que chega pela janela aparece na janela', () => {
  // Onde um ponto da cabine cai na tela, na câmera do plano: 1 = a beira
  const daCabine = (p, t, ponto, aspecto) => {
    const emPe = aspecto < 1, q = quadroDeDentro(p, t, emPe, aspecto), giro = new THREE.Quaternion().setFromEuler(new THREE.Euler(THREE.MathUtils.degToRad(q.olha), THREE.MathUtils.degToRad(q.vira), 0, 'YXZ'));
    return naTela({ pos: new THREE.Vector3(q.lado, q.alto, -q.frente), giro, fov: q.fov }, ponto, aspecto);
  };
  const TELAS = [[1920, 1080], [1536, 730], [1024, 768], [844, 390], [390, 844], [360, 640]].map(([l, a]) => l / a);
  const ALTO = 0.80; // acima daqui começa a tarja
  test('as três luzes, lado a lado, sempre que a história fala delas', () => {
    ['ninguem-viu', 'ate-a-falsa', 'terceira', 'apaga'].map((qual) => PLANOS.find(({ id }) => id === qual)).forEach((p) => TELAS.forEach((aspecto) => [p.de, p.ate].forEach((t) => {
      const luzes = LUGARES.map((luz) => daCabine(p, t, luz, aspecto)), [maior, menor, falsa] = luzes;
      expect([p.id, aspecto, luzes.every(({ x, y }) => Math.abs(x) < 0.9 && Math.abs(y) < ALTO), menor.x < maior.x && maior.x < falsa.x, (falsa.x - menor.x) * Math.max(aspecto, 1) > 0.3]).toEqual([p.id, aspecto, true, true, true]);
    })));
  });
  test('com um quadro na tela, as luzes do berço ficam do lado livre; em pé, embaixo dele', () => {
    PLANOS.filter((p) => p.quadro && p.espaco && !p.piloto).forEach((p) => TELAS.forEach((aspecto) => [p.de, p.ate].forEach((t) => {
      const lado = p.quadro === 'e' ? 1 : -1, livre = LUGARES.map((luz) => daCabine(p, t, luz, aspecto)).every(({ x, y }) => (aspecto < 1 ? y < -0.05 && Math.abs(x) < 0.95 : x * lado > -0.02 && x * lado < 1));
      expect([p.id, aspecto, livre]).toEqual([p.id, aspecto, true]);
    })));
  });
  test('em pé, a tela do meio acaba logo acima da legenda; com um quadro em cima, ela sai pela beira de baixo', () => {
    const alto = new THREE.Vector3(0, -0.394, -1.343), pe = new THREE.Vector3(0, -0.566, -1.136), daJanela = PLANOS.filter((p) => p.espaco && !p.piloto && !p.painel && p.dentro[0].frente);
    daJanela.forEach((p) => [p.de, p.ate].forEach((t) => {
      const y = (ponto) => daCabine(p, t, ponto, 390 / 844).y; expect([p.id, p.quadro ? y(alto) < -0.98 : Math.abs(y(pe) + 0.85) < 0.01 && Math.abs(y(BERCO)) < 0.1]).toEqual([p.id, true]);
    }));
  });
  test('o dinheiro entra no fundo dentro do quadro, também no celular em pé', () => {
    const p = PLANOS.find(({ id }) => id === 'fundo');
    [390 / 844, 360 / 640].forEach((aspecto) => {
      const v = voo(p, NO_FUNDO, true, aspecto), { centro, raio } = corpo('Jupiter');
      const direita = new THREE.Vector3(1, 0, 0).applyQuaternion(v.giro), adiante = new THREE.Vector3(0, 0, -1).applyQuaternion(v.giro);
      const entrada = direita.multiplyScalar(0.86).addScaledVector(adiante, -0.45).normalize().multiplyScalar(1.06 * raio).add(centro);
      expect([aspecto, naTela(v, entrada, aspecto).x < 0.8]).toEqual([aspecto, true]);
    });
  });
});

test('numa tela quase quadrada, a tela da cabine vista de perto cabe inteira', () => {
  const T = (a) => Math.tan(THREE.MathUtils.degToRad(a / 2));
  ['um-dia', 'comite'].map((qual) => PLANOS.find(({ id }) => id === qual)).forEach((p) => {
    const larga = quadroDeDentro(p, p.ate - 0.1, false, 16 / 9), quadrada = quadroDeDentro(p, p.ate - 0.1, false, 4 / 3);
    expect(T(quadrada.fov) * (4 / 3)).toBeGreaterThan(T(larga.fov) * (16 / 9) * 0.99);
  });
});

test('cada plano pertence a uma parada só, do começo ao fim: a cena é armada uma vez, no corte', () => {
  PLANOS.filter((p) => !p.trilho).forEach((p) => {
    const paradas = new Set(Array.from({ length: 41 }, (_, k) => paradaEm(Math.min(p.de + ((p.ate - p.de) * k) / 40, p.ate - 1e-6))));
    expect([p.id, paradas.size]).toEqual([p.id, 1]);
  });
});

test('no fim, ele cabe inteiro no quadro, da mão erguida às botas, acima da legenda, com a Terra acesa atrás', () => {
  const plano = PLANOS.find(({ comandante }) => comandante), { vira, terra: deLado, terraEmPe } = plano.comandante, { centro: terra, raio } = corpo('Earth'), { f, r } = referencial(terra, vira);
  const daNave = ([longe, lado, alto]) => terra.clone().addScaledVector(f, -longe * raio).addScaledVector(r, -lado * raio).add(new THREE.Vector3(0, -alto * raio, 0)), em = (nave, [a, b, c]) => nave.clone().addScaledVector(f, a).addScaledVector(r, b).add(new THREE.Vector3(0, c, 0));
  const dele = { mao: [0.30, -0.12, 0.16], capacete: [0.28, 0, 0.13], botas: [0.37, 0.07, -0.21], outraMao: [0.42, 0.08, 0.0] }; // a soleira fica a 0,29 do eixo da nave e 0,14 abaixo do meio dela (escotilha.js)
  [[false, 16 / 9], [false, 4 / 3], [true, 390 / 844]].forEach(([emPe, aspecto]) => [0, 1].forEach((u) => {
    const nave = daNave(emPe ? terraEmPe : deLado), v = vooDoComandante(plano.comandante, u, nave, emPe);
    Object.entries(dele).forEach(([qual, onde]) => { const { x, y, z } = naTela(v, em(nave, onde), aspecto); expect([qual, aspecto, z < 0 && Math.abs(x) < 0.92 && y > -0.70 && y < 0.90]).toEqual([qual, aspecto, true]); });
  }));
  const nave = daNave(deLado), v = vooDoComandante(plano.comandante, 0.5, nave, false), paraA = terra.clone().sub(v.pos), { x } = naTela(v, terra, 16 / 9);
  expect(nave.distanceTo(terra)).toBeGreaterThan(raio * 1.5); expect(paraA.length()).toBeLessThan(raio * 4); // nem dentro dela, nem ela pequena
  expect(x).toBeLessThan(-0.2); expect(x).toBeGreaterThan(-0.9); // à esquerda dele, e não tapada pela nave
  expect(THREE.MathUtils.radToDeg(terra.clone().negate().angleTo(v.pos.clone().sub(terra)))).toBeLessThan(80); // o lado de cá está aceso
});
test('sem o comandante, o contraplano vira a vista da cadeira', () => {
  Object.values(SEM_PILOTO).forEach((p) => {
    const q = quadroDeDentro(p, (p.de + p.ate) / 2, false);
    expect(p.piloto).toBeNull();
    expect([q.vira, q.frente]).toEqual([0, 0]);
  });
  expect(Object.keys(SEM_PILOTO).length).toBeGreaterThan(8);
});
