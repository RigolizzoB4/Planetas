import React from "react";
import { Search, Circle, Satellite, Sparkles, GraduationCap } from "lucide-react";
import { Input } from "./input";
import { ScrollArea } from "./scroll-area";
import { Badge } from "./badge";
import { useSolarSystemStore } from "../../store/solarSystemStore";
import { cn } from "../../lib/utils";
import { TIPO_PT, CAMPOS_DO_MODULO, casaBusca } from "../../lib/rotulos";
import { corposDoGate } from "../../lib/esteira";
import Esteira from "./Esteira";
import { telaPequena } from "../../lib/tela";

const typeIcons = {
  sun: <Sparkles className="w-4 h-4" style={{ color: '#F3AE3E' }} />,
  planet: <Circle className="w-4 h-4" style={{ color: '#B4B4B4' }} />,
  satellite: <Satellite className="w-4 h-4" style={{ color: '#F3AE3E' }} />,
  curso: <GraduationCap className="w-4 h-4" style={{ color: '#F3AE3E' }} />,
  asteroid: <Circle className="w-4 h-4" style={{ color: '#B4B4B4' }} />
};

const typeBadgeStyle = {
  sun: 'bg-[#F3AE3E]/15 text-[#F3AE3E] border-[#F3AE3E]/30',
  planet: 'bg-[#B4B4B4]/15 text-[#B4B4B4] border-[#B4B4B4]/30',
  satellite: 'bg-[#F3AE3E]/15 text-[#F3AE3E] border-[#F3AE3E]/30',
  curso: 'bg-[#F3AE3E]/15 text-[#F3AE3E] border-[#F3AE3E]/30',
  asteroid: 'bg-[#818181]/15 text-[#B4B4B4] border-[#818181]/30'
};

export default function Sidebar() {
  const {
    sidebarOpen, searchQuery, setSearchQuery,
    selectedObject, focarObjeto, toggleSidebar, objects, gateAtivo
  } = useSolarSystemStore();

  // Clicar num item abre a ficha e leva a câmera até o corpo; no celular a gaveta fecha para a cena aparecer
  const escolher = (obj) => {
    focarObjeto(obj);
    if (telaPequena()) toggleSidebar();
  };
  const temModuloDeExemplo = objects.some((obj) => obj.customFields?.exemplo);

  const groupedObjects = React.useMemo(() => {
    const query = (searchQuery || '').trim();
    // A busca olha o nome, o tipo, a descrição, o módulo e os textos do módulo (o que faz, gate da esteira, ligação com o FX)
    const textosDe = (obj) => [
      obj.name, obj.type, obj.description, obj.customFields?.moduleName, obj.customFields?.curso?.nome, obj.customFields?.curso?.pergunta,
      ...CAMPOS_DO_MODULO.map(([campo]) => obj.customFields?.[campo]),
    ];
    // Com uma etapa da esteira escolhida, a lista fica só com os corpos que entram nela; a busca vale por cima
    const daEtapa = gateAtivo ? corposDoGate(objects, gateAtivo) : objects;
    const list = query
      ? daEtapa.filter((obj) => textosDe(obj).some((texto) => casaBusca(texto, query)))
      : daEtapa;
    const groups = { sun: [], planet: [], satellite: [], curso: [], asteroid: [] };
    list.forEach(obj => { if (groups[obj.type]) groups[obj.type].push(obj); });
    return groups;
  }, [objects, searchQuery, gateAtivo]);

  if (!sidebarOpen) return null;

  return (
    <aside
      data-testid="sidebar"
      // No celular a gaveta fica por cima da barra de controles, que senão cobriria o fim da lista
      className="fixed left-0 top-14 bottom-0 w-72 max-w-[85vw] glass-panel border-r border-border/30 z-50 md:z-40 animate-slide-in"
    >
      <div className="flex flex-col h-full">
        <div className="p-4 border-b border-border/30">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Planeta, área, etapa ou curso"
              aria-label="Buscar planeta, área, etapa ou curso"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 bg-muted/50 border-border/50"
              data-testid="sidebar-search"
            />
          </div>
        </div>

        {/* O Radix embrulha o conteúdo num bloco "display: table", que cresce com o texto e anula as reticências:
            como bloco comum, o nome comprido de um módulo encurta em vez de empurrar o selo para fora da lista */}
        <ScrollArea className="flex-1 custom-scrollbar [&>[data-radix-scroll-area-viewport]>div]:!block">
          <div className="p-4 space-y-6">
            <Esteira />
            {Object.values(groupedObjects).every((grupo) => !grupo.length) && searchQuery.trim() && (
              <p role="status" className="text-sm" style={{ color: '#D6D5CF' }} data-testid="busca-vazia">Nada encontrado para “{searchQuery.trim()}”.</p>
            )}
            {groupedObjects.sun.length > 0 && (
              <ObjectGroup title="Estrela Central" objects={groupedObjects.sun} selectedObject={selectedObject} escolher={escolher} />
            )}
            {groupedObjects.satellite.length > 0 && (
              <ObjectGroup title={"Sat\u00e9lites"} objects={groupedObjects.satellite} selectedObject={selectedObject} escolher={escolher} />
            )}
            {groupedObjects.curso.length > 0 && (
              <ObjectGroup title="Cursos da Academia" objects={groupedObjects.curso} selectedObject={selectedObject} escolher={escolher} />
            )}
            {groupedObjects.planet.length > 0 && (
              <ObjectGroup title="Planetas" objects={groupedObjects.planet} selectedObject={selectedObject} escolher={escolher} />
            )}
          </div>
        </ScrollArea>

        <div className="p-4 border-t border-border/30">
          {temModuloDeExemplo && (
            <p className="text-xs text-center mb-1" style={{ color: '#B4B4B4' }} data-testid="aviso-modulos-exemplo">
              Nomes de módulo ilustrativos.
            </p>
          )}
          <p className="text-sm text-center"><a href="https://www.b4.com.br" target="_blank" rel="noopener noreferrer" style={{ color: '#F3AE3E' }} className="inline-flex min-h-[40px] items-center hover:underline">Conheça o site do Grupo B4</a></p>
          <p className="text-xs text-center" style={{ color: '#B4B4B4' }}>
            Mapas e modelos: NASA, USGS e{' '}
            <a href="https://www.solarsystemscope.com" target="_blank" rel="noopener noreferrer" style={{ color: '#F3AE3E' }} className="hover:underline">
              Solar System Scope
            </a>
          </p>
        </div>
      </div>
    </aside>
  );
}

function ObjectGroup({ title, objects, selectedObject, escolher }) {
  return (
    <div>
      <h2 className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: '#B4B4B4' }}>
        {title}
      </h2>
      <div className="space-y-1">
        {objects.map(obj => (
          <ObjectItem key={obj.id} object={obj} isSelected={selectedObject?.id === obj.id} onClick={() => escolher(obj)} />
        ))}
      </div>
    </div>
  );
}

function ObjectItem({ object, isSelected, onClick }) {
  const indicatorColor = object.type === 'sun' ? '#F3AE3E' : '#B4B4B4';

  return (
    <button
      onClick={onClick}
      aria-current={isSelected || undefined}
      data-testid={`sidebar-item-${object.sceneKey || object.name}`}
      className={cn(
        "w-full min-h-[44px] flex items-center gap-3 p-2 rounded-lg transition-all duration-200",
        "hover:bg-muted/50 group",
        isSelected && "bg-[#F3AE3E]/10 border border-[#F3AE3E]/25"
      )}
    >
      <div
        className="w-3 h-3 rounded-full flex-shrink-0"
        style={{ backgroundColor: indicatorColor, boxShadow: `0 0 8px ${indicatorColor}30` }}
      />
      <div className="flex-1 text-left min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium line-clamp-2" style={{ color: '#EDEDEA' }}>
            {object.name}
          </span>
          {typeIcons[object.type]}
        </div>
        {object.customFields?.moduleName && (
          <span className="text-xs line-clamp-2" style={{ color: '#B4B4B4' }}>
            {object.customFields.moduleName}
          </span>
        )}
      </div>
      <Badge variant="outline" className={cn("text-xs flex-shrink-0", typeBadgeStyle[object.type])}>
        {TIPO_PT[object.type] || object.type}
      </Badge>
    </button>
  );
}
