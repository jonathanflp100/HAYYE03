import * as React from 'react';
import { LogOut, ShieldAlert } from 'lucide-react';
import { HayyeLogo } from '@/src/components/layout/HayyeLogo';
import { Button } from '@/src/components/ui/button';

export function RestrictedAccessView({
  email,
  onSignOut,
}: {
  email?: string | null;
  onSignOut: () => Promise<void>;
}) {
  const [signingOut, setSigningOut] = React.useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await onSignOut();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FBF8F2] flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-md rounded-xl border border-[#E6DFD1] bg-white p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FEF2F2] text-[#B91C1C]">
          <ShieldAlert className="h-6 w-6" />
        </div>

        <h1 className="mt-4 font-serif text-2xl font-semibold text-[#163A2B]">
          Acesso restrito
        </h1>
        <p className="mt-2 text-sm text-[#5C6B63] leading-relaxed">
          Esta conta{email ? ` (${email})` : ''} não possui permissão de administrador para acessar
          o painel HAYYE Admin.
        </p>

        <Button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="mt-6 w-full"
        >
          <LogOut className="h-4 w-4" />
          {signingOut ? 'Saindo...' : 'Sair'}
        </Button>

        <div className="mt-6 pt-5 border-t border-[#EFEAE0] flex justify-center">
          <div className="rounded-lg bg-[#163A2B] px-4 py-2">
            <HayyeLogo />
          </div>
        </div>
      </div>
    </div>
  );
}
