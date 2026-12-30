import { create } from 'zustand';
import { telaPequena, semAnimacao } from '../lib/tela';
import { rolagem, ABERTURA } from '../lib/rolagem';

export const API_URL = process.env.REACT_APP_BACKEND_URL || '';

// A cena conhece cada corpo pelo nome original, que o backend guarda em sceneKey.
// Registro sem sceneKey (backend antigo, ou nunca renomeado antes de a chave existir) vale pelo nome.
export const findBySceneKey = (objects, key) =>
  objects.find((o) => o.sceneKey === key)
  || objects.find((o) => !o.sceneKey && o.name === key);

// Sem backend, os corpos vêm deste arquivo do próprio site. É nele que se troca nome, descrição e módulo.
export const DADOS_URL = `${process.env.PUBLIC_URL || ''}/dados/corpos.json`;

const lerArquivoDeDados = async () => {
  const response = await fetch(DADOS_URL);
  if (!response.ok) throw new Error(`${DADOS_URL} respondeu ${response.status}`);
  const { corpos, esteira, apoio, academia } = (await response.json()) || {}, validas = (lista) => (Array.isArray(lista) ? lista.filter((etapa) => etapa && typeof etapa.id === 'string') : []);
  if (!Array.isArray(corpos)) throw new Error(`${DADOS_URL} não traz a lista "corpos"`);
  // A esteira é opcional: sem ela o painel das etapas não aparece. As áreas de apoio entram depois das etapas, marcadas
  return { objects: corpos, esteira: [...validas(esteira), ...validas(apoio).map((area) => ({ ...area, apoio: true }))], academia: academia || null };
};

const ondeParou = () => (rolagem.r.para === ABERTURA ? 'convite' : 'jornada'); // o mundo da jornada em que a pessoa estava

export const useSolarSystemStore = create((set, get) => ({
  // Scene objects
  objects: [],
  selectedObject: null,
  hoveredObject: null,
  
  // Scene manifest
  sceneManifest: null,
  
  // Time controls
  timeSpeed: 1.0,
  isPaused: semAnimacao(), // quem pediu menos movimento começa com os planetas parados
  
  // View mode
  viewMode: '3D', // '2D' or '3D'
  showOrbits: true,
  showLabels: true,
  showCrossSectionSun: true,
  
  // Camera
  cameraPreset: 'Overview',
  // Muda a cada clique: reaplicar o preset já destacado também move a câmera
  cameraPresetRequest: 0,
  // Corpo que a lista pediu para a câmera ir buscar: { chave, n }. O n muda a cada clique, mesmo no mesmo item
  focoPedido: null,

  // UI state
  sidebarOpen: !telaPequena(), // no celular a lista começa fechada: aberta, ela cobre a cena
  infoPopupOpen: false,
  isLoading: true,
  error: null,
  /** true quando a API configurada não respondeu e a tela mostra o arquivo de dados no lugar */
  useOfflineFallback: false,
  /** true quando os dados vieram do arquivo do site: não há backend onde gravar, a ficha não oferece edição */
  somenteLeitura: false,
  /** true after Three.js renders its first frame */
  sceneReady: false,
  
  // Search
  searchQuery: '',

  // Esteira de crédito: as etapas (G0 a G14) vêm do arquivo de dados; a etapa escolhida filtra a lista
  esteira: [],
  academia: null, // { link } do portal dos cursos
  gateAtivo: null,
  setGateAtivo: (id) => set((state) => ({ gateAtivo: state.gateAtivo === id ? null : id })),

  // 'convite' (a abertura), 'jornada' (de mundo em mundo; lib/rolagem.js diz em qual), 'voando' (o filme ou uma lição) ou 'livre' (a exploração)
  viagem: 'convite',
  antesDoVoo: 'livre', // de onde se pediu o filme: é para lá que se volta
  noSite: false, // nos últimos segundos do filme a câmera já parou na vista da exploração, e a página aparece em volta dela
  navePedida: false, // as peças do filme ao vivo, que pesam mais que o resto do site, só chegam quando alguém o pede
  navePronta: false, // as peças estão na cena, e o primeiro quadro desta partida já foi arrumado atrás do véu
  sem3D: false,
  som: null, // o que a pessoa pediu, na jornada ou na exploração: true, com som; false, sem; null, ninguém mexeu
  pedirNave: () => set({ navePedida: true, navePronta: false }), // a cada partida
  comecarViagem: () => set(({ viagem, antesDoVoo }) => ({ viagem: 'voando', antesDoVoo: viagem === 'voando' ? antesDoVoo : viagem, viewMode: '3D', cameraPreset: 'Overview', selectedObject: null, infoPopupOpen: false })),
  voltarDaViagem: () => set(({ antesDoVoo }) => ({ viagem: antesDoVoo === 'livre' ? 'livre' : ondeParou() })), // ao mesmo mundo
  // Para a exploração. Ao desembarcar, a lista fica fechada: aberta, ela empurraria a cena bem na hora de assumir o comando
  terminarViagem: () => set((state) => ({ viagem: 'livre', sidebarOpen: state.viagem === 'voando' ? false : state.sidebarOpen })),
  convidarParaViagem: () => set({ viagem: ondeParou(), selectedObject: null, infoPopupOpen: false }),

  // Actions
  setObjects: (objects) => set({ objects }),
  
  setSelectedObject: (object) => set({ 
    selectedObject: object,
    infoPopupOpen: object !== null 
  }),
  
  // Clique na lista: abre a ficha e manda a câmera até o corpo
  focarObjeto: (object) => set((state) => ({
    selectedObject: object,
    infoPopupOpen: true,
    focoPedido: { chave: object.sceneKey || object.name, n: (state.focoPedido?.n || 0) + 1 }
  })),

  setHoveredObject: (object) => set({ hoveredObject: object }),
  
  setTimeSpeed: (speed) => set({ timeSpeed: speed }),
  
  togglePause: () => set((state) => ({ isPaused: !state.isPaused })),
  
  setViewMode: (mode) => set({ viewMode: mode }),
  
  toggleOrbits: () => set((state) => ({ showOrbits: !state.showOrbits })),
  
  toggleLabels: () => set((state) => ({ showLabels: !state.showLabels })),
  
  toggleCrossSectionSun: () => set((state) => ({ 
    showCrossSectionSun: !state.showCrossSectionSun 
  })),
  
  setCameraPreset: (preset) => set((state) => ({
    cameraPreset: preset,
    cameraPresetRequest: state.cameraPresetRequest + 1
  })),
  
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  
  closeInfoPopup: () => set({ infoPopupOpen: false, selectedObject: null }),

  setSearchQuery: (query) => set({ searchQuery: query }),
  
  setLoading: (loading) => set({ isLoading: loading }),
  
  setError: (error) => set({ error }),
  
  setUseOfflineFallback: (value) => set({ useOfflineFallback: value }),
  setSceneReady: (ready) => set({ sceneReady: ready }),

  // API Actions
  fetchObjects: async () => {
    // A ficha aberta fecha: o registro dela pode ter vindo do arquivo e a nova lista vir da API, com outros ids
    // A etapa escolhida também solta: a esteira só existe no arquivo, e a nova lista pode vir da API
    // A cena é refeita: a nave volta a se preparar e uma viagem em andamento termina
    get().viagem === 'voando' && get().terminarViagem();
    set({ navePronta: false, isLoading: true, error: null, useOfflineFallback: false, selectedObject: null, infoPopupOpen: false, esteira: [], academia: null, gateAtivo: null });
    let apiFalhou = false;
    if (API_URL) {
      try {
        const response = await fetch(`${API_URL}/api/objects`);
        if (!response.ok) throw new Error('Failed to fetch objects');
        set({ objects: await response.json(), isLoading: false, somenteLeitura: false });
        return;
      } catch (error) {
        console.warn('API indisponível, usando o arquivo de dados:', error.message);
        apiFalhou = true;
      }
    }
    // Sem backend, ou com a API fora do ar (aí com o aviso na tela): os corpos vêm do arquivo do site
    try {
      set({ ...(await lerArquivoDeDados()), isLoading: false, somenteLeitura: true, useOfflineFallback: apiFalhou });
    } catch (error) {
      console.error('Dados do sistema solar não carregaram:', error);
      set({ objects: [], isLoading: false, error: 'Não foi possível carregar os dados do sistema solar.' });
    }
  },

  // A cena salva (manifesto) só existe no backend
  fetchScene: async () => {
    if (!API_URL) return;
    try {
      const response = await fetch(`${API_URL}/api/scene`);
      if (!response.ok) throw new Error('Failed to fetch scene');
      const data = await response.json();
      set({ sceneManifest: data });
    } catch (error) {
      console.error('Error fetching scene:', error);
    }
  },
  
  updateObject: async (objectId, updates) => {
    const send = (method, body) => fetch(`${API_URL}/api/objects/${objectId}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    try {
      // PATCH grava só o que foi enviado. Um backend antigo não tem PATCH (405) e o PUT dele regrava o bloco
      // de metadados inteiro: para ele vai o bloco relido na hora (com o que outro editor já salvou) e a mudança por cima.
      let response = await send('PATCH', updates);
      if (response.status === 405) {
        let body = updates;
        if (updates.customFields) {
          const current = await fetch(`${API_URL}/api/objects/${objectId}`);
          if (!current.ok) throw new Error('Failed to read object');
          body = { ...updates, customFields: { ...(await current.json()).customFields, ...updates.customFields } };
        }
        response = await send('PUT', body);
      }
      if (!response.ok) throw new Error('Failed to update object');
      const updated = await response.json();
      
      set((state) => ({
        objects: state.objects.map(obj => 
          obj.id === objectId ? updated : obj
        ),
        selectedObject: state.selectedObject?.id === objectId ? updated : state.selectedObject
      }));
      
      return updated;
    } catch (error) {
      console.error('Error updating object:', error);
      throw error;
    }
  },
  
  saveScene: async () => {
    const { sceneManifest, timeSpeed, isPaused } = get();
    try {
      const response = await fetch(`${API_URL}/api/scene`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...sceneManifest,
          timeSettings: { speed: timeSpeed, paused: isPaused }
        })
      });
      if (!response.ok) throw new Error('Failed to save scene');
      return await response.json();
    } catch (error) {
      console.error('Error saving scene:', error);
      throw error;
    }
  },
  
  uploadImage: async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    
    try {
      const response = await fetch(`${API_URL}/api/upload`, {
        method: 'POST',
        body: formData
      });
      if (!response.ok) throw new Error('Failed to upload image');
      return await response.json();
    } catch (error) {
      console.error('Error uploading image:', error);
      throw error;
    }
  },
  
  // Filtered objects getter
  getFilteredObjects: () => {
    const { objects, searchQuery } = get();
    if (!searchQuery) return objects;
    
    const query = searchQuery.toLowerCase();
    return objects.filter(obj => 
      obj.name.toLowerCase().includes(query) ||
      obj.type.toLowerCase().includes(query) ||
      obj.description?.toLowerCase().includes(query) ||
      obj.customFields?.moduleName?.toLowerCase().includes(query)
    );
  }
}));
