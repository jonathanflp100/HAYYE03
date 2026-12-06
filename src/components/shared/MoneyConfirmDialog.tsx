import * as React from 'react';
import { AlertTriangle } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/src/components/ui/alert-dialog';

interface MoneyConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  highlightValue?: string;
  confirmLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
}

export function MoneyConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  highlightValue,
  confirmLabel = 'Confirmar operação',
  destructive = false,
  loading = false,
  onConfirm,
}: MoneyConfirmDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FEF3C7] text-[#92400E]">
              <AlertTriangle className="h-4 w-4" />
            </div>
            <AlertDialogTitle>{title}</AlertDialogTitle>
          </div>
          <AlertDialogDescription className="pt-1">{description}</AlertDialogDescription>
        </AlertDialogHeader>

        {highlightValue && (
          <div className="rounded-lg border border-[#E6DFD1] bg-[#FBF8F2] px-4 py-3 text-sm">
            <span className="text-xs text-[#5C6B63] block">Valor / Impacto financeiro</span>
            <span className="font-mono text-base font-semibold text-[#163A2B] tabular-nums">
              {highlightValue}
            </span>
          </div>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              e.preventDefault();
              void onConfirm();
            }}
            disabled={loading}
            className={destructive ? 'bg-[#B91C1C] text-white hover:bg-[#991B1B]' : undefined}
          >
            {loading ? 'Processando...' : confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
