import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { Input } from './input';
import { ScrollArea } from './scroll-area';
import { useSolarSystemStore, findBySceneKey } from '../../store/solarSystemStore';
import { cn } from '../../lib/utils';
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
    <aside
      data-testid="sidebar"
      aria-label="Lista"
      tabIndex={-1}
      // No celular a gaveta fica por cima da barra de controles, que senão cobriria o fim da lista
      className="fixed left-0 top-14 bottom-0 w-72 max-w-[85vw] glass-panel rounded-none border-0 border-r border-border/30 z-50 outline-none animate-slide-in [@media(min-width:768px)_and_(min-height:500px)]:z-40"
    >
      <div className="flex flex-col h-full">
        <div className="p-4 pb-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <Input
              type="search"
              name="busca"
              autoComplete="off"
              placeholder="Área, curso, pergunta…"
              aria-label="Buscar planeta, área, etapa, ferramenta, curso ou pergunta"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-11 pl-9 bg-muted/50 border-border/50"
              data-testid="sidebar-search"
            />
          </div>
          <p role="status" className={total ? 'sr-only' : 'mt-3 text-sm leading-relaxed'} data-testid="busca-status">
            {busca && (total ? `${total} ${total === 1 ? 'resultado' : 'resultados'}` : `Nada encontrado para “${busca}”. Tente o nome de uma área, como Checagem, ou de um curso.`)}
          </p>
        </div>

        {/* O Radix embrulha o conteúdo num bloco "display: table", que cresce com o texto: como bloco comum, o nome comprido quebra a linha */}
        <ScrollArea className="flex-1 custom-scrollbar [&>[data-radix-scroll-area-viewport]>div]:!block">
          <div className="space-y-5 px-4 pb-6">
            {!busca && <div className="space-y-2"><Esteira esteira={esteira} objects={objects} irPara={irPara} /></div>}
            {etapas.length > 0 && (
              <Grupo titulo="Etapas e áreas de apoio">
                {etapas.map((etapa) => <li key={etapa.id} className="px-3"><Etapa etapa={etapa} objects={objects} irPara={irPara} aberta={etapas.length < 3} /></li>)}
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
                      <button type="button" onClick={() => irPara(corpo)} data-testid="busca-pergunta" className="w-full rounded-md px-3 py-2 text-left hover:bg-muted/50">
                        <span className="block text-sm">{texto}</span>
                        <span className="block text-xs text-muted-foreground">{corpo.name}{doCurso && ` · curso ${doCurso.name}`}</span>
                      </button>
                    </li>
                  );
                })}
                {respondidas.length > POR_VEZ && <li className="px-3 py-2 text-xs text-muted-foreground">Escreva mais uma palavra para ver as outras.</li>}
              </Grupo>
            )}
            {objects.some((obj) => obj.customFields?.exemplo) && (
              <p className="text-xs text-muted-foreground" data-testid="aviso-modulos-exemplo">Nomes de módulo ilustrativos.</p>
            )}
          </div>
        </ScrollArea>
      </div>
    </aside>
  );
}

function Grupo({ titulo, children }) {
  return (
    <section>
      <h2 className="mb-1 font-sans text-sm font-medium text-muted-foreground">{titulo}</h2>
      <ul className="-mx-3">{children}</ul>
    </section>
  );
}

function Item({ objeto, escolhido, onClick }) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        aria-current={escolhido || undefined}
        data-testid={`sidebar-item-${objeto.sceneKey || objeto.name}`}
        className={cn('w-full min-h-[44px] rounded-md px-3 py-1.5 text-left transition-colors hover:bg-muted/50', escolhido && 'bg-[#F3AE3E]/15')}
      >
        <span className="block text-sm font-medium">{objeto.name}</span>
        {objeto.customFields?.moduleName && <span className="block text-xs text-muted-foreground">{objeto.customFields.moduleName}</span>}
      </button>
    </li>
  );
}
