import * as React from 'react';
import { type ColumnDef } from '@/src/components/shared/DataTable';
import { Eye, RefreshCw, ShieldBan, ShieldCheck, UserCog } from 'lucide-react';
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
import { Input, Textarea } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { SelectField } from '@/src/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/src/components/ui/tabs';
import { supabase } from '@/src/lib/supabase';
import { formatBRL, formatDate, formatDateTime, getErrorMessage } from '@/src/lib/utils';
import type { Commission, Order, Profile } from '@/src/types/database';

export function UsersModule() {
  const [users, setUsers] = React.useState<Profile[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState('');
  const [roleFilter, setRoleFilter] = React.useState('');
  const [profStatusFilter, setProfStatusFilter] = React.useState('');
  const [accountStatusFilter, setAccountStatusFilter] = React.useState('');

  // Detail modal state
  const [selectedUser, setSelectedUser] = React.useState<Profile | null>(null);
  const [detailLoading, setDetailLoading] = React.useState(false);
  const [referrer, setReferrer] = React.useState<Profile | null>(null);
  const [referrals, setReferrals] = React.useState<Profile[]>([]);
  const [userOrders, setUserOrders] = React.useState<Order[]>([]);
  const [userCommissions, setUserCommissions] = React.useState<Commission[]>([]);

  // Action states inside detail
  const [newRole, setNewRole] = React.useState('');
  const [savingRole, setSavingRole] = React.useState(false);
  const [savingStatus, setSavingStatus] = React.useState(false);

  // Change referrer dialog
  const [referrerModalOpen, setReferrerModalOpen] = React.useState(false);
  const [newReferrerId, setNewReferrerId] = React.useState('');
  const [referrerReason, setReferrerReason] = React.useState('');
  const [savingReferrer, setSavingReferrer] = React.useState(false);

  const loadUsers = React.useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setUsers((data as Profile[]) || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao carregar usuários.'));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const loadUserDetail = async (user: Profile) => {
    setSelectedUser(user);
    setNewRole(user.role || 'cliente');
    setDetailLoading(true);
    setReferrer(null);
    setReferrals([]);
    setUserOrders([]);
    setUserCommissions([]);

    try {
      const [referrerRes, referralsRes, ordersRes, commissionsRes] = await Promise.all([
        user.referred_by
          ? supabase.from('profiles').select('*').eq('id', user.referred_by).maybeSingle()
          : Promise.resolve({ data: null, error: null }),
        supabase.from('profiles').select('*').eq('referred_by', user.id),
        supabase
          .from('orders')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('commissions')
          .select('*')
          .eq('beneficiary_id', user.id)
          .order('created_at', { ascending: false }),
      ]);

      if (referrerRes.data) setReferrer(referrerRes.data as Profile);
      setReferrals((referralsRes.data as Profile[]) || []);
      setUserOrders((ordersRes.data as Order[]) || []);
      setUserCommissions((commissionsRes.data as Commission[]) || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao carregar detalhes do usuário.'));
    } finally {
      setDetailLoading(false);
    }
  };

  const handleToggleAccountStatus = async () => {
    if (!selectedUser) return;
    const isSuspended = selectedUser.account_status === 'suspenso';
    const nextStatus = isSuspended ? 'ativo' : 'suspenso';
    setSavingStatus(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ account_status: nextStatus })
        .eq('id', selectedUser.id);
      if (error) throw error;

      toast.success(isSuspended ? 'Conta reativada.' : 'Conta suspensa.');
      const updated = { ...selectedUser, account_status: nextStatus };
      setSelectedUser(updated);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao atualizar status da conta.'));
    } finally {
      setSavingStatus(false);
    }
  };

  const handleUpdateRole = async () => {
    if (!selectedUser || !newRole) return;
    setSavingRole(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ role: newRole })
        .eq('id', selectedUser.id);
      if (error) throw error;

      toast.success('Role atualizada com sucesso.');
      const updated = { ...selectedUser, role: newRole };
      setSelectedUser(updated);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao alterar role.'));
    } finally {
      setSavingRole(false);
    }
  };

  const handleChangeReferrer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    if (!referrerReason.trim()) {
      toast.error('O motivo da alteração é obrigatório.');
      return;
    }

    setSavingReferrer(true);
    try {
      const { error } = await supabase.rpc('admin_change_referrer', {
        p_user_id: selectedUser.id,
        p_new_referrer: newReferrerId.trim() ? newReferrerId.trim() : null,
        p_reason: referrerReason.trim(),
      });
      if (error) throw error;

      toast.success('Indicador direto atualizado.');
      setReferrerModalOpen(false);
      setReferrerReason('');
      await loadUsers();
      const updatedUser: Profile = {
        ...selectedUser,
        referred_by: newReferrerId.trim() || null,
      };
      await loadUserDetail(updatedUser);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao corrigir indicador.'));
    } finally {
      setSavingReferrer(false);
    }
  };

  const filteredUsers = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter && (u.role || '') !== roleFilter) return false;
      if (profStatusFilter && (u.professional_status || '') !== profStatusFilter) return false;
      if (accountStatusFilter && (u.account_status || 'ativo') !== accountStatusFilter) return false;
      if (!q) return true;
      return (
        (u.full_name || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q) ||
        (u.cpf || '').toLowerCase().includes(q) ||
        (u.ref_code || '').toLowerCase().includes(q)
      );
    });
  }, [users, search, roleFilter, profStatusFilter, accountStatusFilter]);

  const roleOptions = React.useMemo(() => {
    const set = new Set<string>(['cliente', 'profissional', 'admin']);
    users.forEach((u) => {
      if (u.role) set.add(u.role);
    });
    return Array.from(set);
  }, [users]);

  const profStatusOptions = React.useMemo(() => {
    const set = new Set<string>(['nao_aplicavel', 'pendente', 'aprovado', 'recusado']);
    users.forEach((u) => {
      if (u.professional_status) set.add(u.professional_status);
    });
    return Array.from(set);
  }, [users]);

  const columns = React.useMemo<ColumnDef<Profile, unknown>[]>(
    () => [
      {
        accessorKey: 'full_name',
        header: 'Usuário',
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-[#18241E]">
              {row.original.full_name || 'Sem nome'}
            </p>
            <p className="text-xs text-[#5C6B63]">{row.original.email || '—'}</p>
          </div>
        ),
      },
      {
        accessorKey: 'role',
        header: 'Papel (Role)',
        cell: ({ row }) => (
          <span className="text-xs font-medium text-[#163A2B] capitalize">
            {row.original.role || 'cliente'}
          </span>
        ),
      },
      {
        accessorKey: 'professional_status',
        header: 'Status profissional',
        cell: ({ row }) =>
          row.original.professional_status ? (
            <StatusText status={row.original.professional_status} />
          ) : (
            <span className="text-xs text-[#8A9790]">—</span>
          ),
      },
      {
        accessorKey: 'account_status',
        header: 'Conta',
        cell: ({ row }) => <StatusText status={row.original.account_status || 'ativo'} />,
      },
      {
        accessorKey: 'ref_code',
        header: 'Código Ref.',
        cell: ({ row }) => (
          <span className="font-mono text-xs text-[#5C6B63]">
            {row.original.ref_code || '—'}
          </span>
        ),
      },
      {
        accessorKey: 'created_at',
        header: 'Cadastro',
        cell: ({ row }) => (
          <span className="text-xs text-[#5C6B63] tabular-nums">
            {formatDate(row.original.created_at)}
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
              void loadUserDetail(row.original);
            }}
          >
            <Eye className="h-3.5 w-3.5" />
            Detalhes
          </Button>
        ),
      },
    ],
    []
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Usuários"
        description="Gerencie contas, papéis, status profissionais e a árvore direta de indicações (1 nível)."
        actions={
          <Button variant="outline" size="sm" onClick={() => void loadUsers()} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </Button>
        }
      />

      <DataTable
        data={filteredUsers}
        columns={columns}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Buscar por nome, e-mail, CPF ou código..."
        csvFilename="hayye-usuarios"
        csvColumns={[
          { header: 'ID', accessor: (u) => u.id },
          { header: 'Nome', accessor: (u) => u.full_name },
          { header: 'E-mail', accessor: (u) => u.email },
          { header: 'Telefone', accessor: (u) => u.phone },
          { header: 'Role', accessor: (u) => u.role },
          { header: 'Status Profissional', accessor: (u) => u.professional_status },
          { header: 'Status Conta', accessor: (u) => u.account_status || 'ativo' },
          { header: 'Código Ref', accessor: (u) => u.ref_code },
          { header: 'Indicado Por', accessor: (u) => u.referred_by },
          { header: 'Cadastro', accessor: (u) => formatDateTime(u.created_at) },
        ]}
        onRowClick={(u) => void loadUserDetail(u)}
        toolbarExtra={
          <div className="flex flex-wrap items-center gap-2">
            <SelectField
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="w-[140px] text-xs"
              aria-label="Filtrar por role"
            >
              <option value="">Todas as roles</option>
              {roleOptions.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </SelectField>

            <SelectField
              value={profStatusFilter}
              onChange={(e) => setProfStatusFilter(e.target.value)}
              className="w-[175px] text-xs"
              aria-label="Filtrar por status profissional"
            >
              <option value="">Status profissional</option>
              {profStatusOptions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </SelectField>

            <SelectField
              value={accountStatusFilter}
              onChange={(e) => setAccountStatusFilter(e.target.value)}
              className="w-[145px] text-xs"
              aria-label="Filtrar por status da conta"
            >
              <option value="">Status da conta</option>
              <option value="ativo">Ativo</option>
              <option value="suspenso">Suspenso</option>
              <option value="inativo">Inativo</option>
            </SelectField>
          </div>
        }
      />

      {/* User Detail Dialog */}
      <Dialog open={!!selectedUser} onOpenChange={(open) => !open && setSelectedUser(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{selectedUser?.full_name || 'Detalhes do usuário'}</DialogTitle>
            <DialogDescription>
              {selectedUser?.email} · ID <span className="font-mono">{selectedUser?.id}</span>
            </DialogDescription>
          </DialogHeader>

          {selectedUser && (
            <div className="space-y-5">
              {/* Administrative Actions Bar */}
              <div className="flex flex-wrap items-end justify-between gap-4 rounded-lg border border-[#E6DFD1] bg-[#FBF8F2] p-4">
                <div className="flex flex-wrap items-end gap-2">
                  <div className="space-y-1">
                    <Label>Papel (Role)</Label>
                    <SelectField
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value)}
                      className="w-[150px]"
                    >
                      {roleOptions.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </SelectField>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void handleUpdateRole()}
                    disabled={savingRole || newRole === selectedUser.role}
                  >
                    <UserCog className="h-3.5 w-3.5" />
                    {savingRole ? 'Salvando...' : 'Salvar role'}
                  </Button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setNewReferrerId(selectedUser.referred_by || '');
                      setReferrerReason('');
                      setReferrerModalOpen(true);
                    }}
                  >
                    Corrigir indicador
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={
                      selectedUser.account_status === 'suspenso' ? 'default' : 'destructive'
                    }
                    onClick={() => void handleToggleAccountStatus()}
                    disabled={savingStatus}
                  >
                    {selectedUser.account_status === 'suspenso' ? (
                      <>
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Reativar conta
                      </>
                    ) : (
                      <>
                        <ShieldBan className="h-3.5 w-3.5" />
                        Suspender conta
                      </>
                    )}
                  </Button>
                </div>
              </div>

              <Tabs defaultValue="dados">
                <TabsList>
                  <TabsTrigger value="dados">Dados & Indicador</TabsTrigger>
                  <TabsTrigger value="indicados">
                    Indicados ({referrals.length})
                  </TabsTrigger>
                  <TabsTrigger value="pedidos">Pedidos ({userOrders.length})</TabsTrigger>
                  <TabsTrigger value="comissoes">
                    Comissões ({userCommissions.length})
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="dados" className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-sm">
                    <InfoField label="Telefone" value={selectedUser.phone || '—'} />
                    <InfoField label="CPF" value={selectedUser.cpf || '—'} mono />
                    <InfoField label="Código de indicação" value={selectedUser.ref_code || '—'} mono />
                    <InfoField
                      label="Status profissional"
                      value={selectedUser.professional_status || '—'}
                    />
                    <InfoField
                      label="Status da conta"
                      value={selectedUser.account_status || 'ativo'}
                    />
                    <InfoField label="Cadastro" value={formatDateTime(selectedUser.created_at)} />
                  </div>

                  <div className="rounded-lg border border-[#E6DFD1] p-4">
                    <p className="text-xs font-medium text-[#5C6B63]">
                      Indicador direto (1 nível)
                    </p>
                    {detailLoading ? (
                      <p className="mt-1 text-xs text-[#5C6B63]">Carregando...</p>
                    ) : referrer ? (
                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-medium text-[#163A2B]">
                            {referrer.full_name || 'Sem nome'}
                          </p>
                          <p className="text-xs text-[#5C6B63]">
                            {referrer.email} · Ref: {referrer.ref_code || '—'}
                          </p>
                        </div>
                        <span className="font-mono text-[11px] text-[#5C6B63]">
                          {referrer.id}
                        </span>
                      </div>
                    ) : (
                      <p className="mt-1 text-sm text-[#5C6B63]">
                        Sem indicador direto vinculado.
                      </p>
                    )}
                  </div>
                </TabsContent>

                <TabsContent value="indicados">
                  {detailLoading ? (
                    <p className="text-sm text-[#5C6B63]">Carregando indicados...</p>
                  ) : referrals.length === 0 ? (
                    <p className="text-sm text-[#5C6B63]">Nenhum indicado direto encontrado.</p>
                  ) : (
                    <div className="divide-y divide-[#EFEAE0] rounded-lg border border-[#E6DFD1]">
                      {referrals.map((r) => (
                        <div key={r.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                          <div>
                            <p className="font-medium text-[#18241E]">
                              {r.full_name || 'Sem nome'}
                            </p>
                            <p className="text-xs text-[#5C6B63]">{r.email}</p>
                          </div>
                          <span className="text-xs text-[#5C6B63] tabular-nums">
                            {formatDate(r.created_at)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="pedidos">
                  {detailLoading ? (
                    <p className="text-sm text-[#5C6B63]">Carregando pedidos...</p>
                  ) : userOrders.length === 0 ? (
                    <p className="text-sm text-[#5C6B63]">Nenhum pedido realizado.</p>
                  ) : (
                    <div className="divide-y divide-[#EFEAE0] rounded-lg border border-[#E6DFD1]">
                      {userOrders.map((o) => (
                        <div key={o.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                          <div>
                            <p className="font-mono text-xs font-medium text-[#163A2B]">
                              #{o.order_number || o.id.slice(0, 8)}
                            </p>
                            <p className="text-xs text-[#5C6B63] tabular-nums">
                              {formatDateTime(o.created_at)}
                            </p>
                          </div>
                          <div className="flex items-center gap-4">
                            <StatusText status={o.status} />
                            <span className="font-mono text-sm font-medium tabular-nums">
                              {formatBRL(o.total_amount)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="comissoes">
                  {detailLoading ? (
                    <p className="text-sm text-[#5C6B63]">Carregando comissões...</p>
                  ) : userCommissions.length === 0 ? (
                    <p className="text-sm text-[#5C6B63]">Nenhuma comissão lançada.</p>
                  ) : (
                    <div className="divide-y divide-[#EFEAE0] rounded-lg border border-[#E6DFD1]">
                      {userCommissions.map((c) => (
                        <div key={c.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                          <div>
                            <p className="text-xs text-[#5C6B63] tabular-nums">
                              {formatDateTime(c.created_at)}
                            </p>
                            {c.note && <p className="text-xs text-[#18241E]">{c.note}</p>}
                          </div>
                          <div className="flex items-center gap-4">
                            <StatusText status={c.status} />
                            <span className="font-mono text-sm font-semibold text-[#163A2B] tabular-nums">
                              {formatBRL(c.amount)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </TabsContent>
              </Tabs>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Change Referrer RPC Modal */}
      <Dialog open={referrerModalOpen} onOpenChange={setReferrerModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Corrigir indicador direto</DialogTitle>
            <DialogDescription>
              Alteração executada via função auditada <code className="font-mono">admin_change_referrer</code>. Motivo obrigatório.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleChangeReferrer} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="select-referrer">Selecionar novo indicador</Label>
              <SelectField
                id="select-referrer"
                value={newReferrerId}
                onChange={(e) => setNewReferrerId(e.target.value)}
              >
                <option value="">Sem indicador (remover vínculo)</option>
                {users
                  .filter((u) => u.id !== selectedUser?.id)
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.full_name || u.email} ({u.ref_code || u.id.slice(0, 8)})
                    </option>
                  ))}
              </SelectField>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="referrer-uuid">Ou informar UUID diretamente</Label>
              <Input
                id="referrer-uuid"
                value={newReferrerId}
                onChange={(e) => setNewReferrerId(e.target.value)}
                placeholder="UUID do indicador (opcional)"
                className="font-mono text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="referrer-reason">Motivo da alteração *</Label>
              <Textarea
                id="referrer-reason"
                required
                value={referrerReason}
                onChange={(e) => setReferrerReason(e.target.value)}
                placeholder="Descreva o motivo para registro em auditoria..."
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setReferrerModalOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={savingReferrer}>
                {savingReferrer ? 'Salvando...' : 'Confirmar alteração'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function InfoField({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-lg border border-[#EFEAE0] bg-[#FAF7F0]/60 px-3 py-2">
      <p className="text-[11px] text-[#5C6B63]">{label}</p>
      <p className={`mt-0.5 text-sm font-medium text-[#18241E] ${mono ? 'font-mono text-xs' : ''}`}>
        {value}
      </p>
    </div>
  );
}
