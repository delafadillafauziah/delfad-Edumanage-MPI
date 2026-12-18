import {Award, Download, Edit2, Plus, Trash2} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import {
  EduDatabase,
  PenilaianTugas,
  PengumpulanTugas,
  SaveResult,
  UserProfile,
  UserRole,
} from '../types/edu';
import {
  filterDataForGuruView,
  matchesSiswaAccount,
  resolveGuruScope,
} from '../utils/eduHelpers';
import {downloadCsv, formatTanggalIndo} from '../utils/formatters';
import {ConfirmDialog} from './ConfirmDialog';
import {Modal} from './Modal';

interface PenilaianViewProps {
  data: EduDatabase;
  profile: UserProfile;
  activeRole: UserRole;
  saving: boolean;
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
  onDeletePenilaian: (id: string) => Promise<SaveResult>;
  onNotify: (res: SaveResult, successMsg: string) => void;
}

export function PenilaianView({
  data,
  profile,
  activeRole,
  saving,
  onSavePenilaian,
  onDeletePenilaian,
  onNotify,
}: PenilaianViewProps) {
  const isSiswa = activeRole === 'siswa';
  const canManage = activeRole === 'guru' || activeRole === 'admin';
  const guruScope = useMemo(
    () => resolveGuruScope(profile, activeRole, data),
    [profile, activeRole, data],
  );
  const guruScopedData = useMemo(
    () => filterDataForGuruView(data, guruScope, profile.uid),
    [data, guruScope, profile.uid],
  );

  const [filterKelas, setFilterKelas] = useState('Semua');
  const [filterMapel, setFilterMapel] = useState('Semua');
  const [filterGuru, setFilterGuru] = useState('Semua');
  const [guruTab, setGuruTab] = useState<'riwayat' | 'belum' | 'rekap'>('riwayat');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PenilaianTugas | null>(null);
  const [gradingSubmission, setGradingSubmission] =
    useState<PengumpulanTugas | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PenilaianTugas | null>(null);
  const [formError, setFormError] = useState('');

  const [selectedTugasId, setSelectedTugasId] = useState('');
  const [selectedStudentKey, setSelectedStudentKey] = useState('');
  const [nilaiInput, setNilaiInput] = useState('85');
  const [komentarInput, setKomentarInput] = useState('');

  const scopedTasks = activeRole === 'guru' ? guruScopedData.tugas : data.tugas;
  const scopedSubmissionsBase =
    activeRole === 'guru' ? guruScopedData.pengumpulanTugas : data.pengumpulanTugas;
  const scopedPenilaianBase =
    activeRole === 'guru' ? guruScopedData.penilaian : data.penilaian;

  const filterKelasOptions = useMemo(() => {
    if (activeRole === 'guru' && guruScope.isExplicitlyScoped) {
      return guruScope.kelasDiampu;
    }
    return data.kelas.map((k) => k.nama);
  }, [activeRole, guruScope, data.kelas]);

  const filterMapelOptions = useMemo(() => {
    if (activeRole === 'guru' && guruScope.isExplicitlyScoped) {
      return guruScope.mapelDiampu;
    }
    return data.mataPelajaran.map((m) => m.nama);
  }, [activeRole, guruScope, data.mataPelajaran]);

  const filterGuruOptions = useMemo(() => {
    const names = new Set<string>();
    data.guru.forEach((g) => names.add(g.nama));
    data.penilaian.forEach((n) => {
      if (n.guruNama) names.add(n.guruNama);
    });
    data.tugas.forEach((t) => {
      if (t.guruNama) names.add(t.guruNama);
    });
    return Array.from(names);
  }, [data.guru, data.penilaian, data.tugas]);

  const visiblePenilaian = useMemo(() => {
    const source = isSiswa ? data.penilaian : scopedPenilaianBase;
    return source.filter((n) => {
      if (isSiswa) {
        return matchesSiswaAccount(n, profile);
      }
      if (filterKelas !== 'Semua' && n.kelas !== filterKelas) return false;
      if (filterMapel !== 'Semua' && n.mataPelajaran !== filterMapel) {
        return false;
      }
      if (activeRole === 'admin' && filterGuru !== 'Semua' && n.guruNama !== filterGuru) {
        return false;
      }
      return true;
    });
  }, [
    data.penilaian,
    scopedPenilaianBase,
    isSiswa,
    activeRole,
    profile,
    filterKelas,
    filterMapel,
    filterGuru,
  ]);

  const pendingSubmissions = useMemo(() => {
    if (isSiswa) return [];
    const taskGuruMap = new Map(data.tugas.map((t) => [t.id, t.guruNama]));
    return scopedSubmissionsBase.filter((sub) => {
      const alreadyGraded =
        sub.status === 'Sudah Dinilai' ||
        data.penilaian.some(
          (n) =>
            n.pengumpulanId === sub.id ||
            (n.tugasId === sub.tugasId &&
              (n.siswaUid === sub.siswaUid ||
                (sub.siswaNisn && n.siswaNisn === sub.siswaNisn))),
        );
      if (alreadyGraded) return false;
      if (filterKelas !== 'Semua' && sub.kelas !== filterKelas) return false;
      if (filterMapel !== 'Semua' && sub.mataPelajaran !== filterMapel) return false;
      if (activeRole === 'admin' && filterGuru !== 'Semua') {
        if (taskGuruMap.get(sub.tugasId) !== filterGuru) return false;
      }
      return true;
    });
  }, [
    isSiswa,
    scopedSubmissionsBase,
    data.penilaian,
    data.tugas,
    filterKelas,
    filterMapel,
    activeRole,
    filterGuru,
  ]);

  const siswaAverage = useMemo(() => {
    if (visiblePenilaian.length === 0) return '0.0';
    const sum = visiblePenilaian.reduce((acc, p) => acc + p.nilai, 0);
    return (sum / visiblePenilaian.length).toFixed(1);
  }, [visiblePenilaian]);

  const siswaMax = useMemo(() => {
    if (visiblePenilaian.length === 0) return 0;
    return Math.max(...visiblePenilaian.map((p) => p.nilai));
  }, [visiblePenilaian]);

  const classMapelRecap = useMemo(() => {
    const grouped = new Map<
      string,
      {
        kelas: string;
        mataPelajaran: string;
        count: number;
        sum: number;
        min: number;
        max: number;
      }
    >();
    visiblePenilaian.forEach((n) => {
      const key = `${n.kelas}::${n.mataPelajaran}`;
      const existing = grouped.get(key);
      if (existing) {
        existing.count += 1;
        existing.sum += n.nilai;
        existing.min = Math.min(existing.min, n.nilai);
        existing.max = Math.max(existing.max, n.nilai);
      } else {
        grouped.set(key, {
          kelas: n.kelas,
          mataPelajaran: n.mataPelajaran,
          count: 1,
          sum: n.nilai,
          min: n.nilai,
          max: n.nilai,
        });
      }
    });
    return Array.from(grouped.values());
  }, [visiblePenilaian]);

  const studentCandidatesForTask = useMemo(() => {
    const tugas = data.tugas.find((t) => t.id === selectedTugasId);
    if (!tugas) return [];

    const candidates = new Map<
      string,
      {
        key: string;
        siswaUid: string;
        siswaNama: string;
        siswaNisn: string;
        pengumpulanId?: string;
        label: string;
      }
    >();

    data.pengumpulanTugas
      .filter((p) => p.tugasId === tugas.id)
      .forEach((sub) => {
        candidates.set(sub.siswaUid, {
          key: sub.siswaUid,
          siswaUid: sub.siswaUid,
          siswaNama: sub.siswaNama,
          siswaNisn: sub.siswaNisn || '',
          pengumpulanId: sub.id,
          label: `${sub.siswaNama} (Sudah Mengumpulkan)`,
        });
      });

    data.siswa
      .filter((s) => s.kelas === tugas.kelas)
      .forEach((s) => {
        const uid = s.id;
        const already = Array.from(candidates.values()).some(
          (c) => c.siswaNisn === s.nisn || c.siswaNama === s.nama,
        );
        if (!already) {
          candidates.set(`nisn_${s.nisn}`, {
            key: `nisn_${s.nisn}`,
            siswaUid: `nisn_${s.nisn}`,
            siswaNama: s.nama,
            siswaNisn: s.nisn,
            label: `${s.nama} (NISN ${s.nisn} · ${uid})`,
          });
        }
      });

    return Array.from(candidates.values());
  }, [data.tugas, data.pengumpulanTugas, data.siswa, selectedTugasId]);

  const openAddModal = () => {
    setEditingItem(null);
    setGradingSubmission(null);
    setFormError('');
    const firstTask = scopedTasks[0];
    setSelectedTugasId(firstTask?.id || '');
    setSelectedStudentKey('');
    setNilaiInput('85');
    setKomentarInput('');
    setIsModalOpen(true);
  };

  const openQuickGradeModal = (sub: PengumpulanTugas) => {
    setEditingItem(null);
    setGradingSubmission(sub);
    setFormError('');
    setSelectedTugasId(sub.tugasId);
    setSelectedStudentKey(sub.siswaUid);
    setNilaiInput('85');
    setKomentarInput('');
    setIsModalOpen(true);
  };

  const openEditModal = (item: PenilaianTugas) => {
    setEditingItem(item);
    setGradingSubmission(null);
    setFormError('');
    setSelectedTugasId(item.tugasId);
    setSelectedStudentKey(item.siswaUid);
    setNilaiInput(String(item.nilai));
    setKomentarInput(item.komentar);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numScore = Number(nilaiInput);
    const trimmedKomentar = komentarInput.trim();
    if (Number.isNaN(numScore) || numScore < 0 || numScore > 100) {
      setFormError('Nilai harus berada di rentang 0 sampai 100.');
      return;
    }
    if (trimmedKomentar.length > 600) {
      setFormError('Komentar & umpan balik maksimal 600 karakter.');
      return;
    }

    if (editingItem) {
      const res = await onSavePenilaian({
        existingId: editingItem.id,
        tugasId: editingItem.tugasId,
        tugasJudul: editingItem.tugasJudul,
        pengumpulanId: editingItem.pengumpulanId,
        kelas: editingItem.kelas,
        mataPelajaran: editingItem.mataPelajaran,
        siswaUid: editingItem.siswaUid,
        siswaNama: editingItem.siswaNama,
        siswaNisn: editingItem.siswaNisn,
        nilai: numScore,
        komentar: trimmedKomentar,
      });
      if (res.ok) {
        setIsModalOpen(false);
        onNotify(res, `Nilai ${editingItem.siswaNama} berhasil diperbarui.`);
      } else {
        setFormError(res.error || 'Gagal memperbarui nilai.');
        onNotify(res, '');
      }
      return;
    }

    if (gradingSubmission) {
      const res = await onSavePenilaian({
        tugasId: gradingSubmission.tugasId,
        tugasJudul: gradingSubmission.tugasJudul,
        pengumpulanId: gradingSubmission.id,
        kelas: gradingSubmission.kelas,
        mataPelajaran: gradingSubmission.mataPelajaran,
        siswaUid: gradingSubmission.siswaUid,
        siswaNama: gradingSubmission.siswaNama,
        siswaNisn: gradingSubmission.siswaNisn || '',
        nilai: numScore,
        komentar: trimmedKomentar,
      });
      if (res.ok) {
        setGradingSubmission(null);
        setIsModalOpen(false);
        onNotify(
          res,
          `Nilai ${numScore} untuk ${gradingSubmission.siswaNama} berhasil disimpan.`,
        );
      } else {
        setFormError(res.error || 'Gagal menyimpan penilaian.');
        onNotify(res, '');
      }
      return;
    }

    const tugas = data.tugas.find((t) => t.id === selectedTugasId);
    const candidate = studentCandidatesForTask.find(
      (c) => c.key === selectedStudentKey,
    );
    if (!tugas || !candidate) {
      setFormError('Pilih tugas dan siswa yang akan dinilai.');
      return;
    }

    const res = await onSavePenilaian({
      tugasId: tugas.id,
      tugasJudul: tugas.judul,
      pengumpulanId: candidate.pengumpulanId,
      kelas: tugas.kelas,
      mataPelajaran: tugas.mataPelajaran,
      siswaUid: candidate.siswaUid,
      siswaNama: candidate.siswaNama,
      siswaNisn: candidate.siswaNisn,
      nilai: numScore,
      komentar: trimmedKomentar,
    });
    if (res.ok) {
      setIsModalOpen(false);
      onNotify(res, `Nilai untuk ${candidate.siswaNama} berhasil disimpan.`);
    } else {
      setFormError(res.error || 'Gagal menyimpan penilaian.');
      onNotify(res, '');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-bold text-white sm:text-2xl">
            {isSiswa ? 'Nilai Saya' : 'Penilaian Tugas & Hasil Belajar'}
          </h1>
          <p className="text-xs text-slate-400 sm:text-sm">
            {isSiswa
              ? 'Riwayat nilai tugas dan komentar umpan balik dari guru pengampu.'
              : 'Berikan nilai tugas, catat komentar umpan balik, dan tinjau rekap nilai per kelas dan mata pelajaran.'}
          </p>
        </div>

        {canManage ? (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-[#12121A] p-1">
              <button
                type="button"
                onClick={() => setGuruTab('riwayat')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  guruTab === 'riwayat'
                    ? 'bg-gradient-to-r from-[#BE185D] to-[#7E22CE] text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Riwayat Nilai ({visiblePenilaian.length})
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
                Belum Dinilai ({pendingSubmissions.length})
              </button>
              <button
                type="button"
                onClick={() => setGuruTab('rekap')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  guruTab === 'rekap'
                    ? 'bg-gradient-to-r from-[#BE185D] to-[#7E22CE] text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Rekap Kelas & Mapel
              </button>
            </div>
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-4 py-2 text-xs font-semibold text-white shadow-md hover:opacity-95 sm:text-sm whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Input Nilai</span>
            </button>
          </div>
        ) : null}
      </div>

      {isSiswa ? (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4">
            <p className="text-xs text-[#FBCFE8]">Tugas Sudah Dinilai</p>
            <p className="mt-2 font-display text-2xl font-bold text-white tabular-nums">
              {visiblePenilaian.length}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4">
            <p className="text-xs text-[#FBCFE8]">Rata-rata Nilai</p>
            <p className="mt-2 font-display text-2xl font-bold text-[#F472B6] tabular-nums">
              {siswaAverage}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4">
            <p className="text-xs text-[#FBCFE8]">Nilai Tertinggi</p>
            <p className="mt-2 font-display text-2xl font-bold text-emerald-400 tabular-nums">
              {siswaMax}
            </p>
          </div>
        </div>
      ) : (
        <div
          className={`grid grid-cols-1 gap-3 rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:items-center ${
            activeRole === 'admin'
              ? 'sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]'
              : 'sm:grid-cols-[1fr_1fr_auto]'
          }`}
        >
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
            {filterMapelOptions.map((mName) => (
              <option key={mName} value={mName}>
                {mName}
              </option>
            ))}
          </select>

          {activeRole === 'admin' && (
            <select
              value={filterGuru}
              onChange={(e) => setFilterGuru(e.target.value)}
              aria-label="Filter guru penilai"
              className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-xs text-white focus:border-[#EC4899] focus:outline-none sm:text-sm"
            >
              <option value="Semua">Semua Guru Penilai</option>
              {filterGuruOptions.map((nama) => (
                <option key={nama} value={nama}>
                  {nama}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => {
              if (guruTab === 'rekap') {
                downloadCsv(
                  `rekap_nilai_${filterKelas.toLowerCase().replace(/\s+/g, '_')}.csv`,
                  [
                    'Kelas',
                    'Mata Pelajaran',
                    'Jumlah Dinilai',
                    'Rata-rata',
                    'Terendah',
                    'Tertinggi',
                  ],
                  classMapelRecap.map((r) => [
                    r.kelas,
                    r.mataPelajaran,
                    r.count,
                    (r.sum / r.count).toFixed(1),
                    r.min,
                    r.max,
                  ]),
                );
              } else {
                downloadCsv(
                  `riwayat_nilai_${filterKelas.toLowerCase().replace(/\s+/g, '_')}.csv`,
                  [
                    'NISN',
                    'Nama Siswa',
                    'Kelas',
                    'Mata Pelajaran',
                    'Judul Tugas',
                    'Nilai',
                    'Komentar',
                    'Penilai',
                    'Tanggal Nilai',
                  ],
                  visiblePenilaian.map((n) => [
                    n.siswaNisn || '-',
                    n.siswaNama,
                    n.kelas,
                    n.mataPelajaran,
                    n.tugasJudul,
                    n.nilai,
                    n.komentar || '-',
                    n.guruNama,
                    n.tanggalNilai,
                  ]),
                );
              }
            }}
            disabled={
              (guruTab === 'rekap'
                ? classMapelRecap.length
                : visiblePenilaian.length) === 0
            }
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-[#FBCFE8] hover:bg-white/10 disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5 text-[#F472B6]" />
            <span>
              Unduh CSV {guruTab === 'rekap' ? 'Rekap' : 'Nilai'}
            </span>
          </button>
        </div>
      )}

      {/* Table */}
      <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:p-5">
        {!isSiswa && guruTab === 'belum' ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-y border-white/10 bg-white/[0.03] text-xs font-semibold text-[#FBCFE8]">
                  <th className="px-3 py-3">Siswa & Kelas</th>
                  <th className="px-3 py-3">Tugas & Mata Pelajaran</th>
                  <th className="px-3 py-3">Status Pengumpulan</th>
                  <th className="px-3 py-3">Lampiran</th>
                  <th className="px-3 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {pendingSubmissions.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-8 text-center text-xs text-slate-400"
                    >
                      Seluruh jawaban yang terkumpul pada filter ini sudah dinilai.
                    </td>
                  </tr>
                ) : (
                  pendingSubmissions.map((sub) => (
                    <tr key={sub.id} className="hover:bg-white/[0.03]">
                      <td className="px-3 py-3">
                        <div className="font-semibold text-white">
                          {sub.siswaNama}
                        </div>
                        <div className="text-xs text-slate-400">
                          {sub.kelas}
                          {sub.siswaNisn ? ` · NISN ${sub.siswaNisn}` : ''}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-semibold text-white">
                          {sub.tugasJudul}
                        </div>
                        <div className="text-xs text-[#FBCFE8]/80">
                          {sub.mataPelajaran}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs font-semibold whitespace-nowrap">
                        <span
                          className={
                            sub.status === 'Terlambat'
                              ? 'text-rose-400'
                              : 'text-amber-300'
                          }
                        >
                          {sub.status}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-300">
                        {sub.namaFile || (sub.tautanUrl ? 'Tautan URL' : '-')}
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openQuickGradeModal(sub)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95"
                        >
                          <Award className="h-3.5 w-3.5" />
                          <span>Beri Nilai</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : !isSiswa && guruTab === 'rekap' ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-y border-white/10 bg-white/[0.03] text-xs font-semibold text-[#FBCFE8]">
                  <th className="px-3 py-3">Kelas</th>
                  <th className="px-3 py-3">Mata Pelajaran</th>
                  <th className="px-3 py-3 text-right">Jumlah Dinilai</th>
                  <th className="px-3 py-3 text-right">Rata-rata</th>
                  <th className="px-3 py-3 text-right">Terendah</th>
                  <th className="px-3 py-3 text-right">Tertinggi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {classMapelRecap.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-xs text-slate-400"
                    >
                      Belum ada data rekap penilaian untuk filter ini.
                    </td>
                  </tr>
                ) : (
                  classMapelRecap.map((row) => (
                    <tr
                      key={`${row.kelas}-${row.mataPelajaran}`}
                      className="hover:bg-white/[0.03]"
                    >
                      <td className="px-3 py-3 font-semibold text-white">
                        {row.kelas}
                      </td>
                      <td className="px-3 py-3 text-xs text-[#FBCFE8]">
                        {row.mataPelajaran}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-xs text-slate-300 tabular-nums">
                        {row.count}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-xs font-bold text-[#F472B6] tabular-nums">
                        {(row.sum / row.count).toFixed(1)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-xs text-slate-400 tabular-nums">
                        {row.min}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-xs text-emerald-400 tabular-nums">
                        {row.max}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-y border-white/10 bg-white/[0.03] text-xs font-semibold text-[#FBCFE8]">
                  {!isSiswa && <th className="px-3 py-3">Siswa & Kelas</th>}
                  <th className="px-3 py-3">Tugas & Mata Pelajaran</th>
                  <th className="px-3 py-3 text-right">Nilai</th>
                  <th className="px-3 py-3">Komentar & Umpan Balik</th>
                  <th className="px-3 py-3">Penilai & Tanggal</th>
                  {canManage && <th className="px-3 py-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {visiblePenilaian.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canManage ? 6 : 4}
                      className="px-4 py-8 text-center text-xs text-slate-400"
                    >
                      <Award className="mx-auto mb-2 h-7 w-7 text-[#F472B6]/60" />
                      {isSiswa
                        ? 'Belum ada nilai tugas yang dipublikasikan untuk akun Anda.'
                        : 'Belum ada data penilaian sesuai filter yang dipilih.'}
                    </td>
                  </tr>
                ) : (
                  visiblePenilaian.map((item) => {
                    const canEditRow =
                      profile.role === 'admin' ||
                      item.createdBy === profile.uid ||
                      item.guruUid === profile.uid;
                    return (
                      <tr key={item.id} className="hover:bg-white/[0.03]">
                        {!isSiswa && (
                          <td className="px-3 py-3">
                            <div className="font-semibold text-white">
                              {item.siswaNama}
                              {item.isDemo && (
                                <span className="ml-2 text-[10px] font-medium text-[#F472B6]">
                                  (Contoh)
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-400">
                              {item.kelas}
                              {item.siswaNisn ? ` · ${item.siswaNisn}` : ''}
                            </div>
                          </td>
                        )}
                        <td className="px-3 py-3">
                          <div className="font-semibold text-white">
                            {item.tugasJudul}
                          </div>
                          <div className="text-xs text-[#FBCFE8]/80">
                            {item.mataPelajaran}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-base font-bold tabular-nums">
                          <span
                            className={
                              item.nilai >= 80
                                ? 'text-emerald-400'
                                : item.nilai >= 70
                                  ? 'text-amber-300'
                                  : 'text-rose-400'
                            }
                          >
                            {item.nilai}
                          </span>
                        </td>
                        <td className="px-3 py-3 max-w-xs text-xs text-slate-300">
                          {item.komentar || (
                            <span className="text-slate-500">
                              Tidak ada catatan tambahan
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-xs text-slate-400">
                          <div className="text-slate-200">{item.guruNama}</div>
                          <div className="font-mono text-[11px] tabular-nums">
                            {formatTanggalIndo(item.tanggalNilai)}
                          </div>
                        </td>
                        {canManage && (
                          <td className="px-3 py-3 text-right whitespace-nowrap">
                            {canEditRow && (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openEditModal(item)}
                                  aria-label={`Edit nilai ${item.siswaNama}`}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
                                >
                                  <Edit2 className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(item)}
                                  aria-label={`Hapus nilai ${item.siswaNama}`}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:bg-[#BE185D]/25 hover:text-[#FBCFE8]"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setGradingSubmission(null);
        }}
        title={
          editingItem
            ? 'Edit Penilaian Tugas'
            : gradingSubmission
              ? `Beri Nilai · ${gradingSubmission.siswaNama}`
              : 'Input Penilaian Tugas'
        }
        subtitle={
          gradingSubmission
            ? `${gradingSubmission.tugasJudul} (${gradingSubmission.kelas})`
            : 'Nilai akan langsung terlihat oleh siswa yang bersangkutan'
        }
        maxWidth="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-red-500/40 bg-red-950/60 px-4 py-2.5 text-xs font-medium text-red-200">
              {formError}
            </div>
          )}

          {!editingItem && !gradingSubmission && (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                  Pilih Tugas *
                </label>
                <select
                  value={selectedTugasId}
                  onChange={(e) => {
                    setSelectedTugasId(e.target.value);
                    setSelectedStudentKey('');
                  }}
                  className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
                >
                  {scopedTasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.judul} ({t.kelas})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                  Pilih Siswa *
                </label>
                <select
                  required
                  value={selectedStudentKey}
                  onChange={(e) => setSelectedStudentKey(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
                >
                  <option value="">-- Pilih Siswa --</option>
                  {studentCandidatesForTask.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </>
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
              value={nilaiInput}
              onChange={(e) => setNilaiInput(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 font-mono text-sm text-white focus:border-[#EC4899] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
              Komentar & Umpan Balik
            </label>
            <textarea
              rows={3}
              value={komentarInput}
              onChange={(e) => setKomentarInput(e.target.value)}
              placeholder="Berikan catatan evaluatif atau motivasi untuk siswa..."
              className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-white/10 pt-4">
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
              disabled={saving}
              className="rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-5 py-2 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan Nilai'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          const res = await onDeletePenilaian(deleteTarget.id);
          onNotify(
            res,
            `Data penilaian "${deleteTarget.siswaNama}" berhasil dihapus.`,
          );
        }}
        title="Hapus Data Penilaian"
        message={`Hapus nilai ${deleteTarget?.siswaNama} untuk tugas "${deleteTarget?.tugasJudul}"?`}
      />
    </div>
  );
}
