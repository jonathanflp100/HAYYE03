import * as React from 'react';
import { AlertCircle, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { HayyeLogo } from '@/src/components/layout/HayyeLogo';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { isSupabaseConfigured, supabase } from '@/src/lib/supabase';
import { getErrorMessage } from '@/src/lib/utils';

export function LoginView({ onSuccess }: { onSuccess: () => void }) {
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [showPassword, setShowPassword] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSupabaseConfigured) {
      setError(
        'As variáveis VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY não estão configuradas neste ambiente.'
      );
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (authError) {
        setError(
          authError.message === 'Invalid login credentials'
            ? 'E-mail ou senha inválidos.'
            : authError.message
        );
        return;
      }
      onSuccess();
    } catch (err) {
      setError(getErrorMessage(err, 'Não foi possível entrar.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FBF8F2] flex flex-col lg:flex-row">
      {/* Left Brand Panel */}
      <div className="bg-[#163A2B] text-white lg:w-[44%] p-8 sm:p-12 flex flex-col justify-between">
        <div>
          <HayyeLogo />
          <p className="mt-8 font-serif text-3xl sm:text-4xl font-medium leading-tight text-[#FBF8F2] max-w-md">
            Gestão integrativa com rigor clínico e transparência.
          </p>
          <p className="mt-4 text-sm text-[#D6DDD8] leading-relaxed max-w-sm">
            Painel administrativo da plataforma HAYYE para operação de pedidos, comissões,
            aprovação de profissionais, moderação de histórias e cuidado contínuo.
          </p>
        </div>

        <div className="mt-10 pt-6 border-t border-white/15 text-xs text-[#C9A35A]/90">
          HAYYE Saúde Integrativa · Administração
        </div>
      </div>

      {/* Right Login Card */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md rounded-xl border border-[#E6DFD1] bg-white p-7 sm:p-8">
          <div className="space-y-1.5">
            <h1 className="font-serif text-2xl font-semibold text-[#163A2B]">
              Entrar no painel
            </h1>
            <p className="text-sm text-[#5C6B63]">
              Utilize suas credenciais administrativas cadastradas.
            </p>
          </div>

          {!isSupabaseConfigured && (
            <div className="mt-5 rounded-lg border border-[#F59E0B]/40 bg-[#FFFBEB] p-3.5 text-xs text-[#92400E] flex gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-medium">Configuração do Supabase pendente</p>
                <p className="mt-0.5 leading-relaxed">
                  Defina <code className="font-mono">VITE_SUPABASE_URL</code> e{' '}
                  <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> nas variáveis de
                  ambiente do projeto para habilitar a autenticação.
                </p>
              </div>
            </div>
          )}

          {error && (
            <div className="mt-5 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] p-3 text-xs text-[#991B1B] flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="login-email">E-mail</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A8881]" />
                <Input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@hayye.com.br"
                  className="pl-9"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="login-password">Senha</Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A8881]" />
                <Input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="pl-9 pr-9"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7A8881] hover:text-[#163A2B]"
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <Button type="submit" className="w-full h-10" disabled={loading}>
              {loading ? 'Autenticando...' : 'Entrar'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
