import * as React from 'react';
import { type ColumnDef } from '@/src/components/shared/DataTable';
import { Eye, RefreshCw, Truck } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable } from '@/src/components/shared/DataTable';
import { MoneyConfirmDialog } from '@/src/components/shared/MoneyConfirmDialog';
import { PageHeader } from '@/src/components/shared/PageHeader';
import { StatusText } from '@/src/components/shared/StatusText';
import { Button } from '@/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog';
import { Input, Textarea } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { SelectField } from '@/src/components/ui/select';
import { supabase } from '@/src/lib/supabase';
import { formatBRL, formatDateTime, getErrorMessage } from '@/src/lib/utils';
import type { Order, OrderItem, OrderStatusHistory } from '@/src/types/database';

const ORDER_STATUSES = [
  'aguardando_pagamento',
  'pago',
  'em_separacao',
  'enviado',
  'entregue',
  'cancelado',
  'devolvido',
];

const MONEY_SENSITIVE_STATUSES = new Set(['pago', 'cancelado', 'devolvido']);

export function OrdersModule() {
  const [orders, setOrders] = React.useState<Order[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [statusFilter, setStatusFilter] = React.useState('');
  const [fromDate, setFromDate] = React.useState('');
  const [toDate, setToDate] = React.useState('');

  // Detail modal
  const [selectedOrder, setSelectedOrder] = React.useState<Order | null>(null);
  const [orderItems, setOrderItems] = React.useState<OrderItem[]>([]);
  const [statusHistory, setStatusHistory] = React.useState<OrderStatusHistory[]>([]);
  const [detailLoading, setDetailLoading] = React.useState(false);

  // Tracking & status change
  const [trackingCode, setTrackingCode] = React.useState('');
  const [savingTracking, setSavingTracking] = React.useState(false);
  const [targetStatus, setTargetStatus] = React.useState('');
  const [statusNote, setStatusNote] = React.useState('');
  const [confirmMoneyOpen, setConfirmMoneyOpen] = React.useState(false);
  const [updatingStatus, setUpdatingStatus] = React.useState(false);

  const loadOrders = React.useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('orders')
        .select('*, profiles:user_id(id, full_name, email, phone)')
        .order('created_at', { ascending: false });

      if (statusFilter) query = query.eq('status', statusFilter);
      if (fromDate) query = query.gte('created_at', `${fromDate}T00:00:00`);
      if (toDate) query = query.lte('created_at', `${toDate}T23:59:59`);

      const { data, error } = await query;
      if (error) throw error;
      setOrders((data as Order[]) || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao carregar pedidos.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, fromDate, toDate]);

  React.useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const openOrderDetail = async (order: Order) => {
    setSelectedOrder(order);
    setTrackingCode(order.tracking_code || '');
    setTargetStatus(order.status);
    setStatusNote('');
    setDetailLoading(true);
    setOrderItems([]);
    setStatusHistory([]);

    try {
      const [itemsRes, historyRes] = await Promise.all([
        supabase
          .from('order_items')
          .select('*, products(name, sku)')
          .eq('order_id', order.id),
        supabase
          .from('order_status_history')
          .select('*')
          .eq('order_id', order.id)
          .order('created_at', { ascending: false }),
      ]);

      if (itemsRes.data && itemsRes.data.length > 0) {
        setOrderItems(itemsRes.data as OrderItem[]);
      } else if (Array.isArray(order.items)) {
        setOrderItems(order.items);
      }

      setStatusHistory((historyRes.data as OrderStatusHistory[]) || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao carregar detalhes do pedido.'));
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSaveTracking = async () => {
    if (!selectedOrder) return;
    setSavingTracking(true);
    try {
      const { error } = await supabase
        .from('orders')
        .update({ tracking_code: trackingCode.trim() || null })
        .eq('id', selectedOrder.id);
      if (error) throw error;
      toast.success('Código de rastreio salvo.');
      const updated = { ...selectedOrder, tracking_code: trackingCode.trim() || null };
      setSelectedOrder(updated);
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao salvar código de rastreio.'));
    } finally {
      setSavingTracking(false);
    }
  };

  const executeStatusChange = async () => {
    if (!selectedOrder || !targetStatus) return;
    setUpdatingStatus(true);
    try {
      const { error } = await supabase.rpc('admin_set_order_status', {
        p_order_id: selectedOrder.id,
        p_status: targetStatus,
        p_note: statusNote.trim() || null,
      });
      if (error) throw error;

      toast.success(`Status do pedido atualizado para "${targetStatus}".`);
      setConfirmMoneyOpen(false);
      setStatusNote('');
      await loadOrders();
      const updated = { ...selectedOrder, status: targetStatus };
      await openOrderDetail(updated);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao atualizar status do pedido.'));
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleStatusSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder || !targetStatus) return;
    if (MONEY_SENSITIVE_STATUSES.has(targetStatus)) {
      setConfirmMoneyOpen(true);
      return;
    }
    void executeStatusChange();
  };

  const columns = React.useMemo<ColumnDef<Order, unknown>[]>(
    () => [
      {
        accessorKey: 'order_number',
        header: 'Pedido',
        cell: ({ row }) => (
          <div>
            <p className="font-mono text-xs font-semibold text-[#163A2B]">
              #{row.original.order_number || row.original.id.slice(0, 8)}
            </p>
            <p className="text-xs text-[#5C6B63] tabular-nums">
              {formatDateTime(row.original.created_at)}
            </p>
          </div>
        ),
      },
      {
        accessorKey: 'profiles.full_name',
        header: 'Cliente',
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-[#18241E]">
              {row.original.profiles?.full_name || 'Cliente'}
            </p>
            <p className="text-xs text-[#5C6B63]">{row.original.profiles?.email || '—'}</p>
          </div>
        ),
      },
      {
        accessorKey: 'total_amount',
        header: 'Total',
        cell: ({ row }) => (
          <span className="font-mono text-sm font-medium tabular-nums text-[#163A2B]">
            {formatBRL(row.original.total_amount)}
          </span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusText status={row.original.status} />,
      },
      {
        accessorKey: 'tracking_code',
        header: 'Rastreio',
        cell: ({ row }) => (
          <span className="font-mono text-xs text-[#5C6B63]">
            {row.original.tracking_code || '—'}
          </span>
        ),
      },
      {
        id: 'actions',
        header: 'Ações',
        enableSorting: false,
        cell: ({ row }) => (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              void openOrderDetail(row.original);
            }}
          >
            <Eye className="h-3.5 w-3.5" />
            Gerenciar
          </Button>
        ),
      },
    ],
    []
  );

  const renderAddress = (addr: Order['shipping_address']) => {
    if (!addr) return 'Endereço não informado.';
    if (typeof addr === 'string') return addr;
    const parts = [
      addr.street || addr.logradouro,
      addr.number || addr.numero,
      addr.complement || addr.complemento,
      addr.neighborhood || addr.bairro,
      addr.city || addr.cidade,
      addr.state || addr.uf || addr.estado,
      addr.zip || addr.cep,
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(', ') : JSON.stringify(addr);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pedidos"
        description="Acompanhe pedidos, atualize código de rastreio e altere status com geração/estorno automático de comissões."
        actions={
          <Button variant="outline" size="sm" onClick={() => void loadOrders()} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </Button>
        }
      />

      <DataTable
        data={orders}
        columns={columns}
        loading={loading}
        csvFilename="hayye-pedidos"
        csvColumns={[
          { header: 'ID', accessor: (o) => o.id },
          { header: 'Número', accessor: (o) => o.order_number || o.id.slice(0, 8) },
          { header: 'Cliente', accessor: (o) => o.profiles?.full_name },
          { header: 'E-mail', accessor: (o) => o.profiles?.email },
          { header: 'Status', accessor: (o) => o.status },
          { header: 'Total (R$)', accessor: (o) => o.total_amount },
          { header: 'Rastreio', accessor: (o) => o.tracking_code },
          { header: 'Data', accessor: (o) => formatDateTime(o.created_at) },
        ]}
        searchPlaceholder="Buscar por número ou cliente..."
        onRowClick={(o) => void openOrderDetail(o)}
        toolbarExtra={
          <div className="flex flex-wrap items-center gap-2">
            <SelectField
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-[180px] text-xs"
            >
              <option value="">Todos os status</option>
              {ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </SelectField>

            <Input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-[138px] text-xs tabular-nums"
              aria-label="Data inicial"
            />
            <Input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-[138px] text-xs tabular-nums"
              aria-label="Data final"
            />
          </div>
        }
      />

      {/* Order Detail Modal */}
      <Dialog open={!!selectedOrder} onOpenChange={(open) => !open && setSelectedOrder(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              Pedido #{selectedOrder?.order_number || selectedOrder?.id.slice(0, 8)}
            </DialogTitle>
            <DialogDescription>
              {selectedOrder?.profiles?.full_name} · {selectedOrder?.profiles?.email} ·{' '}
              {formatDateTime(selectedOrder?.created_at)}
            </DialogDescription>
          </DialogHeader>

          {selectedOrder && (
            <div className="space-y-5">
              {/* Summary Row */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 rounded-lg border border-[#E6DFD1] bg-[#FBF8F2] p-3.5 text-xs">
                <div>
                  <span className="text-[#5C6B63]">Status atual</span>
                  <div className="mt-1">
                    <StatusText status={selectedOrder.status} />
                  </div>
                </div>
                <div>
                  <span className="text-[#5C6B63]">Pagamento</span>
                  <p className="mt-1 font-medium text-[#18241E]">
                    {selectedOrder.payment_method || '—'} ({selectedOrder.payment_status || '—'})
                  </p>
                </div>
                <div>
                  <span className="text-[#5C6B63]">Frete / Desconto</span>
                  <p className="mt-1 font-mono tabular-nums text-[#18241E]">
                    {formatBRL(selectedOrder.shipping_amount)} / -
                    {formatBRL(selectedOrder.discount_amount)}
                  </p>
                </div>
                <div>
                  <span className="text-[#5C6B63]">Total</span>
                  <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#163A2B]">
                    {formatBRL(selectedOrder.total_amount)}
                  </p>
                </div>
              </div>

              {/* Shipping Address */}
              <div className="rounded-lg border border-[#EFEAE0] p-3.5">
                <p className="text-xs font-medium text-[#5C6B63]">Endereço de entrega</p>
                <p className="mt-1 text-sm text-[#18241E]">
                  {renderAddress(selectedOrder.shipping_address)}
                </p>
              </div>

              {/* Tracking Code */}
              <div className="flex flex-wrap items-end gap-2 rounded-lg border border-[#EFEAE0] p-3.5">
                <div className="flex-1 min-w-[200px] space-y-1">
                  <Label htmlFor="tracking-code">Código de rastreio</Label>
                  <Input
                    id="tracking-code"
                    value={trackingCode}
                    onChange={(e) => setTrackingCode(e.target.value)}
                    placeholder="Ex: BR123456789XY"
                    className="font-mono"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void handleSaveTracking()}
                  disabled={savingTracking}
                >
                  <Truck className="h-4 w-4" />
                  {savingTracking ? 'Salvando...' : 'Salvar rastreio'}
                </Button>
              </div>

              {/* Change Status via RPC */}
              <form
                onSubmit={handleStatusSubmit}
                className="space-y-3 rounded-lg border border-[#E6DFD1] bg-[#FAF7F0]/70 p-4"
              >
                <p className="text-xs font-semibold text-[#163A2B]">
                  Alterar status do pedido (via RPC admin_set_order_status)
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="order-next-status">Novo status</Label>
                    <SelectField
                      id="order-next-status"
                      value={targetStatus}
                      onChange={(e) => setTargetStatus(e.target.value)}
                    >
                      {ORDER_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </SelectField>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="order-status-note">Observação</Label>
                    <Textarea
                      id="order-status-note"
                      value={statusNote}
                      onChange={(e) => setStatusNote(e.target.value)}
                      placeholder="Nota interna ou justificativa..."
                      className="min-h-[38px] h-9 py-1.5"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] text-[#5C6B63]">
                    Ao marcar como <strong className="text-[#163A2B]">pago</strong>, o banco gera a
                    comissão; em <strong className="text-[#B91C1C]">cancelado/devolvido</strong>, estorna.
                  </p>
                  <Button type="submit" size="sm" disabled={updatingStatus}>
                    {updatingStatus ? 'Atualizando...' : 'Aplicar status'}
                  </Button>
                </div>
              </form>

              {/* Items */}
              <div className="space-y-2">
                <h4 className="font-serif text-sm font-semibold text-[#163A2B]">
                  Itens do pedido
                </h4>
                {detailLoading ? (
                  <p className="text-xs text-[#5C6B63]">Carregando itens...</p>
                ) : orderItems.length === 0 ? (
                  <p className="text-xs text-[#5C6B63]">Nenhum item listado.</p>
                ) : (
                  <div className="divide-y divide-[#EFEAE0] rounded-lg border border-[#E6DFD1]">
                    {orderItems.map((item, idx) => (
                      <div
                        key={item.id || idx}
                        className="flex items-center justify-between px-3.5 py-2.5 text-sm"
                      >
                        <div>
                          <p className="font-medium text-[#18241E]">
                            {item.products?.name || item.product_name || 'Produto'}
                          </p>
                          <p className="font-mono text-xs text-[#5C6B63] tabular-nums">
                            {item.quantity}x {formatBRL(item.unit_price)}
                          </p>
                        </div>
                        <span className="font-mono text-sm font-medium tabular-nums">
                          {formatBRL(item.total_price ?? item.quantity * item.unit_price)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Status History */}
              <div className="space-y-2">
                <h4 className="font-serif text-sm font-semibold text-[#163A2B]">
                  Histórico de status
                </h4>
                {statusHistory.length === 0 ? (
                  <p className="text-xs text-[#5C6B63]">Sem registros no histórico.</p>
                ) : (
                  <div className="divide-y divide-[#EFEAE0] rounded-lg border border-[#E6DFD1]">
                    {statusHistory.map((h) => (
                      <div
                        key={h.id}
                        className="flex items-center justify-between px-3.5 py-2 text-xs"
                      >
                        <div className="space-y-0.5">
                          <StatusText status={h.status} />
                          {h.note && <p className="text-[#5C6B63]">{h.note}</p>}
                        </div>
                        <span className="font-mono text-[#5C6B63] tabular-nums">
                          {formatDateTime(h.created_at)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <MoneyConfirmDialog
        open={confirmMoneyOpen}
        onOpenChange={setConfirmMoneyOpen}
        title="Confirmar alteração financeira de pedido"
        description={
          targetStatus === 'pago'
            ? 'Marcar este pedido como "pago" acionará o cálculo e lançamento automático de comissão no banco de dados.'
            : `Marcar este pedido como "${targetStatus}" acionará o estorno automático de comissões vinculadas no banco de dados.`
        }
        highlightValue={selectedOrder ? formatBRL(selectedOrder.total_amount) : undefined}
        confirmLabel={`Confirmar status "${targetStatus}"`}
        destructive={targetStatus === 'cancelado' || targetStatus === 'devolvido'}
        loading={updatingStatus}
        onConfirm={executeStatusChange}
      />
    </div>
  );
}
