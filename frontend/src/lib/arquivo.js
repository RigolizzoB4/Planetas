// O endereço de um arquivo da pasta public. No build, craco.config.js calcula a versão de cada um pelo conteúdo: ela entra no endereço,
// e o navegador guarda o arquivo por um ano. Mudou o arquivo, muda o endereço; não mudou, a segunda visita não baixa nada.
const VERSOES = process.env.VERSOES || {};
export const arquivo = (caminho) => `${process.env.PUBLIC_URL || ''}${caminho}${VERSOES[caminho] ? `?v=${VERSOES[caminho]}` : ''}`;
// O arquivo entrou no build? Serve para os que podem faltar: ninguém pede à rede o que não está lá
export const existe = (caminho) => Boolean(VERSOES[caminho]);
