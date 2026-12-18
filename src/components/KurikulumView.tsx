import {Calendar, Edit2, Plus, Search, Trash2} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import {KELAS_OPTIONS} from '../data/seedData';
import {
  Guru,
  HariSekolah,
  JadwalPelajaran,
  KelasItem,
  MataPelajaran,
  RumpunMapel,
  SaveResult,
  UserProfile,
  UserRole,
} from '../types/edu';
import {resolveGuruScope} from '../utils/eduHelpers';
import {ConfirmDialog} from './ConfirmDialog';
import {Modal} from './Modal';

interface KurikulumViewProps {
  mapelList: MataPelajaran[];
  jadwalList: JadwalPelajaran[];
  guruList: Guru[];
  kelasList: KelasItem[];
  profile?: UserProfile;
  activeRole: UserRole;
  saving: boolean;
  onAddMapel: (item: Omit<MataPelajaran, 'id'>) => Promise<SaveResult>;
  onUpdateMapel: (item: MataPelajaran) => Promise<SaveResult>;
  onDeleteMapel: (id: string) => Promise<SaveResult>;
  onAddJadwal: (item: Omit<JadwalPelajaran, 'id'>) => Promise<SaveResult>;
  onUpdateJadwal: (item: JadwalPelajaran) => Promise<SaveResult>;
  onDeleteJadwal: (id: string) => Promise<SaveResult>;
  onNotify: (res: SaveResult, successMsg: string) => void;
}

const HARI_LIST: HariSekolah[] = [
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

export function KurikulumView({
  mapelList,
  jadwalList,
  guruList,
  kelasList,
  profile,
  activeRole,
  saving,
  onAddMapel,
  onUpdateMapel,
  onDeleteMapel,
  onAddJadwal,
  onUpdateJadwal,
  onDeleteJadwal,
  onNotify,
}: KurikulumViewProps) {
  const [activeTab, setActiveTab] = useState<'kurikulum' | 'jadwal'>(
    'kurikulum',
  );
  const [guruOnlyMine, setGuruOnlyMine] = useState(true);

  const canModify = activeRole === 'admin';

  const guruScope = useMemo(() => {
    if (!profile || activeRole !== 'guru') return null;
    return resolveGuruScope(profile, activeRole, {
      siswa: [],
      guru: guruList,
      kelas: kelasList,
      mataPelajaran: mapelList,
      jadwal: jadwalList,
      sarpras: [],
      keuangan: [],
      laporan: [],
      materiPembelajaran: [],
      tugas: [],
      pengumpulanTugas: [],
      penilaian: [],
      kehadiran: [],
      pengumuman: [],
      notifikasi: [],
      kegiatanHarian: [],
      evaluasiHarian: [],
    });
  }, [profile, activeRole, guruList, kelasList, mapelList, jadwalList]);

  const kelasOptions = useMemo(() => {
    const all = new Set([
      ...KELAS_OPTIONS,
      ...kelasList.map((k) => k.nama),
      ...jadwalList.map((j) => j.kelas),
    ]);
    return Array.from(all);
  }, [kelasList, jadwalList]);

  // Kurikulum state
  const [searchMapel, setSearchMapel] = useState('');
  const [filterRumpun, setFilterRumpun] = useState<string>('Semua');
  const [isMapelModalOpen, setIsMapelModalOpen] = useState(false);
  const [editingMapel, setEditingMapel] = useState<MataPelajaran | null>(null);
  const [mapelError, setMapelError] = useState('');
  const [mapelForm, setMapelForm] = useState<Omit<MataPelajaran, 'id'>>({
    kode: '',
    nama: '',
    rumpun: 'PAI & Bahasa Arab',
    tingkat: 'Semua Tingkat',
    jpPerMinggu: 2,
    kkm: 78,
    guruPengampu: guruList[0]?.nama ?? 'Dr. H. Lukmanul Hakim, M.Pd.I',
  });
  const [deleteMapelTarget, setDeleteMapelTarget] =
    useState<MataPelajaran | null>(null);

  // Jadwal state
  const [filterHari, setFilterHari] = useState<string>('Semua');
  const [filterKelas, setFilterKelas] = useState<string>(
    activeRole === 'siswa' && profile?.kelasSiswa ? profile.kelasSiswa : 'Semua',
  );
  const [filterGuru, setFilterGuru] = useState<string>('Semua');
  const [isJadwalModalOpen, setIsJadwalModalOpen] = useState(false);
  const [editingJadwal, setEditingJadwal] = useState<JadwalPelajaran | null>(
    null,
  );
  const [jadwalError, setJadwalError] = useState('');
  const [jadwalForm, setJadwalForm] = useState<Omit<JadwalPelajaran, 'id'>>({
    hari: 'Senin',
    jamWaktu: '07.00 - 08.20',
    kelas: kelasOptions[0] || KELAS_OPTIONS[0],
    mataPelajaran: mapelList[0]?.nama ?? '',
    guru: guruList[0]?.nama ?? '',
    ruang: 'Ruang Kelas 10A',
  });
  const [deleteJadwalTarget, setDeleteJadwalTarget] =
    useState<JadwalPelajaran | null>(null);

  const filteredMapel = useMemo(() => {
    const q = searchMapel.trim().toLowerCase();
    return mapelList.filter((m) => {
      if (
        activeRole === 'guru' &&
        guruOnlyMine &&
        guruScope?.isExplicitlyScoped &&
        !guruScope.mapelDiampu.includes(m.nama) &&
        (!guruScope.matchedGuru || m.guruPengampu !== guruScope.matchedGuru.nama)
      ) {
        return false;
      }
      const matchQuery =
        !q ||
        m.nama.toLowerCase().includes(q) ||
        m.kode.toLowerCase().includes(q) ||
        m.guruPengampu.toLowerCase().includes(q);
      const matchRumpun =
        filterRumpun === 'Semua' || m.rumpun === filterRumpun;
      return matchQuery && matchRumpun;
    });
  }, [
    mapelList,
    searchMapel,
    filterRumpun,
    activeRole,
    guruOnlyMine,
    guruScope,
  ]);

  const filterGuruJadwalOptions = useMemo(() => {
    const names = new Set<string>();
    guruList.forEach((g) => names.add(g.nama));
    jadwalList.forEach((j) => {
      if (j.guru) names.add(j.guru);
    });
    return Array.from(names);
  }, [guruList, jadwalList]);

  const filteredJadwal = useMemo(() => {
    return jadwalList.filter((j) => {
      if (
        activeRole === 'guru' &&
        guruOnlyMine &&
        guruScope?.isExplicitlyScoped &&
        !guruScope.kelasDiampu.includes(j.kelas) &&
        (!guruScope.matchedGuru || j.guru !== guruScope.matchedGuru.nama)
      ) {
        return false;
      }
      const matchHari = filterHari === 'Semua' || j.hari === filterHari;
      const matchKelas = filterKelas === 'Semua' || j.kelas === filterKelas;
      const matchGuru = filterGuru === 'Semua' || j.guru === filterGuru;
      return matchHari && matchKelas && matchGuru;
    });
  }, [
    jadwalList,
    filterHari,
    filterKelas,
    filterGuru,
    activeRole,
    guruOnlyMine,
    guruScope,
  ]);

  const totalJp = mapelList.reduce((acc, m) => acc + m.jpPerMinggu, 0);

  const openAddMapel = () => {
    setEditingMapel(null);
    setMapelError('');
    setMapelForm({
      kode: '',
      nama: '',
      rumpun: 'PAI & Bahasa Arab',
      tingkat: 'Semua Tingkat',
      jpPerMinggu: 2,
      kkm: 78,
      guruPengampu: guruList[0]?.nama ?? 'Dr. H. Lukmanul Hakim, M.Pd.I',
    });
    setIsMapelModalOpen(true);
  };

  const openEditMapel = (item: MataPelajaran) => {
    setEditingMapel(item);
    setMapelError('');
    setMapelForm({
      kode: item.kode,
      nama: item.nama,
      rumpun: item.rumpun,
      tingkat: item.tingkat,
      jpPerMinggu: item.jpPerMinggu,
      kkm: item.kkm,
      guruPengampu: item.guruPengampu,
    });
    setIsMapelModalOpen(true);
  };

  const mapelGuruOptions = useMemo(() => {
    const list = guruList.map((g) => ({
      nama: g.nama,
      label: `${g.nama} (${g.bidangStudi})`,
    }));
    if (
      mapelForm.guruPengampu &&
      !list.some((item) => item.nama === mapelForm.guruPengampu)
    ) {
      return [
        {nama: mapelForm.guruPengampu, label: mapelForm.guruPengampu},
        ...list,
      ];
    }
    return list;
  }, [guruList, mapelForm.guruPengampu]);

  const jadwalMapelOptions = useMemo(() => {
    const list = mapelList.map((m) => ({
      nama: m.nama,
      label: `${m.kode} — ${m.nama}`,
    }));
    if (
      jadwalForm.mataPelajaran &&
      !list.some((item) => item.nama === jadwalForm.mataPelajaran)
    ) {
      return [
        {nama: jadwalForm.mataPelajaran, label: jadwalForm.mataPelajaran},
        ...list,
      ];
    }
    return list;
  }, [mapelList, jadwalForm.mataPelajaran]);

  const jadwalGuruOptions = useMemo(() => {
    const names = guruList.map((g) => g.nama);
    if (jadwalForm.guru && !names.includes(jadwalForm.guru)) {
      return [jadwalForm.guru, ...names];
    }
    return names;
  }, [guruList, jadwalForm.guru]);

  const handleSaveMapel = async (e: React.FormEvent) => {
    e.preventDefault();
    const kode = mapelForm.kode.trim();
    const nama = mapelForm.nama.trim();
    const guruPengampu = mapelForm.guruPengampu.trim();
    const jpPerMinggu = Number(mapelForm.jpPerMinggu);
    const kkm = Number(mapelForm.kkm);

    if (kode.length < 2 || kode.length > 20) {
      setMapelError('Kode Mapel harus 2–20 karakter.');
      return;
    }
    if (nama.length < 2 || nama.length > 120) {
      setMapelError('Nama Mata Pelajaran harus 2–120 karakter.');
      return;
    }
    if (guruPengampu.length < 2 || guruPengampu.length > 120) {
      setMapelError('Nama Guru Pengampu harus 2–120 karakter.');
      return;
    }
    if (Number.isNaN(jpPerMinggu) || jpPerMinggu < 1 || jpPerMinggu > 24) {
      setMapelError('Jam Pelajaran per minggu harus antara 1 sampai 24.');
      return;
    }
    if (Number.isNaN(kkm) || kkm < 50 || kkm > 100) {
      setMapelError('KKM harus berada di rentang 50 sampai 100.');
      return;
    }

    const payload: Omit<MataPelajaran, 'id'> = {
      ...mapelForm,
      kode,
      nama,
      guruPengampu,
      jpPerMinggu,
      kkm,
    };

    const res = editingMapel
      ? await onUpdateMapel({...payload, id: editingMapel.id})
      : await onAddMapel(payload);

    if (res.ok) {
      setIsMapelModalOpen(false);
      onNotify(
        res,
        editingMapel
          ? `Mata pelajaran "${nama}" berhasil diperbarui.`
          : `Mata pelajaran "${nama}" berhasil disimpan.`,
      );
    } else {
      setMapelError(res.error || 'Gagal menyimpan mata pelajaran.');
      onNotify(res, '');
    }
  };

  const openAddJadwal = () => {
    setEditingJadwal(null);
    setJadwalError('');
    setJadwalForm({
      hari: 'Senin',
      jamWaktu: '07.00 - 08.20',
      kelas: kelasOptions[0] || KELAS_OPTIONS[0],
      mataPelajaran: mapelList[0]?.nama ?? 'Tahfidz Al-Qur\'an',
      guru: guruList[0]?.nama ?? 'Ustadz Muhammad Yusuf, Lc., M.Ag',
      ruang: 'Gedung A - R.101',
    });
    setIsJadwalModalOpen(true);
  };

  const openEditJadwal = (item: JadwalPelajaran) => {
    setEditingJadwal(item);
    setJadwalError('');
    setJadwalForm({
      hari: item.hari,
      jamWaktu: item.jamWaktu,
      kelas: item.kelas,
      mataPelajaran: item.mataPelajaran,
      guru: item.guru,
      ruang: item.ruang,
    });
    setIsJadwalModalOpen(true);
  };

  const handleSaveJadwal = async (e: React.FormEvent) => {
    e.preventDefault();
    const jamWaktu = jadwalForm.jamWaktu.trim();
    const kelas = jadwalForm.kelas.trim();
    const mataPelajaran = jadwalForm.mataPelajaran.trim();
    const guru = jadwalForm.guru.trim();
    const ruang = jadwalForm.ruang.trim();

    if (jamWaktu.length < 3 || jamWaktu.length > 30) {
      setJadwalError('Jam Pelajaran harus 3–30 karakter (mis. 07.00 - 08.20).');
      return;
    }
    if (kelas.length < 1 || kelas.length > 60) {
      setJadwalError('Kelas wajib dipilih.');
      return;
    }
    if (mataPelajaran.length < 2 || mataPelajaran.length > 120) {
      setJadwalError('Mata Pelajaran harus 2–120 karakter.');
      return;
    }
    if (guru.length < 2 || guru.length > 120) {
      setJadwalError('Nama Guru Pengajar harus 2–120 karakter.');
      return;
    }
    if (ruang.length < 2 || ruang.length > 80) {
      setJadwalError('Ruang / Lokasi harus 2–80 karakter.');
      return;
    }

    const payload: Omit<JadwalPelajaran, 'id'> = {
      ...jadwalForm,
      jamWaktu,
      kelas,
      mataPelajaran,
      guru,
      ruang,
    };

    const res = editingJadwal
      ? await onUpdateJadwal({...payload, id: editingJadwal.id})
      : await onAddJadwal(payload);

    if (res.ok) {
      setIsJadwalModalOpen(false);
      onNotify(
        res,
        editingJadwal
          ? `Jadwal "${mataPelajaran}" berhasil diperbarui.`
          : `Jadwal "${mataPelajaran}" berhasil ditambahkan.`,
      );
    } else {
      setJadwalError(res.error || 'Gagal menyimpan jadwal.');
      onNotify(res, '');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-bold text-white sm:text-2xl">
            Kurikulum & Jadwal Pelajaran
          </h1>
          <p className="text-xs text-slate-400 sm:text-sm">
            Struktur mata pelajaran PAI, program khas tahfidz, ilmu umum, dan
            jadwal mingguan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 rounded-xl bg-[#171722] p-1">
            <button
              type="button"
              onClick={() => setActiveTab('kurikulum')}
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'kurikulum'
                  ? 'bg-gradient-to-r from-[#BE185D] to-[#7E22CE] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Struktur Kurikulum
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('jadwal')}
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'jadwal'
                  ? 'bg-gradient-to-r from-[#BE185D] to-[#7E22CE] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Jadwal Pelajaran
            </button>
          </div>
          {canModify && (
            <button
              type="button"
              onClick={
                activeTab === 'kurikulum' ? openAddMapel : openAddJadwal
              }
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-4 py-2.5 text-sm font-semibold text-white shadow-md hover:opacity-95 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>
                {activeTab === 'kurikulum' ? 'Tambah Mapel' : 'Tambah Jadwal'}
              </span>
            </button>
          )}
        </div>
      </div>

      {activeRole === 'guru' && guruScope?.isExplicitlyScoped && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EC4899]/25 bg-[#12121A] px-4 py-3 text-xs">
          <div className="text-slate-300">
            Menampilkan{' '}
            <span className="font-semibold text-[#FBCFE8]">
              {guruOnlyMine ? 'mata pelajaran & jadwal yang Anda ampu' : 'seluruh kurikulum madrasah'}
            </span>
            {guruScope.kelasDiampu.length > 0 && (
              <span className="text-slate-400">
                {' '}
                · Kelas: {guruScope.kelasDiampu.join(', ')}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 rounded-xl bg-[#171722] p-1">
            <button
              type="button"
              onClick={() => setGuruOnlyMine(true)}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                guruOnlyMine
                  ? 'bg-gradient-to-r from-[#BE185D] to-[#7E22CE] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Mapel & Jadwal Saya
            </button>
            <button
              type="button"
              onClick={() => setGuruOnlyMine(false)}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                !guruOnlyMine
                  ? 'bg-gradient-to-r from-[#BE185D] to-[#7E22CE] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Semua
            </button>
          </div>
        </div>
      )}

      {activeRole === 'siswa' && profile?.kelasSiswa && (
        <div className="rounded-2xl border border-white/10 bg-[#12121A] px-4 py-2.5 text-xs text-slate-300">
          Jadwal otomatis disesuaikan dengan kelas Anda:{' '}
          <span className="font-semibold text-[#FBCFE8]">{profile.kelasSiswa}</span>
          {activeTab === 'kurikulum' && (
            <span className="text-slate-400"> · Gunakan tab Jadwal Pelajaran untuk melihat sesi harian Anda.</span>
          )}
        </div>
      )}

      {activeTab === 'kurikulum' ? (
        <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchMapel}
                onChange={(e) => setSearchMapel(e.target.value)}
                placeholder="Cari kode mapel, nama mata pelajaran, atau guru..."
                aria-label="Cari mata pelajaran"
                className="w-full rounded-xl border border-white/15 bg-[#171722] py-2 pr-4 pl-10 text-sm text-white placeholder:text-slate-500 focus:border-[#EC4899] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  'Semua',
                  'PAI & Bahasa Arab',
                  'Program Khas MPI',
                  'Ilmu Umum',
                ] as const
              ).map((rumpun) => (
                <button
                  key={rumpun}
                  type="button"
                  onClick={() => setFilterRumpun(rumpun)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    filterRumpun === rumpun
                      ? 'border-[#EC4899] bg-[#BE185D]/25 text-[#FBCFE8]'
                      : 'border-white/10 bg-[#171722] text-slate-300 hover:text-white'
                  }`}
                >
                  {rumpun}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-y border-white/10 bg-white/[0.03] text-xs font-semibold text-[#FBCFE8]">
                  <th className="px-3 py-3">Kode</th>
                  <th className="px-3 py-3">Mata Pelajaran</th>
                  <th className="px-3 py-3">Rumpun Kurikulum</th>
                  <th className="px-3 py-3">Tingkat</th>
                  <th className="px-3 py-3 text-right">JP / Minggu</th>
                  <th className="px-3 py-3 text-right">KKM</th>
                  <th className="px-3 py-3">Guru Pengampu</th>
                  {canModify && <th className="px-3 py-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredMapel.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canModify ? 8 : 7}
                      className="px-4 py-10 text-center text-sm text-slate-400"
                    >
                      Belum ada mata pelajaran yang cocok.
                    </td>
                  </tr>
                ) : (
                  filteredMapel.map((m) => (
                    <tr key={m.id} className="hover:bg-white/[0.03]">
                      <td className="px-3 py-3 font-mono text-xs font-semibold text-[#F472B6] tabular-nums whitespace-nowrap">
                        {m.kode}
                      </td>
                      <td className="px-3 py-3 font-semibold text-white">
                        {m.nama}
                        {m.isDemo && (
                          <span className="ml-2 text-[10px] font-medium text-[#F472B6]">
                            (Contoh)
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-xs text-[#FBCFE8] whitespace-nowrap">
                        {m.rumpun}
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-300 whitespace-nowrap">
                        {m.tingkat}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-xs font-semibold text-white tabular-nums">
                        {m.jpPerMinggu} JP
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-xs text-slate-300 tabular-nums">
                        {m.kkm}
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-300">
                        {m.guruPengampu}
                      </td>
                      {canModify && (
                        <td className="px-3 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditMapel(m)}
                              aria-label={`Edit ${m.nama}`}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteMapelTarget(m)}
                              aria-label={`Hapus ${m.nama}`}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-[#BE185D]/25 hover:text-[#FBCFE8]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs text-slate-400 tabular-nums">
            <span>
              Menampilkan {filteredMapel.length} dari {mapelList.length} mata pelajaran aktif
            </span>
            <span>Akumulasi Beban Kurikulum: {totalJp} JP / minggu</span>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['Semua', ...HARI_LIST] as const).map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setFilterHari(h)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    filterHari === h
                      ? 'bg-gradient-to-r from-[#BE185D] to-[#7E22CE] text-white'
                      : 'bg-[#171722] text-slate-300 hover:text-white'
                  }`}
                >
                  {h}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filterKelas}
                onChange={(e) => setFilterKelas(e.target.value)}
                aria-label="Filter jadwal berdasarkan kelas"
                className="rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-xs font-medium text-white focus:border-[#EC4899] focus:outline-none sm:text-sm"
              >
                <option value="Semua">Semua Kelas</option>
                {kelasOptions.map((kls) => (
                  <option key={kls} value={kls}>
                    {kls}
                  </option>
                ))}
              </select>

              {activeRole !== 'siswa' && (
                <select
                  value={filterGuru}
                  onChange={(e) => setFilterGuru(e.target.value)}
                  aria-label="Filter jadwal berdasarkan guru"
                  className="rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-xs font-medium text-white focus:border-[#EC4899] focus:outline-none sm:text-sm"
                >
                  <option value="Semua">Semua Guru Pengajar</option>
                  {filterGuruJadwalOptions.map((namaGuru) => (
                    <option key={namaGuru} value={namaGuru}>
                      {namaGuru}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-y border-white/10 bg-white/[0.03] text-xs font-semibold text-[#FBCFE8]">
                  <th className="px-3 py-3">Hari</th>
                  <th className="px-3 py-3">Waktu</th>
                  <th className="px-3 py-3">Kelas</th>
                  <th className="px-3 py-3">Mata Pelajaran</th>
                  <th className="px-3 py-3">Guru Pengajar</th>
                  <th className="px-3 py-3">Ruang / Lokasi</th>
                  {canModify && <th className="px-3 py-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredJadwal.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canModify ? 7 : 6}
                      className="px-4 py-10 text-center text-sm text-slate-400"
                    >
                      <Calendar className="mx-auto mb-2 h-6 w-6 text-slate-500" />
                      Belum ada jadwal untuk hari atau kelas yang dipilih.
                    </td>
                  </tr>
                ) : (
                  filteredJadwal.map((j) => (
                    <tr key={j.id} className="hover:bg-white/[0.03]">
                      <td className="px-3 py-3 font-semibold text-white whitespace-nowrap">
                        {j.hari}
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-slate-300 tabular-nums whitespace-nowrap">
                        {j.jamWaktu}
                      </td>
                      <td className="px-3 py-3 font-medium text-[#F472B6] whitespace-nowrap">
                        {j.kelas}
                      </td>
                      <td className="px-3 py-3 font-semibold text-white">
                        {j.mataPelajaran}
                        {j.isDemo && (
                          <span className="ml-2 text-[10px] font-medium text-[#F472B6]">
                            (Contoh)
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-300">
                        {j.guru}
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-400 whitespace-nowrap">
                        {j.ruang}
                      </td>
                      {canModify && (
                        <td className="px-3 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditJadwal(j)}
                              aria-label={`Edit jadwal ${j.mataPelajaran}`}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteJadwalTarget(j)}
                              aria-label={`Hapus jadwal ${j.mataPelajaran}`}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-[#BE185D]/25 hover:text-[#FBCFE8]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs text-slate-400 tabular-nums">
            <span>
              Menampilkan {filteredJadwal.length} dari {jadwalList.length} sesi jadwal mingguan
            </span>
            <span>Total {mapelList.length} mata pelajaran · {totalJp} JP / minggu</span>
          </div>
        </div>
      )}

      <Modal
        isOpen={isMapelModalOpen}
        onClose={() => setIsMapelModalOpen(false)}
        title={
          editingMapel ? 'Edit Mata Pelajaran' : 'Tambah Mata Pelajaran Baru'
        }
      >
        <form onSubmit={handleSaveMapel} className="space-y-4">
          {mapelError && (
            <div className="rounded-xl border border-red-500/40 bg-red-950/60 px-4 py-2.5 text-xs font-medium text-red-200">
              {mapelError}
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Kode Mapel *
              </label>
              <input
                type="text"
                required
                value={mapelForm.kode}
                onChange={(e) =>
                  setMapelForm({...mapelForm, kode: e.target.value})
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Nama Mata Pelajaran *
              </label>
              <input
                type="text"
                required
                value={mapelForm.nama}
                onChange={(e) =>
                  setMapelForm({...mapelForm, nama: e.target.value})
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Rumpun Kurikulum
              </label>
              <select
                value={mapelForm.rumpun}
                onChange={(e) =>
                  setMapelForm({
                    ...mapelForm,
                    rumpun: e.target.value as RumpunMapel,
                  })
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              >
                <option value="PAI & Bahasa Arab">PAI & Bahasa Arab</option>
                <option value="Program Khas MPI">Program Khas MPI</option>
                <option value="Ilmu Umum">Ilmu Umum</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Tingkat Kelas
              </label>
              <select
                value={mapelForm.tingkat}
                onChange={(e) =>
                  setMapelForm({
                    ...mapelForm,
                    tingkat: e.target.value as MataPelajaran['tingkat'],
                  })
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              >
                <option value="Semua Tingkat">Semua Tingkat</option>
                <option value="Kelas X">Kelas X</option>
                <option value="Kelas XI">Kelas XI</option>
                <option value="Kelas XII">Kelas XII</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Jam Pelajaran / Minggu
              </label>
              <input
                type="number"
                min={1}
                max={24}
                value={mapelForm.jpPerMinggu}
                onChange={(e) =>
                  setMapelForm({
                    ...mapelForm,
                    jpPerMinggu: Math.min(
                      24,
                      Math.max(1, Number(e.target.value) || 1),
                    ),
                  })
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                KKM
              </label>
              <input
                type="number"
                min={50}
                max={100}
                value={mapelForm.kkm}
                onChange={(e) =>
                  setMapelForm({
                    ...mapelForm,
                    kkm: Math.max(50, Math.min(100, Number(e.target.value))),
                  })
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
              Guru Pengampu
            </label>
            {mapelGuruOptions.length > 0 ? (
              <select
                value={mapelForm.guruPengampu}
                onChange={(e) =>
                  setMapelForm({...mapelForm, guruPengampu: e.target.value})
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              >
                {mapelGuruOptions.map((opt) => (
                  <option key={opt.nama} value={opt.nama}>
                    {opt.label}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                required
                value={mapelForm.guruPengampu}
                onChange={(e) =>
                  setMapelForm({...mapelForm, guruPengampu: e.target.value})
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-white/10 pt-4">
            <button
              type="button"
              disabled={saving}
              onClick={() => setIsMapelModalOpen(false)}
              className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-white/10"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-5 py-2 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan Mata Pelajaran'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={isJadwalModalOpen}
        onClose={() => setIsJadwalModalOpen(false)}
        title={editingJadwal ? 'Edit Jadwal Pelajaran' : 'Tambah Jadwal Baru'}
      >
        <form onSubmit={handleSaveJadwal} className="space-y-4">
          {jadwalError && (
            <div className="rounded-xl border border-red-500/40 bg-red-950/60 px-4 py-2.5 text-xs font-medium text-red-200">
              {jadwalError}
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Hari
              </label>
              <select
                value={jadwalForm.hari}
                onChange={(e) =>
                  setJadwalForm({
                    ...jadwalForm,
                    hari: e.target.value as HariSekolah,
                  })
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              >
                {HARI_LIST.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Jam Pelajaran *
              </label>
              <input
                type="text"
                required
                value={jadwalForm.jamWaktu}
                onChange={(e) =>
                  setJadwalForm({...jadwalForm, jamWaktu: e.target.value})
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Kelas
              </label>
              <select
                value={jadwalForm.kelas}
                onChange={(e) =>
                  setJadwalForm({...jadwalForm, kelas: e.target.value})
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              >
                {kelasOptions.map((kls) => (
                  <option key={kls} value={kls}>
                    {kls}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Ruang / Lokasi *
              </label>
              <input
                type="text"
                required
                value={jadwalForm.ruang}
                onChange={(e) =>
                  setJadwalForm({...jadwalForm, ruang: e.target.value})
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
              Mata Pelajaran *
            </label>
            {jadwalMapelOptions.length > 0 ? (
              <select
                value={jadwalForm.mataPelajaran}
                onChange={(e) =>
                  setJadwalForm({...jadwalForm, mataPelajaran: e.target.value})
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              >
                {jadwalMapelOptions.map((opt) => (
                  <option key={opt.nama} value={opt.nama}>
                    {opt.label}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                required
                value={jadwalForm.mataPelajaran}
                onChange={(e) =>
                  setJadwalForm({...jadwalForm, mataPelajaran: e.target.value})
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
              Guru Pengajar
            </label>
            {jadwalGuruOptions.length > 0 ? (
              <select
                value={jadwalForm.guru}
                onChange={(e) =>
                  setJadwalForm({...jadwalForm, guru: e.target.value})
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              >
                {jadwalGuruOptions.map((namaGuru) => (
                  <option key={namaGuru} value={namaGuru}>
                    {namaGuru}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                required
                value={jadwalForm.guru}
                onChange={(e) =>
                  setJadwalForm({...jadwalForm, guru: e.target.value})
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-white/10 pt-4">
            <button
              type="button"
              disabled={saving}
              onClick={() => setIsJadwalModalOpen(false)}
              className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-white/10"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-5 py-2 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan Jadwal'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteMapelTarget)}
        onClose={() => setDeleteMapelTarget(null)}
        onConfirm={async () => {
          if (!deleteMapelTarget) return;
          const res = await onDeleteMapel(deleteMapelTarget.id);
          onNotify(
            res,
            `Mata pelajaran "${deleteMapelTarget.nama}" berhasil dihapus.`,
          );
        }}
        title="Hapus Mata Pelajaran"
        message={`Apakah Anda yakin ingin menghapus mata pelajaran "${deleteMapelTarget?.nama}"?`}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteJadwalTarget)}
        onClose={() => setDeleteJadwalTarget(null)}
        onConfirm={async () => {
          if (!deleteJadwalTarget) return;
          const res = await onDeleteJadwal(deleteJadwalTarget.id);
          onNotify(
            res,
            `Jadwal "${deleteJadwalTarget.mataPelajaran}" berhasil dihapus.`,
          );
        }}
        title="Hapus Jadwal Pelajaran"
        message={`Hapus jadwal "${deleteJadwalTarget?.mataPelajaran}" kelas ${deleteJadwalTarget?.kelas}?`}
      />
    </div>
  );
}
