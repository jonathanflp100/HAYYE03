/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from 'react';
import { Toaster } from 'sonner';
import type { Session } from '@supabase/supabase-js';
import { LoginView } from '@/src/components/auth/LoginView';
import { RestrictedAccessView } from '@/src/components/auth/RestrictedAccessView';
import { AdminShell } from '@/src/components/layout/AdminShell';
import { HayyeLogo } from '@/src/components/layout/HayyeLogo';
import { isSupabaseConfigured, supabase } from '@/src/lib/supabase';
import { AiAssistantModule } from '@/src/modules/AiAssistantModule';
import { AuditLogsModule } from '@/src/modules/AuditLogsModule';
import { CommissionsModule } from '@/src/modules/CommissionsModule';
import { ContentsModule } from '@/src/modules/ContentsModule';
import { DashboardModule } from '@/src/modules/DashboardModule';
import { HayyeCareModule } from '@/src/modules/HayyeCareModule';
import { LeadsModule } from '@/src/modules/LeadsModule';
import { MyCareModule } from '@/src/modules/MyCareModule';
import { OrdersModule } from '@/src/modules/OrdersModule';
import { ProductsModule } from '@/src/modules/ProductsModule';
import { ProfessionalsApprovalModule } from '@/src/modules/ProfessionalsApprovalModule';
import { RewardsModule } from '@/src/modules/RewardsModule';
import { SettingsModule } from '@/src/modules/SettingsModule';
import { StoriesModule } from '@/src/modules/StoriesModule';
import { UsersModule } from '@/src/modules/UsersModule';
import type { ModuleId, Profile } from '@/src/types/database';

export default function App() {
  const [session, setSession] = React.useState<Session | null>(null);
  const [profile, setProfile] = React.useState<Profile | null>(null);
  const [authChecking, setAuthChecking] = React.useState(true);
  const [activeModule, setActiveModule] = React.useState<ModuleId>('dashboard');

  const checkProfile = React.useCallback(async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, email, phone, role, is_admin, avatar_url')
        .eq('id', userId)
        .maybeSingle();

      if (error || !data) {
        setProfile(null);
        return;
      }
      setProfile(data as Profile);
    } catch {
      setProfile(null);
    }
  }, []);

  const refreshAuth = React.useCallback(async () => {
    if (!isSupabaseConfigured) {
      setSession(null);
      setProfile(null);
      setAuthChecking(false);
      return;
    }

    setAuthChecking(true);
    try {
      const { data } = await supabase.auth.getSession();
      const currentSession = data.session ?? null;
      setSession(currentSession);
      if (currentSession?.user) {
        await checkProfile(currentSession.user.id);
      } else {
        setProfile(null);
      }
    } finally {
      setAuthChecking(false);
    }
  }, [checkProfile]);

  React.useEffect(() => {
    void refreshAuth();

    if (!isSupabaseConfigured) return;

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.user) {
        void checkProfile(nextSession.user.id);
      } else {
        setProfile(null);
      }
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, [refreshAuth, checkProfile]);

  const handleSignOut = async () => {
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setProfile(null);
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#163A2B] flex flex-col items-center justify-center gap-4 text-white">
        <HayyeLogo />
        <p className="text-xs text-[#D6DDD8] tracking-wide">Verificando sessão administrativa...</p>
      </div>
    );
  }

  if (!session) {
    return (
      <>
        <Toaster richColors position="top-right" />
        <LoginView onSuccess={() => void refreshAuth()} />
      </>
    );
  }

  if (!profile || profile.is_admin !== true) {
    return (
      <>
        <Toaster richColors position="top-right" />
        <RestrictedAccessView email={session.user.email} onSignOut={handleSignOut} />
      </>
    );
  }

  const renderModule = () => {
    switch (activeModule) {
      case 'dashboard':
        return <DashboardModule onNavigate={setActiveModule} />;
      case 'usuarios':
        return <UsersModule />;
      case 'aprovacoes':
        return <ProfessionalsApprovalModule />;
      case 'produtos':
        return <ProductsModule />;
      case 'pedidos':
        return <OrdersModule />;
      case 'comissoes':
        return <CommissionsModule />;
      case 'rewards':
        return <RewardsModule />;
      case 'conteudos':
        return <ContentsModule />;
      case 'historias':
        return <StoriesModule />;
      case 'meu_cuidado':
        return <MyCareModule />;
      case 'hayye_care':
        return <HayyeCareModule />;
      case 'assistente_ia':
        return <AiAssistantModule />;
      case 'configuracoes':
        return <SettingsModule />;
      case 'auditoria':
        return <AuditLogsModule />;
      case 'leads':
        return <LeadsModule />;
      default:
        return <DashboardModule onNavigate={setActiveModule} />;
    }
  };

  return (
    <>
      <Toaster richColors position="top-right" />
      <AdminShell
        activeModule={activeModule}
        onSelectModule={setActiveModule}
        profile={profile}
        onSignOut={handleSignOut}
      >
        {renderModule()}
      </AdminShell>
    </>
  );
}
