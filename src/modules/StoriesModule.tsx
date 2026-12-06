import * as React from 'react';
import { type ColumnDef } from '@/src/components/shared/DataTable';
import {
  AlertTriangle,
  Check,
  Edit3,
  Eye,
  RefreshCw,
  Star,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { DataTable } from '@/src/components/shared/DataTable';
import { PageHeader } from '@/src/components/shared/PageHeader';
import { StatusText } from '@/src/components/shared/StatusText';
import { Button } from '@/src/components/ui/button';
import { Checkbox } from '@/src/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog';
import { Label } from '@/src/components/ui/label';
import { SelectField } from '@/src/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/src/components/ui/tabs';
import { Textarea } from '@/src/components/ui/input';
import { createBucketSignedUrl, supabase } from '@/src/lib/supabase';
import { formatDateTime, getErrorMessage, sanitizeExternalUrl } from '@/src/lib/utils';
import type { Testimonial, TestimonialReport } from '@/src/types/database';

export function StoriesModule() {
  const [testimonials, setTestimonials] = React.useState<Testimonial[]>([]);
  const [reports, setReports] = React.useState<TestimonialReport[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [statusFilter, setStatusFilter] = React.useState('pendente');

  // Moderation modal
  const [selected, setSelected] = React.useState<Testimonial | null>(null);
  const [signedMediaUrl, setSignedMediaUrl] = React.useState<string | null>(null);
  const [loadingMedia, setLoadingMedia] = React.useState(false);
  const [modNote, setModNote] = React.useState('');
  const [checkNoCure, setCheckNoCure] = React.useState(false);
  const [checkNoTherapy, setCheckNoTherapy] = React.useState(false);
  const [checkNoThirdParty, setCheckNoThirdParty] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    try {
      let tQuery = supabase
        .from('testimonials')
        .select('*, profiles:user_id(id, full_name, email)')
        .order('created_at', { ascending: false });

      if (statusFilter) {
        tQuery = tQuery.eq('status', statusFilter);
      }

      const [tRes, rRes] = await Promise.all([
        tQuery,
        supabase
          .from('testimonial_reports')
          .select(
            '*, testimonials:testimonial_id(id, title, content, status, user_id), profiles:reporter_id(id, full_name, email)'
          )
          .order('created_at', { ascending: false }),
      ]);

      if (tRes.error) throw tRes.error;
      setTestimonials((tRes.data as Testimonial[]) || []);
      setReports((rRes.data as TestimonialReport[]) || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao carregar histórias e denúncias.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const openModeration = async (item: Testimonial) => {
    setSelected(item);
    setModNote(item.moderation_note || '');
    setCheckNoCure(false);
    setCheckNoTherapy(false);
    setCheckNoThirdParty(false);
    setSignedMediaUrl(null);

    const path = item.media_path || item.media_url;
    if (path) {
      setLoadingMedia(true);
      try {
        const url = await createBucketSignedUrl('testimonials', path, 300);
        setSignedMediaUrl(sanitizeExternalUrl(url));
      } catch (err) {
        toast.error(getErrorMessage(err, 'Não foi possível carregar a mídia assinada.'));
      } finally {
        setLoadingMedia(false);
      }
    }
  };

  const handleModerate = async (status: 'aprovado' | 'reprovado' | 'ajuste') => {
    if (!selected) return;
    if (status === 'aprovado' && !(checkNoCure && checkNoTherapy && checkNoThirdParty)) {
      toast.error('Marque os 3 itens do checklist regulatório antes de aprovar.');
      return;
    }
    if ((status === 'reprovado' || status === 'ajuste') && !modNote.trim()) {
      toast.error('Informe uma nota explicando a reprovação ou o ajuste necessário.');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.rpc('admin_moderate_testimonial', {
        p_id: selected.id,
        p_status: status,
        p_note: modNote.trim() || null,
      });
      if (error) throw error;

      toast.success(`História atualizada para "${status}".`);
      setSelected(null);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao moderar história.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleFeatured = async (item: Testimonial) => {
    const current = Boolean(item.is_featured ?? item.featured);
    try {
      const { error } = await supabase
        .from('testimonials')
        .update({ is_featured: !current })
        .eq('id', item.id);
      if (error) throw error;
      toast.success(!current ? 'Marcado como destaque.' : 'Removido dos destaques.');
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao atualizar destaque.'));
    }
  };

  const testimonialCols = React.useMemo<ColumnDef<Testimonial, unknown>[]>(
    () => [
      {
        accessorKey: 'profiles.full_name',
        header: 'Autor',
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-[#18241E]">
              {row.original.profiles?.full_name || row.original.user_id}
            </p>
            <p className="text-xs text-[#5C6B63]">{row.original.profiles?.email}</p>
          </div>
        ),
      },
      {
        accessorKey: 'content',
        header: 'História',
        cell: ({ row }) => (
          <p className="max-w-md truncate text-xs text-[#18241E]">
            {row.original.title ? <strong>{row.original.title}: </strong> : null}
            {row.original.content}
          </p>
        ),
      },
      {
        id: 'consents',
        header: 'Consentimentos',
        cell: ({ row }) => {
          const t = row.original;
          const items = [
            t.consent_terms ? 'Termos' : null,
            t.consent_marketing ? 'Marketing' : null,
            t.consent_image ? 'Imagem' : null,
            t.consent_health_data ? 'Dados saúde' : null,
          ].filter(Boolean);
          return (
            <span className="text-xs text-[#5C6B63]">
              {items.length > 0 ? items.join(' · ') : 'Verificar no detalhe'}
            </span>
          );
        },
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusText status={row.original.status} />,
      },
      {
        id: 'actions',
        header: 'Ações',
        enableSorting: false,
        cell: ({ row }) => {
          const t = row.original;
          const featured = Boolean(t.is_featured ?? t.featured);
          return (
            <div className="flex items-center gap-1.5">
              <Button variant="outline" size="sm" onClick={() => void openModeration(t)}>
                <Eye className="h-3.5 w-3.5" />
                Moderar
              </Button>
              <Button
                variant={featured ? 'gold' : 'ghost'}
                size="icon"
                className="h-8 w-8"
                onClick={() => void handleToggleFeatured(t)}
                title={featured ? 'Remover destaque' : 'Marcar destaque'}
              >
                <Star className="h-3.5 w-3.5" />
              </Button>
            </div>
          );
        },
      },
    ],
    []
  );

  const reportCols = React.useMemo<ColumnDef<TestimonialReport, unknown>[]>(
    () => [
      {
        accessorKey: 'created_at',
        header: 'Data',
        cell: ({ row }) => (
          <span className="text-xs tabular-nums">{formatDateTime(row.original.created_at)}</span>
        ),
      },
      {
        accessorKey: 'reason',
        header: 'Motivo da denúncia',
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-[#B91C1C]">{row.original.reason}</p>
            {row.original.details && (
              <p className="text-xs text-[#5C6B63]">{row.original.details}</p>
            )}
          </div>
        ),
      },
      {
        accessorKey: 'testimonials.content',
        header: 'História denunciada',
        cell: ({ row }) => (
          <p className="max-w-sm truncate text-xs text-[#18241E]">
            {row.original.testimonials?.content || row.original.testimonial_id}
          </p>
        ),
      },
      {
        accessorKey: 'profiles.full_name',
        header: 'Denunciante',
        cell: ({ row }) =>
          row.original.profiles?.full_name || row.original.reporter_id || 'Anônimo',
      },
      {
        id: 'actions',
        header: 'Ações',
        enableSorting: false,
        cell: ({ row }) =>
          row.original.testimonials ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => void openModeration(row.original.testimonials!)}
            >
              <Eye className="h-3.5 w-3.5" />
              Revisar história
            </Button>
          ) : null,
      },
    ],
    []
  );

  const isVideo =
    selected?.media_type?.startsWith('video') ||
    signedMediaUrl?.match(/\.(mp4|webm|mov)(\?|$)/i);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Histórias (Moderação)"
        description="Modere relatos com mídia assinada, consentimentos visíveis e checklist de conformidade."
        actions={
          <Button variant="outline" size="sm" onClick={() => void loadData()} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </Button>
        }
      />

      {/* Permanent Checklist Banner */}
      <div className="rounded-xl border border-[#C9A35A]/45 bg-[#FFFDF8] p-4 text-xs text-[#163A2B]">
        <p className="font-semibold">Checklist obrigatório de moderação</p>
        <p className="mt-1 text-[#5C6B63]">
          Antes de aprovar qualquer relato: confirme{' '}
          <strong className="text-[#163A2B]">sem promessa de cura</strong> ·{' '}
          <strong className="text-[#163A2B]">sem alegação terapêutica</strong> ·{' '}
          <strong className="text-[#163A2B]">sem dados de terceiros</strong>.
        </p>
      </div>

      <Tabs defaultValue="fila">
        <TabsList>
          <TabsTrigger value="fila">Fila de moderação ({testimonials.length})</TabsTrigger>
          <TabsTrigger value="denuncias">
            <AlertTriangle className="mr-1.5 h-3.5 w-3.5 text-[#B45309]" />
            Denúncias ({reports.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="fila">
          <DataTable
            data={testimonials}
            columns={testimonialCols}
            loading={loading}
            csvFilename="hayye-historias"
            searchPlaceholder="Buscar relato ou autor..."
            toolbarExtra={
              <SelectField
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-[170px] text-xs"
              >
                <option value="pendente">Pendentes</option>
                <option value="aprovado">Aprovados</option>
                <option value="ajuste">Solicitado ajuste</option>
                <option value="reprovado">Reprovados</option>
                <option value="">Todos os status</option>
              </SelectField>
            }
          />
        </TabsContent>

        <TabsContent value="denuncias">
          <DataTable
            data={reports}
            columns={reportCols}
            loading={loading}
            csvFilename="hayye-denuncias-historias"
            searchPlaceholder="Buscar denúncia..."
            emptyTitle="Nenhuma denúncia registrada"
            emptyDescription="Relatos sinalizados pela comunidade aparecerão nesta aba."
          />
        </TabsContent>
      </Tabs>

      {/* Moderation Modal */}
      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Moderação de história</DialogTitle>
            <DialogDescription>
              {selected?.profiles?.full_name} · {formatDateTime(selected?.created_at)}
            </DialogDescription>
          </DialogHeader>

          {selected && (
            <div className="space-y-4">
              {/* Story Content */}
              <div className="rounded-lg border border-[#E6DFD1] bg-[#FBF8F2] p-4 space-y-1.5">
                {selected.title && (
                  <p className="font-serif text-base font-semibold text-[#163A2B]">
                    {selected.title}
                  </p>
                )}
                <p className="text-sm text-[#18241E] whitespace-pre-wrap leading-relaxed">
                  {selected.content}
                </p>
              </div>

              {/* Media via signed URL */}
              {(selected.media_path || selected.media_url) && (
                <div className="space-y-1.5">
                  <Label>Mídia anexada (bucket testimonials)</Label>
                  {loadingMedia ? (
                    <p className="text-xs text-[#5C6B63]">Carregando mídia assinada...</p>
                  ) : signedMediaUrl ? (
                    <div className="overflow-hidden rounded-lg border border-[#E6DFD1] bg-black/5">
                      {isVideo ? (
                        <video src={signedMediaUrl} controls className="max-h-72 w-full" />
                      ) : (
                        <img
                          src={signedMediaUrl}
                          alt="Mídia da história"
                          referrerPolicy="no-referrer"
                          className="mx-auto max-h-72 object-contain"
                        />
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-[#B91C1C]">Falha ao gerar URL assinada.</p>
                  )}
                </div>
              )}

              {/* Consents Visible */}
              <div className="rounded-lg border border-[#EFEAE0] p-3.5 space-y-2">
                <p className="text-xs font-semibold text-[#163A2B]">Consentimentos do autor</p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <ConsentBadge label="Termos de uso" value={selected.consent_terms} />
                  <ConsentBadge label="Uso em marketing" value={selected.consent_marketing} />
                  <ConsentBadge label="Uso de imagem/vídeo" value={selected.consent_image} />
                  <ConsentBadge
                    label="Dados sensíveis de saúde"
                    value={selected.consent_health_data}
                  />
                </div>
              </div>

              {/* Editorial Checklist */}
              <div className="rounded-lg border border-[#E6DFD1] bg-[#FAF7F0] p-3.5 space-y-2.5">
                <p className="text-xs font-semibold text-[#163A2B]">
                  Checklist de conformidade para aprovação
                </p>
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <Checkbox
                    checked={checkNoCure}
                    onCheckedChange={(v) => setCheckNoCure(Boolean(v))}
                  />
                  Sem promessa de cura
                </label>
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <Checkbox
                    checked={checkNoTherapy}
                    onCheckedChange={(v) => setCheckNoTherapy(Boolean(v))}
                  />
                  Sem alegação terapêutica
                </label>
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <Checkbox
                    checked={checkNoThirdParty}
                    onCheckedChange={(v) => setCheckNoThirdParty(Boolean(v))}
                  />
                  Sem dados de terceiros
                </label>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="mod-note">Nota da moderação</Label>
                <Textarea
                  id="mod-note"
                  value={modNote}
                  onChange={(e) => setModNote(e.target.value)}
                  placeholder="Obrigatório ao solicitar ajuste ou reprovar..."
                />
              </div>

              <DialogFooter className="gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={submitting}
                  onClick={() => void handleModerate('ajuste')}
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Solicitar ajuste
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={submitting}
                  onClick={() => void handleModerate('reprovado')}
                >
                  <X className="h-3.5 w-3.5" />
                  Reprovar
                </Button>
                <Button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleModerate('aprovado')}
                >
                  <Check className="h-3.5 w-3.5" />
                  Aprovar
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ConsentBadge({ label, value }: { label: string; value?: boolean | null }) {
  return (
    <div className="flex items-center justify-between rounded-md border border-[#EFEAE0] bg-white px-2.5 py-1.5">
      <span className="text-[#5C6B63]">{label}</span>
      <span
        className={`font-medium ${
          value === true
            ? 'text-[#15803D]'
            : value === false
            ? 'text-[#B91C1C]'
            : 'text-[#8A9790]'
        }`}
      >
        {value === true ? 'Aceito' : value === false ? 'Não aceito' : 'Não informado'}
      </span>
    </div>
  );
}
