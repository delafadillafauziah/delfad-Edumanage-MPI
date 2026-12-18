import {Download, Edit2, Plus, Printer, Trash2} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import {
  BidangLaporan,
  EduDatabase,
  LaporanEvaluasi,
  SaveResult,
  StatusLaporan,
  UserProfile,
  UserRole,
} from '../types/edu';
import {
  downloadCsv,
  formatRupiah,
  formatTanggalIndo,
} from '../utils/formatters';
import {
  DonutChartCard,
  FinanceSummaryChart,
  HorizontalBarChart,
} from './Charts';
import {ConfirmDialog} from './ConfirmDialog';
import {Modal} from './Modal';

interface LaporanViewProps {
  data: EduDatabase;
  profile: UserProfile;
  activeRole: UserRole;
  saving: boolean;
  onAddLaporan: (item: Omit<LaporanEvaluasi, 'id'>) => Promise<SaveResult>;
  onUpdateLaporan: (item: LaporanEvaluasi) => Promise<SaveResult>;
  onDeleteLaporan: (id: string) => Promise<SaveResult>;
  onNotify: (res: SaveResult, successMsg: string) => void;
}

type ReportTab =
  | 'evaluasi'
  | 'kelas'
  | 'pembelajaran'
  | 'kepegawaian'
  | 'sarpras'
  | 'keuangan';

export function LaporanView({
  data,
  profile,
  activeRole,
  saving,
  onAddLaporan,
  onUpdateLaporan,
  onDeleteLaporan,
  onNotify,
}: LaporanViewProps) {
  const [activeReport, setActiveReport] = useState<ReportTab>('evaluasi');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<LaporanEvaluasi | null>(null);
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<LaporanEvaluasi | null>(
    null,
  );
  const [form, setForm] = useState<Omit<LaporanEvaluasi, 'id'>>({
    judul: '',
    bidang: 'Kesiswaan & Tahfidz',
    periode: 'Desember 2026',
    ringkasan: '',
    status: 'Terpublikasi',
    penulis: profile.displayName,
  });

  const canManageLaporan = activeRole === 'admin' || activeRole === 'guru';

  const visibleLaporan = useMemo(
    () =>
      activeRole === 'siswa'
        ? data.laporan.filter((l) => l.status === 'Terpublikasi')
        : data.laporan,
    [data.laporan, activeRole],
  );

  const classDistribution = useMemo(() => {
    return data.kelas.map((k) => {
      const members = data.siswa.filter((s) => s.kelas === k.nama);
      const aktif = members.filter((m) => m.status === 'Aktif').length;
      const avgJuz =
        members.length > 0
          ? (
              members.reduce((acc, m) => acc + m.hafalanJuz, 0) / members.length
            ).toFixed(1)
          : '0.0';
      return {
        kelas: k.nama,
        tingkat: k.tingkat,
        waliKelas: k.waliKelas,
        kapasitas: k.kapasitas,
        total: members.length,
        aktif,
        avgJuz,
      };
    });
  }, [data.kelas, data.siswa]);

  const programDonut = useMemo(() => {
    const programs = [
      {label: "Tahfidz Al-Qur'an", color: '#EC4899'},
      {label: 'IPA Unggulan', color: '#A855F7'},
      {label: 'IPS Terpadu', color: '#F472B6'},
      {label: 'Reguler', color: '#FBCFE8'},
    ];
    return programs.map((p) => ({
      label: p.label,
      value:
        activeRole === 'siswa'
          ? data.kelas.filter((k) => k.program === p.label).length
          : data.siswa.filter((s) => s.program === p.label).length,
      color: p.color,
    }));
  }, [data.siswa, data.kelas, activeRole]);

  const kurikulumBars = useMemo(() => {
    const rumpunList = [
      'PAI & Bahasa Arab',
      'Program Khas MPI',
      'Ilmu Umum',
    ] as const;
    return rumpunList.map((r) => ({
      label: r,
      value: data.mataPelajaran
        .filter((m) => m.rumpun === r)
        .reduce((acc, m) => acc + m.jpPerMinggu, 0),
      sublabel: 'JP/minggu',
    }));
  }, [data.mataPelajaran]);

  const financeAnalytics = useMemo(() => {
    const pemasukan = data.keuangan
      .filter((k) => k.jenis === 'Pemasukan')
      .reduce((acc, k) => acc + k.nominal, 0);
    const pengeluaran = data.keuangan
      .filter((k) => k.jenis === 'Pengeluaran')
      .reduce((acc, k) => acc + k.nominal, 0);

    const grouped = new Map<
      string,
      {kategori: string; jenis: 'Pemasukan' | 'Pengeluaran'; total: number}
    >();
    data.keuangan.forEach((trx) => {
      const key = `${trx.jenis}::${trx.kategori}`;
      const existing = grouped.get(key);
      if (existing) {
        existing.total += trx.nominal;
      } else {
        grouped.set(key, {
          kategori: trx.kategori,
          jenis: trx.jenis,
          total: trx.nominal,
        });
      }
    });

    return {
      pemasukan,
      pengeluaran,
      categories: Array.from(grouped.values()).sort(
        (a, b) => b.total - a.total,
      ),
    };
  }, [data.keuangan]);

  const openAddModal = () => {
    setEditingItem(null);
    setFormError('');
    setForm({
      judul: '',
      bidang: 'Kesiswaan & Tahfidz',
      periode: 'Desember 2026',
      ringkasan: '',
      status: 'Terpublikasi',
      penulis: profile.displayName,
    });
    setIsModalOpen(true);
  };

  const openEditModal = (item: LaporanEvaluasi) => {
    setEditingItem(item);
    setFormError('');
    setForm({
      judul: item.judul,
      bidang: item.bidang,
      periode: item.periode,
      ringkasan: item.ringkasan,
      status: item.status,
      penulis: item.penulis,
    });
    setIsModalOpen(true);
  };

  const handleSubmitLaporan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.judul.trim().length < 3 || form.ringkasan.trim().length < 5) {
      setFormError('Judul (min. 3 karakter) dan Ringkasan (min. 5 karakter) wajib diisi.');
      return;
    }
    const res = editingItem
      ? await onUpdateLaporan({...form, id: editingItem.id})
      : await onAddLaporan(form);

    if (res.ok) {
      setIsModalOpen(false);
      onNotify(
        res,
        editingItem
          ? `Laporan "${form.judul}" berhasil diperbarui.`
          : `Laporan "${form.judul}" berhasil disimpan ke Firestore.`,
      );
    } else {
      setFormError(res.error || 'Gagal menyimpan laporan evaluasi.');
      onNotify(res, '');
    }
  };

  const handleExportCsv = () => {
    if (activeReport === 'evaluasi') {
      downloadCsv(
        'laporan-evaluasi-edumanage-mpi.csv',
        ['Judul', 'Bidang', 'Periode', 'Ringkasan', 'Penulis', 'Status'],
        visibleLaporan.map((l) => [
          l.judul,
          l.bidang,
          l.periode,
          l.ringkasan,
          l.penulis,
          l.status,
        ]),
      );
    } else if (activeReport === 'kelas') {
      downloadCsv(
        'laporan-rekap-kelas-edumanage-mpi.csv',
        [
          'Kelas',
          'Tingkat',
          'Wali Kelas',
          'Kapasitas',
          'Total Siswa',
          'Rata-rata Hafalan (Juz)',
        ],
        classDistribution.map((c) => [
          c.kelas,
          c.tingkat,
          c.waliKelas,
          c.kapasitas,
          c.total,
          c.avgJuz,
        ]),
      );
    } else if (activeReport === 'pembelajaran') {
      downloadCsv(
        'laporan-pembelajaran-kehadiran-edumanage-mpi.csv',
        ['Tanggal', 'Siswa', 'Kelas', 'Mata Pelajaran', 'Status Kehadiran', 'Keterangan'],
        data.kehadiran.map((k) => [
          k.tanggal,
          k.siswaNama,
          k.kelas,
          k.mataPelajaran,
          k.status,
          k.keterangan,
        ]),
      );
    } else if (activeReport === 'kepegawaian') {
      downloadCsv(
        'laporan-data-guru-edumanage-mpi.csv',
        [
          'NIP',
          'Nama',
          'Pendidikan',
          'Bidang Studi',
          'Jabatan',
          'Status Kepegawaian',
          'Status',
        ],
        data.guru.map((g) => [
          g.nip,
          g.nama,
          g.pendidikan,
          g.bidangStudi,
          g.jabatan,
          g.statusKepegawaian,
          g.status,
        ]),
      );
    } else if (activeReport === 'sarpras') {
      downloadCsv(
        'laporan-sarpras-edumanage-mpi.csv',
        [
          'Kode Aset',
          'Nama Fasilitas',
          'Kategori',
          'Lokasi',
          'Jumlah',
          'Satuan',
          'Kondisi',
          'Tahun',
        ],
        data.sarpras.map((s) => [
          s.kodeAset,
          s.nama,
          s.kategori,
          s.lokasi,
          s.jumlah,
          s.satuan,
          s.kondisi,
          s.tahunPerolehan,
        ]),
      );
    } else {
      downloadCsv(
        'laporan-keuangan-edumanage-mpi.csv',
        [
          'Kode',
          'Tanggal',
          'Jenis',
          'Kategori',
          'Uraian',
          'Nominal',
          'Metode',
          'Status',
        ],
        data.keuangan.map((k) => [
          k.kode,
          k.tanggal,
          k.jenis,
          k.kategori,
          k.uraian,
          k.nominal,
          k.metode,
          k.status,
        ]),
      );
    }
  };

  const visibleTabs: Array<{id: ReportTab; label: string}> = [
    {id: 'evaluasi', label: 'Catatan Evaluasi'},
    {id: 'kelas', label: 'Rekap Kelas'},
    ...(activeRole !== 'siswa'
      ? [
          {id: 'pembelajaran' as const, label: 'Pembelajaran & Kehadiran'},
          {id: 'kepegawaian' as const, label: 'Tenaga Pendidik'},
        ]
      : []),
    {id: 'sarpras', label: 'Sarana & Prasarana'},
    ...(activeRole === 'admin'
      ? [{id: 'keuangan' as const, label: 'Arus Kas'}]
      : []),
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-bold text-white sm:text-2xl">
            Laporan Data Pendidikan
          </h1>
          <p className="text-xs text-slate-400 sm:text-sm">
            Analisis grafik, rekapitulasi tabel, dan catatan evaluasi Manajemen
            Pendidikan Islam.
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
          {canManageLaporan && (
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-3.5 py-2 text-xs font-semibold text-white shadow-md hover:opacity-95 sm:text-sm whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah Laporan</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-[#FBCFE8] hover:bg-white/10 sm:text-sm whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            <span>Unduh CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl border border-[#EC4899]/40 bg-[#1A1320] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#BE185D]/25 sm:text-sm whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            <span>Cetak</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <DonutChartCard
          title={
            activeRole === 'siswa'
              ? 'Komposisi Kelas per Program'
              : 'Komposisi Siswa per Program'
          }
          subtitle="Proporsi program Tahfidz, IPA Unggulan, IPS Terpadu, dan Reguler"
          segments={programDonut}
          centerLabel={activeRole === 'siswa' ? 'Kelas' : 'Total Siswa'}
        />
        <HorizontalBarChart
          title="Beban Kurikulum per Rumpun"
          subtitle="Alokasi jam pelajaran mingguan berbasis integrasi ilmu"
          items={kurikulumBars}
          accentTone="purple"
        />
      </div>

      {activeRole === 'admin' && (
        <FinanceSummaryChart
          title="Rekapitulasi Arus Kas Keuangan Sekolah"
          subtitle="Perbandingan total pemasukan dan pengeluaran berdasarkan kategori"
          pemasukan={financeAnalytics.pemasukan}
          pengeluaran={financeAnalytics.pengeluaran}
          categories={financeAnalytics.categories}
        />
      )}

      <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:p-5">
        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              Tabel Rekapitulasi & Evaluasi Pendidikan
            </h2>
            <p className="text-xs text-[#FBCFE8]/75">
              Pilih kategori laporan untuk ditinjau, diedit, atau diunduh.
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-1 rounded-xl bg-black/40 p-1">
            {visibleTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveReport(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeReport === tab.id
                    ? 'bg-gradient-to-r from-[#BE185D] to-[#7E22CE] text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          {activeReport === 'evaluasi' && (
            <table className="w-full min-w-[720px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-y border-white/10 bg-white/[0.03] text-xs font-semibold text-[#FBCFE8]">
                  <th className="px-3 py-3">Judul Evaluasi</th>
                  <th className="px-3 py-3">Bidang</th>
                  <th className="px-3 py-3">Periode</th>
                  <th className="px-3 py-3">Penulis</th>
                  <th className="px-3 py-3">Status</th>
                  {canManageLaporan && (
                    <th className="px-3 py-3 text-right">Aksi</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {visibleLaporan.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canManageLaporan ? 6 : 5}
                      className="px-4 py-8 text-center text-sm text-slate-400"
                    >
                      Belum ada catatan laporan evaluasi.
                    </td>
                  </tr>
                ) : (
                  visibleLaporan.map((item) => {
                    const canEditRow =
                      activeRole === 'admin' ||
                      (activeRole === 'guru' &&
                        (!item.createdBy || item.createdBy === profile.uid));
                    return (
                      <tr key={item.id} className="hover:bg-white/[0.03]">
                        <td className="px-3 py-3">
                          <div className="font-semibold text-white">
                            {item.judul}
                            {item.isDemo && (
                              <span className="ml-2 text-[10px] font-medium text-[#F472B6]">
                                (Contoh)
                              </span>
                            )}
                          </div>
                          <div className="max-w-lg text-xs text-slate-400">
                            {item.ringkasan}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-xs text-[#FBCFE8] whitespace-nowrap">
                          {item.bidang}
                        </td>
                        <td className="px-3 py-3 text-xs text-slate-300 whitespace-nowrap">
                          {item.periode}
                        </td>
                        <td className="px-3 py-3 text-xs text-slate-300">
                          {item.penulis}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <span
                            className={`text-xs font-semibold ${
                              item.status === 'Terpublikasi'
                                ? 'text-emerald-400'
                                : 'text-amber-300'
                            }`}
                          >
                            {item.status}
                          </span>
                        </td>
                        {canManageLaporan && (
                          <td className="px-3 py-3 text-right whitespace-nowrap">
                            {canEditRow && (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openEditModal(item)}
                                  aria-label={`Edit ${item.judul}`}
                                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
                                >
                                  <Edit2 className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(item)}
                                  aria-label={`Hapus ${item.judul}`}
                                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-[#BE185D]/25 hover:text-[#FBCFE8]"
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
          )}

          {activeReport === 'kelas' && (
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-y border-white/10 bg-white/[0.03] text-xs font-semibold text-[#FBCFE8]">
                  <th className="px-3 py-3">Nama Kelas</th>
                  <th className="px-3 py-3">Tingkat</th>
                  <th className="px-3 py-3">Wali Kelas</th>
                  <th className="px-3 py-3 text-right">Kapasitas</th>
                  {activeRole !== 'siswa' && (
                    <>
                      <th className="px-3 py-3 text-right">Total Siswa</th>
                      <th className="px-3 py-3 text-right">
                        Rata-rata Hafalan
                      </th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {classDistribution.map((row) => (
                  <tr key={row.kelas} className="hover:bg-white/[0.03]">
                    <td className="px-3 py-3 font-semibold text-white">
                      {row.kelas}
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-300">
                      {row.tingkat}
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-300">
                      {row.waliKelas}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-xs text-slate-300 tabular-nums">
                      {row.kapasitas}
                    </td>
                    {activeRole !== 'siswa' && (
                      <>
                        <td className="px-3 py-3 text-right font-mono text-xs font-semibold text-white tabular-nums">
                          {row.total}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-xs font-semibold text-[#F472B6] tabular-nums">
                          {row.avgJuz} Juz
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeReport === 'pembelajaran' && activeRole !== 'siswa' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                <div className="rounded-xl border border-white/10 bg-black/35 p-3">
                  <p className="text-[11px] text-slate-400">Materi Terpublikasi</p>
                  <p className="mt-1 font-display text-xl font-bold text-white tabular-nums">
                    {data.materiPembelajaran.length}
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/35 p-3">
                  <p className="text-[11px] text-slate-400">Tugas Aktif</p>
                  <p className="mt-1 font-display text-xl font-bold text-[#FBCFE8] tabular-nums">
                    {data.tugas.length}
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/35 p-3">
                  <p className="text-[11px] text-slate-400">Pengumpulan Masuk</p>
                  <p className="mt-1 font-display text-xl font-bold text-white tabular-nums">
                    {data.pengumpulanTugas.length}
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/35 p-3">
                  <p className="text-[11px] text-slate-400">Terlambat / Belum Nilai</p>
                  <p className="mt-1 font-display text-xl font-bold text-amber-300 tabular-nums">
                    {data.pengumpulanTugas.filter((p) => p.status === 'Terlambat').length} /{' '}
                    {
                      data.pengumpulanTugas.filter(
                        (p) =>
                          p.status !== 'Sudah Dinilai' &&
                          !data.penilaian.some((n) => n.pengumpulanId === p.id),
                      ).length
                    }
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/35 p-3">
                  <p className="text-[11px] text-slate-400">Rata-rata Nilai</p>
                  <p className="mt-1 font-display text-xl font-bold text-[#F472B6] tabular-nums">
                    {data.penilaian.length > 0
                      ? (
                          data.penilaian.reduce((sum, p) => sum + p.nilai, 0) /
                          data.penilaian.length
                        ).toFixed(1)
                      : '0.0'}
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/35 p-3">
                  <p className="text-[11px] text-slate-400">Presensi Hadir</p>
                  <p className="mt-1 font-display text-xl font-bold text-emerald-400 tabular-nums">
                    {data.kehadiran.filter((k) => k.status === 'Hadir').length} /{' '}
                    {data.kehadiran.length}
                  </p>
                </div>
              </div>

              <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-y border-white/10 bg-white/[0.03] text-xs font-semibold text-[#FBCFE8]">
                    <th className="px-3 py-3">Tanggal</th>
                    <th className="px-3 py-3">Siswa & Kelas</th>
                    <th className="px-3 py-3">Mata Pelajaran</th>
                    <th className="px-3 py-3">Kehadiran</th>
                    <th className="px-3 py-3">Guru Pencatat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {data.kehadiran.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-8 text-center text-xs text-slate-400"
                      >
                        Belum ada data kehadiran tercatat.
                      </td>
                    </tr>
                  ) : (
                    data.kehadiran.map((k) => (
                      <tr key={k.id} className="hover:bg-white/[0.03]">
                        <td className="px-3 py-3 font-mono text-xs text-slate-300 tabular-nums whitespace-nowrap">
                          {formatTanggalIndo(k.tanggal)}
                        </td>
                        <td className="px-3 py-3">
                          <div className="font-semibold text-white">
                            {k.siswaNama}
                          </div>
                          <div className="text-xs text-slate-400">
                            {k.kelas}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-xs text-slate-300">
                          {k.mataPelajaran}
                        </td>
                        <td className="px-3 py-3 text-xs font-semibold text-[#F472B6] whitespace-nowrap">
                          {k.status}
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
          )}

          {activeReport === 'kepegawaian' && activeRole !== 'siswa' && (
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-y border-white/10 bg-white/[0.03] text-xs font-semibold text-[#FBCFE8]">
                  <th className="px-3 py-3">NIP</th>
                  <th className="px-3 py-3">Nama Pendidik</th>
                  <th className="px-3 py-3">Pendidikan</th>
                  <th className="px-3 py-3">Bidang Studi</th>
                  <th className="px-3 py-3">Jabatan</th>
                  <th className="px-3 py-3">Status Pegawai</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {data.guru.map((g) => (
                  <tr key={g.id} className="hover:bg-white/[0.03]">
                    <td className="px-3 py-3 font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap">
                      {g.nip}
                    </td>
                    <td className="px-3 py-3 font-semibold text-white">
                      {g.nama}
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-300">
                      {g.pendidikan}
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-300">
                      {g.bidangStudi}
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-300">
                      {g.jabatan}
                    </td>
                    <td className="px-3 py-3 text-xs font-medium text-[#FBCFE8] whitespace-nowrap">
                      {g.statusKepegawaian}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeReport === 'sarpras' && (
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-y border-white/10 bg-white/[0.03] text-xs font-semibold text-[#FBCFE8]">
                  <th className="px-3 py-3">Kode Aset</th>
                  <th className="px-3 py-3">Nama Fasilitas</th>
                  <th className="px-3 py-3">Kategori</th>
                  <th className="px-3 py-3 text-right">Jumlah</th>
                  <th className="px-3 py-3 text-right">Tahun</th>
                  <th className="px-3 py-3">Kondisi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {data.sarpras.map((s) => (
                  <tr key={s.id} className="hover:bg-white/[0.03]">
                    <td className="px-3 py-3 font-mono text-xs text-[#F472B6] tabular-nums whitespace-nowrap">
                      {s.kodeAset}
                    </td>
                    <td className="px-3 py-3 font-semibold text-white">
                      {s.nama}
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-300">
                      {s.kategori}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-xs text-white tabular-nums whitespace-nowrap">
                      {s.jumlah} {s.satuan}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-xs text-slate-400 tabular-nums">
                      {s.tahunPerolehan}
                    </td>
                    <td className="px-3 py-3 text-xs font-semibold text-[#FBCFE8] whitespace-nowrap">
                      {s.kondisi}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeReport === 'keuangan' && activeRole === 'admin' && (
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-y border-white/10 bg-white/[0.03] text-xs font-semibold text-[#FBCFE8]">
                  <th className="px-3 py-3">Kode</th>
                  <th className="px-3 py-3">Tanggal</th>
                  <th className="px-3 py-3">Jenis</th>
                  <th className="px-3 py-3">Kategori</th>
                  <th className="px-3 py-3">Uraian</th>
                  <th className="px-3 py-3 text-right">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {data.keuangan.map((k) => (
                  <tr key={k.id} className="hover:bg-white/[0.03]">
                    <td className="px-3 py-3 font-mono text-xs text-[#F472B6] tabular-nums whitespace-nowrap">
                      {k.kode}
                    </td>
                    <td className="px-3 py-3 font-mono text-xs text-slate-300 tabular-nums whitespace-nowrap">
                      {formatTanggalIndo(k.tanggal)}
                    </td>
                    <td className="px-3 py-3 text-xs font-semibold text-white">
                      {k.jenis}
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-300">
                      {k.kategori}
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-300">
                      {k.uraian}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-xs font-semibold text-white tabular-nums whitespace-nowrap">
                      {formatRupiah(k.nominal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={
          editingItem
            ? 'Edit Catatan Laporan Evaluasi'
            : 'Tambah Laporan Evaluasi Baru'
        }
      >
        <form onSubmit={handleSubmitLaporan} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-red-500/40 bg-red-950/60 px-4 py-2.5 text-xs font-medium text-red-200">
              {formError}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
              Judul Laporan *
            </label>
            <input
              type="text"
              required
              value={form.judul}
              onChange={(e) => setForm({...form, judul: e.target.value})}
              placeholder="Contoh: Evaluasi Tengah Semester Tahfidz"
              className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Bidang Evaluasi
              </label>
              <select
                value={form.bidang}
                onChange={(e) =>
                  setForm({...form, bidang: e.target.value as BidangLaporan})
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              >
                <option value="Kesiswaan & Tahfidz">Kesiswaan & Tahfidz</option>
                <option value="Kurikulum & Pembelajaran">
                  Kurikulum & Pembelajaran
                </option>
                <option value="Sarana & Prasarana">Sarana & Prasarana</option>
                <option value="Keuangan & Administrasi">
                  Keuangan & Administrasi
                </option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Periode *
              </label>
              <input
                type="text"
                required
                value={form.periode}
                onChange={(e) => setForm({...form, periode: e.target.value})}
                placeholder="Desember 2026"
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Penulis *
              </label>
              <input
                type="text"
                required
                value={form.penulis}
                onChange={(e) => setForm({...form, penulis: e.target.value})}
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Status Publikasi
              </label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({...form, status: e.target.value as StatusLaporan})
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              >
                <option value="Terpublikasi">Terpublikasi</option>
                <option value="Draf">Draf</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
              Ringkasan Hasil Evaluasi *
            </label>
            <textarea
              rows={3}
              required
              value={form.ringkasan}
              onChange={(e) => setForm({...form, ringkasan: e.target.value})}
              placeholder="Tuliskan temuan dan rekomendasi tindak lanjut..."
              className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
            />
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
              disabled={saving}
              className="rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-5 py-2 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50"
            >
              {saving
                ? 'Menyimpan...'
                : editingItem
                  ? 'Simpan Perubahan'
                  : 'Simpan Laporan'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          const res = await onDeleteLaporan(deleteTarget.id);
          onNotify(
            res,
            `Laporan "${deleteTarget.judul}" berhasil dihapus dari Firestore.`,
          );
        }}
        title="Hapus Laporan Evaluasi"
        message={`Apakah Anda yakin ingin menghapus laporan "${deleteTarget?.judul}"?`}
      />
    </div>
  );
}
