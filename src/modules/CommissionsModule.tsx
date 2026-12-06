import * as React from 'react';
import { type ColumnDef } from '@/src/components/shared/DataTable';
import {
  CheckCircle2,
  Edit2,
  Info,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Trash2,
  Unlock,
  XCircle,
} from 'lucide-react';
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog';
import { Input, Textarea } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { SelectField } from '@/src/components/ui/select';
import { Switch } from '@/src/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/src/components/ui/tabs';
import { supabase } from '@/src/lib/supabase';
import { formatBRL, formatDateTime, getErrorMessage } from '@/src/lib/utils';
import type {
  Category,
  Commission,
  CommissionPayout,
  CommissionRule,
  Product,
  Profile,
} from '@/src/types/database';

export function CommissionsModule() {
  const [rules, setRules] = React.useState<CommissionRule[]>([]);
  const [commissions, setCommissions] = React.useState<Commission[]>([]);
  const [payouts, setPayouts] = React.useState<CommissionPayout[]>([]);
  const [categories, setCategories] = React.useState<Category[]>([]);
  const [products, setProducts] = React.useState<Product[]>([]);
  const [profiles, setProfiles] = React.useState<Profile[]>([]);
  const [loading, setLoading] = React.useState(true);

  // Filters for Lançamentos
  const [commStatusFilter, setCommStatusFilter] = React.useState('');
  const [commBeneficiaryFilter, setCommBeneficiaryFilter] = React.useState('');
  const [commFrom, setCommFrom] = React.useState('');
  const [commTo, setCommTo] = React.useState('');

  // Rule CRUD Modal
  const [ruleModalOpen, setRuleModalOpen] = React.useState(false);
  const [editingRule, setEditingRule] = React.useState<CommissionRule | null>(null);
  const [rScope, setRScope] = React.useState<'global' | 'category' | 'product'>('global');
  const [rCategoryId, setRCategoryId] = React.useState('');
  const [rProductId, setRProductId] = React.useState('');
  const [rPercent, setRPercent] = React.useState('10');
  const [rStartsAt, setRStartsAt] = React.useState('');
  const [rEndsAt, setREndsAt] = React.useState('');
  const [rActive, setRActive] = React.useState(true);
  const [savingRule, setSavingRule] = React.useState(false);

  // Release commissions confirmation
  const [releaseConfirmOpen, setReleaseConfirmOpen] = React.useState(false);
  const [releasing, setReleasing] = React.useState(false);

  // Adjust commission modal + money confirmation
  const [adjustTarget, setAdjustTarget] = React.useState<Commission | null>(null);
  const [adjustAmount, setAdjustAmount] = React.useState('');
  const [adjustReason, setAdjustReason] = React.useState('');
  const [adjustConfirmOpen, setAdjustConfirmOpen] = React.useState(false);
  const [adjusting, setAdjusting] = React.useState(false);

  // Payout mark modal + money confirmation
  const [payoutAction, setPayoutAction] = React.useState<{
    payout: CommissionPayout;
    status: 'pago' | 'recusado';
  } | null>(null);
  const [payoutNote, setPayoutNote] = React.useState('');
  const [payoutConfirmOpen, setPayoutConfirmOpen] = React.useState(false);
  const [processingPayout, setProcessingPayout] = React.useState(false);

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    try {
      const [rulesRes, commRes, payRes, catRes, prodRes, profRes] = await Promise.all([
        supabase
          .from('commission_rules')
          .select('*, categories(name), products(name)')
          .order('created_at', { ascending: false }),
        supabase
          .from('commissions')
          .select('*, beneficiary:beneficiary_id(id, full_name, email)')
          .order('created_at', { ascending: false }),
        supabase
          .from('commission_payouts')
          .select('*, profiles:user_id(id, full_name, email)')
          .order('created_at', { ascending: false }),
        supabase.from('categories').select('*').order('name'),
        supabase.from('products').select('id, name, sku').order('name'),
        supabase.from('profiles').select('id, full_name, email').order('full_name'),
      ]);

      if (rulesRes.error) throw rulesRes.error;
      if (commRes.error) throw commRes.error;
      if (payRes.error) throw payRes.error;

      setRules((rulesRes.data as CommissionRule[]) || []);
      setCommissions((commRes.data as Commission[]) || []);
      setPayouts((payRes.data as CommissionPayout[]) || []);
      setCategories((catRes.data as Category[]) || []);
      setProducts((prodRes.data as Product[]) || []);
      setProfiles((profRes.data as Profile[]) || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao carregar dados de comissões.'));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Rules CRUD
  const openRuleForm = (rule?: CommissionRule) => {
    if (rule) {
      setEditingRule(rule);
      setRScope(rule.scope);
      setRCategoryId(rule.category_id || '');
      setRProductId(rule.product_id || '');
      setRPercent(String(rule.percent));
      setRStartsAt(rule.starts_at ? rule.starts_at.slice(0, 16) : '');
      setREndsAt(rule.ends_at ? rule.ends_at.slice(0, 16) : '');
      setRActive(Boolean(rule.active));
    } else {
      setEditingRule(null);
      setRScope('global');
      setRCategoryId('');
      setRProductId('');
      setRPercent('10');
      setRStartsAt('');
      setREndsAt('');
      setRActive(true);
    }
    setRuleModalOpen(true);
  };

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRule(true);
    try {
      const payload = {
        scope: rScope,
        category_id: rScope === 'category' ? rCategoryId || null : null,
        product_id: rScope === 'product' ? rProductId || null : null,
        percent: Number(rPercent) || 0,
        starts_at: rStartsAt ? new Date(rStartsAt).toISOString() : null,
        ends_at: rEndsAt ? new Date(rEndsAt).toISOString() : null,
        active: rActive,
      };

      if (editingRule) {
        const { error } = await supabase
          .from('commission_rules')
          .update(payload)
          .eq('id', editingRule.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('commission_rules').insert(payload);
        if (error) throw error;
      }
      toast.success(editingRule ? 'Regra atualizada.' : 'Regra criada.');
      setRuleModalOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao salvar regra de comissão.'));
    } finally {
      setSavingRule(false);
    }
  };

  const handleDeleteRule = async (rule: CommissionRule) => {
    try {
      const { error } = await supabase.from('commission_rules').delete().eq('id', rule.id);
      if (error) throw error;
      toast.success('Regra excluída.');
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao excluir regra.'));
    }
  };

  // Release Commissions RPC
  const handleReleaseCommissions = async () => {
    setReleasing(true);
    try {
      const { error } = await supabase.rpc('admin_release_commissions');
      if (error) throw error;
      toast.success('Comissões vencidas liberadas para saque.');
      setReleaseConfirmOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao liberar comissões vencidas.'));
    } finally {
      setReleasing(false);
    }
  };

  // Adjust Commission RPC
  const handleAdjustCommission = async () => {
    if (!adjustTarget) return;
    setAdjusting(true);
    try {
      const { error } = await supabase.rpc('admin_adjust_commission', {
        p_id: adjustTarget.id,
        p_amount: Number(adjustAmount),
        p_reason: adjustReason.trim(),
      });
      if (error) throw error;
      toast.success('Comissão ajustada com sucesso.');
      setAdjustConfirmOpen(false);
      setAdjustTarget(null);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao ajustar comissão.'));
    } finally {
      setAdjusting(false);
    }
  };

  // Mark Payout RPC
  const handleMarkPayout = async () => {
    if (!payoutAction) return;
    setProcessingPayout(true);
    try {
      const { error } = await supabase.rpc('admin_mark_payout', {
        p_id: payoutAction.payout.id,
        p_status: payoutAction.status,
        p_note: payoutNote.trim() || null,
      });
      if (error) throw error;
      toast.success(
        payoutAction.status === 'pago'
          ? 'Saque marcado como pago.'
          : 'Solicitação de saque recusada.'
      );
      setPayoutConfirmOpen(false);
      setPayoutAction(null);
      setPayoutNote('');
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao atualizar saque.'));
    } finally {
      setProcessingPayout(false);
    }
  };

  const filteredCommissions = React.useMemo(() => {
    return commissions.filter((c) => {
      if (commStatusFilter && c.status !== commStatusFilter) return false;
      if (commBeneficiaryFilter && c.beneficiary_id !== commBeneficiaryFilter) return false;
      if (commFrom && c.created_at < `${commFrom}T00:00:00`) return false;
      if (commTo && c.created_at > `${commTo}T23:59:59`) return false;
      return true;
    });
  }, [commissions, commStatusFilter, commBeneficiaryFilter, commFrom, commTo]);

  const ruleColumns = React.useMemo<ColumnDef<CommissionRule, unknown>[]>(
    () => [
      {
        accessorKey: 'scope',
        header: 'Escopo',
        cell: ({ row }) => (
          <span className="font-medium capitalize text-[#163A2B]">{row.original.scope}</span>
        ),
      },
      {
        id: 'target',
        header: 'Alvo',
        cell: ({ row }) => {
          const r = row.original;
          if (r.scope === 'product') return r.products?.name || r.product_id || '—';
          if (r.scope === 'category') return r.categories?.name || r.category_id || '—';
          return 'Todos os produtos';
        },
      },
      {
        accessorKey: 'percent',
        header: 'Percentual',
        cell: ({ row }) => (
          <span className="font-mono font-semibold text-[#163A2B] tabular-nums">
            {row.original.percent}%
          </span>
        ),
      },
      {
        id: 'validity',
        header: 'Vigência',
        cell: ({ row }) => (
          <span className="text-xs text-[#5C6B63] tabular-nums">
            {row.original.starts_at ? formatDateTime(row.original.starts_at) : 'Início livre'} →{' '}
            {row.original.ends_at ? formatDateTime(row.original.ends_at) : 'Sem fim'}
          </span>
        ),
      },
      {
        accessorKey: 'active',
        header: 'Status',
        cell: ({ row }) => (
          <StatusText status={row.original.active ? 'ativo' : 'inativo'} />
        ),
      },
      {
        id: 'actions',
        header: 'Ações',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => openRuleForm(row.original)}
            >
              <Edit2 className="h-3.5 w-3.5" />
              Editar
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-[#B91C1C]"
              onClick={() => void handleDeleteRule(row.original)}
              aria-label="Excluir regra"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        ),
      },
    ],
    []
  );

  const commissionColumns = React.useMemo<ColumnDef<Commission, unknown>[]>(
    () => [
      {
        accessorKey: 'created_at',
        header: 'Data',
        cell: ({ row }) => (
          <span className="text-xs text-[#5C6B63] tabular-nums">
            {formatDateTime(row.original.created_at)}
          </span>
        ),
      },
      {
        accessorKey: 'beneficiary.full_name',
        header: 'Beneficiário',
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-[#18241E]">
              {row.original.beneficiary?.full_name || row.original.beneficiary_id || '—'}
            </p>
            <p className="text-xs text-[#5C6B63]">{row.original.beneficiary?.email}</p>
          </div>
        ),
      },
      {
        accessorKey: 'amount',
        header: 'Valor',
        cell: ({ row }) => (
          <span className="font-mono text-sm font-semibold text-[#163A2B] tabular-nums">
            {formatBRL(row.original.amount)}
          </span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusText status={row.original.status} />,
      },
      {
        accessorKey: 'release_at',
        header: 'Liberação prevista',
        cell: ({ row }) => (
          <span className="text-xs text-[#5C6B63] tabular-nums">
            {formatDateTime(row.original.release_at)}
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
            onClick={() => {
              setAdjustTarget(row.original);
              setAdjustAmount(String(row.original.amount));
              setAdjustReason('');
            }}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Ajustar
          </Button>
        ),
      },
    ],
    []
  );

  const payoutColumns = React.useMemo<ColumnDef<CommissionPayout, unknown>[]>(
    () => [
      {
        accessorKey: 'created_at',
        header: 'Solicitado em',
        cell: ({ row }) => (
          <span className="text-xs text-[#5C6B63] tabular-nums">
            {formatDateTime(row.original.created_at)}
          </span>
        ),
      },
      {
        accessorKey: 'profiles.full_name',
        header: 'Beneficiário',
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
        accessorKey: 'pix_key',
        header: 'Chave PIX',
        cell: ({ row }) => (
          <span className="font-mono text-xs text-[#18241E]">
            {row.original.pix_key || '—'}
          </span>
        ),
      },
      {
        accessorKey: 'amount',
        header: 'Valor',
        cell: ({ row }) => (
          <span className="font-mono text-sm font-semibold text-[#163A2B] tabular-nums">
            {formatBRL(row.original.amount)}
          </span>
        ),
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
          const p = row.original;
          if (p.status !== 'solicitado') {
            return (
              <span className="text-xs text-[#5C6B63]">
                {p.note || formatDateTime(p.processed_at)}
              </span>
            );
          }
          return (
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setPayoutNote('');
                  setPayoutAction({ payout: p, status: 'pago' });
                }}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Marcar como pago
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => {
                  setPayoutNote('');
                  setPayoutAction({ payout: p, status: 'recusado' });
                }}
              >
                <XCircle className="h-3.5 w-3.5" />
                Recusar
              </Button>
            </div>
          );
        },
      },
    ],
    []
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Comissões"
        description="Configure regras de comissionamento, gerencie lançamentos, libere saldos vencidos e processe saques."
        actions={
          <Button variant="outline" size="sm" onClick={() => void loadAll()} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </Button>
        }
      />

      <Tabs defaultValue="regras">
        <TabsList>
          <TabsTrigger value="regras">Regras ({rules.length})</TabsTrigger>
          <TabsTrigger value="lancamentos">Lançamentos ({commissions.length})</TabsTrigger>
          <TabsTrigger value="saques">Saques ({payouts.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="regras" className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-[#C9A35A]/45 bg-[#FFFDF8] p-4 text-sm text-[#163A2B]">
            <Info className="h-4 w-4 shrink-0 mt-0.5 text-[#8C6D2E]" />
            <div>
              <p className="font-medium">Regra de prioridade e nível único</p>
              <p className="mt-0.5 text-xs text-[#5C6B63]">
                Ordem de prioridade aplicada no cálculo:{' '}
                <strong className="text-[#163A2B]">Produto &gt; Categoria &gt; Global</strong>.
                Somente o indicador direto (1 nível) recebe comissão sobre compras elegíveis.
              </p>
            </div>
          </div>

          <DataTable
            data={rules}
            columns={ruleColumns}
            loading={loading}
            csvFilename="hayye-regras-comissao"
            searchPlaceholder="Buscar regra..."
            toolbarExtra={
              <Button type="button" size="sm" onClick={() => openRuleForm()}>
                <Plus className="h-3.5 w-3.5" />
                Nova regra
              </Button>
            }
          />
        </TabsContent>

        <TabsContent value="lancamentos">
          <DataTable
            data={filteredCommissions}
            columns={commissionColumns}
            loading={loading}
            csvFilename="hayye-comissoes"
            csvColumns={[
              { header: 'ID', accessor: (c) => c.id },
              { header: 'Data', accessor: (c) => formatDateTime(c.created_at) },
              { header: 'Beneficiário', accessor: (c) => c.beneficiary?.full_name || c.beneficiary_id },
              { header: 'Valor (R$)', accessor: (c) => c.amount },
              { header: 'Status', accessor: (c) => c.status },
              { header: 'Liberação', accessor: (c) => formatDateTime(c.release_at) },
            ]}
            searchPlaceholder="Buscar por beneficiário ou nota..."
            toolbarExtra={
              <div className="flex flex-wrap items-center gap-2">
                <SelectField
                  value={commStatusFilter}
                  onChange={(e) => setCommStatusFilter(e.target.value)}
                  className="w-[150px] text-xs"
                >
                  <option value="">Todos os status</option>
                  <option value="pendente">Pendente</option>
                  <option value="disponivel">Disponível</option>
                  <option value="pago">Pago</option>
                  <option value="estornada">Estornada</option>
                </SelectField>

                <SelectField
                  value={commBeneficiaryFilter}
                  onChange={(e) => setCommBeneficiaryFilter(e.target.value)}
                  className="w-[190px] text-xs"
                >
                  <option value="">Todos beneficiários</option>
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name || p.email}
                    </option>
                  ))}
                </SelectField>

                <Input
                  type="date"
                  value={commFrom}
                  onChange={(e) => setCommFrom(e.target.value)}
                  className="w-[132px] text-xs tabular-nums"
                />
                <Input
                  type="date"
                  value={commTo}
                  onChange={(e) => setCommTo(e.target.value)}
                  className="w-[132px] text-xs tabular-nums"
                />

                <Button
                  type="button"
                  size="sm"
                  variant="gold"
                  onClick={() => setReleaseConfirmOpen(true)}
                >
                  <Unlock className="h-3.5 w-3.5" />
                  Liberar comissões vencidas
                </Button>
              </div>
            }
          />
        </TabsContent>

        <TabsContent value="saques">
          <DataTable
            data={payouts}
            columns={payoutColumns}
            loading={loading}
            csvFilename="hayye-saques"
            csvColumns={[
              { header: 'ID', accessor: (p) => p.id },
              { header: 'Solicitado em', accessor: (p) => formatDateTime(p.created_at) },
              { header: 'Beneficiário', accessor: (p) => p.profiles?.full_name || p.user_id },
              { header: 'Chave PIX', accessor: (p) => p.pix_key },
              { header: 'Valor (R$)', accessor: (p) => p.amount },
              { header: 'Status', accessor: (p) => p.status },
              { header: 'Observação', accessor: (p) => p.note },
            ]}
            searchPlaceholder="Buscar saque por usuário ou PIX..."
          />
        </TabsContent>
      </Tabs>

      {/* Rule Modal */}
      <Dialog open={ruleModalOpen} onOpenChange={setRuleModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingRule ? 'Editar regra' : 'Nova regra de comissão'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveRule} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="r-scope">Escopo *</Label>
              <SelectField
                id="r-scope"
                value={rScope}
                onChange={(e) => setRScope(e.target.value as 'global' | 'category' | 'product')}
              >
                <option value="global">Global</option>
                <option value="category">Categoria</option>
                <option value="product">Produto</option>
              </SelectField>
            </div>

            {rScope === 'category' && (
              <div className="space-y-1.5">
                <Label htmlFor="r-cat">Categoria *</Label>
                <SelectField
                  id="r-cat"
                  required
                  value={rCategoryId}
                  onChange={(e) => setRCategoryId(e.target.value)}
                >
                  <option value="">Selecione...</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </SelectField>
              </div>
            )}

            {rScope === 'product' && (
              <div className="space-y-1.5">
                <Label htmlFor="r-prod">Produto *</Label>
                <SelectField
                  id="r-prod"
                  required
                  value={rProductId}
                  onChange={(e) => setRProductId(e.target.value)}
                >
                  <option value="">Selecione...</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </SelectField>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="r-percent">Percentual (%) *</Label>
              <Input
                id="r-percent"
                type="number"
                step="0.01"
                min="0"
                max="100"
                required
                value={rPercent}
                onChange={(e) => setRPercent(e.target.value)}
                className="font-mono"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="r-start">Início</Label>
                <Input
                  id="r-start"
                  type="datetime-local"
                  value={rStartsAt}
                  onChange={(e) => setRStartsAt(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="r-end">Fim</Label>
                <Input
                  id="r-end"
                  type="datetime-local"
                  value={rEndsAt}
                  onChange={(e) => setREndsAt(e.target.value)}
                />
              </div>
            </div>

            <label className="flex items-center justify-between rounded-lg border border-[#EFEAE0] px-3 py-2 text-xs font-medium">
              Regra ativa
              <Switch checked={rActive} onCheckedChange={setRActive} />
            </label>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRuleModalOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={savingRule}>
                {savingRule ? 'Salvando...' : 'Salvar regra'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Adjust Commission Form Modal */}
      <Dialog open={!!adjustTarget} onOpenChange={(o) => !o && setAdjustTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Ajuste manual de comissão</DialogTitle>
            <DialogDescription>
              Beneficiário: {adjustTarget?.beneficiary?.full_name || adjustTarget?.beneficiary_id}
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!adjustReason.trim()) {
                toast.error('O motivo do ajuste é obrigatório.');
                return;
              }
              setAdjustConfirmOpen(true);
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="adj-amount">Novo valor (R$) *</Label>
              <Input
                id="adj-amount"
                type="number"
                step="0.01"
                required
                value={adjustAmount}
                onChange={(e) => setAdjustAmount(e.target.value)}
                className="font-mono"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="adj-reason">Motivo obrigatório *</Label>
              <Textarea
                id="adj-reason"
                required
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                placeholder="Justificativa do ajuste financeiro..."
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAdjustTarget(null)}>
                Cancelar
              </Button>
              <Button type="submit">Continuar</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Payout Note Modal */}
      <Dialog open={!!payoutAction} onOpenChange={(o) => !o && setPayoutAction(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {payoutAction?.status === 'pago' ? 'Marcar saque como pago' : 'Recusar saque'}
            </DialogTitle>
            <DialogDescription>
              {payoutAction?.payout.profiles?.full_name} ·{' '}
              {formatBRL(payoutAction?.payout.amount)}
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setPayoutConfirmOpen(true);
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="payout-note">Observação / Comprovante</Label>
              <Textarea
                id="payout-note"
                value={payoutNote}
                onChange={(e) => setPayoutNote(e.target.value)}
                placeholder="ID da transferência PIX ou motivo da recusa..."
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPayoutAction(null)}>
                Cancelar
              </Button>
              <Button
                type="submit"
                variant={payoutAction?.status === 'pago' ? 'default' : 'destructive'}
              >
                Continuar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Money Confirmation Dialogs */}
      <MoneyConfirmDialog
        open={releaseConfirmOpen}
        onOpenChange={setReleaseConfirmOpen}
        title="Liberar comissões vencidas"
        description="Esta ação executará admin_release_commissions() e disponibilizará para saque todas as comissões cujo prazo de liberação já venceu."
        confirmLabel="Liberar comissões"
        loading={releasing}
        onConfirm={handleReleaseCommissions}
      />

      <MoneyConfirmDialog
        open={adjustConfirmOpen}
        onOpenChange={setAdjustConfirmOpen}
        title="Confirmar ajuste de comissão"
        description={`Você está alterando o valor desta comissão de ${formatBRL(
          adjustTarget?.amount
        )} para ${formatBRL(Number(adjustAmount))}. Motivo: "${adjustReason}".`}
        highlightValue={formatBRL(Number(adjustAmount))}
        confirmLabel="Confirmar ajuste"
        loading={adjusting}
        onConfirm={handleAdjustCommission}
      />

      <MoneyConfirmDialog
        open={payoutConfirmOpen}
        onOpenChange={setPayoutConfirmOpen}
        title={
          payoutAction?.status === 'pago'
            ? 'Confirmar pagamento de saque'
            : 'Confirmar recusa de saque'
        }
        description={
          payoutAction?.status === 'pago'
            ? 'Confirme somente após realizar a transferência PIX para o beneficiário.'
            : 'O saque será marcado como recusado via admin_mark_payout.'
        }
        highlightValue={formatBRL(payoutAction?.payout.amount)}
        confirmLabel={payoutAction?.status === 'pago' ? 'Confirmar pago' : 'Confirmar recusa'}
        destructive={payoutAction?.status === 'recusado'}
        loading={processingPayout}
        onConfirm={handleMarkPayout}
      />
    </div>
  );
}
