// Trabalho longo em fatias: num PC fraco, preparar o filme de uma vez só deixava a página parada por segundos.

// Só depois de a página mostrar o que acabou de mudar
export const depoisDePintar = (fazer) => { requestAnimationFrame(() => { setTimeout(fazer, 0); }); };

// Chamado de vez em quando no meio do trabalho: passados tantos milissegundos, devolve a página ao navegador e continua logo em seguida
export const criarFolego = (ms = 30) => {
  let desde = performance.now();
  return async () => {
    if (performance.now() - desde < ms) return;
    await new Promise((f) => { setTimeout(f, 0); });
    desde = performance.now();
  };
};
