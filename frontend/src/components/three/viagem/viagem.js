// Direção da viagem guiada: junta o relógio, a lista de planos, o voo da câmera, a cabine e as luzes da história.
import * as THREE from 'three';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass';
import { semAnimacao } from '../../../lib/tela';
import { criarFolego } from '../../../lib/respiro';
import { agora } from './relogio';
import { CAPITULOS, INICIO, TOTAL, capituloEm, falaEm, falaDe } from './capitulos';
import { luzPrincipal, luzNoVisor, contraluz, beiraDoTraje, beiraDaTerra, ondeEstaOSol, ondeEstaATerra, chaveDoTraje, penumbraDoTraje, diretaDoTraje, grao } from '../acabamento';
import { vooEm, vooDoComandante, eixoEm, referencial, lenteDaAbertura, amanhecerEm, terraEm, ABERTURA, ATRAVESSA, ENTREGA, NAVE_APARECE, TELA_EM_PE } from './voo';
import {
  PLANOS, SEM_PILOTO, paradaEm, planoEm, fotoDe, quadroDeDentro, vooDeFora, vooDaChegada, vooDaSonda, vooDaJanela, vooFinal, vooNoCinturao, eixosDoSol, direcaoDe, andamento, avanco,
  palavra, falha, CINTURAO, PARTEM, RECUA, CHEGA, DIVIDE, TOQUE, NEGOU, FALSA, FALHAS, GARANTE, ASSINA, SELA, TRAVA, LIBERA, APROVADA, UMA_PAGA, ATRASO, NOSSA, PAGOU, PASSA, APAGA, PRIMEIRA, LIGA, RESPONDE, CHEGOU, COBRA, ATENDE, PROVAS, ASSINATURA, ENTREGOU, EU_PAGO, NO_REGISTRO, DIA_92, gestoEm
} from './planos';
import { carregarEscotilha, criarEscotilha, prepararCasco } from './escotilha';
import { carregarCabine } from './cabine';
import { CAMADA_DA_NAVE, carregarAstronauta, criarDuble, criarCarga, criarCarteira } from './elenco';
import { criarPedras } from './pedras';
import { criarCidade, noGlobo } from './cidade';
import { mundoDo, mundoEm, trocaEm, fusaoDo } from './passagens';
import { programasProntos } from '../ensaio';
import { subirFoto } from '../texturasLeves';
import { MUNDOS, olharDoMundo } from '../mundos';
import { criarFabrica } from './fabrica';
import { criarFusao } from './fusao';
import { lugarDaLegenda } from './legenda';

const { smoothstep, smootherstep, lerp, clamp, degToRad } = THREE.MathUtils;
const PARTICULAS = 260;
const ESPERA_DA_NAVE = 30000; // ms
const NO_ALTO = new THREE.Vector3(0, 900, 0); // de onde se olha o céu por trás da fábrica
const SOL_DO_FILME = 1.1; // quanto ele brilha a mais no filme, contra o céu preto
const DA_TERRA = new THREE.Color(0.30, 0.42, 0.62), DO_SOL = new THREE.Color(1.1, 0.46, 0.13); // a luz na beira do traje
const VIRA_PARA_O_SOL = [CAPITULOS[1].falas[0].t - 0.4, CAPITULOS[1].falas[0].t + 1.8];
const PAROU = ['prologo', 'chegada']; // aqui só a Terra acompanha a nave
const DAQUI_A_POUCO = 14; // segundos antes de um corpo aparecer em que as texturas de perto dele começam a chegar
// Um pulso em forma de sino: vale 1 quando x é 0 e some a umas duas larguras dali
const sino = (x, largura) => Math.exp(-((x / largura) ** 2));
// A luz falsa falha de leve antes de a nave desconfiar, e em "até a falsa"; desmascarada, falha duas vezes e se apaga
const DENUNCIA = falaDe('notas', 2).fim - 0.25;
const aFalsaAcesa = (t) => falha(t, ...[...FALHAS, DENUNCIA].flatMap((q) => [q, q + 0.22]), FALSA - 0.55, FALSA - 0.30) * Math.exp(-Math.max(t - FALSA, 0) * 7);
// Quem espera pelo comprador respira com ele: no "Eu pago", o vermelho para de bater e fica aceso, firme, até virar ouro
const calma = (t) => smoothstep(t, EU_PAGO, EU_PAGO + 0.5) * (1 - smoothstep(t, PASSA, PASSA + 0.2));
// As três luzes da nave em cada instante: a maior, que atrasa e é paga; a menor, paga no dia; e a falsa. ouro: virou dinheiro; vai: e se apaga
function cargasEm(t) {
  const passou = (de, dura) => smoothstep(t, de, de + dura), vira = passou(PASSA - 0.03, 0.19);
  const respondem = 0.6 * sino(t - palavra('cabine', 1, 'recebível') - 0.3, 0.6) + 0.7 * sino(t - DIVIDE - 1.5, 0.4) + 0.5 * sino(t - LIBERA - 0.2, 0.5); // "é o recebível"; quando o fundo as compra; e quando a Diretoria as libera
  return [
    { vira, vermelha: passou(NOSSA, 0.12) * (1 - vira), calma: calma(t), vai: passou(APAGA, 1.6), pulso: respondem + 0.9 * sino(t - PASSA - 0.10, 0.22) + 0.6 * sino(t - APROVADA - 0.25, 0.35) },
    { vira: passou(UMA_PAGA, 0.25), vai: passou(UMA_PAGA + 1.0, 1.2), pulso: respondem + 0.9 * sino(t - UMA_PAGA - 0.15, 0.25) },
    { fria: passou(NEGOU, 0.5), acesa: aFalsaAcesa(t), pulso: t < NEGOU ? respondem : 0 }
  ];
}

function criarRastro(camera) {
  // Cada risco tem duas pontas no mesmo x e y, que não mudam; só a profundidade anda
  const p = new Float32Array(PARTICULAS * 6), fases = [];
  for (let n = 0; n < PARTICULAS; n++) {
    const a = n * 2.399, r = 2.2 + ((n * 0.618) % 1) * 16;
    p[n * 6] = p[n * 6 + 3] = Math.cos(a) * r;
    p[n * 6 + 1] = p[n * 6 + 4] = Math.sin(a) * r;
    fases.push(((n * 0.377) % 1) * 70);
  }
  const geometria = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3));
  const material = new THREE.LineBasicMaterial({ color: 0xcfd6e6, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const linhas = new THREE.LineSegments(geometria, material);
  linhas.frustumCulled = false; linhas.visible = false; linhas.raycast = () => {};
  camera.add(linhas);
  return {
    linhas,
    atualizar(t, velocidade) {
      linhas.visible = velocidade > 0.02;
      if (!linhas.visible) return;
      linhas.material.opacity = velocidade * 0.34;
      fases.forEach((z, n) => {
        const d = -70 + ((z + t * 46) % 70);
        p[n * 6 + 2] = d; p[n * 6 + 5] = d - velocidade * 4.2; // quanto mais depressa, mais comprido o risco
      });
      geometria.attributes.position.needsUpdate = true;
    }
  };
}

// A hora da imagem: a da trilha ou, com movimento reduzido, a da foto do plano em que ela está
export const horaDaImagem = () => (semAnimacao() ? fotoDe(agora()) : agora());

// alvo(chave) -> { objeto, raio, extensao }; palco: o que a cena faz pelo filme (ver SolarSystemPhotorealistic)
export function criarViagem({ scene, camera, composer, alvo, vistaFinal, palco }) {
  const FOV_DA_CENA = camera.fov, NEAR_DA_CENA = camera.near; // a lente da exploração, devolvida no fim
  const passe = new RenderPass(new THREE.Scene(), camera);
  passe.clear = false; passe.clearDepth = true; passe.enabled = false;
  composer.insertPass(passe, 1);
  scene.add(camera); // para o rastro, filho da câmera, ser desenhado
  // O que se carrega uma vez
  let cabine = null, peca = null, astronauta = null, piloto = null, descartada = false;
  // O que é de cada viagem. frente e curva: para onde a câmera olhava no quadro anterior, e quanto ela está virando
  let escotilha = null, duble = null, lados = {}, refletiu = false, planoDeAntes = null, capituloDeAntes = -1, tDeAntes = 0, refazer = false;
  let frente = null, curva = 0, deveAFoto = false; // deveAFoto: a do visor ficou para o passo seguinte da partida
  const rastro = criarRastro(camera), carga = criarCarga(), outras = [criarCarga(), criarCarga()], carteira = criarCarteira();
  const cidade = criarCidade(), fabrica = criarFabrica(), pedras = criarPedras(), fusao = criarFusao();
  scene.add(carga.grupo, ...outras.map(({ grupo }) => grupo), carteira.malha, pedras.grupo, fabrica.grupo);
  // Metade da altura do quadro, a uma unidade da câmera: passa da tela (1 = meia altura) para o mundo
  const meiaLente = () => Math.tan(degToRad(camera.fov / 2));
  // O que se vê pela escotilha aberta: o espaço e, por cima, a cabine, com a mesma câmera
  const portal = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), tela = new THREE.Vector2();
  portal.scissorTest = true;
  function desenharPortal() {
    const r = composer.renderer, antes = r.getRenderTarget(), limpa = r.autoClear;
    r.getDrawingBufferSize(tela);
    if (portal.width !== tela.x || portal.height !== tela.y) portal.setSize(tela.x, tela.y);
    portal.viewport.set(0, 0, tela.x, tela.y);
    // Só o pedaço da tela que a escotilha ocupa: 0,16 é o raio do disco (RAIO, em escotilha.js) com folga
    const { ponto } = escotilha.lugar(), meio = ponto.clone().project(camera);
    const longe = Math.max(camera.position.distanceTo(ponto) - 0.03, 0.01);
    const raio = 0.16 / longe / meiaLente() * tela.y / 2;
    const faixa = (centro, tamanho) => [-1, 1].map((l) => clamp((centro + 1) / 2 * tamanho + l * raio, 0, tamanho));
    const [x0, x1] = faixa(meio.x, tela.x), [y0, y1] = faixa(meio.y, tela.y);
    portal.scissor.set(Math.floor(x0), Math.floor(y0), Math.ceil(x1 - x0) + 1, Math.ceil(y1 - y0) + 1);
    camera.layers.disable(CAMADA_DA_NAVE);
    r.autoClear = true;
    r.setRenderTarget(portal); r.render(scene, camera);
    r.autoClear = false; r.clearDepth(); r.render(cabine.cena, cabine.camera);
    r.autoClear = limpa; r.setRenderTarget(antes);
    camera.layers.enable(CAMADA_DA_NAVE);
  }
  // Tudo da cápsula, menos as luzes, vai para a camada dela
  const naCamada = (camada) => alvo('Aurora 7')?.objeto.traverse((no) => { if (!no.isLight) no.layers.set(camada); });
  // Sempre na cena, apagadas: acender e apagar não muda o número de luzes, que obrigaria a remontar os materiais
  const enchimento = new THREE.PointLight(0xffd9a8, 0, 2.6, 1.6);
  // O lado do casco virado para o Sol recebe a cor dele; sem isso a cápsula parece chapada
  const doSol = new THREE.PointLight(0xffdcb8, 0, 3.2, 1.4);
  const daCarga = new THREE.PointLight(0xffffff, 0, 1.4, 1.6); // a luz que o comandante segura clareia as mãos e o peito dele; o dinheiro, as nuvens de Júpiter
  scene.add(enchimento, doSol, daCarga);

  const avisar = (oQue) => (erro) => console.warn(`[viagem] ${oQue}:`, erro?.message || erro);
  const chegou = (guardar) => (x) => { if (descartada) x.descartar(); else guardar(x); };
  const guardarCabine = (c) => { cabine = c; passe.scene = c.cena; passe.camera = c.camera; };
  const guardarAstronauta = (a) => {
    astronauta = a;
    a.iluminar(palco.estudio);
    a.grupo.traverse((no) => no.layers.set(CAMADA_DA_NAVE));
    scene.add(a.grupo);
  };
  // O contraplano precisa dos dois: o comandante e a cabine em que ele se senta
  const sentarPiloto = async () => {
    await criarFolego(0)(); if (descartada || !cabine || !astronauta) return;
    piloto = astronauta.pilotar();
    cabine.cena.add(piloto.grupo, ...piloto.luzes);
  };
  let chegadas = 0; const contar = () => { chegadas += 1; palco.avancar(0.12 + 0.07 * chegadas); };
  const tudo = Promise.all([
    carregarCabine().then(chegou(guardarCabine)).catch(avisar('a cabine não carregou; a viagem segue sem ela')),
    carregarEscotilha().then(chegou((p) => { peca = p; })).catch(avisar('a escotilha não carregou; a câmera entra direto')),
    carregarAstronauta().then(chegou(guardarAstronauta)).catch(avisar('o astronauta não carregou; a cena segue sem ele')),
    cidade.pronta, fabrica.pronta
  ].map((peca) => peca.then(contar))).then(sentarPiloto);
  // Arquivo que nunca responde não prende o embarque: a viagem parte sem ele
  const pronta = Promise.race([tudo, new Promise((fim) => { setTimeout(fim, ESPERA_DA_NAVE); })]);

  const corpo = (chave) => {
    const a = alvo(chave) || alvo('Sun');
    return {
      centro: a.objeto.getWorldPosition(new THREE.Vector3()),
      raio: a.raio * a.objeto.scale.x,
      extensao: a.extensao,
      pontoEm: (lon, lat) => a.objeto.localToWorld(noGlobo(lon, lat, a.raio))
    };
  };

  // Troca de plano: quem aparece, para que lado cada um está virado, onde fica o satélite do curso. Uma vez por plano: refeito no
  // meio dele, o planeta daria um tranco. i: a parada do plano, que começa um pouco antes ou depois do capítulo
  function cortar(plano, i) {
    const { id, corpo: daqui } = CAPITULOS[i], antes = CAPITULOS[Math.max(i - 1, 0)].corpo, parou = PAROU.includes(id);
    const quemAparece = () => {
      if (plano?.chao || plano?.soCeu) return [];
      if (plano?.corpo) return [plano.corpo];
      if (parou) return ['Earth'];
      return [daqui, plano ? null : antes]; // em voo, pela janela: o corpo que chega e o que ficou para trás
    };
    palco.soCorpos(plano?.final || plano?.sistema ? null : quemAparece());
    palco.clarear(0); palco.comoNoSite(Boolean(plano?.final)); palco.abrirOSol(0); // o que 'sistema' acendeu apaga no corte
    if (plano?.final) palco.mostrarFace('Sun', 185, vistaFinal().pos); // com o corte à esquerda, de frente para a câmera, quando ele abrir
    palco.luz(parou || plano?.comandante ? 'Aurora 7' : daqui);
    palco.mostrarOSol((!plano?.quadro || plano.corpo === 'Sun') && [null, 'Brasa'].includes(mundoDo(plano))); // atrás de um quadro, a marca dele brigaria com o texto; e, no céu de um mundo, ele é só a claridade
    palco.estudio.longeDaTerra(!parou && plano?.corpo !== 'Earth');
    palco.virarOCeu(plano?.ceu || 0);
    // Caronte viraria uma bola preta na frente do Sol; a Lua, uma bola na beira do quadro dos cursos; e Io, amarela, mais uma moeda
    palco.semVizinhos(parou || ['ri', 'academia'].includes(id) || Boolean(plano?.semLuas));
    const deForaDoCorpo = plano?.corpo && (!plano.dentro || plano.espaco);
    if (!parou) palco.soSonda(deForaDoCorpo ? plano.sonda?.chave || null : true);
    if (plano?.face !== undefined && (plano.fora || plano.espaco || plano.sonda || plano.comandante)) { // na tela do painel e no contraplano, ele não aparece
      if (plano.chegada) vestirDe(mundoDo(plano)); // de onde se olha quem diz é o cartaz dele, e não o do mundo de antes: a face saía uns graus fora, menos quando se chegava num salto
      const { centro, raio } = corpo(plano.corpo), cartaz = plano.chegada && palco.mundo.pose(), deOndeSeOlha = (plano.fora || plano.espaco)?.cam[0][0] ?? plano.sonda?.poe;
      const daCamera = () => { const { vira, terra, cam: [[longe, lado]] } = plano.comandante, { f, r } = referencial(centro, vira); return f.multiplyScalar(longe - terra[0] * raio).addScaledVector(r, lado - terra[1] * raio); };
      palco.mostrarFace(plano.corpo, plano.face, plano.comandante ? daCamera() : cartaz ? olharDoMundo(mundoDo(plano), cartaz.planeta, { centro, raio }).pos.sub(centro) : direcaoDe(eixosDoSol(centro), deOndeSeOlha, 0));
    }
    if (plano?.sonda) palco.porSonda(plano.sonda.chave, direcaoDe(eixosDoSol(corpo(plano.corpo).centro), plano.sonda.poe, 0));
    if (plano?.cinturao) {
      const emPe = camera.aspect < 1;
      const olhos = [0, 0.25, 0.5, 0.75, 1].map((u) => vooNoCinturao(plano, lerp(plano.de, plano.ate, u), corpo, emPe).pos);
      pedras.espalhar(...CINTURAO(corpo('Jupiter').centro), olhos, corpo('Jupiter'));
    }
    frente = null; curva = 0;
  }
  // No fim, a Terra fica atrás da nave: é a cápsula que vai para onde o plano pede, a cada quadro. Sem ele, o laço da cena a põe de volta na órbita
  function porANave({ vira, terra: deLado, terraEmPe }) {
    const [longe, lado, alto] = camera.aspect < 1 ? terraEmPe : deLado, { objeto } = alvo('Aurora 7'), { centro, raio } = corpo('Earth'), { f, r } = referencial(centro, vira), grupo = objeto.parent, terra = grupo.parent;
    const lugar = centro.clone().addScaledVector(f, -longe * raio).addScaledVector(r, -lado * raio); lugar.y -= alto * raio;
    grupo.updateWorldMatrix(true, true);
    grupo.position.add(terra.worldToLocal(lugar).sub(terra.worldToLocal(objeto.getWorldPosition(new THREE.Vector3()))));
    grupo.updateWorldMatrix(false, true);
  }
  // As texturas de perto de cada corpo sobem um pouco antes de ele aparecer, e só as de quem está perto de aparecer ficam na placa.
  // O modelo pode ter chegado depois do ensaio: o programa dele é montado agora, e não no corte
  let vestidos = '';
  function vestir(t) {
    const logo = PLANOS.filter(({ de, ate }) => ate > t && de < t + DAQUI_A_POUCO), quais = [...new Set(logo.map((p) => (p.trilho || p.chao ? 'Earth' : p.corpo)).filter((c) => c && c !== 'Sun'))];
    if (quais.join() === vestidos) return null;
    vestidos = quais.join();
    palco.noAlvo((r) => [...quais, ...logo.map(({ sonda }) => sonda?.chave)].map((c) => c && alvo(c)?.objeto).filter(Boolean).forEach((o) => r.compile(o, camera, scene)));
    return Promise.all([...quais.map((c) => palco.prever(c)), palco.vestir(quais)]);
  }
  const soEstas = (malhas) => ({ traverse: (f) => malhas.forEach(f), traverseVisible() {} }); // para o renderer montar os programas destas malhas, e de mais nenhuma
  // O primeiro desenho de uma malha: ela e as luzes, e mais ninguém
  function estrear(no, olho, cena, luzesDaCena) {
    const { visible, frustumCulled, children } = no, filhos = cena.children;
    try { Object.assign(no, { visible: true, frustumCulled: false, children: [] }); cena.children = [...luzesDaCena, no]; palco.noAlvo((r) => r.render(cena, olho)); } finally { cena.children = filhos; Object.assign(no, { visible, frustumCulled, children }); }
  }
  // O céu, o letreiro e as nuvens do mundo em que a nave está. porDentro: vistos pela janela, ou atrás de uma pintura, nada deles passa na frente; porCima: a pintura cobre o céu inteiro
  let doMundo = null;
  const vestirDe = (chave) => { if (chave && chave !== doMundo) { doMundo = chave; palco.mundo.vestir(chave); } };
  function vestirOMundo({ chave, forca, inunda, letras, estrelas = 1, vem }, porDentro = false, porCima = false) {
    vestirDe(chave);
    palco.mundo.forca(forca); palco.mundo.inundar(inunda, vem); palco.mundo.letreiro(letras); palco.mundo.dentro(porDentro); palco.semCeu(porCima ? 1 : 1 - estrelas);
  }
  // A luz de um mundo: a cor de cima do céu dele, com a força de uma luz, e a de baixo, que enche a sombra
  const luzes = { luz: new THREE.Color(1, 1, 1), sombra: new THREE.Color(0, 0, 0), forca: 0 }, noCeu = new THREE.Color();
  const DE_QUEM = { Brasa: 'Sun', Fim: 'Earth' }, coresDe = (chave) => MUNDOS[DE_QUEM[chave] || chave]; // estes dois céus são escuros: a luz é a do Sol, e a da Terra
  function corDoMundo({ chave, luz }) {
    luzes.forca = chave ? luz : 0;
    if (chave) { const { alto, baixo } = coresDe(chave), inteira = (c) => c.multiplyScalar(1 / Math.max(c.r, c.g, c.b)); inteira(luzes.luz.set(alto)); inteira(luzes.sombra.set(baixo).lerp(luzes.luz, 0.25)); }
    return luzes;
  }
  // O céu do mundo enche a sombra do corpo que está no quadro
  let banhado = false;
  function banharOCorpo(plano, { chave, luz: forca }) {
    if (!forca) { if (banhado) palco.banhar(null); banhado = false; return; }
    banhado = true;
    palco.banhar(coresDe(chave), new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion), corpo(plano?.corpo || DE_QUEM[chave] || chave).centro.sub(camera.position).normalize(), { enche: 1.1 * forca, contorno: 2.2 * forca });
  }
  function esconderOEspaco() { palco.soCorpos([]); palco.soSonda(null); palco.mostrarOSol(false); palco.semVizinhos(true); }
  // As pinturas e as pedras, que só aparecem bem depois, chegam com o visitante já a bordo e sobem para a placa uma a uma
  async function trazerOResto() {
    const subir = async (x) => { if (descartada || !x) return; await subirFoto(composer.renderer, x); await new Promise((f) => { setTimeout(f, 60); }); };
    if (!doMundo && !palco.mundo.ligado()) { doMundo = 'Brasa'; palco.mundo.vestir(doMundo); } // as nuvens e a letra do primeiro mundo chegam antes dele; com um mundo na tela (o convite de uma lição), elas já vieram, e a roupa é a dele
    await fabrica.carregarAsOutras(subir);
    await pedras.carregar().catch(avisar('as pedras não carregaram')); await subir(pedras.textura.value);
  }

  // As luzes que andam do lado de fora: as três vendas, brancas, na mão do comandante até a escotilha; e o dinheiro do comprador,
  // dourado, que entra em Júpiter, onde o fundo está. Dentro da nave, as do painel (cabine.js); na Terra, as de cidade.js e fabrica.js.
  function levarCarga(t, { dentro, plano }) {
    daCarga.intensity = 0; luzNoVisor.cor.value.setScalar(0);
    const luz = lugarDaCarga(t, { dentro, plano });
    carga.atualizar(luz?.lugar || null, { t, camera, ...luz });
    outras.forEach((c, n) => c.atualizar(luz?.vizinhas?.[n] || null, { t, camera, ...luz, tamanho: (luz?.tamanho || 0) * 0.62 }));
  }
  function lugarDaCarga(t, { dentro, plano }) {
    if (!dentro) return cargaNaMao(t);
    if (plano?.leva) return dinheiroQueChega(t, plano);
    if (plano?.comandante) return luzNova(t);
    return null;
  }
  // A luz clareia o que está perto dela. alcance: até onde
  function clarear(lugar, forca, alcance, cor = 0xffc27a) {
    daCarga.color.setHex(cor); daCarga.position.copy(lugar); daCarga.intensity = forca; daCarga.distance = alcance;
  }
  // E aparece no visor de quem a leva
  function espelhar(lugar, forca) { luzNoVisor.onde.value.copy(lugar); luzNoVisor.cor.value.setRGB(1, 0.95, 0.88).multiplyScalar(forca); }
  // Na palma da mão dele; depois solta, para diante da escotilha e passa por ela quando a porta abre
  function cargaNaMao(t) {
    if (!astronauta?.grupo.visible || !escotilha) return null;
    const { ponto, normal } = escotilha.lugar(), mao = astronauta.maos();
    const u = smootherstep(t, ENTREGA.solta, ENTREGA.espera), entra = smootherstep(t, ...ENTREGA.entra);
    const naPorta = ponto.addScaledVector(normal, lerp(0.30, -0.12, entra));
    const lugar = mao.clone().lerp(naPorta, u);
    lugar.y += Math.sin(Math.PI * u) * 0.03 + Math.sin(t * 2.1) * 0.004 * u * (1 - entra);
    const fala = CAPITULOS[1].falas[0].t + 1.1, dita = sino(t - fala, 0.7); // "a carga são três luzes": elas respondem
    // No vazio, visto de costas, ele é uma silhueta: a luz que carrega na frente do peito faz o contorno
    const costas = 1 - smoothstep(t, CAPITULOS[0].falas[3].t - 0.2, CAPITULOS[0].falas[3].t + 1.6);
    const tamanho = lerp(0.052, 0.19, costas) + 0.05 * smoothstep(u, 0, 0.5) * (1 - entra);
    if (entra === 1) return null;
    clarear(lugar, 1.7 * (1 + dita), 1.4, 0xfff0de); // forte: o traje só pega um quinto dela (diretaDoTraje), e a palma ficava preta
    espelhar(lugar, 1 + dita * 0.5);
    // As outras duas giram devagar em volta da maior; no vazio, de costas, ele as esconde: só a claridade aparece
    const { r } = referencial(corpo('Aurora 7').centro), abre = 0.088 * (1 - costas) * lerp(1, 0.55, entra);
    const vizinhas = [0, 1].map((n) => { const a = t * 0.35 + n * Math.PI + 0.3; return lugar.clone().addScaledVector(r, Math.cos(a) * abre).add(new THREE.Vector3(0, 0.030 * (1 - costas) + Math.sin(a) * abre * 0.35, 0)); });
    return { lugar, base: corpo('Aurora 7').centro, valor: 0, pulso: dita * 0.5, tamanho, vizinhas: costas < 0.6 ? vizinhas : null };
  }
  const FORA_DO_QUADRO = 0.12; // quanto além da beira da tela uma luz nasce ou some
  // Entra pela direita, contra o preto, e termina na beira do corpo que olha para ele
  function dinheiroQueChega(t, plano) {
    const { centro, raio } = corpo(plano.corpo), longe = camera.position.distanceTo(centro) * 0.36, T = meiaLente();
    const u = smoothstep(t, plano.de - 0.7, plano.leva);
    const adiante = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion), direita = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    // Parte de fora do quadro, em qualquer tela, um pouco abaixo do meio
    const aDireita = camera.aspect < 1 ? 0.62 : Math.max(1.9, camera.aspect + FORA_DO_QUADRO);
    const parte = camera.position.clone().addScaledVector(adiante, longe).addScaledVector(direita, aDireita * T * longe);
    parte.y -= 0.34 * T * longe;
    const entrada = direita.clone().multiplyScalar(0.86).addScaledVector(adiante, -0.45).normalize(); // o lado do corpo virado para ele
    const lugar = parte.lerp(entrada.clone().multiplyScalar(1.06 * raio).add(centro), u);
    lugar.y += Math.sin(Math.PI * u) * 0.18 * raio;
    // No toque, o clarão se abre pela beira e se apaga, e as nuvens ficam douradas
    const depois = Math.max(t - plano.leva, 0), bateu = Math.min(depois / 1.1, 1);
    const dourado = 2.2 * raio ** 1.6 * smoothstep(u, 0.4, 1) * (1 + 2 * Math.exp(-depois * 6)) * (1 - bateu) ** 1.5;
    clarear(lugar.clone().addScaledVector(entrada, 0.10 * raio), dourado, 2.2 * raio);
    const tamanho = lugar.distanceTo(camera.position) * (0.066 + 0.12 * (1 - (1 - bateu) ** 3));
    const pulso = 0.35 + 0.8 * smoothstep(u, 0.8, 1);
    return { lugar, base: centro, valor: 1, pulso, tamanho, forca: (1 - bateu) ** 1.6, porCima: true };
  }
  // No fim, "outra luz acaba de chegar": ela acende na palma da mão dele, estendida para quem olha
  function luzNova(t) {
    if (!astronauta?.grupo.visible) return null;
    const lugar = astronauta.maos(), chega = palavra('livre', 0, 'luz'), acende = smoothstep(t, chega - 0.2, chega + 0.4), dita = sino(t - palavra('livre', 0, 'verdadeira') - 0.2, 0.5);
    clarear(lugar, 0.16 * acende * (1 + dita), 0.9, 0xfff0de); espelhar(lugar, acende);
    return { lugar, base: corpo('Aurora 7').centro, valor: 0, pulso: dita * 0.5, tamanho: 0.036, forca: acende };
  }

  // Câmera (e nave) dos planos filmados de fora da cabine; null quando quem conduz é o voo da própria nave
  function tomadaDeFora(plano, t, emPe, mundo) {
    if (!plano) return null;
    if (plano.comandante) return vooDoComandante(plano.comandante, andamento(plano, t), corpo('Aurora 7').centro, emPe);
    if (plano.chao || plano.soCeu) return { pos: NO_ALTO.clone(), giro: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.17, 2.2 + (plano.soCeu ? 0.05 * andamento(plano, t) : 0), 0, 'YXZ')), fov: plano.fora?.fov || 48 };
    const cartaz = plano.chegada && palco.mundo.pose();
    if (cartaz) return vooDaChegada(plano, t, corpo, (desvio) => olharDoMundo(mundo.chave, cartaz.planeta, desvio), emPe, camera.aspect);
    if (plano.fora) return vooDeFora(plano, t, corpo, emPe, camera.aspect);
    if (plano.sonda) return vooDaSonda(plano, t, corpo, emPe);
    if (plano.cinturao) return vooNoCinturao(plano, t, corpo, emPe);
    if (plano.final) return vooFinal(plano, t, vistaFinal(), FOV_DA_CENA, emPe);
    return null;
  }

  if (process.env.REACT_APP_AJUSTE) Object.assign(window, { __cena: scene, __passe: passe, __compositor: composer });
  return {
    pronta, passe,
    // Ensaio atrás do véu: cada programa montado, cada textura e cada malha na placa. Sem ele o filme congelava quando o comandante aparecia e quando a porta abria. Tudo um pouco
    // por vez: de uma vez só, a página de um PC fraco parava por segundos, como se tivesse travado. aoAvancar: quanto já foi, de 0 a 1
    async ensaiar(aindaVale, aoAvancar) {
      const nave = alvo('Aurora 7')?.objeto, folego = criarFolego(), espera = (ms) => new Promise((f) => { setTimeout(f, ms); });
      // As fotos grandes do que aparece primeiro vêm vindo enquanto o resto se arruma. Quem já foi explorar está olhando outro planeta de perto
      const dePerto = aindaVale() ? vestir(horaDaImagem()) : null;
      if (nave) { prepararCasco(nave); if (!duble) { duble = criarDuble(nave); scene.add(duble.grupo); } }
      await folego(); palco.noAlvo((r) => piloto?.preparar(r)); fusao.preparar(composer.renderer); await folego();
      // Uma malha por material; as que se repetem ou mudam de forma têm programa próprio
      const malhasDe = (...raizes) => { const vistos = new Set(), malhas = []; raizes.forEach((raiz) => raiz?.traverse((no) => { if (no.material && (!vistos.has(no.material) || no.isInstancedMesh || no.morphTargetInfluences)) { vistos.add(no.material); malhas.push(no); } })); return malhas; };
      const elencos = [[scene, camera, malhasDe(peca?.batente, peca?.porta, peca?.abertura, scene)], [cabine?.cena, cabine?.camera, malhasDe(cabine?.cena)]], todas = elencos.flatMap(([, , malhas]) => malhas);
      let feitas = 0; const conta = (de, parte, total) => { feitas += 1; aoAvancar(de + (parte * feitas) / total); };
      for (const [cena, olho, malhas] of elencos) for (const no of malhas) { palco.noAlvo((r) => r.compile(soEstas([no]), olho, cena)); conta(0, 0.25, todas.length); await folego(); }
      await programasProntos(composer.renderer, { acabou: () => descartada });
      // Toda textura já aberta, nos campos do material ou nos uniformes dele, sobe para a placa: uma por vez
      const texturas = new Set([pedras.textura.value, ...fabrica.texturas()].filter(Boolean));
      const guardar = (x) => { if (x?.isTexture && x.image && !x.isRenderTargetTexture) texturas.add(x); };
      todas.forEach(({ material }) => [].concat(material).forEach((m) => [...Object.values(m), ...Object.values(m.uniforms || {}).map((u) => u?.value)].forEach(guardar)));
      feitas = 0; for (const x of texturas) { if (descartada) return; await subirFoto(composer.renderer, x); conta(0.3, 0.35, texturas.size); await folego(); }
      // E cada malha é desenhada uma vez, sozinha: é aí que ela sobe e que o programa se liga a ela. Todas juntas, o primeiro quadro do filme parava a página
      feitas = 0;
      for (const [cena, olho, malhas] of elencos) {
        const daqui = olho && new THREE.PerspectiveCamera().copy(olho, false), luzesDaCena = []; daqui?.layers.enableAll(); cena?.traverseVisible((x) => { if (x.isLight) luzesDaCena.push(x); });
        for (const no of malhas) { if (descartada) return; estrear(no, daqui, cena, luzesDaCena); conta(0.65, 0.25, todas.length); await folego(); }
      }
      await Promise.race([dePerto, espera(1200)]); // numa rede lenta, o visitante não espera por elas
      aoAvancar(1); trazerOResto();
    },
    // Devolve true enquanto a viagem dura. passo: na partida, o primeiro quadro se arruma em três vezes, para não parar a página. 1: a nave e a escotilha; 2: tudo, menos as fotos
    // que os visores espelham; 3: inteiro
    atualizar(delta, passo = 3) {
      const relogio = agora(), t = horaDaImagem(), emPe = camera.aspect < 1;
      const i = capituloEm(t), dentro = t >= ATRAVESSA, nascer = amanhecerEm(t); // nascer: quanto o Sol já nasceu, de 0 a 1
      const daCena = !dentro && t >= INICIO.cabine ? null : planoEm(t); // a cabine só entra no quadro depois da porta
      const plano = daCena?.piloto && !piloto ? SEM_PILOTO[daCena.id] : daCena, daVez = plano ? paradaEm(t) : i;
      const noFim = plano?.comandante || null, comEle = !dentro || Boolean(noFim); // a chegada e o fim: o comandante do lado de fora, com a luz de cinema dele
      const { objeto } = alvo('Aurora 7');
      if (!duble) { duble = criarDuble(objeto); scene.add(duble.grupo); } // antes da escotilha, para copiar a cápsula inteira
      if (capituloDeAntes < 0) { naCamada(CAMADA_DA_NAVE); camera.layers.enable(CAMADA_DA_NAVE); } // com ou sem porta
      const novoCapitulo = capituloDeAntes !== i, novoPlano = planoDeAntes !== plano;
      if (novoPlano || novoCapitulo) vestir(t);
      if (dentro && novoCapitulo) { palco.amanhecer(1); palco.acenderATerra(1); } // se a página travou no começo e voltou já dentro da nave, o Sol não fica apagado
      // Num salto, os planetas ainda vão andar o tempo pulado, noutro laço: quem chama pergunta em saltou(), leva-os até lá e chama de novo, e o corte se refaz com a face certa
      const cortou = novoPlano || (novoCapitulo && !plano), pulou = Math.abs(t - tDeAntes) > 0.5;
      if (cortou || refazer) cortar(plano, daVez);
      refazer = cortou && pulou; tDeAntes = t;
      if (!dentro) { palco.amanhecer(nascer); palco.mostrarATerra(); palco.acenderATerra(terraEm(t)); }
      palco.marca(smoothstep(t, ATRAVESSA, ATRAVESSA + 1.6)); // de fora, a cápsula passaria na frente dela e a cortaria
      capituloDeAntes = i; planoDeAntes = plano;
      if (noFim) porANave(noFim);
      const { centro } = corpo('Aurora 7'), { f, r } = referencial(centro, noFim?.vira);
      // Só antes de o volante girar, num salto, ou no fim, já aberta: aparecendo depois, a porta surgiria do nada
      if (!escotilha && peca && (t < ABERTURA.volante || (pulou && !dentro) || noFim)) {
        escotilha = criarEscotilha(objeto, f, peca);
        naCamada(CAMADA_DA_NAVE);
      }
      if (passo === 1) { deveAFoto = true; return true; }
      if (escotilha && comEle) {
        objeto.updateWorldMatrix(true, true);
        escotilha.virarPara(f);
      }
      if (dentro) { camera.layers[comEle ? 'enable' : 'disable'](CAMADA_DA_NAVE); if (portal.width > 4) portal.setSize(4, 4); }
      // Na chegada, a luz principal vem do lado, como num set; no resto, sempre do Sol, que no fim bate de frente nele
      if (!comEle || noFim) { luzPrincipal.direcao = null; chaveDoTraje.value.copy(centro).negate().normalize().setY(0.45).normalize(); }
      else {
        luzPrincipal.direcao = r.clone().addScaledVector(f, 0.25);
        // O Sol está atrás dele: a frente fica na penumbra, e quem a acende é a luz que ele carrega
        chaveDoTraje.value.copy(f).multiplyScalar(-0.8).addScaledVector(r, 0.5).setY(0.35).normalize();
      }
      penumbraDoTraje.value = noFim ? 0.38 : comEle ? 0.16 : 1; diretaDoTraje.value = noFim ? 0.45 : comEle ? 0.22 : 1;
      enchimento.color.setHex(0xffd9a8); enchimento.distance = 2.6; enchimento.intensity = comEle ? 0.16 : 0;
      doSol.intensity = comEle ? 1.9 : 0;
      if (escotilha && comEle) { enchimento.position.copy(escotilha.luz()); doSol.position.copy(noFim ? centro.clone().addScaledVector(chaveDoTraje.value, 1.7) : escotilha.luzDoSol()); }
      if (escotilha && noFim) { enchimento.color.setHex(0xffb469); enchimento.position.copy(escotilha.deDentro()); enchimento.distance = 0.6; enchimento.intensity = 0.10; } // a cabine acesa, atrás dele

      const mundo = mundoEm(t, plano), daqui = corDoMundo(mundo), semJanela = Boolean(plano?.piloto && piloto && cabine);
      vestirOMundo(semJanela && !mundo.inunda ? { ...mundo, forca: 0 } : mundo, Boolean(plano?.dentro || plano?.chao || noFim), semJanela || Boolean(plano?.chao));
      const fora = tomadaDeFora(plano, t, emPe, mundo);
      const voo = vooEm(t, corpo, { lados, recuo: emPe ? TELA_EM_PE : 1 });
      const quadro = quadroDeDentro(plano, t, emPe, camera.aspect), eixo = eixoEm(t);
      const janela = plano?.espaco ? vooDaJanela(plano, t, corpo, quadro.fov, emPe) : null;
      camera.position.copy((fora || janela || voo).pos);
      camera.quaternion.copy((fora || janela || voo).giro);
      if (!fora && !janela) {
        // A cabine e o espaço usam o mesmo olhar: primeiro o da cadeira, depois o que este plano pede
        camera.rotateX(-voo.janela * (emPe ? 1.14 : 1));
        camera.quaternion.multiply(quadro.desvio);
        camera.rotateZ(voo.rolagem);
      }
      const deFora = lenteDaAbertura(t, emPe ? 62 : FOV_DA_CENA); // em pé, a chegada abre o ângulo para a cena caber
      const deDentro = lerp(deFora, quadro.fov, smootherstep(t, ABERTURA.aberta - 1, INICIO.cabine + 1.6));
      camera.fov = fora ? fora.fov : deDentro;
      if (comEle) camera.near = 0.008; // para a porta não ser cortada quando a câmera passa por ela
      else if (fora?.escala) camera.near = Math.min(fora.escala * 0.1, NEAR_DA_CENA);
      else camera.near = fora ? 0.01 : NEAR_DA_CENA;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      banharOCorpo(plano, mundo);
      rastro.atualizar(t, dentro && !fora && !janela ? voo.velocidade : 0);

      // A foto que o visor dele espelha: uma vez, com a tela ainda preta, e a Terra e a nave acesas só para ela
      if (astronauta && !refletiu && comEle && passo === 3) {
        refletiu = true;
        const sol = alvo('Sun').objeto.parent; // fica fora da foto: virada para a Terra aparecer, ela o mostraria do lado errado
        palco.amanhecer(1); palco.acenderATerra(1); objeto.visible = true; sol.visible = false; astronauta.atualizar(centro, 0, true);
        astronauta.refletir(composer.renderer, scene, corpo('Earth').centro); sol.visible = true;
        palco.noAlvo((r) => r.compile(soEstas(astronauta.vidros), camera, scene)); // com este reflexo, maior que o do ensaio, o vidro pede outro programa: ele começa a ser montado aqui, e não quando o comandante entra, que parava o filme por um quarto de segundo
        palco.amanhecer(nascer); palco.acenderATerra(terraEm(t));
      }
      objeto.visible = Boolean(noFim) || (!dentro && !plano && t > NAVE_APARECE); // sozinho no vazio, o comandante não tem nave por perto
      astronauta?.atualizar(centro, t, comEle && (!plano || Boolean(noFim)), noFim && escotilha ? { soleira: escotilha.soleira(), olha: camera.position, ja: t - plano.de } : null);
      const aBordo = t < PASSA ? 1 : 0; // a luz que vai a bordo, vista pelas vigias, até o comprador pagar
      duble?.atualizar(t, fora?.nave, fora?.rumo, fora?.escala, fora?.apagada, aBordo, camera.position);
      if (fora?.nave) { // o motor ilumina o próprio casco; o Sol não alcança o lado que a câmera vê, e um apoio o tira do breu. De motor apagado, quem a clareia é o planeta
        const daNave = (lugar) => lugar.sub(fora.nave).normalize();
        const [cor, deOnde, longe, forca] = fora.apagada
          ? [0xa9e2e4, daNave(corpo(plano.corpo).centro).addScaledVector(daNave(camera.position.clone()), 0.7).normalize(), 1.1, 1.9]
          : [0xbcd4ff, fora.rumo, -0.75, 1.3];
        enchimento.color.setHex(cor); enchimento.position.copy(fora.nave).addScaledVector(deOnde, longe * fora.escala);
        enchimento.intensity = forca * fora.escala ** 1.6;
        enchimento.distance = 2.4 * fora.escala;
      }
      if (plano?.sonda && plano.corpo === 'Earth') { // os satélites da Terra, com o Sol de lado: o azul que ela devolve abre a sombra deles
        const { centro: dela } = corpo(plano.sonda.chave), longe = camera.position.distanceTo(dela);
        enchimento.color.setHex(0xdfe8ff); enchimento.position.copy(camera.position); enchimento.position.y -= longe * 0.5;
        enchimento.intensity = 2.2 * longe ** 1.6; enchimento.distance = longe * 4;
      }
      pedras.grupo.visible = Boolean(plano?.cinturao);
      if (plano?.cinturao) pedras.acompanhar(CINTURAO(corpo('Jupiter').centro)[0]);

      // As outras vendas da carteira, em volta de Urano. Todas em dia: a que atrasa é a nossa
      if (plano?.carteira) {
        const { centro: urano, raio } = corpo('Uranus');
        carteira.atualizar(true, { t, centro: urano, raio, altura: composer.renderer.domElement.height, claro: mundo.forca, sombra: MUNDOS.Uranus.letra });
      } else carteira.atualizar(false, {});
      // Antes de embarcar, a luz sobe da fábrica, primeiro vista da estrada e depois do alto; já em ouro, desce para ela
      const luzDaCidade = dentro ? { t, desce: [plano?.de, plano?.ate], camera } : { t, sobe: PARTEM + 0.6, camera };
      cidade.atualizar(plano?.noite ? alvo('Earth').objeto : null, luzDaCidade);
      fabrica.atualizar(plano?.chao, {
        t, u: plano?.chao ? avanco(plano, t) : 0, lado: { e: 1, d: -1 }[plano?.quadro] || 0, mundo: MUNDOS[CAPITULOS[daVez].corpo], garante: GARANTE, assina: ASSINA, sela: SELA, primeira: PRIMEIRA, provas: PROVAS, assinatura: ASSINATURA, entregou: ENTREGOU, registro: NO_REGISTRO, sobe: PARTEM, toque: TOQUE, avisa: DIA_92, sai: PAGOU, liga: LIGA, responde: RESPONDE, chegou: CHEGOU, inicio: plano?.de, cobra: COBRA, atende: ATENDE, camera
      });
      grao.uQuadro.value = Math.floor(t * 24);
      const acende = plano?.final ? smoothstep(t, RECUA + 1.4, CHEGA) : 0; // o céu e o Sol do filme viram os da exploração no caminho: quando a câmera para, a vista já é a do site
      palco.clarao(SOL_DO_FILME * (1 - acende));
      // O Sol logo atrás acende a beira do que está na frente dele: a nave, na chegada e perto dele; e o traje, que antes disso tem
      // a beira azul da Terra
      const naFrenteDoSol = plano?.corpo === 'Sun' && fora?.nave ? 1.4 : 0;
      contraluz.value.setRGB(1, 0.40, 0.10).multiplyScalar(dentro ? naFrenteDoSol : 1.6 * nascer);
      const comSol = smoothstep(t, ...VIRA_PARA_O_SOL), nascido = comEle ? nascer : 0;
      beiraDoTraje.value.copy(DO_SOL).multiplyScalar(comSol * nascido * (noFim ? 0.3 : 1)); beiraDaTerra.value.copy(DA_TERRA).multiplyScalar((noFim ? 1.4 : 1 - 0.6 * comSol) * nascido);
      ondeEstaOSol.value.setScalar(0); ondeEstaATerra.value.setScalar(0);
      if (comEle && astronauta) { ondeEstaOSol.value.copy(astronauta.grupo.position).negate().normalize(); ondeEstaATerra.value.copy(corpo('Earth').centro).sub(astronauta.grupo.position).normalize(); }
      if (plano?.final) { palco.clarear(acende); palco.abrirOSol(smoothstep(t, RECUA + 1.2, CHEGA - 0.2)); }
      if (plano?.sistema) { palco.clarear(0.6 * smoothstep(andamento(plano, t), 0.10, 0.60)); palco.nomes(1 - smoothstep(t, plano.ate - 0.8, plano.ate - 0.15)); } else palco.nomes(1); // as órbitas e os nomes surgem com o recuo

      const olhando = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      const curvaCrua = frente && delta > 0 && !fora && !novoPlano ? clamp(frente.clone().cross(olhando).y / delta, -1, 1) : 0;
      curva += (curvaCrua - curva) * (1 - Math.exp(-delta * 3)); // de quadro em quadro ela oscila, e balançaria a cabine
      frente = fora ? null : olhando;
      const portaAberta = Boolean(escotilha && cabine) && !dentro && t > ABERTURA.porta;
      passe.enabled = Boolean(cabine) && dentro && !fora;
      // Onde a legenda aparece: na borda da janela, dentro da cabine, ou na tarja da página
      // Nos ângulos de lado e no contraplano, a borda da janela não está de frente para quem lê; e com a câmera nas telas, ela fica no meio
      // do quadro, longe da tarja. Em pé, só o contraplano sai da vista de frente
      const deLado = Boolean(plano?.piloto || (plano?.dentro && (plano.dentro[0].lado || plano.dentro[0].olha < -12)));
      const bordaDeLado = deLado && !(emPe && !plano.piloto);
      lugarDaLegenda.naCabine = passe.enabled && t < INICIO.livre && !bordaDeLado && !plano?.quadro;
      lugarDaLegenda.aBordo = dentro && t < INICIO.livre;
      if (passe.enabled || portaAberta) {
        // O Sol visto da cadeira, e não de para onde o plano olha
        const paraOSol = camera.position.clone().negate().normalize(), daCadeira = quadro.desvio.clone().invert();
        const deDentroDela = (direcao) => direcao.applyQuaternion(camera.quaternion.clone().invert()).applyQuaternion(quadro.desvio);
        const direcaoDoSol = deDentroDela(paraOSol.clone());
        const deFrente = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion.clone().multiply(daCadeira));
        const doSolDireto = 0.10 + 0.90 * Math.max(0, deFrente.dot(paraOSol) * 0.75 + 0.25) ** 1.6;
        const sol = janela ? Math.max(doSolDireto, 0.5) : doSolDireto; // o corpo na janela banha a cabine com a cor dele
        const cargas = cargasEm(t), [{ vira, vermelha, vai, pulso }] = cargas; // o vermelho, na luz e na cabine, só acaba quando ela vira dinheiro
        const susto = smoothstep(t, ATRASO - 0.05, ATRASO + 0.4) * (1 - smoothstep(t, NOSSA, NOSSA + 0.4)); // uma não foi paga, e ainda não se sabe qual: a cabine perde a luz
        const trava = plano?.aula ? 0 : smoothstep(t, TRAVA - 0.1, TRAVA + 0.5) * (1 - smoothstep(t, LIBERA, LIBERA + 0.5)); // "tudo trava": a nave fica a meia-luz até a Diretoria liberar
        const penumbra = ['Uranus', 'Neptune'].includes(CAPITULOS[i].corpo) ? smoothstep(t, INICIO.monitoramento, INICIO.monitoramento + 1) : 0;
        // As vendas no berço. O fundo compra duas: o dinheiro dele sai de Júpiter, e o aro fica dourado. O comprador paga ao fundo: a venda vira ouro,
        // cumpriu o que prometia, e se apaga; e o aro volta a ser de aço
        const luz = {
          cargas,
          vendida: smoothstep(t, DIVIDE + 0.7, DIVIDE + 1.3) * (1 - smoothstep(t, PASSA + 0.6, PASSA + 1.2)),
          parte: clamp((t - DIVIDE) / 2.3, 0, 1),
          doFundo: deDentroDela(corpo('Jupiter').centro.sub(camera.position).normalize()),
          banho: smoothstep(t, PASSA - 0.05, PASSA + 0.15) * Math.exp(-Math.max(t - PASSA, 0) * 1.5) + 0.35 * smoothstep(t, UMA_PAGA, UMA_PAGA + 0.2) * Math.exp(-Math.max(t - UMA_PAGA, 0) * 1.8),
          pulso,
          colada: Boolean(plano?.piloto)
        };
        const daCabine = {
          t, i, voo, sol, direcaoDoSol, eixo, quadro, abertura: camera.fov, aspecto: camera.aspect, corpo, giroLateral: curva * 0.35,
          fala: lugarDaLegenda.naCabine ? falaEm(relogio) : null, relogio, penumbra, susto, trava, alerta: vermelha, luz, mundo: daqui
        };
        cabine.atualizar(daCabine);
        const fotografa = plano?.piloto && (novoPlano || deveAFoto); deveAFoto = Boolean(fotografa && passo < 3);
        if (fotografa && passo === 3) {
          // A nave, no mundo: onde a câmera da cabine está, descontado o olhar dela lá dentro
          const nave = { pos: camera.position, giro: camera.quaternion.clone().multiply(cabine.camera.quaternion.clone().invert()) };
          piloto?.fotografar(composer.renderer, plano.piloto, scene, nave, cabine.cena, mundo.luz ? noCeu.copy(daqui.luz).multiplyScalar(1.4 * mundo.luz) : null);
        }
        if (plano?.piloto && piloto) esconderOEspaco(); // já fotografado para o visor: a pintura atrás dele cobre a tela inteira
        piloto?.atualizar(plano?.piloto || null, t, { pulso, trava, calma: cargas[0].calma, vigilia: plano?.escuro, ouro: vira, foi: vai, vermelha, lados: cargas.slice(1).map((c) => ({ forca: (c.acesa ?? 1) * (1 - (c.vai || 0)), ouro: c.vira, fria: c.fria })), olho: new THREE.Vector3(quadro.lado, quadro.alto, -quadro.frente), pose: plano ? gestoEm(plano, t) : undefined, mundo: daqui });
      }
      levarCarga(t, { dentro, plano });
      if (portaAberta) { // pela escotilha, o Sol enchia o vão de laranja, e a cabine parecia um forno: ele fica mais fraco e chega ao normal quando a câmera entra
        palco.clarao(lerp(-0.62, SOL_DO_FILME, smoothstep(t, INICIO.cabine - 0.9, INICIO.cabine))); desenharPortal(); palco.clarao(SOL_DO_FILME);
      }
      if (comEle) escotilha?.atualizar(t, portaAberta ? portal.texture : null, tela, Boolean(noFim));
      return relogio < TOTAL - 0.05;
    },
    saltou: () => refazer, // o tempo pulou, e o corte foi feito com os planetas onde eles estavam
    // Depois que o quadro está pronto na tela: o plano anterior ainda some por cima deste, ou este é guardado para sumir por cima do seguinte
    fundir(renderer) {
      if (semAnimacao()) return;
      const t = agora(), plano = PLANOS.find(({ de, funde }) => funde && t > de - 0.2 && t < de + funde);
      fusao.passar(renderer, t, trocaEm(t) || (plano && fusaoDo(plano)));
    },
    encerrar() {
      fusao.soltar();
      passe.enabled = false; rastro.linhas.visible = false;
      frente = null; lados = {}; refletiu = deveAFoto = false; planoDeAntes = null; capituloDeAntes = -1; doMundo = null; vestirOMundo({ forca: 0, inunda: 0, letras: 0 }); banharOCorpo(null, {});
      lugarDaLegenda.naCabine = lugarDaLegenda.aBordo = false;
      naCamada(0); camera.layers.disable(CAMADA_DA_NAVE);
      duble?.descartar(); duble = null;
      [carga, ...outras].forEach((c) => c.atualizar(null)); carteira.atualizar(false, {}); vestidos = ''; cidade.atualizar(null); fabrica.atualizar(null); piloto?.atualizar(null);
      pedras.grupo.visible = false;
      alvo('Aurora 7').objeto.visible = true;
      if (astronauta) astronauta.grupo.visible = false;
      contraluz.value.setRGB(0, 0, 0); beiraDoTraje.value.setRGB(0, 0, 0); beiraDaTerra.value.setRGB(0, 0, 0); ondeEstaOSol.value.setScalar(0);
      escotilha?.descartar(); escotilha = null;
      enchimento.intensity = 0; doSol.intensity = 0; daCarga.intensity = 0; luzPrincipal.direcao = null;
      if (portal.width > 4) portal.setSize(4, 4);
      camera.near = NEAR_DA_CENA; camera.fov = FOV_DA_CENA; camera.updateProjectionMatrix();
    },
    descartar() {
      descartada = true;
      [escotilha, peca, piloto, cabine, astronauta, duble, carga, ...outras, carteira, cidade, fabrica, pedras, fusao].forEach((x) => x?.descartar());
      portal.dispose();
      rastro.linhas.geometry.dispose(); rastro.linhas.material.dispose();
    }
  };
}
