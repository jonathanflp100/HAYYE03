import * as React from 'react';
import { type ColumnDef } from '@/src/components/shared/DataTable';
import { Check, ExternalLink, FileText, RefreshCw, X } from 'lucide-react';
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
import { Textarea } from '@/src/components/ui/textarea';
import { Label } from '@/src/components/ui/label';
import { SelectField } from '@/src/components/ui/select';
import { createBucketSignedUrl, supabase } from '@/src/lib/supabase';
import { formatDateTime, getErrorMessage, sanitizeExternalUrl } from '@/src/lib/utils';
import type { ProfessionalApplication } from '@/src/types/database';

export function ProfessionalsApprovalModule() {
  const [applications, setApplications] = React.useState<ProfessionalApplication[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [statusFilter, setStatusFilter] = React.useState('pendente');

  // Document viewer
  const [docModalApp, setDocModalApp] = React.useState<ProfessionalApplication | null>(null);
  const [signedDocUrl, setSignedDocUrl] = React.useState<string | null>(null);
  const [loadingDoc, setLoadingDoc] = React.useState(false);

  // Review modal
  const [reviewTarget, setReviewTarget] = React.useState<{
    app: ProfessionalApplication;
    approve: boolean;
  } | null>(null);
  const [reason, setReason] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);

  const loadApplications = React.useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('professional_applications')
        .select('*, profiles:user_id(id, full_name, email, phone, cpf)')
        .order('created_at', { ascending: false });

      if (statusFilter) {
        query = query.eq('status', statusFilter);
      }

      const { data, error } = await query;
      if (error) throw error;
      setApplications((data as ProfessionalApplication[]) || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao carregar solicitações profissionais.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  React.useEffect(() => {
    void loadApplications();
  }, [loadApplications]);

  const handleViewDocument = async (app: ProfessionalApplication) => {
    const path = app.document_path || app.document_url;
    if (!path) {
      toast.error('Esta solicitação não possui documento anexado.');
      return;
    }

    setDocModalApp(app);
    setSignedDocUrl(null);
    setLoadingDoc(true);
    try {
      const url = await createBucketSignedUrl('professional-docs', path, 300);
      setSignedDocUrl(sanitizeExternalUrl(url));
    } catch (err) {
      toast.error(getErrorMessage(err, 'Não foi possível abrir o documento assinado.'));
    } finally {
      setLoadingDoc(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;

    if (!reviewTarget.approve && !reason.trim()) {
      toast.error('Informe o motivo da recusa.');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.rpc('admin_review_professional', {
        p_user_id: reviewTarget.app.user_id,
        p_approve: reviewTarget.approve,
        p_reason: reason.trim() || null,
      });
      if (error) throw error;

      toast.success(
        reviewTarget.approve
          ? 'Profissional aprovado com sucesso.'
          : 'Solicitação profissional recusada.'
      );
      setReviewTarget(null);
      setReason('');
      await loadApplications();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao processar análise profissional.'));
    } finally {
      setSubmitting(false);
    }
  };

  const columns = React.useMemo<ColumnDef<ProfessionalApplication, unknown>[]>(
    () => [
      {
        accessorKey: 'profiles.full_name',
        header: 'Profissional',
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-[#18241E]">
              {row.original.profiles?.full_name || 'Sem nome'}
            </p>
            <p className="text-xs text-[#5C6B63]">
              {row.original.profiles?.email || row.original.user_id}
            </p>
          </div>
        ),
      },
      {
        accessorKey: 'council_number',
        header: 'Registro / Conselho',
        cell: ({ row }) => (
          <div className="text-xs">
            <span className="font-medium text-[#163A2B]">
              {row.original.council_type || 'Conselho'}{' '}
              {row.original.council_number || '—'}
              {row.original.council_uf ? `/${row.original.council_uf}` : ''}
            </span>
            {row.original.specialty && (
              <p className="text-[#5C6B63]">{row.original.specialty}</p>
            )}
          </div>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusText status={row.original.status} />,
      },
      {
        accessorKey: 'created_at',
        header: 'Enviado em',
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
        cell: ({ row }) => {
          const app = row.original;
          return (
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleViewDocument(app)}
              >
                <FileText className="h-3.5 w-3.5" />
                Documento
              </Button>

              {app.status === 'pendente' && (
                <>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setReason('');
                      setReviewTarget({ app, approve: true });
                    }}
                  >
                    <Check className="h-3.5 w-3.5" />
                    Aprovar
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={() => {
                      setReason('');
                      setReviewTarget({ app, approve: false });
                    }}
                  >
                    <X className="h-3.5 w-3.5" />
                    Recusar
                  </Button>
                </>
              )}
            </div>
          );
        },
      },
    ],
    []
  );

  const isPdfUrl = signedDocUrl?.toLowerCase().includes('.pdf');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Aprovação de profissionais"
        description="Valide documentação profissional e aprove ou recuse cadastros via RPC."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadApplications()}
            disabled={loading}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </Button>
        }
      />

      <DataTable
        data={applications}
        columns={columns}
        loading={loading}
        csvFilename="hayye-aprovacao-profissionais"
        csvColumns={[
          { header: 'ID', accessor: (a) => a.id },
          { header: 'Usuário', accessor: (a) => a.profiles?.full_name || a.user_id },
          { header: 'E-mail', accessor: (a) => a.profiles?.email },
          { header: 'Conselho', accessor: (a) => `${a.council_type || ''} ${a.council_number || ''}` },
          { header: 'Especialidade', accessor: (a) => a.specialty },
          { header: 'Status', accessor: (a) => a.status },
          { header: 'Enviado em', accessor: (a) => formatDateTime(a.created_at) },
        ]}
        searchPlaceholder="Buscar profissional..."
        emptyTitle="Nenhuma solicitação neste filtro"
        emptyDescription="Quando profissionais enviarem documentos para validação, aparecerão nesta fila."
        toolbarExtra={
          <SelectField
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-[170px] text-xs"
            aria-label="Filtrar por status"
          >
            <option value="pendente">Pendentes</option>
            <option value="aprovado">Aprovados</option>
            <option value="recusado">Recusados</option>
            <option value="">Todos os status</option>
          </SelectField>
        }
      />

      {/* Document Viewer Dialog */}
      <Dialog open={!!docModalApp} onOpenChange={(open) => !open && setDocModalApp(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Documento profissional</DialogTitle>
            <DialogDescription>
              {docModalApp?.profiles?.full_name} · URL assinada temporária (5 min)
            </DialogDescription>
          </DialogHeader>

          {loadingDoc ? (
            <div className="py-16 text-center text-sm text-[#5C6B63]">
              Gerando link seguro no bucket professional-docs...
            </div>
          ) : signedDocUrl ? (
            <div className="space-y-3">
              <div className="overflow-hidden rounded-lg border border-[#E6DFD1] bg-[#FAF7F0]">
                {isPdfUrl ? (
                  <iframe
                    src={signedDocUrl}
                    title="Documento profissional"
                    className="h-[480px] w-full"
                  />
                ) : (
                  <img
                    src={signedDocUrl}
                    alt="Documento do profissional"
                    referrerPolicy="no-referrer"
                    className="mx-auto max-h-[480px] w-auto object-contain"
                  />
                )}
              </div>
              <div className="flex justify-end">
                <a
                  href={signedDocUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#163A2B] hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Abrir documento em nova guia
                </a>
              </div>
            </div>
          ) : (
            <div className="py-10 text-center text-sm text-[#B91C1C]">
              Não foi possível carregar o documento.
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Review Decision Dialog */}
      <Dialog open={!!reviewTarget} onOpenChange={(open) => !open && setReviewTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {reviewTarget?.approve
                ? 'Aprovar profissional'
                : 'Recusar cadastro profissional'}
            </DialogTitle>
            <DialogDescription>
              {reviewTarget?.app.profiles?.full_name || reviewTarget?.app.user_id}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitReview} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="review-reason">
                {reviewTarget?.approve ? 'Observação (opcional)' : 'Motivo da recusa *'}
              </Label>
              <Textarea
                id="review-reason"
                required={!reviewTarget?.approve}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={
                  reviewTarget?.approve
                    ? 'Observações internas da aprovação...'
                    : 'Explique o motivo para o solicitante...'
                }
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setReviewTarget(null)}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                variant={reviewTarget?.approve ? 'default' : 'destructive'}
                disabled={submitting}
              >
                {submitting
                  ? 'Processando...'
                  : reviewTarget?.approve
                  ? 'Confirmar aprovação'
                  : 'Confirmar recusa'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
