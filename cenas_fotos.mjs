// Fotos de trabalho da frente cenas (fora do commit). node cenas_fotos.mjs <url> <saida> <LxA> <nome=segundo do programa,...>  AJUSTE='{...}' troca planos sem montar de novo
import { mkdirSync, appendFileSync, writeFileSync } from 'node:fs'; import path from 'node:path';
const [, , url, saida, tam, quais] = process.argv, [w, h] = tam.split('x').map(Number); process.env.URL_DO_SITE = url; process.env.CHROME = '1'; mkdirSync(saida, { recursive: true });
const A = await import('./frontend/e2e/apoio.mjs'), trechos = A.HISTORIA, log = path.join(saida, 'registro.txt'); writeFileSync(log, ''); const t0 = Date.now(), nota = (x) => { console.log(x); appendFileSync(log, `${((Date.now() - t0) / 1000).toFixed(1)} ${x}\n`); };
const daLinha = (s) => { let falta = s; for (const [de, ate] of trechos) { if (falta < ate - de) return de + falta; falta -= ate - de; } return trechos.at(-1)[1] - 0.05; };
const n = await A.abrirNavegador(), ajuste = process.env.AJUSTE; if (ajuste) { const novo = n.newContext.bind(n); n.newContext = async (o) => { const c = await novo(o); await c.addInitScript((a) => { window.__ajuste = JSON.parse(a); }, ajuste); return c; }; }
const p = await A.abrirPagina(n, { w, h, celular: w < h, endereco: '?ao-vivo=1&historia=1' }); await p.addStyleTag({ content: '.viagem-comandos,.viagem-progresso,.viagem-tarja,.viagem-area,.viagem-abertura{display:none!important}' }); nota('aberta'); await A.embarcar(p, 'embarcar-sem-som', trechos); nota('embarcou');
for (const [nome, s] of quais.split(',').map((x) => x.split('=')).map(([a, b]) => [a, Number(b)]).sort((a, b) => a[1] - b[1])) {
  const t = daLinha(s); await A.irPara(p, t - 0.7); await p.waitForTimeout(250); await p.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {}); await A.irPara(p, t); await p.waitForTimeout(150); await p.screenshot({ path: path.join(saida, `${nome}.jpg`), type: 'jpeg', quality: 88 }); nota(`${nome} ${s}`);
}
nota(`erros ${JSON.stringify([...new Set(p.erros || [])].slice(0, 8))}`); nota(`avisos ${JSON.stringify([...new Set(p.avisos || [])].slice(0, 8))}`); nota('FIM'); await n.close();
