import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { useSolarSystemStore } from './store/solarSystemStore';

// A cena 3D precisa de WebGL e o toast de matchMedia, que o jsdom nao tem;
// aqui so interessa a casca da interface.
jest.mock('./components/three/SolarSystemPhotorealistic', () => () => null);
jest.mock('./components/ui/sonner', () => ({ Toaster: () => null }));

// Sem @testing-library: avisa o React de que os testes usam act().
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const estadoInicial = useSolarSystemStore.getInitialState();
let container;
let root;

beforeEach(async () => {
  // Sem backend: a API responde vazio e o app segue com a lista vazia.
  global.fetch = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve([]) }));
  container = document.body.appendChild(document.createElement('div'));
  root = createRoot(container);
  await act(async () => root.render(<App />));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  useSolarSystemStore.setState(estadoInicial, true);
});

const porTestId = (id) => container.querySelector(`[data-testid="${id}"]`);
const clicar = (elemento) => act(() => elemento.dispatchEvent(new MouseEvent('click', { bubbles: true })));

describe('main', () => {
  test('reserva o espaco da barra lateral aberta e ocupa tudo quando ela fecha', () => {
    const main = container.querySelector('main');
    expect(main.className).toBe('absolute inset-0 transition-all duration-300 pt-14 pl-72');

    clicar(porTestId('sidebar-toggle'));
    expect(main.className).toBe('absolute inset-0 transition-all duration-300 pt-14 pl-0');
  });
});

describe('ControlsPanel', () => {
  const presets = () => [...container.querySelectorAll('[data-testid^="preset-"]')];

  test('mostra os 6 presets de camera, nesta ordem, cada um com o seu icone', () => {
    expect(presets().map((botao) => [botao.dataset.testid, botao.querySelector('svg').classList[1]])).toEqual([
      ['preset-overview', 'lucide-globe'],
      ['preset-sun-focus', 'lucide-sun'],
      ['preset-earth-focus', 'lucide-target'],
      ['preset-satellite-ring', 'lucide-orbit'],
      ['preset-top-view', 'lucide-scan-eye'],
      ['preset-olho-de-deus', 'lucide-eye'],
    ]);
  });

  test('clicar num preset muda a camera e destaca so ele', () => {
    const ativos = () => presets().filter((botao) => botao.className.includes('bg-[#F3AE3E]')).map((botao) => botao.dataset.testid);
    expect(ativos()).toEqual(['preset-overview']);

    clicar(porTestId('preset-top-view'));
    expect(useSolarSystemStore.getState().cameraPreset).toBe('Top View');
    expect(ativos()).toEqual(['preset-top-view']);
  });
});

describe('AuroraPanel', () => {
  test('abre pelo estado auroraPanelOpen e fecha pelo botao', () => {
    expect(porTestId('aurora-panel')).toBeNull();

    act(() => useSolarSystemStore.getState().setAuroraPanelOpen(true));
    expect(porTestId('aurora-panel').textContent).toContain('Aurora 7');

    clicar(porTestId('aurora-panel-close-button'));
    expect(porTestId('aurora-panel')).toBeNull();
    expect(useSolarSystemStore.getState().auroraPanelOpen).toBe(false);
  });
});
