import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import Jornada from './Jornada';
import { useSolarSystemStore } from '../../store/solarSystemStore';
import { rolagem, ABERTURA, FIM } from '../../lib/rolagem';
import { letraEm, peDe, ceuEm, contraste } from '../../lib/letra';
import { MUNDOS } from '../three/mundos';
import { EPISODIOS, minutagem } from '../three/viagem/capitulos';
import textos from '../three/viagem/jornada.json';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const estadoInicial = useSolarSystemStore.getInitialState(), loja = () => useSolarSystemStore.getState(), pedidos = {};
let casa, raiz;
const fichas = textos.paradas.map(({ corpo, titulo }) => ({ id: corpo, sceneKey: corpo, name: titulo[0], customFields: {} }));
const montar = async (props = {}) => {
  ['aoSairDaAbertura', 'aoMudarSom', 'aoFilme', 'aoLicao', 'aoExplorar', 'aoVerCursos'].forEach((nome) => { pedidos[nome] = jest.fn(); });
  casa = document.body.appendChild(document.createElement('div')); raiz = createRoot(casa);
  act(() => useSolarSystemStore.setState({ objects: fichas, sceneReady: true }));
  await act(async () => raiz.render(<Jornada som={null} abertura={<p>entrada</p>} leitura={null} {...pedidos} {...props} />));
};
beforeEach(() => rolagem.pousar(ABERTURA));
afterEach(() => { act(() => raiz.unmount()); casa.remove(); useSolarSystemStore.setState(estadoInicial, true); });
const por = (id) => casa.querySelector(`[data-testid="${id}"]`), clicar = (e) => act(() => e.dispatchEvent(new MouseEvent('click', { bubbles: true })));
const tecla = (key, alvo = document.activeElement, extra = {}) => { act(() => { alvo.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra })); }); };
const roda = (deltaY, extra = {}) => { const e = new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true, ...extra }); act(() => { por('jornada').dispatchEvent(e); }); return e; };
const quadro = () => act(() => new Promise((f) => { setTimeout(f, 40); }));
const chegar = async () => { for (let n = 0; n < 40; n += 1) rolagem.andar(0.05); await quadro(); }; // quem anda com a passagem é a cena
const onde = () => por('jornada').dataset.mundo;

test('a roda leva de mundo em mundo; o estado da loja acompanha, e no primeiro mundo volta à abertura', async () => {
  await montar(); expect(casa.textContent).toContain('entrada'); expect(por('jornada-dica').textContent).toBe('Role para começar');
  expect(roda(100).defaultPrevented).toBe(true); await quadro(); expect(loja().viagem).toBe('jornada'); await chegar();
  expect(onde()).toBe('Sun'); expect(por('jornada-texto').textContent).toContain('Tudo gira em torno dele.'); expect(por('jornada-dica')).toBeNull();
  roda(-100); await quadro(); await chegar(); expect(onde()).toBe('Abertura'); expect(loja().viagem).toBe('convite');
});
test('a cauda do touchpad não vale por um segundo empurrão', async () => {
  await montar(); [30, 40, 38, 30, 22].forEach((d) => roda(d)); expect(rolagem.r).toMatchObject({ para: 0, indo: true });
  await chegar(); [14, 9, 5, 3].forEach((d) => roda(d)); await quadro(); expect(rolagem.r.indo).toBe(false); expect(onde()).toBe('Sun');
});
test('setas, PageDown, espaço, Home e End andam; num botão, o espaço aperta o botão', async () => {
  await montar(); tecla('ArrowDown'); await chegar(); expect(onde()).toBe('Sun'); tecla(' '); await chegar(); expect(onde()).toBe('Mercury'); tecla('PageDown'); await chegar(); expect(onde()).toBe('Moon');
  tecla(' ', document.activeElement, { shiftKey: true }); await chegar(); expect(onde()).toBe('Mercury');
  tecla(' ', por('jornada-ficha')); await chegar(); expect(onde()).toBe('Mercury');
  tecla('End'); await chegar(); expect(onde()).toBe('Fim'); tecla('Home'); await chegar(); expect(onde()).toBe('Abertura');
});
test('o índice vai direto, e só o atual é marcado', async () => {
  await montar(); clicar(por('mundo-Neptune')); await chegar(); expect(onde()).toBe('Neptune');
  expect([...casa.querySelectorAll('.jornada-indice [aria-current]')].map((b) => b.dataset.testid)).toEqual(['mundo-Neptune']); expect(casa.querySelector('[role=status]').textContent).toBe('Mundo 10 de 12: NETUNO');
});
test('cada mundo diz a área, a frase e o texto; a lição só aparece onde existe', async () => {
  await montar();
  for (let n = 0; n < textos.paradas.length; n += 1) {
    const { corpo, area, frase, texto } = textos.paradas[n], licao = EPISODIOS.find((e) => e.corpo === corpo);
    act(() => rolagem.pousar(n)); await quadro(); const lido = por('jornada-texto').textContent.replaceAll('\u00a0', ' '); // a palavra curta vai colada à seguinte
    [area, frase, texto].forEach((t) => expect(lido).toContain(t)); expect(por('jornada-licao')?.textContent).toBe(licao && `Assistir à lição · ${minutagem(licao.duracao)}`);
  }
  act(() => rolagem.pousar(5)); await quadro(); clicar(por('jornada-licao')); expect(pedidos.aoLicao).toHaveBeenCalledWith('Mars');
});
test('a ficha abre por cima, sem tirar ninguém do mundo; seguir viagem a fecha', async () => {
  await montar(); act(() => rolagem.pousar(5)); await quadro(); clicar(por('jornada-ficha'));
  expect(loja()).toMatchObject({ infoPopupOpen: true, selectedObject: fichas[5], focoPedido: null }); tecla('ArrowDown'); expect(rolagem.r.indo).toBe(false); // com a ficha aberta, as setas são dela
  roda(100); await quadro(); expect(loja().infoPopupOpen).toBe(false); await chegar(); expect(onde()).toBe('Jupiter');
});
test('o fim oferece os cursos e a exploração', async () => {
  await montar(); act(() => rolagem.pousar(FIM)); await quadro(); expect(por('jornada-texto').textContent).toContain('É verdadeira?');
  clicar(por('jornada-cursos')); expect(pedidos.aoVerCursos).toHaveBeenCalled(); clicar(por('jornada-explorar')); expect(pedidos.aoExplorar).toHaveBeenCalled(); expect(rolagem.passo(1)).toBe(false);
});
test('o dedo decide: puxou pouco, volta; puxou bem, segue', async () => {
  await montar(); const caixa = por('jornada'), dedo = (tipo, clientY, timeStamp) => act(() => { const e = new MouseEvent(tipo, { bubbles: true, clientX: 100, clientY }); Object.defineProperties(e, { pointerType: { value: 'touch' }, pointerId: { value: 1 }, timeStamp: { value: timeStamp } }); caixa.dispatchEvent(e); });
  dedo('pointerdown', 600, 0); dedo('pointermove', 585, 500); dedo('pointerup', 585, 900); await chegar(); expect(onde()).toBe('Abertura');
  dedo('pointerdown', 600, 0); dedo('pointermove', 400, 300); dedo('pointerup', 400, 400); await chegar(); expect(onde()).toBe('Sun');
});
test('Esc fecha o menu e devolve o foco', async () => {
  await montar(); por('jornada-menu').focus(); clicar(por('jornada-menu')); expect(casa.querySelector('.jornada-menu')).not.toBeNull();
  tecla('Escape'); expect(casa.querySelector('.jornada-menu')).toBeNull(); expect(document.activeElement).toBe(por('jornada-menu'));
});
test('a letra se lê em cada mundo: no alto, sobre o céu; no pé, sobre a parte mais clara e a mais escura das nuvens', () => {
  Object.entries(MUNDOS).forEach(([nome, mundo]) => {
    [0.94].forEach((y) => { const rgb = [1, 3, 5].map((n) => parseInt(letraEm(mundo, y).slice(n, n + 2), 16)); expect(`${nome} ${y} ${contraste(rgb, ceuEm(mundo, y)) >= 4.5}`).toBe(`${nome} ${y} true`); });
    peDe(mundo).piores.forEach((c) => expect(`${nome} pé ${c >= 4.5}`).toBe(`${nome} pé true`));
  });
});
