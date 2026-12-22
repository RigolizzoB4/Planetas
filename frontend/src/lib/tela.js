// O que a interface precisa saber sobre a tela de quem está vendo.

// Abaixo desta largura a lateral vira gaveta por cima da cena, em vez de empurrar a cena (o md do Tailwind)
export const telaPequena = () => typeof window !== 'undefined' && window.innerWidth < 768;

// Quem pediu menos movimento ao sistema: a câmera troca de lugar sem animação
export const semAnimacao = () => typeof window !== 'undefined'
  && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
