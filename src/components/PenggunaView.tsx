import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Database,
  RefreshCw,
  Settings2,
  ShieldCheck,
  UserX,
} from 'lucide-react';
import React, {useEffect, useMemo, useState} from 'react';
import {firebaseMeta} from '../firebase/config';
import {
  EduDatabase,
  KelasItem,
  MataPelajaran,
  NavSection,
  SaveResult,
  Siswa,
  UserProfile,
  UserRole,
} from '../types/edu';
import {buildAdminActivityFeed} from '../utils/eduHelpers';
import {Modal} from './Modal';

interface PenggunaViewProps {
  currentUser: UserProfile;
  allUsers: UserProfile[];
  kelasList: KelasItem[];
  mapelList: MataPelajaran[];
  siswaList: Siswa[];
  eduData?: EduDatabase;
  firestoreStatus: {
    checked: boolean;
    connected: boolean;
    message: string;
  };
  onRetryConnection?: () => Promise<unknown>;
  onLoadUsers: () => Promise<SaveResult>;
  onUpdateRole: (uid: string, role: UserRole) => Promise<SaveResult>;
  onUpdateStatus?: (
    uid: string,
    status: 'Aktif' | 'Nonaktif',
  ) => Promise<SaveResult>;
  onUpdateAccessSettings: (
    uid: string,
    settings: {
      role: UserRole;
      statusAkun?: 'Aktif' | 'Nonaktif';
      kelasSiswa?: string;
      nisn?: string;
      nip?: string;
      kelasDiampu?: string[];
      mapelDiampu?: string[];
    },
  ) => Promise<SaveResult>;
  onNavigateSection?: (section: NavSection) => void;
  onNotify: (res: SaveResult, successMsg: string) => void;
}

export function PenggunaView({
  currentUser,
  allUsers,
  kelasList,
  mapelList,
  siswaList,
  eduData,
  firestoreStatus,
  onRetryConnection,
  onLoadUsers,
  onUpdateRole,
  onUpdateStatus,
  onUpdateAccessSettings,
  onNavigateSection,
  onNotify,
}: PenggunaViewProps) {
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [checkingConn, setCheckingConn] = useState(false);
  const [editTarget, setEditTarget] = useState<UserProfile | null>(null);
  const [editRole, setEditRole] = useState<UserRole>('siswa');
  const [editStatusAkun, setEditStatusAkun] = useState<'Aktif' | 'Nonaktif'>('Aktif');
  const [editKelasSiswa, setEditKelasSiswa] = useState('X Tahfidz');
  const [editNisn, setEditNisn] = useState('');
  const [editNip, setEditNip] = useState('');
  const [editKelasDiampu, setEditKelasDiampu] = useState<string[]>([]);
  const [editMapelDiampu, setEditMapelDiampu] = useState<string[]>([]);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setLoadingUsers(true);
    onLoadUsers().finally(() => setLoadingUsers(false));
  }, [onLoadUsers]);

  const userStats = useMemo(() => {
    const adminCount = allUsers.filter((u) => u.role === 'admin').length;
    const guruCount = allUsers.filter((u) => u.role === 'guru').length;
    const siswaCount = allUsers.filter((u) => u.role === 'siswa').length;
    const nonaktifCount = allUsers.filter((u) => u.statusAkun === 'Nonaktif').length;
    return {
      total: allUsers.length,
      adminCount,
      guruCount,
      siswaCount,
      aktifCount: allUsers.length - nonaktifCount,
      nonaktifCount,
    };
  }, [allUsers]);

  const recentSystemActivities = useMemo(
    () => (eduData ? buildAdminActivityFeed(eduData, 10) : []),
    [eduData],
  );

  const handleRoleChange = async (user: UserProfile, nextRole: UserRole) => {
    const res = await onUpdateRole(user.uid, nextRole);
    onNotify(
      res,
      `Peran akun "${user.displayName}" berhasil diubah menjadi ${nextRole}.`,
    );
  };

  const handleStatusToggle = async (user: UserProfile) => {
    if (!onUpdateStatus) return;
    const nextStatus = user.statusAkun === 'Nonaktif' ? 'Aktif' : 'Nonaktif';
    const res = await onUpdateStatus(user.uid, nextStatus);
    onNotify(
      res,
      `Status akun "${user.displayName}" berhasil diubah menjadi ${nextStatus}.`,
    );
  };

  const openAccessModal = (user: UserProfile) => {
    setEditTarget(user);
    setEditRole(user.role);
    setEditStatusAkun(user.statusAkun === 'Nonaktif' ? 'Nonaktif' : 'Aktif');
    setEditKelasSiswa(user.kelasSiswa || kelasList[0]?.nama || 'X Tahfidz');
    setEditNisn(user.nisn || '');
    setEditNip(user.nip || '');
    setEditKelasDiampu(user.kelasDiampu || []);
    setEditMapelDiampu(user.mapelDiampu || []);
  };

  const toggleItem = (
    list: string[],
    setList: React.Dispatch<React.SetStateAction<string[]>>,
    value: string,
  ) => {
    setList(
      list.includes(value) ? list.filter((i) => i !== value) : [...list, value],
    );
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setSavingSettings(true);
    try {
      const res = await onUpdateAccessSettings(editTarget.uid, {
        role: editRole,
        statusAkun: editStatusAkun,
        kelasSiswa: editKelasSiswa,
        nisn: editNisn,
        nip: editNip,
        kelasDiampu: editKelasDiampu,
        mapelDiampu: editMapelDiampu,
      });
      if (res.ok) {
        setEditTarget(null);
      }
      onNotify(
        res,
        `Penempatan dan hak akses untuk "${editTarget.displayName}" berhasil disimpan.`,
      );
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-xl font-bold text-white sm:text-2xl">
            Hak Akses Pengguna & Integrasi Firebase
          </h1>
          <p className="text-xs text-slate-400 sm:text-sm">
            Atur peran akun (`admin`, `guru`, `siswa`), penempatan kelas siswa,
            kelas/mapel yang diampu guru, dan pantau koneksi Cloud Firestore.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setLoadingUsers(true);
            onLoadUsers().finally(() => setLoadingUsers(false));
          }}
          className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-[#FBCFE8] hover:bg-white/10 whitespace-nowrap shrink-0"
        >
          <RefreshCw
            className={`h-4 w-4 ${loadingUsers ? 'animate-spin' : ''}`}
          />
          <span>Segarkan Daftar</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#EC4899]/30 bg-[#12121A] p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Database className="h-5 w-5 text-[#F472B6]" />
              <h2 className="font-display text-base font-semibold text-white">
                Status Koneksi Firebase
              </h2>
            </div>
            {onRetryConnection && (
              <button
                type="button"
                disabled={checkingConn}
                onClick={async () => {
                  setCheckingConn(true);
                  try {
                    await onRetryConnection();
                  } finally {
                    setCheckingConn(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-[#FBCFE8] hover:bg-white/10 disabled:opacity-50"
              >
                <RefreshCw className={`h-3 w-3 ${checkingConn ? 'animate-spin' : ''}`} />
                <span>Periksa Ulang Koneksi</span>
              </button>
            )}
          </div>
          <div className="mt-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2 rounded-xl bg-black/40 px-3.5 py-2.5">
              <span className="text-slate-300">Cloud Firestore</span>
              <span
                className={`inline-flex items-center gap-1.5 font-semibold ${
                  firestoreStatus.connected
                    ? 'text-emerald-400'
                    : 'text-amber-300'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {firestoreStatus.checked
                  ? firestoreStatus.connected
                    ? 'Terhubung'
                    : 'Terputus'
                  : 'Memeriksa...'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-xl bg-black/40 px-3.5 py-2.5">
              <span className="text-slate-300">Project ID</span>
              <span className="font-mono text-[#FBCFE8]">
                {firebaseMeta.projectId}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-xl bg-black/40 px-3.5 py-2.5">
              <span className="text-slate-300">Firestore Database ID</span>
              <span className="max-w-[220px] truncate font-mono text-[#FBCFE8]">
                {firebaseMeta.databaseId}
              </span>
            </div>
            {firestoreStatus.checked && !firestoreStatus.connected && (
              <div className="rounded-xl border border-amber-500/35 bg-amber-950/40 p-3 text-[11px] leading-relaxed text-amber-200">
                <p className="font-semibold text-white">Keterangan Gangguan:</p>
                <p className="mt-0.5">{firestoreStatus.message}</p>
                <p className="mt-1 text-amber-100/80">
                  Periksa kecocokan <code className="font-mono">projectId</code>,{' '}
                  <code className="font-mono">apiKey</code>, dan{' '}
                  <code className="font-mono">firestoreDatabaseId</code> di{' '}
                  <code className="font-mono">firebase-applet-config.json</code>.
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#12121A] p-5">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-[#A855F7]" />
            <h2 className="font-display text-base font-semibold text-white">
              Panduan Konfigurasi Provider Login
            </h2>
          </div>
          <ol className="mt-3 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-slate-300">
            <li>
              <strong className="text-white">Google Sign-In:</strong> Sudah
              terhubung otomatis melalui `firebase-applet-config.json` dan
              aturan `firestore.rules` yang sudah dideploy.
            </li>
            <li>
              <strong className="text-white">Email/Password (Opsional):</strong>{' '}
              Buka Firebase Console → Authentication → Sign-in method → Aktifkan{' '}
              <em>Email/Password</em> jika ingin mengizinkan pendaftaran manual
              non-Google.
            </li>
            <li>
              <strong className="text-white">Penempatan Kelas & Mapel:</strong>{' '}
              Klik tombol <em>Atur</em> pada tabel di bawah untuk menetapkan
              kelas siswa (beserta NISN) atau kelas dan mata pelajaran yang
              diampu guru.
            </li>
          </ol>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-white/10 bg-[#12121A] p-3.5">
          <p className="text-[11px] font-medium text-slate-400">Total Akun Terdaftar</p>
          <p className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
            {userStats.total}
          </p>
        </div>
        <div className="rounded-xl border border-[#EC4899]/25 bg-[#12121A] p-3.5">
          <p className="text-[11px] font-medium text-slate-400">Admin / Guru / Siswa</p>
          <p className="mt-1 font-mono text-base font-bold text-[#FBCFE8] tabular-nums">
            {userStats.adminCount} / {userStats.guruCount} / {userStats.siswaCount}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-500/25 bg-[#12121A] p-3.5">
          <p className="text-[11px] font-medium text-slate-400">Akun Aktif</p>
          <p className="mt-1 font-mono text-xl font-bold text-emerald-400 tabular-nums">
            {userStats.aktifCount}
          </p>
        </div>
        <div className="rounded-xl border border-amber-500/25 bg-[#12121A] p-3.5">
          <p className="text-[11px] font-medium text-slate-400">Akun Dinonaktifkan</p>
          <p className="mt-1 font-mono text-xl font-bold text-amber-300 tabular-nums">
            {userStats.nonaktifCount}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:p-5">
        <h2 className="mb-3 font-display text-base font-semibold text-white">
          Daftar Akun Terdaftar di Cloud Firestore
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[840px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-y border-white/10 bg-white/[0.03] text-xs font-semibold text-[#FBCFE8]">
                <th className="px-3 py-3">Nama Pengguna</th>
                <th className="px-3 py-3">Email</th>
                <th className="px-3 py-3">Penempatan Akademik</th>
                <th className="px-3 py-3">Status Akun</th>
                <th className="px-3 py-3 text-right">Peran Akses</th>
                <th className="px-3 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {allUsers.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-xs text-slate-400"
                  >
                    {loadingUsers
                      ? 'Memuat daftar pengguna...'
                      : 'Belum ada pengguna lain yang masuk.'}
                  </td>
                </tr>
              ) : (
                allUsers.map((u) => {
                  const isNonaktif = u.statusAkun === 'Nonaktif';
                  const isProtectedAdmin =
                    u.uid === currentUser.uid ||
                    u.email?.toLowerCase() === 'delaafadillafauziah@gmail.com';
                  return (
                    <tr key={u.uid} className="hover:bg-white/[0.03]">
                      <td className="px-3 py-3 font-semibold text-white">
                        {u.displayName}
                        {u.uid === currentUser.uid && (
                          <span className="ml-2 text-[11px] font-normal text-[#F472B6]">
                            (Anda)
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-300">
                        {u.email}
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-300">
                        {u.role === 'siswa' ? (
                          <span>
                            Kelas: <strong className="text-white">{u.kelasSiswa || 'X Tahfidz'}</strong>
                            {u.nisn ? ` · NISN ${u.nisn}` : ''}
                          </span>
                        ) : u.role === 'guru' ? (
                          <span>
                            {u.kelasDiampu && u.kelasDiampu.length > 0
                              ? `Kelas: ${u.kelasDiampu.join(', ')}`
                              : 'Semua kelas aktif'}
                          </span>
                        ) : (
                          <span className="text-[#FBCFE8]">Akses Penuh Admin</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-xs">
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            isNonaktif ? 'text-amber-300' : 'text-emerald-400'
                          }`}
                        >
                          {isNonaktif ? (
                            <UserX className="h-3.5 w-3.5" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                          <span>{isNonaktif ? 'Nonaktif' : 'Aktif'}</span>
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right">
                        <select
                          aria-label={`Ubah peran untuk ${u.displayName}`}
                          value={u.role}
                          onChange={(e) =>
                            handleRoleChange(u, e.target.value as UserRole)
                          }
                          className="rounded-xl border border-white/15 bg-[#171722] px-3 py-1.5 text-xs font-semibold text-white focus:border-[#EC4899] focus:outline-none"
                        >
                          <option value="admin">admin</option>
                          <option value="guru">guru</option>
                          <option value="siswa">siswa</option>
                        </select>
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {onUpdateStatus && (
                            <button
                              type="button"
                              disabled={isProtectedAdmin}
                              onClick={() => handleStatusToggle(u)}
                              title={
                                isProtectedAdmin
                                  ? 'Akun admin utama/sedang aktif tidak dapat dinonaktifkan'
                                  : isNonaktif
                                    ? 'Aktifkan akun'
                                    : 'Nonaktifkan akun'
                              }
                              className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
                                isNonaktif
                                  ? 'border-emerald-500/35 bg-emerald-950/30 text-emerald-300 hover:bg-emerald-950/50'
                                  : 'border-amber-500/35 bg-amber-950/25 text-amber-200 hover:bg-amber-950/45'
                              }`}
                            >
                              {isNonaktif ? 'Aktifkan' : 'Nonaktifkan'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openAccessModal(u)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#FBCFE8] hover:bg-white/10"
                          >
                            <Settings2 className="h-3.5 w-3.5" />
                            <span>Atur</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {eduData && (
        <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#F472B6]" />
              <h2 className="font-display text-base font-semibold text-white">
                Aktivitas Sistem Terbaru (Monitoring Lintas Modul)
              </h2>
            </div>
            <span className="text-[11px] text-slate-400">
              {recentSystemActivities.length} aktivitas terakhir
            </span>
          </div>
          {recentSystemActivities.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              Belum ada catatan aktivitas guru atau siswa di Cloud Firestore.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {recentSystemActivities.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigateSection?.(item.section)}
                  className="flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-[#171722] p-3 text-left transition hover:border-[#EC4899]/40 hover:bg-[#1E1B2B]"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="font-semibold text-[#F472B6]">
                        {item.kategori}
                      </span>
                      <span className="text-slate-600">•</span>
                      <span className="text-slate-300">
                        {item.aktor} ({item.peranAktor})
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs font-semibold text-white">
                      {item.judul}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-400">
                      {item.detail} · {item.tanggal}
                    </p>
                  </div>
                  <ArrowRight className="mt-1 h-3.5 w-3.5 shrink-0 text-slate-400" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <Modal
        isOpen={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="Pengaturan Peran & Penempatan Akun"
        subtitle={editTarget ? `${editTarget.displayName} · ${editTarget.email}` : ''}
      >
        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Peran Pengguna
              </label>
              <select
                value={editRole}
                onChange={(e) => setEditRole(e.target.value as UserRole)}
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              >
                <option value="admin">admin</option>
                <option value="guru">guru</option>
                <option value="siswa">siswa</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Status Akun
              </label>
              <select
                value={editStatusAkun}
                disabled={
                  editTarget?.uid === currentUser.uid ||
                  editTarget?.email?.toLowerCase() === 'delaafadillafauziah@gmail.com'
                }
                onChange={(e) =>
                  setEditStatusAkun(e.target.value as 'Aktif' | 'Nonaktif')
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none disabled:opacity-50"
              >
                <option value="Aktif">Aktif</option>
                <option value="Nonaktif">Nonaktif</option>
              </select>
            </div>
          </div>

          {editRole === 'siswa' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                  Kelas Siswa
                </label>
                <select
                  value={editKelasSiswa}
                  onChange={(e) => setEditKelasSiswa(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
                >
                  {kelasList.map((k) => (
                    <option key={k.id} value={k.nama}>
                      {k.nama}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                  Tautkan NISN (Opsional)
                </label>
                <input
                  type="text"
                  list="nisn-siswa-options"
                  value={editNisn}
                  onChange={(e) => setEditNisn(e.target.value)}
                  placeholder="Contoh: 0095128840"
                  className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 font-mono text-sm text-white focus:border-[#EC4899] focus:outline-none"
                />
                <datalist id="nisn-siswa-options">
                  {siswaList.map((s) => (
                    <option key={s.id} value={s.nisn}>
                      {s.nama} ({s.kelas})
                    </option>
                  ))}
                </datalist>
              </div>
            </div>
          )}

          {editRole === 'guru' && (
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                  NIP Guru
                </label>
                <input
                  type="text"
                  value={editNip}
                  onChange={(e) => setEditNip(e.target.value)}
                  placeholder="Masukkan NIP"
                  className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 font-mono text-sm text-white focus:border-[#EC4899] focus:outline-none"
                />
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold text-[#FBCFE8]">
                  Kelas yang Diampu (Kosongkan = akses semua kelas aktif)
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {kelasList.map((k) => (
                    <label
                      key={k.id}
                      className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-[#171722] px-3 py-2 text-xs text-slate-200"
                    >
                      <input
                        type="checkbox"
                        checked={editKelasDiampu.includes(k.nama)}
                        onChange={() =>
                          toggleItem(editKelasDiampu, setEditKelasDiampu, k.nama)
                        }
                        className="accent-[#EC4899]"
                      />
                      <span className="truncate">{k.nama}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold text-[#FBCFE8]">
                  Mata Pelajaran yang Diampu
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {mapelList.map((m) => (
                    <label
                      key={m.id}
                      className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-[#171722] px-3 py-2 text-xs text-slate-200"
                    >
                      <input
                        type="checkbox"
                        checked={editMapelDiampu.includes(m.nama)}
                        onChange={() =>
                          toggleItem(editMapelDiampu, setEditMapelDiampu, m.nama)
                        }
                        className="accent-[#EC4899]"
                      />
                      <span className="truncate">{m.nama}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2.5 border-t border-white/10 pt-4">
            <button
              type="button"
              disabled={savingSettings}
              onClick={() => setEditTarget(null)}
              className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-white/10"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingSettings}
              className="rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-5 py-2 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50"
            >
              {savingSettings ? 'Menyimpan...' : 'Simpan Pengaturan'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
