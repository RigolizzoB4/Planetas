// Voo da câmera em função do tempo: pular quadros não muda o caminho. Só o lado de cada volta é lembrado, por quem chama.
import * as THREE from 'three';
import { CAPITULOS, INICIO, PARADAS } from './capitulos';

const { smoothstep, smootherstep, degToRad, lerp, clamp } = THREE.MathUtils;
const CIMA = new THREE.Vector3(0, 1, 0);
const VIAGEM = 4.4; // segundos entre um corpo e o seguinte
const PERTO_DO_SOL = 15;
const SAIDA = 0.4; // a nave só sai no corte para a parada seguinte: antes disso, o planeta fugiria da janela
const PRIMEIRO_VOO = PARADAS.findIndex(({ corpo }) => corpo === 'Sun') + 1, ULTIMA_PARADA = PARADAS.findIndex(({ corpo }) => corpo === 'Pluto'); // depois dela, tudo é visto de fora da nave (planos.js)
export const TELA_EM_PE = 1.3; // no celular em pé a janela é mais estreita: a nave para mais longe
export const JANELA = degToRad(13.5); // quanto o meio da janela fica acima do meio da tela

const vista = new THREE.Matrix4();
const olhar = (de, para) => new THREE.Quaternion().setFromRotationMatrix(vista.lookAt(de, para, CIMA));

// Enquadramento de cada parada. longe: 1 = o corpo ocupa metade da janela; sol: ângulo entre a nave e o Sol, visto do
// corpo (perto de 0 = cheio, perto de 180 = contraluz); lado: graus fora do centro; alto: quanto a nave olha de cima.
export const QUADROS = {
  Mercury: { longe: 1.3, sol: 58, lado: 6, alto: 0.16 },
  Moon: { longe: 0.9, sol: 84, lado: -6.5, alto: 0.1 },
  Titan: { longe: 0.9, sol: 70, lado: 5, alto: 0.12 },
  Venus: { longe: 0.98, sol: 62, lado: -4, alto: 0.14 },
  Mars: { longe: 1.02, sol: 52, lado: 5, alto: 0.24 },
  Jupiter: { longe: 0.78, sol: 60, lado: -1.5, alto: 0.12 },
  Saturn: { longe: 1, sol: 48, lado: 0, alto: 0.4 },
  Uranus: { longe: 0.98, sol: 70, lado: 5, alto: 0.2 },
  Neptune: { longe: 0.98, sol: 74, lado: -4, alto: 0.14 },
  Pluto: { longe: 1.15, sol: 72, lado: -5, alto: 0.1 } // luz de lado: o relevo de Plutão aparece
};

// Onde cada corpo está quando a viagem começa (ângulo na órbita, em radianos). A abertura é preta, então ninguém vê a
// troca, e o filme sai igual para todos: sem vizinho cruzando a janela numa parada nem a Terra na frente do Sol.
// Saiu de uma busca com o próprio vooEm; mudou roteiro, tempo ou enquadramento, confira o teste de vizinhos.
export const PARTIDA = { Mercury: 4.599, Venus: 0.871, Earth: 4.344, Mars: 5.594, Jupiter: 5.13, Saturn: 0.467, Uranus: 1.221, Neptune: 0.017, Pluto: 2.196, Moon: 0.59 };
// Onde a cápsula paira em relação à Terra na chegada: ângulo na órbita, distância, altura e o giro da Terra que põe o oceano embaixo. A curva azul fica no pé do quadro
export const NAVE = { angulo: -1.9, raio: 2.25, alto: 1.06, oceano: 2.6 };
export const GIRO_DA_NAVE = 0.006; // rad/s em volta da Terra durante a viagem

// ---------- a entrada: do ombro do comandante à cadeira do piloto, sem corte
// A cabine é maior que a cápsula (licença de cinema). Quem olha pela escotilha já a vê por dentro: METROS converte a
// distância até a porta em metros de cabine, FUNDO é onde a porta fica nela, atrás do piloto, e RECUADA, de quão longe a câmera parte.
export const METROS = 5.2, FUNDO = 1.45;
export const PORTA = { fora: 0.22, alto: -0.045 }; // a escotilha, a partir do meio da cápsula
const EMPURRA = INICIO.cabine - 2.9, SENTA = INICIO.cabine + 1.9, RECUADA = 1.75, LONGE = FUNDO + RECUADA * METROS;
export const ABERTURA = { volante: INICIO.cabine - 4.6, porta: INICIO.cabine - 3.3, aberta: INICIO.cabine - 1.1 };
// Onde a câmera está no eixo da porta, em metros de cabine: LONGE lá fora, FUNDO na soleira, 0 na cadeira
export const eixoEm = (t) => LONGE * (1 - smootherstep(t, EMPURRA, SENTA));
export const ATRAVESSA = (() => { let t = EMPURRA; while (eixoEm(t) > FUNDO + 0.07) t += 0.005; return t; })();

// Referencial da cápsula: f sai dela, para longe do Sol; r é a direita de quem olha para a porta. vira: quantos graus a porta gira em volta dela
export function referencial(centro, vira = 0) {
  const f = new THREE.Vector3(centro.x, 0, centro.z).normalize().applyAxisAngle(CIMA, degToRad(vira));
  return { f, r: new THREE.Vector3(f.z, 0, -f.x) };
}
const lugarEm = (centro, { f, r }, [a, b, c]) => centro.clone().addScaledVector(f, a).addScaledVector(r, b).setY(centro.y + c);
export const ASTRONAUTA = { lugar: [1.25, -0.56, 0.0], altura: 0.62, frente: [0.86, 0.5] };
// Trilho da abertura: [segundo, câmera, mira], em (f, r, altura). Cada ponto casa com uma fala. Começa atrás do comandante,
// pequeno e sozinho no preto, contra a luz que ele carrega; passa pelo lado dele, com a marca no ombro e a luz na palma da
// mão; dá a volta até o rosto; recua até caberem ele e a nave, para a luz ir de um à outra; e termina na escotilha.
const [, , VAZIO, B4] = CAPITULOS[0].falas, [LUZ, PRESSA] = CAPITULOS[1].falas;
export const DESCE = VAZIO.t - 1.15; // corte: da fábrica, na Terra à noite, para o comandante
export const ENTREGA = { solta: INICIO.cabine - 4.5, espera: INICIO.cabine - 2.4, entra: [INICIO.cabine - 1.9, INICIO.cabine - 0.7] }; // a luz deixa a mão dele, para diante da escotilha e passa por ela quando a porta abre
export const NAVE_APARECE = B4.t + 1.4; // antes disso a cápsula cortaria o vazio
const AJUSTE_DO_VOO = process.env.REACT_APP_AJUSTE && typeof window !== 'undefined' ? window.__ajuste?.voo || {} : {};
const TRILHO = AJUSTE_DO_VOO.trilho || [
  [DESCE, [-3.7, 0.12, -0.34], [1.25, 0.50, -0.02]],
  [VAZIO.fim - 0.2, [-3.0, 0.16, -0.24], [1.25, 0.42, 0.02]],
  [B4.t + 0.9, [0.10, 0.42, 0.14], [1.28, -0.46, 0.13]],
  [B4.t + 2.2, [0.98, -0.02, 0.385], [1.285, -0.505, 0.178]],
  [B4.fim + 0.3, [1.08, 0.00, 0.350], [1.295, -0.500, 0.172]],
  [LUZ.t + 0.9, [1.93, 0.06, 0.20], [1.28, -0.49, 0.125]],
  [LUZ.fim - 0.5, [2.04, -0.20, 0.16], [1.26, -0.46, 0.110]],
  [PRESSA.t + 0.4, [2.36, -0.06, 0.09], [0.62, -0.26, 0.02]],
  [EMPURRA, [PORTA.fora + RECUADA, 0, PORTA.alto], [PORTA.fora - 1, 0, PORTA.alto]]
];
// O Sol nasce, e a Terra com ele, quando a Dora diz há quanto tempo o Grupo B4 faz essa travessia. Antes do vazio, a Terra é vista de noite
export const amanhecerEm = (t) => (t < DESCE ? 1 : smoothstep(t, VAZIO.fim - 0.1, B4.t + 1.6));
// Quanto da Terra se vê: ela sai do escuro devagar, durante o vazio, em vez de acender de uma vez no canto do quadro
export const terraEm = (t) => (t < DESCE ? 1 : smoothstep(t, VAZIO.fim - 1.9, B4.t + 1.7) ** 2); // ao quadrado: para o olho, a luz sobe por igual
// A lente: fechada no vazio, para a Terra não entrar pelo canto; a de sempre quando a câmera chega nele
export const lenteDaAbertura = (t, normal) => lerp(Math.min(normal, 27), normal, smootherstep(t, VAZIO.fim - 0.4, B4.t + 2.2));
// Passa por todos os pontos sem parar neles (Hermite, com a tangente dos vizinhos)
function noTrilho(t, coluna) {
  const u = clamp(t, TRILHO[0][0], TRILHO[TRILHO.length - 1][0]);
  let i = 0;
  while (i < TRILHO.length - 2 && u > TRILHO[i + 1][0]) i += 1;
  const [t0, t1] = [TRILHO[i][0], TRILHO[i + 1][0]], h = t1 - t0, x = (u - t0) / h;
  // Nas pontas do trilho a câmera parte e chega parada
  const tangente = (n, k) => {
    if (n === 0 || n === TRILHO.length - 1) return 0;
    const [antes, depois] = [TRILHO[n - 1], TRILHO[n + 1]];
    return (depois[coluna][k] - antes[coluna][k]) / (depois[0] - antes[0]);
  };
  // Quanto pesam, neste instante, o ponto de saída, o de chegada e a tangente em cada um
  const emA = 2 * x ** 3 - 3 * x ** 2 + 1, saindoDeA = x ** 3 - 2 * x ** 2 + x;
  const emB = 3 * x ** 2 - 2 * x ** 3, chegandoEmB = x ** 3 - x ** 2;
  return [0, 1, 2].map((k) => {
    const a = TRILHO[i][coluna][k], b = TRILHO[i + 1][coluna][k];
    return emA * a + saindoDeA * h * tangente(i, k) + emB * b + chegandoEmB * h * tangente(i + 1, k);
  });
}
// O trilho com as quinas arredondadas: a média do caminho em volta deste instante. Continua sendo só função do tempo.
// Perto do empurrão a média estreita até sumir, para emendar sem degrau
const PASSOS = [-0.45, -0.3, -0.15, 0, 0.15, 0.3, 0.45].map((d) => [d, Math.exp(-((d / 0.28) ** 2))]);
function entradaMacia(t, corpo, emPe) {
  const largura = Math.min(1, (EMPURRA - t) / 0.45);
  if (largura <= 0) return entrada(t, corpo, emPe);
  const pos = new THREE.Vector3(), q = new THREE.Vector4(0, 0, 0, 0), meio = entrada(t, corpo, emPe).giro;
  let peso = 0;
  PASSOS.forEach(([d, p]) => {
    const e = entrada(t + d * largura, corpo, emPe);
    const comSinal = meio.dot(e.giro) < 0 ? -p : p; // os dois sinais do quatérnio são o mesmo giro
    pos.addScaledVector(e.pos, p);
    q.add(new THREE.Vector4(e.giro.x, e.giro.y, e.giro.z, e.giro.w).multiplyScalar(comSinal));
    peso += p;
  });
  return { pos: pos.multiplyScalar(1 / peso), giro: new THREE.Quaternion(q.x, q.y, q.z, q.w).normalize(), janela: 0 };
}
function entrada(t, corpo, emPe) {
  const { centro } = corpo('Aurora 7'), ref = referencial(centro);
  if (t >= EMPURRA) {
    const pos = lugarEm(centro, ref, [PORTA.fora + (eixoEm(t) - FUNDO) / METROS, 0, PORTA.alto]);
    // Entra olhando reto pela porta e, até atravessar, vira para o Sol
    const nivel = lugarEm(centro, ref, [-1, 0, PORTA.alto]), e = smootherstep(t, EMPURRA, ATRAVESSA);
    const giro = olhar(pos, nivel).slerp(olhar(pos, new THREE.Vector3()), e);
    return { pos, giro, janela: JANELA * smootherstep(t, EMPURRA + 1.2, SENTA) };
  }
  // em pé o quadro é estreito: a câmera se afasta da mira, mais ainda quando passa do comandante para a nave
  const passagem = (t - (INICIO.cabine - 5.2)) / 1.5;
  const recuo = emPe ? lerp(1.35, 1, smoothstep(t, INICIO.cabine - 5, EMPURRA)) + 0.8 * Math.exp(-(passagem ** 2)) : 1;
  const alvo = noTrilho(t, 2);
  if (emPe) alvo[1] = lerp(ASTRONAUTA.lugar[1] + 0.10, alvo[1], smoothstep(t, VAZIO.fim, B4.t + 0.9)); // no quadro estreito, ele fica no meio do vazio
  const mira = lugarEm(centro, ref, alvo);
  const pos = lugarEm(centro, ref, noTrilho(t, 1)).sub(mira).multiplyScalar(recuo).add(mira);
  return { pos, giro: olhar(pos, mira), janela: 0 };
}

// De onde a nave olha cada corpo. Nunca para: do começo ao fim da parada o corpo cresce na janela
function parada(capitulo, t, corpo, recuo) {
  const k = clamp((t - capitulo.inicio) / (capitulo.fim - capitulo.inicio), -0.2, 1.15); // andamento da parada
  if (capitulo.corpo === 'Sun') { // sentado na cadeira, logo depois da porta, olhando o Sol
    const { centro } = corpo('Aurora 7');
    return { pos: lugarEm(centro, referencial(centro), [PORTA.fora - FUNDO / METROS, 0, PORTA.alto]), alvo: new THREE.Vector3() };
  }
  const { centro, raio, extensao = raio } = corpo(capitulo.corpo);
  const paraOSol = new THREE.Vector3(-centro.x, 0, -centro.z).normalize();
  const quadro = QUADROS[capitulo.corpo];
  const abertura = degToRad(quadro.sol + 15 - 30 * k);
  const distancia = Math.max(raio * 6.2, extensao * 2.7) * quadro.longe * recuo * lerp(1.85, 0.98, 1 - (1 - clamp(k, 0, 1)) ** 1.5);
  const lado = new THREE.Vector3(-paraOSol.z, 0, paraOSol.x);
  const direcao = paraOSol.clone().multiplyScalar(Math.cos(abertura)).addScaledVector(lado, Math.sin(abertura)).setY(quadro.alto).normalize();
  const desvio = new THREE.Vector3(direcao.z, 0, -direcao.x).normalize().multiplyScalar(Math.tan(degToRad(quadro.lado)) * distancia);
  return { pos: centro.clone().addScaledVector(direcao, distancia), alvo: centro.clone().add(desvio) };
}

// Ângulo de um azimute a outro. O lado é escolhido na saída e mantido: com os dois quase opostos, o movimento
// dos planetas trocaria o lado no meio do caminho.
function girar(de, ate, lados, trecho) {
  const volta = Math.atan2(Math.sin(ate - de), Math.cos(ate - de));
  lados[trecho] = lados[trecho] || Math.sign(volta) || 1;
  return Math.abs(volta) > Math.PI / 2 && Math.sign(volta) !== lados[trecho] ? volta + lados[trecho] * 2 * Math.PI : volta;
}

// Vai de um ponto a outro dando a volta no Sol, nunca por dentro dele
function contornar(a, b, e, lados, trecho) {
  const de = Math.atan2(a.x, a.z);
  const azimute = de + girar(de, Math.atan2(b.x, b.z), lados, trecho) * e, raio = lerp(Math.hypot(a.x, a.z), Math.hypot(b.x, b.z), e);
  const altura = lerp(a.y, b.y, e) + Math.sin(Math.PI * e) * a.distanceTo(b) * 0.07; // sobe um pouco no meio do caminho
  return new THREE.Vector3(Math.sin(azimute) * raio, altura, Math.cos(azimute) * raio);
}

// Gira o pivô em pé até a normal dada (no mundo) apontar para a direção pedida. A cápsula anda presa à Terra, que
// gira: sem isto a porta iria embora com ela, e a câmera entraria pelo casco.
export function encarar(pivo, normal, direcao) {
  const falta = Math.atan2(direcao.x, direcao.z) - Math.atan2(normal.x, normal.z);
  const noMundo = new THREE.Quaternion().setFromAxisAngle(CIMA, falta).multiply(pivo.getWorldQuaternion(new THREE.Quaternion()));
  pivo.quaternion.copy(pivo.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(noMundo));
  pivo.updateMatrixWorld(true);
}

// corpo(chave) -> { centro, raio, extensao }; lados -> {} por viagem
export function vooEm(t, corpo, { lados = {}, recuo = 1 } = {}) {
  if (t < SENTA) return { ...entradaMacia(t, corpo, recuo > 1), rolagem: 0, velocidade: 0 };
  const i = Math.min(PARADAS.findIndex(({ fim }) => t + SAIDA < fim) >>> 0, ULTIMA_PARADA), capitulo = PARADAS[i]; // passou de todas: a última
  const b = parada(capitulo, t, corpo, recuo);
  const u = i < PRIMEIRO_VOO ? 1 : (t - (capitulo.inicio - SAIDA)) / VIAGEM; // andamento do trecho, de 0 a 1
  if (u >= 1) return { pos: b.pos, giro: olhar(b.pos, b.alvo), rolagem: 0, velocidade: 0, janela: JANELA };
  const a = parada(PARADAS[i - 1], t, corpo, recuo);
  const e = smootherstep(u, 0, 1), virada = smootherstep(u, 0, 0.72);
  // Chega de frente: mira um ponto atrás da parada, na linha de visada, e o corpo cresce no meio da janela
  const avanco = b.alvo.clone().sub(b.pos).normalize();
  const antes = b.pos.clone().addScaledVector(avanco, -Math.min(a.pos.distanceTo(b.pos) * 0.4, 34));
  if (antes.length() < PERTO_DO_SOL) antes.setLength(PERTO_DO_SOL);
  const pos = contornar(a.pos, antes, e, lados, i).lerp(antes.lerp(b.pos, e), e);
  // A cabeça vira por azimute e altura, sempre com o horizonte reto; a inclinação entra à parte
  const [deA, deB] = [a, b].map((ponta) => new THREE.Euler().setFromQuaternion(olhar(ponta.pos, ponta.alvo), 'YXZ'));
  const curva = girar(deA.y, deB.y, lados, `olhar${i}`);
  const giro = new THREE.Quaternion().setFromEuler(new THREE.Euler(lerp(deA.x, deB.x, virada), deA.y + curva * virada, 0, 'YXZ'));
  return {
    pos, giro, janela: JANELA,
    // a nave se inclina para o lado da curva
    rolagem: clamp(curva, -1.6, 1.6) * 0.09 * Math.sin(Math.PI * virada),
    velocidade: Math.sin(Math.PI * e)
  };
}

// O último plano com ele: a câmera anda de um ponto a outro, de frente para o comandante, sentado na porta aberta
export function vooDoComandante({ cam, mira, fov, vira, emPe: noCelular }, u, centro, emPe) {
  const ref = referencial(centro, vira), [pos, para] = (emPe ? noCelular : [cam, mira]).map(([a, b]) => lugarEm(centro, ref, a.map((x, k) => lerp(x, b[k], u))));
  return { pos, giro: olhar(pos, para), fov: emPe ? fov * 1.6 : fov };
}

// Quanto a tela escurece: só na abertura
export const escuridaoEm = (t) => 1 - smoothstep(t, 0, 1.6);
