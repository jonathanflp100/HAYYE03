import * as React from 'react';
import {
  Award,
  Bot,
  CalendarHeart,
  ClipboardList,
  Coins,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareQuote,
  Package,
  Settings,
  ShoppingBag,
  UserCheck,
  Users,
  Video,
  X,
} from 'lucide-react';
import { HayyeLogo } from '@/src/components/layout/HayyeLogo';
import { Button } from '@/src/components/ui/button';
import { cn } from '@/src/lib/utils';
import type { ModuleId, Profile } from '@/src/types/database';

export interface NavItem {
  id: ModuleId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const ADMIN_MODULES: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'usuarios', label: 'Usuários', icon: Users },
  { id: 'aprovacoes', label: 'Aprovação de profissionais', icon: UserCheck },
  { id: 'produtos', label: 'Produtos', icon: Package },
  { id: 'pedidos', label: 'Pedidos', icon: ShoppingBag },
  { id: 'comissoes', label: 'Comissões', icon: Coins },
  { id: 'rewards', label: 'Rewards', icon: Award },
  { id: 'conteudos', label: 'Conteúdos', icon: Video },
  { id: 'historias', label: 'Histórias', icon: MessageSquareQuote },
  { id: 'meu_cuidado', label: 'Meu cuidado', icon: ClipboardList },
  { id: 'hayye_care', label: 'HAYYE Care', icon: CalendarHeart },
  { id: 'assistente_ia', label: 'Assistente IA', icon: Bot },
  { id: 'configuracoes', label: 'Configurações', icon: Settings },
  { id: 'auditoria', label: 'Auditoria', icon: History },
  { id: 'leads', label: 'Leads do site', icon: FileText },
];

interface AdminShellProps {
  activeModule: ModuleId;
  onSelectModule: (id: ModuleId) => void;
  profile: Profile;
  onSignOut: () => Promise<void>;
  children: React.ReactNode;
}

export function AdminShell({
  activeModule,
  onSelectModule,
  profile,
  onSignOut,
  children,
}: AdminShellProps) {
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const currentNav = ADMIN_MODULES.find((m) => m.id === activeModule) || ADMIN_MODULES[0];

  const handleSelect = (id: ModuleId) => {
    onSelectModule(id);
    setMobileOpen(false);
  };

  const SidebarContent = (
    <div className="flex h-full flex-col bg-[#163A2B] text-white">
      <div className="flex h-16 items-center justify-between px-5 border-b border-white/10 shrink-0">
        <HayyeLogo />
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden rounded-md p-1.5 text-white/75 hover:bg-white/10 hover:text-white"
          aria-label="Fechar menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5" aria-label="Menu principal">
        {ADMIN_MODULES.map((item) => {
          const Icon = item.icon;
          const isActive = item.id === activeModule;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={cn(
                'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-medium transition-colors whitespace-nowrap',
                isActive
                  ? 'bg-white/12 text-[#DFC388]'
                  : 'text-white/80 hover:bg-white/8 hover:text-white'
              )}
            >
              <Icon
                className={cn(
                  'h-4 w-4 shrink-0',
                  isActive ? 'text-[#C9A35A]' : 'text-white/65'
                )}
              />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-4 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-white">
              {profile.full_name || 'Administrador'}
            </p>
            <p className="truncate text-[11px] text-white/65">{profile.email}</p>
          </div>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="rounded-lg p-2 text-white/75 hover:bg-white/10 hover:text-[#DFC388] transition-colors shrink-0"
            title="Sair"
            aria-label="Sair"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FBF8F2] text-[#18241E] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-[264px] lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#0F291E]/55 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-[272px] max-w-[85vw] h-full shadow-2xl">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-[#E6DFD1] bg-[#FBF8F2]/95 px-4 backdrop-blur-xs sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="lg:hidden h-8 w-8"
              onClick={() => setMobileOpen(true)}
              aria-label="Abrir menu"
            >
              <Menu className="h-4 w-4" />
            </Button>
            <div className="flex items-center gap-2 text-xs text-[#5C6B63] min-w-0">
              <span className="font-medium text-[#163A2B] whitespace-nowrap">HAYYE Admin</span>
              <span aria-hidden="true">/</span>
              <span className="truncate font-medium text-[#18241E]">{currentNav.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline text-xs text-[#5C6B63] truncate max-w-[200px]">
              {profile.full_name || profile.email}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void onSignOut()}
              className="h-8 text-xs"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sair
            </Button>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
