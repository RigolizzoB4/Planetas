// O ritmo da máquina fraca: quantos quadros por segundo desenhar, e com quantos pontos. Parada, a cena vai a 30, e a placa descansa metade do tempo; quando alguém mexe, a
// câmera voa ou os mundos trocam, vai a 60. Se nem assim couber, a imagem perde 10% dos pontos de cada lado por vez. No filme, o alvo é 30 firme, e os pontos voltam aos
// poucos quando a placa tem folga. Tudo em milissegundos
const DEPOIS = 1500, JANELA = 1500, ENTRE_MUDANCAS = 3000, FOLGA = 6000, PISO = 0.6;
const LIMITE = { cheio: 20, parado: 36, filme: 36 }; // a média de um quadro ao outro que já se sente

export function criarRitmo() {
  const alivio = { livre: 1, filme: 1 };
  let mexeu = -Infinity, ultimo = 0, proximo = 0, mudou = -Infinity, modo = 'parado', soma = 0, quadros = 0, pesado = false, folgado = 0;
  const de = () => (modo === 'filme' ? 'filme' : 'livre');
  return {
    alivio: () => alivio[de()],
    agitar(hora) { mexeu = hora; },
    // true: o quadro desta hora fica de fora
    pular(hora, filme) {
      const agora = filme ? 'filme' : hora - mexeu < DEPOIS ? 'cheio' : 'parado', passo = 1000 / (agora === 'cheio' ? 60 : 30);
      if (agora !== modo) proximo = Math.min(proximo, ultimo + passo); // quem mexeu não espera o quadro de um trigésimo
      if (hora < proximo - 4) return true;
      const passou = hora - ultimo;
      ultimo = hora; proximo = Math.max(proximo + passo, hora); // a média é a do passo, seja qual for a frequência da tela
      if (agora !== modo || passou > 400) { modo = agora; soma = quadros = folgado = 0; pesado = false; } else { soma += passou; quadros += 1; } // trocou de ritmo, ou a aba voltou do fundo: mede de novo
      return false;
    },
    // Depois de cada quadro. pronta: nada está subindo para a placa; custo: o que a placa levou, se se sabe; calma: a câmera não está no meio de um movimento rápido. true: o tamanho da imagem mudou
    avaliar(hora, { pronta = true, custo = 0, calma = true } = {}) {
      if (!pronta) { soma = quadros = folgado = 0; pesado = false; return false; }
      if (soma >= JANELA) { // se a placa leva pouco, quem atrasa é o processador: com menos pontos, a imagem só perderia nitidez
        pesado = soma / quadros > LIMITE[modo] && !(custo > 0 && custo < LIMITE[modo] * 0.6);
        folgado = modo === 'filme' && custo > 0 && custo < 24 ? folgado + soma : 0; soma = quadros = 0;
      }
      if (hora - mudou < ENTRE_MUDANCAS || (modo === 'filme' && !calma)) return false;
      const antes = alivio[de()], novo = pesado ? Math.max(antes * 0.9, PISO) : folgado >= FOLGA ? Math.min(antes / 0.9, 1) : antes;
      if (novo === antes) return false;
      alivio[de()] = novo; mudou = hora; pesado = false; folgado = 0;
      return true;
    }
  };
}
