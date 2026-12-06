import * as React from 'react';
import { type ColumnDef } from '@/src/components/shared/DataTable';
import {
  Check,
  Edit2,
  PackageCheck,
  Plus,
  RefreshCw,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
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
import { SelectField } from '@/src/components/ui/select';
import { Switch } from '@/src/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/src/components/ui/tabs';
import { supabase } from '@/src/lib/supabase';
import { formatDateTime, formatNumber, getErrorMessage } from '@/src/lib/utils';
import type {
  Achievement,
  RewardCampaign,
  RewardItem,
  RewardRedemption,
  RewardTier,
} from '@/src/types/database';

export function RewardsModule() {
  const [tiers, setTiers] = React.useState<RewardTier[]>([]);
  const [campaigns, setCampaigns] = React.useState<RewardCampaign[]>([]);
  const [achievements, setAchievements] = React.useState<Achievement[]>([]);
  const [rewards, setRewards] = React.useState<RewardItem[]>([]);
  const [redemptions, setRedemptions] = React.useState<RewardRedemption[]>([]);
  const [loading, setLoading] = React.useState(true);

  // Tier Modal
  const [tierModalOpen, setTierModalOpen] = React.useState(false);
  const [editingTier, setEditingTier] = React.useState<RewardTier | null>(null);
  const [tName, setTName] = React.useState('');
  const [tSortOrder, setTSortOrder] = React.useState('1');
  const [tMinPurchases, setTMinPurchases] = React.useState('0');
  const [tMinNewBuyers, setTMinNewBuyers] = React.useState('0');
  const [tMinRepurchase, setTMinRepurchase] = React.useState('0');
  const [tIcon, setTIcon] = React.useState('');

  // Campaign Modal
  const [campModalOpen, setCampModalOpen] = React.useState(false);
  const [editingCamp, setEditingCamp] = React.useState<RewardCampaign | null>(null);
  const [cmName, setCmName] = React.useState('');
  const [cmDesc, setCmDesc] = React.useState('');
  const [cmStarts, setCmStarts] = React.useState('');
  const [cmEnds, setCmEnds] = React.useState('');
  const [cmActive, setCmActive] = React.useState(true);

  // Achievement Modal
  const [achModalOpen, setAchModalOpen] = React.useState(false);
  const [editingAch, setEditingAch] = React.useState<Achievement | null>(null);
  const [aName, setAName] = React.useState('');
  const [aDesc, setADesc] = React.useState('');
  const [aIcon, setAIcon] = React.useState('');
  const [aPoints, setAPoints] = React.useState('0');
  const [aCriteria, setACriteria] = React.useState('');
  const [aActive, setAActive] = React.useState(true);

  // Reward Item Modal
  const [rewardModalOpen, setRewardModalOpen] = React.useState(false);
  const [editingReward, setEditingReward] = React.useState<RewardItem | null>(null);
  const [rwName, setRwName] = React.useState('');
  const [rwDesc, setRwDesc] = React.useState('');
  const [rwImageUrl, setRwImageUrl] = React.useState('');
  const [rwMinTierId, setRwMinTierId] = React.useState('');
  const [rwStock, setRwStock] = React.useState('0');
  const [rwActive, setRwActive] = React.useState(true);

  // Redemption shipment modal
  const [shipRedemption, setShipRedemption] = React.useState<RewardRedemption | null>(null);
  const [shipTracking, setShipTracking] = React.useState('');
  const [shipNote, setShipNote] = React.useState('');

  const [saving, setSaving] = React.useState(false);

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    try {
      const [tierRes, campRes, achRes, rwRes, redRes] = await Promise.all([
        supabase.from('reward_tiers').select('*').order('sort_order', { ascending: true }),
        supabase.from('reward_campaigns').select('*').order('created_at', { ascending: false }),
        supabase.from('achievements').select('*').order('created_at', { ascending: false }),
        supabase
          .from('rewards')
          .select('*, reward_tiers(name)')
          .order('created_at', { ascending: false }),
        supabase
          .from('reward_redemptions')
          .select('*, profiles:user_id(id, full_name, email), rewards:reward_id(id, name)')
          .order('created_at', { ascending: false }),
      ]);

      if (tierRes.error) throw tierRes.error;
      setTiers((tierRes.data as RewardTier[]) || []);
      setCampaigns((campRes.data as RewardCampaign[]) || []);
      setAchievements((achRes.data as Achievement[]) || []);
      setRewards((rwRes.data as RewardItem[]) || []);
      setRedemptions((redRes.data as RewardRedemption[]) || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao carregar módulo de Rewards.'));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Tier CRUD
  const openTierForm = (t?: RewardTier) => {
    if (t) {
      setEditingTier(t);
      setTName(t.name);
      setTSortOrder(String(t.sort_order ?? 1));
      setTMinPurchases(String(t.min_purchases ?? 0));
      setTMinNewBuyers(String(t.min_new_buyers ?? 0));
      setTMinRepurchase(String(t.min_repurchase_clients ?? 0));
      setTIcon(t.icon || '');
    } else {
      setEditingTier(null);
      setTName('');
      setTSortOrder(String(tiers.length + 1));
      setTMinPurchases('0');
      setTMinNewBuyers('0');
      setTMinRepurchase('0');
      setTIcon('');
    }
    setTierModalOpen(true);
  };

  const saveTier = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: tName.trim(),
        sort_order: Number(tSortOrder) || 0,
        min_purchases: Number(tMinPurchases) || 0,
        min_new_buyers: Number(tMinNewBuyers) || 0,
        min_repurchase_clients: Number(tMinRepurchase) || 0,
        icon: tIcon.trim() || null,
      };
      if (editingTier) {
        const { error } = await supabase
          .from('reward_tiers')
          .update(payload)
          .eq('id', editingTier.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('reward_tiers').insert(payload);
        if (error) throw error;
      }
      toast.success('Nível salvo.');
      setTierModalOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao salvar nível.'));
    } finally {
      setSaving(false);
    }
  };

  const deleteRow = async (table: string, id: string, label: string) => {
    try {
      const { error } = await supabase.from(table).delete().eq('id', id);
      if (error) throw error;
      toast.success(`${label} removido.`);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, `Erro ao remover ${label.toLowerCase()}.`));
    }
  };

  // Campaign CRUD
  const openCampaignForm = (c?: RewardCampaign) => {
    if (c) {
      setEditingCamp(c);
      setCmName(c.name);
      setCmDesc(c.description || '');
      setCmStarts(c.starts_at ? c.starts_at.slice(0, 16) : '');
      setCmEnds(c.ends_at ? c.ends_at.slice(0, 16) : '');
      setCmActive(Boolean(c.active));
    } else {
      setEditingCamp(null);
      setCmName('');
      setCmDesc('');
      setCmStarts('');
      setCmEnds('');
      setCmActive(true);
    }
    setCampModalOpen(true);
  };

  const saveCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: cmName.trim(),
        description: cmDesc.trim() || null,
        starts_at: cmStarts ? new Date(cmStarts).toISOString() : null,
        ends_at: cmEnds ? new Date(cmEnds).toISOString() : null,
        active: cmActive,
      };
      if (editingCamp) {
        const { error } = await supabase
          .from('reward_campaigns')
          .update(payload)
          .eq('id', editingCamp.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('reward_campaigns').insert(payload);
        if (error) throw error;
      }
      toast.success('Campanha salva.');
      setCampModalOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao salvar campanha.'));
    } finally {
      setSaving(false);
    }
  };

  // Achievement CRUD
  const openAchievementForm = (a?: Achievement) => {
    if (a) {
      setEditingAch(a);
      setAName(a.name);
      setADesc(a.description || '');
      setAIcon(a.icon || '');
      setAPoints(String(a.points ?? 0));
      setACriteria(a.criteria || '');
      setAActive(Boolean(a.active ?? true));
    } else {
      setEditingAch(null);
      setAName('');
      setADesc('');
      setAIcon('');
      setAPoints('0');
      setACriteria('');
      setAActive(true);
    }
    setAchModalOpen(true);
  };

  const saveAchievement = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: aName.trim(),
        description: aDesc.trim() || null,
        icon: aIcon.trim() || null,
        points: Number(aPoints) || 0,
        criteria: aCriteria.trim() || null,
        active: aActive,
      };
      if (editingAch) {
        const { error } = await supabase
          .from('achievements')
          .update(payload)
          .eq('id', editingAch.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('achievements').insert(payload);
        if (error) throw error;
      }
      toast.success('Conquista salva.');
      setAchModalOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao salvar conquista.'));
    } finally {
      setSaving(false);
    }
  };

  // Reward Item CRUD
  const openRewardForm = (rw?: RewardItem) => {
    if (rw) {
      setEditingReward(rw);
      setRwName(rw.name);
      setRwDesc(rw.description || '');
      setRwImageUrl(rw.image_url || '');
      setRwMinTierId(rw.min_tier_id || '');
      setRwStock(String(rw.stock ?? 0));
      setRwActive(Boolean(rw.active ?? true));
    } else {
      setEditingReward(null);
      setRwName('');
      setRwDesc('');
      setRwImageUrl('');
      setRwMinTierId(tiers[0]?.id || '');
      setRwStock('10');
      setRwActive(true);
    }
    setRewardModalOpen(true);
  };

  const saveReward = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: rwName.trim(),
        description: rwDesc.trim() || null,
        image_url: rwImageUrl.trim() || null,
        min_tier_id: rwMinTierId || null,
        stock: Number(rwStock) || 0,
        active: rwActive,
      };
      if (editingReward) {
        const { error } = await supabase
          .from('rewards')
          .update(payload)
          .eq('id', editingReward.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('rewards').insert(payload);
        if (error) throw error;
      }
      toast.success('Prêmio salvo.');
      setRewardModalOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao salvar prêmio.'));
    } finally {
      setSaving(false);
    }
  };

  // Redemptions status actions
  const updateRedemptionStatus = async (
    id: string,
    status: string,
    extra: Record<string, unknown> = {}
  ) => {
    try {
      const { error } = await supabase
        .from('reward_redemptions')
        .update({ status, ...extra })
        .eq('id', id);
      if (error) throw error;
      toast.success(`Resgate atualizado para "${status}".`);
      setShipRedemption(null);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao atualizar resgate.'));
    }
  };

  const tierCols = React.useMemo<ColumnDef<RewardTier, unknown>[]>(
    () => [
      { accessorKey: 'sort_order', header: 'Ordem' },
      {
        accessorKey: 'name',
        header: 'Nível',
        cell: ({ row }) => (
          <span className="font-medium text-[#163A2B]">
            {row.original.icon ? `${row.original.icon} ` : ''}
            {row.original.name}
          </span>
        ),
      },
      {
        accessorKey: 'min_purchases',
        header: 'Min. compras',
        cell: ({ row }) => (
          <span className="font-mono tabular-nums">{formatNumber(row.original.min_purchases)}</span>
        ),
      },
      {
        accessorKey: 'min_new_buyers',
        header: 'Min. novos compradores',
        cell: ({ row }) => (
          <span className="font-mono tabular-nums">{formatNumber(row.original.min_new_buyers)}</span>
        ),
      },
      {
        accessorKey: 'min_repurchase_clients',
        header: 'Min. clientes recompra',
        cell: ({ row }) => (
          <span className="font-mono tabular-nums">
            {formatNumber(row.original.min_repurchase_clients)}
          </span>
        ),
      },
      {
        id: 'actions',
        header: 'Ações',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="sm" onClick={() => openTierForm(row.original)}>
              <Edit2 className="h-3.5 w-3.5" />
              Editar
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-[#B91C1C]"
              onClick={() => void deleteRow('reward_tiers', row.original.id, 'Nível')}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        ),
      },
    ],
    [tiers]
  );

  const campCols = React.useMemo<ColumnDef<RewardCampaign, unknown>[]>(
    () => [
      { accessorKey: 'name', header: 'Campanha' },
      {
        accessorKey: 'starts_at',
        header: 'Início',
        cell: ({ row }) => (
          <span className="text-xs tabular-nums">{formatDateTime(row.original.starts_at)}</span>
        ),
      },
      {
        accessorKey: 'ends_at',
        header: 'Fim',
        cell: ({ row }) => (
          <span className="text-xs tabular-nums">{formatDateTime(row.original.ends_at)}</span>
        ),
      },
      {
        accessorKey: 'active',
        header: 'Status',
        cell: ({ row }) => <StatusText status={row.original.active ? 'ativo' : 'inativo'} />,
      },
      {
        id: 'actions',
        header: 'Ações',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="sm" onClick={() => openCampaignForm(row.original)}>
              <Edit2 className="h-3.5 w-3.5" />
              Editar
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-[#B91C1C]"
              onClick={() => void deleteRow('reward_campaigns', row.original.id, 'Campanha')}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        ),
      },
    ],
    []
  );

  const achCols = React.useMemo<ColumnDef<Achievement, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Conquista',
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-[#18241E]">
              {row.original.icon ? `${row.original.icon} ` : ''}
              {row.original.name}
            </p>
            <p className="text-xs text-[#5C6B63]">{row.original.description || '—'}</p>
          </div>
        ),
      },
      {
        accessorKey: 'points',
        header: 'Pontos',
        cell: ({ row }) => (
          <span className="font-mono tabular-nums">{formatNumber(row.original.points)}</span>
        ),
      },
      {
        accessorKey: 'active',
        header: 'Status',
        cell: ({ row }) => (
          <StatusText status={row.original.active !== false ? 'ativo' : 'inativo'} />
        ),
      },
      {
        id: 'actions',
        header: 'Ações',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => openAchievementForm(row.original)}
            >
              <Edit2 className="h-3.5 w-3.5" />
              Editar
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-[#B91C1C]"
              onClick={() => void deleteRow('achievements', row.original.id, 'Conquista')}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        ),
      },
    ],
    []
  );

  const rewardCols = React.useMemo<ColumnDef<RewardItem, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Prêmio',
        cell: ({ row }) => (
          <div className="flex items-center gap-3">
            {row.original.image_url && (
              <img
                src={row.original.image_url}
                alt={row.original.name}
                referrerPolicy="no-referrer"
                className="h-9 w-9 rounded-md border border-[#E6DFD1] object-cover"
              />
            )}
            <div>
              <p className="font-medium text-[#18241E]">{row.original.name}</p>
              <p className="text-xs text-[#5C6B63]">{row.original.description || '—'}</p>
            </div>
          </div>
        ),
      },
      {
        accessorKey: 'reward_tiers.name',
        header: 'Nível mínimo',
        cell: ({ row }) => row.original.reward_tiers?.name || 'Livre',
      },
      {
        accessorKey: 'stock',
        header: 'Estoque',
        cell: ({ row }) => (
          <span className="font-mono tabular-nums">{formatNumber(row.original.stock)}</span>
        ),
      },
      {
        id: 'actions',
        header: 'Ações',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="sm" onClick={() => openRewardForm(row.original)}>
              <Edit2 className="h-3.5 w-3.5" />
              Editar
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-[#B91C1C]"
              onClick={() => void deleteRow('rewards', row.original.id, 'Prêmio')}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        ),
      },
    ],
    [tiers]
  );

  const redemptionCols = React.useMemo<ColumnDef<RewardRedemption, unknown>[]>(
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
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.profiles?.full_name || row.original.user_id}</p>
            <p className="text-xs text-[#5C6B63]">{row.original.profiles?.email}</p>
          </div>
        ),
      },
      {
        accessorKey: 'rewards.name',
        header: 'Prêmio',
        cell: ({ row }) => row.original.rewards?.name || row.original.reward_id,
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
          const rd = row.original;
          return (
            <div className="flex flex-wrap items-center gap-1.5">
              {rd.status === 'solicitado' || rd.status === 'pendente' ? (
                <>
                  <Button
                    size="sm"
                    onClick={() => void updateRedemptionStatus(rd.id, 'aprovado')}
                  >
                    <Check className="h-3.5 w-3.5" />
                    Aprovar
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => void updateRedemptionStatus(rd.id, 'recusado')}
                  >
                    <X className="h-3.5 w-3.5" />
                    Recusar
                  </Button>
                </>
              ) : rd.status === 'aprovado' ? (
                <Button
                  size="sm"
                  variant="gold"
                  onClick={() => {
                    setShipRedemption(rd);
                    setShipTracking(rd.tracking_code || '');
                    setShipNote(rd.note || '');
                  }}
                >
                  <Truck className="h-3.5 w-3.5" />
                  Enviar
                </Button>
              ) : rd.status === 'enviado' ? (
                <Button
                  size="sm"
                  onClick={() => void updateRedemptionStatus(rd.id, 'entregue')}
                >
                  <PackageCheck className="h-3.5 w-3.5" />
                  Entregar
                </Button>
              ) : (
                <span className="text-xs text-[#5C6B63]">
                  {rd.tracking_code || rd.note || 'Finalizado'}
                </span>
              )}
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
        title="Rewards & Fidelidade"
        description="Gerencie níveis, campanhas, conquistas, catálogo de prêmios e fluxo de resgates."
        actions={
          <Button variant="outline" size="sm" onClick={() => void loadAll()} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </Button>
        }
      />

      <Tabs defaultValue="tiers">
        <TabsList>
          <TabsTrigger value="tiers">Níveis ({tiers.length})</TabsTrigger>
          <TabsTrigger value="campanhas">Campanhas ({campaigns.length})</TabsTrigger>
          <TabsTrigger value="conquistas">Conquistas ({achievements.length})</TabsTrigger>
          <TabsTrigger value="premios">Prêmios ({rewards.length})</TabsTrigger>
          <TabsTrigger value="resgates">Resgates ({redemptions.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="tiers">
          <DataTable
            data={tiers}
            columns={tierCols}
            loading={loading}
            csvFilename="hayye-reward-tiers"
            toolbarExtra={
              <Button size="sm" onClick={() => openTierForm()}>
                <Plus className="h-3.5 w-3.5" />
                Novo nível
              </Button>
            }
          />
        </TabsContent>

        <TabsContent value="campanhas">
          <DataTable
            data={campaigns}
            columns={campCols}
            loading={loading}
            csvFilename="hayye-reward-campanhas"
            toolbarExtra={
              <Button size="sm" onClick={() => openCampaignForm()}>
                <Plus className="h-3.5 w-3.5" />
                Nova campanha
              </Button>
            }
          />
        </TabsContent>

        <TabsContent value="conquistas">
          <DataTable
            data={achievements}
            columns={achCols}
            loading={loading}
            csvFilename="hayye-conquistas"
            toolbarExtra={
              <Button size="sm" onClick={() => openAchievementForm()}>
                <Plus className="h-3.5 w-3.5" />
                Nova conquista
              </Button>
            }
          />
        </TabsContent>

        <TabsContent value="premios">
          <DataTable
            data={rewards}
            columns={rewardCols}
            loading={loading}
            csvFilename="hayye-premios"
            toolbarExtra={
              <Button size="sm" onClick={() => openRewardForm()}>
                <Plus className="h-3.5 w-3.5" />
                Novo prêmio
              </Button>
            }
          />
        </TabsContent>

        <TabsContent value="resgates">
          <DataTable
            data={redemptions}
            columns={redemptionCols}
            loading={loading}
            csvFilename="hayye-resgates"
          />
        </TabsContent>
      </Tabs>

      {/* Tier Dialog */}
      <Dialog open={tierModalOpen} onOpenChange={setTierModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingTier ? 'Editar nível' : 'Novo nível'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={saveTier} className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2 space-y-1.5">
                <Label>Nome *</Label>
                <Input required value={tName} onChange={(e) => setTName(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Ordem *</Label>
                <Input
                  type="number"
                  required
                  value={tSortOrder}
                  onChange={(e) => setTSortOrder(e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>Min. compras</Label>
                <Input
                  type="number"
                  min="0"
                  value={tMinPurchases}
                  onChange={(e) => setTMinPurchases(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Novos comp.</Label>
                <Input
                  type="number"
                  min="0"
                  value={tMinNewBuyers}
                  onChange={(e) => setTMinNewBuyers(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Recompras</Label>
                <Input
                  type="number"
                  min="0"
                  value={tMinRepurchase}
                  onChange={(e) => setTMinRepurchase(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Ícone / Símbolo</Label>
              <Input
                value={tIcon}
                onChange={(e) => setTIcon(e.target.value)}
                placeholder="Ex: crown, star ou nome do ícone"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setTierModalOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={saving}>
                Salvar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Campaign Dialog */}
      <Dialog open={campModalOpen} onOpenChange={setCampModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingCamp ? 'Editar campanha' : 'Nova campanha'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={saveCampaign} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Nome *</Label>
              <Input required value={cmName} onChange={(e) => setCmName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Descrição</Label>
              <Textarea value={cmDesc} onChange={(e) => setCmDesc(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Início</Label>
                <Input
                  type="datetime-local"
                  value={cmStarts}
                  onChange={(e) => setCmStarts(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Fim</Label>
                <Input
                  type="datetime-local"
                  value={cmEnds}
                  onChange={(e) => setCmEnds(e.target.value)}
                />
              </div>
            </div>
            <label className="flex items-center justify-between rounded-lg border border-[#EFEAE0] px-3 py-2 text-xs font-medium">
              Campanha ativa
              <Switch checked={cmActive} onCheckedChange={setCmActive} />
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCampModalOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={saving}>
                Salvar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Achievement Dialog */}
      <Dialog open={achModalOpen} onOpenChange={setAchModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingAch ? 'Editar conquista' : 'Nova conquista'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={saveAchievement} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Nome *</Label>
              <Input required value={aName} onChange={(e) => setAName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Descrição</Label>
              <Textarea value={aDesc} onChange={(e) => setADesc(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Ícone</Label>
                <Input value={aIcon} onChange={(e) => setAIcon(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Pontos</Label>
                <Input
                  type="number"
                  value={aPoints}
                  onChange={(e) => setAPoints(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Critério</Label>
              <Input value={aCriteria} onChange={(e) => setACriteria(e.target.value)} />
            </div>
            <label className="flex items-center justify-between rounded-lg border border-[#EFEAE0] px-3 py-2 text-xs font-medium">
              Ativa
              <Switch checked={aActive} onCheckedChange={setAActive} />
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAchModalOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={saving}>
                Salvar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reward Item Dialog */}
      <Dialog open={rewardModalOpen} onOpenChange={setRewardModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingReward ? 'Editar prêmio' : 'Novo prêmio'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={saveReward} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Nome *</Label>
              <Input required value={rwName} onChange={(e) => setRwName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Descrição</Label>
              <Textarea value={rwDesc} onChange={(e) => setRwDesc(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>URL da imagem</Label>
              <Input
                value={rwImageUrl}
                onChange={(e) => setRwImageUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Nível mínimo</Label>
                <SelectField
                  value={rwMinTierId}
                  onChange={(e) => setRwMinTierId(e.target.value)}
                >
                  <option value="">Sem exigência</option>
                  {tiers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </SelectField>
              </div>
              <div className="space-y-1.5">
                <Label>Estoque *</Label>
                <Input
                  type="number"
                  min="0"
                  required
                  value={rwStock}
                  onChange={(e) => setRwStock(e.target.value)}
                />
              </div>
            </div>
            <label className="flex items-center justify-between rounded-lg border border-[#EFEAE0] px-3 py-2 text-xs font-medium">
              Prêmio ativo
              <Switch checked={rwActive} onCheckedChange={setRwActive} />
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRewardModalOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={saving}>
                Salvar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Ship Redemption Dialog */}
      <Dialog open={!!shipRedemption} onOpenChange={(o) => !o && setShipRedemption(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Enviar prêmio resgatado</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!shipRedemption) return;
              void updateRedemptionStatus(shipRedemption.id, 'enviado', {
                tracking_code: shipTracking.trim() || null,
                note: shipNote.trim() || null,
              });
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label>Código de rastreio</Label>
              <Input
                value={shipTracking}
                onChange={(e) => setShipTracking(e.target.value)}
                className="font-mono"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Observação</Label>
              <Textarea value={shipNote} onChange={(e) => setShipNote(e.target.value)} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShipRedemption(null)}>
                Cancelar
              </Button>
              <Button type="submit">Confirmar envio</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
