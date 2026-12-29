// Uma peça custa caro na primeira vez em que aparece: a placa monta o programa dela e recebe a geometria e as fotos. A exploração mostrava centenas no mesmo quadro, e um PC fraco parava
// por meio segundo. Aqui isso é feito antes e aos poucos, sem ninguém ver
import * as THREE from 'three';

// Camada de desenho em que só as luzes estão. Uma câmera que a olha não desenha nada, e a conta das luzes não muda: com outra conta, o three confere de novo material por material
export const SO_AS_LUZES = 31, marcarLuzes = (scene) => scene.traverse((no) => { if (no.isLight) no.layers.enable(SO_AS_LUZES); });
const GRUPO = 6, FATIA = 4; // peças por desenho; e milésimos de segundo por quadro
export const quadro = () => new Promise((f) => { requestAnimationFrame(f); });
const espera = (ms) => new Promise((f) => { setTimeout(f, ms); }), dosMateriais = (no) => [].concat(no.material);

// Os programas que o `compile` do three pediu: quem os monta é a placa, por fora. No lugar do `compileAsync`, que espera para sempre (e lança "reading 'isReady'") se um material some
// no meio. Com prazo: o de um material jogado fora não fica pronto nunca, e quem chamou segue sem ele; o que faltar se monta no primeiro desenho
export async function programasProntos(renderer, { prazo = 4000, acabou = () => false } = {}) {
  const fim = performance.now() + prazo;
  while (performance.now() < fim && !acabou() && renderer.info.programs.some((p) => !p.isReady())) await espera(30);
}

// alvoDaCena(): onde a cena é desenhada, porque o programa depende disso. acabou(): a cena foi desmontada, ou quem ia ver já está vendo
export function criarEnsaio(renderer, scene, camera, alvoDaCena) {
  const emFatias = async (lista, fazer, acabou) => {
    let desde = performance.now();
    for (const x of lista) { if (acabou()) return; fazer(x); if (performance.now() - desde > FATIA) { await quadro(); desde = performance.now(); } }
  };
  const naCena = (alvo, fazer) => { const antes = renderer.getRenderTarget(); renderer.setRenderTarget(alvo); fazer(); renderer.setRenderTarget(antes); };
  // Os programas, montados por fora da linha principal. A peça vai sem os filhos: a luz presa a uma nave, contada duas vezes, daria outro programa
  const programas = async (pecas, acabou) => {
    const umaPorMaterial = [...new Map(pecas.map((no) => [no.material, no])).values()];
    await emFatias(umaPorMaterial, (no) => naCena(alvoDaCena(), () => renderer.compile(Object.create(no, { children: { value: [] } }), camera, scene)), acabou);
    await programasProntos(renderer, { acabou });
  };
  return {
    programas,
    // A exploração inteira, com a abertura ainda na tela: cada peça é desenhada uma vez, num alvo de um ponto. daImagem: os materiais de tela cheia que só ela usa; porCima: os que ela veste numa peça
    async explorar(acabou, { daImagem = [], porCima = [] } = {}) {
      const ponto = new THREE.WebGLRenderTarget(1, 1), olho = new THREE.PerspectiveCamera().copy(camera, false), pecas = [], grupos = [], comEle = (m) => new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
      olho.layers.set(SO_AS_LUZES); marcarLuzes(scene);
      scene.traverse((no) => { if (no.material && (no.userData.isOrbit || dosMateriais(no).some((m) => m.visible))) pecas.push(no); });
      await emFatias(daImagem, (m) => naCena(alvoDaCena(), () => renderer.compile(comEle(m), camera)), acabou);
      await programas([...pecas, ...porCima.map(comEle)], acabou);
      const folha = comEle(null), reta = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); // o primeiro desenho de cada programa também custa: é nele que a placa o traduz para si
      await emFatias(daImagem, (m) => { folha.material = m; naCena(ponto, () => renderer.render(folha, reta)); }, acabou);
      while (pecas.length) grupos.push(pecas.splice(0, GRUPO));
      await emFatias(grupos, (grupo) => {
        const volta = [], trocar = (x, campo, valor) => { const antes = x[campo]; x[campo] = valor; volta.unshift(() => { x[campo] = antes; }); };
        grupo.filter((no) => !no.userData.espera).forEach((no) => { // com o corpo de verdade a caminho, quem o apresenta é ./corpos3d
          no.layers.enable(SO_AS_LUZES); trocar(no, 'frustumCulled', false); dosMateriais(no).forEach((m) => trocar(m, 'visible', true));
          for (let p = no; p; p = p.parent) trocar(p, 'visible', true);
        });
        naCena(ponto, () => renderer.render(scene, olho));
        grupo.forEach((no) => no.layers.disable(SO_AS_LUZES)); volta.forEach((f) => f());
      }, acabou);
      ponto.dispose();
    }
  };
}
