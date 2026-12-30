import React, { useState, useEffect, useRef, useCallback } from 'react';
import { X, Upload, ExternalLink, Globe, Edit3, Check, Play } from 'lucide-react';
import { Button } from './button';
import { Input } from './input';
import { Textarea } from './textarea';
import { Badge } from './badge';
import { Etapa } from './Esteira';
import { assistirLicao } from './Viagem';
import { EPISODIOS, HISTORIA, chamadaDaLicao, emMinutos, semSobra } from '../three/viagem/capitulos';
import { MUNDOS } from '../three/mundos';
import { useSolarSystemStore } from '../../store/solarSystemStore';
import { cn } from '../../lib/utils';
import { STATUS_PT, nomeNaB4 } from '../../lib/rotulos';
import { cursosDaFicha, cursosEmFila } from '../../lib/esteira';
import { papelDe } from '../../lib/papel';
import { toast } from 'sonner';

// Corpos com foto própria em public/textures/fichas, tirada dos mesmos mapas da cena (tools/blender/fotos_das_fichas.py)
const COM_FOTO = ['Sun', 'Mercury', 'Venus', 'Earth', 'Moon', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];

const toForm = (obj) => ({
  name: obj.name || '',
  description: obj.description || '',
  imageUrl: obj.imageUrl || '',
  customFields: {
    moduleName: obj.customFields?.moduleName || '',
    endpoints: obj.customFields?.endpoints || [],
    apiType: obj.customFields?.apiType || '',
    status: obj.customFields?.status || 'active'
  }
});

const pickChanged = (before, after) => Object.fromEntries(
  Object.entries(after).filter(([key, value]) => JSON.stringify(before[key]) !== JSON.stringify(value))
);

// Só o que o usuário alterou, e nos metadados só os subcampos alterados: salvar não regrava o que outro editor mudou.
const changedFields = (saved, after) => {
  const before = toForm(saved);
  const { customFields, ...rest } = pickChanged(before, after);
  return customFields ? { ...rest, customFields: pickChanged(before.customFields, customFields) } : rest;
};

const Aviso = () => <span className="sr-only"> (abre em outra aba e pede o login da empresa)</span>;
// Um dado da ficha: o nome dele à esquerda, o que ele diz à direita e um fio em cima
const Item = ({ nome, children, ...resto }) => <section className="ficha-item" {...resto}><h3>{nome}</h3><div>{children}</div></section>;

export default function InfoPopup() {
  const { 
    objects, academia, esteira, focarObjeto, sem3D, soFilme, viagem,
    selectedObject, 
    infoPopupOpen, 
    closeInfoPopup,
    updateObject,
    uploadImage,
    somenteLeitura
  } = useSolarSystemStore();
  
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  // Salvar no meio do envio gravaria a ficha sem a imagem escolhida
  const [isUploading, setIsUploading] = useState(false);
  const [formData, setFormData] = useState(() => toForm({}));
  const [newEndpoint, setNewEndpoint] = useState('');
  // Endereço da foto que não carregou: no lugar dela entra o desenho de reserva
  const [fotoQuebrada, setFotoQuebrada] = useState(null);
  const dialogRef = useRef(null);
  // Muda a cada upload, Cancelar ou troca de objeto: só o upload mais recente da edição em curso entra na ficha.
  const editSession = useRef(0);

  // Ao abrir, o foco vai para a ficha; ao fechar, volta para quem a abriu.
  useEffect(() => {
    if (!infoPopupOpen) return undefined;
    const trigger = document.activeElement;
    dialogRef.current?.focus();
    return () => {
      if (trigger instanceof HTMLElement && trigger !== document.body && trigger.isConnected) trigger.focus();
    };
  }, [infoPopupOpen]);

  // Cancelar e a troca de objeto descartam o mesmo: rascunho, endpoint digitado e upload em curso.
  const resetForm = useCallback((saved) => {
    editSession.current += 1;
    setFormData(toForm(saved));
    setNewEndpoint('');
    setIsEditing(false);
    setIsUploading(false);
  }, []);

  useEffect(() => {
    if (selectedObject) resetForm(selectedObject);
  }, [selectedObject, resetForm]);

  if (!infoPopupOpen || !selectedObject) return null;

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleCustomFieldChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      customFields: {
        ...prev.customFields,
        [field]: value
      }
    }));
  };

  const handleAddEndpoint = () => {
    if (newEndpoint.trim()) {
      setFormData(prev => ({
        ...prev,
        customFields: {
          ...prev.customFields,
          endpoints: [...prev.customFields.endpoints, newEndpoint.trim()]
        }
      }));
      setNewEndpoint('');
    }
  };

  const handleRemoveEndpoint = (index) => {
    setFormData(prev => ({
      ...prev,
      customFields: {
        ...prev.customFields,
        endpoints: prev.customFields.endpoints.filter((_, i) => i !== index)
      }
    }));
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    editSession.current += 1;
    const session = editSession.current;
    setIsUploading(true);
    try {
      const result = await uploadImage(file);
      if (session !== editSession.current) return;
      setFormData(prev => ({
        ...prev,
        imageUrl: result.url
      }));
      toast.success('Imagem enviada com sucesso!');
    } catch (error) {
      if (session === editSession.current) toast.error('Erro ao enviar imagem');
    } finally {
      if (session === editSession.current) setIsUploading(false);
    }
  };

  const handleCancel = () => resetForm(selectedObject);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await updateObject(selectedObject.id, changedFields(selectedObject, formData));
      toast.success('Objeto atualizado com sucesso!');
      setIsEditing(false);
    } catch (error) {
      toast.error('Erro ao salvar alterações');
    } finally {
      setIsSaving(false);
    }
  };

  const apiBaseUrl = process.env.REACT_APP_BACKEND_URL || '', chave = selectedObject.sceneKey || selectedObject.name;
  const displayImage = formData.imageUrl
    ? (formData.imageUrl.startsWith('/') ? `${apiBaseUrl}${formData.imageUrl}` : formData.imageUrl)
    : COM_FOTO.includes(chave) ? `${process.env.PUBLIC_URL || ''}/textures/fichas/${chave}.webp` : null;
  const temFoto = Boolean(displayImage) && displayImage !== fotoQuebrada;
  const texto = (campo) => (typeof campo === 'string' ? campo : ''); // o arquivo de dados é editado à mão: o que não for texto fica de fora
  const campos = selectedObject.customFields || {}, titulo = nomeNaB4(selectedObject), ferramenta = texto(campos.ferramenta), papel = texto(campos.papel);
  const curiosidades = Array.isArray(campos.curiosidades) ? campos.curiosidades.filter((c) => typeof c === 'string') : [];
  const etapas = esteira.filter(({ id }) => Array.isArray(campos.gates) && campos.gates.includes(id));
  // O que se assiste ali: na nave, o filme; no planeta que tem, a lição dele
  const licao = (!sem3D || soFilme) && (chave === 'Aurora 7' ? HISTORIA : EPISODIOS.find(({ corpo }) => corpo === chave));
  const [aLicao, tempo] = !licao ? [] : licao === HISTORIA ? ['Assistir ao filme', emMinutos(HISTORIA.duracao)] : semSobra(chamadaDaLicao(licao)).split(/\s·\s/);
  // Curso sem link não é oferecido: não há para onde ir
  const cursos = cursosDaFicha(objects, selectedObject).filter(({ link }) => link), curso = selectedObject.type === 'curso' ? cursos[0] : null;
  // Na ficha de um curso, o de antes e o de depois na ordem da viagem. O botão usado some na ponta da fila: o foco volta para a ficha
  const irPara = (outro) => { focarObjeto(outro); dialogRef.current?.focus(); };
  const fila = curso ? cursosEmFila(objects).map((outro) => objects.find(({ id }) => id === outro.id)) : [];
  const aqui = fila.findIndex(({ id }) => id === selectedObject.id), anterior = fila[aqui - 1], proximo = fila[aqui + 1];
  const todosOsCursos = <small>Os cursos pedem o login da empresa.{' '}{academia?.link && <a href={academia.link} target="_blank" rel="noopener noreferrer">Ver todos os cursos</a>}</small>;
  // Aberta num mundo da jornada, ela é uma folha na cor dele: sem o nome do planeta nem a foto, que estão ali, enormes
  const folha = viagem === 'jornada' && MUNDOS[chave] ? papelDe(MUNDOS[chave]) : null;

  // O que o corpo é na B4: o que acontece ali e a lição; as curiosidades do corpo celeste; e a ferramenta, as etapas e o curso da área
  const leitura = (
    <>
      {papel && <p data-testid="modulo-papel">{papel}</p>}
      {curso?.pergunta && <p>{curso.pergunta}</p>}
      {curso?.titulos.length > 0 && <ol className="ficha-titulos" data-testid="curso-titulos">{curso.titulos.map((t) => <li key={t}>{t}</li>)}</ol>}
      {licao && <button type="button" onClick={() => assistirLicao(licao.id)} data-testid="ver-licao" className="ficha-acao"><Play aria-hidden="true" /><span>{aLicao}</span>{' '}<em>{tempo}</em></button>}

      {curso && (
        <section data-testid="modulo-cursos">
          <a href={curso.link} target="_blank" rel="noopener noreferrer" data-testid="fazer-curso" className="ficha-acao"><span>Fazer o curso<Aviso /></span><ExternalLink aria-hidden="true" /></a>
          <nav className="ficha-fila" aria-label="Outros cursos">
            {anterior && <button type="button" onClick={() => irPara(anterior)} data-testid="curso-anterior">← {anterior.name}</button>}
            {proximo && <button type="button" onClick={() => irPara(proximo)} data-testid="curso-próximo">{proximo.name} →</button>}
          </nav>
          {todosOsCursos}
        </section>
      )}

      <div className="ficha-itens">
        {curiosidades.length > 0 && <Item nome="Curiosidades" data-testid="curiosidades"><ul>{curiosidades.map((c) => <li key={c}>{c}</li>)}</ul></Item>}
        {ferramenta && <Item nome="Ferramenta" data-testid="modulo-ferramenta"><p>{ferramenta}</p></Item>}
        {etapas.length > 0 && <Item nome={etapas.every(({ apoio }) => apoio) ? 'Áreas de apoio' : 'Na operação'} data-testid="modulo-etapas">{etapas.map((etapa) => <Etapa key={etapa.id} etapa={etapa} />)}</Item>}
        {cursos.length > 0 && !curso && (
          <Item nome={cursos.length === 1 ? 'Curso' : 'Cursos'} data-testid="modulo-cursos">
            {cursos.map(({ nome, link }) => <a key={nome} href={link} target="_blank" rel="noopener noreferrer" data-testid="fazer-curso"><span>{nome}<Aviso /></span><ExternalLink aria-hidden="true" /></a>)}
            {todosOsCursos}
          </Item>
        )}
      </div>
    </>
  );

  // Com backend, a ficha também grava: nome, descrição, módulo e os dados da API
  const edicao = (
    <div className="space-y-3">
      <div>
        <label htmlFor="ficha-modulo" className="text-xs text-muted-foreground">Nome do módulo</label>
        <Input
          id="ficha-modulo"
          value={formData.customFields.moduleName}
          onChange={(e) => handleCustomFieldChange('moduleName', e.target.value)}
          placeholder="Ex: User Interface"
          className="mt-1 h-8 bg-muted/50"
        />
      </div>
      <div>
        <label htmlFor="ficha-descricao" className="text-xs text-muted-foreground">Descrição</label>
        <Textarea
          id="ficha-descricao"
          value={formData.description}
          onChange={(e) => handleInputChange('description', e.target.value)}
          placeholder="Descrição do objeto…"
          className="mt-1 min-h-[100px] bg-muted/50"
        />
      </div>
    </div>
  );

  const dadosDaApi = (
    <div className="space-y-3">
      {/* API Type: sem valor, só aparece para quem está editando */}
      {(isEditing || campos.apiType) && (
      <div>
        <label className="text-xs text-muted-foreground">Tipo de API</label>
        {isEditing ? (
          <Input
            value={formData.customFields.apiType}
            onChange={(e) => handleCustomFieldChange('apiType', e.target.value)}
            placeholder="Ex: REST, GraphQL"
            className="mt-1 h-8 bg-muted/50"
          />
        ) : (
          <p className="mt-1 text-sm">
            {campos.apiType}
          </p>
        )}
      </div>
      )}
      
      {/* Endpoints */}
      {(isEditing || formData.customFields.endpoints.length > 0) && (
      <div>
        <label className="text-xs text-muted-foreground flex items-center gap-1">
          <ExternalLink className="w-3 h-3" />
          Endpoints
        </label>
        <div className="mt-1 space-y-1">
          {formData.customFields.endpoints.map((endpoint, index) => (
            <div 
              key={index}
              className="flex items-center gap-2 p-2 bg-muted/30 rounded text-xs font-mono"
            >
              <span className="flex-1 truncate">{endpoint}</span>
              {isEditing && (
                <button 
                  onClick={() => handleRemoveEndpoint(index)}
                  className="text-destructive hover:text-destructive/80"
                  aria-label={`Remover ${endpoint}`}
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          ))}
          
          {isEditing && (
            <div className="flex gap-2 mt-2">
              <Input
                value={newEndpoint}
                onChange={(e) => setNewEndpoint(e.target.value)}
                placeholder="/api/endpoint"
                className="h-8 flex-1 bg-muted/50 font-mono text-xs"
                onKeyPress={(e) => e.key === 'Enter' && handleAddEndpoint()}
              />
              <Button 
                size="sm" 
                onClick={handleAddEndpoint}
                className="h-8"
              >
                Adicionar
              </Button>
            </div>
          )}
        </div>
      </div>
      )}
    </div>
  );

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-label={titulo}
      tabIndex={-1}
      data-ficha
      onKeyDown={(e) => { if (e.key === 'Escape' && !isEditing) closeInfoPopup(); }}
      className={cn('ficha', folha && 'do-mundo')}
      style={folha && { '--papel': `rgb(${folha.papel})`, '--tinta': `rgb(${folha.tinta})` }}
    >
      <header>
        <div className="min-w-0 flex-1">
          {isEditing ? (
            <Input
              value={formData.name}
              onChange={(e) => handleInputChange('name', e.target.value)}
              aria-label="Nome"
              className="h-8 text-lg font-display font-semibold bg-muted/50"
            />
          ) : (
            <>
              <h2>{folha ? campos.moduleName || titulo : titulo}</h2>
              {curso && <p className="ficha-astro">{campos.moduleName}</p>}
              {selectedObject.description && <p className="ficha-astro" data-testid="ficha-astro">{selectedObject.description}</p>}
              {campos.exemplo && <Badge variant="outline" className="mt-1 text-xs font-normal text-muted-foreground" title="Nome ilustrativo: a lista real de módulos da B4 ainda não foi informada." data-testid="modulo-exemplo">exemplo</Badge>}
            </>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {isEditing ? (
            <Button 
              variant="ghost" 
              size="icon"
              onClick={handleSave}
              disabled={isSaving || isUploading}
              className="control-btn w-10 h-10"
              aria-label="Salvar alterações"
            >
              {isSaving ? (
                <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              ) : (
                <Check className="w-4 h-4" style={{ color: '#F3AE3E' }} />
              )}
            </Button>
          ) : !somenteLeitura && !folha && (
            <Button 
              variant="ghost" 
              size="icon"
              onClick={() => setIsEditing(true)}
              className="control-btn w-10 h-10"
              aria-label="Editar ficha"
            >
              <Edit3 className="w-4 h-4" />
            </Button>
          )}
          <button type="button" onClick={closeInfoPopup} className="redondo" aria-label="Fechar ficha"><X aria-hidden="true" /></button>
        </div>
      </header>

      <div className="ficha-rolo" tabIndex={0} data-testid="ficha-rolo">
        {/* Foto do corpo. Sem foto (ou com a foto fora do ar) não sobra bloco vazio na leitura. No celular, e na tela
            baixa de um notebook, a foto sai da ficha de leitura, para o texto caber. Na edição o bloco sempre aparece: é onde se envia a imagem */}
        {((temFoto && !folha) || isEditing) && (
        <div
          data-testid="ficha-foto"
          className={cn("relative aspect-[3/1] sm:aspect-[11/5] rounded-lg overflow-hidden bg-muted/30", !isEditing && "portrait:hidden [@media(max-height:720px)]:hidden")}
        >
          {temFoto ? (
            <img 
              src={displayImage} 
              alt={selectedObject.name}
              className="w-full h-full object-cover"
              onError={() => setFotoQuebrada(displayImage)}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <Globe className="w-12 h-12 text-muted-foreground/50" />
            </div>
          )}

          {isEditing && (
            <label className="absolute inset-0 flex items-center justify-center bg-black/50 cursor-pointer opacity-0 hover:opacity-100 transition-opacity">
              <div className="flex flex-col items-center gap-2 text-white">
                <Upload className="w-6 h-6" />
                <span className="text-sm">Enviar Imagem</span>
              </div>
              <input 
                type="file" 
                accept="image/*"
                onChange={handleImageUpload}
                className="sr-only"
              />
            </label>
          )}
        </div>
        )}

        {/* Só o que vem do backend */}
        {!folha && (campos.status || selectedObject.version) && (
          <div className="flex items-center gap-2">
            {campos.status && <Badge variant="outline" className={campos.status === 'active' ? 'bg-[#F3AE3E]/20 text-[#F3AE3E] border-[#F3AE3E]/30' : 'bg-[#818181]/20 text-[#B4B4B4] border-[#818181]/30'}>{STATUS_PT[campos.status] || campos.status}</Badge>}
            {selectedObject.version && <Badge variant="outline" className="text-muted-foreground">v{selectedObject.version}</Badge>}
          </div>
        )}

        {isEditing ? edicao : leitura}
        {(isEditing || (!folha && (campos.apiType || campos.endpoints?.length > 0))) && dadosDaApi}

        {/* Orbital Parameters */}
        {!folha && selectedObject.orbitRadius && (
          <div className="space-y-2">
            <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Parâmetros Orbitais
            </h3>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="p-2 bg-muted/30 rounded">
                <span className="text-xs text-muted-foreground">Raio da Órbita</span>
                <p className="font-mono">{selectedObject.orbitRadius} AU</p>
              </div>
              <div className="p-2 bg-muted/30 rounded">
                <span className="text-xs text-muted-foreground">Velocidade</span>
                <p className="font-mono">{selectedObject.orbitSpeed || '-'}</p>
              </div>
              <div className="p-2 bg-muted/30 rounded">
                <span className="text-xs text-muted-foreground">Escala</span>
                <p className="font-mono">{selectedObject.scale || 1}x</p>
              </div>
              <div className="p-2 bg-muted/30 rounded">
                <span className="text-xs text-muted-foreground">Rotação</span>
                <p className="font-mono">{selectedObject.rotationSpeed || '-'}</p>
              </div>
            </div>
          </div>
        )}
      </div>
      {isEditing && (
        <div className="p-4 border-t border-border/30 flex gap-2">
          <Button 
            variant="outline" 
            className="flex-1"
            onClick={handleCancel}
          >
            Cancelar
          </Button>
          <Button 
            className="flex-1"
            onClick={handleSave}
            disabled={isSaving || isUploading}
          >
            {isUploading ? 'Enviando imagem...' : isSaving ? 'Salvando...' : 'Salvar Alterações'}
          </Button>
        </div>
      )}
    </div>
  );
}
