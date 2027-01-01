// Suíte de ponta a ponta do Planetas. Uso no README. Sem argumento roda tudo; com nomes de bloco, só eles.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  URL_DO_SITE, DADOS, JORNADA, CAPITULOS, PARADAS, TOTAL, CHEGA, OFERECE, HISTORIA, LICOES, noPrograma, duracao, FOTOS, placar, abrirBloco, verificar, igual, anotar, servidor, abrirNavegador, abrirPagina,
  id, passo, foto3d, capturar, claridade, retrato, naAbertura, explorar, partir, embarcar, irPara, itens, focado, abrirLista, fecharLista, fecharFicha, medir, conferirMedida
} from './apoio.mjs';

const { corpos: CORPOS, esteira: ESTEIRA, apoio: APOIO } = DADOS;
const nomeNaB4 = (c) => [c.name, c.type !== 'curso' && c.customFields?.moduleName].filter(Boolean).join(' · ');
// Mesma regra da ficha: o próprio curso, ou os da área dela
const CURSOS = CORPOS.filter((c) => c.type === 'curso').map((c) => c.customFields.curso);
const cursosEsperados = (c) => (c.type === 'curso' ? [c.customFields.curso] : CURSOS.filter(({ area }) => area === c.sceneKey));
const chaves = (lista) => lista.map((c) => c.sceneKey).sort();
const TODOS = chaves(CORPOS);
const longe = (a, b) => Math.hypot(...a.pos.map((v, i) => v - b.pos[i]));
const visivel = (p, nome) => id(p, nome).isVisible();
const FICHA = '[data-ficha]';
// O nome de um planeta não some: todo planeta à vista, sem painel por cima nem colado nele, tem o dele escrito, com a área
const todoPlanetaTemNome = async (p, quando) => {
  await passo(p, 100, 12);
  const sem = await p.evaluate((fichas) => {
    const c = window.__teste.camera(), q = document.querySelector('[data-testid="solar-system-canvas"] canvas').getBoundingClientRect(), v = c.position.clone();
    const escritos = [...document.querySelectorAll('.nomes li:not(.menor)')].filter((li) => Number(li.style.opacity) > 0.9).map((li) => li.innerText.replace(/\s*\n\s*/, ' · '));
    return fichas.filter(({ chave, nome }) => { window.__teste.cena.scene.getObjectByName(chave).getWorldPosition(v).project(c); const x = q.left + ((v.x + 1) / 2) * q.width, y = q.top + ((1 - v.y) / 2) * q.height, em = (dx, dy) => document.elementFromPoint(x + dx, y + dy)?.tagName; return v.z < 1 && em(0, 0) === 'CANVAS' && [[-60, 0], [60, 0], [0, -30], [0, 30]].every(([dx, dy]) => [undefined, 'CANVAS'].includes(em(dx, dy))) && !escritos.includes(nome); }).map(({ nome }) => nome);
  }, CORPOS.filter(({ type }) => ['sun', 'planet'].includes(type)).map((c) => ({ chave: c.sceneKey, nome: nomeNaB4(c) })));
  igual(`todo planeta à vista tem o nome e a área, ${quando}`, sem, []);
};
// Um ponto da cena longe de todo corpo: o céu anda durante a suíte, e um lugar fixo às vezes cai num planeta, que o toque escolheria
const longeDeTodos = (p) => p.evaluate((nomes) => {
  const c = window.__teste.camera(), q = document.querySelector('[data-testid="solar-system-canvas"] canvas').getBoundingClientRect(), v = c.position.clone();
  const corpos = nomes.flatMap((nome) => { const o = window.__teste.cena.scene.getObjectByName(nome); if (!o) return []; o.getWorldPosition(v).project(c); return [[q.left + ((v.x + 1) / 2) * q.width, q.top + ((1 - v.y) / 2) * q.height]]; });
  const folga = ([x, y]) => (document.elementFromPoint(x, y)?.tagName === 'CANVAS' ? Math.min(...corpos.map(([a, b]) => Math.hypot(a - x, b - y))) : -1), pontos = [];
  for (let x = 40; x < q.width; x += 40) for (let y = 40; y < q.height; y += 40) pontos.push([x, y]);
  return pontos.reduce((a, b) => (folga(b) > folga(a) ? b : a));
}, TODOS);
const legenda = async (p) => (await id(p, 'viagem-legenda').textContent()).trim().replaceAll('\u00a0', ' ').replaceAll('\u2060', ''); // as palavras curtas vêm coladas à seguinte
// Uma frase por legenda. A maior de um capítulo nunca é das de uma palavra só, que saem junto com a seguinte
const frases = (c) => c.fala.flatMap((f) => f.frases), maiorFrase = (c) => frases(c).reduce((a, b) => (b.texto.length > a.texto.length ? b : a));

// Quanto da viagem já passou, de 0 a 1: a barra tem um pedaço por parada, com a largura da duração dela
const progresso = (p) => p.locator('.viagem-trechos').evaluate((b) => { let feito = 0, inteiro = 0; for (const e of b.children) { const w = e.getBoundingClientRect().width; inteiro += w; feito += w * new DOMMatrix(getComputedStyle(e.firstElementChild).transform).a; } return feito / inteiro; });
const fraseEm = (t) => CAPITULOS.flatMap(frases).find((f) => t >= f.t && t <= f.fim)?.texto;

async function semErro(p, onde) {
  verificar(`${onde}: console sem erro e nenhum pedido com 4xx/5xx`, !p.erros.length, [...new Set(p.erros)].join(' | '));
  if (p.avisos.length) anotar(`${onde}: avisos no console: ${[...new Set(p.avisos)].join(' | ')}`);
  p.erros.length = 0; p.avisos.length = 0;
}
// Depois de subir para a placa, a imagem aberta não serve mais, e uma de 2048 segura 8 MB da memória do aparelho
async function imagensFechadas(p, onde) {
  await p.waitForFunction(() => window.__teste.abertas().MB < 60, null, { timeout: 15000, polling: 500 }).catch(() => {}); // elas sobem uma a uma, em segundo plano
  const { quantas, MB } = await p.evaluate(() => window.__teste.abertas());
  verificar(`${onde}: imagem que já está na placa não fica aberta na memória`, quantas > 30 && MB < 60, `${MB.toFixed(0)} MB abertos, de ${quantas} imagens`);
}
async function exploracaoLiberada(p, onde) {
  await id(p, 'viagem-voo').waitFor({ state: 'detached', timeout: 180000 });
  await explorar(p);
  verificar(`${onde}: topo e controles voltam`, await visivel(p, 'sidebar-toggle') && await visivel(p, 'controls-panel'));
  igual(`${onde}: a lente volta ao normal`, (await foto3d(p)).fov, 36);
  const antes = await foto3d(p);
  await p.mouse.move(720, 600); await p.mouse.down(); await p.mouse.move(860, 560, { steps: 4 }); await p.mouse.up();
  await passo(p, 50, 3);
  verificar(`${onde}: arrastar gira a cena`, longe(antes, await foto3d(p)) > 1);
}

const BLOCOS = {
  // A primeira tela: título, frase, o filme e a dica; ler a história no menu; e os três caminhos
  async abertura(p) {
    igual('foco inicial na jornada, não num botão', await focado(p), 'jornada');
    await imagensFechadas(p, 'abertura');
    verificar('o título, para o leitor de tela', await p.getByRole('heading', { name: 'Academia Grupo B4' }).count() === 1);
    verificar('menus da exploração escondidos', !(await id(p, 'app-header').count()) && !(await id(p, 'sidebar').count()) && !(await id(p, 'controls-panel').count()));
    verificar('os minutos à vista', (await id(p, 'embarcar-com-som').innerText()).endsWith(`· ${Math.round(duracao(HISTORIA) / 60)} min`));
    verificar('uso interno, à vista', (await id(p, 'viagem-convite').innerText()).includes('Uso interno da B4.'));
    await capturar(p, 'abertura_1440');
    await id(p, 'jornada-menu').click(); await p.getByText('Ler a história').click();
    verificar('ler a história: abre o texto corrido, com os quadros', (await id(p, 'viagem-leitura').innerText()).includes(CAPITULOS.at(-1).fala[0].texto) && await p.locator('.viagem-leitura .quadro').count() === CAPITULOS.filter((c) => !c.aula).flatMap((c) => c.quadros || []).length);
    await capturar(p, 'abertura_leitura'); await p.keyboard.press('Escape'); igual('Esc fecha o menu, e o foco volta ao botão dele', await focado(p), 'jornada-menu');
    // caminho 1: explorar
    await explorar(p); verificar('Explorar: sem voo', !(await id(p, 'viagem-convite').count()) && !(await id(p, 'viagem-voo').count()) && await visivel(p, 'controls-panel'));
    igual('Explorar: foco no botão de rever', await focado(p), 'rever-viagem'); await capturar(p, 'explorar_1440');
    await abrirLista(p); igual('Explorar: a lista traz todos os corpos', (await itens(p)).sort(), TODOS); await fecharLista(p);

    // caminho 2: com som
    await embarcar(p, 'embarcar-com-som');
    igual('com som: botão diz "Desligar som"', await id(p, 'viagem-som').innerText(), 'Desligar som');
    await p.waitForTimeout(2500);
    const som = () => p.evaluate(() => { const s = window.__teste.sons.at(-1); return s && { tempo: s.currentTime, parado: s.paused, mudo: s.muted, erro: s.error?.message || '', pronto: s.readyState }; });
    const tocando = await som();
    verificar('com som: a trilha toca', tocando && !tocando.parado && tocando.tempo > 0 && !tocando.erro, JSON.stringify(tocando));
    await id(p, 'viagem-pausa').click(); await p.waitForTimeout(300);
    verificar('com som: pausar para a trilha', (await som())?.parado === true, JSON.stringify(await som()));
    await id(p, 'viagem-pausa').click(); await p.waitForTimeout(800);
    verificar('com som: continuar retoma a trilha', (await som())?.parado === false, JSON.stringify(await som()));
    await id(p, 'viagem-som').click(); await passo(p, 20, 1);
    verificar('com som: desligar emudece', (await som())?.mudo === true && await id(p, 'viagem-som').innerText() === 'Ligar som', JSON.stringify(await som()));
    await id(p, 'viagem-sair').click(); await p.waitForTimeout(200);
    verificar('com som: ao sair a trilha para', (await som())?.parado === true, JSON.stringify(await som()));

    // caminho 3: sem som
    await passo(p, 50, 2); await embarcar(p); const quantos = await p.evaluate(() => window.__teste.sons.length);
    igual('sem som: botão diz "Ligar som"', await id(p, 'viagem-som').innerText(), 'Ligar som');
    await irPara(p, 20); igual('sem som: nenhum áudio criado no caminho', await p.evaluate(() => window.__teste.sons.length), quantos);
    await id(p, 'viagem-som').click(); await p.waitForTimeout(1500); await passo(p, 20, 1);
    igual('sem som: o botão passa a "Desligar som"', await id(p, 'viagem-som').innerText(), 'Desligar som');
    const ligado = await som();
    verificar('sem som: ligar no meio começa no ponto da viagem', ligado && Math.abs(ligado.tempo - 20) < 4 && !ligado.parado, JSON.stringify(ligado));
    await id(p, 'viagem-sair').click(); await explorar(p);
  },

  // Os doze mundos, um por tela: a roda, as teclas e o índice; a ficha por cima; e o filme, a lição e a exploração, que voltam ao mesmo mundo
  async jornada(p) {
    await naAbertura(p); const mundo = () => id(p, 'jornada').getAttribute('data-mundo'), chegar = () => passo(p, 100, 18), vistos = [], ruins = [];
    await p.mouse.move(720, 450); await p.mouse.wheel(0, 120); await p.waitForTimeout(100); await chegar(); igual('a roda leva ao primeiro mundo', await mundo(), JORNADA.paradas[0].corpo);
    for (const { corpo, area, frase } of JORNADA.paradas) {
      if (await mundo() !== corpo) { await p.keyboard.press('ArrowDown'); await chegar(); }
      const texto = await id(p, 'jornada-texto').innerText(), q = await p.evaluate(() => {
        const { scene, renderer } = window.__teste.cena, corpos = ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto', 'Moon', 'Titan'];
        renderer.info.autoReset = false; renderer.info.reset(); window.__teste.passo(16); const desenhos = renderer.info.render.calls; renderer.info.autoReset = true;
        return { desenhos, nomes: corpos.filter((n) => scene.getObjectByName(n)?.visible) };
      });
      vistos.push(await mundo()); if (![area, frase].every((x) => texto.includes(x))) ruins.push(`${corpo}: ${texto}`);
      igual(`${corpo}: só ele na cena`, q.nomes, corpo === 'Sun' ? [] : [corpo]); verificar(`${corpo}: menos de 25 desenhos por quadro`, q.desenhos > 2 && q.desenhos < 25, String(q.desenhos));
      await capturar(p, `jornada_${String(vistos.length).padStart(2, '0')}_${corpo}`);
    }
    igual('um por vez, na ordem', vistos, JORNADA.paradas.map(({ corpo }) => corpo)); verificar('cada um diz a área e a frase dele', !ruins.length, ruins.join(' | '));
    await p.keyboard.press('ArrowDown'); await chegar(); igual('depois do último, o fim', [await mundo(), await visivel(p, 'jornada-cursos')], ['Fim', true]); await capturar(p, 'jornada_fim');
    await id(p, 'mundo-Mars').click(); await chegar(); igual('o índice leva direto', await mundo(), 'Mars');
    await id(p, 'jornada-ficha').click(); await p.locator(FICHA).waitFor(); await passo(p, 200, 4); igual('a ficha abre por cima do mesmo mundo', await mundo(), 'Mars'); await capturar(p, 'jornada_ficha');
    await p.keyboard.press('Escape'); await passo(p, 50, 2); igual('Esc fecha a ficha, e a jornada fica', [await p.locator(FICHA).count(), await mundo()], [0, 'Mars']);
    await partir(p, 'jornada-licao'); await passo(p, 500, 4); igual('a lição é a do mundo', await id(p, 'viagem-area').locator('span').innerText(), CAPITULOS.find((c) => c.aula && c.episodio === 'Mars').titulo);
    await id(p, 'viagem-sair').click(); await passo(p, 50, 4); igual('sair da lição volta ao mesmo mundo', await mundo(), 'Mars');
    await explorar(p); await id(p, 'rever-viagem').click(); await passo(p, 50, 4); igual('a exploração também', await mundo(), 'Mars');
    await partir(p, 'jornada-filme'); await passo(p, 500, 4); await id(p, 'viagem-sair').click(); await passo(p, 50, 4); igual('e o filme', await mundo(), 'Mars');
    await explorar(p);
  },

  async viagem(p) {
    await explorar(p); await naAbertura(p); igual('rever: a jornada volta com o foco nela', await focado(p), 'jornada');
    const naBarra = () => noPrograma(HISTORIA, p.t) / duracao(HISTORIA);
    await embarcar(p);
    verificar('voo sem menus por cima', !(await id(p, 'app-header').count()) && !(await id(p, 'controls-panel').count()) && !(await p.locator(FICHA).count()));
    await irPara(p, 2);
    igual('silêncio antes da primeira fala: legenda vazia', await legenda(p), '');
    igual('foco no botão de pausa', await focado(p), 'viagem-pausa');
    for (const [nome, antes] of [['volante', 4.3], ['porta', 2.2], ['soleira', 0.6]]) { await irPara(p, CAPITULOS[2].inicio - antes); await capturar(p, `viagem_01_${nome}`); }
    await irPara(p, CAPITULOS[2].inicio + 0.3); // já é o capítulo da cabine, e a câmera ainda não passou da porta
    verificar('a nave fica no quadro até a câmera passar pela porta', await p.evaluate(() => { let o = window.__teste.cena.scene.getObjectByName('Aurora7'); while (o?.visible) o = o.parent; return !o; }));
    // Pausa: o relógio da página anda, o da viagem não
    await irPara(p, CAPITULOS[2].inicio + 1); await capturar(p, 'viagem_antes_da_pausa'); await id(p, 'viagem-pausa').click();
    igual('pausar: o botão vira "Continuar"', await id(p, 'viagem-pausa').innerText(), 'Continuar');
    const parada = await progresso(p), camera = await foto3d(p), fala = await legenda(p);
    await passo(p, 5000, 3);
    verificar('pausar: tempo e legenda param', Math.abs(await progresso(p) - parada) < 1e-4 && await legenda(p) === fala, `progresso ${parada} > ${await progresso(p)}`);
    const andou = longe(camera, await foto3d(p));
    if (andou > 0.3) anotar(`na pausa os planetas e a nave seguem em órbita: a câmera andou ${andou.toFixed(1)} em 15 s`);
    await capturar(p, 'viagem_pausada');
    await id(p, 'viagem-pausa').click(); await passo(p, 1000, 1); p.t += 1;
    verificar('continuar: segue de onde parou', await id(p, 'viagem-pausa').innerText() === 'Pausar' && Math.abs(await progresso(p) - parada - 1 / duracao(HISTORIA)) < 0.003, `${parada} > ${await progresso(p)}`);
    // Teclado e barra: 10 s para trás e para a frente, e o toque num ponto dela
    const daqui = await progresso(p), dez = 10 / duracao(HISTORIA);
    await p.keyboard.press('ArrowRight'); await passo(p, 20, 1); verificar('seta: 10 s para a frente', Math.abs(await progresso(p) - daqui - dez) < 0.004, String(await progresso(p) - daqui));
    await id(p, 'viagem-atras').click(); await passo(p, 20, 1); verificar('botão: 10 s para trás', Math.abs(await progresso(p) - daqui) < 0.004, String(await progresso(p) - daqui));
    const caixa = await id(p, 'viagem-barra').boundingBox(), meio = [caixa.x + caixa.width / 2, caixa.y + caixa.height / 2]; await p.mouse.move(...meio);
    const dita = await p.locator('.viagem-ponta').innerText().catch(() => 'nada'); verificar('barra: o mouse mostra o tempo e a parada', /^\d:\d\d · \S/.test(dita), dita);
    await capturar(p, 'viagem_barra'); await p.mouse.click(...meio); await passo(p, 20, 2);
    verificar('barra: o toque leva até lá', Math.abs(await progresso(p) - 0.5) < 0.01, String(await progresso(p)));
    await p.mouse.move(700, 400); await p.keyboard.press('Escape'); await passo(p, 50, 2);
    // Quem saiu no meio volta de onde estava
    await naAbertura(p); const convite = await id(p, 'continuar-viagem').innerText();
    verificar('abertura: oferece continuar, com a parada e o minuto', /^Continuar d\S+ .+, \d:\d\d$/.test(convite), convite); await capturar(p, 'abertura_continuar');
    await id(p, 'continuar-viagem').click(); await passo(p, 20, 2); verificar('continuar: no mesmo ponto', Math.abs(await progresso(p) - 0.5) < 0.01, String(await progresso(p)));
    await id(p, 'viagem-sair').click(); await passo(p, 50, 2); await embarcar(p);

    for (const c of CAPITULOS.filter(({ aula }) => !aula)) {
      const n = CAPITULOS.indexOf(c), f = maiorFrase(c);
      if (n > 3 && c.corpo && c.corpo !== 'Earth') { // o plano começa um pouco antes do capítulo: a troca não pode trazer a Terra de volta, atrás do corpo dele
        await irPara(p, c.inicio + 0.2);
        verificar(`capítulo ${c.id}: a Terra não aparece atrás`, !(await p.evaluate(() => window.__teste.cena.scene.getObjectByName('Earth').visible)));
      }
      await irPara(p, (f.t + f.fim) / 2);
      const area = id(p, 'viagem-area');
      igual(`capítulo ${c.id}: área e título`, [await area.locator('strong').innerText(), await area.locator('span').innerText()], [c.area, c.titulo]);
      const escrita = await legenda(p); verificar(`capítulo ${c.id}: legenda`, escrita.endsWith(f.texto), escrita); // uma ou duas palavras soltas saem junto com a frase
      const barra = await progresso(p);
      verificar(`capítulo ${c.id}: progresso acompanha o tempo`, Math.abs(barra - naBarra()) < 0.01, `${barra} x ${naBarra()}`);
      await capturar(p, `viagem_${String(n + 1).padStart(2, '0')}_${c.id}`);
      if (c.id === 'checagem') await imagensFechadas(p, 'em Marte, com os mapas de perto');
    }
    // Fim natural: solta o relógio nos últimos segundos e deixa o site terminar sozinho
    await irPara(p, TOTAL - 1.2);
    verificar('perto do fim ainda está no voo', await visivel(p, 'viagem-voo'));
    await p.evaluate(() => window.__teste.soltar());
    await id(p, 'viagem-voo').waitFor({ state: 'detached', timeout: 180000 }).catch(() => {});
    verificar('fim natural: a tela do fim continua, com o foco', await visivel(p, 'viagem-cursos') && await focado(p) === 'viagem-cursos', await focado(p));
    await p.evaluate(() => window.__teste.congelar()); await p.waitForTimeout(500);
    verificar('fim natural: lista fechada', !(await id(p, 'sidebar').count()));
    await capturar(p, 'viagem_fim');
    await id(p, 'explorar-planetas').click();
    verificar('explorar os planetas: a tela do fim sai', !(await id(p, 'viagem-cursos').count()));
    await exploracaoLiberada(p, 'fim natural');
    await naAbertura(p); igual('quem chegou ao fim não é chamado a continuar', await id(p, 'continuar-viagem').count(), 0);

    for (const [nome, instante, sair] of [['Esc no começo', 3, () => p.keyboard.press('Escape')], ['Esc dentro da cabine', CAPITULOS[2].inicio + 9, () => p.keyboard.press('Escape')], ['botão Sair', CAPITULOS.find((c) => c.id === 'mercado').inicio + 9, () => id(p, 'viagem-sair').click()], ['Voltar do celular', 30, () => p.goBack()]]) {
      await embarcar(p); await passo(p, 20, 2);
      igual(`${nome}: "do começo" parte do primeiro capítulo`, await id(p, 'viagem-area').locator('span').innerText(), CAPITULOS[0].titulo);
      await irPara(p, instante); await sair();
      await exploracaoLiberada(p, nome);
    }
    // A lista de paradas: pausa a viagem e leva a qualquer uma; o Esc fecha só ela
    await embarcar(p);
    await irPara(p, CAPITULOS.find((c) => c.id === 'comercial').inicio + 1); await id(p, 'viagem-lista').click(); await passo(p, 50, 2);
    igual('paradas: uma por corpo, e a viagem pausa', [await id(p, 'viagem-paradas').locator('button').count(), await id(p, 'viagem-pausa').innerText()], [PARADAS.length, 'Continuar']);
    await capturar(p, 'viagem_paradas'); await p.keyboard.press('Escape'); await passo(p, 50, 1);
    igual('paradas: Esc fecha a lista, e a viagem segue', [await id(p, 'viagem-paradas').count(), await id(p, 'viagem-voo').count(), await id(p, 'viagem-pausa').innerText()], [0, 1, 'Pausar']);
    await id(p, 'viagem-lista').click(); await id(p, 'viagem-paradas').getByRole('button', { name: 'Checagem' }).first().click(); await passo(p, 300, 2);
    igual('paradas: escolher uma leva até ela, andando', [await id(p, 'viagem-area').locator('strong').innerText(), await id(p, 'viagem-pausa').innerText()], ['Checagem', 'Pausar']);
    await id(p, 'viagem-sair').click(); await explorar(p);
    // Rever com ficha aberta: a ficha não pode sobrar por cima da jornada
    await abrirLista(p); await id(p, 'sidebar-item-Mars').click(); await p.locator(FICHA).waitFor();
    await id(p, 'rever-viagem').click();
    verificar('rever com ficha aberta fecha a ficha', !(await p.locator(FICHA).count()) && await visivel(p, 'jornada'));
    await explorar(p);
    igual('depois de rever e explorar: foco volta ao botão de rever', await focado(p), 'rever-viagem');
  },

  // O fim, com os cursos do time, e as lições, uma por planeta
  async licoes(p) {
    // O fim é a entrada no site: a câmera para na vista da exploração, cinco segundos, e a página aparece em volta dela com os cursos
    const pagina = async () => [await id(p, 'sidebar-toggle').count(), await id(p, 'controls-panel').count(), await p.locator('footer').count()];
    await embarcar(p); await irPara(p, CHEGA + 0.1); const chegou = await foto3d(p); await capturar(p, 'fim_sistema'); // a foto espera as beiras sumirem
    igual('a câmera para, só com os nomes na tela', [await pagina(), await p.locator('.viagem-tarja').evaluate((e) => getComputedStyle(e).opacity)], [[0, 0, 0], '0']);
    await irPara(p, OFERECE - 0.1); verificar('ela fica parada por cinco segundos', OFERECE - CHEGA >= 5 && longe(chegou, await foto3d(p)) < 0.05, `${(OFERECE - CHEGA).toFixed(1)} s, andou ${longe(chegou, await foto3d(p)).toFixed(3)}`);
    igual('antes do fim, nenhum link na tela', [await id(p, 'viagem-cursos').count(), await p.locator('.viagem-voo a').count()], [0, 0]);
    await irPara(p, OFERECE + 0.6); await p.waitForTimeout(700); igual('com os cursos, a página aparece em volta, e os comandos do filme saem', [await pagina(), await id(p, 'viagem-sair').isVisible()], [[1, 1, 1], false]);
    await irPara(p, OFERECE + 2); await passo(p, 33, 40); const SOL = [0.462, 0.44, 0.076, 0.12], noFim = await retrato(p, SOL); await capturar(p, 'fim_no_filme');
    await p.mouse.move(...await longeDeTodos(p)); await p.mouse.down(); await p.mouse.up(); await id(p, 'viagem-voo').waitFor({ state: 'detached', timeout: 60000 }); await passo(p, 50, 2);
    await capturar(p, 'fim_na_pagina'); const naPagina = await retrato(p, SOL), mudou = Math.max(...noFim.map((v, n) => Math.abs(v - naPagina[n])));
    verificar('o Sol do fim é o da página: quando o filme acaba, a imagem não muda', Math.max(...noFim) > 200 && mudou < 40, `o ponto que mais mudou: ${mudou}, de 255`);
    verificar('quem toca na cena fica nela: a vista não muda, e os cursos continuam', longe(chegou, await foto3d(p)) < 0.05 && await visivel(p, 'viagem-cursos'), `andou ${longe(chegou, await foto3d(p)).toFixed(3)}`);
    await embarcar(p);
    await irPara(p, OFERECE + 0.6); await capturar(p, 'fim'); verificar('a tela do fim fala só com o time', !/fale conosco|investir|antecipar|www\.b4\.com\.br/i.test(await id(p, 'viagem-cursos').innerHTML()));
    const naOrdem = ['fidc', 'antifraude', 'credito', 'checagem', 'comercial', 'etica', 'conselho'].map((n) => CORPOS.find((c) => c.id === `curso-${n}`).customFields.curso.link);
    igual('os sete cursos, com o link da aula, na ordem da trilha', await id(p, 'viagem-cursos').locator('ol a').evaluateAll((as) => as.map((a) => a.href)), naOrdem);
    await id(p, 'ver-licoes').click(); await passo(p, 20, 1); await capturar(p, 'fim_licoes');
    igual('as oito lições, na ordem da rota', await id(p, 'viagem-cursos').locator('ol button').evaluateAll((bs) => bs.map((b) => b.dataset.testid.slice(6))), Object.keys(LICOES));
    // Cada lição toca só os capítulos dela, e no fim volta para a lista, com a próxima
    for (const [planeta, trechos] of Object.entries(LICOES)) {
      const dela = CAPITULOS.filter((x) => x.aula && x.episodio === planeta), lidos = [];
      await abrirLicao(p, planeta);
      for (const c of dela) { const f = c.fala[0]; await irPara(p, (f.t + f.fim) / 2); if (await id(p, 'viagem-area').locator('span').innerText() === c.titulo) lidos.push(c.id); }
      igual(`lição ${planeta}: passa por todos os capítulos dela`, lidos, dela.map((c) => c.id));
      if (planeta === 'Mars') { igual('na lição não há paradas, e há a volta para a história', [await id(p, 'viagem-lista').count(), await id(p, 'voltar-a-historia').count()], [0, 1]); await capturar(p, 'licao_marte'); }
      await passo(p, 1000 * (duracao(trechos) - noPrograma(trechos, p.t)) + 50, 2); await id(p, 'viagem-voo').waitFor({ state: 'detached' });
      const seguinte = await id(p, 'proxima-licao').count() ? await id(p, 'proxima-licao').innerText() : '';
      verificar(`lição ${planeta}: no fim, a lista volta com a próxima`, planeta === 'Earth' ? !seguinte : /^Próxima lição: .+ · \d:\d\d$/.test(seguinte), seguinte);
      if (planeta === 'Mars') await capturar(p, 'fim_da_licao');
    }
    await id(p, 'explorar-planetas').click();
  },

  async lista(p) {
    await abrirLista(p);
    igual('a lista tem todos os corpos do arquivo', (await itens(p)).sort(), TODOS);
    for (const c of CORPOS) {
      const m = c.customFields, antes = await foto3d(p), nome = nomeNaB4(c), item = id(p, `sidebar-item-${c.sceneKey}`);
      igual(`${nome}: item mostra o nome e a área`, (await item.innerText()).split('\n').filter(Boolean), [c.name, m.moduleName || c.description]);
      await item.click(); await passo(p, 400, 5);
      const ficha = await p.evaluate(() => {
        const f = document.querySelector('[data-ficha]'), texto = (q) => f.querySelector(q)?.textContent ?? null; if (!f) return null;
        return { titulo: texto('h2'), aria: f.getAttribute('aria-label'), ferramenta: texto('[data-testid=modulo-ferramenta] p'), aulas: f.querySelectorAll('[data-testid=curso-titulos] li').length, papel: texto('[data-testid=modulo-papel]'), astro: texto('[data-testid=ficha-astro]'),
          etapas: [...f.querySelectorAll('[data-testid=modulo-etapas] details')].map((d) => d.dataset.testid.slice(5)), cursos: [...f.querySelectorAll('[data-testid=fazer-curso]')].map((a) => a.getAttribute('href')) };
      });
      igual(`${nome}: ficha igual ao corpos.json`, ficha, { titulo: nome, aria: nome, ferramenta: m.ferramenta ?? null, aulas: m.curso?.titulos?.length ?? 0, papel: m.papel ?? null, astro: c.description,
        etapas: [...ESTEIRA, ...APOIO].map((g) => g.id).filter((g) => m.gates?.includes(g)), cursos: cursosEsperados(c).map((k) => k.link) });
      verificar(`${nome}: a câmera vai até o corpo`, longe(antes, await foto3d(p)) > 0.5);
      if (['Sun', 'Saturn', 'Aurora 7', 'Parker Solar Probe', 'Curso Antifraude', 'Mars'].includes(c.sceneKey)) await capturar(p, `ficha_${c.sceneKey.replace(/\W+/g, '_')}`);
    }
    await fecharFicha(p);
    verificar('fechar a ficha', !(await p.locator(FICHA).count()));
  },

  async esteira(p) {
    await abrirLista(p); await id(p, 'sidebar-search').fill(''); await fecharFicha(p);
    igual('são 15 etapas e 6 áreas de apoio', [ESTEIRA.length, APOIO.length], [15, 6]);
    const paineis = p.locator('[data-testid=sidebar] [data-testid=esteira]');
    igual('dois painéis, fechados', await paineis.evaluateAll((l) => l.map((d) => [d.open, d.querySelector('h2').textContent])), [[false, 'As 15 etapas da operação'], [false, 'Áreas de apoio']]);
    for (const [n, lista] of [[0, ESTEIRA], [1, APOIO]]) {
      await paineis.nth(n).locator('summary').first().click();
      for (const g of lista) {
        const etapa = paineis.nth(n).locator(`[data-testid="gate-${g.id}"]`); await etapa.locator('summary').click();
        igual(`${g.rotulo}: nome grande, código miúdo, texto e onde fica`, (await etapa.innerText()).split('\n').filter(Boolean),
          [...(n ? [g.rotulo] : [g.nome, g.rotulo]), g.texto, ...CORPOS.filter((c) => c.customFields.gates?.includes(g.id)).map(nomeNaB4)]);
        await etapa.locator('summary').click();
      }
    }
    await paineis.nth(1).locator('summary').first().click();
    const g5 = paineis.nth(0).locator('[data-testid="gate-G5"]'); await g5.locator('summary').click(); await capturar(p, 'esteira_G5');
    await g5.getByRole('button', { name: 'Marte · Checagem' }).click(); await passo(p, 400, 5);
    igual('a etapa leva ao planeta', await p.locator(FICHA).getAttribute('aria-label'), 'Marte · Checagem');
    await fecharFicha(p); await paineis.nth(0).locator('summary').first().click();
  },

  async busca(p) {
    await abrirLista(p);
    const campo = id(p, 'sidebar-search');
    const achar = async (q) => { await campo.fill(q); return itens(p); };
    for (const c of CORPOS) verificar(`nome "${c.name}" acha o corpo`, (await achar(c.name)).includes(c.sceneKey));
    for (const c of CORPOS.filter((x) => x.customFields.moduleName)) verificar(`módulo "${c.customFields.moduleName}" acha o corpo`, (await achar(c.customFields.moduleName)).includes(c.sceneKey));
    igual('MAIÚSCULAS valem o mesmo', await achar('SATURNO'), await achar('saturno'));
    const semAcento = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const perdidos = [];
    for (const c of CORPOS.filter((x) => semAcento(x.name) !== x.name)) if (!(await achar(semAcento(c.name))).includes(c.sceneKey)) perdidos.push(semAcento(c.name));
    igual('módulo sem acento acha o corpo', await achar('lavagem de dinheiro prevencao'.split(' ').at(-1)), await achar('prevenção'));
    verificar('nome sem acento acha o corpo', !perdidos.length, `sem resultado: ${perdidos.join(', ')}`);
    const espacos = await achar(' Saturno ');
    verificar('espaço sobrando não atrapalha', espacos.includes('Saturn'), 'busca " Saturno " não achou nada');
    const etapasAchadas = () => p.$$eval('[data-testid=sidebar] [data-testid^="gate-"]', (l) => l.map((d) => d.dataset.testid.slice(5)));
    await achar('G1'); igual('G1 não traz G10 nem G14', await etapasAchadas(), ['G0-G1']);
    for (const [q, e] of [['Marketing', 'area-marketing'], ['Financeiro', 'area-financeiro'], ['RH', 'area-rh'], ['Tecnologia', 'area-ti'], ['Liquidação', 'G8'], ['Recuperação', 'G12']]) { await achar(q); verificar(`"${q}" acha a etapa ou a área`, (await etapasAchadas()).includes(e)); }
    await achar('tranche'); await id(p, 'busca-pergunta').first().waitFor(); igual('a pergunta do curso aparece', await id(p, 'busca-pergunta').first().innerText(), 'O que é a tranche?\nLua · curso Normativo de Crédito');
    igual('sem resultado: lista vazia', await achar('zzzz'), []);
    verificar('sem resultado: a tela avisa', (await id(p, 'busca-status').innerText()).includes('Nada encontrado para “zzzz”'));
    await capturar(p, 'busca_sem_resultado');
    await achar('Sol'); verificar('com resultado, o aviso some', !(await id(p, 'busca-status').textContent()).includes('Nada'));
    await achar('   '); verificar('só espaços: lista inteira, sem aviso', (await itens(p)).length === TODOS.length && !(await id(p, 'busca-status').textContent()));
    igual('apagar a busca restaura tudo', (await achar('')).sort(), TODOS);
  },

  async botoes(p) {
    await fecharFicha(p); await fecharLista(p); await passo(p, 50, 2);
    if (await id(p, 'ver-tudo').count()) { await id(p, 'ver-tudo').click(); await passo(p, 400, 8); } // fechar a ficha deixa a câmera no planeta: a vista geral volta por este botão
    const clicar = async (nome, ms = 400) => { const a = await foto3d(p); await id(p, nome).click(); await passo(p, ms, 4); return [a, await foto3d(p)]; };
    const dist = (f) => Math.hypot(...f.pos), nomes = () => p.$$eval('[data-testid=controls-panel] button', (l) => l.map((x) => x.getAttribute('aria-label') || x.textContent));
    const claro = await claridade(p); verificar('a cena aparece, sem nada por cima dela', claro > 120, `o ponto mais claro: ${claro}`);
    igual('quatro comandos e o Mais', await nomes(), ['Pausar', 'Nomes', 'Aproximar', 'Afastar', 'Mais']);
    let [a, b] = await clicar('play-pause');
    verificar('pausar para a cena', Math.abs(b.giro - a.giro) < 1e-9 && await id(p, 'play-pause').innerText() === 'Continuar', `giro ${a.giro} > ${b.giro}`);
    [a, b] = await clicar('play-pause');
    verificar('continuar solta a cena', b.giro > a.giro && await id(p, 'play-pause').innerText() === 'Pausar');
    [a, b] = await clicar('toggle-labels'); verificar('Nomes apaga os das luas e dos satélites; os dos planetas ficam', a.menores > 0 && b.menores === 0 && b.rotulos > 0, `luas e satélites: ${a.menores} > ${b.menores}; no total, ${b.rotulos}`);
    [, b] = await clicar('toggle-labels'); verificar('e os traz de volta', b.menores > 0, b.menores);
    const gesto = async (fazer) => { const antes = await foto3d(p); await fazer(); await passo(p, 16, 18); return [antes, await foto3d(p)]; };
    [a, b] = await gesto(() => id(p, 'aproximar').click()); verificar('aproximar', dist(b) < dist(a) * 0.8, `${dist(a)} > ${dist(b)}`);
    [a, b] = await gesto(() => id(p, 'afastar').click()); verificar('afastar', dist(b) > dist(a) * 1.2, `${dist(a)} > ${dist(b)}`);
    await id(p, 'mais').click(); await capturar(p, 'botoes_mais');
    for (const lado of ['esquerda', 'direita', 'cima', 'baixo']) { [a, b] = await gesto(() => id(p, `girar-${lado}`).click()); verificar(`girar: ${lado}`, longe(a, b) > 5 && Math.abs(dist(a) - dist(b)) < 1, `andou ${longe(a, b)}`); }
    await p.locator('main > div').focus();
    for (const tecla of ['ArrowLeft', 'ArrowUp', '+', '-']) { [a, b] = await gesto(() => p.keyboard.press(tecla)); verificar(`tecla ${tecla} move a cena`, longe(a, b) > 5, `andou ${longe(a, b)}`); }
    [a, b] = await clicar('toggle-orbits'); verificar('ocultar órbitas', a.orbitas > 0 && b.orbitas === 0, `${a.orbitas} > ${b.orbitas}`);
    [, b] = await clicar('toggle-orbits'); igual('mostrar órbitas', b.orbitas, a.orbitas);
    [a, b] = await clicar('cross-section'); verificar('corte do Sol liga e desliga peças', a.visiveis !== b.visiveis); await clicar('cross-section');
    [, b] = await clicar('vista-de-cima'); verificar('vista de cima', b.pos[1] > 200 && await id(p, 'vista-de-cima').getAttribute('aria-pressed') === 'true', b.pos.join());
    [, b] = await clicar('vista-de-cima'); verificar('e volta à vista geral', b.pos[1] < 120, b.pos.join());
    await id(p, 'mais').click();

    // topo
    await id(p, 'sidebar-toggle').click(); verificar('o botão abre a lista', await visivel(p, 'sidebar'));
    await id(p, 'sidebar-toggle').click(); verificar('o botão fecha a lista', !(await id(p, 'sidebar').count()));
    await id(p, 'mais').click(); await id(p, 'fullscreen-btn').click(); await p.waitForTimeout(1000);
    const cheia = await p.evaluate(() => !!document.fullscreenElement);
    verificar('tela cheia entra e o botão muda', cheia && await id(p, 'fullscreen-btn').getAttribute('aria-pressed') === 'true', `fullscreenElement: ${cheia}`);
    if (cheia) { await id(p, 'fullscreen-btn').click(); await p.waitForTimeout(1000); verificar('tela cheia sai', await p.evaluate(() => !document.fullscreenElement)); }
    igual('todo botão tem nome', await p.$$eval('header button, [data-testid=controls-panel] button', (bs) => bs.filter((x) => !(x.getAttribute('aria-label') || x.title || x.textContent.trim())).length), 0);
    await id(p, 'mais').click();

    // De longe, cada planeta vale 24 px em volta: o nome acende ao apontar, e o toque abre a ficha. Quem está à vista, e longe dos outros, depende do quanto o céu já andou: aponta para até quatro
    await passo(p, 50, 2);
    const livres = () => p.evaluate((corpos) => {
      const { cena } = window.__teste, c = window.__teste.camera(), q = document.querySelector('[data-testid="solar-system-canvas"] canvas').getBoundingClientRect(), v = c.position.clone();
      const todos = corpos.map(([n, nome]) => { const no = cena.scene.getObjectByName(n); if (!no) return null; no.getWorldPosition(v).project(c); return { n, nome, frente: v.z < 1, x: q.left + ((v.x + 1) / 2) * q.width, y: q.top + ((1 - v.y) / 2) * q.height }; }).filter((o) => o?.frente);
      const nomes = [...document.querySelectorAll('.nomes li')].filter((li) => Number(li.style.opacity) > 0).map((li) => ({ de: li.firstChild.textContent, r: li.getBoundingClientRect() }));
      const vazio = (px, py, de) => document.elementFromPoint(px, py)?.tagName === 'CANVAS' && !nomes.some((o) => o.de !== de && px > o.r.left - 15 && px < o.r.right + 15 && py > o.r.top - 15 && py < o.r.bottom + 15); // o nome de outro corpo também é botão, e passa na frente
      const livre = ({ n, nome, x, y }) => vazio(x + 14, y + 8, nome) && vazio(x - 12, y + 10, nome) && !todos.some((o) => o.n !== n && Math.hypot(o.x - x, o.y - y) < (o.n === 'Sun' ? 120 : 45)); // o disco do Sol é grande: colado nele, o ponteiro já está no Sol
      return todos.filter(({ n }) => ['Mars', 'Venus', 'Mercury', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'].includes(n)).filter(livre).slice(0, 4);
    }, CORPOS.filter((c) => c.type !== 'curso').map((c) => [c.sceneKey, c.name])); // de longe, o satélite de um curso não rouba o toque do planeta
    let naTela = await livres(); for (let i = 0; i < 20 && !naTela.length; i += 1) { await passo(p, 500, 4); naTela = await livres(); } // todos juntos: o céu anda até um se afastar
    verificar('há planeta à vista, longe dos outros', naTela.length > 0, naTela.map(({ n }) => n).join());
    const nomeDe = (n) => nomeNaB4(CORPOS.find((c) => c.sceneKey === n));
    for (const [i, { n, x, y }] of naTela.entries()) {
      await p.mouse.move(x + 14, y + 8); await p.waitForTimeout(80); await passo(p, 33, 2); /* o Chrome entrega o mouse no quadro seguinte dele, e a cena vê quem está embaixo uma vez por quadro */ igual(`apontar a 16 px de ${n} acende o nome dele`, await p.$$eval('.nomes .apontado', (l) => l.map((li) => li.innerText.replace('\n', ' · '))), [nomeDe(n)]);
      if (!i) await capturar(p, 'botoes_nome_apontado');
    }
    await p.mouse.click(naTela[0].x - 12, naTela[0].y + 10); await passo(p, 400, 6);
    igual('tocar a 16 px do planeta abre a ficha dele', await p.locator(FICHA).getAttribute('aria-label'), nomeDe(naTela[0].n));
    verificar('perto de um planeta, aparece "Ver o sistema inteiro"', await visivel(p, 'ver-tudo')); await capturar(p, 'botoes_perto');
    [, b] = await clicar('ver-tudo'); verificar('e ele devolve a vista geral, com a ficha fechada', dist(b) > 100 && !(await p.locator(FICHA).count()) && !(await id(p, 'ver-tudo').count()), b.pos.join());
    await todoPlanetaTemNome(p, 'na vista geral');

    // Todo nome é um botão: o de um planeta, o de uma lua e o de um satélite
    const naCena = () => p.$$eval('.nomes li', (l) => l.filter((li) => Number(li.style.opacity) > 0.9).map((li) => { const r = li.getBoundingClientRect(); return { nome: li.firstChild.textContent, menor: li.classList.contains('menor'), letra: parseFloat(li.style.fontSize), x: r.x + r.width / 2, y: r.y + r.height / 2 }; }).filter(({ x, y }) => document.elementFromPoint(x, y)?.tagName === 'CANVAS'));
    const vistos = await naCena(), maiores = vistos.filter((n) => !n.menor), menores = vistos.filter((n) => n.menor);
    verificar('os nomes de luas e satélites são menores que os dos planetas', menores.length > 3 && Math.max(...menores.map((n) => n.letra)) < Math.min(...maiores.map((n) => n.letra)), `${menores.map((n) => n.nome).join()}`);
    for (const { nome } of [maiores[0], menores[0], menores.find((n) => n.nome === 'Jason-2') || menores[1]]) {
      const { x, y } = (await naCena()).find((n) => n.nome === nome);
      await p.mouse.click(x, y); await passo(p, 400, 6);
      igual(`clicar no nome ${nome} abre a ficha`, (await p.locator(FICHA).getAttribute('aria-label')).split(' · ')[0], nome);
      await todoPlanetaTemNome(p, `com a ficha de ${nome} aberta`);
      await clicar('ver-tudo');
    }
  },

  async links(p) {
    await abrirLista(p);
    const links = await p.$$eval('a', (as) => as.map((a) => ({ texto: a.textContent.trim(), href: a.getAttribute('href'), alvo: a.target, rel: a.rel })));
    igual('links: site da B4, créditos e as duas licenças do painel', [...new Set(links.map((l) => l.href))], ['https://www.b4.com.br', '#creditos', 'https://www.solarsystemscope.com/textures/', 'https://creativecommons.org/licenses/by/4.0/'].sort((a, b) => links.findIndex((l) => l.href === a) - links.findIndex((l) => l.href === b)));
    for (const l of links.filter((x) => !x.href.startsWith('#'))) {
      let ok = false; try { ok = ['http:', 'https:'].includes(new URL(l.href).protocol); } catch { /* fica falso */ }
      verificar(`link "${l.texto}": href válido`, ok, l.href);
      if (l.alvo === '_blank') verificar(`link "${l.texto}": rel seguro`, l.rel.split(' ').includes('noopener'), l.rel);
    }
    const arte = await p.locator('meta[property="og:image"]').getAttribute('content');
    const resposta = await fetch(new URL(new URL(arte).pathname, URL_DO_SITE));
    verificar('imagem de compartilhamento existe no site', resposta.ok, `${arte} responde ${resposta.status}`);
    anotar(`destinos (não abertos, sem internet): ${[...new Set(links.map((l) => l.href))].join(', ')}`);
  },

  async teclado(p) {
    await fecharFicha(p); await fecharLista(p); await p.evaluate(() => document.activeElement.blur());
    const semFoco = [];
    // Anda de Tab até achar, conferindo em cada parada se o foco aparece
    const ate = async (alvo, tecla = 'Tab') => {
      for (let i = 0; i < 90; i += 1) {
        await p.keyboard.press(tecla); await p.waitForTimeout(250);
        const onde = await focado(p);
        const aparece = await p.evaluate(() => {
          const e = document.activeElement; if (e === document.body) return true;
          e.style.transition = 'none'; // senão a medida pega a cor no meio da transição
          // o outline-none do Tailwind é um contorno transparente: não conta como marca
          const contorno = (c) => c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0 && c.outlineColor !== 'rgba(0, 0, 0, 0)';
          const marca = () => { const c = getComputedStyle(e); return [contorno(c) ? c.outline : '', c.boxShadow, c.borderColor].join('|'); };
          const com = marca(), c = getComputedStyle(e), n = (t) => (t.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
          // anel da mesma cor do botão aceso não se vê
          const anel = [...c.boxShadow.matchAll(/rgba?\([^)]+\)(?= 0px 0px 0px [1-9])/g)].map((m) => n(m[0])), fundo = n(c.backgroundColor);
          const some = !contorno(c) && anel.length > 0 && !/, 0(\.\d+)?\)$/.test(c.backgroundColor) && anel.every((a) => a.every((v, k) => Math.abs(v - fundo[k]) < 12));
          e.blur(); const sem = marca(); e.focus({ focusVisible: true }); return com !== sem && !some;
        });
        if (!aparece && !semFoco.includes(onde)) semFoco.push(onde);
        if (onde === alvo) return true;
      }
      return false;
    };
    verificar('Tab chega ao botão do menu', await ate('sidebar-toggle'));
    await capturar(p, 'teclado_foco_menu');
    await p.keyboard.press('Enter'); verificar('Enter abre a lista', await visivel(p, 'sidebar'));
    const naLista = () => p.evaluate(() => document.activeElement.closest('details')?.querySelector('summary').textContent);
    for (let i = 0; i < 90 && !(await naLista())?.startsWith('As 15'); i += 1) await p.keyboard.press('Tab');
    await p.keyboard.press('Enter'); verificar('Enter abre as etapas', await p.locator('[data-testid=sidebar] [data-testid=esteira]').first().evaluate((d) => d.open));
    await capturar(p, 'teclado_foco_etapa'); await p.keyboard.press('Enter');
    verificar('Tab chega ao item Marte', await ate('sidebar-item-Mars'));
    await capturar(p, 'teclado_foco_item');
    await p.keyboard.press('Enter'); await p.locator(FICHA).waitFor();
    igual('Enter abre a ficha e o foco vai para ela', await focado(p), 'Marte · Checagem');
    verificar('Tab chega ao botão de fechar', await ate('Fechar ficha'));
    await capturar(p, 'teclado_foco_fechar');
    await p.keyboard.press('Enter');
    verificar('Enter fecha a ficha', !(await p.locator(FICHA).count()));
    igual('o foco volta ao item que abriu', await focado(p), 'sidebar-item-Mars');
    await p.keyboard.press('Enter'); await p.locator(FICHA).waitFor(); await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    verificar('Esc fecha a ficha', !(await p.locator(FICHA).count()));
    await fecharLista(p);
    verificar('Tab chega à barra', await ate('play-pause'));
    await capturar(p, 'teclado_foco_controle_ativo');
    verificar('Tab passa por toda a barra', await ate('mais'));
    verificar('foco visível em toda parada do Tab', !semFoco.length, `sem marca de foco: ${semFoco.join(', ')}`);
  }
};

// ---------- blocos com página própria ----------
const TELAS_CELULAR = [[320, 640], [360, 740], [390, 844], [844, 390], [640, 360], [568, 320]];
const SO_A_VIAGEM = ['640x360', '568x320']; // aparelhos antigos, deitados: neles se confere o filme
const TELAS_GRANDES = [[768, 1024], [1024, 768], [1440, 900], [1920, 1080]];
async function larguras(navegador, telas, celular) {
  const p = await abrirPagina(navegador, { w: telas[0][0], h: telas[0][1], celular });
  for (const [w, h] of telas) {
    const nome = `${w}x${h}`;
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(600); await passo(p, 30, 2);
    await fecharFicha(p); await naAbertura(p); await p.waitForTimeout(400);
    conferirMedida(`${nome} abertura`, await medir(p, ['.jornada-topo', '.jornada-texto', '.jornada-dica'])); await capturar(p, `tela_${nome}_abertura`);
    const apertados = [];
    for (const { corpo } of JORNADA.paradas) { // em cada mundo, o texto cabe, não encosta no índice nem nas cápsulas, e tudo se toca
      await p.keyboard.press('ArrowDown'); await passo(p, 100, 18); await p.waitForTimeout(700); // a página pinta o texto no tempo dela
      const m = await medir(p, ['.jornada-topo', '.jornada-texto']), choca = await p.evaluate(() => {
        const r = (s) => { const e = document.querySelector(s); return e && getComputedStyle(e).display !== 'none' ? e.getBoundingClientRect() : null; }, [texto, indice, topo] = ['.jornada-texto', '.jornada-indice', '.jornada-topo'].map(r);
        return [indice, topo].map((q) => Boolean(q) && texto.right > q.left && texto.left < q.right && texto.bottom > q.top && texto.top < q.bottom);
      });
      const queixas = [...m.fora, ...m.cortado, ...m.coberto, ...m.pequeno, ...(choca[0] ? ['texto sobre o índice'] : []), ...(choca[1] ? ['texto sobre as cápsulas'] : [])]; if (queixas.length) apertados.push(`${corpo}: ${queixas.join(', ')}`);
      if (['Moon', 'Mars'].includes(corpo)) await capturar(p, `tela_${nome}_${corpo}`);
    }
    verificar(`${nome} jornada: os doze textos cabem, sem encostar em nada`, !apertados.length, apertados.join(' | '));

    await embarcar(p);
    for (const cap of ['chegada', 'cabine', 'credito', 'entrega', 'monitoramento', 'academia', 'livre'].sort((a, b) => CAPITULOS.findIndex((x) => x.id === a) - CAPITULOS.findIndex((x) => x.id === b))) {
      // a fala mais longa do capítulo; no da cabine, a primeira, que é dita com a cabine na tela
      const c = CAPITULOS.find((x) => x.id === cap), f = cap === 'cabine' ? c.fala[0] : c.fala.reduce((a, b) => (b.texto.length > a.texto.length ? b : a));
      await irPara(p, (f.t + f.fim) / 2);
      // Dentro da nave a legenda é desenhada na cabine; a da página fica escondida, só para o leitor de tela
      await p.evaluate(() => document.getAnimations().forEach((a) => { try { a.finish(); } catch { /* animação sem fim */ } })); // o painel ainda pode estar entrando
      const naCabine = await p.locator('.viagem-voo.legenda-na-cena').count() === 1, painel = await p.locator('.viagem-fim').count() === 1;
      if (['chegada', 'cabine'].includes(cap)) igual(`${nome} viagem/${cap}: legenda na cabine`, naCabine, cap === 'cabine');
      conferirMedida(`${nome} viagem/${cap}`, await medir(p, [...(naCabine ? [] : ['.viagem-legenda']), ...(painel ? ['.viagem-fim', '.topo', '.comandos'] : ['.viagem-area', '.viagem-comandos'])]));
      const choque = await p.evaluate(() => {
        const r = (s) => { const f = document.createRange(); f.selectNodeContents(document.querySelector(s)); return f.getBoundingClientRect(); };
        const area = r('.viagem-area'), cmd = document.querySelector('.viagem-comandos').getBoundingClientRect(), leg = r('.viagem-legenda'), caixa = document.querySelector('.viagem-legenda').getBoundingClientRect();
        const alta = parseFloat(getComputedStyle(document.querySelector('.viagem-tarja')).borderTopWidth);
        const painel = document.querySelector('.viagem-fim')?.getBoundingClientRect(), sobre = painel && leg.width > 2 && leg.right > painel.left + 1 && leg.left < painel.right && leg.bottom > painel.top && leg.top < painel.bottom - 1;
        const daPagina = painel ? [...document.querySelectorAll('.topo img, .topo button, .comandos > div')].map((e) => e.getBoundingClientRect()).filter((q) => q.width) : [], tapa = (a, b) => a.right > b.left + 1 && a.left < b.right - 1 && a.bottom > b.top + 1 && a.top < b.bottom - 1; // no fim, os cursos e a legenda dividem a tela com a página
        if (painel) return { sobPainel: Boolean(sobre), pagina: daPagina.some((q) => tapa(q, painel) || tapa(q, leg)) };
        return { sobPainel: Boolean(sobre), area: area.right > cmd.left + 1, areaAlta: area.bottom > alta + 1 || area.top < -1, legenda: leg.top < caixa.top - 1 || leg.bottom > caixa.bottom + 1 };
      });
      verificar(`${nome} viagem/${cap}: área, comandos e legenda não se chocam nem vazam da tarja`, !choque.area && !choque.areaAlta && !choque.pagina && (naCabine || (!choque.legenda && !choque.sobPainel)), JSON.stringify(choque));
      if (['cabine', 'credito', 'entrega', 'livre'].includes(cap)) await capturar(p, `tela_${nome}_viagem_${cap}`);
    }
    await id(p, 'explorar-planetas').click(); await passo(p, 50, 2);
    if (SO_A_VIAGEM.includes(nome)) continue;
    await explorar(p);
    await p.waitForTimeout(400); await passo(p, 50, 2); // o topo volta, a tela muda de tamanho e só o quadro seguinte a repinta
    if (await id(p, 'dica').count()) { // a dica não tapa a lista que ela mesma abre, e sai quando a lista abre por ela
      conferirMedida(`${nome} dica`, await medir(p, ['[data-testid=dica]'])); await capturar(p, `tela_${nome}_dica`);
      if (await id(p, 'dica-lista').count()) { await id(p, 'dica-lista').click(); verificar(`${nome} dica: abre a lista e sai`, await visivel(p, 'sidebar') && !(await id(p, 'dica').count())); await fecharLista(p); await p.waitForTimeout(400); await passo(p, 50, 2); }
    }
    verificar(`${nome} topo: as quatro cápsulas à vista`, (await Promise.all(['topo-som', 'topo-filme', 'rever-viagem', 'sidebar-toggle'].map((b) => visivel(p, b)))).every(Boolean));
    conferirMedida(`${nome} topo e controles`, await medir(p, ['[data-testid=app-header]', '[data-testid=controls-panel]', 'footer']));
    await capturar(p, `tela_${nome}_cena`);
    const logo = await id(p, 'header-logo').evaluate((e) => { const c = getComputedStyle(e), n = (v) => parseFloat(v); return ((e.clientWidth - n(c.paddingLeft) - n(c.paddingRight)) / (e.clientHeight - n(c.paddingTop) - n(c.paddingBottom))) / (e.naturalWidth / e.naturalHeight); });
    verificar(`${nome} topo: logo sem deformar`, Math.abs(logo - 1) < 0.05, `largura em ${Math.round(logo * 100)}% da proporção certa`);

    await abrirLista(p); await p.waitForTimeout(700); await passo(p, 50, 2);
    conferirMedida(`${nome} lista`, await medir(p, ['[data-testid=sidebar]']));
    if (w >= 768) conferirMedida(`${nome} controles com a lista aberta`, await medir(p, ['[data-testid=controls-panel]']), { alvo: false });
    await capturar(p, `tela_${nome}_lista`);
    const sobreposto = await p.evaluate(() => {
      const [l, c] = ['sidebar', 'controls-panel'].map((n) => document.querySelector(`[data-testid="${n}"]`));
      const a = l.getBoundingClientRect(), b = c.getBoundingClientRect();
      const x = Math.min(a.right, b.right) - Math.max(a.left, b.left), y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (x <= 0 || y <= 0) return '';
      const topo = document.elementFromPoint(Math.max(a.left, b.left) + x / 2, Math.max(a.top, b.top) + y / 2); // só conta se a barra estiver por cima
      return l.contains(topo) ? '' : `barra por cima da lista em ${Math.round(x)}x${Math.round(y)} px`;
    });
    verificar(`${nome} lista: a barra de controles não cobre a lista`, !sobreposto, sobreposto);
    const ultimo = p.locator('[data-testid^="sidebar-item-"]').last();
    await ultimo.scrollIntoViewIfNeeded(); await p.waitForTimeout(200);
    verificar(`${nome} lista: dá para rolar e tocar no último item`, await ultimo.evaluate((e) => { const q = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2)); }));
    await id(p, 'sidebar-item-Aurora 7').click(); await p.locator(FICHA).waitFor(); await p.waitForTimeout(500); await passo(p, 400, 4);
    if (w < 768 || h < 500) verificar(`${nome} ficha: a gaveta fecha ao escolher`, !(await id(p, 'sidebar').count()));
    conferirMedida(`${nome} ficha`, await medir(p, [FICHA]));
    if (w < 640 || h < 500) verificar(`${nome} ficha: a barra de controles sai`, !(await visivel(p, 'controls-panel')));
    conferirMedida(`${nome} em volta da ficha`, await medir(p, ['[data-testid=controls-panel]', '[data-testid=app-header]', 'footer']));
    await capturar(p, `tela_${nome}_ficha`);
    const util = await p.evaluate(() => { const v = document.querySelector('[data-testid=ficha-rolo]'); v.scrollTop = 1e5; const f = v.lastElementChild.getBoundingClientRect(), q = v.getBoundingClientRect(); return { altura: Math.round(q.height), fim: f.bottom <= q.bottom + 1 }; });
    verificar(`${nome} ficha: rola até o fim`, util.fim); 
    if (util.altura < 140) anotar(`${nome} ficha: só ${util.altura} px de altura para ler`);
    await fecharFicha(p); await fecharLista(p);
    verificar(`${nome}: a barra de controles volta ao fechar a ficha`, await visivel(p, 'controls-panel'));
  }
  await semErro(p, 'telas');
  await p.context().close();
}

// Abre uma lição pela tela do fim, já com a lista delas à vista
async function abrirLicao(p, planeta) { await partir(p, `licao-${planeta}`); p.trechos = LICOES[planeta]; [[p.t]] = p.trechos; }
// Todos os capítulos, com a viagem já no programa de cada um: a história e, depois dela, as lições
const seco = (x = '') => x.replace(/[:\s]+/g, ' ').trim().toLowerCase();
async function* porTodoORoteiro(p) {
  await embarcar(p); for (const c of CAPITULOS.filter((x) => !x.aula)) yield c;
  await irPara(p, OFERECE + 1); await id(p, 'ver-licoes').click();
  for (const planeta of Object.keys(LICOES)) { await abrirLicao(p, planeta); for (const c of CAPITULOS.filter((x) => x.aula && x.episodio === planeta)) yield c; await id(p, 'viagem-sair').click(); }
}

const PROPRIOS = {
  celular: (n) => larguras(n, TELAS_CELULAR, true),
  telas: (n) => larguras(n, TELAS_GRANDES, false),
  // Segura a cabine para ver o endereço direto antes de a nave chegar
  async preparo(n) {
    let soltar; const espera = new Promise((ok) => { soltar = ok; });
    const p = await abrirPagina(n, { antes: (pg) => pg.route('**/viagem/cabine.glb*', async (rota) => { await espera; await rota.continue(); }) });
    await id(p, 'viagem-convite').waitFor({ timeout: 240000 }); await p.waitForTimeout(3000);
    igual('antes da nave: "Preparando a nave…" e embarque desligado', [await id(p, 'embarcar-com-som').innerText(), await id(p, 'embarcar-com-som').isDisabled(), await id(p, 'embarcar-sem-som').isDisabled(), await id(p, 'pular-viagem').isDisabled()], ['Preparando a nave…', true, true, false]);
    await id(p, 'jornada-menu').focus(); await capturar(p, 'abertura_preparando');
    soltar();
    await p.waitForSelector('[data-testid=embarcar-com-som]:not(:disabled)', { timeout: 240000 }); await p.waitForTimeout(500);
    igual('nave pronta: embarque ligado, e o foco não sai de onde o visitante o deixou', [await id(p, 'embarcar-com-som').innerText(), await focado(p)], [`Assistir ao filme · ${Math.round(duracao(HISTORIA) / 60)} min`, 'jornada-menu']);
    await semErro(p, 'preparo');
    await p.context().close();
  },
  // Cada quadro da narração, com tudo aceso, em cada tela: nada fora dela, nada atrás das tarjas, nada por cima da legenda. Aqui a placa não desenha
  async quadros(n) {
    for (const [w, h] of [[1920, 1080], [1536, 695], [1366, 657], [1280, 720], [1024, 768], [844, 390], [640, 360], [768, 1024], [390, 844], [360, 640]]) {
      const p = await abrirPagina(n, { w, h, celular: Math.min(w, h) < 600 });
      await p.evaluate(() => { const g = WebGL2RenderingContext.prototype; ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'].forEach((f) => { g[f] = () => {}; }); });
      const ruins = []; let vistos = 0;
      for await (const c of porTodoORoteiro(p)) for (const q of c.quadros || []) {
        const ultima = Math.max(q.n, ...q.itens.map((i) => i.n)), depois = c.fala[ultima + 1]?.t ?? c.fim, sai = q.sai ? c.fala[ultima].frases.find((f) => f.texto.startsWith(q.sai)).t - 0.35 : Infinity; // o quadro pode sair no meio da fala
        await irPara(p, Math.min(c.fala[ultima].fim + 0.3, depois - 0.55, sai - 0.25)); // com tudo aceso, a legenda da fala ainda na tela e o quadro antes de sair
        const r = await p.evaluate(() => {
          const f = document.querySelector('.vq'), hora = document.querySelector('.viagem-tempo b')?.textContent; if (!f) return { hora }; const titulo = f.querySelector('h3').textContent;
          const beira = getComputedStyle(document.querySelector('.viagem-tarja')), alto = parseFloat(beira.borderTopWidth), baixo = window.innerHeight - parseFloat(beira.borderBottomWidth);
          let [a, b, c, d] = [1e4, 1e4, -1e4, -1e4]; f.querySelectorAll('h3, li, p, b, span, text, rect, circle, path, em').forEach((e) => { const x = e.getBoundingClientRect(); if (!x.width && !x.height) return; a = Math.min(a, x.left); b = Math.min(b, x.top); c = Math.max(c, x.right); d = Math.max(d, x.bottom); });
          const menor = Math.min(...[...f.querySelectorAll('b, span, p, text')].filter((e) => e.textContent.trim()).map((e) => parseFloat(getComputedStyle(e).fontSize) * (e.ownerSVGElement ? e.ownerSVGElement.getBoundingClientRect().width / e.ownerSVGElement.viewBox.baseVal.width : 1)));
          return { titulo, hora, sobra: [a, b - alto, window.innerWidth - c, baixo - d].map(Math.round), menor: Math.round(menor * 10) / 10 };
        });
        vistos += 1;
        if (seco(r.titulo) !== seco(q.titulo) || r.sobra.some((x) => x < -1) || r.menor < 9) ruins.push(`${c.id}-${q.n}: ${JSON.stringify(r)}`);
      }
      verificar(`${w}x${h}: os ${vistos} quadros cabem e se leem`, vistos > 50 && !ruins.length, ruins.join(' | '));
      await semErro(p, `quadros ${w}x${h}`); await p.context().close();
    }
  },
  // As frases mais compridas, em cada tela: a legenda cabe na tarja de baixo, sem linha cortada
  async legendas(n) {
    const longas = CAPITULOS.flatMap((c) => c.fala.flatMap((f) => f.frases)).filter((q) => q.texto.length > 84 && q.t < OFERECE); // a do fim fica acima dos comandos da página: quem a confere é larguras()
    for (const [w, h] of [[1280, 720], [1440, 900], [1920, 1080], [2560, 1440], [844, 390], [390, 844], [360, 640]]) {
      const p = await abrirPagina(n, { w, h, celular: Math.min(w, h) < 600 }), ruins = []; let vistas = 0;
      await p.evaluate(() => { const g = WebGL2RenderingContext.prototype; ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'].forEach((f) => { g[f] = () => {}; }); });
      for await (const c of porTodoORoteiro(p)) for (const q of c.fala.flatMap((f) => f.frases).filter((x) => longas.includes(x))) {
        await irPara(p, q.t + 0.4); if (await p.locator('.legenda-na-cena').count()) continue;
        const r = await p.evaluate(() => { const e = document.querySelector('.viagem-legenda > span'), f = document.createRange(); f.selectNodeContents(e); const t = f.getBoundingClientRect(), topo = window.innerHeight - parseFloat(getComputedStyle(document.querySelector('.viagem-tarja')).borderBottomWidth); return { diz: e.textContent.length, sobra: [t.top - topo, window.innerHeight - t.bottom, t.left, window.innerWidth - t.right].map(Math.round) }; });
        vistas += 1; if (r.diz < 80 || r.sobra.some((x) => x < -1)) ruins.push(`${q.t}: ${JSON.stringify(r)}`);
      }
      verificar(`${w}x${h}: as ${vistas} legendas mais compridas cabem na tarja`, vistas > 15 && !ruins.length, ruins.join(' | '));
      await semErro(p, `legendas ${w}x${h}`); await p.context().close();
    }
  },
  // Notebook, com as barras do navegador e do sistema comendo a altura: o cartão dos cursos cabe inteiro, entre o topo e o rodapé da página
  async notebook(n) {
    const p = await abrirPagina(n, { w: 1536, h: 730 });
    await embarcar(p); await irPara(p, OFERECE + 1);
    for (const [w, h] of [[1536, 730], [1536, 695], [1366, 768], [1366, 657], [1280, 720], [1920, 969]]) {
      await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(250);
      const r = await p.locator('.viagem-fim').evaluate((e) => ({ topo: Math.round(e.getBoundingClientRect().top), fim: Math.round(e.getBoundingClientRect().bottom), rola: e.scrollHeight - e.clientHeight, de: Math.round(Math.max(...[...document.querySelectorAll('.topo button')].map((b) => b.getBoundingClientRect().bottom))), ate: Math.round(document.querySelector('footer p').getBoundingClientRect().top) }));
      verificar(`${w}x${h}: o cartão dos cursos cabe na página, sem rolar`, r.topo >= r.de - 2 && r.fim <= r.ate && r.rola <= 1, JSON.stringify(r));
    }
    await capturar(p, 'notebook_cursos');
    await semErro(p, 'notebook');
    await p.context().close();
  },
  async reduzido(n) {
    const p = await abrirPagina(n, { reduzido: true });
    const mexendo = () => p.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.getComputedTiming().duration > 0 && a.transitionProperty !== 'opacity').map((a) => a.animationName || a.transitionProperty)); // os comandos do filme somem e voltam aos poucos, sem sair do lugar
    verificar('a abertura aparece sem animação', !(await mexendo()).length, (await mexendo()).join());
    await p.keyboard.press('ArrowDown'); await passo(p, 16, 4); const parado = await foto3d(p); igual('a passagem é um corte: já está no mundo seguinte', await id(p, 'jornada').getAttribute('data-mundo'), JORNADA.paradas[0].corpo);
    await passo(p, 500, 4); verificar('e a câmera não deriva', longe(parado, await foto3d(p)) < 1e-3, String(longe(parado, await foto3d(p))));
    await embarcar(p); await irPara(p, 22);
    verificar('voo: tarjas e nome sem animação', !(await mexendo()).length, (await mexendo()).join());
    // cada plano é uma foto: a câmera fica parada dentro dele e só muda no corte
    const c = CAPITULOS.find((x) => x.id === 'mercado');
    await irPara(p, c.fala[0].t + 0.4); const foto = await foto3d(p); await irPara(p, c.fala[0].t + 1.9); const mesma = await foto3d(p);
    verificar('voo: a câmera não anda dentro do plano', longe(foto, mesma) < 1e-3, `andou ${longe(foto, mesma)}`);
    await irPara(p, c.fala[1].t + 0.5); verificar('voo: e muda no corte', longe(mesma, await foto3d(p)) > 0.05);
    await irPara(p, c.fala[1].t + 1);
    igual('voo: legenda segue certa', await legenda(p), fraseEm(c.fala[1].t + 1));
    await capturar(p, 'reduzido_viagem');
    await p.keyboard.press('Escape'); await explorar(p);
    const giro = async () => (await foto3d(p)).giro, g0 = await giro(); await passo(p, 500, 3);
    verificar('começa com os planetas parados', await id(p, 'play-pause').innerText() === 'Continuar' && Math.abs(await giro() - g0) < 1e-9);
    await id(p, 'play-pause').click(); await passo(p, 500, 3);
    verificar('dá para soltar os planetas', await giro() > g0); await id(p, 'play-pause').click();
    await id(p, 'mais').click(); await id(p, 'vista-de-cima').click(); await passo(p, 16, 1);
    verificar('câmera troca de lugar sem percurso', (await foto3d(p)).pos[1] > 200, (await foto3d(p)).pos.join());
    await id(p, 'vista-de-cima').click(); await passo(p, 16, 1); await id(p, 'mais').click();
    await abrirLista(p);
    const entrada = await id(p, 'sidebar').evaluate((e) => getComputedStyle(e).animationName);
    await id(p, 'sidebar-item-Mars').click(); await passo(p, 16, 2);
    const a = await foto3d(p); await passo(p, 16, 1); const b = await foto3d(p);
    verificar('foco num corpo é imediato', longe(a, b) < 1, `andou ${longe(a, b)}`);
    const daFicha = await p.locator(FICHA).evaluate((e) => getComputedStyle(e).animationName);
    verificar('lista e ficha entram sem deslizar', entrada === 'none' && daFicha === 'none', `lista: ${entrada}; ficha: ${daFicha}`);
    await capturar(p, 'reduzido_ficha');
    // Quem quer o filme inteiro mesmo assim liga o movimento na abertura
    await fecharFicha(p); await fecharLista(p); await naAbertura(p); await id(p, 'com-movimento').check();
    await embarcar(p); await irPara(p, c.fala[0].t + 0.4); const antes = await foto3d(p); await irPara(p, c.fala[0].t + 1.6);
    verificar('com o movimento ligado na abertura, a câmera anda', longe(antes, await foto3d(p)) > 0.01);
    await p.keyboard.press('Escape');
    await semErro(p, 'movimento reduzido');
    await p.context().close();
  },
  // A placa de vídeo fica sem memória no meio da viagem: em vez de uma tela branca, um aviso; e a cena volta mais leve
  async semmemoria(n) {
    const p = await abrirPagina(n), pedidas = [];
    await embarcar(p); await irPara(p, 40);
    await p.evaluate(() => window.__teste.cena.renderer.forceContextLoss());
    await id(p, 'abrir-mais-leve').waitFor();
    verificar('a viagem para, sem convite por cima do aviso', !(await id(p, 'viagem-voo').count()) && !(await id(p, 'viagem-convite').count()));
    await capturar(p, 'semmemoria');
    await abrirLista(p); igual('a lista continua inteira', (await itens(p)).sort(), TODOS);
    p.on('request', (r) => pedidas.push(r.url().split('/').pop()));
    await id(p, 'abrir-mais-leve').click();
    await p.waitForSelector('[data-testid=embarcar-com-som]:not(:disabled)', { timeout: 240000 }); await p.waitForLoadState('networkidle', { timeout: 240000 });
    verificar('abre de novo sem as texturas maiores', pedidas.length > 20 && !pedidas.includes('terra.webp'), pedidas.filter((a) => a.endsWith('.webp')).join(', '));
    p.erros = p.erros.filter((e) => !/WebGL|CONTEXT_LOST/i.test(e)); // o navegador avisa que a placa parou: é o que se quer aqui
    await semErro(p, 'sem memória');
    await p.context().close();
  },
  // O filme pronto no lugar do 3D: na máquina fraca, sem WebGL e pelo botão. O vídeo é de mentira, com 6 s, em VP9: o Chromium de teste não traz H.264
  async filme(n) {
    const video = path.join(tmpdir(), 'filme_de_teste.mp4');
    if (!existsSync(video)) execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=640x360:rate=24:duration=6', '-f', 'lavfi', '-i', 'sine=frequency=220:duration=6', '-c:v', 'libvpx-vp9', '-b:v', '200k', '-g', '24', '-c:a', 'libopus', '-movflags', '+faststart', video]);
    const fraca = (pg) => pg.addInitScript(() => Object.defineProperty(navigator, 'hardwareConcurrency', { value: 2 })); // em qualquer máquina, a página se reconhece fraca
    const comVideo = (pg) => pg.route('**/viagem/filme/*', (rota) => {
      if (!rota.request().url().includes('.mp4')) return rota.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="9"/>' });
      const tudo = readFileSync(video), pedido = /bytes=(\d+)-(\d*)/.exec(rota.request().headers().range || 'bytes=0-'), de = Number(pedido[1]), ate = Math.min(Number(pedido[2] || tudo.length - 1), tudo.length - 1);
      return rota.fulfill({ status: 206, contentType: 'video/mp4', headers: { 'accept-ranges': 'bytes', 'content-range': `bytes ${de}-${ate}/${tudo.length}` }, body: tudo.subarray(de, ate + 1) });
    });
    const doVideo = (p) => id(p, 'viagem-filme').evaluate((v) => ({ tempo: v.currentTime, parado: v.paused, mudo: v.muted, arquivo: v.currentSrc.split('/').pop().split('?')[0] })), desenhou = (p) => p.evaluate(() => window.__teste.cena.renderer.info.render.frame);
    const p = await abrirPagina(n, { endereco: '', antes: async (pg) => { await fraca(pg); await comVideo(pg); } });
    await p.waitForSelector('[data-testid=embarcar-com-som]:not(:disabled)', { timeout: 240000 });
    await capturar(p, 'filme_abertura'); await id(p, 'embarcar-com-som').click(); await p.waitForTimeout(2500);
    const v = await doVideo(p); verificar('máquina fraca: o filme da história toca, com som', v.arquivo === 'historia.mp4' && v.tempo > 0.5 && !v.parado && !v.mudo, JSON.stringify(v));
    igual('no filme, o que já vem desenhado nele sai da página, e os comandos ficam', [await id(p, 'viagem-area').count(), await id(p, 'viagem-quadro').count(), await p.locator('.viagem-tarja').count(), await id(p, 'viagem-pausa').count(), await id(p, 'viagem-barra').count()], [0, 0, 0, 1, 1]);
    const antes = await desenhou(p); await p.waitForTimeout(1200); igual('a cena 3D não desenha por trás do filme', await desenhou(p) - antes, 0);
    await capturar(p, 'filme_voo'); await id(p, 'viagem-pausa').click(); await p.waitForTimeout(200); verificar('pausar para o filme', (await doVideo(p)).parado); await id(p, 'viagem-pausa').click();
    await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(400); verificar('10 s para trás volta o filme', (await doVideo(p)).tempo < 1.5, JSON.stringify(await doVideo(p)));
    const segundo = async () => { const [m, s] = (await p.locator('.viagem-tempo b').innerText()).split(':').map(Number); return m * 60 + s; }, noFilme = await segundo();
    await id(p, 'viagem-qualidade').click(); await id(p, 'viagem-area').waitFor(); await p.waitForFunction(() => !document.querySelector('.viagem-veu'), null, { timeout: 240000 }); // as peças do 3D só vêm agora
    verificar('Qualidade: volta ao 3D ao vivo no mesmo ponto, e a cena desenha de novo', await segundo() - noFilme < 90 && await id(p, 'viagem-filme').count() === 0 && await desenhou(p) > antes, `${noFilme} > ${await segundo()}`);
    await id(p, 'viagem-qualidade').click(); await p.locator('.viagem-filme.na-tela').waitFor({ timeout: 60000 }); verificar('Qualidade: e de volta ao filme', !(await id(p, 'viagem-area').count()));
    await id(p, 'viagem-sair').click(); await id(p, 'viagem-convite').waitFor(); igual('sair do filme devolve a abertura', await id(p, 'viagem-filme').count(), 0);
    await semErro(p, 'filme'); await p.context().close();
    // Sem o arquivo do filme, tudo segue em 3D
    const q = await abrirPagina(n, { endereco: '', antes: async (pg) => { await fraca(pg); await pg.route('**/viagem/filme/*', (rota) => rota.fulfill({ contentType: 'text/html', body: '<!doctype html>' })); } }); // na Vercel, arquivo que não existe responde a página
    await q.waitForSelector('[data-testid=embarcar-com-som]:not(:disabled)', { timeout: 240000 }); await embarcar(q); await id(q, 'viagem-area').waitFor();
    igual('sem o arquivo: 3D ao vivo, e nenhum botão de qualidade', [await id(q, 'viagem-filme').count(), await id(q, 'viagem-qualidade').count()], [0, 0]); await q.context().close();
    const cego = await abrirNavegador({ semWebGL: true });
    try {
      const r = await abrirPagina(cego, { semWebGL: true, endereco: '?licao=marte', antes: comVideo });
      await id(r, 'viagem-convite').waitFor(); verificar('sem WebGL: o endereço da lição abre, com o filme dela', /lição de marte/i.test(await id(r, 'viagem-convite').innerText())); await capturar(r, 'filme_sem_webgl');
      await id(r, 'embarcar-sem-som').click(); await r.waitForTimeout(1500); const w = await doVideo(r); verificar('sem WebGL: o filme da lição toca', w.arquivo === 'mars.mp4' && w.tempo > 0.3 && w.mudo, JSON.stringify(w));
    } finally { await cego.close(); }
  },
  // Dentro de outra página, como na web part Inserir do SharePoint: outra origem, sem lugar para guardar nada e sem tela cheia
  async moldura(n) {
    const porta = 4193, site = new URL('?licao=marte&ao-vivo=1', URL_DO_SITE);
    const fora = createServer((_, r) => { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(`<!doctype html><body style="margin:0;background:#fff"><h1>Intranet</h1><iframe title="Planetas" src="${site}" style="width:1180px;height:664px;border:0"></iframe>`); }).listen(porta);
    try {
      const p = await abrirPagina(n, { w: 1280, h: 860, endereco: `http://127.0.0.1:${porta}/`, antes: (pg) => pg.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('proibido', 'SecurityError'); } })) });
      const f = p.frameLocator('iframe'), em = (nome) => f.locator(`[data-testid="${nome}"]`);
      await f.locator('[data-testid=embarcar-sem-som]:not(:disabled)').waitFor({ timeout: 240000 }); verificar('na moldura: a lição, no mundo dela', (await em('viagem-convite').innerText()).includes('Lição de Marte') && await em('jornada').getAttribute('data-mundo') === 'Mars'); await capturar(p, 'moldura_abertura');
      await em('embarcar-sem-som').click(); await em('viagem-voo').waitFor(); await em('viagem-tela-cheia').click();
      verificar('tela cheia proibida: aviso com a saída', await f.getByText('Aqui não dá para abrir em tela cheia.').waitFor({ timeout: 15000 }).then(() => true, () => false) && await f.getByRole('button', { name: 'Abrir em outra aba' }).count() === 1); await capturar(p, 'moldura_voo');
      await em('viagem-sair').click(); await em('jornada').waitFor(); igual('sair: o mundo da lição, com a jornada inteira a um toque, e a página de fora continua', [await em('jornada').getAttribute('data-mundo'), await em('jornada-licao').count(), await p.locator('h1').first().innerText()], ['Mars', 1, 'Intranet']);
      p.erros = p.erros.filter((e) => !/fullscreen is not allowed/i.test(e)); // o navegador avisa que a página de fora não deixa: é o que se quer aqui
      await semErro(p, 'moldura'); await p.context().close();
    } finally { fora.close(); }
  },
  async semwebgl() {
    const n = await abrirNavegador({ semWebGL: true });
    try {
      const p = await abrirPagina(n, { semWebGL: true });
      await id(p, 'aviso-sem-webgl').waitFor();
      verificar('aviso visível', await visivel(p, 'aviso-sem-webgl'));
      verificar('sem jornada e sem tela de carregamento', !(await id(p, 'viagem-convite').count()) && !(await p.locator('.cin-overlay').count()));
      await capturar(p, 'semwebgl');
      await abrirLista(p); igual('lista completa', (await itens(p)).sort(), TODOS);
      await id(p, 'esteira').first().locator('summary').first().click(); await id(p, 'gate-G6').locator('summary').click(); await id(p, 'gate-G6').getByRole('button', { name: /^Júpiter/ }).click();
      igual('a etapa abre a ficha do planeta', await p.locator(FICHA).getAttribute('aria-label'), nomeNaB4(CORPOS.find((c) => c.sceneKey === 'Jupiter')));
      await id(p, 'sidebar-item-Saturn').click();
      igual('ficha abre', await p.locator(FICHA).getAttribute('aria-label'), nomeNaB4(CORPOS.find((c) => c.sceneKey === 'Saturn')));
      await capturar(p, 'semwebgl_ficha'); await fecharFicha(p);
      for (const b of await p.locator('[data-testid=controls-panel] button').all()) await b.click();
      verificar('controles não derrubam a página', await visivel(p, 'sidebar'));
      verificar('sem foguete: não há viagem sem 3D', !(await id(p, 'rever-viagem').count()));
      p.erros = p.erros.filter((e) => !/WebGL/i.test(e)); // o three avisa que não há WebGL: é o esperado aqui
      await semErro(p, 'sem WebGL');
    } finally { await n.close(); }
  }
};

// ---------- execução ----------
const pedidos = process.argv.slice(2);
const nomes = [...Object.keys(BLOCOS), ...Object.keys(PROPRIOS)];
const estranho = pedidos.filter((b) => !nomes.includes(b));
if (estranho.length) { console.error(`Bloco desconhecido: ${estranho.join(', ')}. Existem: ${nomes.join(', ')}`); process.exit(2); }
const quer = (b) => !pedidos.length || pedidos.includes(b);
const inicio = Date.now();
const rodar = async (nome, f, p) => {
  abrirBloco(nome);
  try { await f(); } catch (e) { verificar(`o bloco ${nome} foi até o fim`, false, String(e).slice(0, 500)); if (p) await capturar(p, `quebrou_${nome}`).catch(() => {}); }
};
const desligar = await servidor();
let navegador;
try {
  navegador = await abrirNavegador();
  const comuns = Object.keys(BLOCOS).filter(quer);
  if (comuns.length) {
    let p = await abrirPagina(navegador);
    if (!quer('abertura')) await explorar(p);
    for (const b of comuns) {
      const antes = placar.falhas.length;
      await rodar(b, () => BLOCOS[b](p), p);
      await semErro(p, b);
      // Bloco que parou no meio deixa a página em estado incerto: o próximo começa de uma nova
      if (placar.falhas.slice(antes).some((f) => f.includes('foi até o fim'))) { await p.context().close(); p = await abrirPagina(navegador); await explorar(p); }
    }
    abrirBloco('endereços de fora'); verificar('o site não busca nada em outro endereço', !p.externos.size, [...p.externos].join(', '));
    await p.context().close();
  }
  for (const b of Object.keys(PROPRIOS).filter(quer)) await rodar(b, () => PROPRIOS[b](navegador));
} finally { await navegador?.close(); desligar(); }

console.log(`\n${placar.passou} passaram, ${placar.falhas.length} falharam, ${placar.notas.length} notas, em ${Math.round((Date.now() - inicio) / 1000)} s. Capturas em ${FOTOS}`);
placar.falhas.forEach((f) => console.log(`FALHOU ${f}`));
process.exit(placar.falhas.length ? 1 : 0);
