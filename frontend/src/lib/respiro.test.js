import { criarFolego } from './respiro';

test('o fôlego só devolve a página ao navegador depois do tempo dado', async () => {
  const folego = criarFolego(20); let outraTarefa = false; setTimeout(() => { outraTarefa = true; }, 0);
  await folego(); expect(outraTarefa).toBe(false);
  const t = performance.now(); while (performance.now() - t < 25); // trabalho longo
  await folego(); expect(outraTarefa).toBe(true);
});
