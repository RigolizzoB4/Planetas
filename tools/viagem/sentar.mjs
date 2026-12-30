// O traje para o fim do filme: a forma 'sentado', na beira da escotilha, com o braço direito à frente e a palma para cima; e, em cada ponto, _RIG: quanto ele acompanha o ombro,
// o cotovelo, o punho e o joelho. Com isso, elenco.js mexe as juntas de verdade: as pernas balançam, e a mão chama para dentro. Onde cada junta fica vai junto, no arquivo.
// O braço dobra pela distância andada na malha a partir da boca da manga: em linha reta, a lateral do tronco iria junto.
// Uso, por último, depois de pernas_soltas (ou no arquivo que ela já fez): node sentar.mjs <astronauta.glb> <saida.glb>   (precisa das ferramentas de tools/blender)
import { createRequire } from 'module';

// Vetores, na medida do traje em pé (1,94 de altura): +x é o lado esquerdo dele, +y o alto e +z a frente
const soma = (a, b, u = 1) => a.map((v, e) => v + b[e] * u), menos = (a, b) => soma(a, b, -1), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], longe = (a, b) => Math.hypot(...menos(a, b));
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], um = (a) => a.map((v) => v / Math.hypot(...a)), media = (l) => l.reduce((s, p) => soma(s, p), [0, 0, 0]).map((v) => v / l.length);
const macio = (x, a, b) => { const u = Math.min(Math.max((x - a) / (b - a), 0), 1); return u * u * (3 - 2 * u); };
const girar = (v, eixo, a) => { const c = Math.cos(a), s = Math.sin(a), q = cruz(eixo, v), d = dot(eixo, v) * (1 - c); return v.map((x, e) => x * c + q[e] * s + eixo[e] * d); };
const deAte = (a, b) => [um(cruz(a, b)), Math.acos(Math.min(Math.max(dot(um(a), um(b)), -1), 1))], rad = (g) => (g * Math.PI) / 180;

// O braço que chama: para onde vai do ombro ao cotovelo; e o antebraço, aberto para quem olha e recolhido na frente do peito: para cima, ao lado do capacete, seria um aceno.
// A forma guarda o meio do caminho, e cada lado do gesto deforma metade
const BRACO = um([-0.72, -0.62, 0.42]), ESTENDE = um([-0.66, -0.06, 0.75]), DOBRA = um([0.50, 0.15, 0.74]), MEIO = um(soma(ESTENDE, DOBRA)), TORCE = 180; // TORCE: a mão vira, e a palma, que olhava para baixo, fica para cima
// P e N: os pontos e as normais da malha inteira; T: os triângulos. Devolve, por ponto, quanto a forma o desloca e quanto ele acompanha cada junta; e onde elas ficam
export function formasDo(P, N, T) {
  // Pontos no mesmo lugar são o mesmo (dono), e o que se toca é a mesma peça
  const vistos = new Map(), dono = P.map((p, i) => { const c = p.map((v) => Math.round(v * 2e4)).join(); if (!vistos.has(c)) vistos.set(c, i); return vistos.get(c); });
  const juntar = (n) => { const pai = Array.from({ length: n }, (_, i) => i), achar = (i) => { while (pai[i] !== i) i = pai[i] = pai[pai[i]]; return i; }; return { achar, unir: (a, b) => { pai[achar(a)] = achar(b); } }; };
  const grupos = juntar(P.length);
  for (let t = 0; t < T.length; t += 3) { grupos.unir(dono[T[t]], dono[T[t + 1]]); grupos.unir(dono[T[t]], dono[T[t + 2]]); }
  const peca = dono.map((d) => grupos.achar(d)), maisPerto = (lista, p) => lista.reduce((m, i) => (longe(P[i], p) < longe(P[m], p) ? i : m), lista[0]);
  const todos = P.map((_, i) => i), pecaEm = (p) => peca[maisPerto(todos, p)];
  const CASCA = pecaEm([0.265, 0.309, -0.119]), LUVA = pecaEm([-0.220, 0.070, 0.508]), FOLE = pecaEm([-0.388, 0.349, 0.136]); // o tronco com as mangas, a luva direita e o antebraço direito
  const CALCAS = [[[-0.269, -0.080, -0.126], [-0.198, -0.236, -0.138], [-0.198, -0.420, 0.176]], [[0.270, -0.081, -0.127], [0.199, -0.248, -0.110], [0.173, -0.349, 0.259]]].map(([calca, ...coxa]) => ({ calca: pecaEm(calca), coxa: coxa.map(pecaEm) }));

  // As ligações de uma peça; a borda solta dela mais perto de um ponto; e a distância de cada ponto dela até essa borda, andando pela malha
  function malhaDe(qual) {
    const lados = new Map(), viz = new Map(), liga = (a, b) => { const c = a < b ? `${a},${b}` : `${b},${a}`; lados.set(c, (lados.get(c) || 0) + 1); [[a, b], [b, a]].forEach(([x, y]) => (viz.get(x) || viz.set(x, new Set()).get(x)).add(y)); };
    for (let t = 0; t < T.length; t += 3) if (peca[T[t]] === qual) { const [a, b, c] = [0, 1, 2].map((q) => dono[T[t + q]]); liga(a, b); liga(b, c); liga(c, a); }
    return { viz, soltas: [...lados].filter(([, n]) => n === 1).map(([c]) => c.split(',').map(Number)) };
  }
  function borda(qual, perto) {
    const { viz, soltas } = malhaDe(qual), g = juntar(P.length), lacos = new Map(); soltas.forEach(([a, b]) => g.unir(a, b));
    new Set(soltas.flat()).forEach((i) => { const c = g.achar(i); (lacos.get(c) || lacos.set(c, []).get(c)).push(i); });
    const laco = [...lacos.values()].filter((l) => l.length > 8).sort((a, b) => longe(media(a.map((i) => P[i])), perto) - longe(media(b.map((i) => P[i])), perto))[0];
    const ate = new Map(laco.map((i) => [i, 0])), fila = new Set(laco);
    while (fila.size) { let i = null; fila.forEach((j) => { if (i === null || ate.get(j) < ate.get(i)) i = j; }); fila.delete(i); viz.get(i).forEach((j) => { const d = ate.get(i) + longe(P[i], P[j]); if (d < (ate.get(j) ?? 9) && d < 0.5) { ate.set(j, d); fila.add(j); } }); }
    return { laco, ate: (i) => ate.get(dono[i]) ?? 9 };
  }

  // As pernas: a coxa sobe para a frente, o joelho dobra, e os dois se abrem um pouco
  const QUADRIL = 54, JOELHO = 34, ABRE = 7, joelho = (l) => [l * 0.18, -0.40, 0.10], CANELA = um([0, -1, -0.28]), daCanela = (r, l) => (r[1] < -0.15 ? macio(dot(menos(r, joelho(l)), CANELA), -0.10, 0.10) : 0), daMao = (r) => r[1] > -0.02 && r[2] > 0.13; // a mão, na frente do quadril
  function sentar(r, passo) {
    if (daMao(r)) return;
    [-1, 1].forEach((l) => {
      if (r[0] * l <= 0) return;
      const J = [l * 0.15, -0.05, -0.07]; passo(joelho(l), [1, 0, 0], rad(JOELHO) * daCanela(r, l));
      const w = macio(-(r[1] + 0.02 - 0.25 * (r[2] + 0.07)), -0.10, 0.16);
      passo(J, [1, 0, 0], -rad(QUADRIL) * w); passo(J, [0, 1, 0], rad(l * ABRE) * w);
    });
  }
  // O braço direito
  const manga = borda(CASCA, [-0.31, 0.42, 0.08]), PUNHO = [-0.275, 0.207, 0.405], OMBRO = [-0.215, 0.545, -0.03], COTOVELO = [-0.290, 0.452, 0.061];
  const doBraco = (i) => peca[i] === LUVA || peca[i] === FOLE, antebraco = um(menos(media(todos.filter((i) => peca[i] === LUVA).map((i) => P[i])), COTOVELO));
  const [eixoO, angO] = deAte(menos(COTOVELO, OMBRO), BRACO), cotovelo = soma(OMBRO, girar(menos(COTOVELO, OMBRO), eixoO, angO)), [eixoC, angC] = deAte(girar(antebraco, eixoO, angO), MEIO);
  // A mão vira em volta do eixo do canhão da luva, da boca dele ao pulso: em volta de outro, a boca sairia de cima da manga
  const daLuva = todos.filter((i) => peca[i] === LUVA).map((i) => P[i]), noPulso = daLuva.filter((r) => { const d = dot(menos(r, COTOVELO), antebraco); return d > 0.34 && d < 0.40; }), BOCA = media(borda(LUVA, [-0.28, 0.33, 0.21]).laco.map((i) => P[i])), DA_LUVA = um(menos(media(noPulso), BOCA));
  const daCasca = todos.filter((i) => peca[i] === CASCA && P[i][0] < -0.1);
  function pesoDoOmbro(i) {
    if (doBraco(i)) return 1;
    if (peca[i] === CASCA) return 1 - macio(manga.ate(i), 0.03, 0.22);
    const [x, y, z] = P[i]; if (x > -0.16 || y < 0.30 || y > 0.72 || z > 0.2 || z < -0.13) return 0;
    const perto = maisPerto(daCasca, P[i]); return longe(P[perto], P[i]) < 0.03 ? pesoDoOmbro(perto) : 0; // a marca e a faixa, presas na manga
  }
  const pesos = todos.map((i) => { const o = pesoDoOmbro(i); return [o, peca[i] === LUVA ? 1 : doBraco(i) || (peca[i] === CASCA && o > 0.6) ? macio(dot(menos(P[i], COTOVELO), antebraco), -0.02, 0.16) : 0]; });
  function erguer(i, passo) {
    const [o, c] = pesos[i]; if (!o) return;
    if (peca[i] === LUVA) { passo(PUNHO, [1, 0, 0], -rad(30) * macio(dot(menos(P[i], PUNHO), um([0, -0.5, 0.85])), -0.015, 0.03)); passo(BOCA, DA_LUVA, rad(TORCE)); } // a mão, que pendia, endireita e vira
    passo(OMBRO, eixoO, angO * o); passo(cotovelo, eixoC, angC * c);
  }
  const bocas = CALCAS.map(({ calca, coxa }, n) => ({ calca, coxa: todos.filter((i) => coxa.includes(peca[i])), ...borda(calca, [n ? 0.15 : -0.15, -0.20, -0.05]) }));
  function pose() {
    const p = P.map((v) => [...v]), nor = N.map((v) => [...v]);
    todos.forEach((i) => { const passo = (c, eixo, a) => { if (a) { p[i] = soma(c, girar(menos(p[i], c), eixo, a)); nor[i] = girar(nor[i], eixo, a); } }; sentar(P[i], passo); erguer(i, passo); });
    // A boca de cada perna da calça se fecha sobre a coxa: dobrada para a frente, ela mostrava o vazio
    bocas.forEach(({ calca, coxa, laco, ate }) => {
      const vai = new Map(laco.map((i) => { const alvo = coxa.reduce((m, j) => (longe(p[j], p[i]) < longe(p[m], p[i]) ? j : m), coxa[0]); return [i, menos(p[alvo], p[i])]; }));
      todos.filter((i) => peca[i] === calca && ate(i) < 0.10).forEach((i) => { p[i] = soma(p[i], vai.get(maisPerto(laco, P[i])), 1.04 * (1 - macio(ate(i), 0, 0.10))); });
    });
    return { p, nor };
  }
  const { p, nor } = pose(), anda = (r, ...passos) => passos.reduce((v, [c, eixo, a]) => soma(c, girar(menos(v, c), eixo, a)), r), noBraco = [[OMBRO, eixoO, angO], [cotovelo, eixoC, angC]];
  const joelhos = [-1, 1].map((l) => { let k = joelho(l); sentar(k, (c, eixo, a) => { k = anda(k, [c, eixo, a]); }); return k; });
  return {
    sentado: { p: todos.map((i) => menos(p[i], P[i])), n: todos.map((i) => menos(nor[i], N[i])) },
    rig: todos.map((i) => [...pesos[i], peca[i] === LUVA ? macio(dot(menos(P[i], PUNHO), antebraco), -0.03, 0.035) : 0, daMao(P[i]) || pesos[i][0] ? 0 : daCanela(P[i], Math.sign(P[i][0]) || 1)]),
    juntas: { ombro: OMBRO, cotovelo, punho: anda(PUNHO, [BOCA, DA_LUVA, rad(TORCE)], ...noBraco), joelhos, eixo: um(cruz(ESTENDE, DOBRA)), meia: deAte(ESTENDE, DOBRA)[1] / 2 } // eixo e meia: o antebraço vai de -meia, estendido, a +meia, dobrado
  };
}

if (process.argv[2]) {
  const pacotes = createRequire(new URL('../blender/package.json', import.meta.url));
  const { NodeIO } = pacotes('@gltf-transform/core'), { ALL_EXTENSIONS } = pacotes('@gltf-transform/extensions');
  const { dequantize, meshopt } = pacotes('@gltf-transform/functions'), { MeshoptDecoder, MeshoptEncoder } = pacotes('meshoptimizer');
  await MeshoptDecoder.ready; await MeshoptEncoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
  const doc = await io.read(process.argv[2]);
  await doc.transform(dequantize());
  const raiz = doc.getRoot(), M = raiz.listNodes().find((n) => n.getMesh()).getWorldMatrix(), k = Math.hypot(M[0], M[1], M[2]);
  const prims = raiz.listMeshes().flatMap((m) => m.listPrimitives()), P = [], N = [], T = [], inicio = [];
  prims.forEach((prim) => {
    const pos = prim.getAttribute('POSITION'), nor = prim.getAttribute('NORMAL'), ind = prim.getIndices(), base = P.length;
    inicio.push(base);
    for (let n = 0; n < pos.getCount(); n++) { P.push(pos.getElement(n, []).map((v, e) => v * k + M[12 + e])); N.push(nor.getElement(n, [])); }
    for (let n = 0; n < ind.getCount(); n++) T.push(base + ind.getScalar(n));
  });
  const { sentado, rig, juntas } = formasDo(P, N, T), novo = (tipo, dados) => doc.createAccessor().setType(tipo).setArray(dados).setBuffer(raiz.listBuffers()[0]);
  prims.forEach((prim, q) => {
    prim.listTargets().slice(1).forEach((alvo) => { prim.removeTarget(alvo); alvo.dispose(); }); // as de uma vez anterior; a primeira é o braço baixo, de braco_que_segura
    const total = prim.getAttribute('POSITION').getCount(), dados = { POSITION: new Float32Array(total * 3), NORMAL: new Float32Array(total * 3) }, pesos = new Uint8Array(total * 4), alvo = doc.createPrimitiveTarget();
    for (let i = 0; i < total; i++) { const d = sentado.p[inicio[q] + i]; pesos.set(rig[inicio[q] + i].map((v) => Math.round(v * 255)), i * 4); if (Math.hypot(...d) > 1e-5) { dados.POSITION.set(d.map((v) => v / k), i * 3); dados.NORMAL.set(sentado.n[inicio[q] + i], i * 3); } }
    Object.entries(dados).forEach(([nome, v]) => alvo.setAttribute(nome, novo('VEC3', v))); prim.addTarget(alvo);
    if (pesos.some(Boolean)) prim.setAttribute('_RIG', novo('VEC4', pesos).setNormalized(true));
  });
  raiz.listMeshes().forEach((m) => { m.setWeights([0, 0]); m.setExtras({ targetNames: ['braco', 'sentado'], juntas }); });
  console.log('sentado:', sentado.p.filter((d) => Math.hypot(...d) > 1e-5).length, 'pontos, de', P.length, JSON.stringify(juntas, (_, v) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v)));
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(process.argv[3], doc);
}
