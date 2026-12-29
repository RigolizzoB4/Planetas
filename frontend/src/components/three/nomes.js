// Os nomes dos corpos na exploração: letra da página, nítida em qualquer placa, por cima da cena. De longe, os mundos têm um tamanho fixo, que se lê; lua e satélite só ganham nome de perto.
// Nenhum nome cai em cima de outro, nem do disco de um corpo, nem fica cortado na beira; e, com a ficha aberta, fica só o dela
import * as THREE from 'three';
import { NOME_PT, textoDoRotulo } from '../../lib/rotulos';
import { findBySceneKey } from '../../store/solarSystemStore';

const MENOR = 15, MAIOR = 24, DA_LUA = 17, SOME = 11; // a letra, em pontos da tela: a de um mundo, de longe e de perto; a maior de uma lua; e abaixo de quanto o nome dela não aparece
const NATURAL = 0.22, DISCO = 60, BEIRA = 6; // a letra, em unidades da cena; o raio, em pontos, a partir do qual um corpo não deixa nome nenhum cair nele; e a folga até a beira da tela
const { clamp } = THREE.MathUtils, v = new THREE.Vector3(), tela = new THREE.Vector2();
const bate = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const aVista = (no) => { for (let p = no.parent; p; p = p.parent) if (!p.visible) return false; return true; }; // no filme, a cena esconde corpos inteiros
const noDisco = (c, { x, y, raio }) => Math.hypot(clamp(x, c[0], c[2]) - x, clamp(y, c[1], c[3]) - y) < raio;

export function criarNomes(caixa) {
  const itens = [], camada = document.createElement('ul'); // e não div: public/index.html pinta de preto todo div da cena
  camada.className = 'nomes'; camada.setAttribute('aria-hidden', 'true'); caixa.append(camada); // quem não vê a cena tem a lista
  let acesos = false;
  const escrever = (item, nome, area) => {
    item.el.textContent = nome; if (area) item.el.append(Object.assign(document.createElement('small'), { textContent: area }));
    item.medida = null;
  };
  // Quanto o nome mede, em letras dele: uma conta só por texto
  const medir = (item) => { item.el.style.fontSize = '20px'; item.letra = 20; item.medida = [item.el.offsetWidth / 20, item.el.offsetHeight / 20]; return item.medida; };
  return {
    // Devolve o que se prende ao corpo. raio: o dele, na cena: o nome fica logo acima. chave: a da ficha, que dá o texto; sem ela, vale o nome em português. mundo: é uma parada da jornada
    criar(texto, { raio, chave, mundo = false }) {
      const no = new THREE.Object3D(), el = document.createElement('li'), item = { no, el, raio, mundo, chave, forca: 0 };
      no.visible = false;
      escrever(item, NOME_PT[texto] || texto); camada.append(el); itens.push(item);
      return no;
    },
    disco(no, raio) { itens.push({ no, raio }); }, // um corpo sem nome (o Sol, que já traz a marca)
    escrever(objects) { itens.forEach((item) => { if (item.chave) { const { texto, sub } = textoDoRotulo({ chave: item.chave }, findBySceneKey(objects, item.chave)); escrever(item, texto, sub); } }); },
    // Depois do desenho, com as posições deste quadro. quanto: de 0 a 1, o quanto os nomes aparecem; so: o corpo da ficha aberta; esquerda: o que a lista cobre; escala: no filme, visto de mais longe, os nomes dos mundos são maiores
    arrumar(renderer, camera, { quanto, so = null, esquerda = 0, delta, escala = 1 }) {
      if (!quanto && !acesos) return;
      const { x: largura, y: altura } = renderer.getSize(tela), caixas = [], passo = 1 - Math.exp(-delta * 9);
      const vistos = itens.filter(({ no }) => aVista(no)).map((item) => {
        v.setFromMatrixPosition(item.no.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
        const longe = -v.z, pontos = (camera.projectionMatrix.elements[5] * altura) / 2 / longe; // quantos da tela cabem numa unidade, àquela distância
        v.applyMatrix4(camera.projectionMatrix);
        return { item, longe, letra: Math.round(clamp(NATURAL * pontos, item.mundo ? MENOR * escala : 0, item.mundo ? MAIOR * escala : DA_LUA)), x: (v.x / 2 + 0.5) * largura, y: (0.5 - v.y / 2) * altura, raio: item.raio * pontos };
      }).filter(({ longe }) => longe > camera.near).sort((a, b) => (b.item.no.parent === so) - (a.item.no.parent === so) || Boolean(b.item.mundo) - Boolean(a.item.mundo) || a.longe - b.longe);
      acesos = false;
      itens.forEach(({ no, el }) => { if (el) no.visible = false; });
      vistos.forEach((visto) => {
        const { item, longe, letra, x, y, raio } = visto, { no, el } = item;
        if (!el) return;
        const [l, a] = item.medida || medir(item), pe = y - raio * 1.05 - 3, onde = [x - (l * letra) / 2, pe - a * letra, x + (l * letra) / 2, pe]; // acima do disco na tela, de onde quer que se olhe
        const tapado = () => vistos.some((d) => d.item !== item && d.raio > DISCO && (noDisco(onde, d) || (d.longe < longe && Math.hypot(d.x - x, d.y - y) < d.raio)));
        const cabe = (so ? no.parent === so : letra >= SOME && !tapado()) && onde[0] > esquerda + BEIRA && onde[2] < largura - BEIRA && onde[1] > BEIRA && onde[3] < altura && !caixas.some((c) => bate(c, onde));
        if (cabe) caixas.push(onde);
        item.forca += ((cabe ? quanto : 0) - item.forca) * passo; if (item.forca < 0.02) item.forca = 0;
        no.visible = item.forca > 0; if (!no.visible) return;
        acesos = true;
        if (item.letra !== letra) { item.letra = letra; el.style.fontSize = `${letra}px`; }
        el.style.transform = `translate(${x.toFixed(1)}px, ${pe.toFixed(1)}px) translate(-50%, -100%)`;
      });
      itens.forEach((item) => { if (!item.el) return; if (!item.no.visible) item.forca = 0; item.el.style.opacity = item.forca; });
    },
    descartar() { camada.remove(); }
  };
}
