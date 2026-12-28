import React, { useEffect, useRef } from 'react';
import { ExternalLink, Play } from 'lucide-react';
import { cursosDe } from '../../lib/esteira';
import { EPISODIOS, chamadaDaLicao, deCorpo, minutagem, programaDe } from '../three/viagem/capitulos';

// Quem está vendo: a história é a mesma para todos; muda o que se oferece no fim
const PUBLICOS = [['empresa', 'Tenho uma empresa'], ['investidor', 'Sou investidor'], ['equipe', 'Trabalho na B4']];
export function Publico({ legenda, valor, aoEscolher }) {
  return (
    <fieldset className="viagem-escolha">
      <legend>{legenda}</legend>
      {PUBLICOS.map(([id, nome]) => <label key={id}><input type="radio" name="viagem-publico" checked={valor === id} onChange={() => aoEscolher(id)} data-testid={`publico-${id}`} /><span>{nome}</span></label>)}
    </fieldset>
  );
}

const PARA_FORA = {
  empresa: { texto: 'Se a sua empresa vende a prazo e precisa do dinheiro antes, fale com o Grupo B4.', acao: 'Quero antecipar minhas vendas', aviso: 'História ilustrativa. Prazos e condições dependem de análise e contrato.' },
  investidor: { texto: 'Veja quem é o Grupo B4 e como ele trabalha.', acao: 'Conheça o Grupo B4', aviso: 'História ilustrativa. Prazos e condições dependem de análise e contrato. Não é oferta de investimento.' }
};
// A trilha começa por Fundamentos, Antifraude e Normativo de Crédito; depois, os outros
const ORDEM = ['curso-fidc', 'curso-antifraude', 'curso-credito', 'curso-checagem', 'curso-comercial', 'curso-etica', 'curso-conselho'];

function Cursos({ objects, aoAbrir }) {
  const cursos = cursosDe(objects).filter(({ link }) => link).sort((a, b) => ORDEM.indexOf(a.id) - ORDEM.indexOf(b.id));
  return (
    <>
      <p>Comece por Fundamentos, depois Antifraude e Normativo de Crédito. Cada curso abre com o login da B4.</p>
      <ol>
        {cursos.map(({ id, nome, modulos, link }) => (
          <li key={id}>
            <a href={link} target="_blank" rel="noopener noreferrer" onClick={aoAbrir} aria-label={`Fazer o curso ${nome} (abre em outra aba, com o login da B4)`}>
              <span>{nome} <small>{modulos} módulos</small></span><ExternalLink size="1em" aria-hidden="true" />
            </a>
          </li>
        ))}
      </ol>
    </>
  );
}

function Licoes({ depoisDe, aoAssistir }) {
  const seguinte = depoisDe && EPISODIOS[EPISODIOS.findIndex(({ id }) => id === depoisDe) + 1];
  return (
    <>
      <p>{depoisDe ? `Você viu a lição ${deCorpo(depoisDe)}.` : 'Uma por planeta, com os números e as regras de cada área.'}</p>
      {seguinte && <button type="button" className="viagem-principal viagem-seguinte" onClick={() => aoAssistir(seguinte.id)} data-testid="proxima-licao">Próxima lição: {seguinte.nome} · {minutagem(seguinte.duracao)}</button>}
      <ol className="viagem-licoes">
        {EPISODIOS.map((ep) => (
          <li key={ep.id}><button type="button" onClick={() => aoAssistir(ep.id)} aria-label={chamadaDaLicao(ep)} data-testid={`licao-${ep.id}`}><Play size="1em" aria-hidden="true" /><span><b>{ep.nome}</b>{ep.titulo}</span><small>{minutagem(ep.duracao)}</small></button></li>
        ))}
      </ol>
    </>
  );
}

// A tela do fim: entra na última frase e fica até o visitante escolher o que fazer. fim: { licoes: mostra a lista delas; depoisDe: a que acabou agora };
// aoMudar troca isso; aoAbrir: abriu algo em outra aba; aoRever: quer a história; semHistoria: ele ainda não a viu; focar: a viagem saiu da tela, e o foco vem para cá
export default function CursosDoFim({ objects, publico, aoEscolher, fim, aoMudar, aoAssistir, aoAbrir, aoExplorar, aoRever, semHistoria, focar }) {
  const caixa = useRef(null), { licoes, depoisDe } = fim;
  useEffect(() => { if (focar) caixa.current?.focus({ preventScroll: true }); }, [focar]);
  const fora = PARA_FORA[publico], mostrar = (sim) => { aoMudar({ licoes: sim }); caixa.current?.focus({ preventScroll: true }); };
  const aoTeclar = (e) => {
    if (e.key !== 'Escape') return;
    if (licoes && !semHistoria) { e.stopPropagation(); mostrar(false); } else if (focar) aoExplorar();
  };
  return (
    <aside ref={caixa} tabIndex={-1} className={`viagem-fim${focar ? ' parada' : ''}`} aria-label={licoes ? 'As lições' : 'O fim da viagem'} onKeyDown={aoTeclar} data-testid="viagem-cursos">
      <h2>{licoes ? 'As lições' : 'Agora, quem confere é você.'}</h2>
      {licoes && <Licoes depoisDe={depoisDe} aoAssistir={aoAssistir} />}
      {!licoes && !publico && <Publico legenda="Quem é você?" valor={publico} aoEscolher={(id) => { aoEscolher(id); caixa.current?.focus({ preventScroll: true }); }} />}
      {!licoes && fora && (
        <>
          <p>{fora.texto}</p>
          <a className="viagem-principal" href="https://www.b4.com.br" target="_blank" rel="noopener noreferrer" onClick={aoAbrir} data-testid="fim-acao">{fora.acao}<ExternalLink size="1em" aria-hidden="true" /></a>
          <small>{fora.aviso}</small>
        </>
      )}
      {!licoes && publico === 'equipe' && <Cursos objects={objects} aoAbrir={aoAbrir} />}
      <div>
        {!licoes && <button type="button" onClick={() => mostrar(true)} data-testid="ver-licoes">Ver as lições</button>}
        {licoes && <button type="button" onClick={semHistoria ? aoRever : () => mostrar(false)} data-testid="voltar-do-fim">{semHistoria ? 'Assistir à história' : 'Voltar'}</button>}
        <button type="button" onClick={aoExplorar} data-testid="explorar-planetas">Explorar os planetas</button>
      </div>
      {focar && <a className="viagem-creditos" href="#creditos">Créditos</a>}
    </aside>
  );
}

// A lição foi aberta pela ficha de um planeta: no fim dela a ficha volta, e a seguinte é oferecida aqui
export function ProximaLicao({ depoisDe, aoAssistir, aoFechar }) {
  const seguinte = EPISODIOS[EPISODIOS.indexOf(programaDe(depoisDe)) + 1];
  if (!seguinte) return null;
  return (
    <div className="viagem-proxima" role="status" data-testid="viagem-proxima">
      <span>Você viu a lição {deCorpo(depoisDe)}.</span>
      <button type="button" className="viagem-principal" onClick={() => aoAssistir(seguinte.id)} data-testid="proxima-licao">Próxima lição: {seguinte.nome} · {minutagem(seguinte.duracao)}</button>
      <button type="button" onClick={aoFechar}>Agora não</button>
    </div>
  );
}
