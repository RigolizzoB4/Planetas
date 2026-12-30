// Apoio da suíte: navegador, relógio na mão, sonda da cena 3D, medidas de tela e o verificador.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// require (e não import) porque é ele que respeita o NODE_PATH: o Playwright não entra no package.json
const exigir = createRequire(import.meta.url), { chromium } = (() => { try { return exigir('playwright'); } catch { return exigir('playwright-core'); } })();

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.join(AQUI, '..');
export const URL_DO_SITE = process.env.URL_DO_SITE || 'http://localhost:4191/';
export const FOTOS = process.env.FOTOS || path.join(AQUI, 'capturas');
const ler = (arquivo) => JSON.parse(readFileSync(path.join(RAIZ, arquivo), 'utf8'));
export const DADOS = ler('public/dados/corpos.json');
export const JORNADA = ler('src/components/three/viagem/jornada.json');
const roteiro = ler('src/components/three/viagem/roteiro.json');
const tempos = ler('src/components/three/viagem/tempos.json');
export const TOTAL = tempos.total;
export const CAPITULOS = roteiro.capitulos.map((c, i) => ({ ...c, inicio: tempos.capitulos[i].inicio, fim: tempos.capitulos[i].fim, fala: tempos.capitulos[i].falas.map((f, n) => ({ ...f, texto: c.falas[n] })) }));
export const PARADAS = CAPITULOS.filter((c, n) => c.corpo && c.corpo !== CAPITULOS[n - 1]?.corpo); // onde a nave para: uma por corpo
// O que toca de uma vez, como em capitulos.js: a história, sem as lições, ou a lição de um planeta. Trechos [começo, fim] da linha do tempo
const trechosDe = (quais) => quais.map(({ inicio, fim }) => [inicio, fim]);
export const HISTORIA = trechosDe(CAPITULOS.filter((c) => !c.aula));
export const LICOES = Object.fromEntries([...new Set(PARADAS.map((c) => c.corpo))].map((id) => [id, trechosDe(CAPITULOS.filter((c) => c.aula && c.episodio === id))]).filter(([, t]) => t.length));
export const noPrograma = (trechos, t) => trechos.reduce((soma, [de, ate]) => soma + Math.min(Math.max(t - de, 0), ate - de), 0);
export const duracao = (trechos) => noPrograma(trechos, Infinity);
const [, vira, pede] = CAPITULOS.at(-1).fala; export const CHEGA = vira.t + 3, OFERECE = pede.t - 0.3; // no fim, como em planos.js: quando a câmera para na vista da exploração, e quando a página e os cursos entram

// ---------- verificador ----------
export const placar = { passou: 0, falhas: [], notas: [] };
let bloco = '';
export const abrirBloco = (nome) => { bloco = nome; console.log(`\n== ${nome}`); };
export function verificar(nome, ok, detalhe = '') {
  if (ok) placar.passou += 1;
  else placar.falhas.push(`[${bloco}] ${nome}${detalhe ? ` -> ${detalhe}` : ''}`);
  if (!ok || process.env.DETALHE) console.log(`${ok ? '  ok   ' : '  FALHOU'} ${nome}${!ok && detalhe ? ` -> ${detalhe}` : ''}`);
  return ok;
}
export const igual = (nome, obtido, esperado) =>
  verificar(nome, JSON.stringify(obtido) === JSON.stringify(esperado), `obtido ${JSON.stringify(obtido)}; esperado ${JSON.stringify(esperado)}`);
// Observação: vale registrar, mas não é critério que reprova
export const anotar = (texto) => { placar.notas.push(`[${bloco}] ${texto}`); console.log(`  nota   ${texto}`); };

// ---------- servidor ----------
export async function servidor() {
  const noAr = () => fetch(URL_DO_SITE).then((r) => r.ok, () => false);
  if (await noAr()) return () => {};
  const processo = spawn('python3', ['-I', '-m', 'http.server', new URL(URL_DO_SITE).port || '80', '--directory', path.join(RAIZ, 'build')], { stdio: 'ignore' });
  for (let i = 0; i < 40; i += 1) { if (await noAr()) return () => processo.kill(); await new Promise((r) => setTimeout(r, 250)); }
  processo.kill();
  throw new Error(`${URL_DO_SITE} não respondeu: rode "CI=true npm run build" antes`);
}

// ---------- navegador ----------
// CHROME=1: o Chrome instalado e a placa de vídeo da máquina, como em tools/viagem/filmar.mjs
const DA_MAQUINA = ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--force_high_performance_gpu', '--autoplay-policy=no-user-gesture-required'];
export const abrirNavegador = ({ semWebGL = false } = {}) => chromium.launch(process.env.CHROME ? { channel: 'chrome', args: semWebGL ? ['--disable-3d-apis'] : DA_MAQUINA } : {
  args: semWebGL ? ['--disable-3d-apis', '--no-sandbox'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required']
});

// Roda antes do site: relógio que pode ser congelado, áudio registrado e a cena exposta pelo gancho do three DevTools
function preparar() {
  const rafReal = window.requestAnimationFrame.bind(window), cafReal = window.cancelAnimationFrame.bind(window), agoraReal = performance.now.bind(performance);
  let preso = null, atraso = 0, id = 0;
  const fila = new Map(), reais = new Map();
  performance.now = () => (preso === null ? agoraReal() - atraso : preso);
  const naReal = (n, f) => reais.set(n, rafReal(() => { reais.delete(n); f(performance.now()); }));
  window.requestAnimationFrame = (f) => { id += 1; if (preso === null) naReal(id, f); else fila.set(id, f); return id; };
  window.cancelAnimationFrame = (n) => { fila.delete(n); if (reais.has(n)) { cafReal(reais.get(n)); reais.delete(n); } };
  setInterval(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift' })), 1000); // há alguém ali: os comandos do filme não somem no meio do teste
  const cena = { scene: null, renderer: null };
  window.__THREE_DEVTOOLS__ = new EventTarget();
  window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
    if (detail.isScene && !cena.scene) cena.scene = detail;
    if (detail.isWebGLRenderer) cena.renderer = detail;
  });
  // As imagens que o site abre com createImageBitmap: dá para saber quais continuam abertas, ocupando a memória do aparelho
  const abrirImagem = window.createImageBitmap, imagens = [];
  window.createImageBitmap = async (...a) => { const i = await abrirImagem.apply(window, a); imagens.push(i); return i; };
  const AudioReal = window.Audio, sons = [];
  window.Audio = function Audio(...a) { const s = new AudioReal(...a); sons.push(s); return s; };
  window.__teste = {
    sons, cena,
    abertas: () => ({ quantas: imagens.length, MB: imagens.reduce((soma, i) => soma + i.width * i.height * 4, 0) / 1048576 }), // fechada, a imagem fica com largura 0
    congelar() { if (preso === null) preso = performance.now(); },
    soltar() { if (preso === null) return; atraso = agoraReal() - preso; preso = null; const f = [...fila]; fila.clear(); f.forEach(([n, g]) => naReal(n, g)); },
    passo(ms) { if (preso === null) return; preso += ms; const f = [...fila.values()]; fila.clear(); f.forEach((g) => g(preso)); },
    camera: () => cena.scene.children.find((c) => c.isPerspectiveCamera),
    foto() { // o que dá para comparar da cena antes e depois de um botão
      const c = this.camera(), conta = (campo) => { let n = 0; cena.scene.traverse((o) => { if (o.userData[campo] && o.visible) n += 1; }); return n; };
      const visiveis = []; cena.scene.traverse((o) => visiveis.push(o.visible ? 1 : 0));
      return { pos: c.position.toArray().map((v) => Math.round(v * 100) / 100), fov: c.fov, rotulos: [...document.querySelectorAll('.nomes li')].filter((li) => Number(li.style.opacity) > 0).length, menores: [...document.querySelectorAll('.nomes .menor')].filter((li) => Number(li.style.opacity) > 0).length, orbitas: conta('isOrbit'), visiveis: visiveis.join(''), giro: cena.scene.getObjectByName('SolarSystemRoot').rotation.y };
    }
  };
}

// endereco: aqui não há placa de vídeo, e a página escolheria o filme; ?ao-vivo=1 prende o 3D, e ?historia=1 já chama as peças dele e deixa o "sem som" à vista
export async function abrirPagina(navegador, { w = 1440, h = 900, celular = false, reduzido = false, semWebGL = false, endereco = '?historia=1&ao-vivo=1', antes } = {}) {
  const ctx = await navegador.newContext({ viewport: { width: w, height: h }, isMobile: celular, hasTouch: celular, deviceScaleFactor: 1, acceptDownloads: true, reducedMotion: reduzido ? 'reduce' : 'no-preference' });
  ctx.setDefaultTimeout(60000);
  const p = await ctx.newPage();
  p.erros = []; p.avisos = []; p.externos = new Set();
  // Sem internet: o que for pedido a outro endereço é anotado e barrado
  await ctx.route((u) => !['localhost', '127.0.0.1'].includes(u.hostname) && u.protocol.startsWith('http'), (rota) => {
    p.externos.add(new URL(rota.request().url()).hostname);
    return rota.abort();
  });
  // O http.server do Python não atende pedido de trecho (Range) e sem isso o navegador não pula para o meio da trilha.
  // Produção atende: a suíte responde pelo arquivo do mesmo jeito.
  await ctx.route('**/viagem/trilha*', (rota) => {
    const tudo = readFileSync(path.join(RAIZ, 'public/viagem', path.basename(new URL(rota.request().url()).pathname))), pedido = /bytes=(\d+)-(\d*)/.exec(rota.request().headers().range || '');
    if (!pedido) return rota.fulfill({ contentType: 'audio/mp4', headers: { 'accept-ranges': 'bytes' }, body: tudo });
    const de = Number(pedido[1]), ate = Math.min(Number(pedido[2] || tudo.length - 1), tudo.length - 1);
    return rota.fulfill({ status: 206, contentType: 'audio/mp4', headers: { 'accept-ranges': 'bytes', 'content-range': `bytes ${de}-${ate}/${tudo.length}` }, body: tudo.subarray(de, ate + 1) });
  });
  p.on('console', (m) => {
    const t = m.text(), onde = m.location()?.url || '';
    if (/GPU stall|GL Driver Message/.test(t)) return;
    if (m.type() === 'error') p.erros.push(`${t.slice(0, 240)} (${onde.slice(-60)})`);
    if (m.type() === 'warning') p.avisos.push(t.slice(0, 240));
  });
  p.on('pageerror', (e) => p.erros.push(`[pageerror] ${String(e).slice(0, 300)}`));
  p.on('response', (r) => { if (r.status() >= 400) p.erros.push(`[${r.status()}] ${r.url()}`); });
  p.on('requestfailed', (r) => { const motivo = r.failure()?.errorText || ''; if (r.url().startsWith(URL_DO_SITE) && !/ERR_ABORTED/.test(motivo)) p.erros.push(`[falhou ${motivo}] ${r.url()}`); });
  await p.addInitScript(preparar);
  await antes?.(p);
  await p.goto(new URL(endereco, URL_DO_SITE).href, { waitUntil: 'load', timeout: 180000 });
  if (semWebGL || antes) return p;
  await p.waitForSelector('[data-testid=embarcar-com-som]:not(:disabled)', { timeout: 240000 }); // a nave chegou
  await p.waitForLoadState('networkidle', { timeout: 240000 }); // malhas e texturas
  await p.waitForTimeout(3000);
  await p.evaluate(() => window.__teste.congelar());
  await p.waitForTimeout(300);
  return p;
}

// ---------- ações ----------
export const id = (p, nome) => p.locator(`[data-testid="${nome}"]`);
export const passo = async (p, ms = 50, vezes = 1) => { for (let i = 0; i < vezes; i += 1) await p.evaluate((m) => window.__teste.passo(m), ms); };
export const foto3d = (p) => p.evaluate(() => window.__teste.foto());
export async function capturar(p, nome) {
  mkdirSync(FOTOS, { recursive: true });
  await p.waitForTimeout(400); // entrada da lateral e da ficha
  await p.screenshot({ path: path.join(FOTOS, `${nome}.jpg`), type: 'jpeg', quality: 82, timeout: 120000 });
}
// De qualquer lugar à abertura da jornada; e dela, ou de um mundo, à exploração
// O ponto mais claro do meio da tela, de 0 a 255, como quem olha: um fundo por cima da cena não a para, e nenhuma outra conta o vê
export const claridade = async (p) => { await passo(p, 33, 2); return Math.max(...await retrato(p, [0.3, 0.2, 0.4, 0.5])); };
// Um pedaço da tela, em 48 x 30 pontos: as cores, em fila. onde: esquerda, alto, largura e altura, em fração da tela
export async function retrato(p, [x, y, w, h]) {
  const { width, height } = p.viewportSize(), foto = await p.screenshot({ type: 'jpeg', quality: 95, clip: { x: width * x, y: height * y, width: width * w, height: height * h } });
  return p.evaluate(async (texto) => {
    const imagem = await createImageBitmap(new Blob([Uint8Array.from(atob(texto), (c) => c.charCodeAt(0))])), tela = new OffscreenCanvas(48, 30).getContext('2d'); tela.imageSmoothingQuality = 'high'; tela.drawImage(imagem, 0, 0, 48, 30);
    return [...tela.getImageData(0, 0, 48, 30).data].filter((_, n) => n % 4 < 3);
  }, foto.toString('base64'));
}
export async function naAbertura(p) {
  if (await id(p, 'rever-viagem').count()) { await id(p, 'rever-viagem').click(); await passo(p, 50, 3); }
  await id(p, 'jornada').waitFor(); if (await id(p, 'viagem-convite').count()) return;
  await p.keyboard.press('Home'); await passo(p, 100, 18); await id(p, 'viagem-convite').waitFor();
}
export async function explorar(p) { if (await id(p, 'jornada').count()) await id(p, 'pular-viagem').click(); await id(p, 'sidebar-toggle').waitFor(); await passo(p, 50, 2); }
// O clique põe o véu; no quadro seguinte a página muda; e o tempo do filme só começa quando o véu sai
export async function partir(p, botao) { await id(p, botao).click(); await passo(p, 1); await id(p, 'viagem-voo').waitFor(); await p.waitForFunction(() => !document.querySelector('.viagem-veu'), null, { timeout: 240000, polling: 100 }); }
// trechos: o programa que o botão abre. Sem endereço direto não há "sem som" à vista: quem cala o filme é a cápsula do som
export async function embarcar(p, botao = 'embarcar-sem-som', trechos = HISTORIA) {
  await naAbertura(p); let qual = botao;
  if (botao === 'embarcar-sem-som' && !(await id(p, botao).count())) { const som = id(p, 'jornada-som'); if (await som.getAttribute('aria-pressed') !== 'true') await som.click(); await som.click(); qual = 'embarcar-com-som'; }
  await partir(p, qual); p.trechos = trechos; [[p.t]] = trechos;
}
// Com o relógio congelado o tempo do programa é a soma dos passos desde o embarque. alvo: um instante da linha do tempo
export async function irPara(p, alvo) { const falta = (noPrograma(p.trechos, alvo) - noPrograma(p.trechos, p.t)) * 1000 - 40; if (falta > 0) await passo(p, falta); await passo(p, 20, 2); p.t = alvo; await p.waitForTimeout(80); }
export const itens = (p) => p.$$eval('[data-testid^="sidebar-item-"]', (els) => els.map((e) => e.dataset.testid.slice(13)));
export const focado = (p) => p.evaluate(() => { const a = document.activeElement; return a === document.body ? 'body' : a.dataset.testid || a.getAttribute('aria-label') || a.textContent.trim().slice(0, 40) || a.tagName; });
export async function abrirLista(p) { if (!(await id(p, 'sidebar').count())) await id(p, 'sidebar-toggle').click(); await id(p, 'sidebar').waitFor(); }
export async function fecharLista(p) { if (await id(p, 'sidebar').count()) await id(p, 'sidebar-toggle').click(); }
export async function fecharFicha(p) { const x = p.locator('[data-ficha] [aria-label="Fechar ficha"]'); if (await x.count()) await x.click(); }

// ---------- medidas ----------
// Peças de cada seletor: fora da tela, texto cortado, botão coberto por outra peça e botão menor que 40 px
export const medir = (p, seletores, { rola = false } = {}) => p.evaluate(({ seletores: s, rola: r }) => {
  const vw = document.documentElement.clientWidth, vh = window.innerHeight;
  const nome = (e) => (e.dataset.testid || e.getAttribute('aria-label') || e.title || e.textContent.trim()).slice(0, 34) || e.tagName.toLowerCase();
  const saida = { rolagem: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - vw, fora: [], cortado: [], reticencias: [], coberto: [], pequeno: [], achou: 0 };
  for (const raiz of document.querySelectorAll(s.join(','))) {
    saida.achou += 1;
    for (const e of [raiz, ...raiz.querySelectorAll('*')]) {
      const c = getComputedStyle(e), q = e.getBoundingClientRect();
      if (!q.width || !q.height || c.visibility === 'hidden' || e.closest('svg') !== null && e.tagName !== 'svg' || e.closest('.viagem-escuro,.viagem-progresso,.sr-only')) continue; // o que é só do leitor de tela mede 1 px de propósito
      const temTexto = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      const interessa = temTexto || ['BUTTON', 'INPUT', 'IMG', 'A'].includes(e.tagName) || e === raiz;
      if (!interessa) continue;
      let caixa = q;
      if (temTexto && c.display !== 'inline') { // só o texto dela: o de dentro tem a própria medida, e o do leitor de tela não conta
        const r = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => { const faixa = document.createRange(); faixa.selectNodeContents(n); return faixa.getBoundingClientRect(); });
        caixa = { left: Math.min(...r.map((x) => x.left)), top: Math.min(...r.map((x) => x.top)), right: Math.max(...r.map((x) => x.right)), bottom: Math.max(...r.map((x) => x.bottom)) };
      }
      const rolavel = r || e.closest('[data-testid=ficha-rolo], .lista-rolo, .viagem-fim');
      if (caixa.left < -1 || caixa.right > vw + 1 || (!rolavel && (caixa.top < -1 || caixa.bottom > vh + 1))) {
        if (c.textOverflow !== 'ellipsis') saida.fora.push(`${nome(e)} [${[caixa.left, caixa.top, caixa.right, caixa.bottom].map(Math.round)}] em ${vw}x${vh}`);
      }
      if (temTexto && c.overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 1) (c.textOverflow === 'ellipsis' ? saida.reticencias : saida.cortado).push(nome(e));
      if (e.tagName === 'BUTTON') {
        if (q.height < 39.5 || q.width < 39.5) saida.pequeno.push(`${nome(e)} ${Math.round(q.width)}x${Math.round(q.height)}`);
        if (!rolavel) {
          const topo = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2);
          if (!topo || !(e === topo || e.contains(topo))) saida.coberto.push(`${nome(e)} por ${topo ? nome(topo) : 'nada (fora da tela)'}`);
        }
      }
    }
  }
  return saida;
}, { seletores, rola });

export function conferirMedida(onde, m, { alvo = true } = {}) {
  verificar(`${onde}: peça na tela`, m.achou > 0);
  verificar(`${onde}: sem rolagem horizontal`, m.rolagem <= 0, `sobra ${m.rolagem}px`);
  verificar(`${onde}: nada fora da tela nem cortado`, !m.fora.length && !m.cortado.length, [...m.fora, ...m.cortado.map((c) => `texto cortado: ${c}`)].join(' | '));
  verificar(`${onde}: nenhum botão coberto`, !m.coberto.length, m.coberto.join(' | '));
  if (alvo) verificar(`${onde}: botões com 40 px ou mais`, !m.pequeno.length, m.pequeno.join(', '));
  if (m.reticencias.length) anotar(`${onde}: encurtado com reticências: ${m.reticencias.join(', ')}`);
}
