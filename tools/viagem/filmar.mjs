// Grava a viagem guiada em vídeo, quadro a quadro, com o relógio da página parado entre um e outro: sai liso em qualquer
// máquina, mesmo sem placa de vídeo. Uso: NODE_PATH=<onde está o playwright> node filmar.mjs <url> <saida.mp4> <LxA> <de> <ate> [fps]
// Comece o trecho num corte de plano. CHROME=1 usa o Chrome instalado e a placa de vídeo; DENSIDADE=1.5 desenha maior e reduz, o
// que tira o serrilhado.
import { createRequire } from 'module';
import { spawn } from 'child_process';
import { rename } from 'fs/promises';
const pasta = process.env.NODE_PATH || '';
const exigir = createRequire(import.meta.url);
const { chromium } = (() => { try { return exigir(`${pasta}/playwright`); } catch { return exigir(`${pasta}/playwright-core`); } })();
const [, , url, saida, tam, de, ate, fps = 30] = process.argv, [width, height] = tam.split('x').map(Number);
const comPlaca = Boolean(process.env.CHROME), densidade = Number(process.env.DENSIDADE || 1);
const navegador = await chromium.launch(comPlaca
  ? { channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--force_high_performance_gpu'] }
  : { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const pagina = await (await navegador.newContext({ viewport: { width, height }, deviceScaleFactor: densidade })).newPage();
pagina.on('pageerror', (e) => console.log('ERRO', e.message));
// Placa sem memória: a cena some e fica um aviso no lugar. O trecho para aqui e recomeça, em vez de sair cheio de aviso
let perdeu = false;
pagina.on('console', (m) => { const t = m.text(); if (/CONTEXT_LOST|OUT_OF_MEMORY/.test(t)) perdeu = true; if (['warning', 'error'].includes(m.type()) && !/GPU stall|GL Driver Message/.test(t)) console.log('PÁGINA', t.slice(0, 200)); });
const firme = async () => { if (!perdeu) perdeu = Boolean(await pagina.evaluate(() => !document.querySelector('canvas') || /ficou sem memória/.test(document.body.innerText))); if (perdeu) { console.log('PLACA CAIU'); await navegador.close(); process.exit(3); } };
// O filme anda de 33 em 33 ms, e a cena acharia a placa lenta e deixaria de suavizar as bordas. Num build com REACT_APP_AJUSTE=1, isto segura
await pagina.addInitScript(() => { window.__ajuste = { suave: 1 }; });
await pagina.goto(url, { waitUntil: 'load', timeout: 240000 });
await pagina.waitForSelector('.viagem-principal:not(:disabled)', { timeout: 240000 });
console.log('placa:', await pagina.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), x = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER); }));
// as texturas de perto entram uma a uma depois do convite: o filme espera a rede ficar quieta
await pagina.waitForLoadState('networkidle', { timeout: 240000 }).catch(() => {}); await pagina.waitForTimeout(9000);
// num vídeo não há o que clicar: saem os comandos, a barra e os botões do fim
await pagina.addStyleTag({ content: '.viagem-comandos, .viagem-progresso, .viagem-fim > div, .viagem-fim svg { display: none !important } .viagem-fim { animation: none !important } .viagem-area, .viagem-tarja { animation: none !important }' });
await pagina.evaluate(() => {
  let agora = performance.now(), id = 0; const fila = [], vistas = new WeakSet();
  performance.now = () => agora;
  window.requestAnimationFrame = (f) => { fila.push([++id, f]); return id; };
  window.cancelAnimationFrame = (n) => { const i = fila.findIndex(([m]) => m === n); if (i >= 0) fila.splice(i, 1); };
  window.__passo = (ms) => {
    agora += ms; fila.splice(0).forEach(([, f]) => f(agora));
    // as animações dos painéis (CSS) andam com o relógio do filme, não com o da parede
    document.getAnimations().forEach((a) => { if (!vistas.has(a)) { vistas.add(a); a.pause(); a.currentTime = 0; } else a.currentTime = Number(a.currentTime || 0) + ms; });
  };
  // Até o começo do trecho só as contas interessam: a placa não desenha
  const placa = WebGL2RenderingContext.prototype;
  ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'].forEach((nome) => { const desenha = placa[nome]; placa[nome] = function chamada(...a) { if (!window.__mudo) desenha.apply(this, a); }; });
});
await pagina.waitForTimeout(800);
await pagina.click('[data-testid=embarcar-sem-som]'); await pagina.waitForTimeout(300);
const passo = (ms) => pagina.evaluate((x) => window.__passo(x), ms), mudo = (sim) => pagina.evaluate((x) => { window.__mudo = x; }, sim);
// O mundo gira igual em todos os trechos. Os primeiros quadros valem: neles o visor do comandante guarda o que reflete. As
// texturas de cada capítulo chegam pela rede durante a passagem, e no fim há uma espera por elas
const comeco = Number(de), RETA_FINAL = 0.4;
let t = 0;
// Na passagem muda nada aparece na tela, e o Windows só devolve a memória das texturas já largadas quando a placa termina o que tem a fazer: de tempos em tempos, espera-se por ela
const folego = () => pagina.evaluate(() => { document.querySelector('canvas[data-engine]')?.getContext('webgl2')?.finish(); });
const andar = async (ate_, cada) => { let n = 0; for (; t < ate_ - 1e-6; t += cada) { await passo(Math.min(cada, ate_ - t) * 1000); if (++n % 25 === 0 && cada > 0.05) { if (perdeu) { console.log('caiu na passagem, em', t.toFixed(1)); await firme(); } await folego(); await pagina.waitForTimeout(40); } } t = ate_; };
await andar(Math.min(0.2, comeco), 1 / 30);
if (comeco > 1) {
  await mudo(true); await andar(comeco - 1.5, 1); await andar(comeco - RETA_FINAL, 0.1); await mudo(false); // o mundo gira do mesmo jeito com passos longos
  await pagina.waitForLoadState('networkidle', { timeout: 60000 }).catch(() => {}); await pagina.waitForTimeout(5000);
}
await andar(comeco, 1 / 30);
const parcial = saida.replace(/\.mp4$/, '.parcial.mp4');
// A foto do navegador vem na matriz de cor do JPEG; vídeo em HD usa outra, e sem a troca os laranjas mudam de tom. Dez bits: os degradês
// escuros chegam inteiros à compressão final
const cor = `scale=${width}:${height}:flags=lanczos+accurate_rnd+full_chroma_int:in_color_matrix=bt601:out_color_matrix=bt709:in_range=full:out_range=limited,format=yuv420p10le`;
const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', fps, '-c:v', 'mjpeg', '-i', '-', '-vf', cor, '-c:v', 'libx264', '-crf', '10', '-preset', 'superfast', '-threads', '4', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-r', fps, parcial], { stdio: ['pipe', 'inherit', 'inherit'] });
const total = Math.round((ate - de) * fps), inicio = Date.now(), linha = await pagina.context().newCDPSession(pagina);
for (let n = 0; n < total; n++) {
  if (perdeu || n % 60 === 0) await firme();
  await passo(1000 / fps);
  const foto = Buffer.from((await linha.send('Page.captureScreenshot', { format: 'jpeg', quality: 96, clip: { x: 0, y: 0, width, height, scale: densidade } })).data, 'base64'); // direto ao navegador, sem passar pelo Playwright: um terço mais rápido
  if (!ff.stdin.write(foto)) await new Promise((r) => ff.stdin.once('drain', r));
  if (n % 100 === 0) console.log(n, '/', total, ((n + 1) / ((Date.now() - inicio) / 1000)).toFixed(2), 'q/s');
}
await firme();
ff.stdin.end();
const codigo = await new Promise((r) => ff.on('close', r));
await navegador.close();
if (codigo) process.exit(codigo);
await rename(parcial, saida); console.log('ok', saida, ((Date.now() - inicio) / 1000 / total).toFixed(2), 's por quadro');
