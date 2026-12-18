import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  BookText,
  Building2,
  CalendarCheck,
  CalendarClock,
  ClipboardList,
  Database,
  FileCheck2,
  GraduationCap,
  Layers,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Shield,
  UserCircle,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {NavSection, UserProfile, UserRole} from '../types/edu';
import {ADMIN_NAV_GROUPS, ROLE_NAV_MENUS, RoleNavItem} from '../utils/eduHelpers';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  profile: UserProfile;
  activeRole: UserRole;
  unreadNotifCount: number;
  dailyReminderBadgeCount?: number;
  isDemoPreview?: boolean;
  onSwitchRole: (role: UserRole) => void;
  onRequestSeed: () => void;
  onLogout: () => void;
}

const SECTION_ICONS: Record<NavSection, typeof LayoutDashboard> = {
  dashboard: LayoutDashboard,
  kegiatan: CalendarClock,
  siswa: GraduationCap,
  guru: Users,
  kelas: Layers,
  kurikulum: BookOpen,
  sarpras: Building2,
  keuangan: Wallet,
  materi: BookText,
  tugas: ClipboardList,
  pengumpulan: FileCheck2,
  penilaian: Award,
  kehadiran: CalendarCheck,
  pengumuman: Megaphone,
  notifikasi: Bell,
  laporan: BarChart3,
  profil: UserCircle,
  pengguna: Shield,
};

export function Sidebar({
  activeSection,
  onSelectSection,
  isMobileOpen,
  onCloseMobile,
  profile,
  activeRole,
  unreadNotifCount,
  dailyReminderBadgeCount = 0,
  isDemoPreview = false,
  onSwitchRole,
  onRequestSeed,
  onLogout,
}: SidebarProps) {
  const visibleItems = ROLE_NAV_MENUS[activeRole];

  const roleLabel =
    activeRole === 'admin'
      ? 'Administrator'
      : activeRole === 'guru'
        ? 'Guru / Pendidik'
        : 'Siswa / Santri';

  const renderNavButton = (item: RoleNavItem) => {
    const Icon = SECTION_ICONS[item.id];
    const isActive = activeSection === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => {
          onSelectSection(item.id);
          onCloseMobile();
        }}
        className={`flex w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2 text-left text-sm font-medium transition-all whitespace-nowrap ${
          isActive
            ? 'bg-gradient-to-r from-[#BE185D] to-[#7E22CE] text-white shadow-md shadow-[#BE185D]/20'
            : 'text-slate-300 hover:bg-white/5 hover:text-[#FBCFE8]'
        }`}
      >
        <span className="flex min-w-0 items-center gap-3">
          <Icon
            className={`h-4 w-4 shrink-0 ${
              isActive ? 'text-white' : 'text-[#F472B6]'
            }`}
          />
          <span className="truncate">{item.label}</span>
        </span>
        {item.id === 'notifikasi' && unreadNotifCount > 0 && (
          <span
            className={`font-mono text-[11px] font-bold tabular-nums shrink-0 ${
              isActive ? 'text-white' : 'text-[#F472B6]'
            }`}
          >
            {unreadNotifCount}
          </span>
        )}
        {item.id === 'kegiatan' && dailyReminderBadgeCount > 0 && (
          <span
            className={`font-mono text-[11px] font-bold tabular-nums shrink-0 ${
              isActive ? 'text-white' : 'text-amber-300'
            }`}
          >
            {dailyReminderBadgeCount}
          </span>
        )}
      </button>
    );
  };

  const sidebarBody = (
    <div className="flex h-full w-full flex-col border-r border-white/10 bg-[#111118] text-white">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#BE185D] to-[#7E22CE] text-white shadow-md shadow-[#BE185D]/25">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <path
                d="M12 3L14.5 7.5L19.5 8L17 12L19.5 16L14.5 16.5L12 21L9.5 16.5L4.5 16L7 12L4.5 8L9.5 7.5L12 3Z"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinejoin="round"
              />
              <circle cx="12" cy="12" r="2.2" fill="currentColor" />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm font-bold tracking-tight text-white truncate">
              EduManage MPI
            </div>
            <div className="text-[11px] text-[#FBCFE8]/80 truncate">
              MA Al-Hikmah Terpadu
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup menu"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-300 hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav
        className="flex-1 space-y-1 overflow-y-auto px-3 py-4"
        aria-label="Navigasi Utama"
      >
        {activeRole === 'admin' ? (
          <div className="space-y-3">
            {ADMIN_NAV_GROUPS.map((group) => (
              <div key={group.id} className="space-y-1">
                {group.label && (
                  <p className="px-3.5 pt-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    {group.label}
                  </p>
                )}
                {group.items.map((item) => renderNavButton(item))}
              </div>
            ))}
          </div>
        ) : (
          visibleItems.map((item) => renderNavButton(item))
        )}
      </nav>

      <div className="space-y-3 border-t border-white/10 bg-black/30 p-3.5">
        <div className="space-y-0.5 min-w-0">
          <p className="text-xs font-semibold text-white truncate">
            {profile.displayName}
          </p>
          <p className="text-[11px] text-[#FBCFE8] truncate">{roleLabel}</p>
        </div>

        {(profile.role === 'admin' || profile.role === 'guru') && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-medium text-slate-400">
              Pratinjau Peran
            </p>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-black/50 p-1">
              {(profile.role === 'admin'
                ? (['admin', 'guru', 'siswa'] as const)
                : (['guru', 'siswa'] as const)
              ).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => onSwitchRole(r)}
                  className={`rounded-lg py-1 text-[11px] font-semibold capitalize transition-colors ${
                    activeRole === r
                      ? 'bg-gradient-to-r from-[#BE185D] to-[#7E22CE] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2">
          {profile.role === 'admin' && (
            <button
              type="button"
              onClick={onRequestSeed}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#EC4899]/30 bg-[#1A1320] px-3 py-2 text-xs font-medium text-[#FDF2F8] transition-colors hover:bg-[#BE185D]/25 whitespace-nowrap"
            >
              <Database className="h-3.5 w-3.5 shrink-0 text-[#F472B6]" />
              <span>Isi Data Contoh</span>
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            <span>{isDemoPreview ? 'Masuk Akun Cloud' : 'Keluar Akun'}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-[256px] shrink-0 lg:block">
        <div className="sticky top-0 h-screen w-[256px]">{sidebarBody}</div>
      </aside>

      {isMobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-[264px] max-w-[85vw]">
            {sidebarBody}
          </div>
        </div>
      )}
    </>
  );
}
