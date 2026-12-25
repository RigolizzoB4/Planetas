import * as THREE from 'three';

// No arquivo comprimido, a normal vem em inteiros de 8 bits, com erro de até meio grau: na linha do dia com a noite, isso
// aparece como uma serrilha. Num corpo redondo, mesmo achatado nos polos, ela sai de conta. Lua irregular e anel ficam como vieram
export function normaisDoRedondo(geometria) {
  const p = geometria.getAttribute('position'), { min, max } = geometria.boundingBox;
  const meio = min.clone().add(max).divideScalar(2), raio = max.clone().sub(meio); // os três raios do elipsoide
  const v = new THREE.Vector3(), normais = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).sub(meio).divide(raio); // na esfera de raio 1
    if (!(Math.abs(v.length() - 1) < 0.01)) return; // não é redondo (ou a conta deu NaN): fica como veio
    v.divide(raio).normalize().toArray(normais, i * 3); // a normal de um elipsoide é a posição dividida pelo quadrado dos raios
  }
  geometria.setAttribute('normal', new THREE.BufferAttribute(normais, 3));
}
