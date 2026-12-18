import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  BookText,
  Building2,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  Database,
  FileBarChart2,
  GraduationCap,
  Layers,
  Megaphone,
  RefreshCw,
  Users,
  Wallet,
} from 'lucide-react';
import {
  EduDatabase,
  NavSection,
  UserProfile,
  UserRole,
} from '../types/edu';
import {
  computeDailyActivitySummary,
  computeReminderAlerts,
  getLocalIsoDate,
  getLocalTimeHHMM,
  sortKegiatanByDateTime,
} from '../utils/dailyActivityHelpers';
import {
  buildAdminActivityFeed,
  computeAdminDashboardMetrics,
  computeGuruDashboardMetrics,
  computeSiswaDashboardMetrics,
  filterDataForGuruView,
  formatDateTimeIndo,
  isEduDatabaseEmpty,
  resolveGuruScope,
} from '../utils/eduHelpers';
import {formatRupiah, formatTanggalIndo} from '../utils/formatters';
import {DonutChartCard, HorizontalBarChart} from './Charts';

interface DashboardViewProps {
  data: EduDatabase;
  profile: UserProfile;
  activeRole: UserRole;
  loading: boolean;
  firestoreStatus?: {
    checked: boolean;
    connected: boolean;
    message: string;
  };
  onRetryConnection?: () => Promise<unknown>;
  onNavigate: (section: NavSection) => void;
  onSeedSample?: () => void;
}

export function DashboardView({
  data,
  profile,
  activeRole,
  loading,
  firestoreStatus,
  onRetryConnection,
  onNavigate,
  onSeedSample,
}: DashboardViewProps) {
  const isConnected = !firestoreStatus?.checked || firestoreStatus.connected;
  const isDatabaseEmpty = !loading && isConnected && isEduDatabaseEmpty(data);

  const hasDemoData =
    data.siswa.some((d) => d.isDemo) ||
    data.guru.some((d) => d.isDemo) ||
    data.kelas.some((d) => d.isDemo) ||
    data.mataPelajaran.some((d) => d.isDemo) ||
    data.materiPembelajaran.some((d) => d.isDemo);

  const adminMetrics = computeAdminDashboardMetrics(data);
  const adminActivityFeed =
    activeRole === 'admin' ? buildAdminActivityFeed(data, 8) : [];
  const guruScope = resolveGuruScope(profile, activeRole, data);
  const guruScopedData = filterDataForGuruView(data, guruScope, profile.uid);
  const guruMetrics = computeGuruDashboardMetrics(data, profile, activeRole);
  const siswaMetrics = computeSiswaDashboardMetrics(data, profile);

  const avgHafalan =
    data.siswa.length > 0
      ? (
          data.siswa.reduce((acc, s) => acc + s.hafalanJuz, 0) /
          data.siswa.length
        ).toFixed(1)
      : '0.0';

  const siswaPerKelas = (
    activeRole === 'guru' ? guruScopedData.kelas : data.kelas
  ).map((k) => ({
    label: k.nama,
    value: (activeRole === 'guru' ? guruScopedData.siswa : data.siswa).filter(
      (s) => s.kelas === k.nama,
    ).length,
    sublabel: 'siswa',
  }));

  const sarprasKondisi = [
    {
      label: 'Baik',
      value: data.sarpras.filter((s) => s.kondisi === 'Baik').length,
      color: '#EC4899',
    },
    {
      label: 'Perlu Perbaikan',
      value: data.sarpras.filter((s) => s.kondisi === 'Perlu Perbaikan').length,
      color: '#A855F7',
    },
    {
      label: 'Rusak Berat',
      value: data.sarpras.filter((s) => s.kondisi === 'Rusak Berat').length,
      color: '#FBCFE8',
    },
  ];

  const roleHeadline =
    activeRole === 'admin'
      ? 'Pusat Administrasi Terpadu MA Al-Hikmah Terpadu'
      : activeRole === 'guru'
        ? `Dashboard Pendidik · ${profile.displayName}`
        : `Portal Akademik Santri · ${profile.displayName}`;

  const roleSubtitle =
    activeRole === 'admin'
      ? 'Pantau seluruh data siswa, guru, kelas, kurikulum, sarpras, keuangan, pembelajaran, hingga laporan pendidikan secara terintegrasi dari Cloud Firestore.'
      : activeRole === 'guru'
        ? 'Kelola materi pembelajaran, tugas, pengumpulan jawaban, penilaian, kehadiran siswa, serta jadwal mengajar pada kelas yang Anda ampu.'
        : 'Pantau kelas Anda, jadwal pelajaran, materi terbaru, tugas yang perlu dikerjakan, nilai, kehadiran, dan pengumuman resmi madrasah.';

  const jadwalUntukPeran =
    activeRole === 'siswa'
      ? data.jadwal.filter((j) => j.kelas === siswaMetrics.kelasSaya)
      : activeRole === 'guru'
        ? guruScopedData.jadwal
        : data.jadwal;

  const siswaPengumumanTerbaru = data.pengumuman
    .filter(
      (p) =>
        (p.targetKelas === 'Semua Kelas' ||
          p.targetKelas === siswaMetrics.kelasSaya) &&
        (p.targetPeran === 'Semua' || p.targetPeran === 'Siswa'),
    )
    .slice(0, 4);

  const todayIso = getLocalIsoDate();
  const nowTime = getLocalTimeHHMM();
  const dailySummary = computeDailyActivitySummary(data.kegiatanHarian, todayIso);
  const dailyReminderAlerts = computeReminderAlerts(
    data.kegiatanHarian,
    todayIso,
    nowTime,
  );
  const todayDailyActivities = sortKegiatanByDateTime(
    data.kegiatanHarian.filter((k) => k.tanggal === todayIso),
  );
  const todayCompletedCount = todayDailyActivities.filter(
    (k) => k.status === 'Selesai',
  ).length;

  return (
    <div className="space-y-5 sm:space-y-6">
      {firestoreStatus?.checked && !firestoreStatus.connected && (
        <div className="flex flex-col gap-3 rounded-2xl border border-rose-500/40 bg-rose-950/50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3 min-w-0">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-300" />
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-semibold text-white">
                Koneksi Cloud Firestore Bermasalah
              </p>
              <p className="text-xs text-rose-200/90">
                {firestoreStatus.message}
              </p>
              <p className="text-[11px] text-rose-200/75">
                Periksa konfigurasi `projectId`, `apiKey`, dan `firestoreDatabaseId` pada `firebase-applet-config.json` serta status database Firestore di Firebase Console.
              </p>
            </div>
          </div>
          {onRetryConnection && (
            <button
              type="button"
              onClick={() => void onRetryConnection()}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-300/40 bg-rose-500/20 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500/30 whitespace-nowrap shrink-0"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Periksa Koneksi</span>
            </button>
          )}
        </div>
      )}

      {isDatabaseEmpty && (
        <div className="flex flex-col gap-3 rounded-2xl border border-[#EC4899]/40 bg-gradient-to-r from-[#BE185D]/20 to-[#7E22CE]/20 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1">
            <p className="text-sm font-semibold text-white">
              Database Cloud Firestore Masih Kosong
            </p>
            <p className="text-xs text-[#FBCFE8]/85">
              {profile.role === 'admin'
                ? 'Database Firestore baru belum memiliki dokumen. Klik tombol "Isi Data Contoh ke Firestore" untuk memasukkan seluruh 132 data awal MA Al-Hikmah Terpadu sebelumnya (16 siswa, 8 guru, 6 kelas, 8 mapel, 12 jadwal, 7 sarpras, 8 keuangan, 4 laporan, 12 materi, 10 tugas, 9 pengumpulan, 5 nilai, 14 kehadiran, 5 pengumuman, 8 notifikasi) secara atomik.'
                : 'Belum ada data sekolah yang tersimpan di Cloud Firestore. Masuk dengan akun Administrator (delaafadillafauziah@gmail.com) untuk memasukkan data awal ke Firestore.'}
            </p>
          </div>
          {profile.role === 'admin' && onSeedSample && (
            <button
              type="button"
              onClick={onSeedSample}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-4 py-2.5 text-xs font-semibold text-white shadow-md hover:opacity-95 whitespace-nowrap shrink-0"
            >
              <Database className="h-4 w-4" />
              <span>Isi Data Contoh ke Firestore</span>
            </button>
          )}
        </div>
      )}

      {!isDatabaseEmpty && hasDemoData && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EC4899]/25 bg-[#1A1320]/80 px-4 py-2 text-xs text-[#FBCFE8]">
          <span>
            Mode Data Contoh Aktif: sebagian dokumen berlabel{' '}
            <span className="font-semibold text-[#F472B6]">(Contoh)</span> adalah data demonstrasi resmi di Cloud Firestore.
          </span>
          {profile.role === 'admin' && (
            <button
              type="button"
              onClick={() => onNavigate('pengguna')}
              className="font-semibold text-[#F472B6] hover:underline whitespace-nowrap"
            >
              Status Firebase & Hak Akses
            </button>
          )}
        </div>
      )}

      {/* Hero Header */}
      <div className="rounded-2xl border border-[#EC4899]/30 bg-gradient-to-br from-[#1A1022] via-[#12121A] to-[#11101C] p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-1.5">
            <p className="text-xs font-semibold text-[#F472B6]">
              EduManage MPI · Peran Aktif:{' '}
              <span className="uppercase text-[#FBCFE8]">{activeRole}</span>
            </p>
            <h1 className="font-display text-xl font-bold tracking-tight text-white sm:text-2xl">
              {roleHeadline}
            </h1>
            <p className="max-w-2xl text-xs leading-relaxed text-slate-300 sm:text-sm">
              {roleSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {activeRole !== 'siswa' ? (
              <button
                type="button"
                onClick={() => onNavigate('siswa')}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-4 py-2.5 text-xs font-semibold text-white shadow-md shadow-[#BE185D]/20 transition-opacity hover:opacity-95 sm:text-sm whitespace-nowrap"
              >
                <span>Kelola Data Siswa</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('tugas')}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-4 py-2.5 text-xs font-semibold text-white shadow-md shadow-[#BE185D]/20 transition-opacity hover:opacity-95 sm:text-sm whitespace-nowrap"
              >
                <span>Lihat Tugas Saya</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('laporan')}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#EC4899]/40 bg-white/5 px-4 py-2.5 text-xs font-semibold text-[#FDF2F8] transition-colors hover:bg-white/10 sm:text-sm whitespace-nowrap"
            >
              <span>Lihat Laporan</span>
            </button>
          </div>
        </div>
      </div>

      {/* Role-Specific Primary KPIs */}
      {activeRole === 'admin' && (
        <>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
            <button
              type="button"
              onClick={() => onNavigate('siswa')}
              className="min-w-0 rounded-2xl border border-white/10 bg-[#12121A] p-4 text-left transition-colors hover:border-[#EC4899]/50 hover:bg-[#171722] sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#FBCFE8] sm:text-sm">
                  Total Siswa
                </span>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#BE185D]/30 to-[#7E22CE]/30 text-[#F472B6]">
                  <GraduationCap className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-3 font-display text-2xl font-bold text-white tabular-nums sm:text-3xl">
                {loading ? '...' : adminMetrics.totalSiswa}
              </div>
              <p className="mt-1 text-xs text-slate-400 tabular-nums">
                {adminMetrics.siswaAktif} aktif · Rata-rata {avgHafalan} Juz
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('guru')}
              className="min-w-0 rounded-2xl border border-white/10 bg-[#12121A] p-4 text-left transition-colors hover:border-[#A855F7]/50 hover:bg-[#171722] sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#FBCFE8] sm:text-sm">
                  Tenaga Pendidik
                </span>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#7E22CE]/30 to-[#BE185D]/30 text-[#E9D5FF]">
                  <Users className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-3 font-display text-2xl font-bold text-white tabular-nums sm:text-3xl">
                {loading ? '...' : adminMetrics.totalGuru}
              </div>
              <p className="mt-1 text-xs text-slate-400 tabular-nums">
                {adminMetrics.guruAktif} aktif · {adminMetrics.totalMapel} mata pelajaran
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('kelas')}
              className="min-w-0 rounded-2xl border border-white/10 bg-[#12121A] p-4 text-left transition-colors hover:border-[#EC4899]/50 hover:bg-[#171722] sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#FBCFE8] sm:text-sm">
                  Rombongan Kelas
                </span>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#BE185D]/30 to-[#7E22CE]/30 text-[#F472B6]">
                  <Layers className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-3 font-display text-2xl font-bold text-white tabular-nums sm:text-3xl">
                {loading ? '...' : adminMetrics.totalKelas}
              </div>
              <p className="mt-1 text-xs text-slate-400 tabular-nums">
                {adminMetrics.totalJadwal} sesi jadwal mingguan
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('sarpras')}
              className="min-w-0 rounded-2xl border border-white/10 bg-[#12121A] p-4 text-left transition-colors hover:border-[#A855F7]/50 hover:bg-[#171722] sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#FBCFE8] sm:text-sm">
                  Sarana & Fasilitas
                </span>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#7E22CE]/30 to-[#BE185D]/30 text-[#E9D5FF]">
                  <Building2 className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-3 font-display text-2xl font-bold text-white tabular-nums sm:text-3xl">
                {loading ? '...' : adminMetrics.totalSarpras}
              </div>
              <p className="mt-1 text-xs text-slate-400 tabular-nums">
                {adminMetrics.sarprasBaik} kondisi baik ·{' '}
                {data.sarpras.reduce((acc, s) => acc + s.jumlah, 0)} unit
              </p>
            </button>
          </div>

          {/* Admin End-to-End Learning & Reports Overview */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
            <button
              type="button"
              onClick={() => onNavigate('materi')}
              className="rounded-2xl border border-white/10 bg-[#12121A] p-4 text-left transition-colors hover:border-[#EC4899]/40"
            >
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Materi Pembelajaran</span>
                <BookText className="h-3.5 w-3.5 text-[#F472B6]" />
              </div>
              <p className="mt-1.5 font-display text-xl font-bold text-white tabular-nums">
                {adminMetrics.totalMateri} Modul
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Seluruh materi guru
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('tugas')}
              className="rounded-2xl border border-white/10 bg-[#12121A] p-4 text-left transition-colors hover:border-[#EC4899]/40"
            >
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Tugas & Pengumpulan</span>
                <ClipboardList className="h-3.5 w-3.5 text-[#A855F7]" />
              </div>
              <p className="mt-1.5 font-display text-xl font-bold text-[#FBCFE8] tabular-nums">
                {adminMetrics.totalTugas} / {adminMetrics.totalPengumpulan}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                {adminMetrics.pengumpulanMenungguNilai} belum dinilai ·{' '}
                {adminMetrics.pengumpulanTerlambat} terlambat
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('penilaian')}
              className="rounded-2xl border border-white/10 bg-[#12121A] p-4 text-left transition-colors hover:border-[#EC4899]/40"
            >
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Penilaian Siswa</span>
                <Award className="h-3.5 w-3.5 text-[#F472B6]" />
              </div>
              <p className="mt-1.5 font-display text-xl font-bold text-[#F472B6] tabular-nums">
                {adminMetrics.totalPenilaian} Nilai
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                Rata-rata skor: {adminMetrics.rataRataNilai}
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('kehadiran')}
              className="rounded-2xl border border-white/10 bg-[#12121A] p-4 text-left transition-colors hover:border-[#EC4899]/40"
            >
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Kehadiran Siswa</span>
                <CalendarCheck className="h-3.5 w-3.5 text-emerald-400" />
              </div>
              <p className="mt-1.5 font-display text-xl font-bold text-emerald-400 tabular-nums">
                {adminMetrics.persenHadir}% Hadir
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                H:{adminMetrics.hadirCount} I:{adminMetrics.izinCount} S:
                {adminMetrics.sakitCount} A:{adminMetrics.alpaCount}
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('laporan')}
              className="rounded-2xl border border-white/10 bg-[#12121A] p-4 text-left transition-colors hover:border-[#EC4899]/40"
            >
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Laporan Pendidikan</span>
                <FileBarChart2 className="h-3.5 w-3.5 text-[#FBCFE8]" />
              </div>
              <p className="mt-1.5 font-display text-xl font-bold text-white tabular-nums">
                {adminMetrics.laporanTerpublikasi} / {adminMetrics.totalLaporan}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Laporan terpublikasi
              </p>
            </button>
          </div>
        </>
      )}

      {activeRole === 'guru' && (
        <>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
            <button
              type="button"
              onClick={() => onNavigate('siswa')}
              className="min-w-0 rounded-2xl border border-white/10 bg-[#12121A] p-4 text-left transition-colors hover:border-[#EC4899]/50 hover:bg-[#171722] sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#FBCFE8] sm:text-sm">
                  Siswa Kelas Diampu
                </span>
                <GraduationCap className="h-4 w-4 text-[#F472B6]" />
              </div>
              <div className="mt-3 font-display text-2xl font-bold text-white tabular-nums sm:text-3xl">
                {loading ? '...' : guruMetrics.totalSiswaDiampu}
              </div>
              <p className="mt-1 text-xs text-slate-400 tabular-nums">
                {guruMetrics.jumlahKelasDiajar} kelas diajar ·{' '}
                {guruMetrics.jumlahMapelDiampu} mapel
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('kurikulum')}
              className="min-w-0 rounded-2xl border border-white/10 bg-[#12121A] p-4 text-left transition-colors hover:border-[#A855F7]/50 hover:bg-[#171722] sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#FBCFE8] sm:text-sm">
                  Jadwal Mengajar
                </span>
                <BookOpen className="h-4 w-4 text-[#E9D5FF]" />
              </div>
              <div className="mt-3 font-display text-2xl font-bold text-white tabular-nums sm:text-3xl">
                {loading ? '...' : guruMetrics.jumlahJadwalMengajar}
              </div>
              <p className="mt-1 text-xs text-slate-400 tabular-nums">
                {guruMetrics.jumlahMapelDiampu} mata pelajaran diampu
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('materi')}
              className="min-w-0 rounded-2xl border border-white/10 bg-[#12121A] p-4 text-left transition-colors hover:border-[#EC4899]/50 hover:bg-[#171722] sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#FBCFE8] sm:text-sm">
                  Materi Pembelajaran
                </span>
                <BookText className="h-4 w-4 text-[#F472B6]" />
              </div>
              <div className="mt-3 font-display text-2xl font-bold text-white tabular-nums sm:text-3xl">
                {loading ? '...' : guruMetrics.totalMateriDibuat}
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Modul bahan ajar kelas
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('tugas')}
              className="min-w-0 rounded-2xl border border-white/10 bg-[#12121A] p-4 text-left transition-colors hover:border-[#A855F7]/50 hover:bg-[#171722] sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#FBCFE8] sm:text-sm">
                  Tugas Dibuat
                </span>
                <ClipboardList className="h-4 w-4 text-[#A855F7]" />
              </div>
              <div className="mt-3 font-display text-2xl font-bold text-white tabular-nums sm:text-3xl">
                {loading ? '...' : guruMetrics.totalTugasDibuat}
              </div>
              <p className="mt-1 text-xs text-slate-400 tabular-nums">
                {guruMetrics.menungguDinilai} menunggu penilaian
              </p>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
            <button
              type="button"
              onClick={() => onNavigate('pengumpulan')}
              className="min-w-0 rounded-2xl border border-white/10 bg-[#12121A] p-4 text-left transition-colors hover:border-[#EC4899]/50 hover:bg-[#171722]"
            >
              <div className="flex items-center justify-between text-xs font-medium text-[#FBCFE8]">
                <span>Pengumpulan Tugas</span>
                <ClipboardList className="h-4 w-4 text-[#A855F7]" />
              </div>
              <div className="mt-2 font-display text-xl font-bold text-white tabular-nums">
                {guruMetrics.sudahDikumpulkan} Masuk
              </div>
              <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
                {guruMetrics.belumDikumpulkan} belum kumpul ·{' '}
                {guruMetrics.menungguDinilai} menunggu nilai
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('penilaian')}
              className="min-w-0 rounded-2xl border border-white/10 bg-[#12121A] p-4 text-left transition-colors hover:border-[#EC4899]/50 hover:bg-[#171722]"
            >
              <div className="flex items-center justify-between text-xs font-medium text-[#FBCFE8]">
                <span>Penilaian Kelas</span>
                <Award className="h-4 w-4 text-[#F472B6]" />
              </div>
              <div className="mt-2 font-display text-xl font-bold text-white tabular-nums">
                Rata-rata {guruMetrics.rataRataNilai || '-'}
              </div>
              <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
                Dari {guruMetrics.totalPenilaian} hasil penilaian
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('kehadiran')}
              className="min-w-0 rounded-2xl border border-white/10 bg-[#12121A] p-4 text-left transition-colors hover:border-[#EC4899]/50 hover:bg-[#171722]"
            >
              <div className="flex items-center justify-between text-xs font-medium text-[#FBCFE8]">
                <span>Kehadiran Siswa</span>
                <CalendarCheck className="h-4 w-4 text-emerald-400" />
              </div>
              <div className="mt-2 font-display text-xl font-bold text-white tabular-nums">
                {guruMetrics.persenHadir}% Hadir
              </div>
              <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
                {guruMetrics.hadirCount} dari {guruMetrics.totalKehadiran} catatan
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('pengumuman')}
              className="min-w-0 rounded-2xl border border-white/10 bg-[#12121A] p-4 text-left transition-colors hover:border-[#EC4899]/50 hover:bg-[#171722]"
            >
              <div className="flex items-center justify-between text-xs font-medium text-[#FBCFE8]">
                <span>Pengumuman</span>
                <Megaphone className="h-4 w-4 text-[#F472B6]" />
              </div>
              <div className="mt-2 font-display text-xl font-bold text-white tabular-nums">
                {data.pengumuman.length} Info
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                Terbitkan pengumuman kelas
              </p>
            </button>
          </div>
        </>
      )}

      {activeRole === 'siswa' && (
        <>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
            <button
              type="button"
              onClick={() => onNavigate('kelas')}
              className="min-w-0 rounded-2xl border border-white/10 bg-[#12121A] p-4 text-left transition-colors hover:border-[#EC4899]/50 hover:bg-[#171722] sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#FBCFE8] sm:text-sm">
                  Kelas Saya
                </span>
                <Layers className="h-4 w-4 text-[#F472B6]" />
              </div>
              <div className="mt-3 font-display text-xl font-bold text-white sm:text-2xl truncate">
                {siswaMetrics.kelasSaya}
              </div>
              <p className="mt-1 text-xs text-slate-400 truncate">
                Wali: {siswaMetrics.waliKelas} · {siswaMetrics.ruangKelas}
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('kurikulum')}
              className="min-w-0 rounded-2xl border border-white/10 bg-[#12121A] p-4 text-left transition-colors hover:border-[#A855F7]/50 hover:bg-[#171722] sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#FBCFE8] sm:text-sm">
                  Mapel & Jadwal
                </span>
                <BookOpen className="h-4 w-4 text-[#E9D5FF]" />
              </div>
              <div className="mt-3 font-display text-2xl font-bold text-white tabular-nums sm:text-3xl">
                {loading ? '...' : siswaMetrics.jumlahMapel}
              </div>
              <p className="mt-1 text-xs text-slate-400 tabular-nums">
                {siswaMetrics.jumlahJadwal} sesi pelajaran kelas Anda
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('materi')}
              className="min-w-0 rounded-2xl border border-white/10 bg-[#12121A] p-4 text-left transition-colors hover:border-[#EC4899]/50 hover:bg-[#171722] sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#FBCFE8] sm:text-sm">
                  Materi Terbaru
                </span>
                <BookText className="h-4 w-4 text-[#F472B6]" />
              </div>
              <div className="mt-3 font-display text-2xl font-bold text-white tabular-nums sm:text-3xl">
                {loading ? '...' : siswaMetrics.totalMateri}
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Modul untuk {siswaMetrics.kelasSaya}
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('tugas')}
              className="min-w-0 rounded-2xl border border-white/10 bg-[#12121A] p-4 text-left transition-colors hover:border-[#A855F7]/50 hover:bg-[#171722] sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#FBCFE8] sm:text-sm">
                  Tugas Saya
                </span>
                <ClipboardList className="h-4 w-4 text-amber-300" />
              </div>
              <div className="mt-3 font-display text-2xl font-bold text-white tabular-nums sm:text-3xl">
                {loading ? '...' : siswaMetrics.belumDikerjakan} Belum
              </div>
              <p className="mt-1 text-xs text-slate-400 tabular-nums">
                {siswaMetrics.sudahDikumpulkan} dikumpul ·{' '}
                {siswaMetrics.terlambat} terlambat
              </p>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
            <button
              type="button"
              onClick={() => onNavigate('penilaian')}
              className="min-w-0 rounded-2xl border border-white/10 bg-[#12121A] p-4 text-left transition-colors hover:border-[#EC4899]/50 hover:bg-[#171722]"
            >
              <div className="flex items-center justify-between text-xs font-medium text-[#FBCFE8]">
                <span>Nilai Terbaru</span>
                <Award className="h-4 w-4 text-emerald-400" />
              </div>
              <div className="mt-2 font-display text-xl font-bold text-white tabular-nums">
                Rata-rata {siswaMetrics.rataRataNilai || '-'}
              </div>
              <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
                {siswaMetrics.sudahDinilai} tugas sudah dinilai
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('kehadiran')}
              className="min-w-0 rounded-2xl border border-white/10 bg-[#12121A] p-4 text-left transition-colors hover:border-[#EC4899]/50 hover:bg-[#171722]"
            >
              <div className="flex items-center justify-between text-xs font-medium text-[#FBCFE8]">
                <span>Kehadiran Saya</span>
                <CalendarCheck className="h-4 w-4 text-emerald-400" />
              </div>
              <div className="mt-2 font-display text-xl font-bold text-white tabular-nums">
                {siswaMetrics.persenHadir}% Hadir
              </div>
              <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
                H:{siswaMetrics.hadirCount} I:{siswaMetrics.izinCount} S:
                {siswaMetrics.sakitCount} A:{siswaMetrics.alpaCount}
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('pengumuman')}
              className="min-w-0 rounded-2xl border border-white/10 bg-[#12121A] p-4 text-left transition-colors hover:border-[#EC4899]/50 hover:bg-[#171722]"
            >
              <div className="flex items-center justify-between text-xs font-medium text-[#FBCFE8]">
                <span>Pengumuman Terbaru</span>
                <Megaphone className="h-4 w-4 text-[#F472B6]" />
              </div>
              <div className="mt-2 font-display text-xl font-bold text-white tabular-nums">
                {siswaMetrics.totalPengumuman} Info
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                Pengumuman kelas & madrasah
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('notifikasi')}
              className="min-w-0 rounded-2xl border border-white/10 bg-[#12121A] p-4 text-left transition-colors hover:border-[#EC4899]/50 hover:bg-[#171722]"
            >
              <div className="flex items-center justify-between text-xs font-medium text-[#FBCFE8]">
                <span>Notifikasi</span>
                <Bell className="h-4 w-4 text-[#A855F7]" />
              </div>
              <div className="mt-2 font-display text-xl font-bold text-white tabular-nums">
                {
                  data.notifikasi.filter(
                    (n) =>
                      !n.isRead &&
                      (n.audienceKey === `user:${profile.uid}` ||
                        n.audienceKey === 'kelas:Semua Kelas' ||
                        n.audienceKey === `kelas:${siswaMetrics.kelasSaya}`),
                  ).length
                }{' '}
                Belum Dibaca
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                Tenggat tugas & nilai terbaru
              </p>
            </button>
          </div>
        </>
      )}

      {/* Kegiatan Harian & Muhasabah Quick Summary */}
      <div className="rounded-2xl border border-[#EC4899]/25 bg-gradient-to-br from-[#161221] via-[#12121A] to-[#191224] p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#BE185D] to-[#7E22CE] text-white">
                <CalendarClock className="h-4 w-4" />
              </span>
              <h3 className="font-display text-base font-semibold text-white">
                Kegiatan Harian &amp; Muhasabah
              </h3>
              {dailyReminderAlerts.unreadCount > 0 && (
                <span className="rounded-lg border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-200 tabular-nums">
                  {dailyReminderAlerts.unreadCount} pengingat aktif
                </span>
              )}
            </div>
            <p className="text-xs text-[#FBCFE8]/80">
              {dailySummary.todayCount > 0
                ? `${todayCompletedCount} dari ${dailySummary.todayCount} agenda hari ini selesai (${dailySummary.persentaseSelesai}% ketercapaian keseluruhan).`
                : 'Susun jadwal ibadah, akademik, dan muhasabah harian Anda secara terstruktur.'}
            </p>
            <div className="mt-2 h-2 w-full max-w-md overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#EC4899] to-[#A855F7] transition-all"
                style={{width: `${dailySummary.persentaseSelesai}%`}}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-center">
              <div className="font-mono text-sm font-bold text-[#F472B6] tabular-nums">
                {dailySummary.persentaseSelesai}%
              </div>
              <div className="text-[10px] text-slate-400">Capaian</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-center">
              <div className="font-mono text-sm font-bold text-white tabular-nums">
                {dailySummary.todayCount}
              </div>
              <div className="text-[10px] text-slate-400">Hari Ini</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-center">
              <div className="font-mono text-sm font-bold text-[#E9D5FF] tabular-nums">
                {data.evaluasiHarian.length}
              </div>
              <div className="text-[10px] text-slate-400">Muhasabah</div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('kegiatan')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-3.5 py-2.5 text-xs font-semibold text-white shadow-md shadow-[#BE185D]/20 hover:opacity-95 whitespace-nowrap"
            >
              <span>Kelola Kegiatan Harian</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {todayDailyActivities.length > 0 && (
          <div className="mt-4 grid grid-cols-1 gap-2.5 border-t border-white/10 pt-3.5 md:grid-cols-3">
            {todayDailyActivities.slice(0, 3).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate('kegiatan')}
                className="flex items-start justify-between gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-left transition-colors hover:border-[#EC4899]/40 hover:bg-white/[0.06]"
              >
                <div className="min-w-0 space-y-1">
                  <p className="truncate text-xs font-semibold text-white">
                    {item.nama}
                  </p>
                  <p className="flex items-center gap-1.5 text-[11px] text-slate-400 tabular-nums">
                    <Clock className="h-3 w-3 shrink-0 text-[#F472B6]" />
                    <span>
                      {item.waktuMulai}
                      {item.waktuSelesai ? ` - ${item.waktuSelesai}` : ''}
                    </span>
                    <span>·</span>
                    <span className="truncate text-[#FBCFE8]">
                      {item.kategori}
                    </span>
                  </p>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                    item.status === 'Selesai'
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : item.status === 'Sedang dikerjakan'
                        ? 'bg-amber-500/15 text-amber-200'
                        : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {item.status === 'Selesai' && (
                    <CheckCircle2 className="h-3 w-3" />
                  )}
                  {item.status === 'Belum dikerjakan'
                    ? 'Belum'
                    : item.status === 'Sedang dikerjakan'
                      ? 'Berjalan'
                      : 'Selesai'}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {activeRole !== 'siswa' ? (
          <HorizontalBarChart
            title={
              activeRole === 'guru' && guruScope.isExplicitlyScoped
                ? 'Sebaran Siswa Kelas yang Diampu'
                : 'Sebaran Siswa per Kelas'
            }
            subtitle="Dihitung langsung dari data siswa & kelas di Firestore"
            items={siswaPerKelas}
            accentTone="pink"
          />
        ) : (
          <HorizontalBarChart
            title="Beban Kurikulum per Rumpun"
            subtitle="Alokasi jam pelajaran mingguan MA Al-Hikmah Terpadu"
            items={(['PAI & Bahasa Arab', 'Program Khas MPI', 'Ilmu Umum'] as const).map(
              (r) => ({
                label: r,
                value: data.mataPelajaran
                  .filter((m) => m.rumpun === r)
                  .reduce((acc, m) => acc + m.jpPerMinggu, 0),
                sublabel: 'JP',
              }),
            )}
            accentTone="purple"
          />
        )}
        <DonutChartCard
          title="Kondisi Sarana & Prasarana"
          subtitle="Evaluasi kelayakan aset pendidikan Islam"
          segments={sarprasKondisi}
          centerLabel="Jenis Aset"
        />
      </div>

      {/* Bottom Panels */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div
          className={`min-w-0 rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:p-5 ${
            activeRole === 'admin' || activeRole === 'siswa'
              ? 'xl:col-span-2'
              : 'xl:col-span-3'
          }`}
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h3 className="font-display text-base font-semibold text-white">
                {activeRole === 'siswa'
                  ? `Jadwal Pelajaran (${siswaMetrics.kelasSaya})`
                  : activeRole === 'guru'
                    ? 'Jadwal Mengajar Saya'
                    : 'Jadwal Pelajaran Terdekat'}
              </h3>
              <p className="text-xs text-[#FBCFE8]/75">
                Integrasi kurikulum ilmu umum dan kepesantrenan
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('kurikulum')}
              className="text-xs font-semibold text-[#F472B6] hover:text-[#FBCFE8] whitespace-nowrap shrink-0"
            >
              {activeRole === 'admin' ? 'Kelola Jadwal' : 'Lihat Jadwal'}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs font-semibold text-[#FBCFE8]/80">
                  <th className="py-2.5 pr-4">Hari & Waktu</th>
                  <th className="py-2.5 pr-4">Kelas</th>
                  <th className="py-2.5 pr-4">Mata Pelajaran</th>
                  <th className="py-2.5">Ruang</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {jadwalUntukPeran.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-6 text-center text-xs text-slate-400"
                    >
                      Belum ada jadwal pelajaran tersimpan.
                    </td>
                  </tr>
                ) : (
                  jadwalUntukPeran.slice(0, 6).map((item) => (
                    <tr key={item.id} className="hover:bg-white/5">
                      <td className="py-2.5 pr-4 text-xs text-slate-300 whitespace-nowrap">
                        <span className="font-semibold text-white">
                          {item.hari}
                        </span>{' '}
                        <span className="font-mono text-slate-400 tabular-nums">
                          {item.jamWaktu}
                        </span>
                      </td>
                      <td className="py-2.5 pr-4 text-xs font-medium text-[#FBCFE8] whitespace-nowrap">
                        {item.kelas}
                      </td>
                      <td className="py-2.5 pr-4 text-xs text-slate-200">
                        {item.mataPelajaran}
                      </td>
                      <td className="py-2.5 text-xs text-slate-400 whitespace-nowrap">
                        {item.ruang}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {activeRole === 'admin' && (
          <div className="min-w-0 rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-semibold text-white">
                  Ringkasan Keuangan
                </h3>
                <p className="text-xs text-[#FBCFE8]/75">
                  Pemasukan, pengeluaran & saldo kas
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('keuangan')}
                className="text-xs font-semibold text-[#F472B6] hover:text-[#FBCFE8] whitespace-nowrap shrink-0"
              >
                Detail Kas
              </button>
            </div>

            <div className="mb-3 rounded-xl border border-[#EC4899]/25 bg-gradient-to-br from-[#BE185D]/20 to-[#7E22CE]/20 p-4">
              <div className="flex items-center justify-between text-xs font-medium text-[#FBCFE8]">
                <span>Saldo Kas Saat Ini</span>
                <Wallet className="h-4 w-4 text-[#F472B6]" />
              </div>
              <div className="mt-1 font-mono text-lg font-bold text-white tabular-nums break-words">
                {formatRupiah(adminMetrics.saldo)}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 border-t border-white/10 pt-2 text-[11px] tabular-nums">
                <div>
                  <span className="text-slate-400">Masuk: </span>
                  <span className="font-mono text-[#F472B6]">
                    {formatRupiah(adminMetrics.pemasukan)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">Keluar: </span>
                  <span className="font-mono text-slate-200">
                    {formatRupiah(adminMetrics.pengeluaran)}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              {data.keuangan.slice(0, 4).map((trx) => {
                const isIncome = trx.jenis === 'Pemasukan';
                return (
                  <div
                    key={trx.id}
                    className="flex items-start justify-between gap-3 border-b border-white/5 pb-2.5 last:border-b-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-200 truncate">
                        {trx.uraian}
                      </p>
                      <p className="text-[11px] text-slate-400 tabular-nums">
                        {formatTanggalIndo(trx.tanggal)} · {trx.kategori}
                      </p>
                    </div>
                    <span
                      className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${
                        isIncome ? 'text-[#F472B6]' : 'text-slate-300'
                      }`}
                    >
                      {isIncome ? '+' : '-'}
                      {formatRupiah(trx.nominal)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeRole === 'siswa' && (
          <div className="min-w-0 rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-semibold text-white">
                  Pengumuman Terbaru
                </h3>
                <p className="text-xs text-[#FBCFE8]/75">
                  Informasi madrasah & kelas Anda
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('pengumuman')}
                className="text-xs font-semibold text-[#F472B6] hover:text-[#FBCFE8] whitespace-nowrap shrink-0"
              >
                Semua Info
              </button>
            </div>

            {siswaPengumumanTerbaru.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                Belum ada pengumuman terbaru untuk kelas Anda.
              </p>
            ) : (
              <div className="space-y-3">
                {siswaPengumumanTerbaru.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-white/10 bg-white/[0.02] p-3"
                  >
                    <p className="text-xs font-semibold text-white">
                      {p.judul}
                    </p>
                    <p className="mt-1 line-clamp-2 text-[11px] text-slate-300">
                      {p.isi}
                    </p>
                    <p className="mt-1.5 text-[10px] text-slate-400">
                      {formatTanggalIndo(p.tanggal)} · {p.pembuatNama}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {activeRole === 'admin' && (
        <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#BE185D]/30 to-[#7E22CE]/30 text-[#F472B6]">
                <Activity className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h3 className="font-display text-base font-semibold text-white">
                  Aktivitas Terbaru Guru & Siswa
                </h3>
                <p className="text-xs text-[#FBCFE8]/75">
                  Pantauan langsung materi, tugas, pengumpulan, nilai, presensi, dan pengumuman
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('pengguna')}
              className="text-xs font-semibold text-[#F472B6] hover:text-[#FBCFE8] whitespace-nowrap shrink-0"
            >
              Semua Aktivitas Sistem
            </button>
          </div>

          {adminActivityFeed.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              Belum ada aktivitas pembelajaran Guru maupun Siswa di Cloud Firestore.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {adminActivityFeed.map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => onNavigate(act.section)}
                  className="flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-3 text-left transition-colors hover:border-[#EC4899]/40 hover:bg-white/[0.05]"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                      <span className="font-semibold uppercase tracking-wider text-[#F472B6]">
                        {act.kategori}
                      </span>
                      <span className="text-slate-500">•</span>
                      <span className="text-[#E9D5FF] font-medium">
                        {act.peranAktor}: {act.aktor}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-white truncate">
                      {act.judul}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {act.detail}
                    </p>
                  </div>
                  <span className="shrink-0 text-[10px] font-mono text-slate-400 tabular-nums">
                    {act.tanggal.includes('T')
                      ? formatDateTimeIndo(act.tanggal)
                      : formatTanggalIndo(act.tanggal)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
