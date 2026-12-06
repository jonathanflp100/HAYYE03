import * as React from 'react';
import { type ColumnDef } from '@/src/components/shared/DataTable';
import { Edit2, ExternalLink, ImagePlus, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable } from '@/src/components/shared/DataTable';
import { PageHeader } from '@/src/components/shared/PageHeader';
import { StatusText } from '@/src/components/shared/StatusText';
import { Button } from '@/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog';
import { Input, Textarea } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { Switch } from '@/src/components/ui/switch';
import { supabase, uploadFileToBucket } from '@/src/lib/supabase';
import {
  extractYouTubeId,
  formatDateTime,
  getErrorMessage,
  sanitizeExternalUrl,
  slugify,
} from '@/src/lib/utils';
import type { ContentItem } from '@/src/types/database';

export function ContentsModule() {
  const [contents, setContents] = React.useState<ContentItem[]>([]);
  const [loading, setLoading] = React.useState(true);

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<ContentItem | null>(null);
  const [title, setTitle] = React.useState('');
  const [slug, setSlug] = React.useState('');
  const [category, setCategory] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [coverUrl, setCoverUrl] = React.useState('');
  const [youtubeUrl, setYoutubeUrl] = React.useState('');
  const [published, setPublished] = React.useState(false);
  const [uploadingCover, setUploadingCover] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const loadContents = React.useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('contents')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      setContents((data as ContentItem[]) || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao carregar conteúdos.'));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadContents();
  }, [loadContents]);

  const openForm = (item?: ContentItem) => {
    if (item) {
      setEditing(item);
      setTitle(item.title);
      setSlug(item.slug || '');
      setCategory(item.category || '');
      setDescription(item.description || '');
      setCoverUrl(item.cover_url || '');
      setYoutubeUrl(item.youtube_url || '');
      setPublished(Boolean(item.published));
    } else {
      setEditing(null);
      setTitle('');
      setSlug('');
      setCategory('');
      setDescription('');
      setCoverUrl('');
      setYoutubeUrl('');
      setPublished(false);
    }
    setModalOpen(true);
  };

  const handleUploadCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    try {
      const { publicUrl } = await uploadFileToBucket('content-covers', file, 'covers');
      setCoverUrl(publicUrl);
      toast.success('Capa enviada para content-covers.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao enviar capa.'));
    } finally {
      setUploadingCover(false);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        slug: (slug.trim() || slugify(title)).trim(),
        category: category.trim() || null,
        description: description.trim() || null,
        cover_url: coverUrl.trim() || null,
        youtube_url: youtubeUrl.trim() || null,
        published,
      };
      if (editing) {
        const { error } = await supabase.from('contents').update(payload).eq('id', editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('contents').insert(payload);
        if (error) throw error;
      }
      toast.success(editing ? 'Conteúdo atualizado.' : 'Conteúdo criado.');
      setModalOpen(false);
      await loadContents();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao salvar conteúdo.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: ContentItem) => {
    try {
      const { error } = await supabase.from('contents').delete().eq('id', item.id);
      if (error) throw error;
      toast.success('Conteúdo removido.');
      await loadContents();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao remover conteúdo.'));
    }
  };

  const columns = React.useMemo<ColumnDef<ContentItem, unknown>[]>(
    () => [
      {
        accessorKey: 'title',
        header: 'Conteúdo',
        cell: ({ row }) => (
          <div className="flex items-center gap-3">
            {row.original.cover_url ? (
              <img
                src={row.original.cover_url}
                alt={row.original.title}
                referrerPolicy="no-referrer"
                className="h-10 w-16 shrink-0 rounded-md border border-[#E6DFD1] object-cover"
              />
            ) : (
              <div className="h-10 w-16 shrink-0 rounded-md border border-[#E6DFD1] bg-[#FAF7F0] flex items-center justify-center text-[10px] text-[#8A9790]">
                Sem capa
              </div>
            )}
            <div>
              <p className="font-medium text-[#18241E]">{row.original.title}</p>
              <p className="text-xs text-[#5C6B63]">{row.original.category || 'Geral'}</p>
            </div>
          </div>
        ),
      },
      {
        accessorKey: 'youtube_url',
        header: 'YouTube',
        cell: ({ row }) => {
          const safeUrl = sanitizeExternalUrl(row.original.youtube_url);
          if (!safeUrl) return <span className="text-xs text-[#8A9790]">—</span>;
          return (
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#163A2B] hover:underline"
            >
              Abrir vídeo
              <ExternalLink className="h-3 w-3" />
            </a>
          );
        },
      },
      {
        accessorKey: 'published',
        header: 'Publicação',
        cell: ({ row }) => (
          <StatusText status={row.original.published ? 'publicado' : 'rascunho'} />
        ),
      },
      {
        accessorKey: 'created_at',
        header: 'Criado em',
        cell: ({ row }) => (
          <span className="text-xs text-[#5C6B63] tabular-nums">
            {formatDateTime(row.original.created_at)}
          </span>
        ),
      },
      {
        id: 'actions',
        header: 'Ações',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="sm" onClick={() => openForm(row.original)}>
              <Edit2 className="h-3.5 w-3.5" />
              Editar
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-[#B91C1C]"
              onClick={() => void handleDelete(row.original)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        ),
      },
    ],
    []
  );

  const ytId = extractYouTubeId(youtubeUrl);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Conteúdos"
        description="Gerencie vídeos educacionais, capas no bucket content-covers e status de publicação."
        actions={
          <Button variant="outline" size="sm" onClick={() => void loadContents()} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </Button>
        }
      />

      <DataTable
        data={contents}
        columns={columns}
        loading={loading}
        csvFilename="hayye-conteudos"
        searchPlaceholder="Buscar conteúdo..."
        toolbarExtra={
          <Button size="sm" onClick={() => openForm()}>
            <Plus className="h-3.5 w-3.5" />
            Novo conteúdo
          </Button>
        }
      />

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing ? 'Editar conteúdo' : 'Novo conteúdo'}</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Título *</Label>
                <Input
                  required
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (!editing) setSlug(slugify(e.target.value));
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Categoria</Label>
                <Input
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Ex: Saúde Integrativa"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Descrição</Label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Capa (bucket content-covers)</Label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E6DFD1] bg-white px-3 py-1.5 text-xs font-medium text-[#163A2B] hover:bg-[#FBF8F2]">
                  <ImagePlus className="h-3.5 w-3.5" />
                  {uploadingCover ? 'Enviando...' : 'Upload capa'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploadingCover}
                    onChange={(e) => void handleUploadCover(e)}
                  />
                </label>
              </div>
              <Input
                value={coverUrl}
                onChange={(e) => setCoverUrl(e.target.value)}
                placeholder="URL da imagem de capa"
              />
              {coverUrl && (
                <img
                  src={coverUrl}
                  alt="Preview da capa"
                  referrerPolicy="no-referrer"
                  className="h-32 w-full rounded-lg border border-[#E6DFD1] object-cover"
                />
              )}
            </div>

            <div className="space-y-2">
              <Label>Link do YouTube</Label>
              <Input
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
              />
              {ytId && (
                <div className="overflow-hidden rounded-lg border border-[#E6DFD1]">
                  <iframe
                    src={`https://www.youtube.com/embed/${ytId}`}
                    title="Preview YouTube"
                    className="aspect-video w-full"
                    allowFullScreen
                  />
                </div>
              )}
            </div>

            <label className="flex items-center justify-between rounded-lg border border-[#EFEAE0] px-3 py-2 text-xs font-medium">
              Publicado na plataforma
              <Switch checked={published} onCheckedChange={setPublished} />
            </label>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Salvando...' : 'Salvar conteúdo'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
