import {
  ArrowRight,
  ClipboardList,
  Clock,
  Download,
  Edit2,
  ExternalLink,
  Eye,
  FileUp,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import {
  EduDatabase,
  NavSection,
  SaveResult,
  StatusTugas,
  TugasItem,
  UserProfile,
  UserRole,
} from '../types/edu';
import {
  ALLOWED_UPLOAD_EXTENSIONS,
  computeTaskStatus,
  downloadAttachment,
  formatDateTimeIndo,
  getDeadlineUrgency,
  readUploadFile,
  resolveGuruScope,
} from '../utils/eduHelpers';
import {formatTanggalIndo} from '../utils/formatters';
import {
  AttachmentPreviewModal,
  PreviewAttachmentTarget,
} from './AttachmentPreviewModal';
import {ConfirmDialog} from './ConfirmDialog';
import {Modal} from './Modal';

interface TugasViewProps {
  data: EduDatabase;
  profile: UserProfile;
  activeRole: UserRole;
  saving: boolean;
  onAdd: (item: Omit<TugasItem, 'id'>) => Promise<SaveResult>;
  onUpdate: (item: TugasItem) => Promise<SaveResult>;
  onDelete: (id: string) => Promise<SaveResult>;
  onNavigateSection: (section: NavSection, contextTugasId?: string) => void;
  onNotify: (res: SaveResult, successMsg: string) => void;
}

const STATUS_TEXT_CLASS: Record<StatusTugas, string> = {
  'Belum Dikerjakan': 'text-amber-300',
  'Sudah Dikumpulkan': 'text-sky-300',
  Terlambat: 'text-rose-400',
  'Sudah Dinilai': 'text-emerald-400',
};

export function TugasView({
  data,
  profile,
  activeRole,
  saving,
  onAdd,
  onUpdate,
  onDelete,
  onNavigateSection,
  onNotify,
}: TugasViewProps) {
  const isSiswa = activeRole === 'siswa';
  const canManage = activeRole === 'guru' || activeRole === 'admin';
  const siswaKelas = profile.kelasSiswa || 'X Tahfidz';
  const guruScope = useMemo(
    () => resolveGuruScope(profile, activeRole, data),
    [profile, activeRole, data],
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [filterKelas, setFilterKelas] = useState('Semua');
  const [filterMapel, setFilterMapel] = useState('Semua');
  const [filterGuru, setFilterGuru] = useState('Semua');
  const [filterStatus, setFilterStatus] = useState<string>('Semua');
  const [previewTarget, setPreviewTarget] =
    useState<PreviewAttachmentTarget | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<TugasItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TugasItem | null>(null);
  const [formError, setFormError] = useState('');
  const [uploadingFile, setUploadingFile] = useState(false);

  const todayIso = new Date().toISOString().slice(0, 10);
  const defaultDeadline = `${todayIso}T23:59`;

  const [form, setForm] = useState({
    judul: '',
    deskripsi: '',
    kelas: guruScope.kelasDiampu[0] || data.kelas[0]?.nama || 'X Tahfidz',
    mataPelajaran:
      guruScope.mapelDiampu[0] ||
      data.mataPelajaran[0]?.nama ||
      "Tahfidz & Tahsin Al-Qur'an",
    tanggalPemberian: todayIso,
    batasPengumpulan: defaultDeadline,
    namaLampiran: '',
    tipeLampiran: '',
    lampiranData: '',
    tautanLampiran: '',
  });

  const siswaTaskRows = useMemo(() => {
    const classTasks = isSiswa
      ? data.tugas.filter((t) => t.kelas === siswaKelas)
      : data.tugas.filter((t) => {
          if (
            activeRole === 'guru' &&
            guruScope.isExplicitlyScoped &&
            t.guruUid !== profile.uid &&
            t.createdBy !== profile.uid &&
            !(guruScope.matchedGuru && t.guruNama === guruScope.matchedGuru.nama) &&
            !guruScope.kelasDiampu.includes(t.kelas)
          ) {
            return false;
          }
          if (filterKelas !== 'Semua' && t.kelas !== filterKelas) {
            return false;
          }
          if (filterMapel !== 'Semua' && t.mataPelajaran !== filterMapel) {
            return false;
          }
          if (activeRole === 'admin' && filterGuru !== 'Semua' && t.guruNama !== filterGuru) {
            return false;
          }
          return true;
        });

    return classTasks
      .map((t) => {
        const submission = data.pengumpulanTugas.find(
          (p) =>
            p.tugasId === t.id &&
            (p.siswaUid === profile.uid ||
              (profile.nisn && p.siswaNisn === profile.nisn)),
        );
        const evaluation = data.penilaian.find(
          (n) =>
            n.tugasId === t.id &&
            (n.siswaUid === profile.uid ||
              (profile.nisn && n.siswaNisn === profile.nisn)),
        );
        const status = computeTaskStatus(t, submission, evaluation);
        const urgency = getDeadlineUrgency(t.batasPengumpulan);
        const totalSubmittedForTask = data.pengumpulanTugas.filter(
          (p) => p.tugasId === t.id,
        ).length;
        const totalStudentsInClass = data.siswa.filter(
          (s) => s.kelas === t.kelas && s.status === 'Aktif',
        ).length;
        return {
          tugas: t,
          submission,
          evaluation,
          status,
          urgency,
          totalSubmittedForTask,
          totalStudentsInClass,
        };
      })
      .filter((row) => {
        if (isSiswa && filterStatus !== 'Semua' && row.status !== filterStatus) {
          return false;
        }
        const q = searchQuery.trim().toLowerCase();
        if (q) {
          return (
            row.tugas.judul.toLowerCase().includes(q) ||
            row.tugas.mataPelajaran.toLowerCase().includes(q) ||
            row.tugas.deskripsi.toLowerCase().includes(q) ||
            row.tugas.guruNama.toLowerCase().includes(q)
          );
        }
        return true;
      });
  }, [
    data.tugas,
    data.pengumpulanTugas,
    data.penilaian,
    data.siswa,
    isSiswa,
    siswaKelas,
    activeRole,
    guruScope,
    filterKelas,
    filterMapel,
    filterGuru,
    filterStatus,
    searchQuery,
    profile.uid,
    profile.nisn,
  ]);

  const filterKelasOptions = useMemo(() => {
    if (activeRole === 'guru' && guruScope.isExplicitlyScoped) {
      return guruScope.kelasDiampu;
    }
    return data.kelas.map((k) => k.nama);
  }, [activeRole, guruScope, data.kelas]);

  const filterMapelOptions = useMemo(() => {
    const names = new Set<string>();
    data.mataPelajaran.forEach((m) => names.add(m.nama));
    data.tugas.forEach((t) => {
      if (t.mataPelajaran) names.add(t.mataPelajaran);
    });
    return Array.from(names);
  }, [data.mataPelajaran, data.tugas]);

  const filterGuruOptions = useMemo(() => {
    const names = new Set<string>();
    data.guru.forEach((g) => names.add(g.nama));
    data.tugas.forEach((t) => {
      if (t.guruNama) names.add(t.guruNama);
    });
    return Array.from(names);
  }, [data.guru, data.tugas]);

  const openAddModal = () => {
    setEditingItem(null);
    setFormError('');
    setForm({
      judul: '',
      deskripsi: '',
      kelas: guruScope.kelasDiampu[0] || data.kelas[0]?.nama || 'X Tahfidz',
      mataPelajaran:
        guruScope.mapelDiampu[0] ||
        data.mataPelajaran[0]?.nama ||
        "Tahfidz & Tahsin Al-Qur'an",
      tanggalPemberian: todayIso,
      batasPengumpulan: defaultDeadline,
      namaLampiran: '',
      tipeLampiran: '',
      lampiranData: '',
      tautanLampiran: '',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (item: TugasItem) => {
    setEditingItem(item);
    setFormError('');
    setForm({
      judul: item.judul,
      deskripsi: item.deskripsi,
      kelas: item.kelas,
      mataPelajaran: item.mataPelajaran,
      tanggalPemberian: item.tanggalPemberian,
      batasPengumpulan: item.batasPengumpulan,
      namaLampiran: item.namaLampiran || '',
      tipeLampiran: item.tipeLampiran || '',
      lampiranData: item.lampiranData || '',
      tautanLampiran: item.tautanLampiran || '',
    });
    setIsModalOpen(true);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    setFormError('');
    const result = await readUploadFile(file);
    setUploadingFile(false);
    if (!result.ok) {
      setFormError(result.error || 'File lampiran gagal dibaca.');
      return;
    }
    setForm((prev) => ({
      ...prev,
      namaLampiran: result.namaFile || '',
      tipeLampiran: result.tipeFile || '',
      lampiranData: result.fileData || '',
    }));
  };

  const formKelasOptions = useMemo(() => {
    const base =
      guruScope.kelasDiampu.length > 0
        ? guruScope.kelasDiampu
        : data.kelas.map((k) => k.nama);
    if (form.kelas && !base.includes(form.kelas)) {
      return [form.kelas, ...base];
    }
    return base;
  }, [guruScope.kelasDiampu, data.kelas, form.kelas]);

  const formMapelOptions = useMemo(() => {
    const base =
      guruScope.mapelDiampu.length > 0
        ? guruScope.mapelDiampu
        : data.mataPelajaran.map((m) => m.nama);
    if (form.mataPelajaran && !base.includes(form.mataPelajaran)) {
      return [form.mataPelajaran, ...base];
    }
    return base;
  }, [guruScope.mapelDiampu, data.mataPelajaran, form.mataPelajaran]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const judul = form.judul.trim();
    const deskripsi = form.deskripsi.trim();
    const kelas = form.kelas.trim();
    const mataPelajaran = form.mataPelajaran.trim();
    const tanggalPemberian = form.tanggalPemberian.trim();
    const batasPengumpulan = form.batasPengumpulan.trim();
    const tautanLampiran = form.tautanLampiran.trim();

    if (judul.length < 2 || judul.length > 140) {
      setFormError('Judul tugas harus 2–140 karakter.');
      return;
    }
    if (deskripsi.length < 3 || deskripsi.length > 1200) {
      setFormError('Deskripsi & instruksi tugas harus 3–1.200 karakter.');
      return;
    }
    if (!kelas || kelas.length > 60 || !mataPelajaran || mataPelajaran.length > 120) {
      setFormError('Kelas tujuan dan mata pelajaran wajib dipilih.');
      return;
    }
    if (tanggalPemberian.length < 8 || tanggalPemberian.length > 20) {
      setFormError('Tanggal pemberian tugas wajib diisi.');
      return;
    }
    if (batasPengumpulan.length < 8 || batasPengumpulan.length > 30) {
      setFormError('Batas waktu pengumpulan wajib ditentukan.');
      return;
    }
    if (batasPengumpulan.slice(0, 10) < tanggalPemberian) {
      setFormError('Tanggal batas pengumpulan tidak boleh lebih awal dari tanggal pemberian.');
      return;
    }
    if (tautanLampiran.length > 500) {
      setFormError('Tautan lampiran maksimal 500 karakter.');
      return;
    }

    const payload: Omit<TugasItem, 'id'> = {
      judul,
      deskripsi,
      kelas,
      mataPelajaran,
      tanggalPemberian,
      batasPengumpulan,
      ...(form.namaLampiran ? {namaLampiran: form.namaLampiran} : {}),
      ...(form.tipeLampiran ? {tipeLampiran: form.tipeLampiran} : {}),
      ...(form.lampiranData ? {lampiranData: form.lampiranData} : {}),
      ...(tautanLampiran ? {tautanLampiran} : {}),
      guruUid: editingItem?.guruUid || profile.uid,
      guruNama: editingItem?.guruNama || profile.displayName,
    };

    const res = editingItem
      ? await onUpdate({
          ...payload,
          id: editingItem.id,
          createdBy: editingItem.createdBy,
        })
      : await onAdd(payload);

    if (res.ok) {
      setIsModalOpen(false);
      onNotify(
        res,
        editingItem
          ? `Tugas "${form.judul}" berhasil diperbarui.`
          : `Tugas "${form.judul}" berhasil dibuat untuk kelas ${form.kelas}.`,
      );
    } else {
      setFormError(res.error || 'Gagal menyimpan tugas.');
      onNotify(res, '');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-bold text-white sm:text-2xl">
            {isSiswa ? 'Tugas Saya' : 'Manajemen Tugas'}
          </h1>
          <p className="text-xs text-slate-400 sm:text-sm">
            {isSiswa
              ? `Daftar tugas kelas ${siswaKelas}, batas pengumpulan, dan status pengerjaan Anda.`
              : 'Buat tugas, tentukan tenggat waktu, unggah lampiran soal, dan pantau progres pengumpulan siswa.'}
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-4 py-2.5 text-xs font-semibold text-white shadow-md hover:opacity-95 sm:text-sm whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Buat Tugas Baru</span>
          </button>
        )}
      </div>

      {/* Filters */}
      <div
        className={`grid grid-cols-1 gap-3 rounded-2xl border border-white/10 bg-[#12121A] p-4 ${
          isSiswa
            ? 'sm:grid-cols-2'
            : activeRole === 'admin'
              ? 'sm:grid-cols-2 lg:grid-cols-4'
              : 'sm:grid-cols-3'
        }`}
      >
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari judul tugas, mapel, atau guru..."
            className="w-full rounded-xl border border-white/15 bg-[#171722] py-2 pl-9 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-[#EC4899] focus:outline-none sm:text-sm"
          />
        </div>

        {isSiswa ? (
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            aria-label="Filter status tugas"
            className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-xs text-white focus:border-[#EC4899] focus:outline-none sm:text-sm"
          >
            <option value="Semua">Semua Status Tugas</option>
            <option value="Belum Dikerjakan">Belum Dikerjakan</option>
            <option value="Sudah Dikumpulkan">Sudah Dikumpulkan</option>
            <option value="Terlambat">Terlambat</option>
            <option value="Sudah Dinilai">Sudah Dinilai</option>
          </select>
        ) : (
          <>
            <select
              value={filterKelas}
              onChange={(e) => setFilterKelas(e.target.value)}
              aria-label="Filter kelas"
              className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-xs text-white focus:border-[#EC4899] focus:outline-none sm:text-sm"
            >
              <option value="Semua">Semua Kelas</option>
              {filterKelasOptions.map((kName) => (
                <option key={kName} value={kName}>
                  {kName}
                </option>
              ))}
            </select>

            <select
              value={filterMapel}
              onChange={(e) => setFilterMapel(e.target.value)}
              aria-label="Filter mata pelajaran"
              className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-xs text-white focus:border-[#EC4899] focus:outline-none sm:text-sm"
            >
              <option value="Semua">Semua Mata Pelajaran</option>
              {filterMapelOptions.map((mp) => (
                <option key={mp} value={mp}>
                  {mp}
                </option>
              ))}
            </select>

            {activeRole === 'admin' && (
              <select
                value={filterGuru}
                onChange={(e) => setFilterGuru(e.target.value)}
                aria-label="Filter guru pembuat tugas"
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-xs text-white focus:border-[#EC4899] focus:outline-none sm:text-sm"
              >
                <option value="Semua">Semua Guru Pengampu</option>
                {filterGuruOptions.map((nama) => (
                  <option key={nama} value={nama}>
                    {nama}
                  </option>
                ))}
              </select>
            )}
          </>
        )}
      </div>

      {/* Tasks List */}
      {siswaTaskRows.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#12121A] px-6 py-12 text-center">
          <ClipboardList className="mx-auto h-9 w-9 text-[#F472B6]/70" />
          <h2 className="mt-3 font-display text-base font-semibold text-white">
            Belum Ada Tugas Terdaftar
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            {isSiswa
              ? `Tidak ada tugas untuk kelas ${siswaKelas} sesuai filter yang dipilih.`
              : 'Klik tombol "Buat Tugas Baru" untuk memberikan tugas kepada siswa.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {siswaTaskRows.map(
            ({
              tugas,
              submission,
              evaluation,
              status,
              urgency,
              totalSubmittedForTask,
              totalStudentsInClass,
            }) => {
              const isOwnTugas =
                profile.role === 'admin' ||
                tugas.createdBy === profile.uid ||
                tugas.guruUid === profile.uid;
              const hasAttachment = Boolean(tugas.lampiranData);
              const hasLink = Boolean(tugas.tautanLampiran);

              return (
                <article
                  key={tugas.id}
                  className="rounded-2xl border border-white/10 bg-[#12121A] p-5 transition-colors hover:border-[#EC4899]/35"
                >
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                        <span className="font-semibold text-[#F472B6]">
                          {tugas.mataPelajaran}
                        </span>
                        <span className="text-slate-600">·</span>
                        <span className="text-[#FBCFE8]">{tugas.kelas}</span>
                        {isSiswa && (
                          <>
                            <span className="text-slate-600">·</span>
                            <span
                              className={`font-semibold ${STATUS_TEXT_CLASS[status]}`}
                            >
                              {status}
                            </span>
                          </>
                        )}
                      </div>

                      <h2 className="font-display text-base font-bold text-white sm:text-lg">
                        {tugas.judul}
                        {tugas.isDemo && (
                          <span className="ml-2 text-[10px] font-medium text-[#F472B6]">
                            (Contoh)
                          </span>
                        )}
                      </h2>
                      <p className="text-xs leading-relaxed text-slate-300">
                        {tugas.deskripsi}
                      </p>
                    </div>

                    <div className="flex flex-col items-start gap-1 text-xs lg:items-end shrink-0">
                      <div className="flex items-center gap-1.5 font-mono text-slate-300 tabular-nums">
                        <Clock className="h-3.5 w-3.5 text-[#F472B6]" />
                        <span>
                          Batas: {formatDateTimeIndo(tugas.batasPengumpulan)}
                        </span>
                      </div>
                      <span
                        className={`text-[11px] font-medium ${
                          urgency.isOverdue
                            ? 'text-rose-400'
                            : urgency.isSoon
                              ? 'text-amber-300'
                              : 'text-slate-400'
                        }`}
                      >
                        {urgency.label}
                      </span>
                      <span className="text-[11px] text-slate-400 tabular-nums">
                        Diberikan {formatTanggalIndo(tugas.tanggalPemberian)} ·{' '}
                        {tugas.guruNama}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {hasAttachment && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewTarget({
                                title: `Lampiran: ${tugas.judul}`,
                                namaFile: tugas.namaLampiran,
                                tipeFile: tugas.tipeLampiran,
                                fileData: tugas.lampiranData,
                                tautanUrl: tugas.tautanLampiran,
                              })
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#FBCFE8] hover:bg-white/10 whitespace-nowrap"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>Lihat Lampiran</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              downloadAttachment(
                                tugas.namaLampiran,
                                tugas.tipeLampiran,
                                tugas.lampiranData,
                              )
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[#EC4899]/35 bg-[#1A1320] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#BE185D]/25 whitespace-nowrap"
                          >
                            <Download className="h-3.5 w-3.5 text-[#F472B6]" />
                            <span>Unduh Soal</span>
                          </button>
                        </>
                      )}
                      {hasLink && (
                        <a
                          href={tugas.tautanLampiran}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap"
                        >
                          <ExternalLink className="h-3.5 w-3.5 text-[#A855F7]" />
                          <span>Tautan Soal</span>
                        </a>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {isSiswa ? (
                        <>
                          {evaluation && (
                            <span className="font-mono text-xs font-semibold text-emerald-400 tabular-nums">
                              Nilai: {evaluation.nilai}/100
                            </span>
                          )}
                          {!submission ? (
                            <button
                              type="button"
                              onClick={() =>
                                onNavigateSection('pengumpulan', tugas.id)
                              }
                              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-95 whitespace-nowrap"
                            >
                              <span>Kumpulkan Jawaban</span>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                onNavigateSection('pengumpulan', tugas.id)
                              }
                              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#FBCFE8] hover:bg-white/10 whitespace-nowrap"
                            >
                              <span>Lihat Bukti Kumpul</span>
                            </button>
                          )}
                        </>
                      ) : (
                        <>
                          <span className="font-mono text-xs text-slate-400 tabular-nums">
                            Terkumpul: {totalSubmittedForTask} /{' '}
                            {totalStudentsInClass || '-'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onNavigateSection('pengumpulan', tugas.id)
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[#EC4899]/35 bg-[#1A1320] px-3 py-1.5 text-xs font-semibold text-[#FBCFE8] hover:bg-[#BE185D]/25 whitespace-nowrap"
                          >
                            <span>Periksa Pengumpulan</span>
                          </button>
                          {canManage && isOwnTugas && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditModal(tugas)}
                                aria-label={`Edit ${tugas.judul}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
                              >
                                <Edit2 className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(tugas)}
                                aria-label={`Hapus ${tugas.judul}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:bg-[#BE185D]/25 hover:text-[#FBCFE8]"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            },
          )}
        </div>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingItem ? 'Edit Tugas' : 'Buat Tugas Baru'}
        subtitle="Tentukan instruksi, kelas tujuan, dan batas waktu pengumpulan"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-red-500/40 bg-red-950/60 px-4 py-2.5 text-xs font-medium text-red-200">
              {formError}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
              Judul Tugas *
            </label>
            <input
              type="text"
              required
              value={form.judul}
              onChange={(e) => setForm({...form, judul: e.target.value})}
              placeholder="Contoh: Analisis Kaidah Nahwu Surah Al-Mulk"
              className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Kelas Tujuan *
              </label>
              <select
                value={form.kelas}
                onChange={(e) => setForm({...form, kelas: e.target.value})}
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              >
                {formKelasOptions.map((kName) => (
                  <option key={kName} value={kName}>
                    {kName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Mata Pelajaran *
              </label>
              <select
                value={form.mataPelajaran}
                onChange={(e) =>
                  setForm({...form, mataPelajaran: e.target.value})
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              >
                {formMapelOptions.map((mName) => (
                  <option key={mName} value={mName}>
                    {mName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Tanggal Pemberian *
              </label>
              <input
                type="date"
                required
                value={form.tanggalPemberian}
                onChange={(e) =>
                  setForm({...form, tanggalPemberian: e.target.value})
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Batas Pengumpulan *
              </label>
              <input
                type="datetime-local"
                required
                value={form.batasPengumpulan}
                onChange={(e) =>
                  setForm({...form, batasPengumpulan: e.target.value})
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
              Deskripsi & Instruksi Tugas *
            </label>
            <textarea
              rows={3}
              required
              value={form.deskripsi}
              onChange={(e) => setForm({...form, deskripsi: e.target.value})}
              placeholder="Tuliskan langkah pengerjaan dan format jawaban yang diharapkan..."
              className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Lampiran Soal (Maks. 450 KB)
              </label>
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#EC4899]/40 bg-[#171722] px-3 py-2.5 text-xs text-slate-300 hover:border-[#EC4899]">
                <FileUp className="h-4 w-4 shrink-0 text-[#F472B6]" />
                <span className="truncate">
                  {uploadingFile
                    ? 'Membaca lampiran...'
                    : form.namaLampiran || 'Pilih file lampiran'}
                </span>
                <input
                  type="file"
                  accept={ALLOWED_UPLOAD_EXTENSIONS.join(',')}
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
              {form.namaLampiran && (
                <button
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      namaLampiran: '',
                      tipeLampiran: '',
                      lampiranData: '',
                    })
                  }
                  className="mt-1 text-[11px] text-[#F472B6] hover:underline"
                >
                  Hapus lampiran terpilih
                </button>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Tautan Lampiran (Opsional)
              </label>
              <input
                type="url"
                value={form.tautanLampiran}
                onChange={(e) =>
                  setForm({...form, tautanLampiran: e.target.value})
                }
                placeholder="https://drive.google.com/..."
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-white/10 pt-4">
            <button
              type="button"
              disabled={saving}
              onClick={() => setIsModalOpen(false)}
              className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-white/10"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || uploadingFile}
              className="rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-5 py-2 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50"
            >
              {saving
                ? 'Menyimpan...'
                : editingItem
                  ? 'Simpan Perubahan'
                  : 'Simpan Tugas'}
            </button>
          </div>
        </form>
      </Modal>

      <AttachmentPreviewModal
        target={previewTarget}
        onClose={() => setPreviewTarget(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          const res = await onDelete(deleteTarget.id);
          onNotify(
            res,
            `Tugas "${deleteTarget.judul}" berhasil dihapus dari Cloud Firestore.`,
          );
        }}
        title="Hapus Tugas"
        message={`Apakah Anda yakin ingin menghapus tugas "${deleteTarget?.judul}"?`}
      />
    </div>
  );
}
