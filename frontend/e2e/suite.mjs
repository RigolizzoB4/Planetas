// Suíte de ponta a ponta do Planetas. Uso no README. Sem argumento roda tudo; com nomes de bloco, só eles.
import { readFileSync } from 'node:fs';
import {
  URL_DO_SITE, DADOS, CAPITULOS, TOTAL, FOTOS, placar, abrirBloco, verificar, igual, anotar, servidor, abrirNavegador, abrirPagina,
  id, passo, foto3d, capturar, embarcar, irPara, itens, focado, abrirLista, fecharLista, fecharFicha, medir, conferirMedida
} from './apoio.mjs';

const { corpos: CORPOS, esteira: ESTEIRA } = DADOS;
// Mesma regra da ficha: o próprio curso, todos na Aurora 7, os da área ou os de toda a equipe
const CURSOS = CORPOS.filter((c) => c.type === 'curso').map((c) => c.customFields.curso);
function cursosEsperados(c) {
  if (c.type === 'curso') return [c.customFields.curso];
  if (c.sceneKey === 'Aurora 7') return CURSOS;
  if (!c.customFields?.moduleName) return [];
  const daArea = CURSOS.filter(({ area }) => area === c.sceneKey);
  return daArea.length ? daArea : CURSOS.filter(({ grupo }) => grupo === 'toda a equipe');
}
const chaves = (lista) => lista.map((c) => c.sceneKey).sort();
const TODOS = chaves(CORPOS);
const longe = (a, b) => Math.hypot(...a.pos.map((v, i) => v - b.pos[i]));
const visivel = (p, nome) => id(p, nome).isVisible();
const FICHA = '[data-ficha]';
const legenda = async (p) => (await id(p, 'viagem-legenda').innerText()).trim().replaceAll('\u00a0', ' '); // as palavras curtas vêm coladas à seguinte
// Uma frase por legenda. A maior de um capítulo nunca é das de uma palavra só, que saem junto com a seguinte
const frases = (c) => c.fala.flatMap((f) => f.frases), maiorFrase = (c) => frases(c).reduce((a, b) => (b.texto.length > a.texto.length ? b : a));

async function semErro(p, onde) {
  verificar(`${onde}: console sem erro e nenhum pedido com 4xx/5xx`, !p.erros.length, [...new Set(p.erros)].join(' | '));
  if (p.avisos.length) anotar(`${onde}: avisos no console: ${[...new Set(p.avisos)].join(' | ')}`);
  p.erros.length = 0; p.avisos.length = 0;
}
async function exploracaoLiberada(p, onde) {
  await id(p, 'viagem-voo').waitFor({ state: 'detached', timeout: 180000 });
  await passo(p, 40, 2);
  verificar(`${onde}: topo e controles voltam`, await visivel(p, 'app-header') && await visivel(p, 'controls-panel'));
  igual(`${onde}: a lente volta ao normal`, (await foto3d(p)).fov, 36);
  const antes = await foto3d(p);
  await p.mouse.move(720, 600); await p.mouse.down(); await p.mouse.move(860, 560, { steps: 4 }); await p.mouse.up();
  await passo(p, 50, 3);
  verificar(`${onde}: arrastar gira a cena`, longe(antes, await foto3d(p)) > 1);
}

const BLOCOS = {
  async convite(p) {
    igual('foco inicial no pop-up, não num botão', await focado(p), 'viagem-convite');
    verificar('é diálogo modal com título', await p.getByRole('dialog', { name: 'Embarque na Aurora 7' }).getAttribute('aria-modal') === 'true');
    verificar('menus escondidos durante o convite', !(await id(p, 'app-header').count()) && !(await id(p, 'sidebar').count()) && !(await id(p, 'controls-panel').count()));
    await capturar(p, 'convite_1440');
    const roda = async (tecla) => { const v = []; for (let i = 0; i < 6; i += 1) { await p.keyboard.press(tecla); v.push(await focado(p)); } return v; };
    const [um, dois, tres] = ['embarcar-com-som', 'embarcar-sem-som', 'pular-viagem'];
    igual('Tab fica preso nos 3 botões', await roda('Tab'), [um, dois, tres, um, dois, tres]);
    igual('Shift+Tab fica preso nos 3 botões', await roda('Shift+Tab'), [dois, um, tres, dois, um, tres]);
    const livre = async (como) => {
      await id(p, 'app-header').waitFor();
      verificar(`${como}: explora direto, sem voo e sem dica`, !(await id(p, 'viagem-convite').count()) && !(await id(p, 'viagem-voo').count()) && !(await id(p, 'viagem-dica').count()) && await visivel(p, 'controls-panel'));
      igual(`${como}: a lista traz todos os corpos`, (await itens(p)).sort(), TODOS);
      igual(`${como}: foco no botão de rever`, await focado(p), 'rever-viagem');
    };
    // caminho 1: explorar direto, por Esc e pelo botão
    await p.keyboard.press('Escape'); await livre('Esc no convite');
    await id(p, 'rever-viagem').click(); await id(p, 'pular-viagem').click(); await livre('botão Explorar direto');
    await passo(p, 50, 2); await capturar(p, 'explorar_1440');

    // caminho 2: com som
    await id(p, 'rever-viagem').click(); await embarcar(p, 'embarcar-com-som');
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
    verificar('com som: ao pular a trilha para', (await som())?.parado === true, JSON.stringify(await som()));

    // caminho 3: sem som
    await passo(p, 50, 2);
    const quantos = await p.evaluate(() => window.__teste.sons.length);
    await id(p, 'rever-viagem').click(); await embarcar(p, 'embarcar-sem-som');
    igual('sem som: botão diz "Ligar som"', await id(p, 'viagem-som').innerText(), 'Ligar som');
    igual('sem som: nenhum áudio criado', await p.evaluate(() => window.__teste.sons.length), quantos);
    await irPara(p, 20);
    await id(p, 'viagem-som').click(); await p.waitForTimeout(1500); await passo(p, 20, 1);
    igual('sem som: o botão passa a "Desligar som"', await id(p, 'viagem-som').innerText(), 'Desligar som');
    const ligado = await som();
    verificar('sem som: ligar no meio começa no ponto da viagem', ligado && Math.abs(ligado.tempo - 20) < 4 && !ligado.parado, JSON.stringify(ligado));
    await id(p, 'viagem-sair').click(); await passo(p, 50, 2);
  },

  async viagem(p) {
    if (await id(p, 'viagem-convite').count()) await id(p, 'pular-viagem').click();
    await id(p, 'rever-viagem').click(); await id(p, 'viagem-convite').waitFor();
    igual('rever: o convite volta com o foco nele', await focado(p), 'viagem-convite');
    await embarcar(p);
    verificar('voo sem menus por cima', !(await id(p, 'app-header').count()) && !(await id(p, 'controls-panel').count()) && !(await p.locator(FICHA).count()));
    await irPara(p, 2);
    igual('silêncio antes da primeira fala: legenda vazia', (await id(p, 'viagem-legenda').innerText()).trim(), '');
    igual('foco no botão de pausa', await focado(p), 'viagem-pausa');
    for (const [nome, antes] of [['volante', 4.3], ['porta', 2.2], ['soleira', 0.6]]) { await irPara(p, CAPITULOS[2].inicio - antes); await capturar(p, `viagem_01_${nome}`); }
    // Pausa: o relógio da página anda, o da viagem não
    const progresso = () => p.locator('.viagem-progresso i').evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a * 1);
    await irPara(p, 21); await capturar(p, 'viagem_antes_da_pausa'); await id(p, 'viagem-pausa').click();
    igual('pausar: o botão vira "Continuar"', await id(p, 'viagem-pausa').innerText(), 'Continuar');
    const parada = await progresso(), camera = await foto3d(p), fala = await id(p, 'viagem-legenda').innerText();
    await passo(p, 5000, 3);
    verificar('pausar: tempo e legenda param', Math.abs(await progresso() - parada) < 1e-4 && await id(p, 'viagem-legenda').innerText() === fala, `progresso ${parada} > ${await progresso()}`);
    const andou = longe(camera, await foto3d(p));
    if (andou > 0.3) anotar(`na pausa os planetas e a nave seguem em órbita: a câmera andou ${andou.toFixed(1)} em 15 s`);
    await capturar(p, 'viagem_pausada');
    await id(p, 'viagem-pausa').click(); await passo(p, 1000, 1); p.t += 1;
    verificar('continuar: segue de onde parou', await id(p, 'viagem-pausa').innerText() === 'Pausar' && Math.abs(await progresso() - parada - 1 / TOTAL) < 0.002, `${parada} > ${await progresso()}`);
    igual('são 14 capítulos', CAPITULOS.length, 14);
    for (const [n, c] of CAPITULOS.entries()) {
      if (n === 0) { await p.keyboard.press('Escape'); await passo(p, 50, 2); await id(p, 'rever-viagem').click(); await embarcar(p); }
      const f = maiorFrase(c);
      if (n > 3 && c.corpo && c.corpo !== 'Earth') { // o plano começa um pouco antes do capítulo: a troca não pode trazer a Terra de volta, atrás do corpo dele
        await irPara(p, c.inicio - 0.1); await irPara(p, c.inicio + 0.2);
        verificar(`capítulo ${c.id}: a Terra não aparece atrás`, !(await p.evaluate(() => window.__teste.cena.scene.getObjectByName('Earth').visible)));
      }
      await irPara(p, (f.t + f.fim) / 2);
      const area = id(p, 'viagem-area');
      igual(`capítulo ${c.id}: área e título`, [await area.locator('strong').innerText(), await area.locator('span').innerText()], [c.area, c.titulo]);
      const escrita = await legenda(p); verificar(`capítulo ${c.id}: legenda`, escrita.endsWith(f.texto), escrita); // uma ou duas palavras soltas saem junto com a frase
      const barra = await p.locator('.viagem-progresso i').evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a);
      verificar(`capítulo ${c.id}: progresso acompanha o tempo`, Math.abs(barra - p.t / TOTAL) < 0.01, `${barra} x ${p.t / TOTAL}`);
      await capturar(p, `viagem_${String(n + 1).padStart(2, '0')}_${c.id}`);
    }
    // Fim natural: solta o relógio nos últimos segundos e deixa o site terminar sozinho
    await irPara(p, TOTAL - 1.2);
    verificar('perto do fim ainda está no voo', await visivel(p, 'viagem-voo'));
    await p.evaluate(() => window.__teste.soltar());
    await id(p, 'viagem-voo').waitFor({ state: 'detached', timeout: 180000 }).catch(() => {});
    verificar('fim natural: dica "Exploração liberada"', await visivel(p, 'viagem-dica'));
    await p.evaluate(() => window.__teste.congelar()); await p.waitForTimeout(500);
    verificar('fim natural: lista fechada', !(await id(p, 'sidebar').count()));
    await capturar(p, 'viagem_fim');
    await p.getByRole('button', { name: 'Entendi' }).click();
    verificar('dica fecha no "Entendi"', !(await id(p, 'viagem-dica').count()));
    await exploracaoLiberada(p, 'fim natural');

    for (const [nome, instante, sair] of [['Esc no começo', 3, () => p.keyboard.press('Escape')], ['Esc dentro da cabine', 60, () => p.keyboard.press('Escape')], ['botão Pular', 90, () => id(p, 'viagem-sair').click()]]) {
      await id(p, 'rever-viagem').click(); await embarcar(p); await passo(p, 20, 2);
      igual(`${nome}: a viagem recomeça do primeiro capítulo`, await id(p, 'viagem-area').locator('span').innerText(), CAPITULOS[0].titulo);
      await irPara(p, instante); await sair();
      await exploracaoLiberada(p, nome);
    }
    // No fim, o painel das paradas: escolher uma termina a viagem ali, com a ficha aberta e a câmera nela
    await id(p, 'rever-viagem').click(); await embarcar(p); await irPara(p, TOTAL - 3);
    igual('fim: o painel traz as oito paradas', await id(p, 'viagem-paradas').locator('button span').allInnerTexts(), CAPITULOS.filter((c) => c.corpo && c.corpo !== 'Sun').map((c) => c.area));
    await p.keyboard.press('Shift+Tab');
    igual('fim: quem entra no painel das paradas pelo teclado pausa a viagem', [await p.evaluate(() => Boolean(document.activeElement.closest('.paradas'))), await id(p, 'viagem-pausa').innerText()], [true, 'Continuar']);
    await id(p, 'viagem-paradas').getByRole('button', { name: 'Controladoria' }).click();
    await id(p, 'viagem-voo').waitFor({ state: 'detached' }); await passo(p, 400, 6);
    igual('fim: a parada escolhida abre a ficha dela, com o foco', [await p.locator(FICHA).count(), await focado(p)], [1, 'Plutão']);
    verificar('fim: sem a dica por cima da ficha', !(await id(p, 'viagem-dica').count()));
    const dePerto = await p.evaluate(() => { const { cena } = window.__teste, v = cena.scene.position.clone(); return cena.scene.getObjectByName('Pluto').getWorldPosition(v).distanceTo(window.__teste.camera().position); });
    verificar('fim: a câmera chega à parada escolhida', dePerto < 2, `a ${dePerto.toFixed(1)} dela`);
    await capturar(p, 'viagem_parada_escolhida'); await fecharFicha(p); await passo(p, 50, 2);
    // Rever com ficha aberta: a ficha não pode sobrar por cima do convite
    await abrirLista(p); await id(p, 'sidebar-item-Mars').click(); await p.locator(FICHA).waitFor();
    await id(p, 'rever-viagem').click();
    verificar('rever com ficha aberta fecha a ficha', !(await p.locator(FICHA).count()) && await visivel(p, 'viagem-convite'));
    await id(p, 'pular-viagem').click(); await passo(p, 50, 2);
    igual('depois de rever e pular: foco volta ao botão de rever', await focado(p), 'rever-viagem');
    // A dica fica até o "Entendi"; reabrir o convite a tira
    const voarEPular = async () => { await id(p, 'rever-viagem').click(); await embarcar(p); await id(p, 'viagem-sair').click(); await id(p, 'viagem-dica').waitFor(); await passo(p, 50, 2); };
    await voarEPular(); igual('pular: foco no botão de rever', await focado(p), 'rever-viagem');
    await p.waitForTimeout(12000);
    verificar('a dica não some sozinha', await id(p, 'viagem-dica').count() === 1);
    await id(p, 'rever-viagem').click(); await id(p, 'pular-viagem').click(); await p.waitForTimeout(300);
    verificar('reabrir o convite tira a dica', !(await id(p, 'viagem-dica').count()));
    // Embarcar a partir do 2D: a viagem precisa do 3D
    await id(p, 'view-mode').click(); await passo(p, 400, 4); await voarEPular();
    igual('embarcar no 2D volta para o 3D', await id(p, 'view-mode').getAttribute('aria-label'), 'Modo 2D');
    await exploracaoLiberada(p, 'depois do 2D');
    await p.getByRole('button', { name: 'Entendi' }).click();
  },

  async lista(p) {
    await abrirLista(p);
    igual('a lista tem todos os corpos do arquivo', (await itens(p)).sort(), TODOS);
    for (const c of CORPOS) {
      const m = c.customFields, antes = await foto3d(p), nome = `${c.name} (${m.moduleName || 'sem módulo'})`;
      const item = id(p, `sidebar-item-${c.sceneKey}`);
      verificar(`${nome}: item mostra nome e módulo`, (await item.innerText()).includes(c.name) && (await item.innerText()).includes(m.moduleName || ''));
      await item.click(); await passo(p, 400, 5);
      const ficha = await p.evaluate(() => {
        const f = document.querySelector('[data-ficha]'); if (!f) return null;
        const linha = (x) => f.querySelector(`[data-testid="modulo-${x}"] p`)?.textContent ?? null;
        const rotulo = [...f.querySelectorAll('label')].find((l) => l.textContent === 'Nome do Módulo');
        return { titulo: f.querySelector('h2').textContent, aria: f.getAttribute('aria-label'), modulo: rotulo?.nextElementSibling.textContent.trim() ?? null, bloco: f.innerText.toUpperCase().includes('INFORMAÇÕES DO MÓDULO'), rotulos: [...f.querySelectorAll('[data-testid^="modulo-"] h4')].map((h) => h.textContent), papel: linha('papel'), esteira: linha('esteira'), ligacao: linha('ligacao'),
          cursos: [...f.querySelectorAll('[data-testid="modulo-cursos"] > ul > li')].map((l) => [...l.children].map((s) => s.textContent)), texto: f.innerText };
      });
      igual(`${nome}: ficha igual ao corpos.json`, ficha && { titulo: ficha.titulo, aria: ficha.aria, modulo: ficha.modulo, papel: ficha.papel, esteira: ficha.esteira, ligacao: ficha.ligacao },
        { titulo: c.name, aria: c.name, modulo: c.type === 'curso' ? null : m.moduleName ?? null, papel: m.papel ?? null, esteira: m.esteira ?? null, ligacao: m.ligacao ?? null });
      igual(`${nome}: bloco de módulo só para quem tem módulo`, ficha?.bloco, Boolean(m.moduleName) && c.type !== 'curso');
      if (c.type === 'curso') verificar(`${nome}: a ficha leva à aula`, await p.locator(`[data-ficha] a[href="${m.curso.link}"][target=_blank]`).count() === 1);
      igual(`${nome}: rótulos das linhas`, ficha?.rotulos, [...(m.papel ? ['O que faz', 'Área e etapa', 'Ligação com o FX'] : []), ...(c.type !== 'curso' && cursosEsperados(c).length ? ['Cursos'] : [])]);
      verificar(`${nome}: descrição na ficha`, ficha?.texto.includes(c.description));
      igual(`${nome}: cursos`, ficha?.cursos, cursosEsperados(c).map((k) => [k.nome, `${k.modulos} módulos · ${k.grupo}`, k.pergunta, ...(c.type === 'curso' ? [k.titulos.join('')] : []), 'Fazer o curso ']));
      verificar(`${nome}: a câmera vai até o corpo`, longe(antes, await foto3d(p)) > 0.5);
      if (['Sun', 'Saturn', 'Aurora 7', 'Parker Solar Probe', 'Curso Antifraude', 'Mars'].includes(c.sceneKey)) await capturar(p, `ficha_${c.sceneKey.replace(/\W+/g, '_')}`);
      // O texto do arquivo cita gates: têm de ser os mesmos que filtram a esteira
      const citados = (m.esteira || '').match(/G\d+(\.\d)?/g) || [];
      if (m.gates) igual(`${nome}: gates do texto são os do filtro`, [...new Set(citados)].sort(), m.gates.flatMap((g) => g.split('-')).sort());
    }
    await fecharFicha(p);
    verificar('fechar a ficha', !(await p.locator(FICHA).count()));
  },

  async esteira(p) {
    await abrirLista(p); await id(p, 'sidebar-search').fill('');
    igual('são 15 etapas, na ordem do arquivo', await p.$$eval('[data-testid^="gate-G"]', (b) => b.map((x) => x.textContent)), ESTEIRA.map((g) => g.rotulo));
    igual('são 15 etapas', ESTEIRA.length, 15);
    for (const g of ESTEIRA) {
      const botao = id(p, `gate-${g.id}`);
      await botao.click();
      const esperados = chaves(CORPOS.filter((c) => c.customFields.gates?.includes(g.id)));
      igual(`${g.rotulo}: filtra os corpos certos`, (await itens(p)).sort(), esperados);
      const texto = await id(p, 'gate-ativo').innerText();
      const conta = esperados.length ? `${esperados.length} ${esperados.length === 1 ? 'corpo entra' : 'corpos entram'} nesta etapa` : 'Esta etapa não tem planeta próprio no mapa';
      verificar(`${g.rotulo}: nome, área, texto e contagem`, [`${g.rotulo} · ${g.nome}`, g.area, g.texto, conta].every((x) => texto.includes(x)), texto);
      igual(`${g.rotulo}: só ele marcado`, await p.$$eval('[data-testid^="gate-G"][aria-pressed="true"]', (b) => b.map((x) => x.dataset.testid)), [`gate-${g.id}`]);
      if (['G5', 'G8'].includes(g.id)) await capturar(p, `esteira_${g.id}`);
      if (ESTEIRA.indexOf(g) % 2) { // metade desliga antes da próxima; a outra metade troca direto de etapa
        await botao.click();
        igual(`${g.rotulo}: desligar restaura tudo`, (await itens(p)).sort(), TODOS);
        verificar(`${g.rotulo}: texto da etapa some`, !(await id(p, 'gate-ativo').count()));
      }
    }
    await id(p, `gate-${ESTEIRA.at(-1).id}`).click();
    igual('última etapa: desligar restaura tudo', (await itens(p)).sort(), TODOS);
    await id(p, 'gate-G2').click(); await id(p, 'sidebar-search').fill('biro');
    igual('etapa e busca juntas', await itens(p), ['Moon']);
    await id(p, 'sidebar-search').fill(''); await id(p, 'gate-G2').click();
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
    igual('G1 não traz G10 nem G14', (await achar('G1')).sort(), ['Enceladus', 'Mercury']);
    igual('sem resultado: lista vazia', await achar('zzzz'), []);
    verificar('sem resultado: a tela avisa', await visivel(p, 'busca-vazia') && (await id(p, 'busca-vazia').innerText()).includes('zzzz'));
    await capturar(p, 'busca_sem_resultado');
    await achar('Sol'); verificar('com resultado, o aviso some', !(await id(p, 'busca-vazia').count()));
    await achar('   '); verificar('só espaços: lista inteira, sem aviso', (await itens(p)).length === TODOS.length && !(await id(p, 'busca-vazia').count()));
    igual('apagar a busca restaura tudo', (await achar('')).sort(), TODOS);
  },

  async botoes(p) {
    await fecharFicha(p); await fecharLista(p); await passo(p, 50, 2);
    const clicar = async (nome, ms = 400) => { const a = await foto3d(p); await id(p, nome).click(); await passo(p, ms, 4); return [a, await foto3d(p)]; };
    const vel = () => id(p, 'speed-display').innerText();
    igual('velocidade começa em 1.0x', await vel(), '1.0x');
    await clicar('speed-up'); igual('aumentar', await vel(), '1.5x');
    await clicar('speed-down'); igual('diminuir', await vel(), '1.0x');
    for (let i = 0; i < 10; i += 1) await id(p, 'speed-up').click();
    igual('teto de 5.0x', await vel(), '5.0x');
    for (let i = 0; i < 12; i += 1) await id(p, 'speed-down').click();
    igual('piso de 0.1x', await vel(), '0.1x');
    await id(p, 'speed-up').click(); await id(p, 'speed-up').click();
    igual('do piso, subir dois degraus volta a 1.0x', await vel(), '1.0x');
    let [a, b] = await clicar('play-pause');
    verificar('pausar para a cena', Math.abs(b.giro - a.giro) < 1e-9 && await id(p, 'play-pause').getAttribute('aria-label') === 'Reproduzir', `giro ${a.giro} > ${b.giro}`);
    [a, b] = await clicar('play-pause');
    verificar('reproduzir solta a cena', b.giro > a.giro && await id(p, 'play-pause').getAttribute('aria-label') === 'Pausar');
    [a, b] = await clicar('toggle-orbits'); verificar('ocultar órbitas', a.orbitas > 0 && b.orbitas === 0, `${a.orbitas} > ${b.orbitas}`);
    [, b] = await clicar('toggle-orbits'); igual('mostrar órbitas', b.orbitas, a.orbitas);
    [a, b] = await clicar('toggle-labels'); verificar('ocultar rótulos', a.rotulos > 0 && b.rotulos === 0, `${a.rotulos} > ${b.rotulos}`);
    [, b] = await clicar('toggle-labels'); igual('mostrar rótulos', b.rotulos, a.rotulos);
    [a, b] = await clicar('cross-section'); verificar('corte do Sol liga e desliga peças', a.visiveis !== b.visiveis);
    await capturar(p, 'botoes_sol_inteiro');
    await clicar('cross-section');
    [, b] = await clicar('view-mode'); verificar('2D: vista de cima', b.pos[1] > 200 && await id(p, 'view-mode').getAttribute('aria-label') === 'Modo 3D', b.pos.join());
    await capturar(p, 'botoes_2d');
    await clicar('view-mode'); igual('volta ao 3D', await id(p, 'view-mode').getAttribute('aria-label'), 'Modo 2D');
    const presets = ['sun-focus', 'earth-focus', 'satellite-ring', 'top-view', 'olho-de-deus', 'overview'];
    const paradas = [];
    for (const n of presets) {
      [a, b] = await clicar(`preset-${n}`); paradas.push(b.pos.map(Math.round).join());
      verificar(`câmera ${n}: move e fica marcada`, longe(a, b) > 1 && /bg-\[#F3AE3E\]/.test(await id(p, `preset-${n}`).getAttribute('class')), `andou ${longe(a, b)}`);
      if (['satellite-ring', 'earth-focus'].includes(n)) await capturar(p, `botoes_${n}`);
    }
    igual('as 6 câmeras param em lugares diferentes', new Set(paradas).size, 6);
    await clicar('preset-satellite-ring'); [a, b] = await clicar('preset-satellite-ring');
    verificar('anel: cada clique leva ao satélite seguinte', longe(a, b) > 1);
    await clicar('preset-overview');

    // topo
    await id(p, 'sidebar-toggle').click(); verificar('menu abre a lista', await visivel(p, 'sidebar'));
    await id(p, 'sidebar-toggle').click(); verificar('menu fecha a lista', !(await id(p, 'sidebar').count()));
    const [baixado] = await Promise.all([p.waitForEvent('download', { timeout: 30000 }).catch(() => null), id(p, 'export-btn').click()]);
    if (verificar('exportar baixa um arquivo .json', baixado?.suggestedFilename().endsWith('.json'))) {
      const j = JSON.parse(readFileSync(await baixado.path(), 'utf8'));
      igual('JSON exportado traz os corpos iguais ao arquivo', j.objects, CORPOS);
      verificar('JSON exportado traz a data', !Number.isNaN(Date.parse(j.exportedAt)));
    }
    await id(p, 'fullscreen-btn').click(); await p.waitForTimeout(1000);
    const cheia = await p.evaluate(() => !!document.fullscreenElement);
    verificar('tela cheia entra e o botão muda', cheia && await id(p, 'fullscreen-btn').getAttribute('title') === 'Sair da tela cheia', `fullscreenElement: ${cheia}`);
    if (cheia) { await id(p, 'fullscreen-btn').click(); await p.waitForTimeout(1000); verificar('tela cheia sai', await p.evaluate(() => !document.fullscreenElement)); }
    // todo botão do topo e do painel tem nome para leitor de tela
    igual('todo botão tem nome', await p.$$eval('header button, [data-testid=controls-panel] button', (bs) => bs.filter((x) => !(x.getAttribute('aria-label') || x.title || x.textContent.trim())).length), 0);
    // clicar num corpo da cena abre a ficha: a Terra em foco fica no meio da tela
    await clicar('preset-earth-focus'); await passo(p, 400, 6);
    const q = await p.locator('[data-testid="solar-system-canvas"] canvas').boundingBox();
    const abriu = async () => { await p.mouse.click(q.x + q.width / 2, q.y + q.height / 2); return p.locator(FICHA).getAttribute('aria-label', { timeout: 5000 }).catch(() => null); };
    let ficha = await abriu();
    for (let n = 0; n < 5 && ficha !== 'Terra'; n++) { if (ficha) await fecharFicha(p); await clicar('preset-earth-focus'); await passo(p, 1500, 4); ficha = await abriu(); } // um satélite de curso pode estar passando na frente dela
    igual('clicar no planeta na cena abre a ficha dele', ficha, 'Terra');
    await fecharFicha(p); await clicar('preset-overview');
  },

  async links(p) {
    await abrirLista(p);
    const links = await p.$$eval('a', (as) => as.map((a) => ({ texto: a.textContent.trim(), href: a.getAttribute('href'), alvo: a.target, rel: a.rel })));
    igual('são 5 links (topo, lista e rodapé)', links.length, 5);
    for (const l of links) {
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
    verificar('Tab chega à etapa G5', await ate('gate-G5'));
    await capturar(p, 'teclado_foco_etapa');
    await p.keyboard.press('Space'); igual('Espaço escolhe a etapa', await id(p, 'gate-G5').getAttribute('aria-pressed'), 'true');
    verificar('Tab chega ao item Marte', await ate('sidebar-item-Mars'));
    await capturar(p, 'teclado_foco_item');
    await p.keyboard.press('Enter'); await p.locator(FICHA).waitFor();
    igual('Enter abre a ficha e o foco vai para ela', await focado(p), 'Marte');
    verificar('Tab chega ao botão de fechar', await ate('Fechar ficha'));
    await capturar(p, 'teclado_foco_fechar');
    await p.keyboard.press('Enter');
    verificar('Enter fecha a ficha', !(await p.locator(FICHA).count()));
    igual('o foco volta ao item que abriu', await focado(p), 'sidebar-item-Mars');
    await p.keyboard.press('Enter'); await p.locator(FICHA).waitFor(); await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    if (await p.locator(FICHA).count()) anotar('Esc não fecha a ficha (só o botão de fechar)');
    await fecharFicha(p); await id(p, 'gate-G5').click(); await fecharLista(p);
    verificar('Tab chega ao painel de controles', await ate('preset-overview'));
    await capturar(p, 'teclado_foco_controle_ativo');
    verificar('Tab passa por todo o painel', await ate('preset-olho-de-deus'));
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
    if (!(await id(p, 'viagem-convite').count())) { await fecharFicha(p); await id(p, 'rever-viagem').click(); }
    // convite: se não couber, tem de rolar até o fim
    const convite = await medir(p, ['.viagem-cartao'], { rola: true });
    conferirMedida(`${nome} convite`, convite);
    await p.locator('.viagem-convite').evaluate((e) => { e.scrollTop = 0; });
    const topo = await p.locator('.viagem-cartao').evaluate((e) => e.getBoundingClientRect().top);
    await capturar(p, `tela_${nome}_convite`);
    await p.locator('.viagem-convite').evaluate((e) => { e.scrollTop = 1e4; });
    const base = await p.locator('.viagem-cartao').evaluate((e) => e.getBoundingClientRect().bottom);
    verificar(`${nome} convite: topo e fim alcançáveis`, topo >= -1 && base <= h + 1, `topo ${topo}, fim ${base}`);
    const rolou = await p.locator('.viagem-convite').evaluate((e) => e.scrollTop);
    if (rolou > 0) anotar(`${nome} convite não cabe inteiro: rola ${Math.round(rolou)} px`);

    await embarcar(p);
    for (const cap of ['chegada', 'cabine', 'credito', 'entrega', 'monitoramento', 'academia', 'livre']) {
      // a fala mais longa do capítulo; no da cabine, a primeira, que é dita com a cabine na tela
      const c = CAPITULOS.find((x) => x.id === cap), f = cap === 'cabine' ? c.fala[0] : c.fala.reduce((a, b) => (b.texto.length > a.texto.length ? b : a));
      await irPara(p, (f.t + f.fim) / 2);
      if (cap === 'academia') await p.waitForTimeout(1400);
      if (cap === 'cabine') igual(`${nome} viagem: texto do botão de sair`, (await id(p, 'viagem-sair').innerText()).trim(), w <= 640 && h > w ? 'Pular' : 'Pular viagem');
      // Dentro da nave a legenda é desenhada na cabine; a da página fica escondida, só para o leitor de tela
      await p.evaluate(() => document.getAnimations().forEach((a) => { try { a.finish(); } catch { /* animação sem fim */ } })); // o painel ainda pode estar entrando
      const naCabine = await p.locator('.viagem-voo.legenda-na-cena').count() === 1, painel = await p.locator('.viagem-cursos').count() === 1;
      if (['chegada', 'cabine'].includes(cap)) igual(`${nome} viagem/${cap}: legenda na cabine`, naCabine, cap === 'cabine');
      conferirMedida(`${nome} viagem/${cap}`, await medir(p, ['.viagem-area', ...(naCabine ? [] : ['.viagem-legenda']), ...(painel ? ['.viagem-cursos'] : []), '.viagem-comandos']));
      const choque = await p.evaluate(() => {
        const r = (s) => { const f = document.createRange(); f.selectNodeContents(document.querySelector(s)); return f.getBoundingClientRect(); };
        const area = r('.viagem-area'), cmd = document.querySelector('.viagem-comandos').getBoundingClientRect(), leg = r('.viagem-legenda'), caixa = document.querySelector('.viagem-legenda').getBoundingClientRect();
        const alta = parseFloat(getComputedStyle(document.querySelector('.viagem-tarja')).borderTopWidth);
        const painel = document.querySelector('.viagem-cursos > div')?.getBoundingClientRect(), sobre = painel && leg.width > 2 && leg.right > painel.left + 1 && leg.left < painel.right && leg.bottom > painel.top && leg.top < painel.bottom - 1;
        return { sobPainel: Boolean(sobre), area: area.right > cmd.left + 1, areaAlta: area.bottom > alta + 1 || area.top < -1, legenda: leg.top < caixa.top - 1 || leg.bottom > caixa.bottom + 1 };
      });
      verificar(`${nome} viagem/${cap}: área, comandos e legenda não se chocam nem vazam da tarja`, !choque.area && !choque.areaAlta && (naCabine || (!choque.legenda && !choque.sobPainel)), JSON.stringify(choque));
      if (['cabine', 'entrega', 'academia', 'livre'].includes(cap)) await capturar(p, `tela_${nome}_viagem_${cap}`);
    }
    await id(p, 'viagem-sair').click(); await passo(p, 50, 2);
    if (SO_A_VIAGEM.includes(nome)) continue;
    await p.waitForTimeout(400); await passo(p, 50, 2); // o topo volta, a tela muda de tamanho e só o quadro seguinte a repinta
    conferirMedida(`${nome} dica do fim`, await medir(p, ['.viagem-dica']));
    await capturar(p, `tela_${nome}_dica`);
    // Quem não toca no "Entendi" e abre a lista ou uma ficha: a dica, que agora fica, não pode tapar o que ele abriu
    await abrirLista(p); await p.waitForTimeout(700); await passo(p, 50, 2);
    const tapado = await p.evaluate(() => { const d = document.querySelector('[data-testid=viagem-dica]'); return !d ? [] : ['sidebar-search', 'gate-G0-G1', 'gate-G5', 'gate-G14'].filter((n) => { const q = document.querySelector(`[data-testid="${n}"]`).getBoundingClientRect(); return d.contains(document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2)); }); });
    verificar(`${nome} dica: não tapa a lista aberta`, !tapado.length, `tapa ${tapado.join(', ')}`);
    if (tapado.length) await capturar(p, `tela_${nome}_dica_sobre_lista`);
    await fecharLista(p); await p.waitForTimeout(500); await passo(p, 50, 2);
    if (await id(p, 'viagem-dica').count()) await p.getByRole('button', { name: 'Entendi' }).click();
    igual(`${nome} topo: exportar só fora do celular`, await visivel(p, 'export-btn'), w >= 640);
    conferirMedida(`${nome} topo e controles`, await medir(p, ['[data-testid=app-header]', '[data-testid=controls-panel]', 'footer']));
    await capturar(p, `tela_${nome}_cena`);
    const logo = await id(p, 'header-logo').evaluate((e) => (e.clientWidth / e.clientHeight) / (e.naturalWidth / e.naturalHeight));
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
    if (w < 768) verificar(`${nome} ficha: a gaveta fecha ao escolher`, !(await id(p, 'sidebar').count()));
    conferirMedida(`${nome} ficha`, await medir(p, [FICHA]));
    if (w < 640) verificar(`${nome} ficha: a barra de controles sai`, !(await visivel(p, 'controls-panel')));
    conferirMedida(`${nome} em volta da ficha`, await medir(p, ['[data-testid=controls-panel]', '[data-testid=app-header]', 'footer']));
    await capturar(p, `tela_${nome}_ficha`);
    const util = await p.evaluate(() => { const v = document.querySelector('[data-ficha] [data-radix-scroll-area-viewport]'); v.scrollTop = 1e5; const f = v.querySelector('.p-4').getBoundingClientRect(), q = v.getBoundingClientRect(); return { altura: Math.round(q.height), fim: f.bottom <= q.bottom + 1 }; });
    verificar(`${nome} ficha: rola até o fim`, util.fim); 
    if (util.altura < 140) anotar(`${nome} ficha: só ${util.altura} px de altura para ler`);
    await fecharFicha(p); await fecharLista(p);
    verificar(`${nome}: a barra de controles volta ao fechar a ficha`, await visivel(p, 'controls-panel'));
  }
  await semErro(p, 'telas');
  await p.context().close();
}

const PROPRIOS = {
  celular: (n) => larguras(n, TELAS_CELULAR, true),
  telas: (n) => larguras(n, TELAS_GRANDES, false),
  // Segura a cabine para ver o convite antes de a nave chegar
  async preparo(n) {
    let soltar; const espera = new Promise((ok) => { soltar = ok; });
    const p = await abrirPagina(n, { antes: (pg) => pg.route('**/viagem/cabine.glb', async (rota) => { await espera; await rota.continue(); }) });
    await id(p, 'viagem-convite').waitFor({ timeout: 240000 }); await p.waitForTimeout(3000);
    igual('antes da nave: "Preparando a nave…" e embarque desligado', [await id(p, 'embarcar-com-som').innerText(), await id(p, 'embarcar-com-som').isDisabled(), await id(p, 'embarcar-sem-som').isDisabled(), await id(p, 'pular-viagem').isDisabled()], ['Preparando a nave…', true, true, false]);
    igual('antes da nave: foco no pop-up', await focado(p), 'viagem-convite');
    await p.keyboard.press('Tab'); igual('antes da nave: Tab não sai do convite', await focado(p), 'pular-viagem');
    await capturar(p, 'convite_preparando');
    soltar();
    await p.waitForSelector('[data-testid=embarcar-com-som]:not(:disabled)', { timeout: 240000 }); await p.waitForTimeout(500);
    igual('nave pronta: embarque ligado, e o foco não sai de onde o visitante o deixou', [await id(p, 'embarcar-com-som').innerText(), await focado(p)], ['Embarcar com som', 'pular-viagem']);
    await semErro(p, 'preparo');
    await p.context().close();
  },
  // Notebook, com as barras do navegador e do sistema comendo a altura: o painel dos cursos cabe inteiro acima da tarja
  async notebook(n) {
    const p = await abrirPagina(n, { w: 1536, h: 730 });
    await embarcar(p);
    for (const [cap, qual, desde, mais] of [['comercial', 1, 'fim', 1.4], ['mesa', 0, 't', 3.2], ['academia', 0, 't', 3.2]]) { // no Comercial, o painel entra depois da visita à fábrica
      const { fala } = CAPITULOS.find((x) => x.id === cap); await irPara(p, fala[qual][desde] + mais);
      for (const [w, h] of [[1536, 730], [1536, 695], [1366, 768], [1366, 657], [1280, 720], [1920, 969]]) {
        await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(250);
        const r = await p.evaluate(() => {
          document.getAnimations().forEach((a) => { try { a.finish(); } catch { /* animação sem fim */ } });
          return { fim: Math.round(document.querySelector('.viagem-cursos > div').getBoundingClientRect().bottom), tarja: Math.round(window.innerHeight - parseFloat(getComputedStyle(document.querySelector('.viagem-tarja')).borderBottomWidth)) };
        });
        verificar(`${w}x${h} ${cap}: o painel dos cursos cabe acima da tarja`, r.fim <= r.tarja + 2, `termina em ${r.fim}, a tarja começa em ${r.tarja}`);
        if (cap === 'academia' && h === 730) await capturar(p, 'notebook_academia');
      }
    }
    await semErro(p, 'notebook');
    await p.context().close();
  },
  async reduzido(n) {
    const p = await abrirPagina(n, { reduzido: true });
    const mexendo = () => p.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.getComputedTiming().duration > 0).map((a) => a.animationName || a.transitionProperty));
    verificar('convite aparece sem animação', !(await mexendo()).length, (await mexendo()).join());
    await embarcar(p); await irPara(p, 22);
    verificar('voo: tarjas e nome sem animação', !(await mexendo()).length);
    // cada plano é uma foto: a câmera fica parada dentro dele e só muda no corte
    const c = CAPITULOS.find((x) => x.id === 'comercial');
    await irPara(p, c.fala[0].t + 0.4); const foto = await foto3d(p); await irPara(p, c.fala[0].t + 1.6); const mesma = await foto3d(p);
    verificar('voo: a câmera não anda dentro do plano', longe(foto, mesma) < 1e-3, `andou ${longe(foto, mesma)}`);
    await irPara(p, c.fala[1].t + 0.5); verificar('voo: e muda no corte', longe(mesma, await foto3d(p)) > 0.05);
    await irPara(p, c.fala[1].t + 1);
    igual('voo: legenda segue certa', await legenda(p), c.fala[1].texto);
    await capturar(p, 'reduzido_viagem');
    await p.keyboard.press('Escape'); await passo(p, 30, 2);
    const giro = async () => (await foto3d(p)).giro, g0 = await giro(); await passo(p, 500, 3);
    verificar('começa com os planetas parados', await id(p, 'play-pause').getAttribute('aria-label') === 'Reproduzir' && Math.abs(await giro() - g0) < 1e-9);
    await id(p, 'play-pause').click(); await passo(p, 500, 3);
    verificar('dá para soltar os planetas', await giro() > g0); await id(p, 'play-pause').click();
    await id(p, 'preset-top-view').click(); await passo(p, 16, 1);
    verificar('câmera troca de lugar sem percurso', (await foto3d(p)).pos[1] > 200, (await foto3d(p)).pos.join());
    await id(p, 'preset-overview').click(); await passo(p, 16, 1);
    await id(p, 'sidebar-toggle').click(); await p.waitForTimeout(30);
    const entrada = await p.locator('aside').evaluate((e) => getComputedStyle(e).animationName);
    await id(p, 'sidebar-item-Mars').click(); await passo(p, 16, 2);
    const a = await foto3d(p); await passo(p, 16, 1); const b = await foto3d(p);
    verificar('foco num corpo é imediato', longe(a, b) < 1, `andou ${longe(a, b)}`);
    const daFicha = await p.locator(FICHA).evaluate((e) => getComputedStyle(e).animationName);
    verificar('lista e ficha entram sem deslizar', entrada === 'none' && daFicha === 'none', `lista: ${entrada}; ficha: ${daFicha}`);
    await capturar(p, 'reduzido_ficha');
    // Quem quer o filme inteiro mesmo assim liga o movimento no convite
    await fecharFicha(p); await fecharLista(p); await id(p, 'rever-viagem').click(); await id(p, 'com-movimento').check();
    await embarcar(p); await irPara(p, c.fala[0].t + 0.4); const antes = await foto3d(p); await irPara(p, c.fala[0].t + 1.6);
    verificar('com o movimento ligado no convite, a câmera anda', longe(antes, await foto3d(p)) > 0.01);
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
    verificar('a viagem para, sem convite nem dica por cima do aviso', !(await id(p, 'viagem-voo').count()) && !(await id(p, 'viagem-convite').count()) && !(await id(p, 'viagem-dica').count()));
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
  async semwebgl() {
    const n = await abrirNavegador({ semWebGL: true });
    try {
      const p = await abrirPagina(n, { semWebGL: true });
      await id(p, 'aviso-sem-webgl').waitFor();
      verificar('aviso visível', await visivel(p, 'aviso-sem-webgl'));
      verificar('sem convite e sem tela de carregamento', !(await id(p, 'viagem-convite').count()) && !(await p.locator('.cin-overlay').count()));
      await capturar(p, 'semwebgl');
      await abrirLista(p); igual('lista completa', (await itens(p)).sort(), TODOS);
      await id(p, 'gate-G6').click(); igual('etapa filtra', await itens(p), ['Jupiter']); await id(p, 'gate-G6').click();
      await id(p, 'sidebar-item-Saturn').click();
      igual('ficha abre', await p.locator(FICHA).getAttribute('aria-label'), 'Saturno');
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
    if (!quer('convite')) await id(p, 'pular-viagem').click();
    for (const b of comuns) {
      const antes = placar.falhas.length;
      await rodar(b, () => BLOCOS[b](p), p);
      await semErro(p, b);
      // Bloco que parou no meio deixa a página em estado incerto: o próximo começa de uma nova
      if (placar.falhas.slice(antes).some((f) => f.includes('foi até o fim'))) { await p.context().close(); p = await abrirPagina(navegador); await id(p, 'pular-viagem').click(); }
    }
    abrirBloco('endereços de fora'); verificar('o site não busca nada em outro endereço', !p.externos.size, [...p.externos].join(', '));
    await p.context().close();
  }
  for (const b of Object.keys(PROPRIOS).filter(quer)) await rodar(b, () => PROPRIOS[b](navegador));
} finally { await navegador?.close(); desligar(); }

console.log(`\n${placar.passou} passaram, ${placar.falhas.length} falharam, ${placar.notas.length} notas, em ${Math.round((Date.now() - inicio) / 1000)} s. Capturas em ${FOTOS}`);
placar.falhas.forEach((f) => console.log(`FALHOU ${f}`));
process.exit(placar.falhas.length ? 1 : 0);
