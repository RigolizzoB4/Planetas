// Filma a historia e os episodios em paralelo, junta cada um com o som e comprime.
// node filmar_obra.mjs <pasta com index.html, obra.json, cartao.mp4 e som/> <saida> [trabalhadores=3] [so=historia,marte]
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const [, , site, saida, quantos = '3', so = ''] = process.argv, FPS = Number(process.env.FPS || 30), PORTA = 4207, hora = () => new Date().toLocaleTimeString('pt-BR');
const quer = so.replace('so=', '').split(',').filter(Boolean), todas = JSON.parse(fs.readFileSync(`${site}/obra.json`, 'utf8')), fonteDe = ({ mesmo, nome }) => mesmo || nome;
const fitas = todas.filter((f) => !quer.length || quer.includes(fonteDe(f)));
fs.mkdirSync(saida, { recursive: true });
const diz = (t) => { console.log(hora(), t); fs.appendFileSync(`${saida}/registro.txt`, `${hora()} ${t}\n`); };
const rodar = (cmd, args, env = {}) => new Promise((certo) => { const p = spawn(cmd, args, { env: { ...process.env, ...env }, windowsHide: true }); let t = ''; p.stdout.on('data', (d) => { t += d; }); p.stderr.on('data', (d) => { t += d; }); p.on('close', (c) => certo([c, t.trim().split('\n').slice(-3).join(' | ')])); });
const servidor = spawn('node', ['estatico.mjs', site, String(PORTA)], { windowsHide: true, stdio: 'ignore' });
const trechos = fitas.filter(({ mesmo }) => !mesmo).flatMap(({ nome, url, cortes }) => cortes.slice(0, -1).map((de, n) => ({ nome, url, de, ate: cortes[n + 1], arq: `${saida}/${nome}_${String(n).padStart(2, '0')}.mp4`, vezes: 0 }))).sort((a, b) => (a.nome === 'historia' ? 0 : 1) - (b.nome === 'historia' ? 0 : 1));
const fila = trechos.filter(({ arq }) => !fs.existsSync(arq)), montadas = new Set(), juntando = [];
const montar = async (f) => {
  const meus = trechos.filter(({ nome }) => nome === fonteDe(f)); if (montadas.has(f.nome) || meus.some(({ arq }) => !fs.existsSync(arq))) return; montadas.add(f.nome);
  const lista = `${saida}/${f.nome}.txt`; if (f.cartao) fs.copyFileSync(`${site}/${f.cartao}`, `${saida}/${f.cartao}`);
  fs.writeFileSync(lista, [...meus.map(({ arq }) => path.basename(arq)), ...(f.cartao ? [f.cartao] : [])].map((a) => `file '${a}'`).join('\n'));
  const some = f.cartao ? `fade=t=out:st=${(meus.at(-1).ate - 0.8).toFixed(2)}:d=0.8:enable='lt(t,${meus.at(-1).ate.toFixed(3)})',` : '';
  const [c, t] = await rodar('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lista, '-i', `${site}/som/${f.nome}.m4a`, '-map', '0:v', '-map', '1:a', '-vf', `${some}scale=flags=accurate_rnd:sws_dither=ed,format=yuv420p`, '-c:v', 'libx264', '-preset', 'slow', '-crf', String(f.crf || 23), '-maxrate', '5M', '-bufsize', '10M', '-profile:v', 'high', '-level', '4.1', '-x264-params', 'aq-mode=3:aq-strength=0.9:deblock=0,0:keyint=60:rc-lookahead=50', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-threads', '5', '-c:a', 'copy', '-movflags', '+faststart', `${saida}/pronto_${f.nome}.parcial.mp4`]);
  if (!c) fs.renameSync(`${saida}/pronto_${f.nome}.parcial.mp4`, `${saida}/pronto_${f.nome}.mp4`);
  diz(`MONTADA ${f.nome} ${c ? `FALHOU ${t}` : `${(fs.statSync(`${saida}/pronto_${f.nome}.mp4`).size / 1e6).toFixed(1)} MB`}`);
};
const trabalhar = async () => { for (;;) { const t = fila.shift(); if (!t) return; const [c, x] = await rodar('node', ['filmar.mjs', `http://127.0.0.1:${PORTA}/${t.url}`, t.arq, '1920x1080', String(t.de), String(t.ate), String(FPS)], { CHROME: '1', DENSIDADE: process.env.DENSIDADE || '1.5', NODE_PATH: `${process.cwd()}/node_modules` });
  diz(`${path.basename(t.arq)} ${c ? 'FALHOU' : 'ok'} ${x.slice(-160)}`); if (c && t.vezes < 2) { t.vezes += 1; fila.push(t); } else if (!c) for (const f of fitas) if (fonteDe(f) === t.nome) juntando.push(montar(f)); } };
diz(`comeco: ${trechos.length} trechos, ${fila.length} por filmar`); await new Promise((r) => setTimeout(r, 1500));
for (const f of fitas) juntando.push(montar(f));
await Promise.all(Array.from({ length: Number(quantos) }, (_, i) => new Promise((r) => setTimeout(r, i * 20000)).then(trabalhar)));
await Promise.all(juntando); servidor.kill(); diz('FIM');
