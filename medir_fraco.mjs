// Mede a exploração num PC de verdade, com o Chrome instalado e a placa dele. Uso: node medir_fraco.mjs <url> <saida.json>
// Precisa de playwright-core (ou playwright): na pasta, ou com NODE_PATH apontando para onde ele está. Leva cerca de um minuto e meio, sem abrir janela.
// Sai: quadros por segundo (só os que foram desenhados), tempo entre eles (média e os 5% piores), tempo da placa por quadro, memória de texturas e de alvos, peso baixado
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const [, , url, saida = 'medida.json', modo = 'exploracao', instantes = '12,38,60,100,140,178,235,300,345,385'] = process.argv;
if (!url) { console.error('uso: node medir_fraco.mjs <url> <saida.json>'); process.exit(1); }
const exigir = createRequire(import.meta.url), tentar = (...nomes) => { for (const n of nomes) { try { return exigir(n); } catch { /* o próximo */ } } throw new Error('falta o playwright-core: npm i playwright-core, ou aponte NODE_PATH para ele'); };
const P = process.env.NODE_PATH, { chromium } = tentar(...(P ? [`${P}/playwright-core`, `${P}/playwright`] : []), 'playwright-core', 'playwright');

// Conta o que a placa guarda e desenha: bytes de cada textura e alvo, chamadas e triângulos
function contarGL() {
  const P = WebGL2RenderingContext.prototype, tex = new Map(), rb = new Map(), quadro = { chamadas: 0, triangulos: 0 };
  const BPT = { 0x8058: 4, 0x8C43: 4, 0x1908: 4, 0x881A: 8, 0x8814: 16, 0x8C3A: 4, 0x822D: 2, 0x822F: 4, 0x8229: 1, 0x822B: 2, 0x8051: 4, 0x8C41: 4, 0x81A5: 2, 0x81A6: 4, 0x8CAC: 4, 0x88F0: 4, 0x8CAD: 8, 0x8D70: 16, 0x8E8C: 1, 0x8E8D: 1, 0x8DBD: 1, 0x8DBB: 0.5, 0x83F0: 0.5, 0x83F1: 0.5, 0x83F3: 1, 0x8C4D: 0.5, 0x8C4F: 1, 0x8C4C: 0.5 };
  let unidade = 0, renda = null; const presa = {};
  const bpt = (f) => { if (!(f in BPT)) { (window.__formatos ||= {})[f] = 1; return 4; } return BPT[f]; };
  const troca = (nome, antes) => { const de = P[nome]; if (!de) return; P[nome] = function f(...a) { antes.call(this, a); return de.apply(this, a); }; };
  troca('activeTexture', ([u]) => { unidade = u; });
  troca('bindTexture', ([alvo, t]) => { presa[`${unidade} ${alvo}`] = t; });
  const dela = (alvo) => { const cubo = alvo >= 0x8515 && alvo <= 0x851A, t = presa[`${unidade} ${cubo ? 0x8513 : alvo}`]; if (!t) return null; if (!tex.has(t)) tex.set(t, { niveis: {}, alvo }); return tex.get(t); };
  troca('texStorage2D', ([alvo, n, f, w, h]) => { const t = dela(alvo); if (!t) return; t.niveis = {}; t.w = w; t.h = h; t.f = f; for (let k = 0; k < n; k += 1) t.niveis[k] = Math.max(1, w >> k) * Math.max(1, h >> k) * bpt(f) * (alvo === 0x8513 ? 6 : 1); });
  troca('texImage2D', (a) => { const t = dela(a[0]); if (!t) return; const com = a.length >= 9, w = com ? a[3] : (a[5]?.width || a[5]?.videoWidth || 0), h = com ? a[4] : (a[5]?.height || 0), f = a[2] === 0x1908 && a[com ? 7 : 4] === 0x140B ? 0x881A : a[2]; if (a[1] === 0) { t.w = w; t.h = h; t.f = f; t.niveis = {}; } t.niveis[`${a[1]}${a[0]}`] = w * h * bpt(f); });
  troca('compressedTexImage2D', (a) => { const t = dela(a[0]); if (!t) return; if (a[1] === 0) { t.w = a[3]; t.h = a[4]; t.f = a[2]; t.niveis = {}; } t.niveis[`${a[1]}${a[0]}`] = Math.ceil(a[3] / 4) * 4 * Math.ceil(a[4] / 4) * 4 * bpt(a[2]); });
  troca('generateMipmap', ([alvo]) => { const t = dela(alvo); if (t && Object.keys(t.niveis).length === 1) t.niveis.mip = Object.values(t.niveis)[0] / 3; });
  troca('deleteTexture', ([t]) => { tex.delete(t); });
  troca('bindRenderbuffer', ([, r]) => { renda = r; });
  troca('renderbufferStorage', ([, f, w, h]) => { rb.set(renda, w * h * bpt(f)); renda.nome = `${w}x${h} ${f.toString(16)} rb`; });
  troca('renderbufferStorageMultisample', ([, n, f, w, h]) => { rb.set(renda, w * h * bpt(f) * Math.max(1, n)); renda.nome = `${w}x${h}x${n} ${f.toString(16)} rb`; });
  troca('deleteRenderbuffer', ([r]) => { rb.delete(r); });
  const soma = (modo, n) => { quadro.chamadas += 1; if (modo === 4) quadro.triangulos += n / 3; else if (modo === 5 || modo === 6) quadro.triangulos += n - 2; };
  const dosBlocos = new WeakSet(); let blocos = false;
  troca('shaderSource', ([sh, texto]) => { if (/out uvec4 bloco/.test(texto)) dosBlocos.add(sh); }); troca('attachShader', ([pr, sh]) => { if (dosBlocos.has(sh)) dosBlocos.add(pr); }); troca('useProgram', ([pr]) => { blocos = Boolean(pr && dosBlocos.has(pr)); });
  ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'].forEach((nome) => { const de = P[nome]; P[nome] = function f(...a) { if (window.__mudo && !blocos) return; de.apply(this, a); }; });
  troca('drawElements', ([m, n]) => soma(m, n)); troca('drawArrays', ([m, , n]) => soma(m, n));
  troca('drawElementsInstanced', ([m, n, , , v]) => { quadro.chamadas += 1; if (m === 4) quadro.triangulos += (n / 3) * v; }); troca('drawArraysInstanced', ([m, , n, v]) => { quadro.chamadas += 1; if (m === 4) quadro.triangulos += (n / 3) * v; });
  window.__conta = {
    zerar() { quadro.chamadas = 0; quadro.triangulos = 0; }, total: () => quadro.chamadas,
    ler() {
      const tela = document.querySelector('canvas[data-engine]') || { width: 1920, height: 1080 }; // do tamanho dela (ou metade, um quarto...) são os alvos
      const mb = (x) => Math.round(x / 104857.6) / 10, t = [...tex.values()].map((x) => ({ ...x, b: Object.values(x.niveis).reduce((s, v) => s + v, 0) }));
      const alvo = (x) => [0x881A, 0x8CAC, 0x88F0, 0x81A6].includes(x.f) || [1, 2, 4, 8, 16, 32].some((k) => Math.abs(x.w - tela.width / k) <= 1 && Math.abs(x.h - tela.height / k) <= 1);
      return { fotos_MB: mb(t.filter((x) => !alvo(x)).reduce((s, x) => s + x.b, 0)), alvos_MB: mb(t.filter(alvo).reduce((s, x) => s + x.b, 0) + [...rb.values()].reduce((s, v) => s + v, 0)), texturas: t.length, ...quadro, triangulos: Math.round(quadro.triangulos), maiores: t.filter((x) => !alvo(x)).sort((a, b) => b.b - a.b).slice(0, 8).map((x) => `${x.w}x${x.h} ${x.f.toString(16)} ${mb(x.b)}`).join(' | '), lista_alvos: [...t.filter(alvo).map((x) => [`${x.w}x${x.h} ${x.f.toString(16)}`, x.b]), ...[...rb].map(([r, b]) => [r.nome, b])].sort((a, b) => b[1] - a[1]).slice(0, 22).map(([n, b]) => `${n} ${mb(b)}`).join(' | '), formatos: Object.keys(window.__formatos || {}).map((f) => Number(f).toString(16)).join() };
    }
  };
}

// Cada quadro desenhado: quando foi, e quanto a placa levou (quando ela deixa medir)
function cronometrar() {
  const real = window.requestAnimationFrame.bind(window), quadros = window.__quadros = { quando: [], placa: [] }; let abertas = [];
  const placa = () => { const r = window.__three; if (!r) return null; const gl = r.getContext(); return { gl, x: gl.getExtension('EXT_disjoint_timer_query_webgl2') }; };
  window.__THREE_DEVTOOLS__ = new EventTarget(); window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => { if (detail.isWebGLRenderer) window.__three = detail; });
  window.requestAnimationFrame = (f) => real((t) => {
    const p = quadros.medindo ? placa() : null, antes = window.__conta.total(); let q = null;
    if (p?.x) { q = p.gl.createQuery(); p.gl.beginQuery(p.x.TIME_ELAPSED_EXT, q); }
    try { f(t); } finally {
      if (q) { p.gl.endQuery(p.x.TIME_ELAPSED_EXT); abertas.push(q); }
      if (window.__conta.total() > antes) { if (quadros.medindo) quadros.quando.push(performance.now()); } else if (q) { abertas.pop(); p.gl.deleteQuery(q); } // quadro pulado não conta
      abertas = abertas.filter((a) => { if (!p?.gl.getQueryParameter(a, p.gl.QUERY_RESULT_AVAILABLE)) return true; quadros.placa.push(p.gl.getQueryParameter(a, p.gl.QUERY_RESULT) / 1e6); p.gl.deleteQuery(a); return false; });
    }
  });
}

const navegador = await chromium.launch({ headless: false, ...(process.env.SEM_PLACA ? {} : { channel: 'chrome' }), args: ['--headless=new', ...(process.env.SEM_PLACA ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] : ['--enable-gpu', '--use-angle=d3d11']), '--ignore-gpu-blocklist', '--mute-audio'] });
const pagina = await (await navegador.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })).newPage(), linha = await pagina.context().newCDPSession(pagina), erros = [];
let baixados = 0; await linha.send('Network.enable'); await linha.send('Performance.enable'); linha.on('Network.loadingFinished', ({ encodedDataLength }) => { baixados += encodedDataLength; });
pagina.on('pageerror', (e) => erros.push(String(e).slice(0, 200))); pagina.on('console', (m) => { if (m.type() === 'error' || /CONTEXT_LOST|INVALID_|OUT_OF_MEMORY/.test(m.text())) erros.push(m.text().slice(0, 200)); });
await pagina.addInitScript(contarGL); await pagina.addInitScript(cronometrar);
const comeco = Date.now(); await pagina.goto(url, { waitUntil: 'load', timeout: 240000 });
const quieta = async () => { await pagina.waitForLoadState('networkidle', { timeout: 120000 }).catch(() => {}); await pagina.waitForTimeout(6000); }; // a rede para, e as texturas acabam de ser comprimidas
const arredondar = (x, casas = 1) => (x === null ? null : Math.round(x * 10 ** casas) / 10 ** casas), media = (v) => (v.length ? v.reduce((s, x) => s + x, 0) / v.length : null), piores = (v) => media([...v].sort((a, b) => b - a).slice(0, Math.max(1, Math.round(v.length * 0.05))));
async function medir(nome, ms = 10000) {
  const cpu = async () => (await linha.send('Performance.getMetrics')).metrics.find((m) => m.name === 'TaskDuration').value, antes = await cpu();
  await pagina.evaluate(() => { window.__quadros.quando = []; window.__quadros.placa = []; window.__quadros.medindo = true; }); await pagina.waitForTimeout(ms);
  const { quando, placa } = await pagina.evaluate(() => { window.__quadros.medindo = false; return window.__quadros; }), depois = await cpu(), entre = quando.slice(1).map((t, n) => t - quando[n]);
  await pagina.evaluate(() => window.__conta.zerar()); await pagina.waitForFunction(() => window.__conta.total() > 0, null, { timeout: 20000 }); await pagina.waitForTimeout(5);
  const conta = await pagina.evaluate(() => { const i = window.__three.info; return { ...window.__conta.ler(), three: { texturas: i.memory.textures, geometrias: i.memory.geometries }, densidade: window.__three.getPixelRatio() }; });
  await pagina.screenshot({ path: saida.replace(/\.json$/, '') + `_${nome}.png` });
  return { quadros_por_segundo: arredondar(entre.length ? 1000 / media(entre) : 0), entre_quadros_ms: arredondar(media(entre)), piores_5_por_cento_ms: arredondar(entre.length ? piores(entre) : null), placa_ms_por_quadro: arredondar(media(placa)), processador_por_cento: arredondar(((depois - antes) * 100000) / ms, 0), texturas_MB: conta.fotos_MB, alvos_MB: conta.alvos_MB, baixados_MB: arredondar(baixados / 1048576), densidade: arredondar(conta.densidade, 2), three: conta.three, maiores: conta.maiores };
}
const nomeDaPlaca = () => pagina.evaluate(() => { const g = window.__three.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER); });
const resultado = { url: url.split('?')[0], quando: new Date().toISOString() };
if (modo === 'viagem') { // o filme em 3D ao vivo, em alguns instantes
  const sem = pagina.locator('[data-testid=embarcar-sem-som]:not(:disabled)'); await sem.waitFor({ timeout: 240000 }); resultado.ate_embarcar_s = arredondar((Date.now() - comeco) / 1000); await quieta(); await sem.click(); await pagina.waitForTimeout(4000); resultado.placa = await nomeDaPlaca(); resultado.instantes = {};
  for (const t of instantes.split(',').map(Number)) {
    await pagina.locator('[data-testid=viagem-barra]').evaluate((b, v) => { const poe = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; poe.call(b, v); b.dispatchEvent(new Event('input', { bubbles: true })); b.dispatchEvent(new Event('change', { bubbles: true })); }, t);
    await pagina.waitForTimeout(3000); const m = await medir(`v${t}`, 4000); resultado.instantes[t] = `${m.quadros_por_segundo} q/s, piores ${m.piores_5_por_cento_ms} ms, placa ${m.placa_ms_por_quadro} ms, cpu ${m.processador_por_cento}%, texturas ${m.texturas_MB} MB, alvos ${m.alvos_MB} MB, densidade ${m.densidade}`;
  }
} else {
  const direto = pagina.locator('[data-testid=pular-viagem], [data-testid=explorar-direto], button:has-text("Explorar")').first(); await direto.waitFor({ timeout: 120000 }); await direto.click();
  await quieta(); Object.assign(resultado, { placa: await nomeDaPlaca(), ate_explorar_s: arredondar((Date.now() - comeco) / 1000), exploracao: await medir('exploracao') });
  await pagina.click('[data-testid="sidebar-item-Mercury"]'); await pagina.waitForTimeout(4000); await quieta(); resultado.mercurio_de_perto = await medir('mercurio');
}
resultado.erros = [...new Set(erros)].slice(0, 8); resultado.baixados_MB = arredondar(baixados / 1048576);
await navegador.close(); writeFileSync(saida, JSON.stringify(resultado, null, 1)); console.log(JSON.stringify(resultado, null, 1));
