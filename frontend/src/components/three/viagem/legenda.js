// Legenda dentro da nave: a mesma da página (index.css, .viagem-legenda), com a letra, o tamanho, a cor e o lugar dela na tela, mas pousada na borda
// da cabine: respira com a câmera e fica um pouco deitada para trás. Quando o plano corta para fora, o olho não pula. A da página continua lá,
// transparente, para o leitor de tela, e é dela que saem as medidas. Tudo sai do relógio: pular no tempo mostra a legenda certa, já acesa.
import * as THREE from 'three';
import { telaPintada } from '../texturasLeves';
import { semSobra } from './capitulos';

const { smoothstep, degToRad } = THREE.MathUtils;
const BORDA = -1.36; // a distância da borda de couro, abaixo do friso laranja
const DEITA = 0.12, SEGUE = 0.9; // quanto ela se inclina para trás, em radianos, e quanto acompanha a câmera que vira: com 1, ficaria colada na tela
const NITIDA = 2; // pontos da folha para cada ponto da tela
const CLARA = 1.35; // o tratamento de cor da cena apaga um pouco o branco: aqui ele volta

// A viagem avisa aqui quando a legenda está na cabine; aí a da página só fica para o leitor de tela
export const lugarDaLegenda = { naCabine: false, aBordo: false };

// Onde a legenda vira a linha: numa pausa escrita, ou antes de uma palavra que liga duas ideias, o mais perto possível do meio.
// Quem escreve na página põe cada parte num bloco: cabendo as duas, a linha é uma só. O caractere invisível segura "contrato-mãe" inteiro
const LIGA = /^(e|ou|mas|que|se|quem|quando|sem|para|até|antes|depois)$/i, PEGA = /^(de|do|da|dos|das|com|por|pela|pelo|em|no|na|nos|nas|ao|à)$/i, ARTIGO = /^(o|a|os|as|um|uma)$/i, CABE = 58;
export function ideias(frase) {
  const palavras = frase.replace(/(\p{L})-(?=\p{L})/gu, '$1-\u2060').split(' '), junto = (de, ate) => palavras.slice(de, ate).join(' ');
  const custo = (n) => {
    const a = junto(0, n).length, b = junto(n).length, antes = palavras[n - 1].split('\u00a0').pop(), [depois] = palavras[n].split('\u00a0');
    const longa = a + b > CABE, quebra = /[,;:.?!…”]$/.test(antes) ? 0 : LIGA.test(antes) || PEGA.test(antes) ? 2 : LIGA.test(depois) ? 0.4 : PEGA.test(depois) ? 0.9 : longa && ARTIGO.test(depois) ? 0.7 : 2;
    return Math.abs(a - b) / (a + b) + quebra + (Math.max(a, b) > CABE ? 0.6 : 0) + (longa && Math.min(a, b) < 12 ? 0.3 : 0); // "Em Urano," não fica sozinho em cima de uma linha cheia
  };
  const melhor = palavras.slice(1).map((_, n) => n + 1).sort((x, y) => custo(x) - custo(y))[0];
  return melhor && custo(melhor) < 1.25 ? [junto(0, melhor), junto(melhor)] : [frase];
}

function quebrar(medir, frase, largura) {
  const linhas = [''];
  frase.split(' ').forEach((palavra) => {
    const tentativa = linhas[linhas.length - 1] ? `${linhas[linhas.length - 1]} ${palavra}` : palavra;
    if (medir(tentativa) <= largura || !linhas[linhas.length - 1]) linhas[linhas.length - 1] = tentativa;
    else linhas.push(palavra);
  });
  return linhas;
}
// Divide em linhas do mesmo tamanho: uma palavra sozinha embaixo parece resto
function equilibrar(medir, frase, largura, maximo) {
  const minimo = quebrar(medir, frase, largura);
  if (minimo.length < 2 || minimo.length > maximo) return minimo;
  // A menor largura que dá o mesmo número de linhas
  for (let w = largura * 0.5; w < largura; w += largura * 0.04) {
    const l = quebrar(medir, frase, w);
    if (l.length === minimo.length && l.every((x) => medir(x) <= largura)) return l;
  }
  return minimo;
}

export function criarLegenda() {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
  const textura = telaPintada(canvas);
  textura.anisotropy = 16; textura.generateMipmaps = false; textura.minFilter = THREE.LinearFilter;
  const material = new THREE.MeshBasicMaterial({ map: textura, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false });
  material.color.setScalar(CLARA);
  const malha = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  malha.frustumCulled = false; malha.renderOrder = 6; malha.visible = false;
  let pagina = null, atual = '', folha = null; // em pontos da tela: largura, altura, e a distância do meio dela até a beira de baixo

  function desenhar(frase, emPe) {
    const jeito = window.getComputedStyle(pagina), letra = parseFloat(jeito.fontSize) * NITIDA, linha = letra * 1.14, sobra = letra * 1.2; // sobra: o lugar da sombra
    const fonte = `600 ${letra}px "Exo 2", "Space Grotesk", sans-serif`, cabe = pagina.clientWidth * NITIDA, medir = (x) => ctx.measureText(x).width;
    ctx.font = fonte;
    const partes = ideias(frase), linhas = medir(frase) <= cabe ? [frase] : partes.flatMap((parte) => equilibrar(medir, parte, cabe, 4 / partes.length));
    canvas.width = Math.ceil(Math.max(...linhas.map(medir)) + sobra * 2); canvas.height = Math.ceil(linhas.length * linha + sobra * 2); // mudar o tamanho apaga a folha e a letra escolhida
    Object.assign(ctx, { font: fonte, textAlign: 'center', textBaseline: 'middle', fillStyle: jeito.color });
    const sombra = window.getComputedStyle(pagina.parentElement).getPropertyValue('--sombra').trim().split(' ').map((c) => Math.round(c * 0.5)).join(' '), fora = canvas.width * 2; // mais funda que a da página: CLARA também a acende, e ela viraria um halo
    const escrita = (x0) => linhas.forEach((x, n) => ctx.fillText(x, canvas.width / 2 - x0, sobra + linha * (n + 0.5)));
    // Um tom fundo do mundo, de borda macia, atrás dela: deitado, para a letra se ler na borda clara da janela; em pé, mais forte, para apagar a tela do painel que fica ali
    Object.assign(ctx, { shadowColor: `rgb(${sombra} / ${emPe ? 0.94 : 0.62})`, shadowBlur: letra * 0.9, shadowOffsetX: fora }); ctx.fillRect(sobra * 0.7 - fora, sobra * 0.7, canvas.width - sobra * 1.4, canvas.height - sobra * 1.4);
    [[1.1, 0.5], [0.5, 0.6], [0.1, 0.7]].forEach(([borrao, forca]) => { // as sombras de --em-volta (index.css). A letra fica fora da folha: desenhada quatro vezes, ela engrossaria
      Object.assign(ctx, { shadowColor: `rgb(${sombra} / ${forca})`, shadowBlur: letra * borrao, shadowOffsetX: fora }); escrita(fora);
    });
    ctx.shadowColor = 'transparent'; escrita(0);
    textura.dispose(); textura.needsUpdate = true; // o tamanho muda de uma frase para outra
    folha = { largura: canvas.width / NITIDA, altura: canvas.height / NITIDA, meio: parseFloat(jeito.paddingBottom) + (linhas.length * linha) / NITIDA / 2 };
  }
  return {
    malha,
    // fala: { t, fim, texto } ou null
    escrever(fala, t, { emPe, quadro, abertura }) {
      if (!pagina?.isConnected) { pagina = document.querySelector('.viagem-legenda'); atual = ''; }
      malha.visible = Boolean(fala && pagina);
      if (!malha.visible) return;
      const H = window.innerHeight, esta = [fala.texto, window.innerWidth, H, pagina.className, pagina.parentElement.dataset.mundo, pagina.parentElement.dataset.ceu].join(); // a página troca o mundo e a largura um quadro depois
      if (esta !== atual) { desenhar(semSobra(fala.texto), emPe); atual = esta; }
      material.opacity = smoothstep(t, fala.t - 0.1, fala.t + 0.02) * (1 - smoothstep(t, fala.fim + 0.32, fala.fim + 0.4));
      // Do ponto da tela para a borda da cabine: que altura ela tem ali, a que distância fica do olho e quanto mede lá um ponto da tela
      const T = Math.tan(degToRad(abertura / 2)), olha = degToRad(quadro.olha), vira = degToRad(quadro.vira) * SEGUE, longe = -(BORDA + quadro.frente);
      const sobe = olha + Math.atan(((2 * folha.meio) / H - 1) * T), ponto = (2 * T * longe * Math.cos(sobe - olha)) / Math.cos(sobe) / H;
      malha.position.set(quadro.lado * SEGUE - longe * Math.tan(vira), quadro.alto + longe * Math.tan(sobe), BORDA); malha.rotation.set(olha - DEITA, vira, 0, 'YXZ');
      malha.scale.set(folha.largura * ponto, (folha.altura * ponto) / Math.cos(DEITA), 1);
    },
    descartar() { textura.dispose(); material.dispose(); malha.geometry.dispose(); }
  };
}
