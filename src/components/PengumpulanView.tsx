import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileUp,
  Send,
  Users,
} from 'lucide-react';
import React, {useEffect, useMemo, useState} from 'react';
import {
  EduDatabase,
  PengumpulanTugas,
  SaveResult,
  TugasItem,
  UserProfile,
  UserRole,
} from '../types/edu';
import {
  ALLOWED_UPLOAD_EXTENSIONS,
  downloadAttachment,
  filterDataForGuruView,
  formatDateTimeIndo,
  matchesSiswaAccount,
  parseDeadlineTimestamp,
  readUploadFile,
  resolveGuruScope,
} from '../utils/eduHelpers';
import {
  AttachmentPreviewModal,
  PreviewAttachmentTarget,
} from './AttachmentPreviewModal';
import {Modal} from './Modal';

interface PengumpulanViewProps {
  data: EduDatabase;
  profile: UserProfile;
  activeRole: UserRole;
  saving: boolean;
  preselectedTugasId?: string;
  onSubmitTugas: (input: {
    tugas: TugasItem;
    catatan: string;
    namaFile: string;
    tipeFile: string;
    fileData?: string;
    tautanUrl?: string;
  }) => Promise<SaveResult>;
  onReviseTugas: (input: {
    existing: PengumpulanTugas;
    tugas: TugasItem;
    catatan: string;
    namaFile: string;
    tipeFile: string;
    fileData?: string;
    tautanUrl?: string;
  }) => Promise<SaveResult>;
  onSavePenilaian: (input: {
    existingId?: string;
    tugasId: string;
    tugasJudul: string;
    pengumpulanId?: string;
    kelas: string;
    mataPelajaran: string;
    siswaUid: string;
    siswaNama: string;
    siswaNisn: string;
    nilai: number;
    komentar: string;
  }) => Promise<SaveResult>;
  onNotify: (res: SaveResult, successMsg: string) => void;
}

export function PengumpulanView({
  data,
  profile,
  activeRole,
  saving,
  preselectedTugasId,
  onSubmitTugas,
  onReviseTugas,
  onSavePenilaian,
  onNotify,
}: PengumpulanViewProps) {
  const isSiswa = activeRole === 'siswa';
  const siswaKelas = profile.kelasSiswa || 'X Tahfidz';
  const guruScope = useMemo(
    () => resolveGuruScope(profile, activeRole, data),
    [profile, activeRole, data],
  );
  const guruScopedData = useMemo(
    () => filterDataForGuruView(data, guruScope, profile.uid),
    [data, guruScope, profile.uid],
  );

  // Siswa submission state
  const siswaTasks = useMemo(
    () => data.tugas.filter((t) => t.kelas === siswaKelas),
    [data.tugas, siswaKelas],
  );

  const mySubmissions = useMemo(
    () =>
      data.pengumpulanTugas.filter((p) => matchesSiswaAccount(p, profile)),
    [data.pengumpulanTugas, profile],
  );

  const [selectedSubmitTugasId, setSelectedSubmitTugasId] = useState<string>('');
  const [catatan, setCatatan] = useState('');
  const [tautanUrl, setTautanUrl] = useState('');
  const [fileState, setFileState] = useState<{
    namaFile: string;
    tipeFile: string;
    fileData: string;
  }>({namaFile: '', tipeFile: '', fileData: ''});
  const [uploadingFile, setUploadingFile] = useState(false);
  const [submitFormError, setSubmitFormError] = useState('');
  const [isRevisingExisting, setIsRevisingExisting] = useState(false);

  // Guru view state
  const [filterKelas, setFilterKelas] = useState<string>('Semua');
  const [filterGuru, setFilterGuru] = useState<string>('Semua');
  const [filterStatus, setFilterStatus] = useState<string>('Semua');
  const [selectedTugasFilter, setSelectedTugasFilter] = useState<string>(
    preselectedTugasId || 'Semua',
  );
  const [guruTab, setGuruTab] = useState<'sudah' | 'belum'>('sudah');
  const [previewTarget, setPreviewTarget] =
    useState<PreviewAttachmentTarget | null>(null);

  // Inline grading modal for Guru
  const [gradeTarget, setGradeTarget] = useState<PengumpulanTugas | null>(null);
  const [gradeNilai, setGradeNilai] = useState('85');
  const [gradeKomentar, setGradeKomentar] = useState('');
  const [gradeError, setGradeError] = useState('');

  useEffect(() => {
    if (preselectedTugasId) {
      if (isSiswa) {
        setSelectedSubmitTugasId(preselectedTugasId);
      } else {
        setSelectedTugasFilter(preselectedTugasId);
      }
    }
  }, [preselectedTugasId, isSiswa]);

  useEffect(() => {
    if (isSiswa && !selectedSubmitTugasId && siswaTasks.length > 0) {
      const firstPending = siswaTasks.find(
        (t) => !mySubmissions.some((s) => s.tugasId === t.id),
      );
      setSelectedSubmitTugasId(firstPending?.id || siswaTasks[0].id);
    }
  }, [isSiswa, selectedSubmitTugasId, siswaTasks, mySubmissions]);

  const selectedSubmitTugas = useMemo(
    () => siswaTasks.find((t) => t.id === selectedSubmitTugasId),
    [siswaTasks, selectedSubmitTugasId],
  );

  const existingSubmissionForSelected = useMemo(() => {
    if (!selectedSubmitTugas) return undefined;
    return mySubmissions.find((s) => s.tugasId === selectedSubmitTugas.id);
  }, [selectedSubmitTugas, mySubmissions]);

  const isSelectedTaskLate = useMemo(() => {
    if (!selectedSubmitTugas) return false;
    return Date.now() > parseDeadlineTimestamp(selectedSubmitTugas.batasPengumpulan);
  }, [selectedSubmitTugas]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    setSubmitFormError('');
    const result = await readUploadFile(file);
    setUploadingFile(false);
    if (!result.ok) {
      setSubmitFormError(result.error || 'Format atau ukuran file tidak valid.');
      return;
    }
    setFileState({
      namaFile: result.namaFile || '',
      tipeFile: result.tipeFile || '',
      fileData: result.fileData || '',
    });
  };

  const startRevisingSubmission = (sub: PengumpulanTugas) => {
    setSelectedSubmitTugasId(sub.tugasId);
    setCatatan(sub.catatan || '');
    setTautanUrl(sub.tautanUrl || '');
    setFileState({
      namaFile: sub.fileData ? sub.namaFile : '',
      tipeFile: sub.fileData ? sub.tipeFile : '',
      fileData: sub.fileData || '',
    });
    setSubmitFormError('');
    setIsRevisingExisting(true);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitFormError('');
    if (!selectedSubmitTugas) {
      setSubmitFormError('Pilih tugas yang akan dikumpulkan terlebih dahulu.');
      return;
    }
    if (existingSubmissionForSelected && !isRevisingExisting) {
      setSubmitFormError(
        'Tugas ini sudah pernah Anda kumpulkan. Klik "Perbarui Jawaban" jika ingin merevisi sebelum dinilai.',
      );
      return;
    }
    if (existingSubmissionForSelected?.status === 'Sudah Dinilai') {
      setSubmitFormError(
        'Jawaban sudah dinilai oleh guru sehingga tidak dapat diubah lagi.',
      );
      return;
    }
    if (!fileState.fileData && !tautanUrl.trim()) {
      setSubmitFormError(
        'Unggah file jawaban atau masukkan tautan URL jawaban Anda.',
      );
      return;
    }

    const res =
      existingSubmissionForSelected && isRevisingExisting
        ? await onReviseTugas({
            existing: existingSubmissionForSelected,
            tugas: selectedSubmitTugas,
            catatan,
            namaFile: fileState.namaFile,
            tipeFile: fileState.tipeFile,
            fileData: fileState.fileData || undefined,
            tautanUrl: tautanUrl.trim() || undefined,
          })
        : await onSubmitTugas({
            tugas: selectedSubmitTugas,
            catatan,
            namaFile: fileState.namaFile,
            tipeFile: fileState.tipeFile,
            fileData: fileState.fileData || undefined,
            tautanUrl: tautanUrl.trim() || undefined,
          });

    if (res.ok) {
      setCatatan('');
      setTautanUrl('');
      setFileState({namaFile: '', tipeFile: '', fileData: ''});
      setIsRevisingExisting(false);
      onNotify(
        res,
        res.message ||
          `Tugas "${selectedSubmitTugas.judul}" berhasil dikumpulkan.`,
      );
    } else {
      setSubmitFormError(res.error || 'Gagal mengumpulkan tugas.');
      onNotify(res, '');
    }
  };

  // Guru / Admin filtering
  const baseTasks = activeRole === 'guru' ? guruScopedData.tugas : data.tugas;
  const baseSubmissions =
    activeRole === 'guru' ? guruScopedData.pengumpulanTugas : data.pengumpulanTugas;
  const baseSiswa = activeRole === 'guru' ? guruScopedData.siswa : data.siswa;

  const filterKelasOptions = useMemo(() => {
    if (activeRole === 'guru' && guruScope.isExplicitlyScoped) {
      return guruScope.kelasDiampu;
    }
    return data.kelas.map((k) => k.nama);
  }, [activeRole, guruScope, data.kelas]);

  const filterGuruOptions = useMemo(() => {
    const names = new Set<string>();
    data.guru.forEach((g) => names.add(g.nama));
    baseTasks.forEach((t) => {
      if (t.guruNama) names.add(t.guruNama);
    });
    return Array.from(names);
  }, [data.guru, baseTasks]);

  const guruFilteredTasks = useMemo(() => {
    return baseTasks.filter((t) => {
      if (filterKelas !== 'Semua' && t.kelas !== filterKelas) return false;
      if (activeRole === 'admin' && filterGuru !== 'Semua' && t.guruNama !== filterGuru) {
        return false;
      }
      return true;
    });
  }, [baseTasks, filterKelas, activeRole, filterGuru]);

  const guruSubmissions = useMemo(() => {
    const taskGuruMap = new Map(baseTasks.map((t) => [t.id, t.guruNama]));
    return baseSubmissions.filter((p) => {
      if (filterKelas !== 'Semua' && p.kelas !== filterKelas) return false;
      if (selectedTugasFilter !== 'Semua' && p.tugasId !== selectedTugasFilter) {
        return false;
      }
      if (activeRole === 'admin' && filterGuru !== 'Semua') {
        const taskGuru = taskGuruMap.get(p.tugasId);
        if (taskGuru !== filterGuru) return false;
      }
      if (filterStatus !== 'Semua' && p.status !== filterStatus) return false;
      return true;
    });
  }, [
    baseSubmissions,
    baseTasks,
    filterKelas,
    selectedTugasFilter,
    activeRole,
    filterGuru,
    filterStatus,
  ]);

  const missingSubmissions = useMemo(() => {
    const activeStudents = baseSiswa.filter((s) => s.status === 'Aktif');
    const tasksToCheck =
      selectedTugasFilter !== 'Semua'
        ? baseTasks.filter((t) => t.id === selectedTugasFilter)
        : guruFilteredTasks;

    const rows: Array<{
      key: string;
      tugas: TugasItem;
      siswaNama: string;
      siswaNisn: string;
      kelas: string;
    }> = [];

    tasksToCheck.forEach((tugas) => {
      const studentsInClass = activeStudents.filter((s) => s.kelas === tugas.kelas);
      const taskSubs = baseSubmissions.filter((p) => p.tugasId === tugas.id);
      studentsInClass.forEach((st) => {
        const hasSubmitted = taskSubs.some(
          (sub) =>
            sub.siswaUid === st.id ||
            (sub.siswaNisn && sub.siswaNisn === st.nisn) ||
            sub.siswaNama.toLowerCase() === st.nama.toLowerCase(),
        );
        if (!hasSubmitted) {
          rows.push({
            key: `${tugas.id}_${st.id}`,
            tugas,
            siswaNama: st.nama,
            siswaNisn: st.nisn,
            kelas: st.kelas,
          });
        }
      });
    });

    return rows;
  }, [baseSiswa, baseTasks, baseSubmissions, selectedTugasFilter, guruFilteredTasks]);

  const openGradeModal = (sub: PengumpulanTugas) => {
    const existingGrade = data.penilaian.find(
      (n) => n.tugasId === sub.tugasId && n.siswaUid === sub.siswaUid,
    );
    setGradeTarget(sub);
    setGradeNilai(existingGrade ? String(existingGrade.nilai) : '85');
    setGradeKomentar(existingGrade ? existingGrade.komentar : '');
    setGradeError('');
  };

  const handleSaveGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradeTarget) return;
    const numericScore = Number(gradeNilai);
    if (Number.isNaN(numericScore) || numericScore < 0 || numericScore > 100) {
      setGradeError('Nilai harus berupa angka antara 0 sampai 100.');
      return;
    }
    const existingGrade = data.penilaian.find(
      (n) =>
        n.tugasId === gradeTarget.tugasId && n.siswaUid === gradeTarget.siswaUid,
    );
    const res = await onSavePenilaian({
      existingId: existingGrade?.id,
      tugasId: gradeTarget.tugasId,
      tugasJudul: gradeTarget.tugasJudul,
      pengumpulanId: gradeTarget.id,
      kelas: gradeTarget.kelas,
      mataPelajaran: gradeTarget.mataPelajaran,
      siswaUid: gradeTarget.siswaUid,
      siswaNama: gradeTarget.siswaNama,
      siswaNisn: gradeTarget.siswaNisn || '',
      nilai: numericScore,
      komentar: gradeKomentar,
    });
    if (res.ok) {
      setGradeTarget(null);
      onNotify(
        res,
        `Nilai ${numericScore} untuk ${gradeTarget.siswaNama} berhasil disimpan.`,
      );
    } else {
      setGradeError(res.error || 'Gagal menyimpan nilai.');
      onNotify(res, '');
    }
  };

  if (isSiswa) {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="font-display text-xl font-bold text-white sm:text-2xl">
            Pengumpulan Tugas
          </h1>
          <p className="text-xs text-slate-400 sm:text-sm">
            Unggah file jawaban tugas kelas {siswaKelas} dan pantau bukti
            pengumpulan Anda.
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#12121A] p-5">
          <h2 className="font-display text-base font-semibold text-white">
            Formulir Unggah Jawaban Tugas
          </h2>
          <p className="mt-0.5 text-xs text-[#FBCFE8]/75">
            Format didukung: {ALLOWED_UPLOAD_EXTENSIONS.join(', ')} (maks. 450 KB)
            atau tautan URL dokumen.
          </p>

          {siswaTasks.length === 0 ? (
            <p className="mt-4 text-xs text-slate-400">
              Belum ada tugas aktif untuk kelas {siswaKelas}.
            </p>
          ) : (
            <form onSubmit={handleSubmitForm} className="mt-4 space-y-4">
              {submitFormError && (
                <div className="rounded-xl border border-red-500/40 bg-red-950/60 px-4 py-2.5 text-xs font-medium text-red-200">
                  {submitFormError}
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                  Pilih Tugas *
                </label>
                <select
                  value={selectedSubmitTugasId}
                  onChange={(e) => {
                    setSelectedSubmitTugasId(e.target.value);
                    setSubmitFormError('');
                    setIsRevisingExisting(false);
                  }}
                  className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
                >
                  {siswaTasks.map((t) => {
                    const submitted = mySubmissions.some(
                      (s) => s.tugasId === t.id,
                    );
                    return (
                      <option key={t.id} value={t.id}>
                        {t.judul} ({t.mataPelajaran})
                        {submitted ? ' — Sudah Dikumpulkan' : ''}
                      </option>
                    );
                  })}
                </select>
              </div>

              {selectedSubmitTugas && (
                <div className="rounded-xl border border-white/10 bg-black/35 p-3.5 text-xs space-y-1">
                  <p className="font-semibold text-white">
                    {selectedSubmitTugas.judul}
                  </p>
                  <p className="text-slate-300">
                    {selectedSubmitTugas.deskripsi}
                  </p>
                  <p className="font-mono text-[11px] text-[#FBCFE8] tabular-nums">
                    Batas Pengumpulan:{' '}
                    {formatDateTimeIndo(selectedSubmitTugas.batasPengumpulan)}
                  </p>
                </div>
              )}

              {existingSubmissionForSelected && !isRevisingExisting ? (
                <div className="flex flex-col gap-3 rounded-xl border border-emerald-500/35 bg-emerald-950/35 px-4 py-3 text-xs text-emerald-200 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <div>
                      <p className="font-semibold">
                        Tugas ini sudah dikumpulkan (
                        {existingSubmissionForSelected.status})
                      </p>
                      <p className="text-emerald-200/80 tabular-nums">
                        Dikumpulkan pada{' '}
                        {formatDateTimeIndo(
                          existingSubmissionForSelected.waktuPengumpulan,
                        )}{' '}
                        · File: {existingSubmissionForSelected.namaFile}
                      </p>
                    </div>
                  </div>
                  {existingSubmissionForSelected.status !== 'Sudah Dinilai' && (
                    <button
                      type="button"
                      onClick={() =>
                        startRevisingSubmission(existingSubmissionForSelected)
                      }
                      className="rounded-lg border border-emerald-400/40 bg-emerald-900/40 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800/60 whitespace-nowrap shrink-0"
                    >
                      Perbarui Jawaban
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {isRevisingExisting && existingSubmissionForSelected && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EC4899]/40 bg-[#BE185D]/15 px-4 py-2.5 text-xs text-[#FDF2F8]">
                      <span>
                        Mode revisi aktif untuk jawaban yang belum dinilai.
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setIsRevisingExisting(false);
                          setCatatan('');
                          setTautanUrl('');
                          setFileState({namaFile: '', tipeFile: '', fileData: ''});
                        }}
                        className="font-semibold text-[#F472B6] hover:underline"
                      >
                        Batal Revisi
                      </button>
                    </div>
                  )}
                  {isSelectedTaskLate && (
                    <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-950/40 px-4 py-2.5 text-xs text-amber-200">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                      <span>
                        Batas pengumpulan telah terlewat. Jawaban yang dikirim
                        tetap diterima dengan status{' '}
                        <strong>Terlambat</strong>.
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                        Unggah File Jawaban
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#EC4899]/40 bg-[#171722] px-3 py-2.5 text-xs text-slate-300 hover:border-[#EC4899]">
                        <FileUp className="h-4 w-4 shrink-0 text-[#F472B6]" />
                        <span className="truncate">
                          {uploadingFile
                            ? 'Memvalidasi file...'
                            : fileState.namaFile || 'Pilih file jawaban (maks. 450 KB)'}
                        </span>
                        <input
                          type="file"
                          accept={ALLOWED_UPLOAD_EXTENSIONS.join(',')}
                          onChange={handleFileUpload}
                          className="hidden"
                        />
                      </label>
                      {fileState.namaFile && (
                        <button
                          type="button"
                          onClick={() =>
                            setFileState({namaFile: '', tipeFile: '', fileData: ''})
                          }
                          className="mt-1 text-[11px] text-[#F472B6] hover:underline"
                        >
                          Hapus file terpilih
                        </button>
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                        Atau Tautan Jawaban (Google Drive / Docs)
                      </label>
                      <input
                        type="url"
                        value={tautanUrl}
                        onChange={(e) => setTautanUrl(e.target.value)}
                        placeholder="https://drive.google.com/..."
                        className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                      Catatan untuk Guru (Opsional)
                    </label>
                    <textarea
                      rows={2}
                      value={catatan}
                      onChange={(e) => setCatatan(e.target.value)}
                      placeholder="Tambahkan keterangan singkat tentang jawaban Anda..."
                      className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={saving || uploadingFile}
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-5 py-2.5 text-xs font-semibold text-white shadow-md hover:opacity-95 disabled:opacity-50 sm:text-sm whitespace-nowrap"
                    >
                      <Send className="h-4 w-4" />
                      <span>
                        {saving
                          ? 'Mengirim ke Firestore...'
                          : isRevisingExisting
                            ? 'Simpan Revisi Jawaban'
                            : 'Kumpulkan Tugas'}
                      </span>
                    </button>
                  </div>
                </>
              )}
            </form>
          )}
        </div>

        {/* Own Submissions History */}
        <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:p-5">
          <h2 className="mb-3 font-display text-base font-semibold text-white">
            Riwayat Pengumpulan Saya
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-y border-white/10 bg-white/[0.03] text-xs font-semibold text-[#FBCFE8]">
                  <th className="px-3 py-3">Tugas & Mapel</th>
                  <th className="px-3 py-3">Waktu Pengumpulan</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Lampiran</th>
                  <th className="px-3 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {mySubmissions.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-8 text-center text-xs text-slate-400"
                    >
                      Anda belum mengumpulkan tugas apa pun.
                    </td>
                  </tr>
                ) : (
                  mySubmissions.map((sub) => (
                    <tr key={sub.id} className="hover:bg-white/[0.03]">
                      <td className="px-3 py-3">
                        <div className="font-semibold text-white">
                          {sub.tugasJudul}
                        </div>
                        <div className="text-xs text-slate-400">
                          {sub.mataPelajaran}
                        </div>
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-slate-300 tabular-nums whitespace-nowrap">
                        {formatDateTimeIndo(sub.waktuPengumpulan)}
                      </td>
                      <td className="px-3 py-3 text-xs font-semibold whitespace-nowrap">
                        <span
                          className={
                            sub.status === 'Sudah Dinilai'
                              ? 'text-emerald-400'
                              : sub.status === 'Terlambat'
                                ? 'text-rose-400'
                                : 'text-sky-300'
                          }
                        >
                          {sub.status}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-300">
                        {sub.namaFile}
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {sub.fileData && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewTarget({
                                    title: `Jawaban: ${sub.tugasJudul}`,
                                    namaFile: sub.namaFile,
                                    tipeFile: sub.tipeFile,
                                    fileData: sub.fileData,
                                    tautanUrl: sub.tautanUrl,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-[#FBCFE8] hover:bg-white/10"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                <span>Lihat</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  downloadAttachment(
                                    sub.namaFile,
                                    sub.tipeFile,
                                    sub.fileData,
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-[#EC4899]/35 bg-[#1A1320] px-2.5 py-1 text-xs text-white hover:bg-[#BE185D]/25"
                              >
                                <Download className="h-3.5 w-3.5 text-[#F472B6]" />
                                <span>Unduh</span>
                              </button>
                            </>
                          )}
                          {sub.tautanUrl && (
                            <a
                              href={sub.tautanUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-slate-200 hover:bg-white/10"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              <span>Tautan</span>
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <AttachmentPreviewModal
          target={previewTarget}
          onClose={() => setPreviewTarget(null)}
        />
      </div>
    );
  }

  // Guru / Admin view
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-bold text-white sm:text-2xl">
            Pengumpulan Tugas Siswa
          </h1>
          <p className="text-xs text-slate-400 sm:text-sm">
            Periksa jawaban siswa, unduh lampiran, pantau siswa yang belum
            mengumpulkan, dan berikan nilai langsung.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl bg-[#12121A] border border-white/10 p-1 shrink-0">
          <button
            type="button"
            onClick={() => setGuruTab('sudah')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              guruTab === 'sudah'
                ? 'bg-gradient-to-r from-[#BE185D] to-[#7E22CE] text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Sudah Mengumpulkan ({guruSubmissions.length})
          </button>
          <button
            type="button"
            onClick={() => setGuruTab('belum')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              guruTab === 'belum'
                ? 'bg-gradient-to-r from-[#BE185D] to-[#7E22CE] text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Belum Mengumpulkan ({missingSubmissions.length})
          </button>
        </div>
      </div>

      {/* Filters */}
      <div
        className={`grid grid-cols-1 gap-3 rounded-2xl border border-white/10 bg-[#12121A] p-4 ${
          activeRole === 'admin' ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-3'
        }`}
      >
        <div>
          <label className="mb-1 block text-xs font-medium text-[#FBCFE8]">
            Filter Kelas
          </label>
          <select
            value={filterKelas}
            onChange={(e) => {
              setFilterKelas(e.target.value);
              setSelectedTugasFilter('Semua');
            }}
            className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-xs text-white focus:border-[#EC4899] focus:outline-none sm:text-sm"
          >
            <option value="Semua">Semua Kelas</option>
            {filterKelasOptions.map((kName) => (
              <option key={kName} value={kName}>
                {kName}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[#FBCFE8]">
            Filter Tugas
          </label>
          <select
            value={selectedTugasFilter}
            onChange={(e) => setSelectedTugasFilter(e.target.value)}
            className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-xs text-white focus:border-[#EC4899] focus:outline-none sm:text-sm"
          >
            <option value="Semua">Semua Tugas</option>
            {guruFilteredTasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.judul} ({t.kelas})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[#FBCFE8]">
            Filter Status
          </label>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-xs text-white focus:border-[#EC4899] focus:outline-none sm:text-sm"
          >
            <option value="Semua">Semua Status</option>
            <option value="Sudah Dikumpulkan">Sudah Dikumpulkan</option>
            <option value="Terlambat">Terlambat</option>
            <option value="Sudah Dinilai">Sudah Dinilai</option>
          </select>
        </div>

        {activeRole === 'admin' && (
          <div>
            <label className="mb-1 block text-xs font-medium text-[#FBCFE8]">
              Filter Guru Pengampu
            </label>
            <select
              value={filterGuru}
              onChange={(e) => {
                setFilterGuru(e.target.value);
                setSelectedTugasFilter('Semua');
              }}
              className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-xs text-white focus:border-[#EC4899] focus:outline-none sm:text-sm"
            >
              <option value="Semua">Semua Guru</option>
              {filterGuruOptions.map((nama) => (
                <option key={nama} value={nama}>
                  {nama}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {guruTab === 'sudah' ? (
        <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:p-5">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-y border-white/10 bg-white/[0.03] text-xs font-semibold text-[#FBCFE8]">
                  <th className="px-3 py-3">Siswa & Kelas</th>
                  <th className="px-3 py-3">Tugas</th>
                  <th className="px-3 py-3">Waktu Kumpul</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Nilai</th>
                  <th className="px-3 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {guruSubmissions.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-xs text-slate-400"
                    >
                      Belum ada pengumpulan tugas sesuai filter yang dipilih.
                    </td>
                  </tr>
                ) : (
                  guruSubmissions.map((sub) => {
                    const grade = data.penilaian.find(
                      (n) =>
                        n.tugasId === sub.tugasId &&
                        (n.siswaUid === sub.siswaUid ||
                          (sub.siswaNisn && n.siswaNisn === sub.siswaNisn)),
                    );
                    return (
                      <tr key={sub.id} className="hover:bg-white/[0.03]">
                        <td className="px-3 py-3">
                          <div className="font-semibold text-white">
                            {sub.siswaNama}
                            {sub.isDemo && (
                              <span className="ml-2 text-[10px] font-medium text-[#F472B6]">
                                (Contoh)
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-400">
                            {sub.kelas}
                            {sub.siswaNisn ? ` · NISN ${sub.siswaNisn}` : ''}
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="font-medium text-slate-200">
                            {sub.tugasJudul}
                          </div>
                          <div className="text-xs text-slate-400">
                            {sub.mataPelajaran}
                            {sub.catatan ? ` · “${sub.catatan}”` : ''}
                          </div>
                        </td>
                        <td className="px-3 py-3 font-mono text-xs text-slate-300 tabular-nums whitespace-nowrap">
                          {formatDateTimeIndo(sub.waktuPengumpulan)}
                        </td>
                        <td className="px-3 py-3 text-xs font-semibold whitespace-nowrap">
                          <span
                            className={
                              sub.status === 'Sudah Dinilai'
                                ? 'text-emerald-400'
                                : sub.status === 'Terlambat'
                                  ? 'text-rose-400'
                                  : 'text-sky-300'
                            }
                          >
                            {sub.status}
                          </span>
                        </td>
                        <td className="px-3 py-3 font-mono text-xs font-bold tabular-nums whitespace-nowrap">
                          {grade ? (
                            <span className="text-emerald-400">
                              {grade.nilai}
                            </span>
                          ) : (
                            <span className="text-slate-500">-</span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {sub.fileData && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPreviewTarget({
                                      title: `Jawaban ${sub.siswaNama} — ${sub.tugasJudul}`,
                                      namaFile: sub.namaFile,
                                      tipeFile: sub.tipeFile,
                                      fileData: sub.fileData,
                                      tautanUrl: sub.tautanUrl,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-[#FBCFE8] hover:bg-white/10"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  <span>Lihat</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    downloadAttachment(
                                      sub.namaFile,
                                      sub.tipeFile,
                                      sub.fileData,
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-slate-200 hover:bg-white/10"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                  <span>Unduh</span>
                                </button>
                              </>
                            )}
                            {sub.tautanUrl && (
                              <a
                                href={sub.tautanUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-slate-200 hover:bg-white/10"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                                <span>Tautan</span>
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => openGradeModal(sub)}
                              className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-3 py-1 text-xs font-semibold text-white hover:opacity-95"
                            >
                              <Award className="h-3.5 w-3.5" />
                              <span>{grade ? 'Edit Nilai' : 'Beri Nilai'}</span>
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
      ) : (
        <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:p-5">
          <div className="mb-3 flex items-center gap-2 text-xs text-slate-300">
            <Users className="h-4 w-4 text-[#F472B6]" />
            <span>
              Daftar siswa berstatus Aktif pada kelas terkait yang belum tercatat
              mengumpulkan tugas.
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-y border-white/10 bg-white/[0.03] text-xs font-semibold text-[#FBCFE8]">
                  <th className="px-3 py-3">NISN</th>
                  <th className="px-3 py-3">Nama Siswa</th>
                  <th className="px-3 py-3">Kelas</th>
                  <th className="px-3 py-3">Tugas Belum Dikumpulkan</th>
                  <th className="px-3 py-3">Batas Waktu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {missingSubmissions.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-8 text-center text-xs text-slate-400"
                    >
                      Seluruh siswa aktif pada filter ini sudah mengumpulkan tugas.
                    </td>
                  </tr>
                ) : (
                  missingSubmissions.map((row) => (
                    <tr key={row.key} className="hover:bg-white/[0.03]">
                      <td className="px-3 py-3 font-mono text-xs text-slate-400 tabular-nums">
                        {row.siswaNisn}
                      </td>
                      <td className="px-3 py-3 font-semibold text-white">
                        {row.siswaNama}
                      </td>
                      <td className="px-3 py-3 text-xs text-[#FBCFE8]">
                        {row.kelas}
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-200">
                        {row.tugas.judul} ({row.tugas.mataPelajaran})
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-amber-300 tabular-nums whitespace-nowrap">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {formatDateTimeIndo(row.tugas.batasPengumpulan)}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        isOpen={Boolean(gradeTarget)}
        onClose={() => setGradeTarget(null)}
        title="Beri Nilai & Umpan Balik"
        subtitle={
          gradeTarget
            ? `${gradeTarget.siswaNama} · ${gradeTarget.tugasJudul}`
            : ''
        }
        maxWidth="md"
      >
        <form onSubmit={handleSaveGrade} className="space-y-4">
          {gradeError && (
            <div className="rounded-xl border border-red-500/40 bg-red-950/60 px-4 py-2.5 text-xs font-medium text-red-200">
              {gradeError}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
              Nilai Angka (0–100) *
            </label>
            <input
              type="number"
              min={0}
              max={100}
              required
              value={gradeNilai}
              onChange={(e) => setGradeNilai(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 font-mono text-sm text-white focus:border-[#EC4899] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
              Komentar & Umpan Balik Guru
            </label>
            <textarea
              rows={3}
              value={gradeKomentar}
              onChange={(e) => setGradeKomentar(e.target.value)}
              placeholder="Tuliskan apresiasi dan catatan perbaikan untuk siswa..."
              className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-white/10 pt-4">
            <button
              type="button"
              disabled={saving}
              onClick={() => setGradeTarget(null)}
              className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-white/10"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-5 py-2 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan Nilai'}
            </button>
          </div>
        </form>
      </Modal>

      <AttachmentPreviewModal
        target={previewTarget}
        onClose={() => setPreviewTarget(null)}
      />
    </div>
  );
}
