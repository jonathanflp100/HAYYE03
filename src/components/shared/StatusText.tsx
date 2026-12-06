import * as React from 'react';
import {
  CheckCircle2,
  Clock,
  XCircle,
  AlertCircle,
  Truck,
  PackageCheck,
} from 'lucide-react';
import { cn } from '@/src/lib/utils';

type Tone = 'success' | 'warning' | 'danger' | 'neutral' | 'gold';

const STATUS_MAP: Record<string, { label: string; tone: Tone; icon: React.ComponentType<{ className?: string }> }> = {
  // Generics & account
  ativo: { label: 'Ativo', tone: 'success', icon: CheckCircle2 },
  inativo: { label: 'Inativo', tone: 'neutral', icon: AlertCircle },
  suspenso: { label: 'Suspenso', tone: 'danger', icon: XCircle },
  publicado: { label: 'Publicado', tone: 'success', icon: CheckCircle2 },
  rascunho: { label: 'Rascunho', tone: 'neutral', icon: Clock },

  // Approvals & Moderation
  pendente: { label: 'Pendente', tone: 'warning', icon: Clock },
  aprovado: { label: 'Aprovado', tone: 'success', icon: CheckCircle2 },
  recusado: { label: 'Recusado', tone: 'danger', icon: XCircle },
  reprovado: { label: 'Reprovado', tone: 'danger', icon: XCircle },
  ajuste: { label: 'Solicitado ajuste', tone: 'gold', icon: AlertCircle },

  // Orders
  aguardando_pagamento: { label: 'Aguardando pagamento', tone: 'warning', icon: Clock },
  pago: { label: 'Pago', tone: 'success', icon: CheckCircle2 },
  em_separacao: { label: 'Em separação', tone: 'gold', icon: PackageCheck },
  enviado: { label: 'Enviado', tone: 'gold', icon: Truck },
  entregue: { label: 'Entregue', tone: 'success', icon: CheckCircle2 },
  cancelado: { label: 'Cancelado', tone: 'danger', icon: XCircle },
  devolvido: { label: 'Devolvido', tone: 'danger', icon: XCircle },

  // Commissions & Payouts
  disponivel: { label: 'Disponível', tone: 'success', icon: CheckCircle2 },
  liberada: { label: 'Liberada', tone: 'success', icon: CheckCircle2 },
  estornada: { label: 'Estornada', tone: 'danger', icon: XCircle },
  solicitado: { label: 'Solicitado', tone: 'warning', icon: Clock },

  // Appointments
  agendado: { label: 'Agendado', tone: 'gold', icon: Clock },
  confirmado: { label: 'Confirmado', tone: 'success', icon: CheckCircle2 },
  concluido: { label: 'Concluído', tone: 'success', icon: CheckCircle2 },
  faltou: { label: 'Faltou', tone: 'danger', icon: XCircle },

  // Leads
  novo: { label: 'Novo', tone: 'gold', icon: AlertCircle },
  em_contato: { label: 'Em contato', tone: 'warning', icon: Clock },
  convertido: { label: 'Convertido', tone: 'success', icon: CheckCircle2 },
  descartado: { label: 'Descartado', tone: 'neutral', icon: XCircle },
};

const TONE_CLASS: Record<Tone, string> = {
  success: 'text-[#15803D]',
  warning: 'text-[#B45309]',
  danger: 'text-[#B91C1C]',
  gold: 'text-[#8C6D2E]',
  neutral: 'text-[#5C6B63]',
};

export function StatusText({
  status,
  customLabel,
  className,
}: {
  status: string | null | undefined;
  customLabel?: string;
  className?: string;
}) {
  const key = (status || '').toLowerCase().trim();
  const meta = STATUS_MAP[key] || {
    label: status || '—',
    tone: 'neutral' as Tone,
    icon: AlertCircle,
  };
  const Icon = meta.icon;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap',
        TONE_CLASS[meta.tone],
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{customLabel ?? meta.label}</span>
    </span>
  );
}
