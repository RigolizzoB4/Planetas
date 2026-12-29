// Duas formas novas no traje, para o fim do filme: 'sentado', na beira da escotilha, com o braço direito erguido, e 'aceno', o antebraço de um lado ao outro.
// O braço dobra pela distância andada na malha a partir da boca da manga: em linha reta, a lateral do tronco iria junto.
// Uso, por último, depois de pernas_soltas: node sentar.mjs <astronauta.glb> <saida.glb>   (precisa das ferramentas de tools/blender)
import { createRequire } from 'module';

// Vetores, na medida do traje em pé (1,94 de altura): +x é o lado esquerdo dele, +y o alto e +z a frente
const soma = (a, b, u = 1) => a.map((v, e) => v + b[e] * u), menos = (a, b) => soma(a, b, -1), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], longe = (a, b) => Math.hypot(...menos(a, b));
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], um = (a) => a.map((v) => v / Math.hypot(...a)), media = (l) => l.reduce((s, p) => soma(s, p), [0, 0, 0]).map((v) => v / l.length);
const macio = (x, a, b) => { const u = Math.min(Math.max((x - a) / (b - a), 0), 1); return u * u * (3 - 2 * u); };
const girar = (v, eixo, a) => { const c = Math.cos(a), s = Math.sin(a), q = cruz(eixo, v), d = dot(eixo, v) * (1 - c); return v.map((x, e) => x * c + q[e] * s + eixo[e] * d); };
const deAte = (a, b) => [um(cruz(a, b)), Math.acos(Math.min(Math.max(dot(um(a), um(b)), -1), 1))], rad = (g) => (g * Math.PI) / 180;

// P e N: os pontos e as normais da malha inteira; T: os triângulos. Devolve, por ponto, quanto cada forma o desloca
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
  const QUADRIL = 54, JOELHO = 34, ABRE = 7;
  function sentar(r, passo) {
    if (r[1] > -0.02 && r[2] > 0.13) return; // a mão, na frente do quadril
    [-1, 1].forEach((l) => {
      if (r[0] * l <= 0) return;
      const J = [l * 0.15, -0.05, -0.07], K = [l * 0.18, -0.40, 0.10], canela = um([0, -1, -0.28]);
      if (r[1] < -0.15) passo(K, [1, 0, 0], rad(JOELHO) * macio(dot(menos(r, K), canela), -0.10, 0.10));
      const w = macio(-(r[1] + 0.02 - 0.25 * (r[2] + 0.07)), -0.10, 0.16);
      passo(J, [1, 0, 0], -rad(QUADRIL) * w); passo(J, [0, 1, 0], rad(l * ABRE) * w);
    });
  }
  // O braço direito: o ombro leva o cotovelo para o lado, e o antebraço sobe, com a palma para a frente
  const manga = borda(CASCA, [-0.31, 0.42, 0.08]), PUNHO = [-0.275, 0.207, 0.405], OMBRO = [-0.215, 0.545, -0.03], COTOVELO = [-0.290, 0.452, 0.061], PARA_O_LADO = [-0.80, -0.05, 0.30], PARA_CIMA = um([-0.10, 0.97, 0.20]);
  const doBraco = (i) => peca[i] === LUVA || peca[i] === FOLE, antebraco = um(menos(media(todos.filter((i) => peca[i] === LUVA).map((i) => P[i])), COTOVELO));
  const [eixoO, angO] = deAte(menos(COTOVELO, OMBRO), PARA_O_LADO), cotovelo = soma(OMBRO, girar(menos(COTOVELO, OMBRO), eixoO, angO)), [eixoC, angC] = deAte(girar(antebraco, eixoO, angO), PARA_CIMA);
  const daCasca = todos.filter((i) => peca[i] === CASCA && P[i][0] < -0.1);
  function pesoDoOmbro(i) {
    if (doBraco(i)) return 1;
    if (peca[i] === CASCA) return 1 - macio(manga.ate(i), 0.03, 0.22);
    const [x, y, z] = P[i]; if (x > -0.16 || y < 0.30 || y > 0.72 || z > 0.2 || z < -0.13) return 0;
    const perto = maisPerto(daCasca, P[i]); return longe(P[perto], P[i]) < 0.03 ? pesoDoOmbro(perto) : 0; // a marca e a faixa, presas na manga
  }
  const pesos = todos.map((i) => { const o = pesoDoOmbro(i); return [o, peca[i] === LUVA ? 1 : doBraco(i) || (peca[i] === CASCA && o > 0.6) ? macio(dot(menos(P[i], COTOVELO), antebraco), -0.02, 0.16) : 0]; });
  function erguer(i, passo, balanco) {
    const [o, c] = pesos[i]; if (!o) return;
    if (peca[i] === LUVA) passo(PUNHO, [1, 0, 0], -rad(30) * macio(dot(menos(P[i], PUNHO), um([0, -0.5, 0.85])), -0.015, 0.03)); // a mão, que pendia, endireita
    passo(OMBRO, eixoO, angO * o); passo(cotovelo, eixoC, angC * c); passo(cotovelo, PARA_CIMA, rad(25) * macio(c, 0.3, 1)); passo(cotovelo, [0, 0, 1], rad(balanco) * c);
  }
  const bocas = CALCAS.map(({ calca, coxa }, n) => ({ calca, coxa: todos.filter((i) => coxa.includes(peca[i])), ...borda(calca, [n ? 0.15 : -0.15, -0.20, -0.05]) }));
  function pose(balanco) {
    const p = P.map((v) => [...v]), nor = N.map((v) => [...v]);
    todos.forEach((i) => { const passo = (c, eixo, a) => { if (a) { p[i] = soma(c, girar(menos(p[i], c), eixo, a)); nor[i] = girar(nor[i], eixo, a); } }; sentar(P[i], passo); erguer(i, passo, balanco); });
    // A boca de cada perna da calça se fecha sobre a coxa: dobrada para a frente, ela mostrava o vazio
    bocas.forEach(({ calca, coxa, laco, ate }) => {
      const vai = new Map(laco.map((i) => { const alvo = coxa.reduce((m, j) => (longe(p[j], p[i]) < longe(p[m], p[i]) ? j : m), coxa[0]); return [i, menos(p[alvo], p[i])]; }));
      todos.filter((i) => peca[i] === calca && ate(i) < 0.10).forEach((i) => { p[i] = soma(p[i], vai.get(maisPerto(laco, P[i])), 1.04 * (1 - macio(ate(i), 0, 0.10))); });
    });
    return { p, nor };
  }
  const parada = pose(0), [paraFora, paraDentro] = [pose(15), pose(-15)];
  return [
    { nome: 'sentado', p: todos.map((i) => menos(parada.p[i], P[i])), n: todos.map((i) => menos(parada.nor[i], N[i])) },
    { nome: 'aceno', p: todos.map((i) => menos(paraFora.p[i], paraDentro.p[i]).map((v) => v / 2)), n: todos.map((i) => menos(paraFora.nor[i], paraDentro.nor[i]).map((v) => v / 2)) }
  ];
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
  const formas = formasDo(P, N, T);
  prims.forEach((prim, q) => formas.forEach(({ p, n }) => {
    const total = prim.getAttribute('POSITION').getCount(), dados = { POSITION: new Float32Array(total * 3), NORMAL: new Float32Array(total * 3) }, alvo = doc.createPrimitiveTarget();
    for (let i = 0; i < total; i++) { const d = p[inicio[q] + i]; if (Math.hypot(...d) > 1e-5) { dados.POSITION.set(d.map((v) => v / k), i * 3); dados.NORMAL.set(n[inicio[q] + i], i * 3); } }
    Object.entries(dados).forEach(([nome, v]) => alvo.setAttribute(nome, doc.createAccessor().setType('VEC3').setArray(v).setBuffer(raiz.listBuffers()[0]))); prim.addTarget(alvo);
  }));
  raiz.listMeshes().forEach((m) => { const n = m.listPrimitives()[0].listTargets().length; m.setWeights(Array(n).fill(0)); m.setExtras({ ...m.getExtras(), targetNames: [...Array(n - 2).fill('braco'), ...formas.map(({ nome }) => nome)] }); });
  console.log(formas.map(({ nome, p }) => `${nome}: ${p.filter((d) => Math.hypot(...d) > 1e-5).length}`).join(', '), 'pontos, de', P.length);
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(process.argv[3], doc);
}
