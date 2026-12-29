import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import InfoPopup from './InfoPopup';
import { assistirLicao } from './Viagem';
import { useSolarSystemStore } from '../../store/solarSystemStore';

// A lição é da viagem (viagem/capitulos.js e ui/Viagem.jsx): aqui interessa só a ligação com a ficha
jest.mock('../three/viagem/capitulos', () => ({
  EPISODIOS: [{ id: 'Mars', corpo: 'Mars', nome: 'Marte', titulo: 'A ligação e os golpes', duracao: 166 }],
  HISTORIA: { id: 'historia', duracao: 376 },
  emMinutos: (s) => `${Math.round(s / 60)} min`,
  chamadaDaLicao: ({ nome }) => `Lição de ${nome}: a ligação e os golpes · 2:46`,
  semSobra: (texto) => texto
}));
jest.mock('./Viagem', () => ({ assistirLicao: jest.fn() }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let caixa, raiz;
beforeEach(() => { caixa = document.body.appendChild(document.createElement('div')); raiz = createRoot(caixa); act(() => raiz.render(<InfoPopup />)); });
afterEach(() => { act(() => raiz.unmount()); caixa.remove(); useSolarSystemStore.setState(useSolarSystemStore.getInitialState(), true); });
const abrir = (sceneKey) => act(() => useSolarSystemStore.getState().setSelectedObject({ id: sceneKey, sceneKey, name: sceneKey, type: 'planet', customFields: { moduleName: 'Área' } }));
const botao = () => caixa.querySelector('[data-testid="ver-licao"]'), ficha = () => caixa.querySelector('[data-ficha]');

test('o planeta que tem lição oferece a dele, com o tempo, e o clique a começa', () => {
  abrir('Mars');
  expect(botao().textContent).toBe('Lição de Marte: a ligação e os golpes 2:46');
  act(() => botao().click());
  expect(assistirLicao).toHaveBeenCalledWith('Mars');
});

test('a ficha da nave oferece o filme inteiro', () => {
  abrir('Aurora 7');
  expect(botao().textContent).toBe('Assistir ao filme 6 min');
  act(() => botao().click());
  expect(assistirLicao).toHaveBeenCalledWith('historia');
});

test('planeta sem lição, ou aparelho sem 3D e sem o filme, não oferece nada', () => {
  abrir('Saturn'); expect(botao()).toBeNull();
  act(() => useSolarSystemStore.setState({ sem3D: true }));
  abrir('Mars'); expect(botao()).toBeNull();
  act(() => useSolarSystemStore.setState({ soFilme: true }));
  expect(botao()).not.toBeNull(); // sem 3D, a lição passa em vídeo
});

test('num mundo da jornada a ficha veste a cor dele e não repete o que está em volta: nem o planeta no título, nem a foto', () => {
  const marte = { id: 'marte', sceneKey: 'Mars', name: 'Marte', type: 'planet', description: 'O planeta vermelho.', customFields: { moduleName: 'Checagem', ferramenta: 'Contatos de Sacados', papel: 'Liga para o comprador.' } };
  act(() => { useSolarSystemStore.setState({ viagem: 'jornada' }); useSolarSystemStore.getState().setSelectedObject(marte); });
  expect(ficha().getAttribute('aria-label')).toBe('Marte · Checagem');
  expect(ficha().textContent).toBe('ChecagemO planeta vermelho.Liga para o comprador.Lição de Marte: a ligação e os golpes 2:46FerramentaContatos de Sacados');
  expect(ficha().querySelector('img')).toBeNull();
  expect([ficha().className, ficha().style.getPropertyValue('--papel')]).toEqual(['ficha do-mundo', 'rgb(233,194,176)']);
  act(() => useSolarSystemStore.setState({ viagem: 'livre' }));
  expect([ficha().className, ficha().style.getPropertyValue('--papel')]).toEqual(['ficha', '']); // na exploração ela é escura, como tudo ali
  expect(ficha().textContent).toContain('O planeta vermelho.');
});

test('a ficha diz, embaixo do nome, o que o corpo é, e traz as curiosidades dele', () => {
  const mostrar = (corpo) => { act(() => useSolarSystemStore.getState().setSelectedObject({ id: corpo.sceneKey, type: 'satellite', ...corpo })); return ficha().textContent; };
  expect(mostrar({ sceneKey: 'Charon', name: 'Caronte', description: 'Lua de Plutão.', customFields: { curiosidades: ['Mostra sempre a mesma face.', 'Foi descoberta em 1978.'] } })).toBe('CaronteLua de Plutão.CuriosidadesMostra sempre a mesma face.Foi descoberta em 1978.');
  expect([...ficha().querySelectorAll('[data-testid=curiosidades] li')].map((li) => li.textContent)).toEqual(['Mostra sempre a mesma face.', 'Foi descoberta em 1978.']);
  expect(mostrar({ sceneKey: 'Io', name: 'Io', description: 'Lua de Júpiter.', customFields: { curiosidades: 'texto solto' } })).toBe('IoLua de Júpiter.'); // o arquivo de dados é editado à mão
});
