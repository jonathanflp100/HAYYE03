import * as React from 'react';
import { type ColumnDef } from '@/src/components/shared/DataTable';
import { MessageCircle, RefreshCw, Save } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable } from '@/src/components/shared/DataTable';
import { PageHeader } from '@/src/components/shared/PageHeader';
import { StatusText } from '@/src/components/shared/StatusText';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Input, Textarea } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { SelectField } from '@/src/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/src/components/ui/tabs';
import { supabase } from '@/src/lib/supabase';
import { buildWhatsAppUrl, formatDateTime, getErrorMessage } from '@/src/lib/utils';
import type { AppSetting, SiteLead } from '@/src/types/database';

const SITE_TEXT_KEYS = [
  'site_hero_title',
  'site_hero_subtitle',
  'site_about',
  'site_doctor_bio',
  'app_url',
];

function unwrapText(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  if (typeof raw === 'string') return raw;
  if (typeof raw === 'object' && 'value' in (raw as Record<string, unknown>)) {
    return String((raw as { value: unknown }).value ?? '');
  }
  return String(raw);
}

export function LeadsModule() {
  const [leads, setLeads] = React.useState<SiteLead[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [statusFilter, setStatusFilter] = React.useState('');

  // Site texts
  const [heroTitle, setHeroTitle] = React.useState('');
  const [heroSubtitle, setHeroSubtitle] = React.useState('');
  const [siteAbout, setSiteAbout] = React.useState('');
  const [doctorBio, setDoctorBio] = React.useState('');
  const [appUrl, setAppUrl] = React.useState('');
  const [savingTexts, setSavingTexts] = React.useState(false);

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    try {
      const [leadsRes, settingsRes] = await Promise.all([
        supabase
          .from('site_leads')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase.from('app_settings').select('*').in('key', SITE_TEXT_KEYS),
      ]);

      if (leadsRes.error) throw leadsRes.error;
      setLeads((leadsRes.data as SiteLead[]) || []);

      const map = new Map<string, unknown>();
      ((settingsRes.data as AppSetting[]) || []).forEach((r) => map.set(r.key, r.value));
      setHeroTitle(unwrapText(map.get('site_hero_title')));
      setHeroSubtitle(unwrapText(map.get('site_hero_subtitle')));
      setSiteAbout(unwrapText(map.get('site_about')));
      setDoctorBio(unwrapText(map.get('site_doctor_bio')));
      setAppUrl(unwrapText(map.get('app_url')));
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao carregar leads e textos do site.'));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleUpdateLeadStatus = async (id: string, status: string) => {
    try {
      const { error } = await supabase.from('site_leads').update({ status }).eq('id', id);
      if (error) throw error;
      toast.success(`Lead marcado como "${status}".`);
      setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, status } : l)));
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao atualizar status do lead.'));
    }
  };

  const handleSaveSiteTexts = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTexts(true);
    try {
      const rows = [
        { key: 'site_hero_title', value: heroTitle.trim() },
        { key: 'site_hero_subtitle', value: heroSubtitle.trim() },
        { key: 'site_about', value: siteAbout.trim() },
        { key: 'site_doctor_bio', value: doctorBio.trim() },
        { key: 'app_url', value: appUrl.trim() },
      ];
      const { error } = await supabase
        .from('app_settings')
        .upsert(rows, { onConflict: 'key' });
      if (error) throw error;
      toast.success('Textos do site atualizados em app_settings.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao salvar textos do site.'));
    } finally {
      setSavingTexts(false);
    }
  };

  const filteredLeads = React.useMemo(() => {
    if (!statusFilter) return leads;
    return leads.filter((l) => l.status === statusFilter);
  }, [leads, statusFilter]);

  const columns = React.useMemo<ColumnDef<SiteLead, unknown>[]>(
    () => [
      {
        accessorKey: 'created_at',
        header: 'Data',
        cell: ({ row }) => (
          <span className="text-xs tabular-nums text-[#5C6B63]">
            {formatDateTime(row.original.created_at)}
          </span>
        ),
      },
      {
        accessorKey: 'name',
        header: 'Lead',
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-[#18241E]">{row.original.name}</p>
            <p className="text-xs text-[#5C6B63]">{row.original.email || '—'}</p>
          </div>
        ),
      },
      {
        accessorKey: 'interest',
        header: 'Interesse / Mensagem',
        cell: ({ row }) => (
          <div className="max-w-xs">
            <p className="text-xs font-medium text-[#163A2B]">
              {row.original.interest || 'Geral'}
            </p>
            {row.original.message && (
              <p className="truncate text-xs text-[#5C6B63]" title={row.original.message}>
                {row.original.message}
              </p>
            )}
          </div>
        ),
      },
      {
        accessorKey: 'ref_code',
        header: 'Ref.',
        cell: ({ row }) => (
          <span className="font-mono text-xs text-[#5C6B63]">
            {row.original.ref_code || '—'}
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
          const lead = row.original;
          const waUrl = buildWhatsAppUrl(
            lead.phone,
            `Olá ${lead.name}, recebemos seu contato na HAYYE!`
          );
          return (
            <div className="flex items-center gap-2">
              {waUrl && (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#15803D]/30 bg-[#F0FDF4] px-2.5 text-xs font-medium text-[#15803D] hover:bg-[#DCFCE7] transition-colors"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  WhatsApp
                </a>
              )}
              <SelectField
                value={lead.status}
                onChange={(e) => void handleUpdateLeadStatus(lead.id, e.target.value)}
                className="h-8 w-[140px] text-xs"
              >
                <option value="novo">novo</option>
                <option value="em_contato">em_contato</option>
                <option value="convertido">convertido</option>
                <option value="descartado">descartado</option>
              </SelectField>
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
        title="Leads do site & Textos"
        description="Gerencie leads recebidos pelo site institucional e edite os textos públicos da landing page."
        actions={
          <Button variant="outline" size="sm" onClick={() => void loadAll()} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </Button>
        }
      />

      <Tabs defaultValue="leads">
        <TabsList>
          <TabsTrigger value="leads">Leads ({leads.length})</TabsTrigger>
          <TabsTrigger value="textos">Textos do site</TabsTrigger>
        </TabsList>

        <TabsContent value="leads">
          <DataTable
            data={filteredLeads}
            columns={columns}
            loading={loading}
            csvFilename="hayye-leads-site"
            searchPlaceholder="Buscar lead por nome, e-mail ou código ref..."
            toolbarExtra={
              <SelectField
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-[165px] text-xs"
              >
                <option value="">Todos os status</option>
                <option value="novo">Novo</option>
                <option value="em_contato">Em contato</option>
                <option value="convertido">Convertido</option>
                <option value="descartado">Descartado</option>
              </SelectField>
            }
          />
        </TabsContent>

        <TabsContent value="textos">
          <form onSubmit={handleSaveSiteTexts}>
            <Card>
              <CardHeader>
                <CardTitle>Conteúdo institucional (app_settings)</CardTitle>
                <CardDescription>
                  Edite os textos exibidos no site público e a URL principal da aplicação.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="t-hero-title">Título principal (site_hero_title)</Label>
                    <Input
                      id="t-hero-title"
                      value={heroTitle}
                      onChange={(e) => setHeroTitle(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="t-app-url">URL da plataforma (app_url)</Label>
                    <Input
                      id="t-app-url"
                      value={appUrl}
                      onChange={(e) => setAppUrl(e.target.value)}
                      placeholder="https://app.hayye.com.br"
                      className="font-mono text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="t-hero-sub">Subtítulo (site_hero_subtitle)</Label>
                  <Textarea
                    id="t-hero-sub"
                    value={heroSubtitle}
                    onChange={(e) => setHeroSubtitle(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="t-about">Sobre a HAYYE (site_about)</Label>
                  <Textarea
                    id="t-about"
                    className="min-h-[110px]"
                    value={siteAbout}
                    onChange={(e) => setSiteAbout(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="t-doc-bio">Biografia médica (site_doctor_bio)</Label>
                  <Textarea
                    id="t-doc-bio"
                    className="min-h-[110px]"
                    value={doctorBio}
                    onChange={(e) => setDoctorBio(e.target.value)}
                  />
                </div>

                <div className="flex justify-end pt-2">
                  <Button type="submit" disabled={savingTexts}>
                    <Save className="h-4 w-4" />
                    {savingTexts ? 'Salvando...' : 'Salvar textos do site'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </form>
        </TabsContent>
      </Tabs>
    </div>
  );
}
