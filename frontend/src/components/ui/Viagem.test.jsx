import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { toast } from 'sonner';
import Viagem, { assistirLicao } from './Viagem';
import { useSolarSystemStore } from '../../store/solarSystemStore';
import { maquinaFraca } from '../three/maquinaFraca';
import { CAPITULOS, HISTORIA, EPISODIOS, PARADAS, chamadaDaLicao, doPrograma, minutagem } from '../three/viagem/capitulos';
import { OFERECE } from '../three/viagem/planos';
import { agora, cenaParada, decorrido, emPausa, irPara, parar, saltar } from '../three/viagem/relogio';

jest.mock('../three/maquinaFraca', () => ({ maquinaFraca: jest.fn(() => false) }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const estadoInicial = useSolarSystemStore.getInitialState();
const loja = () => useSolarSystemStore.getState();
let casa, raiz, tocar;
const montar = async (endereco = '/') => {
  window.history.replaceState(null, '', endereco);
  casa = document.body.appendChild(document.createElement('div')); raiz = createRoot(casa);
  await act(async () => raiz.render(<><button type="button" data-testid="rever-viagem" /><Viagem /></>));
  act(() => useSolarSystemStore.setState({ sceneReady: true, navePronta: true }));
};
beforeEach(() => {
  window.localStorage.clear(); maquinaFraca.mockReturnValue(false); toast.error.mockClear();
  tocar = jest.spyOn(window.HTMLMediaElement.prototype, 'play').mockResolvedValue();
  jest.spyOn(window.HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
});
afterEach(() => { act(() => raiz.unmount()); casa.remove(); useSolarSystemStore.setState(estadoInicial, true); jest.restoreAllMocks(); });

const por = (id) => casa.querySelector(`[data-testid="${id}"]`);
const clicar = (e) => act(() => e.dispatchEvent(new MouseEvent('click', { bubbles: true })));
const tecla = (key, alvo = window, extra = {}) => act(() => { alvo.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra })); });
const passar = (ms = 60) => act(() => new Promise((f) => { setTimeout(f, ms); })); // o relógio da viagem anda por quadro
const embarcar = async (endereco) => { await montar(endereco); clicar(por('embarcar-sem-som')); };
const naHistoria = (s) => act(() => irPara(s));
const inicioDe = (id) => CAPITULOS.find((c) => c.id === id).inicio;
const doVideo = (nome) => act(() => { por('viagem-filme').dispatchEvent(new Event(nome)); });
const marte = { id: 'marte', sceneKey: 'Mars', name: 'Marte', type: 'planet', customFields: {} };

describe('convite', () => {
  test('conta a história em três frases, diz quanto dura e pergunta quem é a pessoa, sem obrigar', async () => {
    await montar();
    const texto = por('viagem-convite').textContent;
    expect(texto).toContain('A Travessia'); expect(texto).toContain('há mais de 10 anos'); expect(texto).toContain('Uma delas é falsa, e ninguém a bordo sabe.');
    expect(por('embarcar-com-som').textContent).toBe(`Assistir à história · ${Math.round(HISTORIA.duracao / 60)} min`);
    expect([...casa.querySelectorAll('.viagem-escolha label')].map((l) => l.textContent)).toEqual(['Tenho uma empresa', 'Sou investidor', 'Trabalho na B4']);
    expect(casa.querySelectorAll('.viagem-escolha input:checked')).toHaveLength(0); expect(por('embarcar-com-som').disabled).toBe(false);
    expect(document.activeElement).toBe(por('viagem-convite')); expect(por('continuar-viagem')).toBeNull();
  });
  test('sem a nave pronta só dá para pular; quando ela chega, o foco fica onde a pessoa o deixou', async () => {
    await montar(); act(() => useSolarSystemStore.setState({ navePronta: false }));
    expect([por('embarcar-com-som').disabled, por('embarcar-com-som').textContent, por('embarcar-sem-som').disabled]).toEqual([true, 'Preparando a nave…', true]);
    por('pular-viagem').focus(); act(() => useSolarSystemStore.setState({ navePronta: true }));
    expect(document.activeElement).toBe(por('pular-viagem'));
  });
  test('o foco dá a volta dentro dele, e Esc pula', async () => {
    await montar(); const ultimo = casa.querySelector('.viagem-leitura summary');
    ultimo.focus(); tecla('Tab', ultimo); expect(document.activeElement).toBe(por('publico-empresa'));
    tecla('Tab', document.activeElement, { shiftKey: true }); expect(document.activeElement).toBe(ultimo);
    tecla('Escape', ultimo); expect(por('viagem-convite')).toBeNull(); expect(document.activeElement).toBe(por('rever-viagem'));
  });
  test('com som a trilha toca; sem som, não', async () => {
    await embarcar(); expect(tocar).not.toHaveBeenCalled(); expect(por('viagem-voo')).not.toBeNull();
    clicar(por('viagem-sair')); act(() => loja().convidarParaViagem()); clicar(por('embarcar-com-som')); expect(tocar).toHaveBeenCalledTimes(1);
  });
  test('dá para ler tudo: as falas e, junto da fala que o comenta, cada quadro', async () => {
    await montar(); const lido = por('viagem-leitura').textContent;
    CAPITULOS.filter(({ aula }) => !aula).forEach(({ falas, quadros = [] }) => { falas.forEach(({ texto }) => expect(lido).toContain(texto)); quadros.forEach((q) => expect(lido).toContain(q.titulo)); });
    expect(lido).not.toContain(CAPITULOS.find(({ aula }) => aula).falas[0].texto);
  });
});

describe('endereço direto', () => {
  test.each(EPISODIOS.map(({ id, nome }) => [nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), id]))('?licao=%s abre o convite dela, e começar leva ao primeiro capítulo', async (nome, id) => {
    await montar(`/?licao=${nome}`); const ep = EPISODIOS.find((e) => e.id === id);
    expect(por('viagem-convite').textContent).toContain(ep.titulo); expect(por('embarcar-com-som').textContent).toBe(`Assistir à lição · ${minutagem(ep.duracao)}`);
    expect(casa.querySelector('.viagem-escolha')).toBeNull();
    clicar(por('embarcar-sem-som')); await passar(); expect(CAPITULOS.find(({ id: c }) => c === ep.capitulos[0]).titulo).toBe(por('viagem-area').querySelector('span').textContent);
    parar();
  });
  test('?historia=1 abre o da história, sem perguntas; e endereço que não existe abre o de sempre', async () => {
    await montar('/?historia=1'); expect(por('viagem-convite').textContent).toContain('A Travessia'); expect(casa.querySelector('.viagem-escolha')).toBeNull();
    act(() => raiz.unmount()); casa.remove();
    await montar('/?licao=netuno'); expect(por('viagem-convite').textContent).toContain('A Travessia'); expect(casa.querySelector('.viagem-escolha')).not.toBeNull();
  });
});

describe('durante a viagem', () => {
  test('a história não passa por lição nenhuma', async () => {
    await embarcar(); const vistos = new Set();
    for (let s = 1; s < HISTORIA.duracao - 9; s += 7) { act(() => irPara(s)); agora(); vistos.add(CAPITULOS.find(({ inicio, fim }) => agora() >= inicio && agora() < fim).id); }
    expect([...vistos].filter((id) => !HISTORIA.capitulos.includes(id))).toEqual([]);
  });
  test('setas andam 10 s, o botão volta 10 s, e o espaço pausa', async () => {
    await embarcar(); naHistoria(100);
    tecla('ArrowRight'); expect(decorrido()).toBeCloseTo(110, 0); tecla('ArrowLeft'); clicar(por('viagem-atras')); expect(decorrido()).toBeCloseTo(90, 0);
    tecla(' ', document.body); expect(emPausa()).toBe(true); expect(por('viagem-pausa').textContent).toBe('Continuar'); tecla(' ', document.body); expect(emPausa()).toBe(false);
  });
  test('a barra diz o tempo e a parada, e leva aonde se toca só quando o dedo solta', async () => {
    await embarcar(); naHistoria(100); await passar(); const barra = por('viagem-barra');
    expect(barra.getAttribute('aria-valuetext')).toMatch(/^1:40 de \d+:\d\d, /); expect(casa.querySelector('.viagem-tempo').textContent).toContain('1:40');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(barra, '200');
    act(() => { barra.dispatchEvent(new Event('input', { bubbles: true })); }); expect(casa.querySelector('.viagem-ponta').textContent).toContain('3:20'); expect(decorrido()).toBeLessThan(101);
    act(() => { barra.dispatchEvent(new Event('change', { bubbles: true })); }); expect(decorrido()).toBeCloseTo(200, 0); expect(casa.querySelector('.viagem-ponta')).toBeNull();
  });
  test('a lista de paradas pausa e leva a qualquer uma; Esc fecha a lista, e só o Esc seguinte fecha a viagem', async () => {
    await embarcar(); act(() => saltar(inicioDe('comercial') + 1)); await passar();
    clicar(por('viagem-lista')); expect(emPausa()).toBe(true);
    const paradas = PARADAS.filter(({ corpo }) => corpo), botoes = [...por('viagem-paradas').querySelectorAll('button')]; expect(botoes).toHaveLength(paradas.length);
    clicar(botoes[5]); expect(por('viagem-paradas')).toBeNull(); expect(emPausa()).toBe(false); expect(Math.abs(agora() - paradas[5].inicio)).toBeLessThan(0.5);
    clicar(por('viagem-lista')); tecla('Escape'); expect(por('viagem-paradas')).toBeNull(); expect(por('viagem-voo')).not.toBeNull(); expect(emPausa()).toBe(false);
    tecla('Escape'); expect(por('viagem-voo')).toBeNull(); expect(loja().viagem).toBe('livre');
  });
  test('quem sai no meio continua de onde parou, mesmo sem onde guardar', async () => {
    await embarcar(); act(() => saltar(inicioDe('checagem') + 3)); await passar(); const parou = decorrido();
    clicar(por('viagem-sair')); jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('proibido'); });
    act(() => loja().convidarParaViagem());
    expect(por('continuar-viagem').textContent).toBe(`Continuar de Marte, ${minutagem(parou)}`); expect(por('embarcar-com-som').textContent).toContain('Assistir do começo');
    clicar(por('continuar-viagem')); expect(Math.abs(decorrido() - parou)).toBeLessThan(1.5);
  });
  test('o Voltar do celular fecha a viagem, e não o site', async () => {
    await embarcar(); expect(window.history.state).toEqual({ viagem: true });
    window.history.back(); await passar(80); expect(por('viagem-voo')).toBeNull(); expect(loja().viagem).toBe('livre');
  });
  test('tela cheia proibida pela página de fora: um aviso oferece abrir em outra aba', async () => {
    await montar(); act(() => { document.dispatchEvent(new Event('fullscreenerror')); });
    expect(toast.error.mock.calls[0][0]).toContain('tela cheia'); expect(toast.error.mock.calls[0][1].action.label).toBe('Abrir em outra aba');
  });
});

describe('fim por pessoa', () => {
  const curso = (id, nome) => ({ id, name: id, type: 'curso', customFields: { curso: { nome, modulos: 7, link: `https://portal/${id}.html` } } });
  const ateOFim = async (quem) => {
    act(() => useSolarSystemStore.setState({ objects: [curso('curso-credito', 'Crédito'), curso('curso-antifraude', 'Antifraude'), curso('curso-fidc', 'Fundamentos')] }));
    await montar(); if (quem) clicar(por(`publico-${quem}`)); clicar(por('embarcar-sem-som'));
    act(() => saltar(OFERECE - 1)); await passar(); expect(por('viagem-cursos')).toBeNull();
    act(() => saltar(OFERECE + 0.3)); await passar(); expect(por('viagem-cursos').textContent).toContain('Agora, quem confere é você.');
    act(() => irPara(HISTORIA.duracao)); await passar(200); expect(loja().viagem).toBe('livre'); expect(document.activeElement).toBe(por('viagem-cursos'));
  };
  test('empresa: leva a quem antecipa', async () => { await ateOFim('empresa'); expect([por('fim-acao').textContent, por('fim-acao').href]).toEqual(['Quero antecipar minhas vendas', 'https://www.b4.com.br/']); });
  test('investidor: apresenta o grupo e avisa que não é oferta', async () => {
    await ateOFim('investidor'); expect(por('fim-acao').textContent).toBe('Conheça o Grupo B4');
    expect(por('viagem-cursos').textContent).toContain('História ilustrativa. Prazos e condições dependem de análise e contrato. Não é oferta de investimento.');
  });
  test('equipe: os cursos, na ordem da trilha, com o aviso do login; e o link dos créditos', async () => {
    await ateOFim('equipe'); expect([...por('viagem-cursos').querySelectorAll('ol a')].map((a) => a.href)).toEqual(['https://portal/curso-fidc.html', 'https://portal/curso-antifraude.html', 'https://portal/curso-credito.html']);
    expect(por('viagem-cursos').textContent).toContain('Comece por Fundamentos, depois Antifraude e Normativo de Crédito.'); expect(por('viagem-cursos').textContent).toContain('login da B4');
    expect(por('viagem-cursos').querySelector('a[href="#creditos"]')).not.toBeNull();
    clicar(por('explorar-planetas')); expect(por('viagem-cursos')).toBeNull();
  });
  test('quem não disse quem é escolhe ali', async () => {
    await ateOFim(null); expect(por('fim-acao')).toBeNull(); clicar(por('publico-empresa')); expect(por('fim-acao')).not.toBeNull();
  });
  test('as lições, uma a uma: no fim de cada, a tela volta com a próxima', async () => {
    await ateOFim('empresa'); clicar(por('ver-licoes'));
    expect([...por('viagem-cursos').querySelectorAll('ol button')].map((b) => b.getAttribute('aria-label'))).toEqual(EPISODIOS.map(chamadaDaLicao)); expect(por('proxima-licao')).toBeNull();
    clicar(por('licao-Mars')); await passar(); expect(por('viagem-area').querySelector('span').textContent).toBe('A ligação que vale'); expect(por('viagem-lista')).toBeNull();
    const { duracao, trechos } = EPISODIOS.find(({ id }) => id === 'Mars'); expect(Math.abs(agora() - doPrograma(trechos, 0))).toBeLessThan(0.5);
    act(() => irPara(duracao)); await passar(200); expect(por('viagem-voo')).toBeNull(); expect(por('proxima-licao').textContent).toMatch(/^Próxima lição: Júpiter · \d:\d\d$/);
    clicar(por('voltar-do-fim')); expect(por('fim-acao')).not.toBeNull();
  });
});

describe('lição aberta pela ficha de um planeta', () => {
  const naFicha = async () => { await embarcar(); clicar(por('viagem-sair')); // sem som: no jsdom a trilha não chega, e a lição esperaria por ela
    act(() => { useSolarSystemStore.setState({ objects: [marte] }); loja().setSelectedObject(marte); }); act(() => assistirLicao('Mars')); await passar(); };
  test('no fim a ficha volta, com a próxima lição', async () => {
    await naFicha(); expect(por('viagem-voo')).not.toBeNull(); expect(loja().infoPopupOpen).toBe(false);
    act(() => irPara(EPISODIOS.find(({ id }) => id === 'Mars').duracao)); await passar(200);
    expect(loja()).toMatchObject({ viagem: 'livre', infoPopupOpen: true, selectedObject: marte }); expect(por('viagem-proxima').textContent).toContain('Próxima lição: Júpiter'); expect(por('viagem-cursos')).toBeNull();
  });
  test('sair no meio volta para a ficha; "Voltar à história" segue a história de onde parou', async () => {
    await naFicha(); clicar(por('viagem-sair')); expect(loja()).toMatchObject({ viagem: 'livre', selectedObject: marte }); expect(por('viagem-proxima')).toBeNull();
    act(() => assistirLicao('Mars')); await passar(); clicar(por('voltar-a-historia')); await passar(); expect(por('viagem-area').querySelector('span').textContent).toBe(CAPITULOS[0].titulo); expect(por('voltar-a-historia')).toBeNull();
  });
});

describe('modo filme', () => {
  test('máquina fraca vê o filme, com os mesmos comandos, e a cena 3D descansa', async () => {
    maquinaFraca.mockReturnValue(true); await montar(); act(() => useSolarSystemStore.setState({ navePronta: false })); // não precisa da nave
    expect(por('embarcar-com-som').textContent).toBe('Preparando o filme…'); expect(por('viagem-filme').getAttribute('src')).toBe('/viagem/filme/historia.mp4'); expect(cenaParada()).toBe(false);
    doVideo('loadedmetadata'); expect(por('embarcar-com-som').disabled).toBe(false); expect(cenaParada()).toBe(true);
    clicar(por('embarcar-com-som')); const video = por('viagem-filme'); expect(tocar.mock.instances).toContain(video); expect(video.muted).toBe(false);
    expect(por('viagem-area')).toBeNull(); expect(por('viagem-quadro')).toBeNull(); expect(casa.querySelector('.viagem-tarja')).toBeNull(); expect(por('viagem-voo').className).toContain('legenda-na-cena');
    act(() => irPara(150)); expect(video.currentTime).toBeCloseTo(150); await passar(); ['viagem-atras', 'viagem-pausa', 'viagem-som', 'viagem-lista', 'viagem-sair', 'viagem-barra'].forEach((id) => expect(por(id)).not.toBeNull());
    clicar(por('viagem-sair')); expect(por('viagem-filme')).toBeNull(); expect(cenaParada()).toBe(false);
  });
  test('na máquina fraca, o convite abre com o vídeo e não espera a cena 3D', async () => {
    maquinaFraca.mockReturnValue(true); await montar(); act(() => useSolarSystemStore.setState({ sceneReady: false, navePronta: false })); expect(por('viagem-convite')).toBeNull();
    doVideo('loadedmetadata'); expect(por('embarcar-com-som').disabled).toBe(false);
    act(() => useSolarSystemStore.setState({ viagem: 'livre', sem3D: true })); expect(por('viagem-convite')).not.toBeNull(); expect(loja().soFilme).toBe(true); // a cena só agora descobriu que não há WebGL
  });
  test('filme que não existe: segue o 3D, sem travar o convite nem a viagem', async () => {
    maquinaFraca.mockReturnValue(true); await montar(); doVideo('error'); expect(por('viagem-filme')).toBeNull(); expect(por('embarcar-com-som').disabled).toBe(false);
    clicar(por('embarcar-com-som')); await passar(); expect(por('viagem-area')).not.toBeNull(); expect(por('viagem-qualidade')).toBeNull();
  });
  test('o botão Qualidade troca no mesmo segundo, e só mostra o vídeo quando ele alcança a viagem', async () => {
    await embarcar(); naHistoria(100); expect(por('viagem-qualidade').textContent).toBe('Qualidade: 3D ao vivo');
    clicar(por('viagem-qualidade')); const video = por('viagem-filme'); expect(por('viagem-area')).not.toBeNull(); expect(cenaParada()).toBe(false);
    doVideo('loadedmetadata'); expect(video.currentTime).toBeCloseTo(decorrido(), 0); expect(por('viagem-area')).not.toBeNull();
    doVideo('seeked'); expect(por('viagem-area')).toBeNull(); expect(cenaParada()).toBe(true); expect(video.muted).toBe(true); expect(por('viagem-qualidade').textContent).toBe('Qualidade: filme');
    clicar(por('viagem-qualidade')); expect(por('viagem-filme')).toBeNull(); expect(cenaParada()).toBe(false); expect(decorrido()).toBeCloseTo(100, 0);
  });
  test('3D ao vivo com média abaixo de 24 quadros por segundo, por 3 s: o filme é chamado sem perguntar; com ?ao-vivo=1, nunca', async () => {
    let ms = 5000; const fila = [];
    jest.spyOn(performance, 'now').mockImplementation(() => ms);
    jest.spyOn(window, 'requestAnimationFrame').mockImplementation((f) => { fila.push(f); return fila.length; });
    const quadros = (quantos, cada) => act(() => { for (let n = 0; n < quantos; n += 1) { ms += cada; fila.splice(0).forEach((f) => f(ms)); } });
    await embarcar(); quadros(160, 33); expect(por('viagem-filme')).toBeNull(); // 30 por segundo servem
    quadros(1, 4000); quadros(40, 60); expect(por('viagem-filme')).toBeNull(); // a aba voltou agora: a conta recomeça
    quadros(60, 60); expect(por('viagem-filme')).not.toBeNull(); expect(por('viagem-area')).not.toBeNull();
    act(() => raiz.unmount()); casa.remove(); useSolarSystemStore.setState(estadoInicial, true); fila.length = 0;
    maquinaFraca.mockReturnValue(true); await embarcar('/?ao-vivo=1'); quadros(120, 90); expect(por('viagem-filme')).toBeNull(); expect(por('viagem-qualidade')).toBeNull();
  });
  test.each([true, false])('sem WebGL (reconhecida fraca: %s): havendo filme, o convite abre, e a viagem acaba na tela do fim', async (fraca) => {
    maquinaFraca.mockReturnValue(fraca); await montar(); act(() => useSolarSystemStore.setState({ viagem: 'livre', sem3D: true, navePronta: false })); expect(por('viagem-convite')).toBeNull();
    doVideo('loadedmetadata'); expect(por('viagem-convite')).not.toBeNull(); expect(loja().soFilme).toBe(true); expect(por('embarcar-com-som').disabled).toBe(false);
    clicar(por('embarcar-sem-som')); expect(por('viagem-filme')).not.toBeNull(); expect(por('viagem-qualidade')).toBeNull();
    act(() => irPara(HISTORIA.duracao)); Object.defineProperty(por('viagem-filme'), 'paused', { value: true }); await passar(200); expect(loja().viagem).toBe('livre'); expect(por('viagem-cursos')).not.toBeNull(); expect(por('viagem-filme')).toBeNull();
  });
  test('sem WebGL e sem filme, fica o aviso da cena', async () => {
    await montar(); act(() => useSolarSystemStore.setState({ viagem: 'livre', sem3D: true })); doVideo('error'); expect(por('viagem-convite')).toBeNull(); expect(por('viagem-filme')).toBeNull(); expect(loja().soFilme).toBeFalsy();
  });
  test('a placa de vídeo parou no meio da viagem: o filme segue do mesmo segundo', async () => {
    await embarcar(); naHistoria(200); await passar(); act(() => useSolarSystemStore.setState({ viagem: 'livre', sem3D: true }));
    doVideo('loadedmetadata'); expect(loja().viagem).toBe('voando'); expect(por('viagem-voo')).not.toBeNull(); expect(por('viagem-filme').currentTime).toBeCloseTo(200, 0);
  });
});
