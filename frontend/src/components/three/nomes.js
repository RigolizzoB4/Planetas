// Os nomes dos corpos: letra da página, nítida em qualquer placa, por cima da cena. O de um planeta, com a área embaixo, fica na tela enquanto o planeta estiver nela. O de uma lua ou de um
// satélite é menor, e só falta quando não há lugar. Cada nome procura o seu em volta do corpo (em cima, embaixo, dos lados) sem cair em outro, e todos servem de botão: a cena pergunta qual está sob o ponteiro (sob)
import * as THREE from 'three';
import { NOME_PT, textoDoRotulo } from '../../lib/rotulos';
import { findBySceneKey } from '../../store/solarSystemStore';

const PLANETA = [15, 24], LUA = [12, 14], COM_AREA = [13, 14], NATURAL = 0.22; // a letra, em pontos da tela, da menor à maior; e em unidades da cena, entre uma e outra
const GRANDE = 30, PERTO = 10, SOLTA = 90, BEIRA = 6, VAO = 5, LONGE = 120, DEDO = 12; // em pontos: o disco em que um nome só cai se não houver outro lugar; o raio a partir do qual uma lua mostra também a área; a órbita que, de tão longe, ainda não se separa do planeta: ali cabe só o nome dele; a folga até a beira; a que separa dois nomes na mesma linha; até onde o nome de uma lua desliza e o de um planeta se afasta; e meia altura do que o dedo acerta
const CANTOS = [[1, -1], [-1, -1], [1, 1], [-1, 1]], LUGARES = [[0, -1], [0, 1], [1, 0], [-1, 0], ...CANTOS, ...[1, 2].flatMap((mais) => [[0, -1], [0, 1], ...CANTOS].map((lugar) => [...lugar, mais]))]; // em volta do disco, na ordem em que se procura; o terceiro número afasta uma ou duas linhas
const { clamp } = THREE.MathUtils, v = new THREE.Vector3(), centro = new THREE.Vector3(), tela = new THREE.Vector2();
const bate = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const junto = (a, b) => ((Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * (Math.min(a[3], b[3]) - Math.max(a[1], b[1]))) / ((b[2] - b[0]) * (b[3] - b[1])); // que parte de b está embaixo de a
const aVista = (no) => { if (!no.parent) return false; for (let p = no.parent; p; p = p.parent) if (!p.visible) return false; return true; }; // no filme, a cena esconde corpos inteiros
const corpoDe = ({ de, no }) => de || no.parent;
const noDisco = (c, { x, y, r }) => Math.hypot(clamp(x, c[0], c[2]) - x, clamp(y, c[1], c[3]) - y) < r;
const tapa = (d, item) => d.longe < item.longe && d.r > item.r && Math.hypot(d.x - item.x, d.y - item.y) < d.r;

export function criarNomes(caixa) {
  const itens = [], camada = document.createElement('ul'); // e não div: public/index.html pinta de preto todo div da cena
  camada.className = 'nomes'; camada.setAttribute('aria-hidden', 'true'); caixa.append(camada); // quem não vê a cena tem a lista
  let acesos = false, espera = 0;
  const escrever = (item, nome, area) => {
    item.el.textContent = nome; if (area) item.el.append(Object.assign(document.createElement('small'), { textContent: area }));
    item.medida = null;
  };
  const escreverEm = (item, campo, valor) => { if (item[campo] !== valor) { item[campo] = valor; item.el.style[campo] = valor; } };
  // Quanto o nome mede, em letras dele: uma conta só por texto
  const medir = (item) => { item.el.style.fontSize = '20px'; item.letra = 20; item.medida = [item.el.offsetWidth / 20, item.el.offsetHeight / 20]; };
  // O planeta em volta do qual ele gira: é dele que uma lua precisa se separar na tela
  const donoDe = (item) => { for (let p = item.no.parent.parent; p; p = p.parent) { const dono = itens.find(({ no, chave }) => no.parent === p && chave !== 'Sun'); if (dono) return dono; } return null; };
  return {
    // Devolve o que se prende ao corpo. raio: o dele, na cena. chave: a da ficha, que dá o texto. mundo: é um planeta ou o Sol; parada: tem nome também no filme; natural: a lua em volta do planeta, só com o nome (a área é da que está no anel); de: o corpo, quando não é nele que se prende
    criar(texto, { raio, chave, mundo = false, parada = false, natural = false, de = null }) {
      const no = new THREE.Object3D(), el = document.createElement('li'), item = { no, el, raio, chave, mundo, parada, natural, de, forca: 0, lugar: LUGARES[0], falta: [0, 0] };
      escrever(item, NOME_PT[texto] || texto); camada.append(el); itens.push(item);
      return no;
    },
    escrever(objects) { itens.forEach((item) => { if (item.chave) { const { texto, sub } = textoDoRotulo({ chave: item.chave }, findBySceneKey(objects, item.chave)); escrever(item, texto, !item.natural && sub); } }); },
    // Depois do desenho, com as posições deste quadro. quanto: de 0 a 1, o quanto os nomes aparecem; menores: o mesmo, para os das luas e dos satélites; topo: até onde vão os botões de cima; ocupado: os retângulos da lista, da ficha e dos botões; escala: no filme, visto de mais longe, os nomes são maiores
    arrumar(renderer, camera, { quanto, menores = 1, filme = false, topo = 0, ocupado = [], delta, escala = 1 }) {
      if (!quanto && !acesos) return;
      const { x: largura, y: altura } = renderer.getSize(tela), passo = 1 - Math.exp(-delta * 9), [x0, y0, x1, y1] = [BEIRA, topo + BEIRA, largura - BEIRA, altura - BEIRA];
      const vistos = itens.filter((item) => {
        if (!aVista(item.no)) return false;
        v.setFromMatrixPosition(item.no.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
        item.longe = -v.z; item.pontos = (camera.projectionMatrix.elements[5] * altura) / 2 / item.longe; // quantos da tela cabem numa unidade, àquela distância
        v.applyMatrix4(camera.projectionMatrix);
        item.x = (v.x / 2 + 0.5) * largura; item.y = (0.5 - v.y / 2) * altura; item.r = item.raio * item.pontos;
        return item.longe > camera.near;
      });
      const comNome = vistos.filter((item) => {
        const { x, y, r, no, pontos } = item;
        item.maior = filme || item.mundo;
        if ((filme && !item.parada) || (!item.maior && !menores) || x + r < 0 || x - r > largura || y + r < 0 || y - r > altura || ocupado.some((c) => c[0] < x - r && x + r < c[2] && c[1] < y - r && y + r < c[3])) return false; // fora da tela, ou inteiro embaixo de um painel
        if (item.dono === undefined) item.dono = donoDe(item);
        item.atras = vistos.find((d) => tapa(d, item));
        return item.maior || (!item.atras && (!item.dono || v.setFromMatrixPosition(no.matrixWorld).distanceTo(centro.setFromMatrixPosition(item.dono.no.matrixWorld)) * pontos > SOLTA));
      }).sort((a, b) => b.maior - a.maior || a.longe - b.longe);
      comNome.forEach((item) => {
        const { el, maior, r, pontos } = item, perto = r > PERTO, jeito = maior ? '' : perto ? 'menor' : 'menor longe', [de, ate] = maior ? PLANETA : perto ? COM_AREA : LUA, vezes = maior ? escala : 1;
        if (item.jeito !== jeito) { item.jeito = jeito; el.classList.toggle('menor', !maior); el.classList.toggle('longe', !maior && !perto); item.medida = null; }
        if (!item.medida) medir(item);
        const letra = Math.round(clamp(Math.max(NATURAL * pontos, r * 0.13), de * vezes, ate * vezes)); // o que enche a tela tem o nome grande, seja qual for o tamanho dele na cena
        if (item.letra !== letra) { item.letra = letra; el.style.fontSize = `${letra}px`; }
        [item.w, item.h] = item.medida.map((m) => m * letra);
      });
      // O retângulo do nome num dos lugares. Quem está atrás de outro corpo fica na beira dele; o que passaria da tela volta para dentro (fora: quanto voltou)
      const em = (item, lugar) => {
        const { x, y, r } = item.atras || item, { w, h } = item, [dx, dy, mais = 0] = lugar, folga = r * 1.05 + 3, f = dx && dy ? 0.72 : 1;
        const cx = lugar.solto ? item.x + dx : x + dx * (folga * f + w / 2), cy = lugar.solto ? item.y + dy : y + dy * (folga * f + mais * h + h / 2), nx = clamp(cx, x0 + w / 2, Math.max(x1 - w / 2, x0 + w / 2)), ny = clamp(cy, y0 + h / 2, Math.max(y1 - h / 2, y0 + h / 2));
        return Object.assign([nx - w / 2, ny - h / 2, nx + w / 2, ny + h / 2], { fora: Math.abs(nx - cx) + Math.abs(ny - cy) });
      };
      // Do corpo ao meio do nome, no lugar em que ele está; e se, ali, o nome cai num painel
      const meio = (item) => { const [l, t, r, b] = em(item, item.lugar); return [(l + r) / 2 - item.x, (t + b) / 2 - item.y]; };
      const sobPainel = (item) => { const c = em(item, item.lugar); return ocupado.some((p) => bate(p, c)); };
      // Escolher o lugar custa mais que seguir o corpo: dez vezes por segundo basta, ou na hora em que o planeta leva o nome para baixo de um painel. Quem já está num lugar bom não sai dele por pouco
      espera -= delta;
      if (espera <= 0 || comNome.some((item) => item.maior && item.forca && sobPainel(item))) {
        espera = 0.1;
        const postos = [];
        comNome.forEach((item) => {
          let menor = Infinity, posto, escolhido;
          const { maior, x, y, r, w, h, lugar: atual } = item;
          const tentar = (lugar, preco) => {
            const c = em(item, lugar);
            let custo = preco - (lugar === atual && item.forca ? 2 : 0) + c.fora * 0.3;
            vistos.forEach((d) => { if (d !== item && d !== item.atras && noDisco(c, d)) custo += d.r > GRANDE ? 30 : 8; });
            ocupado.forEach((p) => { if (bate(p, c)) custo += 1000; });
            postos.forEach((p) => { if (bate(p, c)) custo += maior ? 20 + 100 * junto(p, c) : 1000; });
            if (custo < menor) { menor = custo; escolhido = lugar; posto = c; }
          };
          LUGARES.forEach((lugar, n) => tentar(lugar, n * 0.5));
          // Planeta cortado pela tela ou por um painel: sem lugar em volta, o nome vai para o ponto livre mais perto da beira dele. Longe demais, pareceria nome de outra coisa
          if (maior && menor > 15) {
            const longeDaBeira = (dx, dy) => 10 + Math.abs(Math.hypot(dx, dy) - r) * 0.05, aoAlcance = (lugar) => noDisco(em(item, lugar), { x, y, r: r + LONGE });
            if (atual.solto && aoAlcance(atual)) tentar(atual, longeDaBeira(...atual));
            for (let n = 0; n < 144; n += 1) { const ponto = Object.assign([x0 + w / 2 + ((x1 - x0 - w) * (n % 12)) / 11 - x, y0 + h / 2 + ((y1 - y0 - h) * Math.floor(n / 12)) / 11 - y], { solto: true }); if (aoAlcance(ponto)) tentar(ponto, longeDaBeira(...ponto)); }
          }
          if (item.lugar !== escolhido) { // muda de lugar deslizando: o que falta andar vai a zero aos poucos. O de lua ou satélite que vai para longe some e volta lá
            const [ax, ay] = meio(item); item.lugar = escolhido; const [bx, by] = meio(item);
            if (!maior && Math.hypot(ax - bx, ay - by) > LONGE) item.forca = 0;
            item.falta = item.forca ? [item.falta[0] + ax - bx, item.falta[1] + ay - by] : [0, 0];
          }
          item.cabe = menor < 900; // 1000 é cair num painel ou, para uma lua, em outro nome
          if (item.cabe) postos.push([posto[0] - VAO, posto[1], posto[2] + VAO, posto[3]]);
        });
      }
      // Mexer na página é o que mais custa: só quando o nome anda um ponto da tela ou muda de força. No filme, que grava cada quadro, ele anda por décimos
      const fino = filme ? 10 : window.devicePixelRatio || 1, inteiro = (n) => Math.round(n * fino) / fino;
      acesos = false;
      itens.forEach((item) => {
        const tem = comNome.includes(item), alvo = !tem || !item.cabe ? 0 : item.maior ? quanto : quanto * menores;
        item.forca = tem || item.forca > 0.02 ? item.forca + (alvo - item.forca) * passo : 0;
        if (!aVista(item.no) || (!alvo && item.forca < 0.02)) item.forca = 0;
        if (item.forca) {
          acesos = true;
          if (tem) { const [dx, dy] = meio(item); item.falta = item.falta.map((n) => n * (1 - passo)); item.esq = item.x + dx + item.falta[0] - item.w / 2; item.topo = item.y + dy + item.falta[1] - item.h / 2; escreverEm(item, 'transform', `translate(${inteiro(item.esq)}px, ${inteiro(item.topo)}px)`); }
        }
        escreverEm(item, 'opacity', String(Math.round(item.forca * 50) / 50));
      });
    },
    // O nome que está sob o ponteiro, com altura bastante para o dedo
    sob(x, y) {
      return itens.find(({ forca, esq, topo, w, h }) => { const folga = Math.max(3, DEDO - h / 2); return forca > 0.5 && x > esq - 3 && x < esq + w + 3 && y > topo - folga && y < topo + h + folga; }) || null;
    },
    escrito: (objeto) => itens.some((item) => corpoDe(item) === objeto && item.forca > 0.5), // o nome dele está à vista
    // O corpo apontado: o nome dele acende. Diz se há nome para acender
    apontar(objeto) {
      itens.forEach((item) => { item.el.classList.toggle('apontado', Boolean(objeto) && corpoDe(item) === objeto); });
      return this.escrito(objeto);
    },
    descartar() { camada.remove(); }
  };
}
