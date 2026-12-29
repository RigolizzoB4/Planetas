// O navegador do teste não tem áudio: um contexto de mentira guarda os pedidos, e os arquivos existem ou não conforme o teste
let ambiente, tocadas, volumes, arquivos;
const no = () => new Proxy({ gain: null }, { get: (alvo, nome) => (nome === 'gain' || nome === 'frequency' || nome === 'Q' ? { value: 0, setTargetAtTime: (v) => volumes.push(v), setValueAtTime() {}, exponentialRampToValueAtTime() {} } : nome === 'connect' ? (x) => x : () => {}), set: () => true });
const montar = (quais) => {
  jest.resetModules(); arquivos = quais; tocadas = []; volumes = [];
  jest.doMock('./arquivo', () => ({ arquivo: (c) => c, existe: (c) => arquivos.includes(c) }));
  window.AudioContext = function Contexto() { return { sampleRate: 8000, currentTime: 0, destination: {}, createGain: no, createBiquadFilter: no, createOscillator: no, createBufferSource: no, createMediaElementSource: no, createBuffer: (_, n) => ({ getChannelData: () => new Float32Array(n) }), resume: jest.fn(), suspend: jest.fn() }; };
  window.Audio = function Som(url) { return Object.assign(document.createElement('audio'), { url, play: () => { tocadas.push(url); return Promise.resolve(); }, pause: () => tocadas.push(`para ${url}`) }); };
  ambiente = require('./ambiente');
};
afterEach(() => { delete window.AudioContext; jest.useRealTimers(); });

test('sem ligar, nada é criado nem tocado', () => {
  montar(['/viagem/jornada/trilha.m4a', '/viagem/jornada/mars.m4a']); ambiente.ligarAmbiente(false); ambiente.soprar(3); ambiente.lerParada('Mars'); expect(tocadas).toEqual([]);
});
test('ligado: a trilha, e por cima dela a voz da parada, com a trilha mais baixa; na passagem a voz para', () => {
  montar(['/viagem/jornada/trilha.m4a', '/viagem/jornada/mars.m4a', '/viagem/jornada/fim.m4a']); ambiente.ligarAmbiente(true, 6, 'Mars');
  expect(tocadas).toEqual(['/viagem/jornada/trilha.m4a', '/viagem/jornada/mars.m4a']); const sobAVoz = volumes.at(-1); volumes.length = 0;
  ambiente.soprar(7); expect(tocadas.at(-1)).toBe('para /viagem/jornada/mars.m4a'); expect(volumes[0]).toBeGreaterThan(sobAVoz * 2);
  ambiente.lerParada('Jupiter'); expect(tocadas).toHaveLength(3); // Júpiter não tem voz: fica a trilha
  ambiente.lerParada('Fim'); expect(tocadas.at(-1)).toBe('/viagem/jornada/fim.m4a'); expect(volumes.at(-1)).toBe(sobAVoz);
});
test('sem arquivo nenhum, um ambiente feito na hora; desligar cala tudo', () => {
  jest.useFakeTimers(); montar([]); ambiente.ligarAmbiente(true, 0, 'Abertura'); expect(tocadas).toEqual([]); expect(volumes.length).toBeGreaterThan(0);
  ambiente.ligarAmbiente(false); expect(volumes.at(-1)).toBe(0); jest.runAllTimers();
});
test('navegador sem áudio: nada quebra', () => { montar([]); delete window.AudioContext; expect(() => { ambiente.ligarAmbiente(true, 0, 'Sun'); ambiente.soprar(1); ambiente.lerParada('Sun'); }).not.toThrow(); });
