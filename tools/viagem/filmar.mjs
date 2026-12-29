// Grava a viagem guiada em vídeo, quadro a quadro, com o relógio da página parado entre um e outro: sai liso em qualquer
// máquina, mesmo sem placa de vídeo. Uso: NODE_PATH=<onde está o playwright> node filmar.mjs <url> <saida.mp4> <LxA> <de> <ate> [fps]
// Comece o trecho num corte de plano. CHROME=1 usa o Chrome instalado e a placa de vídeo; DENSIDADE=1.5 desenha maior e reduz, o
// que tira o serrilhado. FOTOS=12.5,40 tira só uma foto de cada instante, ao lado da saída. O site tem de ser um build com REACT_APP_AJUSTE=1.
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
await pagina.addInitScript(() => {
  window.__ajuste = { suave: 1 };
  // Quem comprime as texturas é um programa da placa (three/compactar.js): na passagem muda ele tem de desenhar, senão o traje sairia preto
  const P = WebGL2RenderingContext.prototype, dosBlocos = new WeakSet(); let blocos = false;
  const antes = (nome, f) => { const de = P[nome]; P[nome] = function chamada(...a) { f(a); return de.apply(this, a); }; };
  antes('shaderSource', ([sh, texto]) => { if (/out uvec4 bloco/.test(texto)) dosBlocos.add(sh); }); antes('attachShader', ([pr, sh]) => { if (dosBlocos.has(sh)) dosBlocos.add(pr); });
  antes('useProgram', ([pr]) => { blocos = Boolean(pr && dosBlocos.has(pr)); }); window.__desenha = () => !window.__mudo || blocos;
});
// O que a página ainda está baixando: enquanto houver, o filme espera, senão um mundo sairia liso, sem o mapa dele
let aCaminho = 0; [['request', 1], ['requestfinished', -1], ['requestfailed', -1]].forEach(([quando, n]) => pagina.on(quando, () => { aCaminho += n; }));
const sossego = async () => { if (aCaminho <= 0) return; for (let n = 0; aCaminho > 0 && n < 800; n++) await pagina.waitForTimeout(25); await pagina.waitForTimeout(500); };
await pagina.goto(url, { waitUntil: 'load', timeout: 240000 });
await pagina.waitForSelector('.viagem-principal:not(:disabled)', { timeout: 240000 });
console.log('placa:', await pagina.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), x = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER); }));
// as texturas de perto entram uma a uma depois do convite: o filme espera a rede ficar quieta
await pagina.waitForLoadState('networkidle', { timeout: 240000 }).catch(() => {}); await pagina.waitForTimeout(9000);
// Num vídeo não há o que clicar: saem os comandos, a barra e os botões do fim. O nome da área entra no começo de cada capítulo e sai sozinho, no relógio do filme
await pagina.addStyleTag({ content: `.viagem-comandos, .viagem-progresso, .viagem-voo::before, .viagem-fim > div, .viagem-fim svg { display: none !important } .viagem-fim, .viagem-tarja { animation: none !important }
@keyframes area-no-filme { 0% { opacity: 0; transform: translateY(-6px) } 8% { opacity: 1; transform: none } 84% { opacity: 1 } 100% { opacity: 0 } } .viagem-area { animation: area-no-filme 4.6s .5s both !important; transition: none !important }` });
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
  ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'].forEach((nome) => { const desenha = placa[nome]; placa[nome] = function chamada(...a) { if (window.__desenha()) desenha.apply(this, a); }; });
});
await pagina.waitForTimeout(800);
const passo = (ms) => pagina.evaluate((x) => window.__passo(x), ms), mudo = (sim) => pagina.evaluate((x) => { window.__mudo = x; }, sim);
await pagina.click('[data-testid=embarcar-sem-som]');
// As peças do filme chegam atrás do véu, e o tempo só corre quando ele sai: anda-se até lá, e a conta recomeça do zero
do { await passo(33); await pagina.waitForTimeout(30); } while (await pagina.evaluate(() => !document.querySelector('.viagem-voo') || Boolean(document.querySelector('.viagem-veu'))));
await pagina.evaluate(() => window.__relogio.irPara(0));
// O mundo gira igual em todos os trechos. Os primeiros quadros valem: neles o visor do comandante guarda o que reflete. As
// texturas de cada capítulo chegam pela rede durante a passagem, e no fim há uma espera por elas
const comeco = Number(de), RETA_FINAL = 0.4;
let t = 0;
// Na passagem muda nada aparece na tela, e o Windows só devolve a memória das texturas já largadas quando a placa termina o que tem a fazer: de tempos em tempos, espera-se por ela
const folego = () => pagina.evaluate(() => { document.querySelector('canvas[data-engine]')?.getContext('webgl2')?.finish(); });
const andar = async (ate_, cada) => { if (ate_ <= t) return; let n = 0; for (; t < ate_ - 1e-6; t += cada) { await passo(Math.min(cada, ate_ - t) * 1000); if (++n % 25 === 0 && cada > 0.05) { if (perdeu) { console.log('caiu na passagem, em', t.toFixed(1)); await firme(); } await folego(); await pagina.waitForTimeout(40); } } t = ate_; };
await andar(Math.min(0.2, comeco), 1 / 30);
// CORTES: onde começam os trechos anteriores. A face de cada planeta é posta no corte: num passo longo ela sairia até um segundo tarde, e um trecho que começa no meio daquele mundo não emendaria no anterior
const cortes = (process.env.CORTES || '').split(',').filter(Boolean).map(Number);
const chegarA = async (alvo) => {
  for (const corte of cortes.filter((c) => c - 0.1 > t && c + 1.6 < alvo)) { await mudo(!process.env.FOTOS); await andar(corte - 0.1, 1); await andar(corte + 0.1, 1 / 30); }
  if (alvo - t > 1) { await mudo(!process.env.FOTOS); /* o visor dele guarda o reflexo no corte: nas fotos, o corte pode estar no caminho */ await andar(alvo - 1.5, 1); await andar(alvo - RETA_FINAL, 0.1); await mudo(false); await sossego(); } // o mundo gira do mesmo jeito com passos longos
  await andar(alvo, 1 / 30);
};
if (process.env.FOTOS) {
  for (const alvo of process.env.FOTOS.split(',').map(Number)) { await chegarA(alvo); await firme(); await pagina.screenshot({ path: saida.replace(/\.\w+$/, `_${String(Math.round(alvo * 10)).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 90 }); }
  await navegador.close(); process.exit(0);
}
// Com o relógio parado, a cena ainda tem o que abrir: a cabine e as texturas que chegaram na passagem entram aos poucos, quadro a quadro
if (comeco > 1) { await chegarA(comeco - RETA_FINAL); await pagina.waitForTimeout(3000); for (let n = 0; n < 90; n++) { await passo(0); await pagina.waitForTimeout(40); if (n % 30 === 0) await sossego(); } }
await andar(comeco, 1 / 30);
const parcial = saida.replace(/\.mp4$/, '.parcial.mp4');
// A foto do navegador vem na matriz de cor do JPEG; vídeo em HD usa outra, e sem a troca os laranjas mudam de tom. Dez bits: os degradês
// escuros chegam inteiros à compressão final
const cor = `scale=${width}:${height}:flags=lanczos+accurate_rnd+full_chroma_int:in_color_matrix=bt601:out_color_matrix=bt709:in_range=full:out_range=limited,format=yuv420p10le`;
const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', fps, '-c:v', 'mjpeg', '-i', '-', '-vf', cor, '-c:v', 'libx264', '-crf', '10', '-preset', 'superfast', '-threads', '4', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-r', fps, parcial], { stdio: ['pipe', 'inherit', 'inherit'] });
const total = Math.round((ate - de) * fps), inicio = Date.now(), linha = await pagina.context().newCDPSession(pagina);
const para = Number(process.env.PARA || Infinity); let foto = null; // PARA: um nada antes do fim do programa, em que a página já é outra; dali em diante, o último quadro se repete
for (let n = 0; n < total; n++) {
  if (perdeu || n % 60 === 0) await firme();
  if (!foto || comeco + (n + 1) / fps < para) { await passo(1000 / fps); await sossego(); foto = Buffer.from((await linha.send('Page.captureScreenshot', { format: 'jpeg', quality: 96, clip: { x: 0, y: 0, width, height, scale: densidade } })).data, 'base64'); } // direto ao navegador, sem passar pelo Playwright: um terço mais rápido
  if (!ff.stdin.write(foto)) await new Promise((r) => ff.stdin.once('drain', r));
  if (n % 100 === 0) console.log(n, '/', total, ((n + 1) / ((Date.now() - inicio) / 1000)).toFixed(2), 'q/s');
}
await firme();
ff.stdin.end();
const codigo = await new Promise((r) => ff.on('close', r));
await navegador.close();
if (codigo) process.exit(codigo);
await rename(parcial, saida); console.log('ok', saida, ((Date.now() - inicio) / 1000 / total).toFixed(2), 's por quadro');
