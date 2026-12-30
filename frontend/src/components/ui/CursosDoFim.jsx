import React, { useEffect, useRef } from 'react';
import { ExternalLink, Play } from 'lucide-react';
import { cursosDe } from '../../lib/esteira';
import { EPISODIOS, chamadaDaLicao, deCorpo, minutagem, programaDe } from '../three/viagem/capitulos';

// A trilha começa por Fundamentos, Antifraude e Normativo de Crédito; depois, os outros
const ORDEM = ['curso-fidc', 'curso-antifraude', 'curso-credito', 'curso-checagem', 'curso-comercial', 'curso-etica', 'curso-conselho'];

function Cursos({ objects, aoAbrir }) {
  const cursos = cursosDe(objects).filter(({ link }) => link).sort((a, b) => ORDEM.indexOf(a.id) - ORDEM.indexOf(b.id));
  return (
    <>
      <p>Comece por Fundamentos, Antifraude e Normativo de Crédito. Cada curso termina com uma avaliação, de nota mínima 80%. O acesso é com o login da B4.</p>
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

// A tela do fim: entra na última frase e fica até a pessoa escolher o que fazer. fim: { licoes: mostra a lista delas; depoisDe: a que acabou agora }; aoMudar troca isso;
// aoAbrir: abriu algo em outra aba; aoRever: quer a história; semHistoria: ela ainda não a viu; focar: a viagem saiu da tela, e o foco vem para cá
export default function CursosDoFim({ objects, fim, aoMudar, aoAssistir, aoAbrir, aoExplorar, aoRever, semHistoria, focar }) {
  const caixa = useRef(null), { licoes, depoisDe } = fim;
  useEffect(() => { if (focar) caixa.current?.focus({ preventScroll: true }); }, [focar]);
  const mostrar = (sim) => { aoMudar({ licoes: sim }); caixa.current?.focus({ preventScroll: true }); };
  const aoTeclar = (e) => {
    if (e.key !== 'Escape') return;
    if (licoes && !semHistoria) { e.stopPropagation(); mostrar(false); } else if (focar) aoExplorar();
  };
  return (
    <aside ref={caixa} tabIndex={-1} className={`viagem-fim${focar ? ' parada' : ''}`} aria-label={licoes ? 'As lições' : 'O fim da viagem'} onKeyDown={aoTeclar} data-testid="viagem-cursos">
      <h2>{licoes ? 'As lições' : 'Agora é com você'}</h2>
      {licoes ? <Licoes depoisDe={depoisDe} aoAssistir={aoAssistir} /> : <Cursos objects={objects} aoAbrir={aoAbrir} />}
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
