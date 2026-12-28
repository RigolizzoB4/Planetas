import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import InfoPopup from './InfoPopup';
import { assistirLicao } from './Viagem';
import { useSolarSystemStore } from '../../store/solarSystemStore';

// A lição é da viagem (viagem/capitulos.js e ui/Viagem.jsx): aqui interessa só a ligação com a ficha
jest.mock('../three/viagem/capitulos', () => ({
  EPISODIOS: [{ id: 'Mars', corpo: 'Mars', nome: 'Marte', titulo: 'A ligação e os golpes', duracao: 166 }],
  chamadaDaLicao: ({ nome }) => `Lição de ${nome}: a ligação e os golpes · 2:46`
}));
jest.mock('./Viagem', () => ({ assistirLicao: jest.fn() }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let caixa, raiz;
beforeEach(() => { caixa = document.body.appendChild(document.createElement('div')); raiz = createRoot(caixa); act(() => raiz.render(<InfoPopup />)); });
afterEach(() => { act(() => raiz.unmount()); caixa.remove(); useSolarSystemStore.setState(useSolarSystemStore.getInitialState(), true); });
const abrir = (sceneKey) => act(() => useSolarSystemStore.getState().setSelectedObject({ id: sceneKey, sceneKey, name: sceneKey, type: 'planet', customFields: { moduleName: 'Área' } }));
const botao = () => caixa.querySelector('[data-testid="ver-licao"]');

test('o planeta que tem lição oferece a dele, com o tempo, e o clique a começa', () => {
  abrir('Mars');
  expect(botao().textContent).toBe('Lição de Marte: a ligação e os golpes · 2:46');
  act(() => botao().click());
  expect(assistirLicao).toHaveBeenCalledWith('Mars');
});

test('planeta sem lição, ou aparelho sem 3D e sem o filme, não oferece nada', () => {
  abrir('Saturn'); expect(botao()).toBeNull();
  act(() => useSolarSystemStore.setState({ sem3D: true }));
  abrir('Mars'); expect(botao()).toBeNull();
  act(() => useSolarSystemStore.setState({ soFilme: true }));
  expect(botao()).not.toBeNull(); // sem 3D, a lição passa em vídeo
});
