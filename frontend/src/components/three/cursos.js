// Satélites dos cursos da Academia B4: um por curso, em volta do corpo da área a que ele serve. O texto e o link de
// cada um ficam em public/dados/corpos.json (tipo "curso"); a órbita, em orbitasDosCursos.js.
import * as THREE from 'three';
import { aparecerPronto, trocarPorModelo } from './corpos3d';
import { darAcabamento } from './acabamento';
import { ORBITAS_DOS_CURSOS } from './orbitasDosCursos';

// Cassini, MESSENGER e Hubble trazem no nome do material o que ele é; nas outras sondas, a cor diz
const OURO = /foil_gold/, PRATA = /foil_silver|hbltel_[14]$/, CELULA = /hbltel_3$/, PANO = /heatshield/, LISO = /hbltel|Mess_|AO_|dish|plastic|aluminum|black/;
const materiaDe = ({ name }) => (OURO.test(name) ? 'manta' : PRATA.test(name) ? 'prata' : CELULA.test(name) ? 'celula' : PANO.test(name) ? 'pano' : LISO.test(name) ? 'liso' : 'cor');

function luzinha() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: 0xf3ae3e, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
}

// corpoDe(chave) -> malha que o satélite acompanha; rotulo(chave, raio) -> o nome do curso, para pôr em cima dele
export function criarCursos(corpoDe, rotulo, estudio) {
  const cursos = [], farol = luzinha();
  ORBITAS_DOS_CURSOS.forEach((cfg) => {
    const pai = corpoDe(cfg.em);
    if (!pai) return;
    const grupo = new THREE.Group(), clique = { clickable: true, name: cfg.chave };
    grupo.name = cfg.chave;
    // Alvo do clique maior que o satélite: no dedo, ele é pequeno demais
    const alvo = new THREE.Mesh(new THREE.SphereGeometry(cfg.tamanho * 0.75, 12, 8), new THREE.MeshBasicMaterial({ visible: false }));
    alvo.userData = { ...clique };
    const luz = new THREE.Sprite(farol);
    luz.scale.setScalar(cfg.tamanho * 0.13); luz.position.y = cfg.tamanho * 0.36; luz.raycast = () => {};
    const nome = rotulo(cfg.chave, cfg.tamanho * 0.6);
    const eixo = new THREE.Group(); eixo.rotation.set(0.35, cfg.angulo, 0.25);
    grupo.add(alvo, luz, nome, eixo);
    pai.add(grupo);
    cursos.push({ mesh: grupo, luz, pai, raio: cfg.tamanho * 0.6, cfg, angle: cfg.angulo, orbitRadius: cfg.orbita, yOffset: cfg.alto, bobAmp: 0, speed: cfg.velocidade });
    trocarPorModelo(eixo, `curso_${cfg.modelo}`, cfg.tamanho, clique)
      .then((modelo) => { darAcabamento(modelo, estudio, { modoDe: materiaDe, dobras: cfg.dobras, azul: cfg.azul, rede: cfg.rede }); aparecerPronto([modelo]); })
      .catch((erro) => console.warn('[cursos] o satélite não carregou:', erro?.message || erro));
  });
  return cursos;
}
