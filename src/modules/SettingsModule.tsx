import * as React from 'react';
import { RefreshCw, Save } from 'lucide-react';
import { toast } from 'sonner';
import { MoneyConfirmDialog } from '@/src/components/shared/MoneyConfirmDialog';
import { PageHeader } from '@/src/components/shared/PageHeader';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Input } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { Skeleton } from '@/src/components/ui/skeleton';
import { Switch } from '@/src/components/ui/switch';
import { supabase } from '@/src/lib/supabase';
import { formatBRL, getErrorMessage } from '@/src/lib/utils';
import type { AppSetting } from '@/src/types/database';

const SETTING_KEYS = [
  'commission_release_days',
  'commission_on_professional_purchases',
  'min_payout',
  'shipping_flat',
  'free_shipping_from',
  'support_whatsapp',
];

function unwrapSetting<T>(raw: unknown, fallback: T): T {
  if (raw === null || raw === undefined) return fallback;
  if (typeof raw === 'object' && 'value' in (raw as Record<string, unknown>)) {
    return (raw as { value: T }).value ?? fallback;
  }
  return raw as T;
}

export function SettingsModule() {
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [confirmOpen, setConfirmOpen] = React.useState(false);

  const [releaseDays, setReleaseDays] = React.useState('30');
  const [commOnProf, setCommOnProf] = React.useState(false);
  const [minPayout, setMinPayout] = React.useState('100');
  const [shippingFlat, setShippingFlat] = React.useState('0');
  const [freeShippingFrom, setFreeShippingFrom] = React.useState('0');
  const [supportWhatsapp, setSupportWhatsapp] = React.useState('');

  const loadSettings = React.useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('app_settings')
        .select('*')
        .in('key', SETTING_KEYS);
      if (error) throw error;

      const map = new Map<string, unknown>();
      ((data as AppSetting[]) || []).forEach((row) => map.set(row.key, row.value));

      setReleaseDays(String(unwrapSetting(map.get('commission_release_days'), 30)));
      setCommOnProf(Boolean(unwrapSetting(map.get('commission_on_professional_purchases'), false)));
      setMinPayout(String(unwrapSetting(map.get('min_payout'), 100)));
      setShippingFlat(String(unwrapSetting(map.get('shipping_flat'), 0)));
      setFreeShippingFrom(String(unwrapSetting(map.get('free_shipping_from'), 0)));
      setSupportWhatsapp(String(unwrapSetting(map.get('support_whatsapp'), '')));
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao carregar configurações.'));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const executeSave = async () => {
    setSaving(true);
    try {
      const rows = [
        { key: 'commission_release_days', value: Number(releaseDays) || 0 },
        { key: 'commission_on_professional_purchases', value: Boolean(commOnProf) },
        { key: 'min_payout', value: Number(minPayout) || 0 },
        { key: 'shipping_flat', value: Number(shippingFlat) || 0 },
        { key: 'free_shipping_from', value: Number(freeShippingFrom) || 0 },
        { key: 'support_whatsapp', value: supportWhatsapp.trim() },
      ];

      const { error } = await supabase
        .from('app_settings')
        .upsert(rows, { onConflict: 'key' });
      if (error) throw error;

      toast.success('Configurações salvas em app_settings.');
      setConfirmOpen(false);
      await loadSettings();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao salvar configurações.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Configurações"
        description="Parâmetros financeiros, regras de frete, saques e atendimento armazenados em app_settings."
        actions={
          <Button variant="outline" size="sm" onClick={() => void loadSettings()} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </Button>
        }
      />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setConfirmOpen(true);
        }}
        className="space-y-6"
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Comissões & Saques</CardTitle>
              <CardDescription>
                Prazos de liberação, elegibilidade de compras profissionais e valor mínimo.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {loading ? (
                <Skeleton className="h-36 w-full" />
              ) : (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="s-release-days">Dias para liberação de comissão</Label>
                    <Input
                      id="s-release-days"
                      type="number"
                      min="0"
                      value={releaseDays}
                      onChange={(e) => setReleaseDays(e.target.value)}
                      className="font-mono tabular-nums"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="s-min-payout">Saque mínimo (R$)</Label>
                    <Input
                      id="s-min-payout"
                      type="number"
                      step="0.01"
                      min="0"
                      value={minPayout}
                      onChange={(e) => setMinPayout(e.target.value)}
                      className="font-mono tabular-nums"
                    />
                  </div>

                  <label className="flex items-center justify-between gap-4 rounded-lg border border-[#EFEAE0] bg-[#FBF8F2] p-3.5 text-xs font-medium cursor-pointer">
                    <div>
                      <p className="text-[#163A2B] font-semibold">
                        Comissão em compras de profissionais
                      </p>
                      <p className="text-[#5C6B63] mt-0.5">
                        Padrão: desativado (false). Habilita comissão quando um profissional
                        compra com preço profissional.
                      </p>
                    </div>
                    <Switch checked={commOnProf} onCheckedChange={setCommOnProf} />
                  </label>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Frete & Suporte</CardTitle>
              <CardDescription>
                Valores de entrega aplicados no checkout e canal oficial de atendimento.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {loading ? (
                <Skeleton className="h-36 w-full" />
              ) : (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="s-shipping-flat">Frete fixo (R$)</Label>
                    <Input
                      id="s-shipping-flat"
                      type="number"
                      step="0.01"
                      min="0"
                      value={shippingFlat}
                      onChange={(e) => setShippingFlat(e.target.value)}
                      className="font-mono tabular-nums"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="s-free-shipping">Frete grátis a partir de (R$)</Label>
                    <Input
                      id="s-free-shipping"
                      type="number"
                      step="0.01"
                      min="0"
                      value={freeShippingFrom}
                      onChange={(e) => setFreeShippingFrom(e.target.value)}
                      className="font-mono tabular-nums"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="s-whatsapp">WhatsApp de suporte</Label>
                    <Input
                      id="s-whatsapp"
                      value={supportWhatsapp}
                      onChange={(e) => setSupportWhatsapp(e.target.value)}
                      placeholder="Ex: 5511999999999"
                      className="font-mono"
                    />
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="flex justify-end">
          <Button type="submit" disabled={loading || saving}>
            <Save className="h-4 w-4" />
            Salvar configurações
          </Button>
        </div>
      </form>

      <MoneyConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Confirmar alterações financeiras"
        description={`As regras de comissionamento e frete serão atualizadas imediatamente: liberação em ${releaseDays} dias, saque mínimo ${formatBRL(
          Number(minPayout)
        )}, frete fixo ${formatBRL(Number(shippingFlat))}.`}
        confirmLabel="Salvar configurações"
        loading={saving}
        onConfirm={executeSave}
      />
    </div>
  );
}
