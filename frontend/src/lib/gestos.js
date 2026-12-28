// Girar e aproximar sem arrastar nem pinçar: os botões (ControlsPanel) e as teclas (App) mandam o gesto, e a cena, que se inscreve
// aqui, move a câmera. girar e subir vão em radianos; zoom multiplica a distância.
let naCena = null;
export const aoGesto = (mover) => { naCena = mover; return () => { naCena = null; }; };
export const fazerGesto = (gesto) => naCena?.(gesto);

const PASSO = Math.PI / 12, PERTO = 0.72;
export const GESTOS = {
  esquerda: { girar: -PASSO }, direita: { girar: PASSO }, cima: { subir: -PASSO }, baixo: { subir: PASSO }, perto: { zoom: PERTO }, longe: { zoom: 1 / PERTO }
};
export const GESTO_DA_TECLA = {
  ArrowLeft: GESTOS.esquerda, ArrowRight: GESTOS.direita, ArrowUp: GESTOS.cima, ArrowDown: GESTOS.baixo, '+': GESTOS.perto, '=': GESTOS.perto, '-': GESTOS.longe
};
