import * as React from 'react';
import { type ColumnDef } from '@/src/components/shared/DataTable';
import { Eye, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable } from '@/src/components/shared/DataTable';
import { PageHeader } from '@/src/components/shared/PageHeader';
import { Button } from '@/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog';
import { Input } from '@/src/components/ui/input';
import { SelectField } from '@/src/components/ui/select';
import { supabase } from '@/src/lib/supabase';
import { formatDateTime, getErrorMessage } from '@/src/lib/utils';
import type { AuditLog } from '@/src/types/database';

export function AuditLogsModule() {
  const [logs, setLogs] = React.useState<AuditLog[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [actionFilter, setActionFilter] = React.useState('');
  const [entityFilter, setEntityFilter] = React.useState('');
  const [fromDate, setFromDate] = React.useState('');
  const [toDate, setToDate] = React.useState('');
  const [selectedLog, setSelectedLog] = React.useState<AuditLog | null>(null);

  const loadLogs = React.useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(500);

      if (actionFilter) query = query.eq('action', actionFilter);
      if (entityFilter) query = query.eq('entity_type', entityFilter);
      if (fromDate) query = query.gte('created_at', `${fromDate}T00:00:00`);
      if (toDate) query = query.lte('created_at', `${toDate}T23:59:59`);

      const { data, error } = await query;
      if (error) throw error;
      setLogs((data as AuditLog[]) || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao carregar logs de auditoria.'));
    } finally {
      setLoading(false);
    }
  }, [actionFilter, entityFilter, fromDate, toDate]);

  React.useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const actionOptions = React.useMemo(() => {
    const set = new Set<string>();
    logs.forEach((l) => {
      if (l.action) set.add(l.action);
    });
    return Array.from(set).sort();
  }, [logs]);

  const entityOptions = React.useMemo(() => {
    const set = new Set<string>();
    logs.forEach((l) => {
      if (l.entity_type) set.add(l.entity_type);
    });
    return Array.from(set).sort();
  }, [logs]);

  const columns = React.useMemo<ColumnDef<AuditLog, unknown>[]>(
    () => [
      {
        accessorKey: 'created_at',
        header: 'Data / Hora',
        cell: ({ row }) => (
          <span className="font-mono text-xs tabular-nums text-[#5C6B63]">
            {formatDateTime(row.original.created_at)}
          </span>
        ),
      },
      {
        accessorKey: 'action',
        header: 'Ação',
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold text-[#163A2B]">
            {row.original.action}
          </span>
        ),
      },
      {
        accessorKey: 'entity_type',
        header: 'Entidade',
        cell: ({ row }) => (
          <span className="text-xs text-[#18241E]">
            {row.original.entity_type || '—'}
            {row.original.entity_id ? ` · ${row.original.entity_id.slice(0, 8)}` : ''}
          </span>
        ),
      },
      {
        accessorKey: 'actor_email',
        header: 'Responsável',
        cell: ({ row }) => (
          <span className="text-xs text-[#5C6B63]">
            {row.original.actor_email || row.original.actor_id || 'Sistema'}
          </span>
        ),
      },
      {
        id: 'actions',
        header: 'Detalhes',
        enableSorting: false,
        cell: ({ row }) => (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSelectedLog(row.original)}
          >
            <Eye className="h-3.5 w-3.5" />
            Inspecionar
          </Button>
        ),
      },
    ],
    []
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Auditoria"
        description="Registro somente leitura das operações críticas executadas na plataforma."
        actions={
          <Button variant="outline" size="sm" onClick={() => void loadLogs()} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </Button>
        }
      />

      <DataTable
        data={logs}
        columns={columns}
        loading={loading}
        csvFilename="hayye-auditoria"
        csvColumns={[
          { header: 'ID', accessor: (l) => l.id },
          { header: 'Data', accessor: (l) => formatDateTime(l.created_at) },
          { header: 'Ação', accessor: (l) => l.action },
          { header: 'Entidade', accessor: (l) => l.entity_type },
          { header: 'ID Entidade', accessor: (l) => l.entity_id },
          { header: 'Responsável', accessor: (l) => l.actor_email || l.actor_id },
        ]}
        searchPlaceholder="Buscar ação, entidade ou responsável..."
        toolbarExtra={
          <div className="flex flex-wrap items-center gap-2">
            <SelectField
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="w-[165px] text-xs"
            >
              <option value="">Todas as ações</option>
              {actionOptions.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </SelectField>

            <SelectField
              value={entityFilter}
              onChange={(e) => setEntityFilter(e.target.value)}
              className="w-[165px] text-xs"
            >
              <option value="">Todas entidades</option>
              {entityOptions.map((en) => (
                <option key={en} value={en}>
                  {en}
                </option>
              ))}
            </SelectField>

            <Input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-[132px] text-xs tabular-nums"
            />
            <Input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-[132px] text-xs tabular-nums"
            />
          </div>
        }
      />

      <Dialog open={!!selectedLog} onOpenChange={(o) => !o && setSelectedLog(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Detalhe de auditoria</DialogTitle>
            <DialogDescription>
              {selectedLog?.action} · {formatDateTime(selectedLog?.created_at)}
            </DialogDescription>
          </DialogHeader>
          {selectedLog && (
            <div className="space-y-3 text-xs max-h-[480px] overflow-y-auto">
              <div className="rounded-lg border border-[#E6DFD1] bg-[#FAF7F0] p-3">
                <p className="font-semibold text-[#163A2B] mb-1">Dados anteriores (old_data)</p>
                <pre className="whitespace-pre-wrap font-mono">
                  {JSON.stringify(selectedLog.old_data ?? null, null, 2)}
                </pre>
              </div>
              <div className="rounded-lg border border-[#E6DFD1] bg-[#FAF7F0] p-3">
                <p className="font-semibold text-[#163A2B] mb-1">Dados novos (new_data)</p>
                <pre className="whitespace-pre-wrap font-mono">
                  {JSON.stringify(selectedLog.new_data ?? null, null, 2)}
                </pre>
              </div>
              {selectedLog.metadata !== undefined && selectedLog.metadata !== null && (
                <div className="rounded-lg border border-[#E6DFD1] bg-[#FAF7F0] p-3">
                  <p className="font-semibold text-[#163A2B] mb-1">Metadados</p>
                  <pre className="whitespace-pre-wrap font-mono">
                    {JSON.stringify(selectedLog.metadata, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
