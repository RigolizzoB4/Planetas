import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { toast } from 'sonner';
import Viagem, { assistirLicao } from './Viagem';
import { useSolarSystemStore } from '../../store/solarSystemStore';
import { rolagem, ABERTURA, FIM } from '../../lib/rolagem';
import { maquinaFraca } from '../three/maquinaFraca';
import { CAPITULOS, HISTORIA, EPISODIOS, PARADAS, chamadaDaLicao, doPrograma, noPrograma, minutagem } from '../three/viagem/capitulos';
import { OFERECE, PLANOS } from '../three/viagem/planos';
import { agora, cenaParada, decorrido, emPausa, irPara, saltar } from '../three/viagem/relogio';

jest.mock('../three/maquinaFraca', () => ({ maquinaFraca: jest.fn(() => false) }));
jest.mock('../three/viagem/viagem', () => ({}));
const mockQuadros = []; let mockEspera = false; // a página troca um quadro depois do clique; aqui, na hora, menos no teste do véu
jest.mock('../../lib/respiro', () => ({ depoisDePintar: (f) => { if (mockEspera) mockQuadros.push(f); else f(); } }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const estadoInicial = useSolarSystemStore.getInitialState();
const loja = () => useSolarSystemStore.getState();
let casa, raiz, tocar, filmeNoAr;
// A cena de verdade arruma o primeiro quadro de cada partida; esta responde logo
function Cena() {
  const { navePedida, navePronta } = useSolarSystemStore();
  React.useEffect(() => { if (navePedida && !navePronta) useSolarSystemStore.setState({ navePronta: true }); }, [navePedida, navePronta]);
  return null;
}
const montar = async (endereco = '/', nave = true) => {
  window.history.replaceState(null, '', endereco);
  casa = document.body.appendChild(document.createElement('div')); raiz = createRoot(casa);
  await act(async () => raiz.render(<><button type="button" data-testid="rever-viagem" /><Viagem />{nave && <Cena />}</>));
  act(() => useSolarSystemStore.setState({ sceneReady: true, navePronta: nave }));
};
beforeEach(() => {
  window.localStorage.clear(); maquinaFraca.mockReturnValue(false); toast.error.mockClear(); rolagem.pousar(ABERTURA); filmeNoAr = false;
  global.fetch = jest.fn(() => Promise.resolve({ ok: true, headers: { get: () => (filmeNoAr ? 'video/mp4' : 'text/html') } })); // sem o arquivo, este servidor responde com a página
  tocar = jest.spyOn(window.HTMLMediaElement.prototype, 'play').mockResolvedValue();
  jest.spyOn(window.HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
});
afterEach(async () => {
  act(() => raiz.unmount()); casa.remove(); await new Promise((f) => { setTimeout(f, 20); }); // quem sai com o filme aberto pede um "voltar", que o navegador só faz depois: sem esperar, ele cairia no teste seguinte
  useSolarSystemStore.setState(estadoInicial, true); jest.restoreAllMocks();
});

const por = (id) => casa.querySelector(`[data-testid="${id}"]`);
const clicar = (e) => act(() => e.dispatchEvent(new MouseEvent('click', { bubbles: true })));
const tecla = (key, alvo = window, extra = {}) => act(() => { alvo.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra })); });
const passar = (ms = 60) => act(() => new Promise((f) => { setTimeout(f, ms); })); // o relógio da viagem anda por quadro
const calar = () => { clicar(por('jornada-som')); clicar(por('jornada-som')); }; // liga e desliga
const embarcar = async (endereco) => { await montar(endereco); calar(); clicar(por('embarcar-com-som')); }; // sem som: no jsdom a trilha não chega, e a viagem esperaria por ela
const naHistoria = (s) => act(() => irPara(s));
const inicioDe = (id) => CAPITULOS.find((c) => c.id === id).inicio;
const doVideo = (nome) => act(() => { por('viagem-filme').dispatchEvent(new Event(nome)); });
const marte = { id: 'marte', sceneKey: 'Mars', name: 'Marte', type: 'planet', customFields: {} };

describe('abertura', () => {
  test('o título, uma frase, o filme e o aviso de uso interno: ninguém pergunta nada', async () => {
    await montar(); const texto = por('viagem-convite').textContent;
    expect(texto).toContain('Academia Grupo B4'); expect(texto).toContain('O espaço nos mostra mais do que conseguimos ver.'); expect(texto).toContain('Uso interno da B4. Com legenda.');
    expect(por('embarcar-com-som').textContent).toBe(`Assistir ao filme · ${Math.round(HISTORIA.duracao / 60)} min`); expect(casa.querySelector('input[type=radio]')).toBeNull();
    expect(document.activeElement).toBe(por('jornada')); expect(por('continuar-viagem')).toBeNull(); expect(por('embarcar-sem-som')).toBeNull();
  });
  test('o filme pode ser pedido antes de as peças dele chegarem: o tempo só corre com a nave pronta', async () => {
    await montar('/', false); expect(loja().navePedida).toBe(false); calar(); clicar(por('embarcar-com-som'));
    expect(loja()).toMatchObject({ viagem: 'voando', navePedida: true }); await passar(120); expect(decorrido()).toBeLessThan(0.05); expect(por('viagem-veu').textContent).toBe('Preparando o filme'); expect(cenaParada()).toBe(true);
    act(() => useSolarSystemStore.setState({ navePronta: true })); await passar(120); expect(decorrido()).toBeGreaterThan(0); expect(por('viagem-veu')).toBeNull(); expect(cenaParada()).toBe(false);
  });
  test('o véu responde ao clique antes de a página mudar, na primeira partida e nas seguintes', async () => {
    mockEspera = true;
    try {
      await montar('/', false); calar(); clicar(por('embarcar-com-som')); expect(por('viagem-veu').textContent).toBe('Preparando o filme'); expect(cenaParada()).toBe(true); expect(loja()).toMatchObject({ viagem: 'convite', navePedida: false });
      act(() => mockQuadros.pop()()); expect(loja()).toMatchObject({ viagem: 'voando', navePedida: true }); expect(por('viagem-veu')).not.toBeNull();
      act(() => useSolarSystemStore.setState({ navePronta: true })); expect(por('viagem-veu')).toBeNull(); clicar(por('viagem-sair')); expect(cenaParada()).toBe(false);
      clicar(por('embarcar-com-som')); expect(por('viagem-veu')).not.toBeNull(); act(() => mockQuadros.pop()()); expect(loja().navePronta).toBe(false); // a cena arruma o primeiro quadro também na segunda vez
      act(() => useSolarSystemStore.setState({ navePronta: true })); expect(por('viagem-veu')).toBeNull(); expect(cenaParada()).toBe(false);
    } finally { mockEspera = false; }
  });
  test('com a abertura já respondendo, as peças do filme vêm para o cache; na máquina fraca ou com economia de dados, não', async () => {
    const pecas = () => document.head.querySelectorAll('link[rel=prefetch]').length; jest.useFakeTimers();
    try {
      await montar('/', false); act(() => { jest.advanceTimersByTime(7000); }); expect(pecas()).toBe(0); act(() => { jest.advanceTimersByTime(2000); }); expect(pecas()).toBe(3); expect(loja().navePedida).toBe(false);
      document.head.innerHTML = ''; act(() => raiz.unmount()); casa.remove(); useSolarSystemStore.setState(estadoInicial, true); maquinaFraca.mockReturnValue(true);
      await montar('/', false); act(() => { jest.advanceTimersByTime(9000); }); expect(pecas()).toBe(0);
    } finally { jest.useRealTimers(); }
  });
  test('se as peças não chegam, volta para onde estava e avisa', async () => {
    await montar('/', false); clicar(por('embarcar-com-som')); act(() => useSolarSystemStore.setState({ navePedida: false }));
    expect(loja().viagem).toBe('convite'); expect(toast.error.mock.calls[0][0]).toContain('não carregou');
  });
  test('com som a trilha toca; desligado na cápsula, não', async () => {
    await embarcar(); expect(tocar).not.toHaveBeenCalled(); clicar(por('viagem-sair'));
    expect(por('jornada-som').getAttribute('aria-pressed')).toBe('false'); clicar(por('jornada-som')); clicar(por('embarcar-com-som')); expect(tocar).toHaveBeenCalledTimes(2); // no clique, pela licença do som, e quando a cena fica pronta
  });
  test('no menu dá para ler tudo: as falas e, junto da fala que o comenta, cada quadro', async () => {
    await montar(); clicar(por('jornada-menu')); const lido = por('viagem-leitura').textContent;
    CAPITULOS.filter(({ aula }) => !aula).forEach(({ falas, quadros = [] }) => { falas.forEach(({ texto }) => expect(lido).toContain(texto)); quadros.forEach((q) => expect(lido).toContain(q.titulo)); });
    expect(lido).not.toContain(CAPITULOS.find(({ aula }) => aula).falas[0].texto);
  });
  test('Explorar leva aos planetas, e o botão Viagem traz de volta ao mesmo mundo', async () => {
    await montar(); clicar(por('pular-viagem')); expect(loja().viagem).toBe('livre'); expect(por('jornada')).toBeNull(); expect(document.activeElement).toBe(por('rever-viagem'));
    rolagem.pousar(5); act(() => loja().convidarParaViagem()); expect(loja().viagem).toBe('jornada'); expect(por('jornada').dataset.mundo).toBe('Mars');
  });
});

describe('endereço direto', () => {
  test.each(EPISODIOS.map(({ id, nome }) => [nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), id]))('?licao=%s abre no mundo dela, espera a nave, e começar leva ao primeiro capítulo', async (nome, id) => {
    await montar(`/?licao=${nome}`, false); const ep = EPISODIOS.find((e) => e.id === id);
    expect(por('jornada').dataset.mundo).toBe(ep.corpo); expect(por('viagem-convite').textContent).toContain(ep.titulo); expect(loja().navePedida).toBe(true);
    expect([por('embarcar-com-som').disabled, por('embarcar-com-som').textContent, por('embarcar-sem-som').disabled]).toEqual([true, 'Preparando a nave…', true]);
    act(() => useSolarSystemStore.setState({ navePronta: true })); expect(por('embarcar-com-som').textContent).toBe(`Assistir à lição · ${minutagem(ep.duracao)}`);
    clicar(por('embarcar-sem-som')); await passar(); expect(CAPITULOS.find(({ id: c }) => c === ep.capitulos[0]).titulo).toBe(por('viagem-area').querySelector('span').textContent);
    clicar(por('viagem-sair')); expect(loja().viagem).toBe('jornada'); expect(por('jornada').dataset.mundo).toBe(ep.corpo); expect(por('viagem-convite')).toBeNull();
  });
  test('?historia=1 abre o da história, com o sem som à vista; e endereço que não existe abre a abertura de sempre', async () => {
    await montar('/?historia=1'); expect(por('viagem-convite').textContent).toContain('Academia Grupo B4'); expect(por('embarcar-sem-som')).not.toBeNull();
    act(() => raiz.unmount()); casa.remove();
    await montar('/?licao=netuno'); expect(por('jornada').dataset.mundo).toBe('Abertura'); expect(por('embarcar-sem-som')).toBeNull();
  });
});

describe('durante a viagem', () => {
  test('quando um plano se dissolve no outro, a cor da beira de baixo passa com ele, em vez de trocar de uma vez', async () => {
    await embarcar('/?ao-vivo=1'); const { de, funde } = PLANOS.find(({ id }) => id === 'limite'), beira = casa.querySelector('.viagem-tarja').style; // da cabine escura para a Lua clara
    const em = async (t) => { naHistoria(noPrograma(HISTORIA.trechos, t)); await passar(); return beira.getPropertyValue('--sombra').split(' ').filter(Boolean).map(Number); };
    const [noComeco, noMeio, depois] = [await em(de + 0.05), await em(de + funde / 2), await em(de + funde + 0.3)];
    expect(noComeco[0]).toBeLessThan(noMeio[0]); expect(depois).toEqual([]); // passou: vale a cor do mundo
  });
  test('a história não passa por lição nenhuma', async () => {
    await embarcar(); const vistos = new Set();
    for (let s = 1; s < HISTORIA.duracao - 9; s += 7) { act(() => irPara(s)); agora(); vistos.add(CAPITULOS.find(({ inicio, fim }) => agora() >= inicio && agora() < fim).id); }
    expect([...vistos].filter((id) => !HISTORIA.capitulos.includes(id))).toEqual([]);
  });
  test('a legenda aparece desde a primeira fala: o letreiro é da cena, e não a repete', async () => {
    await embarcar(); act(() => saltar(CAPITULOS[0].falas[0].t + 0.2)); await passar(); expect(por('viagem-legenda').textContent).not.toBe(''); expect(por('viagem-voo').className).not.toContain('legenda-na-cena');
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
    tecla('Escape'); expect(por('viagem-voo')).toBeNull(); expect(loja().viagem).toBe('convite');
  });
  test('quem sai no meio continua de onde parou, mesmo sem onde guardar', async () => {
    await embarcar(); act(() => saltar(inicioDe('checagem') + 3)); await passar(); const parou = decorrido();
    clicar(por('viagem-sair')); jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('proibido'); });
    act(() => raiz.render(<Viagem key="outra" />));
    expect(por('continuar-viagem').textContent).toBe(`Continuar de Marte, ${minutagem(parou)}`); expect(por('embarcar-com-som').textContent).toBe('Do começo');
    clicar(por('continuar-viagem')); expect(Math.abs(decorrido() - parou)).toBeLessThan(1.5);
  });
  test('o Voltar do celular fecha a viagem, e não o site', async () => {
    await embarcar(); expect(window.history.state).toEqual({ viagem: true });
    window.history.back(); await passar(80); expect(por('viagem-voo')).toBeNull(); expect(loja().viagem).toBe('convite');
  });
  test('tela cheia proibida pela página de fora: um aviso oferece abrir em outra aba', async () => {
    await montar(); act(() => { document.dispatchEvent(new Event('fullscreenerror')); });
    expect(toast.error.mock.calls[0][0]).toContain('tela cheia'); expect(toast.error.mock.calls[0][1].action.label).toBe('Abrir em outra aba');
  });
});

describe('fim', () => {
  const curso = (id, nome) => ({ id, name: id, type: 'curso', customFields: { curso: { nome, modulos: 7, link: `https://portal/${id}.html` } } });
  const ateOFim = async () => {
    act(() => useSolarSystemStore.setState({ objects: [curso('curso-credito', 'Crédito'), curso('curso-antifraude', 'Antifraude'), curso('curso-fidc', 'Fundamentos')] }));
    await embarcar(); act(() => saltar(OFERECE - 1)); await passar(); expect(por('viagem-cursos')).toBeNull();
    act(() => saltar(OFERECE + 0.3)); await passar(); expect(por('viagem-cursos').textContent).toContain('Agora é com você');
    act(() => irPara(HISTORIA.duracao)); await passar(200); expect(loja().viagem).toBe('livre'); expect(document.activeElement).toBe(por('viagem-cursos'));
  };
  test('os cursos, na ordem da trilha, com o aviso do login; e o link dos créditos', async () => {
    await ateOFim(); expect([...por('viagem-cursos').querySelectorAll('ol a')].map((a) => a.href)).toEqual(['https://portal/curso-fidc.html', 'https://portal/curso-antifraude.html', 'https://portal/curso-credito.html']);
    expect(por('viagem-cursos').textContent).toContain('Comece por Fundamentos, depois Antifraude e Normativo de Crédito.'); expect(por('viagem-cursos').textContent).toContain('login da B4');
    expect(por('viagem-cursos').querySelector('a[href="#creditos"]')).not.toBeNull();
    clicar(por('explorar-planetas')); expect(por('viagem-cursos')).toBeNull();
  });
  test('as lições, uma a uma: no fim de cada, a tela volta com a próxima', async () => {
    await ateOFim(); clicar(por('ver-licoes'));
    expect([...por('viagem-cursos').querySelectorAll('ol button')].map((b) => b.getAttribute('aria-label'))).toEqual(EPISODIOS.map(chamadaDaLicao)); expect(por('proxima-licao')).toBeNull();
    clicar(por('licao-Mars')); await passar(); expect(por('viagem-area').querySelector('span').textContent).toBe('A ligação que vale'); expect(por('viagem-lista')).toBeNull();
    const { duracao, trechos } = EPISODIOS.find(({ id }) => id === 'Mars'); expect(Math.abs(agora() - doPrograma(trechos, 0))).toBeLessThan(0.5);
    act(() => irPara(duracao)); await passar(200); expect(por('viagem-voo')).toBeNull(); expect(por('proxima-licao').textContent).toMatch(/^Próxima lição: Júpiter · \d:\d\d$/);
    clicar(por('voltar-do-fim')); expect(por('viagem-cursos').querySelectorAll('ol a')).toHaveLength(3);
  });
  test('a lição pedida com o filme no ar segue o som dele: quem o desligou não leva um susto', async () => {
    await montar(); clicar(por('embarcar-com-som')); await passar(); clicar(por('viagem-som')); act(() => saltar(OFERECE + 0.3)); await passar(); clicar(por('ver-licoes'));
    tocar.mockClear(); clicar(por('licao-Mars')); await passar(); expect(tocar).not.toHaveBeenCalled(); expect(por('viagem-som').getAttribute('aria-label')).toBe('Ligar som');
  });
  test('a lição pedida com o filme ainda na última fala, ou no fim da jornada, também volta para a lista', async () => {
    await embarcar(); act(() => saltar(OFERECE + 0.3)); await passar(); clicar(por('ver-licoes')); clicar(por('licao-Mars')); await passar(); clicar(por('viagem-sair'));
    expect(loja().viagem).toBe('livre'); expect(por('licao-Mars')).not.toBeNull(); clicar(por('explorar-planetas'));
    rolagem.pousar(FIM); act(() => loja().convidarParaViagem()); clicar(por('jornada-cursos')); clicar(por('ver-licoes')); clicar(por('licao-Mars')); await passar(); clicar(por('viagem-sair'));
    expect(loja().viagem).toBe('jornada'); expect(por('jornada').dataset.mundo).toBe('Fim'); expect(por('licao-Mars')).not.toBeNull();
  });
});

describe('lição aberta pela ficha de um planeta, na exploração', () => {
  const naFicha = async () => { await montar(); calar(); clicar(por('pular-viagem')); // sem som: no jsdom a trilha não chega, e a lição esperaria por ela
    act(() => { useSolarSystemStore.setState({ objects: [marte] }); loja().setSelectedObject(marte); }); act(() => assistirLicao('Mars')); await passar(); };
  test('no fim a ficha volta, com a próxima lição', async () => {
    await naFicha(); expect(por('viagem-voo')).not.toBeNull(); expect(loja().infoPopupOpen).toBe(false);
    act(() => irPara(EPISODIOS.find(({ id }) => id === 'Mars').duracao)); await passar(200);
    expect(loja()).toMatchObject({ viagem: 'livre', infoPopupOpen: true, selectedObject: marte }); expect(por('viagem-proxima').textContent).toContain('Próxima lição: Júpiter'); expect(por('viagem-cursos')).toBeNull();
  });
  test('o filme pedido na exploração continua de onde parou; visto até o fim, recomeça', async () => {
    await embarcar(); naHistoria(120); await passar(); clicar(por('viagem-sair')); clicar(por('pular-viagem')); act(() => assistirLicao('historia'));
    expect(Math.abs(decorrido() - 120)).toBeLessThan(1.5); clicar(por('viagem-sair')); expect(loja().viagem).toBe('livre');
    act(() => assistirLicao('historia')); act(() => irPara(HISTORIA.duracao)); await passar(200); act(() => assistirLicao('historia')); expect(decorrido()).toBeLessThan(1);
  });
  test('sair no meio volta para a ficha; "Voltar à história" abre a história', async () => {
    await naFicha(); clicar(por('viagem-sair')); expect(loja()).toMatchObject({ viagem: 'livre', selectedObject: marte }); expect(por('viagem-proxima')).toBeNull();
    act(() => assistirLicao('Mars')); await passar(); clicar(por('voltar-a-historia')); await passar(); expect(por('viagem-area').querySelector('span').textContent).toBe(CAPITULOS[0].titulo); expect(por('voltar-a-historia')).toBeNull();
  });
});

describe('modo filme: só com o arquivo no ar', () => {
  beforeEach(() => { filmeNoAr = true; });
  test('máquina fraca vê o filme, com os mesmos comandos, e a cena 3D descansa', async () => {
    maquinaFraca.mockReturnValue(true); await montar('/', false); expect(por('viagem-filme')).toBeNull(); // antes do clique, nada dele é baixado
    clicar(por('embarcar-com-som')); const video = por('viagem-filme'); expect(video.getAttribute('src')).toBe('/viagem/filme/historia.mp4'); expect(tocar.mock.instances).toContain(video); expect(video.muted).toBe(false); expect(cenaParada()).toBe(true); expect(loja().navePedida).toBe(false);
    expect(por('viagem-area')).toBeNull(); expect(por('viagem-quadro')).toBeNull(); expect(casa.querySelector('.viagem-tarja')).toBeNull(); expect(por('viagem-voo').className).toContain('legenda-na-cena');
    act(() => irPara(150)); expect(video.currentTime).toBeCloseTo(150); await passar(); ['viagem-atras', 'viagem-pausa', 'viagem-som', 'viagem-lista', 'viagem-sair', 'viagem-barra'].forEach((id) => expect(por(id)).not.toBeNull());
    clicar(por('viagem-sair')); expect(por('viagem-filme')).toBeNull(); expect(cenaParada()).toBe(false); expect(loja().viagem).toBe('convite');
  });
  test('no filme, Qualidade chama o 3D: as peças dele só vêm agora, e o tempo espera por elas', async () => {
    maquinaFraca.mockReturnValue(true); await montar('/', false); calar(); clicar(por('embarcar-com-som')); act(() => irPara(100)); clicar(por('viagem-qualidade'));
    expect(loja().navePedida).toBe(true); expect(por('viagem-filme')).toBeNull(); await passar(120); expect(decorrido()).toBeCloseTo(100, 0); expect(por('viagem-veu')).not.toBeNull();
    act(() => useSolarSystemStore.setState({ navePronta: true })); await passar(120); expect(decorrido()).toBeGreaterThan(100); expect(por('viagem-area')).not.toBeNull();
  });
  test('sem o arquivo no ar, a máquina fraca vê em 3D, sem aviso nenhum e sem o botão da qualidade', async () => {
    filmeNoAr = false; maquinaFraca.mockReturnValue(true); await embarcar(); await passar();
    expect(por('viagem-filme')).toBeNull(); expect(por('viagem-area')).not.toBeNull(); expect(por('viagem-qualidade')).toBeNull(); expect(toast.error).not.toHaveBeenCalled();
  });
  test('o vídeo que para de abrir no meio: segue o 3D, sem aviso', async () => {
    maquinaFraca.mockReturnValue(true); await embarcar(); doVideo('error'); await passar(); expect(por('viagem-filme')).toBeNull(); expect(por('viagem-area')).not.toBeNull(); expect(toast.error).not.toHaveBeenCalled();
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
  test('sem WebGL: havendo filme, a abertura vem com o título na página, e a viagem acaba na tela do fim', async () => {
    await montar('/', false); act(() => useSolarSystemStore.setState({ viagem: 'livre', sem3D: true })); expect(loja().soFilme).toBe(true); expect(casa.querySelector('.jornada-titulo').textContent).toBe('Academia Grupo B4'); expect(por('mundo-Mars')).toBeNull();
    calar(); clicar(por('embarcar-com-som')); expect(por('viagem-filme')).not.toBeNull(); expect(por('viagem-qualidade')).toBeNull();
    act(() => irPara(HISTORIA.duracao)); Object.defineProperty(por('viagem-filme'), 'paused', { value: true }); await passar(200); expect(loja().viagem).toBe('livre'); expect(por('viagem-cursos')).not.toBeNull(); expect(por('viagem-filme')).toBeNull();
  });
  test('sem WebGL e sem filme, fica o aviso da cena', async () => {
    filmeNoAr = false; await montar(); act(() => useSolarSystemStore.setState({ viagem: 'livre', sem3D: true })); expect(por('viagem-convite')).toBeNull(); expect(por('viagem-filme')).toBeNull(); expect(loja().soFilme).toBeFalsy();
  });
  test('a placa de vídeo parou no meio da viagem: o filme segue do mesmo segundo', async () => {
    await embarcar(); naHistoria(200); await passar(); await act(async () => useSolarSystemStore.setState({ viagem: 'livre', sem3D: true }));
    expect(loja().viagem).toBe('voando'); expect(por('viagem-voo')).not.toBeNull(); expect(por('viagem-filme').currentTime).toBeCloseTo(200, 0);
  });
});
