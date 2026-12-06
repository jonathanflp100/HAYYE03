import * as React from 'react';
import { type ColumnDef } from '@/src/components/shared/DataTable';
import {
  ArrowDown,
  ArrowUp,
  Code2,
  Edit2,
  Eye,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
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
import { Switch } from '@/src/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/src/components/ui/tabs';
import { supabase } from '@/src/lib/supabase';
import { formatDateTime, getErrorMessage } from '@/src/lib/utils';
import type {
  CarePlan,
  CarePlanItem,
  Product,
  Profile,
  Questionnaire,
  QuestionnaireQuestion,
  QuestionnaireResponse,
} from '@/src/types/database';

export function MyCareModule() {
  const [questionnaires, setQuestionnaires] = React.useState<Questionnaire[]>([]);
  const [responses, setResponses] = React.useState<QuestionnaireResponse[]>([]);
  const [carePlans, setCarePlans] = React.useState<CarePlan[]>([]);
  const [profiles, setProfiles] = React.useState<Profile[]>([]);
  const [products, setProducts] = React.useState<Product[]>([]);
  const [loading, setLoading] = React.useState(true);

  // Questionnaire Editor Modal
  const [qModalOpen, setQModalOpen] = React.useState(false);
  const [editingQ, setEditingQ] = React.useState<Questionnaire | null>(null);
  const [qTitle, setQTitle] = React.useState('');
  const [qDesc, setQDesc] = React.useState('');
  const [qActive, setQActive] = React.useState(true);
  const [qQuestions, setQQuestions] = React.useState<QuestionnaireQuestion[]>([]);
  const [rawJsonMode, setRawJsonMode] = React.useState(false);
  const [rawJsonText, setRawJsonText] = React.useState('[]');
  const [savingQ, setSavingQ] = React.useState(false);

  // Response detail modal
  const [selectedResp, setSelectedResp] = React.useState<QuestionnaireResponse | null>(null);

  // Care plan modal + items
  const [planModalOpen, setPlanModalOpen] = React.useState(false);
  const [editingPlan, setEditingPlan] = React.useState<CarePlan | null>(null);
  const [plUserId, setPlUserId] = React.useState('');
  const [plTitle, setPlTitle] = React.useState('');
  const [plNotes, setPlNotes] = React.useState('');
  const [plStatus, setPlStatus] = React.useState('ativo');
  const [savingPlan, setSavingPlan] = React.useState(false);

  // Plan Items Drawer/Modal
  const [itemsPlan, setItemsPlan] = React.useState<CarePlan | null>(null);
  const [planItems, setPlanItems] = React.useState<CarePlanItem[]>([]);
  const [loadingItems, setLoadingItems] = React.useState(false);
  const [itemTitle, setItemTitle] = React.useState('');
  const [itemProductId, setItemProductId] = React.useState('');
  const [itemDosage, setItemDosage] = React.useState('');
  const [itemFrequency, setItemFrequency] = React.useState('');
  const [itemNotes, setItemNotes] = React.useState('');
  const [savingItem, setSavingItem] = React.useState(false);

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    try {
      const [qRes, respRes, planRes, profRes, prodRes] = await Promise.all([
        supabase.from('questionnaires').select('*').order('created_at', { ascending: false }),
        supabase
          .from('questionnaire_responses')
          .select('*, profiles:user_id(id, full_name, email), questionnaires(title)')
          .order('created_at', { ascending: false }),
        supabase
          .from('care_plans')
          .select('*, profiles:user_id(id, full_name, email)')
          .order('created_at', { ascending: false }),
        supabase.from('profiles').select('id, full_name, email').order('full_name'),
        supabase.from('products').select('id, name, sku').order('name'),
      ]);

      if (qRes.error) throw qRes.error;
      setQuestionnaires((qRes.data as Questionnaire[]) || []);
      setResponses((respRes.data as QuestionnaireResponse[]) || []);
      setCarePlans((planRes.data as CarePlan[]) || []);
      setProfiles((profRes.data as Profile[]) || []);
      setProducts((prodRes.data as Product[]) || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao carregar módulo Meu cuidado.'));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const openQForm = (q?: Questionnaire) => {
    if (q) {
      setEditingQ(q);
      setQTitle(q.title);
      setQDesc(q.description || '');
      setQActive(Boolean(q.active));
      const qs = Array.isArray(q.questions) ? q.questions : [];
      setQQuestions(qs);
      setRawJsonText(JSON.stringify(qs, null, 2));
    } else {
      setEditingQ(null);
      setQTitle('');
      setQDesc('');
      setQActive(true);
      const initial: QuestionnaireQuestion[] = [
        {
          id: `q_${Date.now()}`,
          label: 'Qual é o seu principal objetivo de saúde?',
          type: 'text',
          required: true,
        },
      ];
      setQQuestions(initial);
      setRawJsonText(JSON.stringify(initial, null, 2));
    }
    setRawJsonMode(false);
    setQModalOpen(true);
  };

  const toggleJsonMode = () => {
    if (rawJsonMode) {
      try {
        const parsed = JSON.parse(rawJsonText);
        if (!Array.isArray(parsed)) throw new Error('JSON deve ser uma lista de perguntas.');
        setQQuestions(parsed as QuestionnaireQuestion[]);
        setRawJsonMode(false);
      } catch (err) {
        toast.error(getErrorMessage(err, 'JSON inválido.'));
      }
    } else {
      setRawJsonText(JSON.stringify(qQuestions, null, 2));
      setRawJsonMode(true);
    }
  };

  const addQuestion = () => {
    setQQuestions((prev) => [
      ...prev,
      {
        id: `q_${Date.now()}_${prev.length + 1}`,
        label: '',
        type: 'text',
        required: false,
        options: [],
      },
    ]);
  };

  const updateQuestion = (idx: number, patch: Partial<QuestionnaireQuestion>) => {
    setQQuestions((prev) => prev.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  };

  const moveQuestion = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= qQuestions.length) return;
    setQQuestions((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  };

  const saveQuestionnaire = async (e: React.FormEvent) => {
    e.preventDefault();
    let finalQuestions = qQuestions;
    if (rawJsonMode) {
      try {
        const parsed = JSON.parse(rawJsonText);
        if (!Array.isArray(parsed)) throw new Error('JSON deve ser um array.');
        finalQuestions = parsed as QuestionnaireQuestion[];
      } catch (err) {
        toast.error(getErrorMessage(err, 'Corrija o JSON antes de salvar.'));
        return;
      }
    }

    setSavingQ(true);
    try {
      const payload = {
        title: qTitle.trim(),
        description: qDesc.trim() || null,
        questions: finalQuestions,
        active: qActive,
      };
      if (editingQ) {
        const { error } = await supabase
          .from('questionnaires')
          .update(payload)
          .eq('id', editingQ.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('questionnaires').insert(payload);
        if (error) throw error;
      }
      toast.success('Questionário salvo.');
      setQModalOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao salvar questionário.'));
    } finally {
      setSavingQ(false);
    }
  };

  const deleteQuestionnaire = async (id: string) => {
    try {
      const { error } = await supabase.from('questionnaires').delete().eq('id', id);
      if (error) throw error;
      toast.success('Questionário excluído.');
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao excluir questionário.'));
    }
  };

  // Care plans
  const openPlanForm = (p?: CarePlan) => {
    if (p) {
      setEditingPlan(p);
      setPlUserId(p.user_id);
      setPlTitle(p.title);
      setPlNotes(p.notes || '');
      setPlStatus(p.status || 'ativo');
    } else {
      setEditingPlan(null);
      setPlUserId(profiles[0]?.id || '');
      setPlTitle('');
      setPlNotes('');
      setPlStatus('ativo');
    }
    setPlanModalOpen(true);
  };

  const savePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!plUserId) {
      toast.error('Selecione o usuário.');
      return;
    }
    setSavingPlan(true);
    try {
      const payload = {
        user_id: plUserId,
        title: plTitle.trim(),
        notes: plNotes.trim() || null,
        status: plStatus,
      };
      if (editingPlan) {
        const { error } = await supabase
          .from('care_plans')
          .update(payload)
          .eq('id', editingPlan.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('care_plans').insert(payload);
        if (error) throw error;
      }
      toast.success('Plano de cuidado salvo.');
      setPlanModalOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao salvar plano de cuidado.'));
    } finally {
      setSavingPlan(false);
    }
  };

  const openPlanItems = async (plan: CarePlan) => {
    setItemsPlan(plan);
    setLoadingItems(true);
    setItemTitle('');
    setItemProductId('');
    setItemDosage('');
    setItemFrequency('');
    setItemNotes('');
    try {
      const { data, error } = await supabase
        .from('care_plan_items')
        .select('*, products(name)')
        .eq('care_plan_id', plan.id)
        .order('sort_order', { ascending: true });
      if (error) throw error;
      setPlanItems((data as CarePlanItem[]) || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao carregar itens do plano.'));
    } finally {
      setLoadingItems(false);
    }
  };

  const handleAddPlanItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemsPlan) return;
    setSavingItem(true);
    try {
      const { error } = await supabase.from('care_plan_items').insert({
        care_plan_id: itemsPlan.id,
        title: itemTitle.trim(),
        product_id: itemProductId || null,
        dosage: itemDosage.trim() || null,
        frequency: itemFrequency.trim() || null,
        notes: itemNotes.trim() || null,
        sort_order: planItems.length + 1,
      });
      if (error) throw error;
      toast.success('Item adicionado ao plano.');
      await openPlanItems(itemsPlan);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao adicionar item.'));
    } finally {
      setSavingItem(false);
    }
  };

  const handleDeletePlanItem = async (itemId: string) => {
    if (!itemsPlan) return;
    try {
      const { error } = await supabase.from('care_plan_items').delete().eq('id', itemId);
      if (error) throw error;
      toast.success('Item removido.');
      await openPlanItems(itemsPlan);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao remover item.'));
    }
  };

  const qCols = React.useMemo<ColumnDef<Questionnaire, unknown>[]>(
    () => [
      { accessorKey: 'title', header: 'Questionário' },
      {
        id: 'count',
        header: 'Perguntas',
        cell: ({ row }) => (
          <span className="font-mono text-xs tabular-nums">
            {Array.isArray(row.original.questions) ? row.original.questions.length : 0}
          </span>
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
            <Button variant="outline" size="sm" onClick={() => openQForm(row.original)}>
              <Edit2 className="h-3.5 w-3.5" />
              Editar
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-[#B91C1C]"
              onClick={() => void deleteQuestionnaire(row.original.id)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        ),
      },
    ],
    []
  );

  const respCols = React.useMemo<ColumnDef<QuestionnaireResponse, unknown>[]>(
    () => [
      {
        accessorKey: 'created_at',
        header: 'Respondido em',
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
        accessorKey: 'questionnaires.title',
        header: 'Questionário',
        cell: ({ row }) => row.original.questionnaires?.title || row.original.questionnaire_id,
      },
      {
        id: 'actions',
        header: 'Ações',
        enableSorting: false,
        cell: ({ row }) => (
          <Button variant="outline" size="sm" onClick={() => setSelectedResp(row.original)}>
            <Eye className="h-3.5 w-3.5" />
            Ver respostas
          </Button>
        ),
      },
    ],
    []
  );

  const planCols = React.useMemo<ColumnDef<CarePlan, unknown>[]>(
    () => [
      {
        accessorKey: 'profiles.full_name',
        header: 'Paciente / Usuário',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.profiles?.full_name || row.original.user_id}</p>
            <p className="text-xs text-[#5C6B63]">{row.original.profiles?.email}</p>
          </div>
        ),
      },
      { accessorKey: 'title', header: 'Plano' },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusText status={row.original.status} />,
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
            <Button variant="outline" size="sm" onClick={() => void openPlanItems(row.original)}>
              Itens do plano
            </Button>
            <Button variant="ghost" size="sm" onClick={() => openPlanForm(row.original)}>
              <Edit2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        ),
      },
    ],
    [profiles]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Meu cuidado"
        description="Editor de questionários (JSONB), acompanhamento de respostas e planos de cuidado personalizados."
        actions={
          <Button variant="outline" size="sm" onClick={() => void loadAll()} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </Button>
        }
      />

      <Tabs defaultValue="questionarios">
        <TabsList>
          <TabsTrigger value="questionarios">Questionários ({questionnaires.length})</TabsTrigger>
          <TabsTrigger value="respostas">Respostas ({responses.length})</TabsTrigger>
          <TabsTrigger value="planos">Planos de cuidado ({carePlans.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="questionarios">
          <DataTable
            data={questionnaires}
            columns={qCols}
            loading={loading}
            csvFilename="hayye-questionarios"
            toolbarExtra={
              <Button size="sm" onClick={() => openQForm()}>
                <Plus className="h-3.5 w-3.5" />
                Novo questionário
              </Button>
            }
          />
        </TabsContent>

        <TabsContent value="respostas">
          <DataTable
            data={responses}
            columns={respCols}
            loading={loading}
            csvFilename="hayye-respostas-questionarios"
          />
        </TabsContent>

        <TabsContent value="planos">
          <DataTable
            data={carePlans}
            columns={planCols}
            loading={loading}
            csvFilename="hayye-planos-cuidado"
            toolbarExtra={
              <Button size="sm" onClick={() => openPlanForm()}>
                <Plus className="h-3.5 w-3.5" />
                Novo plano de cuidado
              </Button>
            }
          />
        </TabsContent>
      </Tabs>

      {/* Questionnaire Editor Modal */}
      <Dialog open={qModalOpen} onOpenChange={setQModalOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {editingQ ? 'Editar questionário' : 'Novo questionário'}
            </DialogTitle>
            <DialogDescription>
              Monte as perguntas visualmente ou edite diretamente a estrutura JSONB.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={saveQuestionnaire} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Título *</Label>
                <Input required value={qTitle} onChange={(e) => setQTitle(e.target.value)} />
              </div>
              <div className="flex items-end justify-between gap-2 pb-1">
                <label className="flex items-center gap-2 text-xs font-medium">
                  <Switch checked={qActive} onCheckedChange={setQActive} />
                  Questionário ativo
                </label>
                <Button type="button" variant="outline" size="sm" onClick={toggleJsonMode}>
                  <Code2 className="h-3.5 w-3.5" />
                  {rawJsonMode ? 'Modo visual' : 'Editar JSONB'}
                </Button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Descrição</Label>
              <Textarea value={qDesc} onChange={(e) => setQDesc(e.target.value)} />
            </div>

            {rawJsonMode ? (
              <div className="space-y-1.5">
                <Label>Perguntas (JSONB)</Label>
                <Textarea
                  value={rawJsonText}
                  onChange={(e) => setRawJsonText(e.target.value)}
                  className="font-mono text-xs min-h-[260px]"
                />
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label>Perguntas ({qQuestions.length})</Label>
                  <Button type="button" variant="outline" size="sm" onClick={addQuestion}>
                    <Plus className="h-3.5 w-3.5" />
                    Adicionar pergunta
                  </Button>
                </div>

                <div className="space-y-3 max-h-[320px] overflow-y-auto pr-1">
                  {qQuestions.map((q, idx) => (
                    <div
                      key={q.id}
                      className="rounded-lg border border-[#E6DFD1] bg-[#FBF8F2] p-3 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs text-[#5C6B63]">
                          #{idx + 1} · {q.id}
                        </span>
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => moveQuestion(idx, -1)}
                            disabled={idx === 0}
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => moveQuestion(idx, 1)}
                            disabled={idx === qQuestions.length - 1}
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-[#B91C1C]"
                            onClick={() =>
                              setQQuestions((prev) => prev.filter((_, i) => i !== idx))
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <Input
                          className="sm:col-span-2"
                          placeholder="Enunciado da pergunta..."
                          value={q.label}
                          onChange={(e) => updateQuestion(idx, { label: e.target.value })}
                        />
                        <SelectField
                          value={q.type}
                          onChange={(e) =>
                            updateQuestion(idx, {
                              type: e.target.value as QuestionnaireQuestion['type'],
                            })
                          }
                        >
                          <option value="text">Texto livre</option>
                          <option value="single_choice">Escolha única</option>
                          <option value="multi_choice">Múltipla escolha</option>
                          <option value="scale">Escala (1-10)</option>
                          <option value="boolean">Sim / Não</option>
                        </SelectField>
                      </div>

                      {(q.type === 'single_choice' || q.type === 'multi_choice') && (
                        <Input
                          placeholder="Opções separadas por vírgula (ex: Sono, Energia, Foco)"
                          value={(q.options || []).join(', ')}
                          onChange={(e) =>
                            updateQuestion(idx, {
                              options: e.target.value
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean),
                            })
                          }
                        />
                      )}

                      <label className="inline-flex items-center gap-2 text-xs text-[#5C6B63]">
                        <Switch
                          checked={q.required}
                          onCheckedChange={(v) => updateQuestion(idx, { required: v })}
                        />
                        Obrigatória
                      </label>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setQModalOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={savingQ}>
                {savingQ ? 'Salvando...' : 'Salvar questionário'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Response Viewer */}
      <Dialog open={!!selectedResp} onOpenChange={(o) => !o && setSelectedResp(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Respostas do questionário</DialogTitle>
            <DialogDescription>
              {selectedResp?.profiles?.full_name} · {selectedResp?.questionnaires?.title}
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border border-[#E6DFD1] bg-[#FAF7F0] p-4 max-h-[420px] overflow-y-auto">
            <pre className="whitespace-pre-wrap font-mono text-xs text-[#18241E]">
              {JSON.stringify(selectedResp?.answers ?? {}, null, 2)}
            </pre>
          </div>
        </DialogContent>
      </Dialog>

      {/* Care Plan Modal */}
      <Dialog open={planModalOpen} onOpenChange={setPlanModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingPlan ? 'Editar plano de cuidado' : 'Novo plano de cuidado'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={savePlan} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Usuário *</Label>
              <SelectField
                required
                value={plUserId}
                onChange={(e) => setPlUserId(e.target.value)}
              >
                <option value="">Selecione...</option>
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name || p.email}
                  </option>
                ))}
              </SelectField>
            </div>
            <div className="space-y-1.5">
              <Label>Título do plano *</Label>
              <Input required value={plTitle} onChange={(e) => setPlTitle(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <SelectField value={plStatus} onChange={(e) => setPlStatus(e.target.value)}>
                <option value="ativo">Ativo</option>
                <option value="concluido">Concluído</option>
                <option value="inativo">Inativo</option>
              </SelectField>
            </div>
            <div className="space-y-1.5">
              <Label>Orientações gerais</Label>
              <Textarea value={plNotes} onChange={(e) => setPlNotes(e.target.value)} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPlanModalOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={savingPlan}>
                Salvar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Care Plan Items Modal */}
      <Dialog open={!!itemsPlan} onOpenChange={(o) => !o && setItemsPlan(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Itens do plano: {itemsPlan?.title}</DialogTitle>
            <DialogDescription>
              Paciente: {itemsPlan?.profiles?.full_name || itemsPlan?.user_id}
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={handleAddPlanItem}
            className="rounded-lg border border-[#E6DFD1] bg-[#FBF8F2] p-4 space-y-3"
          >
            <p className="text-xs font-semibold text-[#163A2B]">Adicionar recomendação / item</p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <Input
                required
                placeholder="Título (ex: Magnésio Bisglicinato)"
                value={itemTitle}
                onChange={(e) => setItemTitle(e.target.value)}
              />
              <SelectField
                value={itemProductId}
                onChange={(e) => setItemProductId(e.target.value)}
              >
                <option value="">Vincular produto (opcional)</option>
                {products.map((pr) => (
                  <option key={pr.id} value={pr.id}>
                    {pr.name}
                  </option>
                ))}
              </SelectField>
              <Input
                placeholder="Dosagem (ex: 2 cápsulas)"
                value={itemDosage}
                onChange={(e) => setItemDosage(e.target.value)}
              />
              <Input
                placeholder="Frequência (ex: 1x ao dia após o jantar)"
                value={itemFrequency}
                onChange={(e) => setItemFrequency(e.target.value)}
              />
            </div>
            <Input
              placeholder="Observações..."
              value={itemNotes}
              onChange={(e) => setItemNotes(e.target.value)}
            />
            <div className="flex justify-end">
              <Button type="submit" size="sm" disabled={savingItem}>
                <Plus className="h-3.5 w-3.5" />
                {savingItem ? 'Adicionando...' : 'Adicionar item'}
              </Button>
            </div>
          </form>

          <div className="space-y-2 max-h-[280px] overflow-y-auto">
            {loadingItems ? (
              <p className="text-xs text-[#5C6B63]">Carregando itens...</p>
            ) : planItems.length === 0 ? (
              <p className="text-xs text-[#5C6B63]">Nenhum item adicionado a este plano.</p>
            ) : (
              planItems.map((it) => (
                <div
                  key={it.id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-[#EFEAE0] bg-white p-3 text-sm"
                >
                  <div>
                    <p className="font-medium text-[#18241E]">{it.title}</p>
                    <p className="text-xs text-[#5C6B63]">
                      {[it.dosage, it.frequency, it.products?.name].filter(Boolean).join(' · ')}
                    </p>
                    {it.notes && <p className="mt-1 text-xs text-[#5C6B63]">{it.notes}</p>}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-[#B91C1C]"
                    onClick={() => void handleDeletePlanItem(it.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
