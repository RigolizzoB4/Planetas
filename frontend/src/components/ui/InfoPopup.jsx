import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  X, 
  Save, 
  Upload, 
  ExternalLink, 
  Server,
  Globe,
  Tag,
  Edit3,
  Check
} from 'lucide-react';
import { Button } from './button';
import { Input } from './input';
import { Textarea } from './textarea';
import { Badge } from './badge';
import { ScrollArea } from './scroll-area';
import { Separator } from './separator';
import { useSolarSystemStore } from '../../store/solarSystemStore';
import { cn } from '../../lib/utils';
import { TIPO_PT, STATUS_PT } from '../../lib/rotulos';
import { toast } from 'sonner';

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

export default function InfoPopup() {
  const { 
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

  // Miniaturas do Wikimedia Commons. Ele só serve larguras fixas (330 é uma delas; 320 responde erro 400)
  const planetImages = {
    Sun: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b4/The_Sun_by_the_Atmospheric_Imaging_Assembly_of_NASA%27s_Solar_Dynamics_Observatory_-_20100819.jpg/330px-The_Sun_by_the_Atmospheric_Imaging_Assembly_of_NASA%27s_Solar_Dynamics_Observatory_-_20100819.jpg',
    Mercury: 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4a/Mercury_in_true_color.jpg/330px-Mercury_in_true_color.jpg',
    Venus: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/08/Venus_from_Mariner_10.jpg/330px-Venus_from_Mariner_10.jpg',
    Earth: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/cb/The_Blue_Marble_%28remastered%29.jpg/330px-The_Blue_Marble_%28remastered%29.jpg',
    Mars: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/02/OSIRIS_Mars_true_color.jpg/330px-OSIRIS_Mars_true_color.jpg',
    Jupiter: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c1/Jupiter_New_Horizons.jpg/330px-Jupiter_New_Horizons.jpg',
    Saturn: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c7/Saturn_during_Equinox.jpg/330px-Saturn_during_Equinox.jpg',
    Uranus: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3d/Uranus2.jpg/330px-Uranus2.jpg',
    Neptune: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/56/Neptune_Full.jpg/330px-Neptune_Full.jpg'
  };

  const apiBaseUrl = process.env.REACT_APP_BACKEND_URL || '';
  const displayImage = formData.imageUrl
    ? (formData.imageUrl.startsWith('/') ? `${apiBaseUrl}${formData.imageUrl}` : formData.imageUrl)
    : (planetImages[selectedObject.sceneKey || selectedObject.name] || null);
  const campos = selectedObject.customFields || {};

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-label={selectedObject.name}
      tabIndex={-1}
      data-ficha
      // No celular a ficha é uma folha na parte de baixo, acima dos controles: a cena continua visível em cima
      className="fixed left-2 right-2 bottom-36 h-[44vh] sm:left-auto sm:right-4 sm:top-20 sm:bottom-20 sm:w-96 sm:h-auto z-50 animate-slide-in"
    >
      <div className="glass-panel h-full flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border/30">
          <div className="flex items-center gap-3">
            <div 
              className="w-4 h-4 rounded-full"
              style={{ 
                backgroundColor: '#F3AE3E',
                boxShadow: '0 0 10px #F3AE3E30'
              }}
            />
            {isEditing ? (
              <Input
                value={formData.name}
                onChange={(e) => handleInputChange('name', e.target.value)}
                className="h-8 text-lg font-display font-semibold bg-muted/50"
              />
            ) : (
              <h2 className="text-lg font-display font-semibold text-foreground">
                {selectedObject.name}
              </h2>
            )}
          </div>
          
          <div className="flex items-center gap-2">
            {isEditing ? (
              <Button 
                variant="ghost" 
                size="icon"
                onClick={handleSave}
                disabled={isSaving || isUploading}
                className="control-btn w-8 h-8"
                aria-label="Salvar alterações"
              >
                {isSaving ? (
                  <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Check className="w-4 h-4" style={{ color: '#F3AE3E' }} />
                )}
              </Button>
            ) : !somenteLeitura && (
              <Button 
                variant="ghost" 
                size="icon"
                onClick={() => setIsEditing(true)}
                className="control-btn w-8 h-8"
                aria-label="Editar ficha"
              >
                <Edit3 className="w-4 h-4" />
              </Button>
            )}
            <Button 
              variant="ghost" 
              size="icon"
              onClick={closeInfoPopup}
              className="control-btn w-8 h-8"
              aria-label="Fechar ficha"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>
        
        {/* Content */}
        <ScrollArea className="flex-1 custom-scrollbar" viewportProps={{ tabIndex: 0 }}>
          <div className="p-4 space-y-4">
            {/* Image */}
            <div className="relative aspect-[3/1] sm:aspect-video rounded-lg overflow-hidden bg-muted/30">
              {displayImage && displayImage !== fotoQuebrada ? (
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
                    className="hidden"
                  />
                </label>
              )}
            </div>
            
            {/* Type Badge */}
            <div className="flex items-center gap-2">
              <Badge variant="outline">
                {TIPO_PT[selectedObject.type] || selectedObject.type}
              </Badge>
              {selectedObject.customFields?.status && (
                <Badge 
                  variant="outline" 
                  className={cn(
                    selectedObject.customFields.status === 'active' 
                      ? 'bg-[#F3AE3E]/20 text-[#F3AE3E] border-[#F3AE3E]/30'
                      : 'bg-[#818181]/20 text-[#818181] border-[#818181]/30'
                  )}
                >
                  {STATUS_PT[selectedObject.customFields.status] || selectedObject.customFields.status}
                </Badge>
              )}
              {selectedObject.version && (
                <Badge variant="outline" className="text-muted-foreground">
                  v{selectedObject.version}
                </Badge>
              )}
            </div>
            
            {/* Description */}
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Descrição
              </label>
              {isEditing ? (
                <Textarea
                  value={formData.description}
                  onChange={(e) => handleInputChange('description', e.target.value)}
                  placeholder="Descrição do objeto..."
                  className="mt-1 min-h-[100px] bg-muted/50"
                />
              ) : (
                <p className="mt-1 text-sm text-foreground/80 leading-relaxed">
                  {selectedObject.description || 'Sem descrição disponível.'}
                </p>
              )}
            </div>
            
            <Separator className="bg-border/30" />
            
            {/* Custom Fields - Module Info */}
            <div className="space-y-3">
              <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                <Server className="w-3 h-3" />
                Informações do Módulo
              </h3>
              
              {/* Module Name */}
              <div>
                <label className="text-xs text-muted-foreground">Nome do Módulo</label>
                {isEditing ? (
                  <Input
                    value={formData.customFields.moduleName}
                    onChange={(e) => handleCustomFieldChange('moduleName', e.target.value)}
                    placeholder="Ex: User Interface"
                    className="mt-1 h-8 bg-muted/50"
                  />
                ) : (
                  <div className="mt-1 text-sm font-medium flex items-center gap-2">
                    {campos.moduleName || '-'}
                    {campos.exemplo && (
                      <Badge
                        variant="outline"
                        className="text-[10px] font-normal text-muted-foreground"
                        title="Nome ilustrativo: a lista real de módulos da B4 ainda não foi informada."
                        data-testid="modulo-exemplo"
                      >
                        exemplo
                      </Badge>
                    )}
                  </div>
                )}
              </div>
              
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
            
            {/* Orbital Parameters */}
            {selectedObject.orbitRadius && (
              <div className="space-y-2">
                <Separator className="bg-border/30" />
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
        </ScrollArea>
        
        {/* Footer */}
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
    </div>
  );
}
