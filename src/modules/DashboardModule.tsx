import * as React from 'react';
import { DataTable, type ColumnDef } from '@/src/components/shared/DataTable';
import {
  AlertTriangle,
  ArrowUpRight,
  Calendar,
  RefreshCw,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { PageHeader } from '@/src/components/shared/PageHeader';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Input } from '@/src/components/ui/input';
import { Skeleton } from '@/src/components/ui/skeleton';
import { supabase } from '@/src/lib/supabase';
import {
  formatBRL,
  formatDate,
  formatNumber,
  getErrorMessage,
  toISODateInput,
} from '@/src/lib/utils';
import type { DashboardData, ModuleId } from '@/src/types/database';

interface TopProductRow {
  name: string;
  qty: number;
}

export function DashboardModule({
  onNavigate,
}: {
  onNavigate: (module: ModuleId) => void;
}) {
  const [fromDate, setFromDate] = React.useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 29);
    return toISODateInput(d);
  });
  const [toDate, setToDate] = React.useState(() => toISODateInput(new Date()));
  const [loading, setLoading] = React.useState(true);
  const [data, setData] = React.useState<DashboardData | null>(null);

  const fetchDashboard = React.useCallback(async () => {
    setLoading(true);
    try {
      const { data: rpcData, error } = await supabase.rpc('admin_dashboard', {
        p_from: fromDate,
        p_to: toDate,
      });

      if (error) throw error;

      const parsed = (rpcData || {}) as Partial<DashboardData>;
      setData({
        users_total: Number(parsed.users_total ?? 0),
        new_users: Number(parsed.new_users ?? 0),
        orders_paid: Number(parsed.orders_paid ?? 0),
        revenue: Number(parsed.revenue ?? 0),
        avg_ticket: Number(parsed.avg_ticket ?? 0),
        commissions_pending: Number(parsed.commissions_pending ?? 0),
        commissions_available: Number(parsed.commissions_available ?? 0),
        pending_professionals: Number(parsed.pending_professionals ?? 0),
        pending_testimonials: Number(parsed.pending_testimonials ?? 0),
        low_stock: Number(parsed.low_stock ?? 0),
        sales_by_day: Array.isArray(parsed.sales_by_day) ? parsed.sales_by_day : [],
        top_products: Array.isArray(parsed.top_products) ? parsed.top_products : [],
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao carregar indicadores do dashboard.'));
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  React.useEffect(() => {
    void fetchDashboard();
  }, [fetchDashboard]);

  const applyPreset = (days: number) => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - (days - 1));
    setFromDate(toISODateInput(start));
    setToDate(toISODateInput(end));
  };

  const applyCurrentMonth = () => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    setFromDate(toISODateInput(start));
    setToDate(toISODateInput(now));
  };

  const topProductColumns = React.useMemo<ColumnDef<TopProductRow, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Produto',
        cell: ({ row }) => (
          <span className="font-medium text-[#18241E]">{row.original.name}</span>
        ),
      },
      {
        accessorKey: 'qty',
        header: 'Quantidade vendida',
        cell: ({ row }) => (
          <span className="font-mono text-sm tabular-nums text-[#163A2B] font-medium">
            {formatNumber(row.original.qty)}
          </span>
        ),
      },
    ],
    []
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Visão consolidada de receita, pedidos, usuários, comissões e pendências operacionais."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-[#EFEAE0]/80 p-1">
              <button
                type="button"
                onClick={() => applyPreset(7)}
                className="rounded-md px-2.5 py-1 text-xs font-medium text-[#5C6B63] hover:bg-white hover:text-[#163A2B] transition-colors"
              >
                7 dias
              </button>
              <button
                type="button"
                onClick={() => applyPreset(30)}
                className="rounded-md px-2.5 py-1 text-xs font-medium text-[#5C6B63] hover:bg-white hover:text-[#163A2B] transition-colors"
              >
                30 dias
              </button>
              <button
                type="button"
                onClick={applyCurrentMonth}
                className="rounded-md px-2.5 py-1 text-xs font-medium text-[#5C6B63] hover:bg-white hover:text-[#163A2B] transition-colors"
              >
                Mês atual
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-[#5C6B63]" />
              <Input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="h-8 w-[138px] text-xs tabular-nums"
                aria-label="Data inicial"
              />
              <span className="text-xs text-[#5C6B63]">até</span>
              <Input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="h-8 w-[138px] text-xs tabular-nums"
                aria-label="Data final"
              />
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void fetchDashboard()}
              disabled={loading}
              className="h-8"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Atualizar
            </Button>
          </div>
        }
      />

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Receita no período"
          value={data ? formatBRL(data.revenue) : undefined}
          subtext={data ? `${formatNumber(data.orders_paid)} pedidos pagos` : undefined}
          loading={loading}
        />
        <KpiCard
          label="Ticket médio"
          value={data ? formatBRL(data.avg_ticket) : undefined}
          subtext="Média por pedido pago"
          loading={loading}
        />
        <KpiCard
          label="Usuários totais"
          value={data ? formatNumber(data.users_total) : undefined}
          subtext={data ? `+${formatNumber(data.new_users)} novos no período` : undefined}
          loading={loading}
        />
        <KpiCard
          label="Comissões"
          value={data ? formatBRL(data.commissions_available) : undefined}
          subtext={
            data
              ? `Disponíveis · ${formatBRL(data.commissions_pending)} pendentes`
              : undefined
          }
          loading={loading}
        />
      </div>

      {/* Operational Alerts Strip */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <button
          type="button"
          onClick={() => onNavigate('aprovacoes')}
          className="flex items-center justify-between rounded-xl border border-[#E6DFD1] bg-white p-4 text-left transition-colors hover:border-[#C9A35A]"
        >
          <div>
            <p className="text-xs font-medium text-[#5C6B63]">Profissionais pendentes</p>
            {loading ? (
              <Skeleton className="mt-1.5 h-6 w-12" />
            ) : (
              <p className="mt-1 font-mono text-xl font-semibold text-[#163A2B] tabular-nums">
                {formatNumber(data?.pending_professionals ?? 0)}
              </p>
            )}
          </div>
          <ArrowUpRight className="h-4 w-4 text-[#8C6D2E]" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('historias')}
          className="flex items-center justify-between rounded-xl border border-[#E6DFD1] bg-white p-4 text-left transition-colors hover:border-[#C9A35A]"
        >
          <div>
            <p className="text-xs font-medium text-[#5C6B63]">Histórias para moderar</p>
            {loading ? (
              <Skeleton className="mt-1.5 h-6 w-12" />
            ) : (
              <p className="mt-1 font-mono text-xl font-semibold text-[#163A2B] tabular-nums">
                {formatNumber(data?.pending_testimonials ?? 0)}
              </p>
            )}
          </div>
          <ArrowUpRight className="h-4 w-4 text-[#8C6D2E]" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('produtos')}
          className="flex items-center justify-between rounded-xl border border-[#E6DFD1] bg-white p-4 text-left transition-colors hover:border-[#C9A35A]"
        >
          <div>
            <p className="text-xs font-medium text-[#5C6B63] flex items-center gap-1.5">
              {(data?.low_stock ?? 0) > 0 && (
                <AlertTriangle className="h-3.5 w-3.5 text-[#B45309]" />
              )}
              Produtos com estoque baixo
            </p>
            {loading ? (
              <Skeleton className="mt-1.5 h-6 w-12" />
            ) : (
              <p className="mt-1 font-mono text-xl font-semibold text-[#163A2B] tabular-nums">
                {formatNumber(data?.low_stock ?? 0)}
              </p>
            )}
          </div>
          <ArrowUpRight className="h-4 w-4 text-[#8C6D2E]" />
        </button>
      </div>

      {/* Line Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Vendas por dia</CardTitle>
          <CardDescription>
            Evolução diária da receita paga entre {formatDate(fromDate)} e {formatDate(toDate)}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Skeleton className="h-[300px] w-full rounded-lg" />
          ) : !data?.sales_by_day || data.sales_by_day.length === 0 ? (
            <div className="flex h-[260px] items-center justify-center text-sm text-[#5C6B63]">
              Nenhuma venda registrada no período selecionado.
            </div>
          ) : (
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={data.sales_by_day}
                  margin={{ top: 10, right: 20, left: 10, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFEAE0" />
                  <XAxis
                    dataKey="day"
                    tickFormatter={(val: string) => {
                      const d = new Date(val + 'T00:00:00');
                      return Number.isNaN(d.getTime())
                        ? val
                        : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
                    }}
                    tick={{ fontSize: 12, fill: '#5C6B63' }}
                    stroke="#E6DFD1"
                  />
                  <YAxis
                    tickFormatter={(val: number) => formatBRL(val)}
                    tick={{ fontSize: 11, fill: '#5C6B63' }}
                    stroke="#E6DFD1"
                    width={92}
                  />
                  <Tooltip
                    formatter={(value) => [formatBRL(Number(value ?? 0)), 'Receita']}
                    labelFormatter={(label) => formatDate(String(label))}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E6DFD1',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="revenue"
                    name="Receita"
                    stroke="#163A2B"
                    strokeWidth={2.25}
                    dot={{ r: 3, fill: '#C9A35A', stroke: '#163A2B', strokeWidth: 1.5 }}
                    activeDot={{ r: 5, fill: '#C9A35A', stroke: '#163A2B' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Top Products Table */}
      <div className="space-y-3">
        <h2 className="font-serif text-lg font-semibold text-[#163A2B]">
          Produtos mais vendidos
        </h2>
        <DataTable
          data={data?.top_products ?? []}
          columns={topProductColumns}
          loading={loading}
          csvFilename={`hayye-top-produtos-${fromDate}-${toDate}`}
          csvColumns={[
            { header: 'Produto', accessor: (r) => r.name },
            { header: 'Quantidade', accessor: (r) => r.qty },
          ]}
          searchPlaceholder="Filtrar produto..."
          emptyTitle="Sem vendas de produtos no período"
          emptyDescription="Quando houver pedidos pagos neste intervalo, os produtos mais vendidos aparecerão aqui."
        />
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  subtext,
  loading,
}: {
  label: string;
  value?: string;
  subtext?: string;
  loading: boolean;
}) {
  return (
    <div className="rounded-xl border border-[#E6DFD1] bg-white p-5">
      <p className="text-xs font-medium text-[#5C6B63]">{label}</p>
      {loading ? (
        <>
          <Skeleton className="mt-2 h-7 w-28" />
          <Skeleton className="mt-2 h-3.5 w-36" />
        </>
      ) : (
        <>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#163A2B] tabular-nums">
            {value ?? '—'}
          </p>
          {subtext && <p className="mt-1.5 text-xs text-[#5C6B63] tabular-nums">{subtext}</p>}
        </>
      )}
    </div>
  );
}
