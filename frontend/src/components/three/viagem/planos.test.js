import fs from 'fs';
import path from 'path';
import * as THREE from 'three';
import { CAPITULOS, INICIO, TOTAL, falaEm } from './capitulos';
import { PARTIDA, NAVE } from './voo';
import { BERCO, LUZ_FALSA, palavra, PLANOS, PAINEL_DOS_CURSOS, SEM_PILOTO, DINHEIRO, TOQUE, CONFERE, FALSA, DIVIDE, NO_FUNDO, PAGOU, PASSA, APAGA, LIGA, CHEGOU, VENCE, ATRASO, NOSSA, COBRA, ATENDE, APROVADA, planoEm, gestoEm, fotoDe, paradaEm, quadroDeDentro, vooDeFora, vooDaSonda, vooDaJanela, vooNoCinturao, vooFinal } from './planos';
import { noGlobo } from './cidade';

// Os corpos onde o filme os põe: raio da órbita e do corpo
const CORPOS = { Mercury: [20, 0.38], Earth: [36, 1], Moon: [48, 0.6], Mars: [48, 0.53], Jupiter: [84, 2.8], Saturn: [116, 2.3], Uranus: [148, 1.6], Pluto: [200, 0.18] };
const corpo = (chave) => {
  if (chave === 'Sun') return { centro: new THREE.Vector3(), raio: 5.5 };
  if (chave.startsWith('Curso')) return { centro: corpo('Mars').centro.add(new THREE.Vector3(0.7, 0.2, 0.5)), raio: 0.12 };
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
const emCada = (f) => PLANOS.forEach((p) => [0.02, 0.25, 0.5, 0.75, 0.98].forEach((u) => f(p, p.de + (p.ate - p.de) * u, u)));

describe('montagem', () => {
  test('os planos cobrem a viagem inteira, sem buraco, e nenhum se arrasta', () => {
    expect(PLANOS[0].de).toBe(0);
    expect(PLANOS[PLANOS.length - 1].ate).toBe(TOTAL);
    PLANOS.forEach((p, n) => {
      if (n) expect(p.de).toBeCloseTo(PLANOS[n - 1].ate, 6);
      expect(p.ate - p.de).toBeGreaterThan(1.1);
      if (!p.final && !p.trilho && !['partida', 'folha-paga'].includes(p.id)) expect(p.ate - p.de).toBeLessThan(8); // o texto da abertura e o dia que nasce precisam do tempo deles
      else expect(p.ate - p.de).toBeLessThan(20);
    });
  });
  test('cada plano tem um jeito só de ser filmado', () => {
    PLANOS.forEach((p) => expect([p.dentro, p.fora, p.sonda, p.cinturao, p.comandante, p.final, p.trilho].filter(Boolean)).toHaveLength(1));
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
      const t = p.de + (p.ate - p.de) * 0.72, v = voo(p, t, emPe, aspecto), { x, y, z } = naTela(v, v.nave, aspecto);
      expect([p.id, aspecto, z < 0 && Math.abs(x) < 1 && Math.abs(y) < 0.85]).toEqual([p.id, aspecto, true]);
      if (p.fora) expect([p.id, Math.abs(v.rumo.clone().applyQuaternion(v.giro.clone().invert()).z) < 0.5]).toEqual([p.id, true]);
    }));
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
    conferir(CONFERE, 'confere', 0.4, 2); conferir(FALSA, 'fria', 1.2, 0.8); // a conferência esfria a luz falsa, com as duas na janela; de fora, ela se apaga
    conferir(APROVADA, 'aprovada', 0.2, 1.5);
    conferir(DIVIDE, 'jupiter-dentro', 0.3, 2.3); // o dinheiro do fundo sai de Júpiter e passa por cima da nave
    conferir(TOQUE, 'fabrica', 1.1, 2); // toca o telhado, e o galpão acende
    conferir(PAGOU, 'paga', 2, 1.2); // o celular do comprador confirma, e o dinheiro sobe dele
    conferir(CHEGOU, 'doca', 0.1, 1); conferir(LIGA, 'ligacao', 0.6, 1.8); // a doca acende na mercadoria; depois, o celular toca, e ele responde
    conferir(NO_FUNDO, 'fundo', 0.9, 0.5); // e entra em Júpiter, direto
    conferir(PASSA, 'virou', 0.4, 0.8); conferir(APAGA, 'ouro', 0.9, 0.2); // sem voz, na nave, o vermelho acaba; a venda é dinheiro, no rosto dele, e se apaga
    conferir(VENCE + 0.9, 'espera', 1, 1.2); conferir(ATRASO, 'alerta', 0.2, 1.8); // no dia noventa, um segundo e tanto de nada; e a cabine fica vermelha, com todas as luzes na janela
    conferir(NOSSA, 'e-nossa', 0.1, 0.9); conferir(COBRA, 'cobra', 0.1, 1.4); conferir(ATENDE, 'cobra', 0.6, 1.2); // é a nossa, de perto; o celular dele toca de novo, e ele atende
    conferir(palavra('comercial', 2, 'três'), 'tres-dias', 0.4, 0.8); conferir(palavra('checagem', 4, 'custou'), 'um-dia', 0.4, 1.5); // o relógio anda na tela, com a voz
  });
  test('as duas esperas sem voz são no rosto do comandante, e duram o bastante para dar medo', () => {
    [['comite', APROVADA], ['espelho', CONFERE]].forEach(([id, ate]) => {
      const p = PLANOS.find((x) => x.id === id), falas = CAPITULOS.flatMap((c) => c.falas), antes = Math.max(...falas.filter((f) => f.fim < ate - 0.5).map((f) => f.fim));
      expect([id, Boolean(p.piloto), ate - antes > 2.2, p.ate <= ate, p.ate - Math.max(p.de, antes) > 1.8]).toEqual([id, true, true, true, true]);
    });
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
    expect(cortes).toBe(PLANOS.length + 4); // os planos, com a chegada em cinco fotos e o celular do comprador em duas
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
  const noCodigo = fontes.flatMap((texto) => [...texto.matchAll(/palavra\('(\w+)', (\d+), '([^']+)'\)/g)].map(([, id, n, trecho]) => [id, Number(n), trecho]));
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

describe('painel dos cursos', () => {
  test('entra e sai em cortes, uma vez por parada, e deixa livre a hora do dinheiro', () => {
    const cortes = PLANOS.flatMap(({ de, ate }) => [de, ate]);
    const quais = Object.entries(PAINEL_DOS_CURSOS).filter(([, x]) => x);
    expect(quais.map(([id]) => id)).toEqual(['comercial', 'credito', 'checagem', 'mesa', 'entrega', 'monitoramento', 'ri', 'academia']);
    quais.forEach(([, [de, ate]], n) => { expect(cortes).toContain(de); expect(cortes).toContain(ate); expect(ate - de).toBeGreaterThan(2.5); if (n) expect(de).toBeGreaterThanOrEqual(quais[n - 1][1][1]); });
    expect(PAINEL_DOS_CURSOS.mesa[1]).toBeLessThan(DINHEIRO - 1);
  });
  test('com o painel aberto, a tela do meio da cabine vai para a esquerda; em pé, fica no meio', () => {
    const p = PLANOS.find(({ id }) => id === 'lua-dentro'), t = p.de + 1;
    expect(quadroDeDentro(p, t, false).vira).toBeLessThan(-5);
    expect(quadroDeDentro(p, t, true).vira).toBe(0);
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
  test('as duas luzes iguais, lado a lado, quando a Dora avisa', () => {
    ['duas', 'confere'].map((qual) => PLANOS.find(({ id }) => id === qual)).forEach((p) => TELAS.forEach((aspecto) => [p.de, p.ate].forEach((t) => {
      const [nossa, falsa] = [BERCO, LUZ_FALSA].map((luz) => daCabine(p, t, luz, aspecto));
      expect([aspecto, [nossa, falsa].every(({ x, y }) => Math.abs(x) < 0.86 && Math.abs(y) < ALTO), (falsa.x - nossa.x) * Math.max(aspecto, 1) > 0.3]).toEqual([aspecto, true, true]);
    })));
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

test('numa tela quase quadrada, a tela da cabine vista de lado cabe inteira', () => {
  const p = PLANOS.find(({ id }) => id === 'lua-dentro'), T = (a) => Math.tan(THREE.MathUtils.degToRad(a / 2));
  const larga = quadroDeDentro(p, p.ate - 0.1, false, 16 / 9), quadrada = quadroDeDentro(p, p.ate - 0.1, false, 4 / 3);
  expect(T(quadrada.fov) * (4 / 3)).toBeGreaterThan(T(larga.fov) * (16 / 9) * 0.99);
});

test('cada plano pertence a uma parada só, do começo ao fim: a cena é armada uma vez, no corte', () => {
  PLANOS.filter((p) => !p.trilho).forEach((p) => {
    const paradas = new Set(Array.from({ length: 41 }, (_, k) => paradaEm(Math.min(p.de + ((p.ate - p.de) * k) / 40, p.ate - 1e-6))));
    expect([p.id, paradas.size]).toEqual([p.id, 1]);
  });
});

test('sem o comandante, o contraplano vira a vista da cadeira', () => {
  Object.values(SEM_PILOTO).forEach((p) => {
    const q = quadroDeDentro(p, (p.de + p.ate) / 2, false);
    expect(p.piloto).toBeNull();
    expect([q.vira, q.frente]).toEqual([0, 0]);
  });
  expect(Object.keys(SEM_PILOTO)).toEqual(['piloto', 'comite', 'espelho', 'vigia', 'nossa', 'ouro']);
});
