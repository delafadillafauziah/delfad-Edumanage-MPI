import {
  ArrowRight,
  BarChart3,
  Bell,
  BellOff,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Database,
  Download,
  Edit3,
  FileText,
  History,
  LayoutGrid,
  ListTodo,
  Plus,
  Printer,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import {
  DailyActivityTab,
  EvaluasiHarian,
  KategoriKegiatan,
  KegiatanHarian,
  PrioritasKegiatan,
  SaveResult,
  StatusKegiatan,
  UserProfile,
} from '../types/edu';
import {
  buildCalendarMonthGrid,
  buildDailyActivityCsv,
  buildDailyActivityReportStats,
  buildEvaluationDraftFromDate,
  computeDailyActivitySummary,
  computeReminderAlerts,
  filterKegiatanHarian,
  formatLongDateIndo,
  formatReminderTriggerTime,
  formatShortDateIndo,
  getLocalIsoDate,
  getLocalTimeHHMM,
  getUpcomingKegiatan,
  KATEGORI_KEGIATAN_OPTIONS,
  PRIORITAS_KEGIATAN_OPTIONS,
  sortKegiatanByDateTime,
  STATUS_KEGIATAN_OPTIONS,
} from '../utils/dailyActivityHelpers';
import {ConfirmDialog} from './ConfirmDialog';
import {KegiatanModal} from './KegiatanModal';
import {Modal} from './Modal';

interface KegiatanHarianViewProps {
  kegiatanList: KegiatanHarian[];
  evaluasiList: EvaluasiHarian[];
  profile: UserProfile;
  saving: boolean;
  onAddKegiatan: (
    item: Omit<KegiatanHarian, 'id' | 'ownerUid' | 'ownerNama' | 'ownerRole'>,
  ) => Promise<SaveResult>;
  onUpdateKegiatan: (item: KegiatanHarian) => Promise<SaveResult>;
  onDeleteKegiatan: (id: string) => Promise<SaveResult>;
  onSaveEvaluasi: (
    item: Omit<EvaluasiHarian, 'id' | 'ownerUid' | 'ownerNama' | 'ownerRole'>,
    existingId?: string,
  ) => Promise<SaveResult>;
  onDeleteEvaluasi: (id: string) => Promise<SaveResult>;
  onSeedStarter: () => Promise<SaveResult>;
  onNotify: (res: SaveResult, successMsg: string) => void;
}

const SUB_TABS: Array<{
  id: DailyActivityTab;
  label: string;
  icon: typeof LayoutGrid;
}> = [
  {id: 'ringkasan', label: 'Ringkasan', icon: LayoutGrid},
  {id: 'kegiatan', label: 'Kegiatan', icon: ListTodo},
  {id: 'kalender', label: 'Kalender', icon: CalendarIcon},
  {id: 'pengingat', label: 'Pengingat', icon: Bell},
  {id: 'evaluasi', label: 'Evaluasi', icon: ClipboardCheck},
  {id: 'laporan', label: 'Laporan', icon: BarChart3},
  {id: 'riwayat', label: 'Riwayat', icon: History},
];

function priorityTone(prioritas: PrioritasKegiatan): string {
  if (prioritas === 'Tinggi') {
    return 'border-rose-500/40 bg-rose-500/15 text-rose-200';
  }
  if (prioritas === 'Sedang') {
    return 'border-amber-500/40 bg-amber-500/15 text-amber-200';
  }
  return 'border-sky-500/40 bg-sky-500/15 text-sky-200';
}

function statusTone(status: StatusKegiatan): string {
  if (status === 'Selesai') {
    return 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300';
  }
  if (status === 'Sedang dikerjakan') {
    return 'border-sky-500/40 bg-sky-500/15 text-sky-300';
  }
  return 'border-white/15 bg-white/5 text-slate-300';
}

export function KegiatanHarianView({
  kegiatanList,
  evaluasiList,
  saving,
  onAddKegiatan,
  onUpdateKegiatan,
  onDeleteKegiatan,
  onSaveEvaluasi,
  onDeleteEvaluasi,
  onSeedStarter,
  onNotify,
}: KegiatanHarianViewProps) {
  const todayIso = useMemo(() => getLocalIsoDate(), []);
  const nowTime = useMemo(() => getLocalTimeHHMM(), []);

  const [activeTab, setActiveTab] = useState<DailyActivityTab>('ringkasan');

  // Modal & detail states
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<KegiatanHarian | null>(null);
  const [modalDefaultDate, setModalDefaultDate] = useState(todayIso);
  const [detailItem, setDetailItem] = useState<KegiatanHarian | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<KegiatanHarian | null>(null);
  const [deleteEvalTarget, setDeleteEvalTarget] = useState<EvaluasiHarian | null>(
    null,
  );

  // List filter states
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<'Semua' | StatusKegiatan>(
    'Semua',
  );
  const [filterKategori, setFilterKategori] = useState<
    'Semua' | KategoriKegiatan
  >('Semua');
  const [filterPrioritas, setFilterPrioritas] = useState<
    'Semua' | PrioritasKegiatan
  >('Semua');

  // Calendar states
  const initialDateObj = new Date(`${todayIso}T12:00:00`);
  const [calYear, setCalYear] = useState(initialDateObj.getFullYear());
  const [calMonth, setCalMonth] = useState(initialDateObj.getMonth());
  const [selectedCalDate, setSelectedCalDate] = useState(todayIso);

  // Evaluation (Muhasabah) states
  const [evalDate, setEvalDate] = useState(todayIso);
  const [evalSelesai, setEvalSelesai] = useState('');
  const [evalBelumSelesai, setEvalBelumSelesai] = useState('');
  const [evalKendala, setEvalKendala] = useState('');
  const [evalPerbaikan, setEvalPerbaikan] = useState('');
  const [evalRencana, setEvalRencana] = useState('');
  const [editingEvalId, setEditingEvalId] = useState<string | undefined>(
    undefined,
  );

  // Report & History states
  const [reportPeriod, setReportPeriod] = useState<
    'harian' | 'mingguan' | 'bulanan'
  >('harian');
  const [historyMode, setHistoryMode] = useState<
    'tanggal' | 'mingguan' | 'bulanan'
  >('tanggal');
  const [historyDate, setHistoryDate] = useState(todayIso);
  const [historyStatus, setHistoryStatus] = useState<'Semua' | StatusKegiatan>(
    'Semua',
  );

  const summary = useMemo(
    () => computeDailyActivitySummary(kegiatanList, todayIso),
    [kegiatanList, todayIso],
  );

  const todayActivities = useMemo(
    () =>
      sortKegiatanByDateTime(
        kegiatanList.filter((i) => i.tanggal === todayIso),
        'asc',
      ),
    [kegiatanList, todayIso],
  );

  const upcomingActivities = useMemo(
    () => getUpcomingKegiatan(kegiatanList, todayIso, nowTime, 4),
    [kegiatanList, todayIso, nowTime],
  );

  const reminderState = useMemo(
    () => computeReminderAlerts(kegiatanList, todayIso, nowTime),
    [kegiatanList, todayIso, nowTime],
  );

  const filteredActivities = useMemo(
    () =>
      filterKegiatanHarian(kegiatanList, {
        search: searchTerm,
        status: filterStatus,
        kategori: filterKategori,
        prioritas: filterPrioritas,
      }),
    [kegiatanList, searchTerm, filterStatus, filterKategori, filterPrioritas],
  );

  const calendarCells = useMemo(
    () => buildCalendarMonthGrid(calYear, calMonth, kegiatanList),
    [calYear, calMonth, kegiatanList],
  );

  const selectedDateActivities = useMemo(
    () =>
      sortKegiatanByDateTime(
        kegiatanList.filter((i) => i.tanggal === selectedCalDate),
        'asc',
      ),
    [kegiatanList, selectedCalDate],
  );

  const evalDateActivities = useMemo(
    () =>
      sortKegiatanByDateTime(
        kegiatanList.filter((i) => i.tanggal === evalDate),
        'asc',
      ),
    [kegiatanList, evalDate],
  );

  const evalDraftCounts = useMemo(
    () => buildEvaluationDraftFromDate(kegiatanList, evalDate),
    [kegiatanList, evalDate],
  );

  const reportStats = useMemo(
    () => buildDailyActivityReportStats(kegiatanList, reportPeriod),
    [kegiatanList, reportPeriod],
  );

  const historyItems = useMemo(() => {
    return sortKegiatanByDateTime(
      kegiatanList.filter((item) => {
        if (historyStatus !== 'Semua' && item.status !== historyStatus) {
          return false;
        }
        if (historyMode === 'tanggal') {
          return item.tanggal === historyDate;
        }
        if (historyMode === 'bulanan') {
          return item.tanggal.slice(0, 7) === historyDate.slice(0, 7);
        }
        // mingguan: 7-day window ending or centered on selected week (Mon-Sun)
        const ref = new Date(`${historyDate}T12:00:00`);
        const day = (ref.getDay() + 6) % 7;
        const mon = new Date(ref);
        mon.setDate(ref.getDate() - day);
        const sun = new Date(mon);
        sun.setDate(mon.getDate() + 6);
        const monIso = getLocalIsoDate(mon);
        const sunIso = getLocalIsoDate(sun);
        return item.tanggal >= monIso && item.tanggal <= sunIso;
      }),
      'desc',
    );
  }, [kegiatanList, historyMode, historyDate, historyStatus]);

  const openCreateModal = (dateOverride?: string) => {
    setEditingItem(null);
    setModalDefaultDate(dateOverride || todayIso);
    setIsFormOpen(true);
  };

  const openEditModal = (item: KegiatanHarian) => {
    setEditingItem(item);
    setModalDefaultDate(item.tanggal);
    setIsFormOpen(true);
  };

  const handleQuickStatusChange = async (
    item: KegiatanHarian,
    nextStatus: StatusKegiatan,
  ) => {
    const res = await onUpdateKegiatan({...item, status: nextStatus});
    onNotify(res, `Status "${item.nama}" diubah menjadi ${nextStatus}.`);
  };

  const handleToggleReminder = async (item: KegiatanHarian) => {
    const nextVal = !item.pengingatAktif;
    const res = await onUpdateKegiatan({...item, pengingatAktif: nextVal});
    onNotify(
      res,
      nextVal
        ? `Pengingat untuk "${item.nama}" diaktifkan.`
        : `Pengingat untuk "${item.nama}" dinonaktifkan.`,
    );
  };

  const handleMarkReminderRead = async (item: KegiatanHarian) => {
    const res = await onUpdateKegiatan({...item, pengingatDibaca: true});
    onNotify(res, 'Notifikasi pengingat ditandai sudah dibaca.');
  };

  const handleSaveForm = async (
    payload: Omit<KegiatanHarian, 'id' | 'ownerUid' | 'ownerNama' | 'ownerRole'>,
    existing?: KegiatanHarian,
  ): Promise<SaveResult> => {
    if (existing) {
      return onUpdateKegiatan({...existing, ...payload});
    }
    return onAddKegiatan(payload);
  };

  const handlePullEvalSummary = () => {
    const draft = buildEvaluationDraftFromDate(kegiatanList, evalDate);
    setEvalSelesai(draft.kegiatanSelesai);
    setEvalBelumSelesai(draft.kegiatanBelumSelesai);
  };

  const handleSubmitEvaluasi = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await onSaveEvaluasi(
      {
        tanggal: evalDate,
        kegiatanSelesai: evalSelesai.trim() || '-',
        kegiatanBelumSelesai: evalBelumSelesai.trim() || '-',
        kendala: evalKendala.trim() || '-',
        perbaikan: evalPerbaikan.trim() || '-',
        rencanaBerikutnya: evalRencana.trim() || '-',
      },
      editingEvalId,
    );
    if (res.ok) {
      onNotify(res, 'Catatan evaluasi harian (muhasabah) tersimpan.');
      setEditingEvalId(undefined);
    } else {
      onNotify(res, '');
    }
  };

  const handleLoadEvalToForm = (ev: EvaluasiHarian) => {
    setEvalDate(ev.tanggal);
    setEvalSelesai(ev.kegiatanSelesai);
    setEvalBelumSelesai(ev.kegiatanBelumSelesai);
    setEvalKendala(ev.kendala);
    setEvalPerbaikan(ev.perbaikan);
    setEvalRencana(ev.rencanaBerikutnya);
    setEditingEvalId(ev.id);
  };

  const handleExportExcelCsv = () => {
    const csv = buildDailyActivityCsv(kegiatanList);
    const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `rekap-kegiatan-harian-${todayIso}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    onNotify({ok: true}, 'File Excel (.csv) rekap kegiatan berhasil diunduh.');
  };

  const calendarMonthLabel = new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(calYear, calMonth, 1));

  const sortedEvaluasi = useMemo(
    () =>
      [...evaluasiList].sort((a, b) => b.tanggal.localeCompare(a.tanggal)),
    [evaluasiList],
  );

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Top Module Toolbar & Sub-navigation */}
      <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#12121A] p-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="Menu Kegiatan Harian"
        >
          {SUB_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-all whitespace-nowrap ${
                  active
                    ? 'bg-gradient-to-r from-[#BE185D] to-[#7E22CE] text-white shadow-sm'
                    : 'text-slate-300 hover:bg-white/5 hover:text-[#FBCFE8]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{tab.label}</span>
                {tab.id === 'pengingat' && reminderState.unreadCount > 0 && (
                  <span className="rounded-md bg-[#EC4899] px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                    {reminderState.unreadCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {kegiatanList.length === 0 && (
            <button
              type="button"
              disabled={saving}
              onClick={async () => {
                const res = await onSeedStarter();
                onNotify(
                  res,
                  res.message || 'Contoh kegiatan harian berhasil diisi.',
                );
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EC4899]/40 bg-[#1A1320] px-3 py-2 text-xs font-semibold text-[#FBCFE8] hover:bg-[#BE185D]/20 whitespace-nowrap"
            >
              <Database className="h-3.5 w-3.5 text-[#F472B6]" />
              <span>Isi Contoh Kegiatan</span>
            </button>
          )}
          {activeTab !== 'ringkasan' && (
            <button
              type="button"
              onClick={() => openCreateModal()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-3.5 py-2 text-xs font-semibold text-white shadow-md hover:opacity-95 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah Kegiatan</span>
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: RINGKASAN (DASHBOARD KEGIATAN HARIAN) */}
      {activeTab === 'ringkasan' && (
        <div className="space-y-5">
          {/* Hero Banner */}
          <div className="rounded-2xl border border-[#EC4899]/30 bg-gradient-to-r from-[#1A1025] via-[#171226] to-[#2B102E] p-5 sm:p-6">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-2xl space-y-2">
                <p className="text-xs font-semibold text-[#F472B6]">
                  {formatLongDateIndo(todayIso)}
                </p>
                <h2 className="font-display text-xl font-bold tracking-tight text-white sm:text-2xl">
                  Kelola Kegiatan Harian dengan Terstruktur dan Amanah
                </h2>
                <p className="text-xs leading-relaxed text-slate-300 sm:text-sm">
                  Pantau jadwal hari ini, atur prioritas, dan selesaikan target
                  harian Anda secara disiplin.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <div className="min-w-[220px] rounded-xl border border-white/15 bg-black/30 p-3.5">
                  <div className="flex items-center justify-between gap-4 text-xs">
                    <span className="text-slate-300">
                      Penyelesaian Keseluruhan
                    </span>
                    <span className="font-mono font-bold text-[#FBCFE8] tabular-nums">
                      {summary.persentaseSelesai}%
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#EC4899] to-[#A855F7] transition-all"
                      style={{width: `${summary.persentaseSelesai}%`}}
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-300 tabular-nums">
                    {summary.selesai} dari {summary.total} kegiatan selesai
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openCreateModal()}
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-3 text-xs font-bold text-[#12121A] shadow-md transition-opacity hover:opacity-90 whitespace-nowrap"
                >
                  <Plus className="h-4 w-4 text-[#BE185D]" />
                  <span>Tambah Kegiatan</span>
                </button>
              </div>
            </div>
          </div>

          {/* 4 KPI Cards */}
          <section
            aria-label="Ringkasan Statistik Kegiatan"
            className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4"
          >
            <button
              type="button"
              onClick={() => {
                setFilterStatus('Semua');
                setActiveTab('kegiatan');
              }}
              className="rounded-2xl border border-white/10 bg-[#12121A] p-4 text-left transition-colors hover:border-[#EC4899]/50"
            >
              <div className="flex items-center justify-between text-xs font-medium text-[#FBCFE8]">
                <span>Seluruh Kegiatan</span>
                <ListTodo className="h-4 w-4 text-[#F472B6]" />
              </div>
              <p className="mt-2.5 font-display text-2xl font-bold text-white tabular-nums sm:text-3xl">
                {summary.total}
              </p>
              <p className="mt-1 text-xs text-slate-400">Lihat semua kegiatan</p>
            </button>

            <button
              type="button"
              onClick={() => {
                setFilterStatus('Selesai');
                setActiveTab('kegiatan');
              }}
              className="rounded-2xl border border-white/10 bg-[#12121A] p-4 text-left transition-colors hover:border-emerald-400/50"
            >
              <div className="flex items-center justify-between text-xs font-medium text-emerald-300">
                <span>Kegiatan Selesai</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              </div>
              <p className="mt-2.5 font-display text-2xl font-bold text-emerald-400 tabular-nums sm:text-3xl">
                {summary.selesai}
              </p>
              <p className="mt-1 text-xs text-slate-400 tabular-nums">
                {summary.persentaseSelesai}% tingkat penyelesaian
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setFilterStatus('Sedang dikerjakan');
                setActiveTab('kegiatan');
              }}
              className="rounded-2xl border border-white/10 bg-[#12121A] p-4 text-left transition-colors hover:border-sky-400/50"
            >
              <div className="flex items-center justify-between text-xs font-medium text-sky-300">
                <span>Sedang Dikerjakan</span>
                <Clock className="h-4 w-4 text-sky-400" />
              </div>
              <p className="mt-2.5 font-display text-2xl font-bold text-sky-400 tabular-nums sm:text-3xl">
                {summary.sedangDikerjakan}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Sedang dalam pelaksanaan
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setFilterStatus('Belum dikerjakan');
                setActiveTab('kegiatan');
              }}
              className="rounded-2xl border border-white/10 bg-[#12121A] p-4 text-left transition-colors hover:border-[#A855F7]/50"
            >
              <div className="flex items-center justify-between text-xs font-medium text-[#E9D5FF]">
                <span>Belum Dikerjakan</span>
                <CalendarIcon className="h-4 w-4 text-[#A855F7]" />
              </div>
              <p className="mt-2.5 font-display text-2xl font-bold text-white tabular-nums sm:text-3xl">
                {summary.belumDikerjakan}
              </p>
              <p className="mt-1 text-xs text-slate-400 tabular-nums">
                {summary.totalBelumSelesai} total belum selesai
              </p>
            </button>
          </section>

          {/* Main Grid: Today's List + Upcoming & Reminders */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            {/* Daftar Kegiatan Hari Ini */}
            <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:p-5 xl:col-span-7">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-semibold text-white">
                    Daftar Kegiatan Hari Ini
                  </h3>
                  <p className="text-xs text-slate-400 tabular-nums">
                    {todayActivities.length} kegiatan dijadwalkan hari ini
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFilterStatus('Semua');
                    setActiveTab('kegiatan');
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#F472B6] hover:text-[#FBCFE8]"
                >
                  <span>Lihat Semua</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              {todayActivities.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/15 bg-white/[0.02] p-6 text-center space-y-2">
                  <p className="text-sm text-slate-300">
                    Belum ada kegiatan dijadwalkan untuk hari ini.
                  </p>
                  <button
                    type="button"
                    onClick={() => openCreateModal(todayIso)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-3.5 py-2 text-xs font-semibold text-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Jadwalkan Kegiatan Hari Ini</span>
                  </button>
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {todayActivities.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-col gap-3 rounded-xl border border-white/10 bg-[#171722] p-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <button
                        type="button"
                        onClick={() => setDetailItem(item)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="text-sm font-semibold text-white truncate">
                          {item.nama}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                          <span className="font-mono tabular-nums text-slate-300">
                            {item.waktuMulai}
                            {item.waktuSelesai ? ` – ${item.waktuSelesai}` : ''}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{item.kategori}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${priorityTone(item.prioritas)}`}
                          >
                            Prioritas {item.prioritas}
                          </span>
                          {item.isDemo && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#F472B6]">Contoh</span>
                            </>
                          )}
                        </div>
                      </button>

                      <select
                        aria-label={`Ubah status kegiatan ${item.nama}`}
                        value={item.status}
                        disabled={saving}
                        onChange={(e) =>
                          handleQuickStatusChange(
                            item,
                            e.target.value as StatusKegiatan,
                          )
                        }
                        className="rounded-xl border border-white/15 bg-[#12121A] px-3 py-1.5 text-xs font-medium text-white focus:border-[#EC4899] focus:outline-none shrink-0"
                      >
                        {STATUS_KEGIATAN_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Right column: Upcoming + Reminders */}
            <div className="space-y-5 xl:col-span-5">
              {/* Akan Segera Dilaksanakan */}
              <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:p-5">
                <div className="mb-3.5 flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-semibold text-white">
                      Akan Segera Dilaksanakan
                    </h3>
                    <p className="text-xs text-slate-400">
                      Agenda terdekat yang belum selesai
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('kalender')}
                    className="text-xs font-semibold text-[#F472B6] hover:text-[#FBCFE8] whitespace-nowrap"
                  >
                    Buka Kalender
                  </button>
                </div>

                {upcomingActivities.length === 0 ? (
                  <p className="rounded-xl border border-white/10 bg-white/[0.02] p-4 text-xs text-slate-400">
                    Tidak ada agenda mendatang yang menunggu pelaksanaan.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {upcomingActivities.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => setDetailItem(item)}
                          className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#171722] p-3 text-left transition-colors hover:border-[#EC4899]/40"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-white truncate">
                              {item.nama}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                              {formatShortDateIndo(item.tanggal)} ·{' '}
                              {item.waktuMulai} WIB · {item.kategori}
                            </p>
                          </div>
                          <span className="text-xs font-semibold text-[#F472B6] shrink-0">
                            Detail
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Informasi Pengingat */}
              <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:p-5">
                <div className="mb-3.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Bell className="h-4 w-4 text-[#A855F7]" />
                    <h3 className="font-display text-base font-semibold text-white">
                      Informasi Pengingat
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('pengingat')}
                    className="text-xs font-semibold text-[#F472B6] hover:text-[#FBCFE8] whitespace-nowrap"
                  >
                    Kelola ({reminderState.unreadCount} baru)
                  </button>
                </div>

                <div className="space-y-3">
                  {reminderState.dueNotifications.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-semibold text-[#FBCFE8]">
                        Notifikasi Pengingat
                      </p>
                      {reminderState.dueNotifications.slice(0, 2).map((al) => (
                        <div
                          key={al.kegiatan.id}
                          className="rounded-xl border border-[#EC4899]/25 bg-[#1A1320] p-3 text-xs"
                        >
                          <p className="text-slate-200">
                            Pengingat: &ldquo;{al.kegiatan.nama}&rdquo; dimulai
                            pukul {al.kegiatan.waktuMulai} WIB (
                            {al.kegiatan.pengingatMenit} menit sebelumnya).
                          </p>
                          <p className="mt-1 text-[11px] text-slate-400">
                            {al.triggerLabel}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-slate-300">
                      Jadwal Pengingat Aktif (
                      {reminderState.activeReminders.length})
                    </p>
                    {reminderState.activeReminders.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        Belum ada pengingat aktif untuk kegiatan mendatang.
                      </p>
                    ) : (
                      <ul className="space-y-1.5">
                        {reminderState.activeReminders
                          .slice(0, 3)
                          .map((item) => (
                            <li
                              key={item.id}
                              className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-xs"
                            >
                              <span className="truncate text-slate-200">
                                {item.nama}
                              </span>
                              <span className="font-mono text-[11px] text-[#F472B6] shrink-0 tabular-nums">
                                -{item.pengingatMenit} mnt ({item.waktuMulai})
                              </span>
                            </li>
                          ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom POACE / Muhasabah Discipline Card */}
          <div className="flex flex-col gap-4 rounded-2xl border border-[#EC4899]/25 bg-gradient-to-r from-[#171222] to-[#12121A] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="space-y-1">
              <h3 className="font-display text-sm font-bold text-white sm:text-base">
                Prinsip Pengelolaan Kegiatan &amp; Nilai Kedisiplinan
              </h3>
              <p className="text-xs leading-relaxed text-slate-300">
                Perencanaan · Pengorganisasian · Pelaksanaan · Pengendalian ·
                Evaluasi (Muhasabah) — Amanah, Disiplin, Tanggung Jawab, dan
                Menghargai Waktu.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('evaluasi')}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#EC4899]/40 bg-[#1A1320] px-4 py-2.5 text-xs font-semibold text-[#FBCFE8] hover:bg-[#BE185D]/25 whitespace-nowrap shrink-0"
            >
              <Sparkles className="h-4 w-4 text-[#F472B6]" />
              <span>Isi Evaluasi Harian</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: DAFTAR KEGIATAN LENGKAP */}
      {activeTab === 'kegiatan' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  aria-label="Cari kegiatan harian"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Cari nama atau deskripsi..."
                  className="w-full rounded-xl border border-white/15 bg-[#171722] py-2 pr-3 pl-9 text-xs text-white placeholder:text-slate-500 focus:border-[#EC4899] focus:outline-none"
                />
              </div>

              <select
                aria-label="Filter status kegiatan"
                value={filterStatus}
                onChange={(e) =>
                  setFilterStatus(e.target.value as 'Semua' | StatusKegiatan)
                }
                className="rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-xs text-white focus:border-[#EC4899] focus:outline-none"
              >
                <option value="Semua">Semua Status</option>
                {STATUS_KEGIATAN_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter kategori kegiatan"
                value={filterKategori}
                onChange={(e) =>
                  setFilterKategori(
                    e.target.value as 'Semua' | KategoriKegiatan,
                  )
                }
                className="rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-xs text-white focus:border-[#EC4899] focus:outline-none"
              >
                <option value="Semua">Semua Kategori</option>
                {KATEGORI_KEGIATAN_OPTIONS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter prioritas kegiatan"
                value={filterPrioritas}
                onChange={(e) =>
                  setFilterPrioritas(
                    e.target.value as 'Semua' | PrioritasKegiatan,
                  )
                }
                className="rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-xs text-white focus:border-[#EC4899] focus:outline-none"
              >
                <option value="Semua">Semua Prioritas</option>
                {PRIORITAS_KEGIATAN_OPTIONS.map((p) => (
                  <option key={p} value={p}>
                    Prioritas {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredActivities.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#12121A] p-8 text-center text-sm text-slate-400">
              Tidak ada kegiatan yang sesuai dengan filter pencarian Anda.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredActivities.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setDetailItem(item)}
                        className="text-left font-display text-sm font-semibold text-white hover:text-[#FBCFE8]"
                      >
                        {item.nama}
                      </button>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${priorityTone(item.prioritas)}`}
                      >
                        Prioritas {item.prioritas}
                      </span>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${statusTone(item.status)}`}
                      >
                        {item.status}
                      </span>
                    </div>
                    {item.deskripsi && (
                      <p className="text-xs text-slate-300 line-clamp-2">
                        {item.deskripsi}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                      <span className="font-mono text-slate-300 tabular-nums">
                        {formatShortDateIndo(item.tanggal)} · {item.waktuMulai}
                        {item.waktuSelesai ? ` – ${item.waktuSelesai}` : ''}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.kategori}</span>
                      {item.pengingatAktif && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#F472B6]">
                            Pengingat -{item.pengingatMenit} mnt
                          </span>
                        </>
                      )}
                      {item.isDemo && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-slate-400">Data Contoh</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <select
                      aria-label={`Ubah status ${item.nama}`}
                      value={item.status}
                      disabled={saving}
                      onChange={(e) =>
                        handleQuickStatusChange(
                          item,
                          e.target.value as StatusKegiatan,
                        )
                      }
                      className="rounded-xl border border-white/15 bg-[#171722] px-3 py-1.5 text-xs text-white focus:border-[#EC4899] focus:outline-none"
                    >
                      {STATUS_KEGIATAN_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      aria-label={`Edit ${item.nama}`}
                      onClick={() => openEditModal(item)}
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-300 hover:border-[#EC4899]/50 hover:text-white"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Hapus ${item.nama}`}
                      onClick={() => setDeleteTarget(item)}
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: KALENDER KEGIATAN */}
      {activeTab === 'kalender' && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:p-5 xl:col-span-8">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-semibold text-white">
                  Kalender Kegiatan
                </h3>
                <p className="text-xs text-slate-400">
                  Pilih tanggal untuk melihat jadwal dan membuka detail
                  kegiatan.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Bulan sebelumnya"
                  onClick={() => {
                    if (calMonth === 0) {
                      setCalMonth(11);
                      setCalYear((y) => y - 1);
                    } else {
                      setCalMonth((m) => m - 1);
                    }
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-[#171722] text-slate-200 hover:border-[#EC4899]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="min-w-[130px] text-center text-xs font-semibold capitalize text-white">
                  {calendarMonthLabel}
                </span>
                <button
                  type="button"
                  aria-label="Bulan berikutnya"
                  onClick={() => {
                    if (calMonth === 11) {
                      setCalMonth(0);
                      setCalYear((y) => y + 1);
                    } else {
                      setCalMonth((m) => m + 1);
                    }
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-[#171722] text-slate-200 hover:border-[#EC4899]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const d = new Date(`${todayIso}T12:00:00`);
                    setCalYear(d.getFullYear());
                    setCalMonth(d.getMonth());
                    setSelectedCalDate(todayIso);
                  }}
                  className="rounded-xl border border-[#EC4899]/40 bg-[#1A1320] px-3 py-2 text-xs font-semibold text-[#FBCFE8] hover:bg-[#BE185D]/20"
                >
                  Hari Ini
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-[#FBCFE8] pb-2">
              {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {calendarCells.map((cell) => {
                const isSelected = cell.isoDate === selectedCalDate;
                const isToday = cell.isoDate === todayIso;
                return (
                  <button
                    key={cell.isoDate}
                    type="button"
                    onClick={() => setSelectedCalDate(cell.isoDate)}
                    className={`flex min-h-[68px] flex-col items-start justify-between rounded-xl border p-2 text-left transition-colors ${
                      isSelected
                        ? 'border-[#EC4899] bg-gradient-to-br from-[#BE185D]/25 to-[#7E22CE]/25'
                        : cell.inCurrentMonth
                          ? 'border-white/10 bg-[#171722] hover:border-white/25'
                          : 'border-white/5 bg-[#0D0D14] opacity-45'
                    }`}
                  >
                    <span
                      className={`text-xs font-semibold tabular-nums ${
                        isToday
                          ? 'rounded-md bg-[#EC4899] px-1.5 py-0.5 text-white'
                          : 'text-slate-200'
                      }`}
                    >
                      {cell.dayNumber}
                    </span>
                    {cell.activities.length > 0 && (
                      <span className="mt-1 rounded-md bg-[#7E22CE]/35 px-1.5 py-0.5 text-[10px] font-semibold text-[#FBCFE8] tabular-nums">
                        {cell.activities.length} keg.
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:p-5 xl:col-span-4 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-semibold text-white">
                  Agenda Tanggal Terpilih
                </h3>
                <p className="text-xs text-[#F472B6]">
                  {formatLongDateIndo(selectedCalDate)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openCreateModal(selectedCalDate)}
                className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah</span>
              </button>
            </div>

            {selectedDateActivities.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/15 bg-white/[0.02] p-5 text-center space-y-2">
                <p className="text-xs text-slate-400">
                  Tidak ada kegiatan pada tanggal ini.
                </p>
                <button
                  type="button"
                  onClick={() => openCreateModal(selectedCalDate)}
                  className="text-xs font-semibold text-[#F472B6] hover:underline"
                >
                  Tambah pada Tanggal Terpilih
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {selectedDateActivities.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-white/10 bg-[#171722] p-3.5 space-y-2.5"
                  >
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {item.nama}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                        {item.waktuMulai}
                        {item.waktuSelesai ? ` – ${item.waktuSelesai}` : ''} ·{' '}
                        {item.kategori}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {STATUS_KEGIATAN_OPTIONS.map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleQuickStatusChange(item, st)}
                          className={`rounded-lg px-2 py-1 text-[10px] font-semibold transition-colors ${
                            item.status === st
                              ? 'bg-gradient-to-r from-[#BE185D] to-[#7E22CE] text-white'
                              : 'border border-white/10 bg-[#12121A] text-slate-400 hover:text-white'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setDetailItem(item)}
                      className="text-xs font-semibold text-[#F472B6] hover:underline"
                    >
                      Buka Detail
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: PENGINGAT */}
      {activeTab === 'pengingat' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:p-5 space-y-3">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Notifikasi Pengingat
              </h3>
              <p className="text-xs text-slate-400">
                Pengingat kegiatan yang telah memasuki waktu pemberitahuan.
              </p>
            </div>
            {reminderState.dueNotifications.length === 0 ? (
              <p className="rounded-xl border border-white/10 bg-white/[0.02] p-4 text-xs text-slate-400">
                Belum ada pengingat yang jatuh tempo saat ini.
              </p>
            ) : (
              <div className="space-y-2.5">
                {reminderState.dueNotifications.map((al) => (
                  <div
                    key={al.kegiatan.id}
                    className={`rounded-xl border p-3.5 space-y-2 ${
                      al.isRead
                        ? 'border-white/10 bg-[#171722]'
                        : 'border-[#EC4899]/40 bg-[#1A1320]'
                    }`}
                  >
                    <p className="text-xs leading-relaxed text-white">
                      Pengingat: &ldquo;{al.kegiatan.nama}&rdquo; dijadwalkan
                      pukul {al.kegiatan.waktuMulai} WIB (
                      {al.kegiatan.pengingatMenit} menit sebelumnya).
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="text-slate-400">{al.triggerLabel}</span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setDetailItem(al.kegiatan)}
                          className="font-semibold text-[#F472B6] hover:underline"
                        >
                          Buka Detail Kegiatan
                        </button>
                        {!al.isRead && (
                          <button
                            type="button"
                            onClick={() => handleMarkReminderRead(al.kegiatan)}
                            className="font-semibold text-emerald-300 hover:underline"
                          >
                            Tandai Dibaca
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:p-5 space-y-3">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Jadwal Pengingat Aktif
              </h3>
              <p className="text-xs text-slate-400">
                {reminderState.activeReminders.length} kegiatan menunggu
                pengingat
              </p>
            </div>
            {reminderState.activeReminders.length === 0 ? (
              <p className="rounded-xl border border-white/10 bg-white/[0.02] p-4 text-xs text-slate-400">
                Tidak ada jadwal pengingat aktif.
              </p>
            ) : (
              <div className="space-y-2.5">
                {reminderState.activeReminders.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col gap-2 rounded-xl border border-white/10 bg-[#171722] p-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">
                        {item.nama}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                        {formatShortDateIndo(item.tanggal)} · Mulai{' '}
                        {item.waktuMulai} WIB · Pengingat{' '}
                        {item.pengingatMenit} menit sebelum (
                        {formatReminderTriggerTime(
                          item.waktuMulai,
                          item.pengingatMenit,
                        )}
                        )
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleToggleReminder(item)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-[#EC4899]/40 whitespace-nowrap shrink-0"
                    >
                      <BellOff className="h-3.5 w-3.5 text-[#F472B6]" />
                      <span>Nonaktifkan</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: EVALUASI HARIAN (MUHASABAH) */}
      {activeTab === 'evaluasi' && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <form
            onSubmit={handleSubmitEvaluasi}
            className="rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:p-5 xl:col-span-7 space-y-4"
          >
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Evaluasi Harian (Muhasabah)
              </h3>
              <p className="text-xs text-slate-400">
                Refleksikan capaian, kendala, perbaikan, dan rencana kegiatan
                berikutnya.
              </p>
            </div>

            <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-white/10 bg-[#171722] p-3.5">
              <div>
                <label
                  htmlFor="eval-date"
                  className="mb-1 block text-xs font-semibold text-[#FBCFE8]"
                >
                  Tanggal Evaluasi
                </label>
                <input
                  id="eval-date"
                  type="date"
                  value={evalDate}
                  onChange={(e) => {
                    setEvalDate(e.target.value);
                    setEditingEvalId(undefined);
                  }}
                  className="rounded-xl border border-white/15 bg-[#12121A] px-3 py-2 text-xs text-white focus:border-[#EC4899] focus:outline-none"
                />
                <p className="mt-1.5 text-[11px] text-slate-400 tabular-nums">
                  {formatLongDateIndo(evalDate)} ·{' '}
                  {evalDraftCounts.completedCount} selesai ·{' '}
                  {evalDraftCounts.pendingCount} belum selesai
                </p>
              </div>

              <button
                type="button"
                onClick={handlePullEvalSummary}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#EC4899]/40 bg-[#1A1320] px-3.5 py-2 text-xs font-semibold text-[#FBCFE8] hover:bg-[#BE185D]/25 whitespace-nowrap"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#F472B6]" />
                <span>Ambil Ringkasan Kegiatan</span>
              </button>
            </div>

            {evalDateActivities.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-slate-300">
                  Kegiatan Terkait Tanggal Ini ({evalDateActivities.length})
                </p>
                <div className="flex flex-wrap gap-2">
                  {evalDateActivities.map((act) => (
                    <span
                      key={act.id}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] ${statusTone(act.status)}`}
                    >
                      {act.waktuMulai} · {act.nama} ({act.status})
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="eval-selesai"
                  className="mb-1 block text-xs font-semibold text-[#FBCFE8]"
                >
                  Kegiatan yang Berhasil Diselesaikan
                </label>
                <textarea
                  id="eval-selesai"
                  rows={3}
                  maxLength={1200}
                  value={evalSelesai}
                  onChange={(e) => setEvalSelesai(e.target.value)}
                  placeholder="Tuliskan kegiatan yang tuntas dengan baik..."
                  className="w-full rounded-xl border border-white/15 bg-[#171722] p-3 text-xs text-white placeholder:text-slate-500 focus:border-[#EC4899] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="eval-belum"
                  className="mb-1 block text-xs font-semibold text-[#FBCFE8]"
                >
                  Kegiatan yang Belum Selesai
                </label>
                <textarea
                  id="eval-belum"
                  rows={3}
                  maxLength={1200}
                  value={evalBelumSelesai}
                  onChange={(e) => setEvalBelumSelesai(e.target.value)}
                  placeholder="Tuliskan agenda yang tertunda atau belum selesai..."
                  className="w-full rounded-xl border border-white/15 bg-[#171722] p-3 text-xs text-white placeholder:text-slate-500 focus:border-[#EC4899] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="eval-kendala"
                className="mb-1 block text-xs font-semibold text-[#FBCFE8]"
              >
                Kendala yang Dihadapi
              </label>
              <textarea
                id="eval-kendala"
                rows={2}
                maxLength={1000}
                value={evalKendala}
                onChange={(e) => setEvalKendala(e.target.value)}
                placeholder="Faktor penghambat atau gangguan selama pelaksanaan..."
                className="w-full rounded-xl border border-white/15 bg-[#171722] p-3 text-xs text-white placeholder:text-slate-500 focus:border-[#EC4899] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="eval-perbaikan"
                  className="mb-1 block text-xs font-semibold text-[#FBCFE8]"
                >
                  Hal yang Perlu Diperbaiki
                </label>
                <textarea
                  id="eval-perbaikan"
                  rows={2}
                  maxLength={1000}
                  value={evalPerbaikan}
                  onChange={(e) => setEvalPerbaikan(e.target.value)}
                  placeholder="Langkah perbaikan kedisiplinan atau strategi..."
                  className="w-full rounded-xl border border-white/15 bg-[#171722] p-3 text-xs text-white placeholder:text-slate-500 focus:border-[#EC4899] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="eval-rencana"
                  className="mb-1 block text-xs font-semibold text-[#FBCFE8]"
                >
                  Rencana Kegiatan Berikutnya
                </label>
                <textarea
                  id="eval-rencana"
                  rows={2}
                  maxLength={1000}
                  value={evalRencana}
                  onChange={(e) => setEvalRencana(e.target.value)}
                  placeholder="Prioritas kegiatan untuk hari esok..."
                  className="w-full rounded-xl border border-white/15 bg-[#171722] p-3 text-xs text-white placeholder:text-slate-500 focus:border-[#EC4899] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-5 py-2.5 text-xs font-semibold text-white shadow-md hover:opacity-95 disabled:opacity-50"
              >
                {saving ? 'Menyimpan...' : 'Simpan Evaluasi'}
              </button>
            </div>
          </form>

          {/* Arsip Evaluasi Tersimpan */}
          <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:p-5 xl:col-span-5 space-y-3">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Arsip Evaluasi Tersimpan
              </h3>
              <p className="text-xs text-slate-400 tabular-nums">
                {sortedEvaluasi.length} catatan evaluasi harian
              </p>
            </div>
            {sortedEvaluasi.length === 0 ? (
              <p className="rounded-xl border border-white/10 bg-white/[0.02] p-4 text-xs text-slate-400">
                Belum ada catatan muhasabah yang tersimpan.
              </p>
            ) : (
              <div className="space-y-3 max-h-[620px] overflow-y-auto pr-1">
                {sortedEvaluasi.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-xl border border-white/10 bg-[#171722] p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#FBCFE8]">
                        {formatLongDateIndo(ev.tanggal)}
                        {ev.isDemo ? ' · Contoh' : ''}
                      </p>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleLoadEvalToForm(ev)}
                          className="rounded-lg border border-white/15 px-2 py-1 text-[10px] font-semibold text-slate-200 hover:border-[#EC4899]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          aria-label={`Hapus evaluasi ${ev.tanggal}`}
                          onClick={() => setDeleteEvalTarget(ev)}
                          className="rounded-lg border border-rose-500/30 px-2 py-1 text-[10px] font-semibold text-rose-300 hover:bg-rose-500/20"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-slate-200">
                      <span className="font-semibold text-emerald-300">
                        Selesai:
                      </span>{' '}
                      {ev.kegiatanSelesai}
                    </p>
                    <p className="text-xs text-slate-300">
                      <span className="font-semibold text-amber-300">
                        Kendala:
                      </span>{' '}
                      {ev.kendala}
                    </p>
                    <p className="text-xs text-slate-300">
                      <span className="font-semibold text-[#F472B6]">
                        Rencana:
                      </span>{' '}
                      {ev.rencanaBerikutnya}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: LAPORAN KEGIATAN */}
      {activeTab === 'laporan' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#12121A] p-4">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Laporan Kegiatan
              </h3>
              <p className="text-xs text-slate-400">
                Rekapitulasi otomatis berdasarkan data kegiatan aktual dan
                ekspor ke PDF atau Excel.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/10"
              >
                <Printer className="h-3.5 w-3.5 text-[#F472B6]" />
                <span>Ekspor PDF</span>
              </button>
              <button
                type="button"
                onClick={handleExportExcelCsv}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-3.5 py-2 text-xs font-semibold text-white"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Ekspor Excel</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="rounded-xl border border-white/10 bg-[#12121A] p-3.5">
              <p className="text-[11px] text-slate-400">Seluruh Kegiatan</p>
              <p className="mt-1 font-display text-xl font-bold text-white tabular-nums">
                {summary.total}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#12121A] p-3.5">
              <p className="text-[11px] text-slate-400">Kegiatan Selesai</p>
              <p className="mt-1 font-display text-xl font-bold text-emerald-400 tabular-nums">
                {summary.selesai}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#12121A] p-3.5">
              <p className="text-[11px] text-slate-400">Sedang Dikerjakan</p>
              <p className="mt-1 font-display text-xl font-bold text-sky-400 tabular-nums">
                {summary.sedangDikerjakan}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#12121A] p-3.5">
              <p className="text-[11px] text-slate-400">Belum Dikerjakan</p>
              <p className="mt-1 font-display text-xl font-bold text-white tabular-nums">
                {summary.belumDikerjakan}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#12121A] p-3.5 col-span-2 sm:col-span-1">
              <p className="text-[11px] text-slate-400">Persentase Selesai</p>
              <p className="mt-1 font-display text-xl font-bold text-[#F472B6] tabular-nums">
                {summary.persentaseSelesai}%
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {/* Perkembangan Kegiatan per Tanggal */}
            <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:p-5 space-y-3">
              <div>
                <h4 className="font-display text-sm font-semibold text-white">
                  Grafik Perkembangan Kegiatan
                </h4>
                <p className="text-[11px] text-slate-400">
                  Perbandingan kegiatan terjadwal dan selesai per tanggal
                </p>
              </div>
              <div className="space-y-2.5">
                {reportStats.byDate.length === 0 ? (
                  <p className="text-xs text-slate-400">Belum ada data.</p>
                ) : (
                  reportStats.byDate.slice(-7).map((row) => {
                    const pct =
                      row.total > 0
                        ? Math.round((row.selesai / row.total) * 100)
                        : 0;
                    return (
                      <div key={row.tanggal} className="space-y-1">
                        <div className="flex justify-between text-xs tabular-nums">
                          <span className="font-mono text-slate-300">
                            {row.shortLabel}
                          </span>
                          <span className="text-[#FBCFE8]">
                            {row.selesai}/{row.total} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#EC4899] to-[#7E22CE]"
                            style={{width: `${pct}%`}}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Distribusi per Kategori */}
            <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:p-5 space-y-3">
              <div>
                <h4 className="font-display text-sm font-semibold text-white">
                  Distribusi per Kategori
                </h4>
                <p className="text-[11px] text-slate-400">
                  Capaian selesai pada setiap kategori
                </p>
              </div>
              <div className="space-y-2.5">
                {reportStats.byCategory.map((cat) => (
                  <div key={cat.kategori} className="space-y-1">
                    <div className="flex justify-between text-xs tabular-nums">
                      <span className="text-slate-200">{cat.kategori}</span>
                      <span className="text-slate-300">
                        {cat.selesai}/{cat.total} selesai ({cat.persentase}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-400"
                        style={{width: `${cat.persentase}%`}}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Ringkasan Prioritas */}
            <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:p-5 space-y-3">
              <div>
                <h4 className="font-display text-sm font-semibold text-white">
                  Ringkasan Prioritas
                </h4>
                <p className="text-[11px] text-slate-400">
                  Capaian berdasarkan tingkat prioritas kegiatan
                </p>
              </div>
              <div className="space-y-2.5">
                {reportStats.byPriority.map((pr) => (
                  <div
                    key={pr.prioritas}
                    className="rounded-xl border border-white/10 bg-[#171722] p-3"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-white">
                        Prioritas {pr.prioritas}
                      </span>
                      <span className="font-mono font-bold text-[#F472B6] tabular-nums">
                        {pr.persentase}%
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
                      {pr.selesai} selesai dari {pr.total} kegiatan
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Periodic Summary Table */}
          <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="font-display text-sm font-semibold text-white">
                  Rekapitulasi Periodik
                </h4>
                <p className="text-xs text-slate-400">
                  Pantau tren kedisiplinan berdasarkan periode harian, mingguan,
                  atau bulanan
                </p>
              </div>
              <div className="flex items-center gap-1.5 rounded-xl bg-[#171722] p-1">
                {(
                  [
                    ['harian', 'Rekap Harian'],
                    ['mingguan', 'Rekap Mingguan'],
                    ['bulanan', 'Rekap Bulanan'],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setReportPeriod(mode)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      reportPeriod === mode
                        ? 'bg-gradient-to-r from-[#BE185D] to-[#7E22CE] text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-[#FBCFE8]">
                    <th className="py-2.5 pr-4">Periode</th>
                    <th className="py-2.5 pr-4">Total</th>
                    <th className="py-2.5 pr-4">Selesai</th>
                    <th className="py-2.5 pr-4">Sedang Dikerjakan</th>
                    <th className="py-2.5 pr-4">Belum Dikerjakan</th>
                    <th className="py-2.5">Penyelesaian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {reportStats.periodicRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-6 text-center text-slate-400"
                      >
                        Belum ada data rekapitulasi.
                      </td>
                    </tr>
                  ) : (
                    reportStats.periodicRows.map((row) => (
                      <tr key={row.key} className="hover:bg-white/5">
                        <td className="py-2.5 pr-4 font-medium text-white">
                          {row.label}
                        </td>
                        <td className="py-2.5 pr-4 font-mono tabular-nums text-slate-300">
                          {row.total}
                        </td>
                        <td className="py-2.5 pr-4 font-mono tabular-nums text-emerald-400">
                          {row.selesai}
                        </td>
                        <td className="py-2.5 pr-4 font-mono tabular-nums text-sky-400">
                          {row.sedangDikerjakan}
                        </td>
                        <td className="py-2.5 pr-4 font-mono tabular-nums text-slate-300">
                          {row.belumDikerjakan}
                        </td>
                        <td className="py-2.5 font-mono font-semibold tabular-nums text-[#F472B6]">
                          {row.persentase}%
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: RIWAYAT KEGIATAN */}
      {activeTab === 'riwayat' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4 space-y-3">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Riwayat Kegiatan
              </h3>
              <p className="text-xs text-slate-400">
                Telusuri catatan kegiatan berdasarkan tanggal, mingguan, atau
                bulanan beserta statusnya.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1 rounded-xl bg-[#171722] p-1">
                {(
                  [
                    ['tanggal', 'Per Tanggal'],
                    ['mingguan', 'Mingguan'],
                    ['bulanan', 'Bulanan'],
                  ] as const
                ).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setHistoryMode(m)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      historyMode === m
                        ? 'bg-gradient-to-r from-[#BE185D] to-[#7E22CE] text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <input
                type="date"
                aria-label="Pilih tanggal riwayat"
                value={historyDate}
                onChange={(e) => setHistoryDate(e.target.value)}
                className="rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-xs text-white focus:border-[#EC4899] focus:outline-none"
              />

              <select
                aria-label="Filter status riwayat"
                value={historyStatus}
                onChange={(e) =>
                  setHistoryStatus(e.target.value as 'Semua' | StatusKegiatan)
                }
                className="rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-xs text-white focus:border-[#EC4899] focus:outline-none"
              >
                <option value="Semua">Semua Status</option>
                {STATUS_KEGIATAN_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#FBCFE8]">
                {historyMode === 'tanggal'
                  ? formatLongDateIndo(historyDate)
                  : historyMode === 'bulanan'
                    ? `Bulan ${historyDate.slice(0, 7)}`
                    : `Pekan ${formatShortDateIndo(historyDate)}`}
              </span>
              <span className="text-slate-400 tabular-nums">
                {historyItems.length} catatan
              </span>
            </div>

            {historyItems.length === 0 ? (
              <p className="rounded-xl border border-white/10 bg-white/[0.02] p-5 text-center text-xs text-slate-400">
                Tidak ada catatan kegiatan pada rentang periode ini.
              </p>
            ) : (
              <div className="space-y-2.5">
                {historyItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col gap-2 rounded-xl border border-white/10 bg-[#171722] p-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => setDetailItem(item)}
                        className="text-left text-sm font-semibold text-white hover:text-[#FBCFE8]"
                      >
                        {item.nama}
                      </button>
                      <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                        {formatShortDateIndo(item.tanggal)} · {item.waktuMulai}
                        {item.waktuSelesai ? ` – ${item.waktuSelesai}` : ''} ·{' '}
                        {item.kategori}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${priorityTone(item.prioritas)}`}
                      >
                        Prioritas {item.prioritas}
                      </span>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${statusTone(item.status)}`}
                      >
                        {item.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      <KegiatanModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        editingItem={editingItem}
        defaultDate={modalDefaultDate}
        saving={saving}
        onSave={handleSaveForm}
        onNotify={onNotify}
      />

      {/* Detail Modal */}
      <Modal
        isOpen={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        title={detailItem?.nama || 'Detail Kegiatan'}
        subtitle={
          detailItem
            ? `${formatLongDateIndo(detailItem.tanggal)} · ${detailItem.waktuMulai}${
                detailItem.waktuSelesai ? ` – ${detailItem.waktuSelesai}` : ''
              }`
            : ''
        }
        maxWidth="md"
      >
        {detailItem && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <span className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-slate-200">
                Kategori: {detailItem.kategori}
              </span>
              <span
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${priorityTone(detailItem.prioritas)}`}
              >
                Prioritas {detailItem.prioritas}
              </span>
              <span
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${statusTone(detailItem.status)}`}
              >
                {detailItem.status}
              </span>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#171722] p-3.5 space-y-1">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-[#FBCFE8]">
                <FileText className="h-3.5 w-3.5" />
                <span>Deskripsi Kegiatan</span>
              </p>
              <p className="text-xs leading-relaxed text-slate-200">
                {detailItem.deskripsi || 'Tidak ada catatan deskripsi tambahan.'}
              </p>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#171722] p-3.5 text-xs text-slate-300">
              Pengingat:{' '}
              {detailItem.pengingatAktif
                ? `Aktif (${detailItem.pengingatMenit} menit sebelum · ${formatReminderTriggerTime(
                    detailItem.waktuMulai,
                    detailItem.pengingatMenit,
                  )})`
                : 'Nonaktif'}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={() => {
                  const target = detailItem;
                  setDetailItem(null);
                  openEditModal(target);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/10"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = detailItem;
                  setDetailItem(null);
                  setDeleteTarget(target);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Hapus</span>
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation Dialogs */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          const res = await onDeleteKegiatan(deleteTarget.id);
          onNotify(res, 'Kegiatan harian berhasil dihapus.');
          setDeleteTarget(null);
        }}
        title="Hapus Kegiatan Harian"
        message={`Apakah Anda yakin ingin menghapus kegiatan "${deleteTarget?.nama ?? ''}"?`}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteEvalTarget)}
        onClose={() => setDeleteEvalTarget(null)}
        onConfirm={async () => {
          if (!deleteEvalTarget) return;
          const res = await onDeleteEvaluasi(deleteEvalTarget.id);
          onNotify(res, 'Catatan evaluasi harian berhasil dihapus.');
          setDeleteEvalTarget(null);
        }}
        title="Hapus Evaluasi Harian"
        message={`Apakah Anda yakin ingin menghapus catatan evaluasi tanggal ${deleteEvalTarget?.tanggal ?? ''}?`}
      />
    </div>
  );
}
