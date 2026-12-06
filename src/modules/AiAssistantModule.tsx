import * as React from 'react';
import { type ColumnDef } from '@/src/components/shared/DataTable';
import { Edit2, Eye, FileUp, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable } from '@/src/components/shared/DataTable';
import { PageHeader } from '@/src/components/shared/PageHeader';
import { StatusText } from '@/src/components/shared/StatusText';
import { Button } from '@/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog';
import { Input } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { SelectField } from '@/src/components/ui/select';
import { Switch } from '@/src/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/src/components/ui/tabs';
import { createBucketSignedUrl, supabase, uploadFileToBucket } from '@/src/lib/supabase';
import { formatDateTime, getErrorMessage, sanitizeExternalUrl } from '@/src/lib/utils';
import type { AiConversation, AiMessage, KbDocument } from '@/src/types/database';

export function AiAssistantModule() {
  const [docs, setDocs] = React.useState<KbDocument[]>([]);
  const [conversations, setConversations] = React.useState<AiConversation[]>([]);
  const [unansweredMsgs, setUnansweredMsgs] = React.useState<AiMessage[]>([]);
  const [convTable, setConvTable] = React.useState('ai_conversations');
  const [msgTable, setMsgTable] = React.useState('ai_messages');
  const [loading, setLoading] = React.useState(true);

  // KB Modal
  const [docModalOpen, setDocModalOpen] = React.useState(false);
  const [editingDoc, setEditingDoc] = React.useState<KbDocument | null>(null);
  const [dTitle, setDTitle] = React.useState('');
  const [dType, setDType] = React.useState('protocolo');
  const [dFilePath, setDFilePath] = React.useState('');
  const [dVersion, setDVersion] = React.useState('1');
  const [dApproved, setDApproved] = React.useState(false);
  const [uploadingFile, setUploadingFile] = React.useState(false);
  const [savingDoc, setSavingDoc] = React.useState(false);

  // Conversation Thread Modal
  const [selectedConv, setSelectedConv] = React.useState<AiConversation | null>(null);
  const [convMessages, setConvMessages] = React.useState<AiMessage[]>([]);
  const [loadingConvMsgs, setLoadingConvMsgs] = React.useState(false);

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    try {
      const kbRes = await supabase
        .from('kb_documents')
        .select('*')
        .order('created_at', { ascending: false });
      if (kbRes.error) throw kbRes.error;
      setDocs((kbRes.data as KbDocument[]) || []);

      // Try primary AI conversation table names gracefully
      let activeConvTable = 'ai_conversations';
      let convRes = await supabase
        .from(activeConvTable)
        .select('*, profiles:user_id(id, full_name, email)')
        .order('created_at', { ascending: false });

      if (convRes.error) {
        activeConvTable = 'assistant_conversations';
        convRes = await supabase
          .from(activeConvTable)
          .select('*, profiles:user_id(id, full_name, email)')
          .order('created_at', { ascending: false });
      }
      setConvTable(activeConvTable);
      setConversations((convRes.data as AiConversation[]) || []);

      let activeMsgTable = 'ai_messages';
      let msgRes = await supabase
        .from(activeMsgTable)
        .select('*')
        .or('unanswered.eq.true,needs_review.eq.true')
        .order('created_at', { ascending: false });

      if (msgRes.error) {
        activeMsgTable = 'assistant_messages';
        msgRes = await supabase
          .from(activeMsgTable)
          .select('*')
          .eq('unanswered', true)
          .order('created_at', { ascending: false });
      }
      setMsgTable(activeMsgTable);
      setUnansweredMsgs((msgRes.data as AiMessage[]) || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao carregar Assistente IA.'));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const openDocForm = (doc?: KbDocument) => {
    if (doc) {
      setEditingDoc(doc);
      setDTitle(doc.title);
      setDType(doc.doc_type || 'protocolo');
      setDFilePath(doc.file_path || doc.file_url || '');
      setDVersion(String(doc.version ?? 1));
      setDApproved(Boolean(doc.approved));
    } else {
      setEditingDoc(null);
      setDTitle('');
      setDType('protocolo');
      setDFilePath('');
      setDVersion('1');
      setDApproved(false);
    }
    setDocModalOpen(true);
  };

  const handleUploadKbFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    try {
      const { path } = await uploadFileToBucket('knowledge-base', file, 'docs');
      setDFilePath(path);
      toast.success('Arquivo enviado para knowledge-base.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao enviar arquivo.'));
    } finally {
      setUploadingFile(false);
      e.target.value = '';
    }
  };

  const saveDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingDoc(true);
    try {
      const payload = {
        title: dTitle.trim(),
        doc_type: dType,
        file_path: dFilePath.trim() || null,
        approved: dApproved,
        version: Number(dVersion) || 1,
      };
      if (editingDoc) {
        const { error } = await supabase
          .from('kb_documents')
          .update(payload)
          .eq('id', editingDoc.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('kb_documents').insert(payload);
        if (error) throw error;
      }
      toast.success('Documento salvo na base de conhecimento.');
      setDocModalOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao salvar documento.'));
    } finally {
      setSavingDoc(false);
    }
  };

  const deleteDoc = async (id: string) => {
    try {
      const { error } = await supabase.from('kb_documents').delete().eq('id', id);
      if (error) throw error;
      toast.success('Documento removido.');
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao remover documento.'));
    }
  };

  const openSignedKbFile = async (doc: KbDocument) => {
    const path = doc.file_path || doc.file_url;
    if (!path) return;
    try {
      const url = sanitizeExternalUrl(await createBucketSignedUrl('knowledge-base', path, 300));
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Não foi possível abrir o arquivo.'));
    }
  };

  const openConversation = async (conv: AiConversation) => {
    setSelectedConv(conv);
    setLoadingConvMsgs(true);
    try {
      const { data, error } = await supabase
        .from(msgTable)
        .select('*')
        .eq('conversation_id', conv.id)
        .order('created_at', { ascending: true });
      if (error) throw error;
      setConvMessages((data as AiMessage[]) || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao carregar mensagens da conversa.'));
    } finally {
      setLoadingConvMsgs(false);
    }
  };

  const docCols = React.useMemo<ColumnDef<KbDocument, unknown>[]>(
    () => [
      { accessorKey: 'title', header: 'Título' },
      { accessorKey: 'doc_type', header: 'Tipo' },
      {
        accessorKey: 'version',
        header: 'Versão',
        cell: ({ row }) => <span className="font-mono text-xs">v{row.original.version}</span>,
      },
      {
        accessorKey: 'approved',
        header: 'Aprovação',
        cell: ({ row }) => (
          <StatusText status={row.original.approved ? 'aprovado' : 'pendente'} />
        ),
      },
      {
        accessorKey: 'created_at',
        header: 'Criado em',
        cell: ({ row }) => (
          <span className="text-xs tabular-nums">{formatDateTime(row.original.created_at)}</span>
        ),
      },
      {
        id: 'actions',
        header: 'Ações',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center gap-1.5">
            {(row.original.file_path || row.original.file_url) && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => void openSignedKbFile(row.original)}
              >
                Arquivo
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={() => openDocForm(row.original)}>
              <Edit2 className="h-3.5 w-3.5" />
              Editar
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-[#B91C1C]"
              onClick={() => void deleteDoc(row.original.id)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        ),
      },
    ],
    []
  );

  const convCols = React.useMemo<ColumnDef<AiConversation, unknown>[]>(
    () => [
      {
        accessorKey: 'created_at',
        header: 'Data',
        cell: ({ row }) => (
          <span className="text-xs tabular-nums">{formatDateTime(row.original.created_at)}</span>
        ),
      },
      {
        accessorKey: 'profiles.full_name',
        header: 'Usuário',
        cell: ({ row }) =>
          row.original.profiles?.full_name || row.original.profiles?.email || row.original.user_id || '—',
      },
      {
        accessorKey: 'title',
        header: 'Assunto / Título',
        cell: ({ row }) => row.original.title || 'Conversa sem título',
      },
      {
        id: 'actions',
        header: 'Ações',
        enableSorting: false,
        cell: ({ row }) => (
          <Button variant="outline" size="sm" onClick={() => void openConversation(row.original)}>
            <Eye className="h-3.5 w-3.5" />
            Ver mensagens
          </Button>
        ),
      },
    ],
    [msgTable]
  );

  const msgCols = React.useMemo<ColumnDef<AiMessage, unknown>[]>(
    () => [
      {
        accessorKey: 'created_at',
        header: 'Data',
        cell: ({ row }) => (
          <span className="text-xs tabular-nums">{formatDateTime(row.original.created_at)}</span>
        ),
      },
      {
        accessorKey: 'content',
        header: 'Pergunta sem resposta',
        cell: ({ row }) => (
          <p className="max-w-xl text-sm text-[#18241E]">{row.original.content}</p>
        ),
      },
      {
        accessorKey: 'conversation_id',
        header: 'Conversa',
        cell: ({ row }) => (
          <span className="font-mono text-xs text-[#5C6B63]">
            {row.original.conversation_id.slice(0, 8)}
          </span>
        ),
      },
    ],
    []
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assistente IA"
        description="Gerencie documentos da base de conhecimento (knowledge-base), conversas e perguntas sem resposta."
        actions={
          <Button variant="outline" size="sm" onClick={() => void loadAll()} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </Button>
        }
      />

      <Tabs defaultValue="kb">
        <TabsList>
          <TabsTrigger value="kb">Base de Conhecimento ({docs.length})</TabsTrigger>
          <TabsTrigger value="conversas">Conversas ({conversations.length})</TabsTrigger>
          <TabsTrigger value="sem_resposta">
            Sem resposta ({unansweredMsgs.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="kb">
          <DataTable
            data={docs}
            columns={docCols}
            loading={loading}
            csvFilename="hayye-kb-documentos"
            toolbarExtra={
              <Button size="sm" onClick={() => openDocForm()}>
                <Plus className="h-3.5 w-3.5" />
                Novo documento
              </Button>
            }
          />
        </TabsContent>

        <TabsContent value="conversas">
          <DataTable
            data={conversations}
            columns={convCols}
            loading={loading}
            csvFilename={`hayye-${convTable}`}
          />
        </TabsContent>

        <TabsContent value="sem_resposta">
          <DataTable
            data={unansweredMsgs}
            columns={msgCols}
            loading={loading}
            csvFilename="hayye-ia-sem-resposta"
            emptyTitle="Nenhuma mensagem sem resposta"
            emptyDescription="Perguntas sinalizadas como sem resposta pela assistente aparecerão aqui para melhoria da base."
          />
        </TabsContent>
      </Tabs>

      {/* KB Document Modal */}
      <Dialog open={docModalOpen} onOpenChange={setDocModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingDoc ? 'Editar documento KB' : 'Novo documento KB'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={saveDoc} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Título *</Label>
              <Input required value={dTitle} onChange={(e) => setDTitle(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Tipo</Label>
                <SelectField value={dType} onChange={(e) => setDType(e.target.value)}>
                  <option value="protocolo">Protocolo</option>
                  <option value="produto">Produto / Ficha técnica</option>
                  <option value="faq">FAQ / Políticas</option>
                  <option value="artigo">Artigo científico</option>
                </SelectField>
              </div>
              <div className="space-y-1.5">
                <Label>Versão</Label>
                <Input
                  type="number"
                  min="1"
                  value={dVersion}
                  onChange={(e) => setDVersion(e.target.value)}
                  className="font-mono"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Arquivo (bucket knowledge-base)</Label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E6DFD1] bg-white px-3 py-1.5 text-xs font-medium text-[#163A2B] hover:bg-[#FBF8F2]">
                  <FileUp className="h-3.5 w-3.5" />
                  {uploadingFile ? 'Enviando...' : 'Upload arquivo'}
                  <input
                    type="file"
                    accept=".pdf,.txt,.md,.doc,.docx,.csv"
                    className="hidden"
                    disabled={uploadingFile}
                    onChange={(e) => void handleUploadKbFile(e)}
                  />
                </label>
              </div>
              <Input
                value={dFilePath}
                onChange={(e) => setDFilePath(e.target.value)}
                placeholder="Caminho no bucket knowledge-base"
                className="font-mono text-xs"
              />
            </div>

            <label className="flex items-center justify-between rounded-lg border border-[#EFEAE0] px-3 py-2 text-xs font-medium">
              Documento aprovado para uso na IA
              <Switch checked={dApproved} onCheckedChange={setDApproved} />
            </label>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDocModalOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={savingDoc}>
                {savingDoc ? 'Salvando...' : 'Salvar'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Conversation Thread Modal */}
      <Dialog open={!!selectedConv} onOpenChange={(o) => !o && setSelectedConv(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{selectedConv?.title || 'Histórico da conversa'}</DialogTitle>
            <DialogDescription>
              {selectedConv?.profiles?.full_name || selectedConv?.user_id} ·{' '}
              {formatDateTime(selectedConv?.created_at)}
            </DialogDescription>
          </DialogHeader>

          <div className="max-h-[400px] overflow-y-auto space-y-2.5">
            {loadingConvMsgs ? (
              <p className="text-xs text-[#5C6B63]">Carregando mensagens...</p>
            ) : convMessages.length === 0 ? (
              <p className="text-xs text-[#5C6B63]">Nenhuma mensagem encontrada.</p>
            ) : (
              convMessages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-lg border p-3 text-sm ${
                    m.role === 'user'
                      ? 'border-[#E6DFD1] bg-[#FBF8F2]'
                      : 'border-[#163A2B]/20 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] text-[#5C6B63] mb-1">
                    <span className="font-semibold uppercase text-[#163A2B]">{m.role}</span>
                    <span className="tabular-nums">{formatDateTime(m.created_at)}</span>
                  </div>
                  <p className="whitespace-pre-wrap text-[#18241E]">{m.content}</p>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
