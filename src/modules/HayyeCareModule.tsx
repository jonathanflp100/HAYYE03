import * as React from 'react';
import { type ColumnDef } from '@/src/components/shared/DataTable';
import { CalendarPlus, Edit2, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable } from '@/src/components/shared/DataTable';
import { PageHeader } from '@/src/components/shared/PageHeader';
import { StatusText } from '@/src/components/shared/StatusText';
import { Button } from '@/src/components/ui/button';
import { Checkbox } from '@/src/components/ui/checkbox';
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
import { formatDateTime, getErrorMessage, toISODateInput } from '@/src/lib/utils';
import type { Appointment, CareProfessional, CareSlot } from '@/src/types/database';

const WEEK_DAYS = [
  { value: 1, label: 'Seg' },
  { value: 2, label: 'Ter' },
  { value: 3, label: 'Qua' },
  { value: 4, label: 'Qui' },
  { value: 5, label: 'Sex' },
  { value: 6, label: 'Sáb' },
  { value: 0, label: 'Dom' },
];

export function HayyeCareModule() {
  const [professionals, setProfessionals] = React.useState<CareProfessional[]>([]);
  const [slots, setSlots] = React.useState<CareSlot[]>([]);
  const [appointments, setAppointments] = React.useState<Appointment[]>([]);
  const [loading, setLoading] = React.useState(true);

  // Professional Modal
  const [profModalOpen, setProfModalOpen] = React.useState(false);
  const [editingProf, setEditingProf] = React.useState<CareProfessional | null>(null);
  const [prName, setPrName] = React.useState('');
  const [prSpec, setPrSpec] = React.useState('');
  const [prReg, setPrReg] = React.useState('');
  const [prBio, setPrBio] = React.useState('');
  const [prAvatar, setPrAvatar] = React.useState('');
  const [prActive, setPrActive] = React.useState(true);
  const [savingProf, setSavingProf] = React.useState(false);

  // Weekly Slot Generator state
  const [genProfId, setGenProfId] = React.useState('');
  const [genWeekStart, setGenWeekStart] = React.useState(() => toISODateInput(new Date()));
  const [genDays, setGenDays] = React.useState<number[]>([1, 2, 3, 4, 5]);
  const [genStartHour, setGenStartHour] = React.useState('09:00');
  const [genEndHour, setGenEndHour] = React.useState('17:00');
  const [genDuration, setGenDuration] = React.useState('60');
  const [generatingSlots, setGeneratingSlots] = React.useState(false);

  // Appointments filter
  const [apptStatusFilter, setApptStatusFilter] = React.useState('');

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    try {
      const [profRes, slotRes, apptRes] = await Promise.all([
        supabase.from('care_professionals').select('*').order('name'),
        supabase
          .from('care_slots')
          .select('*, care_professionals(name)')
          .order('starts_at', { ascending: true })
          .limit(300),
        supabase
          .from('appointments')
          .select('*, profiles:user_id(id, full_name, email), care_professionals(name, specialty)')
          .order('scheduled_at', { ascending: false }),
      ]);

      if (profRes.error) throw profRes.error;
      const profList = (profRes.data as CareProfessional[]) || [];
      setProfessionals(profList);
      setGenProfId((prev) => prev || profList[0]?.id || '');
      setSlots((slotRes.data as CareSlot[]) || []);
      setAppointments((apptRes.data as Appointment[]) || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao carregar HAYYE Care.'));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const openProfForm = (p?: CareProfessional) => {
    if (p) {
      setEditingProf(p);
      setPrName(p.name);
      setPrSpec(p.specialty || '');
      setPrReg(p.registration_number || '');
      setPrBio(p.bio || '');
      setPrAvatar(p.avatar_url || '');
      setPrActive(Boolean(p.active));
    } else {
      setEditingProf(null);
      setPrName('');
      setPrSpec('');
      setPrReg('');
      setPrBio('');
      setPrAvatar('');
      setPrActive(true);
    }
    setProfModalOpen(true);
  };

  const saveProf = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProf(true);
    try {
      const payload = {
        name: prName.trim(),
        specialty: prSpec.trim() || null,
        registration_number: prReg.trim() || null,
        bio: prBio.trim() || null,
        avatar_url: prAvatar.trim() || null,
        active: prActive,
      };
      if (editingProf) {
        const { error } = await supabase
          .from('care_professionals')
          .update(payload)
          .eq('id', editingProf.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('care_professionals').insert(payload);
        if (error) throw error;
      }
      toast.success('Profissional salvo.');
      setProfModalOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao salvar profissional.'));
    } finally {
      setSavingProf(false);
    }
  };

  const deleteProf = async (id: string) => {
    try {
      const { error } = await supabase.from('care_professionals').delete().eq('id', id);
      if (error) throw error;
      toast.success('Profissional removido.');
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao remover profissional.'));
    }
  };

  const handleGenerateWeeklySlots = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!genProfId) {
      toast.error('Selecione o profissional.');
      return;
    }
    if (genDays.length === 0) {
      toast.error('Selecione ao menos um dia da semana.');
      return;
    }

    const durationMin = Math.max(15, Number(genDuration) || 60);
    const [startH, startM] = genStartHour.split(':').map(Number);
    const [endH, endM] = genEndHour.split(':').map(Number);
    const startTotalMin = startH * 60 + startM;
    const endTotalMin = endH * 60 + endM;

    if (endTotalMin <= startTotalMin) {
      toast.error('Horário final deve ser maior que o horário inicial.');
      return;
    }

    const baseDate = new Date(`${genWeekStart}T00:00:00`);
    const rowsToInsert: Array<{
      professional_id: string;
      starts_at: string;
      ends_at: string;
      is_booked: boolean;
    }> = [];

    for (let offset = 0; offset < 7; offset++) {
      const dayDate = new Date(baseDate);
      dayDate.setDate(baseDate.getDate() + offset);
      if (!genDays.includes(dayDate.getDay())) continue;

      for (let m = startTotalMin; m + durationMin <= endTotalMin; m += durationMin) {
        const slotStart = new Date(dayDate);
        slotStart.setHours(Math.floor(m / 60), m % 60, 0, 0);
        const slotEnd = new Date(slotStart.getTime() + durationMin * 60000);

        rowsToInsert.push({
          professional_id: genProfId,
          starts_at: slotStart.toISOString(),
          ends_at: slotEnd.toISOString(),
          is_booked: false,
        });
      }
    }

    if (rowsToInsert.length === 0) {
      toast.error('Nenhum horário pôde ser gerado com esses parâmetros.');
      return;
    }

    setGeneratingSlots(true);
    try {
      const { error } = await supabase.from('care_slots').insert(rowsToInsert);
      if (error) throw error;
      toast.success(`${rowsToInsert.length} horários gerados para a semana.`);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao gerar horários.'));
    } finally {
      setGeneratingSlots(false);
    }
  };

  const deleteSlot = async (id: string) => {
    try {
      const { error } = await supabase.from('care_slots').delete().eq('id', id);
      if (error) throw error;
      toast.success('Horário removido.');
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao remover horário.'));
    }
  };

  const updateAppointmentStatus = async (id: string, status: string) => {
    try {
      const { error } = await supabase
        .from('appointments')
        .update({ status })
        .eq('id', id);
      if (error) throw error;
      toast.success(`Agendamento atualizado para "${status}".`);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao atualizar agendamento.'));
    }
  };

  const filteredAppointments = React.useMemo(() => {
    if (!apptStatusFilter) return appointments;
    return appointments.filter((a) => a.status === apptStatusFilter);
  }, [appointments, apptStatusFilter]);

  const profCols = React.useMemo<ColumnDef<CareProfessional, unknown>[]>(
    () => [
      { accessorKey: 'name', header: 'Nome' },
      { accessorKey: 'specialty', header: 'Especialidade' },
      {
        accessorKey: 'registration_number',
        header: 'Registro',
        cell: ({ row }) => (
          <span className="font-mono text-xs">{row.original.registration_number || '—'}</span>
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
            <Button variant="outline" size="sm" onClick={() => openProfForm(row.original)}>
              <Edit2 className="h-3.5 w-3.5" />
              Editar
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-[#B91C1C]"
              onClick={() => void deleteProf(row.original.id)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        ),
      },
    ],
    []
  );

  const slotCols = React.useMemo<ColumnDef<CareSlot, unknown>[]>(
    () => [
      {
        accessorKey: 'care_professionals.name',
        header: 'Profissional',
        cell: ({ row }) => row.original.care_professionals?.name || row.original.professional_id,
      },
      {
        accessorKey: 'starts_at',
        header: 'Início',
        cell: ({ row }) => (
          <span className="font-mono text-xs tabular-nums">
            {formatDateTime(row.original.starts_at)}
          </span>
        ),
      },
      {
        accessorKey: 'ends_at',
        header: 'Término',
        cell: ({ row }) => (
          <span className="font-mono text-xs tabular-nums">
            {formatDateTime(row.original.ends_at)}
          </span>
        ),
      },
      {
        accessorKey: 'is_booked',
        header: 'Disponibilidade',
        cell: ({ row }) => (
          <StatusText
            status={row.original.is_booked ? 'agendado' : 'ativo'}
            customLabel={row.original.is_booked ? 'Reservado' : 'Disponível'}
          />
        ),
      },
      {
        id: 'actions',
        header: 'Ações',
        enableSorting: false,
        cell: ({ row }) => (
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-[#B91C1C]"
            disabled={Boolean(row.original.is_booked)}
            onClick={() => void deleteSlot(row.original.id)}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        ),
      },
    ],
    []
  );

  const apptCols = React.useMemo<ColumnDef<Appointment, unknown>[]>(
    () => [
      {
        accessorKey: 'scheduled_at',
        header: 'Data / Hora',
        cell: ({ row }) => (
          <span className="font-mono text-xs tabular-nums">
            {formatDateTime(row.original.scheduled_at)}
          </span>
        ),
      },
      {
        accessorKey: 'profiles.full_name',
        header: 'Paciente',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.profiles?.full_name || row.original.user_id}</p>
            <p className="text-xs text-[#5C6B63]">{row.original.profiles?.email}</p>
          </div>
        ),
      },
      {
        accessorKey: 'care_professionals.name',
        header: 'Profissional',
        cell: ({ row }) =>
          row.original.care_professionals?.name || row.original.professional_id,
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusText status={row.original.status} />,
      },
      {
        id: 'change_status',
        header: 'Alterar status',
        enableSorting: false,
        cell: ({ row }) => (
          <SelectField
            value={row.original.status}
            onChange={(e) => void updateAppointmentStatus(row.original.id, e.target.value)}
            className="h-8 w-[145px] text-xs"
          >
            <option value="agendado">agendado</option>
            <option value="confirmado">confirmado</option>
            <option value="concluido">concluido</option>
            <option value="cancelado">cancelado</option>
            <option value="faltou">faltou</option>
          </SelectField>
        ),
      },
    ],
    []
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="HAYYE Care"
        description="Corpo clínico, geração semanal de horários de atendimento e gestão de agendamentos."
        actions={
          <Button variant="outline" size="sm" onClick={() => void loadAll()} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </Button>
        }
      />

      <Tabs defaultValue="profissionais">
        <TabsList>
          <TabsTrigger value="profissionais">Profissionais ({professionals.length})</TabsTrigger>
          <TabsTrigger value="slots">Horários ({slots.length})</TabsTrigger>
          <TabsTrigger value="agendamentos">Agendamentos ({appointments.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="profissionais">
          <DataTable
            data={professionals}
            columns={profCols}
            loading={loading}
            csvFilename="hayye-care-profissionais"
            toolbarExtra={
              <Button size="sm" onClick={() => openProfForm()}>
                <Plus className="h-3.5 w-3.5" />
                Novo profissional
              </Button>
            }
          />
        </TabsContent>

        <TabsContent value="slots" className="space-y-4">
          <form
            onSubmit={handleGenerateWeeklySlots}
            className="rounded-xl border border-[#E6DFD1] bg-white p-5 space-y-4"
          >
            <div className="flex items-center gap-2">
              <CalendarPlus className="h-4 w-4 text-[#163A2B]" />
              <h3 className="font-serif text-base font-semibold text-[#163A2B]">
                Gerador de horários por semana
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div className="space-y-1.5 lg:col-span-2">
                <Label>Profissional *</Label>
                <SelectField
                  required
                  value={genProfId}
                  onChange={(e) => setGenProfId(e.target.value)}
                >
                  <option value="">Selecione...</option>
                  {professionals.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </SelectField>
              </div>
              <div className="space-y-1.5">
                <Label>Início da semana *</Label>
                <Input
                  type="date"
                  required
                  value={genWeekStart}
                  onChange={(e) => setGenWeekStart(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Início / Fim</Label>
                <div className="flex items-center gap-1.5">
                  <Input
                    type="time"
                    value={genStartHour}
                    onChange={(e) => setGenStartHour(e.target.value)}
                  />
                  <Input
                    type="time"
                    value={genEndHour}
                    onChange={(e) => setGenEndHour(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Duração (min)</Label>
                <SelectField
                  value={genDuration}
                  onChange={(e) => setGenDuration(e.target.value)}
                >
                  <option value="30">30 min</option>
                  <option value="45">45 min</option>
                  <option value="60">60 min</option>
                </SelectField>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-3">
                {WEEK_DAYS.map((d) => {
                  const checked = genDays.includes(d.value);
                  return (
                    <label
                      key={d.value}
                      className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer"
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(v) =>
                          setGenDays((prev) =>
                            v
                              ? [...prev, d.value]
                              : prev.filter((item) => item !== d.value)
                          )
                        }
                      />
                      {d.label}
                    </label>
                  );
                })}
              </div>

              <Button type="submit" size="sm" disabled={generatingSlots}>
                <CalendarPlus className="h-3.5 w-3.5" />
                {generatingSlots ? 'Gerando...' : 'Gerar horários da semana'}
              </Button>
            </div>
          </form>

          <DataTable
            data={slots}
            columns={slotCols}
            loading={loading}
            csvFilename="hayye-care-horarios"
          />
        </TabsContent>

        <TabsContent value="agendamentos">
          <DataTable
            data={filteredAppointments}
            columns={apptCols}
            loading={loading}
            csvFilename="hayye-care-agendamentos"
            toolbarExtra={
              <SelectField
                value={apptStatusFilter}
                onChange={(e) => setApptStatusFilter(e.target.value)}
                className="w-[170px] text-xs"
              >
                <option value="">Todos os status</option>
                <option value="agendado">Agendado</option>
                <option value="confirmado">Confirmado</option>
                <option value="concluido">Concluído</option>
                <option value="cancelado">Cancelado</option>
                <option value="faltou">Faltou</option>
              </SelectField>
            }
          />
        </TabsContent>
      </Tabs>

      {/* Professional Modal */}
      <Dialog open={profModalOpen} onOpenChange={setProfModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingProf ? 'Editar profissional' : 'Novo profissional HAYYE Care'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={saveProf} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Nome *</Label>
              <Input required value={prName} onChange={(e) => setPrName(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Especialidade</Label>
                <Input value={prSpec} onChange={(e) => setPrSpec(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Registro (CRM/CRN)</Label>
                <Input
                  value={prReg}
                  onChange={(e) => setPrReg(e.target.value)}
                  className="font-mono"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>URL do avatar</Label>
              <Input value={prAvatar} onChange={(e) => setPrAvatar(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Bio / Apresentação</Label>
              <Textarea value={prBio} onChange={(e) => setPrBio(e.target.value)} />
            </div>
            <label className="flex items-center justify-between rounded-lg border border-[#EFEAE0] px-3 py-2 text-xs font-medium">
              Profissional ativo
              <Switch checked={prActive} onCheckedChange={setPrActive} />
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setProfModalOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={savingProf}>
                Salvar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
