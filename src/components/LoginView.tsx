import {
  CheckCircle2,
  Database,
  GraduationCap,
  Lock,
  Mail,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import React, {useState} from 'react';
import {firebaseMeta} from '../firebase/config';
import {SaveResult, UserRole} from '../types/edu';

interface LoginViewProps {
  authLoading: boolean;
  authError: string | null;
  firestoreStatus: {
    checked: boolean;
    connected: boolean;
    message: string;
  };
  onLoginGoogle: (role: UserRole) => Promise<{ok: boolean; error?: string}>;
  onLoginEmail: (
    email: string,
    password: string,
    role: UserRole,
  ) => Promise<SaveResult>;
  onRegisterEmail: (
    name: string,
    email: string,
    password: string,
  ) => Promise<SaveResult>;
  onContinueDemo?: () => void;
}

const ROLE_CARDS: Array<{
  role: UserRole;
  title: string;
  desc: string;
  icon: typeof ShieldCheck;
}> = [
  {
    role: 'admin',
    title: 'Admin',
    desc: 'Akses penuh seluruh modul, keuangan, hak akses & laporan.',
    icon: ShieldCheck,
  },
  {
    role: 'guru',
    title: 'Guru',
    desc: 'Kelola materi, tugas, penilaian, kehadiran & laporan.',
    icon: Users,
  },
  {
    role: 'siswa',
    title: 'Siswa',
    desc: 'Akses materi, tugas, nilai, kehadiran, jadwal & laporan publik.',
    icon: GraduationCap,
  },
];

export function LoginView({
  authLoading,
  authError,
  firestoreStatus,
  onLoginGoogle,
  onLoginEmail,
  onRegisterEmail,
  onContinueDemo,
}: LoginViewProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole>('admin');
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setInfoMsg(null);
    if (mode === 'login') {
      await onLoginEmail(email.trim(), password, selectedRole);
    } else {
      const res = await onRegisterEmail(name.trim(), email.trim(), password);
      if (res.ok) {
        setInfoMsg(
          'Akun berhasil dibuat. Email verifikasi telah dikirim; silakan verifikasi email Anda agar akses tulis Cloud Firestore aktif.',
        );
      }
    }
  };

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#09090D] px-4 py-8 text-white sm:px-6 lg:px-8">
      <div className="mx-auto grid w-full max-w-5xl grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        <div className="flex flex-col justify-between rounded-2xl border border-[#EC4899]/25 bg-gradient-to-br from-[#161020] via-[#12121A] to-[#0E0E15] p-6 sm:p-8 lg:col-span-5">
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#BE185D] to-[#7E22CE] text-white shadow-lg shadow-[#BE185D]/25">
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
              <div>
                <h1 className="font-display text-xl font-bold text-white">
                  EduManage MPI
                </h1>
                <p className="text-xs text-[#FBCFE8]">MA Al-Hikmah Terpadu</p>
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="font-display text-2xl font-bold leading-snug text-white">
                Sistem Informasi Manajemen Pendidikan Islam
              </h2>
              <p className="text-sm leading-relaxed text-slate-300">
                Masuk sesuai peran Anda untuk mengakses dashboard administrasi,
                kesiswaan, kurikulum, sarana prasarana, keuangan, dan laporan
                pendidikan yang tersinkronisasi ke Cloud Firestore.
              </p>
            </div>

            <div className="space-y-2.5 pt-2">
              <p className="text-xs font-semibold text-[#F472B6]">
                Status Integrasi Firebase
              </p>
              <div className="rounded-xl border border-white/10 bg-black/35 p-3.5 text-xs space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-slate-300">
                    <Database className="h-3.5 w-3.5 text-[#F472B6]" />
                    <span>Cloud Firestore</span>
                  </span>
                  <span
                    className={`font-semibold ${
                      firestoreStatus.connected
                        ? 'text-emerald-400'
                        : 'text-amber-300'
                    }`}
                  >
                    {firestoreStatus.checked
                      ? firestoreStatus.connected
                        ? 'Terhubung'
                        : 'Offline'
                      : 'Memeriksa...'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 font-mono break-all">
                  Project: {firebaseMeta.projectId} · DB: {firebaseMeta.databaseId}
                </div>
                {firestoreStatus.checked && !firestoreStatus.connected ? (
                  <div className="rounded-lg border border-amber-500/35 bg-amber-950/40 p-2.5 text-[11px] leading-relaxed text-amber-200">
                    {firestoreStatus.message}
                  </div>
                ) : (
                  <div className="text-[11px] text-slate-400">
                    Firebase Auth aktif untuk Google Sign-In. Untuk login
                    Email/Password non-Google, pastikan metode Email/Password
                    diaktifkan pada Firebase Console.
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="mt-6 border-t border-white/10 pt-4 text-xs text-slate-400">
            Tahun Ajaran 2026/2027 · Semester Ganjil
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#12121A] p-6 sm:p-8 lg:col-span-7">
          <div className="mb-5">
            <h2 className="font-display text-xl font-bold text-white">
              {mode === 'login'
                ? 'Masuk ke EduManage MPI'
                : 'Daftar Akun Siswa Baru'}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-slate-400">
              Pilih peran akses terlebih dahulu, lalu masuk dengan akun Firebase
              Anda.
            </p>
          </div>

          <div className="mb-5">
            <label className="mb-2 block text-xs font-semibold text-[#FBCFE8]">
              Pilih Peran Masuk
            </label>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {ROLE_CARDS.map((item) => {
                const Icon = item.icon;
                const active = selectedRole === item.role;
                const isDisabledInRegister =
                  mode === 'register' && item.role !== 'siswa';
                return (
                  <button
                    key={item.role}
                    type="button"
                    disabled={isDisabledInRegister}
                    onClick={() => setSelectedRole(item.role)}
                    className={`rounded-xl border p-3 text-left transition-all ${
                      active
                        ? 'border-[#EC4899] bg-gradient-to-br from-[#BE185D]/30 to-[#7E22CE]/25 text-white shadow-md'
                        : 'border-white/10 bg-[#171722] text-slate-300 hover:border-white/25'
                    } ${isDisabledInRegister ? 'cursor-not-allowed opacity-45' : ''}`}
                  >
                    <div className="flex items-center justify-between">
                      <Icon
                        className={`h-4 w-4 ${
                          active ? 'text-[#FBCFE8]' : 'text-slate-400'
                        }`}
                      />
                      {active && (
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#F472B6]" />
                      )}
                    </div>
                    <div className="mt-2 text-sm font-semibold text-white">
                      {item.title}
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-400">
                      {item.desc}
                    </p>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[11px] text-slate-400">
              Catatan hak akses: Akun baru otomatis terdaftar sebagai{' '}
              <span className="text-[#FBCFE8]">siswa</span> sesuai aturan
              keamanan Firestore. Admin dapat mengubah peran akun pengguna ke{' '}
              <span className="text-[#FBCFE8]">guru</span> atau{' '}
              <span className="text-[#FBCFE8]">admin</span> di menu Hak Akses &amp;
              Firebase.
            </p>
          </div>

          {authError && (
            <div className="mb-4 rounded-xl border border-red-500/40 bg-red-950/60 px-4 py-3 text-xs leading-relaxed text-red-200">
              {authError}
            </div>
          )}

          {infoMsg && (
            <div className="mb-4 rounded-xl border border-[#EC4899]/40 bg-[#BE185D]/20 px-4 py-3 text-xs leading-relaxed text-[#FDF2F8]">
              {infoMsg}
            </div>
          )}

          <button
            type="button"
            disabled={authLoading}
            onClick={() => onLoginGoogle(selectedRole)}
            className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-[#BE185D] via-[#A21CAF] to-[#7E22CE] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-[#BE185D]/20 transition-opacity hover:opacity-95 disabled:opacity-50"
          >
            <UserCheck className="h-4 w-4 shrink-0" />
            <span>
              {authLoading
                ? 'Menghubungkan ke Firebase...'
                : `Masuk dengan Google sebagai ${
                    selectedRole === 'admin'
                      ? 'Admin'
                      : selectedRole === 'guru'
                        ? 'Guru'
                        : 'Siswa'
                  }`}
            </span>
          </button>

          {onContinueDemo && (
            <button
              type="button"
              onClick={onContinueDemo}
              className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border border-[#EC4899]/40 bg-[#1A1320] px-4 py-2.5 text-xs font-semibold text-[#FDF2F8] transition-colors hover:bg-[#BE185D]/25"
            >
              <span>Buka Pratinjau Aplikasi Tanpa Login</span>
            </button>
          )}

          <div className="my-5 flex items-center gap-3 text-xs text-slate-500">
            <div className="h-px flex-1 bg-white/10" />
            <span>atau gunakan Email & Kata Sandi</span>
            <div className="h-px flex-1 bg-white/10" />
          </div>

          <form onSubmit={handleEmailSubmit} className="space-y-3.5">
            {mode === 'register' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nama lengkap siswa / pengguna"
                  className="w-full rounded-xl border border-white/15 bg-[#171722] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#EC4899] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@alhikmah.sch.id"
                  className="w-full rounded-xl border border-white/15 bg-[#171722] py-2.5 pr-3.5 pl-10 text-sm text-white placeholder:text-slate-500 focus:border-[#EC4899] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Kata Sandi
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full rounded-xl border border-white/15 bg-[#171722] py-2.5 pr-3.5 pl-10 text-sm text-white placeholder:text-slate-500 focus:border-[#EC4899] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  const nextMode = mode === 'login' ? 'register' : 'login';
                  setMode(nextMode);
                  if (nextMode === 'register') {
                    setSelectedRole('siswa');
                  }
                  setInfoMsg(null);
                }}
                className="text-xs font-medium text-[#FBCFE8] hover:text-white"
              >
                {mode === 'login'
                  ? 'Belum punya akun? Daftar sebagai Siswa'
                  : 'Sudah punya akun? Masuk di sini'}
              </button>

              <button
                type="submit"
                disabled={authLoading}
                className="rounded-xl border border-[#EC4899]/40 bg-[#1A1320] px-5 py-2.5 text-sm font-semibold text-[#FDF2F8] transition-colors hover:bg-[#BE185D]/30 disabled:opacity-50"
              >
                {mode === 'login' ? 'Masuk Email' : 'Daftar Akun'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
