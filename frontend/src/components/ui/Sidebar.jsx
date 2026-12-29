import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { useSolarSystemStore, findBySceneKey } from '../../store/solarSystemStore';
import { TIPO_PT, achado } from '../../lib/rotulos';
import { telaPequena } from '../../lib/tela';
import Esteira, { Etapa } from './Esteira';

const PERGUNTAS = `${process.env.PUBLIC_URL || ''}/dados/perguntas.json`;
const POR_VEZ = 12; // perguntas na tela: com uma palavra comum, seriam dezenas

// O que a busca lê de cada corpo. Campo que não é texto não casa nem derruba a busca (ver casaBusca)
const textosDoCorpo = ({ name, type, description, customFields }) => {
  const { moduleName, papel, ferramenta, curso } = customFields || {};
  return [name, TIPO_PT[type], description, moduleName, papel, ferramenta, curso?.nome, curso?.pergunta, ...(Array.isArray(curso?.titulos) ? curso.titulos : [])];
};
const textosDaEtapa = ({ rotulo, nome, area, texto }) => [rotulo, nome, area, texto];

export default function Sidebar() {
  const { sidebarOpen, searchQuery, setSearchQuery, selectedObject, focarObjeto, toggleSidebar, closeInfoPopup, objects, esteira } = useSolarSystemStore();
  const [perguntas, setPerguntas] = useState([]);
  const busca = (searchQuery || '').trim();

  // As perguntas dos cursos só são baixadas quando alguém busca. Sem elas, a busca segue com o resto
  const faltam = Boolean(busca) && !perguntas.length;
  useEffect(() => {
    if (!faltam) return;
    fetch(PERGUNTAS).then((r) => r.json()).then((porCurso) => setPerguntas(Object.entries(porCurso).flatMap(([curso, porCorpo]) => (
      Object.entries(porCorpo).flatMap(([em, textos]) => textos.map((texto) => ({ texto, curso, em })))
    )))).catch(() => {});
  }, [faltam]);
  // No celular, a ficha aberta cobriria metade da lista: quem abre a lista quer outra coisa
  useEffect(() => { if (sidebarOpen && telaPequena()) closeInfoPopup(); }, [sidebarOpen, closeInfoPopup]);

  if (!sidebarOpen) return null;

  // Clicar num item abre a ficha e leva a câmera até o corpo; no celular a gaveta fecha para a cena aparecer
  const irPara = (obj) => {
    focarObjeto(obj);
    if (telaPequena()) toggleSidebar();
  };
  const corpos = busca ? objects.filter((obj) => achado(textosDoCorpo(obj), busca)) : objects;
  const grupos = [['Planetas, luas e naves', corpos.filter(({ type }) => type !== 'curso')], ['Cursos da Academia', corpos.filter(({ type }) => type === 'curso')]];
  const etapas = busca ? esteira.filter((etapa) => achado(textosDaEtapa(etapa), busca)) : [];
  const respondidas = busca.length > 2 ? perguntas.filter(({ texto }) => achado([texto], busca)) : [];
  const total = corpos.length + etapas.length + respondidas.length;

  return (
    <aside data-testid="sidebar" aria-label="Lista" tabIndex={-1} className="lista">
      <div className="lista-busca">
        <Search aria-hidden="true" />
        <input
          type="search"
          name="busca"
          autoComplete="off"
          placeholder="Área, curso, pergunta…"
          aria-label="Buscar planeta, área, etapa, ferramenta, curso ou pergunta"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          data-testid="sidebar-search"
        />
      </div>
      <p role="status" className={total || !busca ? 'sr-only' : 'lista-nada'} data-testid="busca-status">
        {busca && (total ? `${total} ${total === 1 ? 'resultado' : 'resultados'}` : `Nada encontrado para “${busca}”. Tente o nome de uma área, como Checagem, ou de um curso.`)}
      </p>

      <div className="lista-rolo">
        {!busca && <div><Esteira esteira={esteira} objects={objects} irPara={irPara} /></div>}
        {etapas.length > 0 && (
          <Grupo titulo="Etapas e áreas de apoio">
            {etapas.map((etapa) => <li key={etapa.id}><Etapa etapa={etapa} objects={objects} irPara={irPara} aberta={etapas.length < 3} /></li>)}
          </Grupo>
        )}
        {grupos.map(([titulo, lista]) => lista.length > 0 && (
          <Grupo key={titulo} titulo={titulo}>
            {lista.map((obj) => <Item key={obj.id} objeto={obj} escolhido={selectedObject?.id === obj.id} onClick={() => irPara(obj)} />)}
          </Grupo>
        ))}
        {respondidas.length > 0 && (
          <Grupo titulo={`Perguntas dos cursos (${respondidas.length})`}>
            {respondidas.slice(0, POR_VEZ).map(({ texto, curso, em }) => {
              const corpo = findBySceneKey(objects, em), doCurso = objects.find(({ id }) => id === curso);
              return corpo && (
                <li key={texto}>
                  <button type="button" onClick={() => irPara(corpo)} data-testid="busca-pergunta">{texto}<small>{corpo.name}{doCurso && ` · curso ${doCurso.name}`}</small></button>
                </li>
              );
            })}
            {respondidas.length > POR_VEZ && <li><small>Escreva mais uma palavra para ver as outras.</small></li>}
          </Grupo>
        )}
        {objects.some((obj) => obj.customFields?.exemplo) && (
          <small data-testid="aviso-modulos-exemplo">Nomes de módulo ilustrativos.</small>
        )}
        <small>Uso interno do Grupo B4. <a href="https://www.b4.com.br" target="_blank" rel="noopener noreferrer" data-testid="site-da-b4">Site da B4<span className="sr-only"> (abre em outra aba)</span></a> · <a href="#creditos">Créditos</a></small>
      </div>
    </aside>
  );
}

function Grupo({ titulo, children }) {
  return (
    <section>
      <h2>{titulo}</h2>
      <ul>{children}</ul>
    </section>
  );
}

// Embaixo do nome, a área; quem não tem área diz o que é: "Lua de Plutão…"
function Item({ objeto, escolhido, onClick }) {
  const linha = objeto.customFields?.moduleName || objeto.description;
  return (
    <li>
      <button type="button" onClick={onClick} aria-current={escolhido || undefined} data-testid={`sidebar-item-${objeto.sceneKey || objeto.name}`}>
        <b>{objeto.name}</b>
        {linha && <small>{linha}</small>}
      </button>
    </li>
  );
}
