import {CalendarCheck, CheckCheck, Download, Edit2, Save, Trash2} from 'lucide-react';
import React, {useEffect, useMemo, useState} from 'react';
import {
  EduDatabase,
  KehadiranSiswa,
  SaveResult,
  StatusKehadiran,
  UserProfile,
  UserRole,
} from '../types/edu';
import {matchesSiswaAccount, resolveGuruScope} from '../utils/eduHelpers';
import {downloadCsv, formatTanggalIndo} from '../utils/formatters';
import {ConfirmDialog} from './ConfirmDialog';

interface KehadiranViewProps {
  data: EduDatabase;
  profile: UserProfile;
  activeRole: UserRole;
  saving: boolean;
  onSaveKehadiranBatch: (
    entries: Array<Omit<KehadiranSiswa, 'id' | 'guruUid' | 'guruNama'>>,
  ) => Promise<SaveResult>;
  onDeleteKehadiran: (id: string) => Promise<SaveResult>;
  onNotify: (res: SaveResult, successMsg: string) => void;
}

const ATTENDANCE_STATUSES: StatusKehadiran[] = [
  'Hadir',
  'Izin',
  'Sakit',
  'Alpa',
];

const STATUS_STYLE: Record<StatusKehadiran, string> = {
  Hadir: 'text-emerald-400',
  Izin: 'text-sky-300',
  Sakit: 'text-amber-300',
  Alpa: 'text-rose-400',
};

export function KehadiranView({
  data,
  profile,
  activeRole,
  saving,
  onSaveKehadiranBatch,
  onDeleteKehadiran,
  onNotify,
}: KehadiranViewProps) {
  const isSiswa = activeRole === 'siswa';
  const guruScope = useMemo(
    () => resolveGuruScope(profile, activeRole, data),
    [profile, activeRole, data],
  );

  const todayIso = new Date().toISOString().slice(0, 10);
  const [tanggalInput, setTanggalInput] = useState(todayIso);
  const [selectedKelas, setSelectedKelas] = useState(
    guruScope.kelasDiampu[0] || data.kelas[0]?.nama || 'X Tahfidz',
  );
  const [selectedMapel, setSelectedMapel] = useState(
    guruScope.mapelDiampu[0] ||
      data.mataPelajaran[0]?.nama ||
      "Tahfidz & Tahsin Al-Qur'an",
  );
  const [guruTab, setGuruTab] = useState<'input' | 'riwayat' | 'rekap'>('input');
  const [filterHistoryKelas, setFilterHistoryKelas] = useState('Semua');
  const [filterHistoryStatus, setFilterHistoryStatus] = useState<string>('Semua');
  const [filterHistoryGuru, setFilterHistoryGuru] = useState<string>('Semua');
  const [deleteTarget, setDeleteTarget] = useState<KehadiranSiswa | null>(null);

  const [draftRows, setDraftRows] = useState<
    Record<string, {status: StatusKehadiran; keterangan: string}>
  >({});

  const classStudents = useMemo(
    () =>
      data.siswa.filter(
        (s) => s.kelas === selectedKelas && s.status === 'Aktif',
      ),
    [data.siswa, selectedKelas],
  );

  const availableKelasOptions = useMemo(
    () =>
      guruScope.kelasDiampu.length > 0
        ? guruScope.kelasDiampu
        : data.kelas.map((k) => k.nama),
    [guruScope.kelasDiampu, data.kelas],
  );

  const availableMapelOptions = useMemo(
    () =>
      guruScope.mapelDiampu.length > 0
        ? guruScope.mapelDiampu
        : data.mataPelajaran.map((m) => m.nama),
    [guruScope.mapelDiampu, data.mataPelajaran],
  );

  // Keep selected class & subject synced once Firestore finishes loading
  useEffect(() => {
    if (
      availableKelasOptions.length > 0 &&
      !availableKelasOptions.includes(selectedKelas)
    ) {
      setSelectedKelas(availableKelasOptions[0]);
    }
  }, [availableKelasOptions, selectedKelas]);

  useEffect(() => {
    if (
      availableMapelOptions.length > 0 &&
      !availableMapelOptions.includes(selectedMapel)
    ) {
      setSelectedMapel(availableMapelOptions[0]);
    }
  }, [availableMapelOptions, selectedMapel]);

  // Sync draft rows when date, class, or stored kehadiran changes
  useEffect(() => {
    const nextDraft: Record<
      string,
      {status: StatusKehadiran; keterangan: string}
    > = {};
    classStudents.forEach((st) => {
      const existing = data.kehadiran.find(
        (k) =>
          k.tanggal === tanggalInput &&
          k.kelas === selectedKelas &&
          k.siswaId === st.id,
      );
      nextDraft[st.id] = {
        status: existing?.status || 'Hadir',
        keterangan: existing?.keterangan || '',
      };
    });
    setDraftRows(nextDraft);
  }, [classStudents, data.kehadiran, tanggalInput, selectedKelas]);

  const handleSetAllHadir = () => {
    setDraftRows((prev) => {
      const updated = {...prev};
      classStudents.forEach((st) => {
        updated[st.id] = {
          status: 'Hadir',
          keterangan: prev[st.id]?.keterangan || '',
        };
      });
      return updated;
    });
  };

  const handleSaveBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (classStudents.length === 0) {
      onNotify(
        {ok: false, error: `Tidak ada siswa aktif di kelas ${selectedKelas}.`},
        '',
      );
      return;
    }

    const entries = classStudents.map((st) => {
      const existingRecord = data.kehadiran.find(
        (k) =>
          k.tanggal === tanggalInput &&
          k.kelas === selectedKelas &&
          k.siswaId === st.id,
      );
      const knownUid =
        existingRecord?.siswaUid ||
        data.pengumpulanTugas.find(
          (p) => p.siswaNisn && st.nisn && p.siswaNisn === st.nisn,
        )?.siswaUid ||
        data.penilaian.find(
          (n) => n.siswaNisn && st.nisn && n.siswaNisn === st.nisn,
        )?.siswaUid ||
        st.id;
      const row = draftRows[st.id] || {status: 'Hadir', keterangan: ''};
      return {
        tanggal: tanggalInput,
        kelas: selectedKelas,
        mataPelajaran: selectedMapel,
        siswaId: st.id,
        siswaUid: knownUid,
        siswaNama: st.nama,
        siswaNisn: st.nisn,
        status: row.status,
        keterangan: row.keterangan.trim().slice(0, 250),
      };
    });

    const res = await onSaveKehadiranBatch(entries);
    onNotify(
      res,
      `Kehadiran ${entries.length} siswa kelas ${selectedKelas} tanggal ${formatTanggalIndo(tanggalInput)} berhasil disimpan.`,
    );
  };

  // Student own attendance
  const myAttendance = useMemo(() => {
    return data.kehadiran
      .filter((k) => matchesSiswaAccount(k, profile))
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [data.kehadiran, profile]);

  const myStats = useMemo(() => {
    const counts: Record<StatusKehadiran, number> = {
      Hadir: 0,
      Izin: 0,
      Sakit: 0,
      Alpa: 0,
    };
    myAttendance.forEach((k) => {
      counts[k.status] += 1;
    });
    const total = myAttendance.length;
    const pct = total > 0 ? Math.round((counts.Hadir / total) * 100) : 100;
    return {...counts, total, pct};
  }, [myAttendance]);

  const scopedHistoryBase = useMemo(() => {
    if (activeRole === 'guru' && guruScope.isExplicitlyScoped) {
      return data.kehadiran.filter(
        (k) =>
          guruScope.kelasDiampu.includes(k.kelas) ||
          k.guruUid === profile.uid ||
          k.createdBy === profile.uid ||
          (guruScope.matchedGuru && k.guruNama === guruScope.matchedGuru.nama),
      );
    }
    return data.kehadiran;
  }, [data.kehadiran, activeRole, guruScope, profile.uid]);

  const historyGuruOptions = useMemo(() => {
    const names = new Set<string>();
    data.guru.forEach((g) => names.add(g.nama));
    scopedHistoryBase.forEach((k) => {
      if (k.guruNama) names.add(k.guruNama);
    });
    return Array.from(names);
  }, [data.guru, scopedHistoryBase]);

  const filteredHistory = useMemo(() => {
    return scopedHistoryBase
      .filter((k) => {
        if (filterHistoryKelas !== 'Semua' && k.kelas !== filterHistoryKelas) {
          return false;
        }
        if (filterHistoryStatus !== 'Semua' && k.status !== filterHistoryStatus) {
          return false;
        }
        if (
          activeRole === 'admin' &&
          filterHistoryGuru !== 'Semua' &&
          k.guruNama !== filterHistoryGuru
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [
    scopedHistoryBase,
    filterHistoryKelas,
    filterHistoryStatus,
    activeRole,
    filterHistoryGuru,
  ]);

  const recapByClass = useMemo(() => {
    const map = new Map<
      string,
      {
        kelas: string;
        Hadir: number;
        Izin: number;
        Sakit: number;
        Alpa: number;
      }
    >();
    filteredHistory.forEach((k) => {
      const existing = map.get(k.kelas) || {
        kelas: k.kelas,
        Hadir: 0,
        Izin: 0,
        Sakit: 0,
        Alpa: 0,
      };
      existing[k.status] += 1;
      map.set(k.kelas, existing);
    });
    return Array.from(map.values());
  }, [filteredHistory]);

  const recapByStudent = useMemo(() => {
    const map = new Map<
      string,
      {
        siswaNama: string;
        siswaNisn: string;
        kelas: string;
        Hadir: number;
        Izin: number;
        Sakit: number;
        Alpa: number;
      }
    >();
    filteredHistory.forEach((k) => {
      const key = `${k.kelas}::${k.siswaNisn || k.siswaId}`;
      const existing = map.get(key) || {
        siswaNama: k.siswaNama,
        siswaNisn: k.siswaNisn,
        kelas: k.kelas,
        Hadir: 0,
        Izin: 0,
        Sakit: 0,
        Alpa: 0,
      };
      existing[k.status] += 1;
      map.set(key, existing);
    });
    return Array.from(map.values());
  }, [filteredHistory]);

  if (isSiswa) {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="font-display text-xl font-bold text-white sm:text-2xl">
            Kehadiran Saya
          </h1>
          <p className="text-xs text-slate-400 sm:text-sm">
            Rekapitulasi kehadiran dan riwayat absensi Anda (hanya baca).
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-5">
          <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4">
            <p className="text-xs text-[#FBCFE8]">Persentase Hadir</p>
            <p className="mt-2 font-display text-2xl font-bold text-[#F472B6] tabular-nums">
              {myStats.pct}%
            </p>
          </div>
          {ATTENDANCE_STATUSES.map((st) => (
            <div
              key={st}
              className="rounded-2xl border border-white/10 bg-[#12121A] p-4"
            >
              <p className="text-xs text-slate-400">{st}</p>
              <p
                className={`mt-2 font-display text-2xl font-bold tabular-nums ${STATUS_STYLE[st]}`}
              >
                {myStats[st]}
              </p>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:p-5">
          <h2 className="mb-3 font-display text-base font-semibold text-white">
            Riwayat Kehadiran Tercatat
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-y border-white/10 bg-white/[0.03] text-xs font-semibold text-[#FBCFE8]">
                  <th className="px-3 py-3">Tanggal</th>
                  <th className="px-3 py-3">Mata Pelajaran</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Keterangan</th>
                  <th className="px-3 py-3">Guru Pencatat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {myAttendance.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-8 text-center text-xs text-slate-400"
                    >
                      Belum ada catatan kehadiran yang terhubung ke akun atau NISN
                      Anda.
                    </td>
                  </tr>
                ) : (
                  myAttendance.map((k) => (
                    <tr key={k.id} className="hover:bg-white/[0.03]">
                      <td className="px-3 py-3 font-mono text-xs text-slate-300 tabular-nums whitespace-nowrap">
                        {formatTanggalIndo(k.tanggal)}
                      </td>
                      <td className="px-3 py-3 text-xs text-white">
                        {k.mataPelajaran}
                      </td>
                      <td className="px-3 py-3 text-xs font-semibold whitespace-nowrap">
                        <span className={STATUS_STYLE[k.status]}>
                          {k.status}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-300">
                        {k.keterangan || '-'}
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-400">
                        {k.guruNama}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // Guru / Admin View
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-bold text-white sm:text-2xl">
            Kehadiran Siswa
          </h1>
          <p className="text-xs text-slate-400 sm:text-sm">
            Catat presensi siswa pada kelas yang diampu dan pantau rekapitulasi
            kehadiran.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-white/10 bg-[#12121A] p-1 shrink-0">
          <button
            type="button"
            onClick={() => setGuruTab('input')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              guruTab === 'input'
                ? 'bg-gradient-to-r from-[#BE185D] to-[#7E22CE] text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Catat Presensi
          </button>
          <button
            type="button"
            onClick={() => setGuruTab('riwayat')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              guruTab === 'riwayat'
                ? 'bg-gradient-to-r from-[#BE185D] to-[#7E22CE] text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Riwayat ({scopedHistoryBase.length})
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
            Rekap Siswa
          </button>
        </div>
      </div>

      {guruTab === 'input' && (
        <form
          onSubmit={handleSaveBatch}
          className="space-y-4 rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:p-5"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Tanggal Pertemuan
              </label>
              <input
                type="date"
                required
                value={tanggalInput}
                onChange={(e) => setTanggalInput(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-xs text-white focus:border-[#EC4899] focus:outline-none sm:text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Kelas yang Diampu
              </label>
              <select
                value={selectedKelas}
                onChange={(e) => setSelectedKelas(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-xs text-white focus:border-[#EC4899] focus:outline-none sm:text-sm"
              >
                {availableKelasOptions.map((kName) => (
                  <option key={kName} value={kName}>
                    {kName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Mata Pelajaran
              </label>
              <select
                value={selectedMapel}
                onChange={(e) => setSelectedMapel(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-xs text-white focus:border-[#EC4899] focus:outline-none sm:text-sm"
              >
                {availableMapelOptions.map((mName) => (
                  <option key={mName} value={mName}>
                    {mName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-y border-white/10 py-3">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <CalendarCheck className="h-4 w-4 text-[#F472B6]" />
              <span>
                {classStudents.length} siswa aktif pada kelas{' '}
                <strong className="text-white">{selectedKelas}</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={handleSetAllHadir}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#FBCFE8] hover:bg-white/10 whitespace-nowrap"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              <span>Tandai Semua Hadir</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs font-semibold text-[#FBCFE8]">
                  <th className="px-3 py-2.5">NISN</th>
                  <th className="px-3 py-2.5">Nama Siswa</th>
                  <th className="px-3 py-2.5">Status Kehadiran</th>
                  <th className="px-3 py-2.5">Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {classStudents.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-8 text-center text-xs text-slate-400"
                    >
                      Tidak ada siswa aktif di kelas {selectedKelas}.
                    </td>
                  </tr>
                ) : (
                  classStudents.map((st) => {
                    const row = draftRows[st.id] || {
                      status: 'Hadir' as StatusKehadiran,
                      keterangan: '',
                    };
                    return (
                      <tr key={st.id} className="hover:bg-white/[0.02]">
                        <td className="px-3 py-2.5 font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap">
                          {st.nisn}
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-white">
                          {st.nama}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="inline-flex rounded-xl border border-white/10 bg-[#171722] p-0.5">
                            {ATTENDANCE_STATUSES.map((opt) => (
                              <button
                                key={opt}
                                type="button"
                                onClick={() =>
                                  setDraftRows((prev) => ({
                                    ...prev,
                                    [st.id]: {
                                      status: opt,
                                      keterangan: prev[st.id]?.keterangan || '',
                                    },
                                  }))
                                }
                                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                                  row.status === opt
                                    ? 'bg-gradient-to-r from-[#BE185D] to-[#7E22CE] text-white'
                                    : 'text-slate-400 hover:text-white'
                                }`}
                              >
                                {opt}
                              </button>
                            ))}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <input
                            type="text"
                            value={row.keterangan}
                            onChange={(e) =>
                              setDraftRows((prev) => ({
                                ...prev,
                                [st.id]: {
                                  status: prev[st.id]?.status || 'Hadir',
                                  keterangan: e.target.value,
                                },
                              }))
                            }
                            placeholder="Opsional..."
                            className="w-full rounded-lg border border-white/15 bg-[#171722] px-2.5 py-1.5 text-xs text-white focus:border-[#EC4899] focus:outline-none"
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end border-t border-white/10 pt-4">
            <button
              type="submit"
              disabled={saving || classStudents.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-5 py-2.5 text-xs font-semibold text-white shadow-md hover:opacity-95 disabled:opacity-50 sm:text-sm whitespace-nowrap"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Kehadiran Kelas'}</span>
            </button>
          </div>
        </form>
      )}

      {guruTab !== 'input' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={filterHistoryKelas}
                onChange={(e) => setFilterHistoryKelas(e.target.value)}
                aria-label="Filter kelas riwayat kehadiran"
                className="rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-xs text-white focus:border-[#EC4899] focus:outline-none sm:text-sm"
              >
                <option value="Semua">Semua Kelas</option>
                {availableKelasOptions.map((kName) => (
                  <option key={kName} value={kName}>
                    {kName}
                  </option>
                ))}
              </select>

              <select
                value={filterHistoryStatus}
                onChange={(e) => setFilterHistoryStatus(e.target.value)}
                aria-label="Filter status kehadiran"
                className="rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-xs text-white focus:border-[#EC4899] focus:outline-none sm:text-sm"
              >
                <option value="Semua">Semua Status</option>
                {ATTENDANCE_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>

              {activeRole === 'admin' && (
                <select
                  value={filterHistoryGuru}
                  onChange={(e) => setFilterHistoryGuru(e.target.value)}
                  aria-label="Filter guru pencatat kehadiran"
                  className="rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-xs text-white focus:border-[#EC4899] focus:outline-none sm:text-sm"
                >
                  <option value="Semua">Semua Guru Pencatat</option>
                  {historyGuruOptions.map((nama) => (
                    <option key={nama} value={nama}>
                      {nama}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                if (guruTab === 'riwayat') {
                  downloadCsv(
                    `riwayat_kehadiran_${filterHistoryKelas.toLowerCase().replace(/\s+/g, '_')}.csv`,
                    [
                      'Tanggal',
                      'NISN',
                      'Nama Siswa',
                      'Kelas',
                      'Mata Pelajaran',
                      'Status',
                      'Keterangan',
                      'Guru Pencatat',
                    ],
                    filteredHistory.map((k) => [
                      k.tanggal,
                      k.siswaNisn || '-',
                      k.siswaNama,
                      k.kelas,
                      k.mataPelajaran,
                      k.status,
                      k.keterangan || '-',
                      k.guruNama,
                    ]),
                  );
                } else {
                  downloadCsv(
                    `rekap_kehadiran_${filterHistoryKelas.toLowerCase().replace(/\s+/g, '_')}.csv`,
                    [
                      'NISN',
                      'Nama Siswa',
                      'Kelas',
                      'Hadir',
                      'Izin',
                      'Sakit',
                      'Alpa',
                      'Persentase Hadir (%)',
                    ],
                    recapByStudent.map((r) => {
                      const total = r.Hadir + r.Izin + r.Sakit + r.Alpa;
                      const pct =
                        total > 0 ? Math.round((r.Hadir / total) * 100) : 0;
                      return [
                        r.siswaNisn || '-',
                        r.siswaNama,
                        r.kelas,
                        r.Hadir,
                        r.Izin,
                        r.Sakit,
                        r.Alpa,
                        pct,
                      ];
                    }),
                  );
                }
              }}
              disabled={
                (guruTab === 'riwayat'
                  ? filteredHistory.length
                  : recapByStudent.length) === 0
              }
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-[#FBCFE8] hover:bg-white/10 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5 text-[#F472B6]" />
              <span>
                Unduh CSV {guruTab === 'riwayat' ? 'Riwayat' : 'Rekap'}
              </span>
            </button>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:p-5">
            {guruTab === 'riwayat' ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-y border-white/10 bg-white/[0.03] text-xs font-semibold text-[#FBCFE8]">
                      <th className="px-3 py-3">Tanggal</th>
                      <th className="px-3 py-3">Siswa & Kelas</th>
                      <th className="px-3 py-3">Mata Pelajaran</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-3 py-3">Keterangan</th>
                      <th className="px-3 py-3">Guru Pencatat</th>
                      <th className="px-3 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {filteredHistory.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-4 py-8 text-center text-xs text-slate-400"
                        >
                          Belum ada riwayat kehadiran sesuai filter yang dipilih.
                        </td>
                      </tr>
                    ) : (
                      filteredHistory.map((k) => {
                        const canModifyRow =
                          profile.role === 'admin' ||
                          k.createdBy === profile.uid ||
                          k.guruUid === profile.uid;
                        return (
                          <tr key={k.id} className="hover:bg-white/[0.03]">
                            <td className="px-3 py-3 font-mono text-xs text-slate-300 tabular-nums whitespace-nowrap">
                              {formatTanggalIndo(k.tanggal)}
                            </td>
                            <td className="px-3 py-3">
                              <div className="font-semibold text-white">
                                {k.siswaNama}
                                {k.isDemo && (
                                  <span className="ml-2 text-[10px] font-medium text-[#F472B6]">
                                    (Contoh)
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-slate-400">
                                {k.kelas}
                              </div>
                            </td>
                            <td className="px-3 py-3 text-xs text-slate-300">
                              {k.mataPelajaran}
                            </td>
                            <td className="px-3 py-3 text-xs font-semibold whitespace-nowrap">
                              <span className={STATUS_STYLE[k.status]}>
                                {k.status}
                              </span>
                            </td>
                            <td className="px-3 py-3 text-xs text-slate-400">
                              {k.keterangan || '-'}
                            </td>
                            <td className="px-3 py-3 text-xs text-slate-300">
                              {k.guruNama || '-'}
                            </td>
                            <td className="px-3 py-3 text-right whitespace-nowrap">
                              {canModifyRow && (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setTanggalInput(k.tanggal);
                                      setSelectedKelas(k.kelas);
                                      setSelectedMapel(k.mataPelajaran);
                                      setGuruTab('input');
                                    }}
                                    aria-label={`Koreksi presensi ${k.siswaNama}`}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
                                  >
                                    <Edit2 className="h-4 w-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeleteTarget(k)}
                                    aria-label={`Hapus kehadiran ${k.siswaNama}`}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:bg-[#BE185D]/25 hover:text-[#FBCFE8]"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="space-y-6">
                <div>
                  <h3 className="mb-2.5 font-display text-sm font-semibold text-[#FBCFE8]">
                    Rekapitulasi per Kelas
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-y border-white/10 bg-white/[0.03] text-xs font-semibold text-[#FBCFE8]">
                          <th className="px-3 py-2.5">Kelas</th>
                          <th className="px-3 py-2.5 text-right">Hadir</th>
                          <th className="px-3 py-2.5 text-right">Izin</th>
                          <th className="px-3 py-2.5 text-right">Sakit</th>
                          <th className="px-3 py-2.5 text-right">Alpa</th>
                          <th className="px-3 py-2.5 text-right">Persentase Hadir</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {recapByClass.length === 0 ? (
                          <tr>
                            <td
                              colSpan={6}
                              className="px-4 py-6 text-center text-xs text-slate-400"
                            >
                              Belum ada data rekap kelas.
                            </td>
                          </tr>
                        ) : (
                          recapByClass.map((rc) => {
                            const total = rc.Hadir + rc.Izin + rc.Sakit + rc.Alpa;
                            const pct =
                              total > 0 ? Math.round((rc.Hadir / total) * 100) : 0;
                            return (
                              <tr key={rc.kelas} className="hover:bg-white/[0.03]">
                                <td className="px-3 py-2.5 font-semibold text-white">
                                  {rc.kelas}
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono text-xs text-emerald-400 tabular-nums">
                                  {rc.Hadir}
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono text-xs text-sky-300 tabular-nums">
                                  {rc.Izin}
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono text-xs text-amber-300 tabular-nums">
                                  {rc.Sakit}
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono text-xs text-rose-400 tabular-nums">
                                  {rc.Alpa}
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono text-xs font-bold text-[#F472B6] tabular-nums">
                                  {pct}%
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <h3 className="mb-2.5 font-display text-sm font-semibold text-[#FBCFE8]">
                    Rekapitulasi per Siswa
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-y border-white/10 bg-white/[0.03] text-xs font-semibold text-[#FBCFE8]">
                          <th className="px-3 py-3">Siswa & Kelas</th>
                          <th className="px-3 py-3 text-right">Hadir</th>
                          <th className="px-3 py-3 text-right">Izin</th>
                          <th className="px-3 py-3 text-right">Sakit</th>
                          <th className="px-3 py-3 text-right">Alpa</th>
                          <th className="px-3 py-3 text-right">Persentase Hadir</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {recapByStudent.length === 0 ? (
                          <tr>
                            <td
                              colSpan={6}
                              className="px-4 py-8 text-center text-xs text-slate-400"
                            >
                              Belum ada data rekap kehadiran.
                            </td>
                          </tr>
                        ) : (
                          recapByStudent.map((r) => {
                            const total = r.Hadir + r.Izin + r.Sakit + r.Alpa;
                            const pct =
                              total > 0 ? Math.round((r.Hadir / total) * 100) : 0;
                            return (
                              <tr
                                key={`${r.kelas}-${r.siswaNisn || r.siswaNama}`}
                                className="hover:bg-white/[0.03]"
                              >
                                <td className="px-3 py-3">
                                  <div className="font-semibold text-white">
                                    {r.siswaNama}
                                  </div>
                                  <div className="text-xs text-slate-400">
                                    {r.kelas}
                                  </div>
                                </td>
                                <td className="px-3 py-3 text-right font-mono text-xs text-emerald-400 tabular-nums">
                                  {r.Hadir}
                                </td>
                                <td className="px-3 py-3 text-right font-mono text-xs text-sky-300 tabular-nums">
                                  {r.Izin}
                                </td>
                                <td className="px-3 py-3 text-right font-mono text-xs text-amber-300 tabular-nums">
                                  {r.Sakit}
                                </td>
                                <td className="px-3 py-3 text-right font-mono text-xs text-rose-400 tabular-nums">
                                  {r.Alpa}
                                </td>
                                <td className="px-3 py-3 text-right font-mono text-xs font-bold text-[#F472B6] tabular-nums">
                                  {pct}%
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          const res = await onDeleteKehadiran(deleteTarget.id);
          onNotify(
            res,
            `Catatan kehadiran ${deleteTarget.siswaNama} berhasil dihapus.`,
          );
        }}
        title="Hapus Catatan Kehadiran"
        message={`Hapus catatan kehadiran ${deleteTarget?.siswaNama} pada tanggal ${deleteTarget ? formatTanggalIndo(deleteTarget.tanggal) : ''}?`}
      />
    </div>
  );
}
