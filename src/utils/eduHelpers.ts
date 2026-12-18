import {
  EduDatabase,
  Guru,
  NavSection,
  PenilaianTugas,
  PengumpulanTugas,
  StatusTugas,
  TugasItem,
  UserProfile,
  UserRole,
} from '../types/edu';

export const ALLOWED_UPLOAD_EXTENSIONS = [
  '.pdf',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.txt',
  '.png',
  '.jpg',
  '.jpeg',
];

export const MAX_UPLOAD_BINARY_BYTES = 450 * 1024; // ~450 KB binary -> <= 620 KB base64 data URL (safe under Firestore 750k limit)

export interface RoleNavItem {
  id: NavSection;
  label: string;
}

export const ROLE_NAV_MENUS: Record<UserRole, RoleNavItem[]> = {
  admin: [
    {id: 'dashboard', label: 'Dashboard'},
    {id: 'kegiatan', label: 'Kegiatan Harian'},
    {id: 'siswa', label: 'Data Siswa'},
    {id: 'guru', label: 'Data Guru'},
    {id: 'kelas', label: 'Data Kelas'},
    {id: 'kurikulum', label: 'Kurikulum & Jadwal'},
    {id: 'sarpras', label: 'Sarana & Prasarana'},
    {id: 'keuangan', label: 'Keuangan Sekolah'},
    {id: 'materi', label: 'Materi Pembelajaran'},
    {id: 'tugas', label: 'Manajemen Tugas'},
    {id: 'pengumpulan', label: 'Pengumpulan Tugas'},
    {id: 'penilaian', label: 'Penilaian'},
    {id: 'kehadiran', label: 'Kehadiran Siswa'},
    {id: 'pengumuman', label: 'Pengumuman'},
    {id: 'notifikasi', label: 'Notifikasi'},
    {id: 'laporan', label: 'Laporan Pendidikan'},
    {id: 'profil', label: 'Profil Saya'},
    {id: 'pengguna', label: 'Hak Akses & Firebase'},
  ],
  guru: [
    {id: 'dashboard', label: 'Dashboard'},
    {id: 'kegiatan', label: 'Kegiatan Harian'},
    {id: 'siswa', label: 'Data Siswa'},
    {id: 'guru', label: 'Data Guru'},
    {id: 'kelas', label: 'Data Kelas'},
    {id: 'kurikulum', label: 'Kurikulum & Jadwal'},
    {id: 'sarpras', label: 'Sarana & Prasarana'},
    {id: 'laporan', label: 'Laporan Pendidikan'},
    {id: 'materi', label: 'Materi Pembelajaran'},
    {id: 'tugas', label: 'Manajemen Tugas'},
    {id: 'pengumpulan', label: 'Pengumpulan Tugas'},
    {id: 'penilaian', label: 'Penilaian'},
    {id: 'kehadiran', label: 'Kehadiran Siswa'},
    {id: 'pengumuman', label: 'Pengumuman'},
    {id: 'notifikasi', label: 'Notifikasi'},
    {id: 'profil', label: 'Profil Saya'},
  ],
  siswa: [
    {id: 'dashboard', label: 'Dashboard'},
    {id: 'kegiatan', label: 'Kegiatan Harian'},
    {id: 'kelas', label: 'Data Kelas'},
    {id: 'kurikulum', label: 'Kurikulum & Jadwal'},
    {id: 'sarpras', label: 'Sarana & Prasarana'},
    {id: 'laporan', label: 'Laporan Pendidikan'},
    {id: 'materi', label: 'Materi Pembelajaran'},
    {id: 'tugas', label: 'Tugas Saya'},
    {id: 'pengumpulan', label: 'Pengumpulan Tugas'},
    {id: 'penilaian', label: 'Nilai Saya'},
    {id: 'kehadiran', label: 'Kehadiran Saya'},
    {id: 'pengumuman', label: 'Pengumuman'},
    {id: 'notifikasi', label: 'Notifikasi'},
    {id: 'profil', label: 'Profil Saya'},
  ],
};

export interface AdminNavGroup {
  id: string;
  label?: string;
  items: RoleNavItem[];
}

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    id: 'dashboard',
    items: [
      {id: 'dashboard', label: 'Dashboard'},
      {id: 'kegiatan', label: 'Kegiatan Harian'},
    ],
  },
  {
    id: 'manajemen-data',
    label: 'Manajemen Data',
    items: [
      {id: 'siswa', label: 'Data Siswa'},
      {id: 'guru', label: 'Data Guru'},
      {id: 'kelas', label: 'Data Kelas'},
    ],
  },
  {
    id: 'akademik',
    label: 'Akademik',
    items: [{id: 'kurikulum', label: 'Kurikulum & Jadwal'}],
  },
  {
    id: 'sarpras',
    label: 'Sarana & Prasarana',
    items: [{id: 'sarpras', label: 'Sarana & Prasarana'}],
  },
  {
    id: 'keuangan',
    label: 'Keuangan',
    items: [{id: 'keuangan', label: 'Keuangan Sekolah'}],
  },
  {
    id: 'pembelajaran',
    label: 'Manajemen Pembelajaran',
    items: [
      {id: 'materi', label: 'Materi Pembelajaran'},
      {id: 'tugas', label: 'Manajemen Tugas'},
      {id: 'pengumpulan', label: 'Pengumpulan Tugas'},
      {id: 'penilaian', label: 'Penilaian'},
      {id: 'kehadiran', label: 'Kehadiran Siswa'},
    ],
  },
  {
    id: 'komunikasi',
    label: 'Pengumuman & Notifikasi',
    items: [
      {id: 'pengumuman', label: 'Pengumuman'},
      {id: 'notifikasi', label: 'Notifikasi'},
    ],
  },
  {
    id: 'laporan',
    label: 'Laporan Pendidikan',
    items: [{id: 'laporan', label: 'Laporan Pendidikan'}],
  },
  {
    id: 'profil',
    label: 'Akun Saya',
    items: [{id: 'profil', label: 'Profil Saya'}],
  },
  {
    id: 'sistem',
    label: 'Pengaturan Sistem & Hak Akses',
    items: [{id: 'pengguna', label: 'Hak Akses & Firebase'}],
  },
];

export function isSectionAllowedForRole(role: UserRole, section: NavSection): boolean {
  return ROLE_NAV_MENUS[role].some((item) => item.id === section);
}

export interface FileUploadReadResult {
  ok: boolean;
  error?: string;
  namaFile?: string;
  tipeFile?: string;
  fileData?: string;
}

export function readUploadFile(file: File): Promise<FileUploadReadResult> {
  return new Promise((resolve) => {
    const lowerName = file.name.toLowerCase();
    const hasValidExt = ALLOWED_UPLOAD_EXTENSIONS.some((ext) =>
      lowerName.endsWith(ext),
    );
    if (!hasValidExt) {
      resolve({
        ok: false,
        error: `Format file tidak didukung. Gunakan: ${ALLOWED_UPLOAD_EXTENSIONS.join(', ')}`,
      });
      return;
    }

    if (file.size > MAX_UPLOAD_BINARY_BYTES) {
      resolve({
        ok: false,
        error:
          'Ukuran file melebihi batas 450 KB. Kompres file atau gunakan tautan URL eksternal (Google Drive).',
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result || result.length > 745000) {
        resolve({
          ok: false,
          error: 'File terlalu besar setelah dikodekan. Gunakan file <= 450 KB atau tautan URL.',
        });
        return;
      }
      resolve({
        ok: true,
        namaFile: file.name.slice(0, 175),
        tipeFile: file.type || 'application/octet-stream',
        fileData: result,
      });
    };
    reader.onerror = () => {
      resolve({
        ok: false,
        error: 'Gagal membaca file dari perangkat Anda.',
      });
    };
    reader.readAsDataURL(file);
  });
}

export function dataUrlToBlob(dataUrl: string, fallbackMime?: string): Blob | null {
  try {
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return null;
    const header = dataUrl.slice(0, commaIdx);
    const base64 = dataUrl.slice(commaIdx + 1);
    const mimeMatch = header.match(/data:([^;]+);base64/i);
    const mime = mimeMatch ? mimeMatch[1] : fallbackMime || 'application/octet-stream';
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], {type: mime});
  } catch {
    return null;
  }
}

export function downloadAttachment(
  namaFile?: string,
  tipeFile?: string,
  fileData?: string,
): boolean {
  if (!fileData) return false;
  const blob = dataUrlToBlob(fileData, tipeFile);
  if (!blob) return false;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = namaFile || 'lampiran-edumanage';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return true;
}

export function isPreviewableAttachment(
  tipeFile?: string,
  namaFile?: string,
): 'image' | 'pdf' | 'text' | 'none' {
  const mime = (tipeFile || '').toLowerCase();
  const name = (namaFile || '').toLowerCase();
  if (mime.startsWith('image/') || /\.(png|jpe?g)$/.test(name)) return 'image';
  if (mime === 'application/pdf' || name.endsWith('.pdf')) return 'pdf';
  if (mime.startsWith('text/') || name.endsWith('.txt')) return 'text';
  return 'none';
}

export function slugifyDocId(input: string): string {
  const cleaned = input.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
  return cleaned.slice(0, 48) || 'item';
}

export function formatDateTimeIndo(isoDateTime: string): string {
  if (!isoDateTime) return '-';
  const normalized = isoDateTime.length === 10 ? `${isoDateTime}T23:59:00` : isoDateTime;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return isoDateTime;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function parseDeadlineTimestamp(batasPengumpulan: string): number {
  if (!batasPengumpulan) return Number.MAX_SAFE_INTEGER;
  const normalized =
    batasPengumpulan.length === 10
      ? `${batasPengumpulan}T23:59:59`
      : batasPengumpulan;
  const ts = new Date(normalized).getTime();
  return Number.isNaN(ts) ? Number.MAX_SAFE_INTEGER : ts;
}

export function computeTaskStatus(
  tugas: TugasItem,
  submission?: PengumpulanTugas,
  evaluation?: PenilaianTugas,
  nowMs: number = Date.now(),
): StatusTugas {
  if (evaluation || submission?.status === 'Sudah Dinilai') {
    return 'Sudah Dinilai';
  }
  if (submission) {
    return submission.status;
  }
  const deadlineMs = parseDeadlineTimestamp(tugas.batasPengumpulan);
  if (nowMs > deadlineMs) {
    return 'Terlambat';
  }
  return 'Belum Dikerjakan';
}

export function getDeadlineUrgency(batasPengumpulan: string, nowMs: number = Date.now()) {
  const deadlineMs = parseDeadlineTimestamp(batasPengumpulan);
  const diffMs = deadlineMs - nowMs;
  const hoursLeft = Math.round(diffMs / (1000 * 60 * 60));
  if (diffMs < 0) {
    return {isOverdue: true, isSoon: false, label: 'Batas waktu telah lewat'};
  }
  if (hoursLeft <= 48) {
    return {
      isOverdue: false,
      isSoon: true,
      label: hoursLeft <= 1 ? 'Kurang dari 1 jam lagi' : `${hoursLeft} jam tersisa`,
    };
  }
  const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  return {
    isOverdue: false,
    isSoon: false,
    label: `${daysLeft} hari tersisa`,
  };
}

export interface GuruScope {
  isUnrestricted: boolean;
  kelasDiampu: string[];
  mapelDiampu: string[];
  matchedGuru?: Guru;
  isExplicitlyScoped: boolean;
}

export function resolveGuruScope(
  profile: UserProfile,
  activeRole: UserRole,
  data: EduDatabase,
): GuruScope {
  const allKelas = data.kelas.map((k) => k.nama);
  const allMapel = data.mataPelajaran.map((m) => m.nama);

  if (activeRole === 'admin') {
    return {
      isUnrestricted: true,
      kelasDiampu: allKelas,
      mapelDiampu: allMapel,
      isExplicitlyScoped: false,
    };
  }

  const normalizedEmail = profile.email.trim().toLowerCase();
  const normalizedName = profile.displayName.trim().toLowerCase();

  const matchedGuru = data.guru.find(
    (g) =>
      (g.email && g.email.trim().toLowerCase() === normalizedEmail) ||
      (normalizedName.length >= 2 && g.nama.trim().toLowerCase().includes(normalizedName)) ||
      (profile.nip && g.nip === profile.nip),
  );

  const kelasSet = new Set<string>(profile.kelasDiampu || []);
  const mapelSet = new Set<string>(profile.mapelDiampu || []);

  const guruDisplayTarget = matchedGuru?.nama.toLowerCase() || normalizedName;

  if (guruDisplayTarget) {
    data.kelas.forEach((k) => {
      if (
        k.waliKelas.toLowerCase().includes(guruDisplayTarget) ||
        (normalizedName && k.waliKelas.toLowerCase().includes(normalizedName))
      ) {
        kelasSet.add(k.nama);
      }
    });

    data.jadwal.forEach((j) => {
      if (
        j.guru.toLowerCase().includes(guruDisplayTarget) ||
        (normalizedName && j.guru.toLowerCase().includes(normalizedName))
      ) {
        kelasSet.add(j.kelas);
        mapelSet.add(j.mataPelajaran);
      }
    });

    data.mataPelajaran.forEach((m) => {
      if (
        m.guruPengampu.toLowerCase().includes(guruDisplayTarget) ||
        (normalizedName && m.guruPengampu.toLowerCase().includes(normalizedName))
      ) {
        mapelSet.add(m.nama);
      }
    });
  }

  const explicitKelas = Array.from(kelasSet);
  const explicitMapel = Array.from(mapelSet);

  return {
    isUnrestricted: explicitKelas.length === 0,
    kelasDiampu: explicitKelas.length > 0 ? explicitKelas : allKelas,
    mapelDiampu: explicitMapel.length > 0 ? explicitMapel : allMapel,
    matchedGuru,
    isExplicitlyScoped: explicitKelas.length > 0 || explicitMapel.length > 0,
  };
}

export function matchesSiswaAccount(
  record: {siswaUid?: string; siswaNisn?: string; siswaNama?: string},
  profile: UserProfile,
): boolean {
  if (record.siswaUid && record.siswaUid === profile.uid) return true;
  if (profile.nisn && record.siswaNisn && record.siswaNisn === profile.nisn) return true;
  if (
    profile.displayName &&
    record.siswaNama &&
    record.siswaNama.trim().toLowerCase() === profile.displayName.trim().toLowerCase()
  ) {
    return true;
  }
  return false;
}

export function filterDataForGuruView(
  data: EduDatabase,
  scope: GuruScope,
  guruUid: string,
) {
  if (scope.isUnrestricted && !scope.isExplicitlyScoped) {
    return {
      siswa: data.siswa,
      kelas: data.kelas,
      mataPelajaran: data.mataPelajaran,
      jadwal: data.jadwal,
      materiPembelajaran: data.materiPembelajaran,
      tugas: data.tugas,
      pengumpulanTugas: data.pengumpulanTugas,
      penilaian: data.penilaian,
      kehadiran: data.kehadiran,
    };
  }

  const scopedSiswa =
    scope.kelasDiampu.length > 0
      ? data.siswa.filter((s) => scope.kelasDiampu.includes(s.kelas))
      : data.siswa;

  const scopedKelas =
    scope.kelasDiampu.length > 0
      ? data.kelas.filter((k) => scope.kelasDiampu.includes(k.nama))
      : data.kelas;

  const scopedMapel =
    scope.mapelDiampu.length > 0
      ? data.mataPelajaran.filter(
          (m) =>
            scope.mapelDiampu.includes(m.nama) ||
            (scope.matchedGuru && m.guruPengampu === scope.matchedGuru.nama),
        )
      : data.mataPelajaran;

  const scopedJadwal = data.jadwal.filter(
    (j) =>
      (scope.matchedGuru && j.guru === scope.matchedGuru.nama) ||
      (scope.kelasDiampu.includes(j.kelas) && scope.mapelDiampu.includes(j.mataPelajaran)) ||
      scope.kelasDiampu.includes(j.kelas),
  );

  const scopedMateri = data.materiPembelajaran.filter(
    (m) =>
      m.guruUid === guruUid ||
      m.createdBy === guruUid ||
      (scope.matchedGuru && m.guruNama === scope.matchedGuru.nama) ||
      scope.kelasDiampu.includes(m.kelas),
  );

  const scopedTugas = data.tugas.filter(
    (t) =>
      t.guruUid === guruUid ||
      t.createdBy === guruUid ||
      (scope.matchedGuru && t.guruNama === scope.matchedGuru.nama) ||
      scope.kelasDiampu.includes(t.kelas),
  );

  const visibleTugasIds = new Set(scopedTugas.map((t) => t.id));
  const scopedPengumpulan = data.pengumpulanTugas.filter(
    (p) => visibleTugasIds.has(p.tugasId) || scope.kelasDiampu.includes(p.kelas),
  );

  const scopedPenilaian = data.penilaian.filter(
    (p) =>
      p.guruUid === guruUid ||
      p.createdBy === guruUid ||
      (scope.matchedGuru && p.guruNama === scope.matchedGuru.nama) ||
      scope.kelasDiampu.includes(p.kelas),
  );

  const scopedKehadiran = data.kehadiran.filter(
    (k) =>
      k.guruUid === guruUid ||
      k.createdBy === guruUid ||
      (scope.matchedGuru && k.guruNama === scope.matchedGuru.nama) ||
      scope.kelasDiampu.includes(k.kelas),
  );

  return {
    siswa: scopedSiswa,
    kelas: scopedKelas,
    mataPelajaran: scopedMapel,
    jadwal: scopedJadwal,
    materiPembelajaran: scopedMateri,
    tugas: scopedTugas,
    pengumpulanTugas: scopedPengumpulan,
    penilaian: scopedPenilaian,
    kehadiran: scopedKehadiran,
  };
}

export function isEduDatabaseEmpty(data: EduDatabase): boolean {
  return (
    data.siswa.length === 0 &&
    data.guru.length === 0 &&
    data.kelas.length === 0 &&
    data.mataPelajaran.length === 0 &&
    data.sarpras.length === 0 &&
    data.materiPembelajaran.length === 0 &&
    data.tugas.length === 0
  );
}

export interface AdminDashboardMetrics {
  totalSiswa: number;
  siswaAktif: number;
  totalGuru: number;
  guruAktif: number;
  totalKelas: number;
  totalMapel: number;
  totalJadwal: number;
  totalSarpras: number;
  sarprasBaik: number;
  pemasukan: number;
  pengeluaran: number;
  saldo: number;
  totalMateri: number;
  totalTugas: number;
  totalPengumpulan: number;
  pengumpulanMenungguNilai: number;
  pengumpulanSudahDinilai: number;
  pengumpulanTerlambat: number;
  totalPenilaian: number;
  rataRataNilai: number;
  totalKehadiran: number;
  hadirCount: number;
  izinCount: number;
  sakitCount: number;
  alpaCount: number;
  persenHadir: number;
  laporanTerpublikasi: number;
  totalLaporan: number;
}

export function computeAdminDashboardMetrics(data: EduDatabase): AdminDashboardMetrics {
  const pemasukan = data.keuangan
    .filter((t) => t.jenis === 'Pemasukan')
    .reduce((sum, t) => sum + t.nominal, 0);
  const pengeluaran = data.keuangan
    .filter((t) => t.jenis === 'Pengeluaran')
    .reduce((sum, t) => sum + t.nominal, 0);

  const pengumpulanSudahDinilai = data.pengumpulanTugas.filter(
    (p) => p.status === 'Sudah Dinilai' || data.penilaian.some((n) => n.pengumpulanId === p.id),
  ).length;
  const pengumpulanTerlambat = data.pengumpulanTugas.filter(
    (p) => p.status === 'Terlambat',
  ).length;
  const pengumpulanMenungguNilai = data.pengumpulanTugas.filter(
    (p) => p.status !== 'Sudah Dinilai' && !data.penilaian.some((n) => n.pengumpulanId === p.id),
  ).length;

  const rataRataNilai =
    data.penilaian.length > 0
      ? Number(
          (
            data.penilaian.reduce((sum, p) => sum + p.nilai, 0) / data.penilaian.length
          ).toFixed(1),
        )
      : 0;

  const hadirCount = data.kehadiran.filter((k) => k.status === 'Hadir').length;
  const izinCount = data.kehadiran.filter((k) => k.status === 'Izin').length;
  const sakitCount = data.kehadiran.filter((k) => k.status === 'Sakit').length;
  const alpaCount = data.kehadiran.filter((k) => k.status === 'Alpa').length;
  const persenHadir =
    data.kehadiran.length > 0 ? Math.round((hadirCount / data.kehadiran.length) * 100) : 0;

  return {
    totalSiswa: data.siswa.length,
    siswaAktif: data.siswa.filter((s) => s.status === 'Aktif').length,
    totalGuru: data.guru.length,
    guruAktif: data.guru.filter((g) => g.status === 'Aktif').length,
    totalKelas: data.kelas.length,
    totalMapel: data.mataPelajaran.length,
    totalJadwal: data.jadwal.length,
    totalSarpras: data.sarpras.length,
    sarprasBaik: data.sarpras.filter((s) => s.kondisi === 'Baik').length,
    pemasukan,
    pengeluaran,
    saldo: pemasukan - pengeluaran,
    totalMateri: data.materiPembelajaran.length,
    totalTugas: data.tugas.length,
    totalPengumpulan: data.pengumpulanTugas.length,
    pengumpulanMenungguNilai,
    pengumpulanSudahDinilai,
    pengumpulanTerlambat,
    totalPenilaian: data.penilaian.length,
    rataRataNilai,
    totalKehadiran: data.kehadiran.length,
    hadirCount,
    izinCount,
    sakitCount,
    alpaCount,
    persenHadir,
    laporanTerpublikasi: data.laporan.filter((l) => l.status === 'Terpublikasi').length,
    totalLaporan: data.laporan.length,
  };
}

export interface GuruDashboardMetrics {
  totalSiswaDiampu: number;
  jumlahKelasDiajar: number;
  jumlahMapelDiampu: number;
  jumlahJadwalMengajar: number;
  totalMateriDibuat: number;
  totalTugasDibuat: number;
  sudahDikumpulkan: number;
  belumDikumpulkan: number;
  menungguDinilai: number;
  totalPenilaian: number;
  rataRataNilai: number;
  totalKehadiran: number;
  hadirCount: number;
  persenHadir: number;
}

export function computeGuruDashboardMetrics(
  data: EduDatabase,
  profile: UserProfile,
  activeRole: UserRole,
): GuruDashboardMetrics {
  const scope = resolveGuruScope(profile, activeRole, data);
  const scoped = filterDataForGuruView(data, scope, profile.uid);

  const kelasDiajarSet = new Set(scoped.kelas.map((k) => k.nama));
  const mapelSet = new Set(scoped.mataPelajaran.map((m) => m.nama));

  const pengumpulanMap = new Map<string, PengumpulanTugas[]>();
  scoped.pengumpulanTugas.forEach((p) => {
    const list = pengumpulanMap.get(p.tugasId) || [];
    list.push(p);
    pengumpulanMap.set(p.tugasId, list);
  });

  const menungguDinilai = scoped.pengumpulanTugas.filter(
    (p) => p.status !== 'Sudah Dinilai' && !scoped.penilaian.some((n) => n.pengumpulanId === p.id),
  ).length;

  let belumDikumpulkan = 0;
  scoped.tugas.forEach((t) => {
    const siswaKelas = scoped.siswa.filter((s) => s.kelas === t.kelas);
    const submittedCount = (pengumpulanMap.get(t.id) || []).length;
    if (siswaKelas.length > submittedCount) {
      belumDikumpulkan += siswaKelas.length - submittedCount;
    }
  });

  const rataRataNilai =
    scoped.penilaian.length > 0
      ? Number(
          (
            scoped.penilaian.reduce((sum, p) => sum + p.nilai, 0) / scoped.penilaian.length
          ).toFixed(1),
        )
      : 0;

  const hadirCount = scoped.kehadiran.filter((k) => k.status === 'Hadir').length;
  const persenHadir =
    scoped.kehadiran.length > 0
      ? Math.round((hadirCount / scoped.kehadiran.length) * 100)
      : 0;

  return {
    totalSiswaDiampu: scoped.siswa.length,
    jumlahKelasDiajar: kelasDiajarSet.size,
    jumlahMapelDiampu: mapelSet.size,
    jumlahJadwalMengajar: scoped.jadwal.length,
    totalMateriDibuat: scoped.materiPembelajaran.length,
    totalTugasDibuat: scoped.tugas.length,
    sudahDikumpulkan: scoped.pengumpulanTugas.length,
    belumDikumpulkan,
    menungguDinilai,
    totalPenilaian: scoped.penilaian.length,
    rataRataNilai,
    totalKehadiran: scoped.kehadiran.length,
    hadirCount,
    persenHadir,
  };
}

export interface SiswaDashboardMetrics {
  kelasSaya: string;
  waliKelas: string;
  ruangKelas: string;
  programKelas: string;
  jumlahMapel: number;
  jumlahJadwal: number;
  totalMateri: number;
  totalTugas: number;
  belumDikerjakan: number;
  sudahDikumpulkan: number;
  terlambat: number;
  sudahDinilai: number;
  rataRataNilai: number;
  totalKehadiran: number;
  hadirCount: number;
  izinCount: number;
  sakitCount: number;
  alpaCount: number;
  persenHadir: number;
  totalPengumuman: number;
}

export function computeSiswaDashboardMetrics(
  data: EduDatabase,
  profile: UserProfile,
  nowMs: number = Date.now(),
): SiswaDashboardMetrics {
  const kelasSaya = profile.kelasSiswa || data.kelas[0]?.nama || 'X Tahfidz';
  const kelasInfo = data.kelas.find((k) => k.nama === kelasSaya);
  const tingkatPrefix = kelasSaya.split(' ')[0];

  const myJadwal = data.jadwal.filter((j) => j.kelas === kelasSaya);
  const mapelInJadwal = new Set(myJadwal.map((j) => j.mataPelajaran));
  const myMapel = data.mataPelajaran.filter(
    (m) =>
      mapelInJadwal.has(m.nama) ||
      m.tingkat === 'Semua Tingkat' ||
      m.tingkat === `Kelas ${tingkatPrefix}`,
  );
  const myMateri = data.materiPembelajaran.filter((m) => m.kelas === kelasSaya);
  const myTugas = data.tugas.filter((t) => t.kelas === kelasSaya);
  const mySubmissions = data.pengumpulanTugas.filter((p) => matchesSiswaAccount(p, profile));
  const myGrades = data.penilaian.filter((n) => matchesSiswaAccount(n, profile));
  const myAttendance = data.kehadiran.filter((k) => matchesSiswaAccount(k, profile));
  const myAnnouncements = data.pengumuman.filter(
    (p) =>
      (p.targetKelas === 'Semua Kelas' || p.targetKelas === kelasSaya) &&
      (p.targetPeran === 'Semua' || p.targetPeran === 'Siswa'),
  );

  let belumDikerjakan = 0;
  let sudahDikumpulkan = 0;
  let terlambat = 0;
  let sudahDinilai = 0;

  myTugas.forEach((t) => {
    const sub = mySubmissions.find((s) => s.tugasId === t.id);
    const grade = myGrades.find((g) => g.tugasId === t.id);
    const status = computeTaskStatus(t, sub, grade, nowMs);
    if (status === 'Belum Dikerjakan') belumDikerjakan += 1;
    if (status === 'Sudah Dikumpulkan') sudahDikumpulkan += 1;
    if (status === 'Terlambat') terlambat += 1;
    if (status === 'Sudah Dinilai') sudahDinilai += 1;
  });

  const rataRataNilai =
    myGrades.length > 0
      ? Number((myGrades.reduce((sum, n) => sum + n.nilai, 0) / myGrades.length).toFixed(1))
      : 0;

  const hadirCount = myAttendance.filter((k) => k.status === 'Hadir').length;
  const izinCount = myAttendance.filter((k) => k.status === 'Izin').length;
  const sakitCount = myAttendance.filter((k) => k.status === 'Sakit').length;
  const alpaCount = myAttendance.filter((k) => k.status === 'Alpa').length;
  const persenHadir =
    myAttendance.length > 0 ? Math.round((hadirCount / myAttendance.length) * 100) : 0;

  return {
    kelasSaya,
    waliKelas: kelasInfo?.waliKelas || '-',
    ruangKelas: kelasInfo?.ruang || '-',
    programKelas: kelasInfo?.program || '-',
    jumlahMapel: myMapel.length,
    jumlahJadwal: myJadwal.length,
    totalMateri: myMateri.length,
    totalTugas: myTugas.length,
    belumDikerjakan,
    sudahDikumpulkan: sudahDikumpulkan + sudahDinilai,
    terlambat,
    sudahDinilai,
    rataRataNilai,
    totalKehadiran: myAttendance.length,
    hadirCount,
    izinCount,
    sakitCount,
    alpaCount,
    persenHadir,
    totalPengumuman: myAnnouncements.length,
  };
}

function getNaturalKey(colName: keyof EduDatabase, doc: Record<string, unknown>): string {
  const norm = (val: unknown) => String(val ?? '').trim().toLowerCase();
  switch (colName) {
    case 'siswa':
      return `nisn:${norm(doc.nisn)}`;
    case 'guru':
      return `nip:${norm(doc.nip)}`;
    case 'kelas':
      return `kode:${norm(doc.kode)}`;
    case 'mataPelajaran':
      return `kode:${norm(doc.kode)}`;
    case 'jadwal':
      return `jd:${norm(doc.hari)}|${norm(doc.jamWaktu)}|${norm(doc.kelas)}`;
    case 'sarpras':
      return `aset:${norm(doc.kodeAset)}`;
    case 'keuangan':
      return `kode:${norm(doc.kode)}`;
    case 'laporan':
      return `lap:${norm(doc.judul)}|${norm(doc.periode)}`;
    case 'materiPembelajaran':
      return `mat:${norm(doc.judul)}|${norm(doc.kelas)}`;
    case 'tugas':
      return `tgs:${norm(doc.judul)}|${norm(doc.kelas)}`;
    case 'pengumpulanTugas':
      return `sub:${norm(doc.tugasId)}|${norm(doc.siswaUid)}`;
    case 'penilaian':
      return `nil:${norm(doc.tugasId)}|${norm(doc.siswaUid)}`;
    case 'kehadiran':
      return `abs:${norm(doc.tanggal)}|${norm(doc.kelas)}|${norm(doc.siswaId)}`;
    case 'pengumuman':
      return `pgn:${norm(doc.judul)}|${norm(doc.tanggal)}`;
    case 'notifikasi':
      return `not:${norm(doc.audienceKey)}|${norm(doc.judul)}|${norm(doc.refId)}`;
    case 'kegiatanHarian':
      return `kh:${norm(doc.ownerUid)}|${norm(doc.tanggal)}|${norm(doc.waktuMulai)}|${norm(doc.nama)}`;
    case 'evaluasiHarian':
      return `eh:${norm(doc.ownerUid)}|${norm(doc.tanggal)}`;
  }
}

export function filterMissingSeedDocs<T extends {id: string}>(
  colName: keyof EduDatabase,
  seedRows: T[],
  existingDocs: ReadonlyArray<object & {id?: string}>,
): (T & {isDemo: true})[] {
  const existingIds = new Set(
    existingDocs.map((d) => String(d.id ?? '').trim()).filter(Boolean),
  );
  const existingKeys = new Set(
    existingDocs.map((d) => getNaturalKey(colName, d as Record<string, unknown>)),
  );

  const insertedKeys = new Set<string>();
  const result: (T & {isDemo: true})[] = [];

  for (const row of seedRows) {
    const key = getNaturalKey(colName, row as unknown as Record<string, unknown>);
    if (existingIds.has(row.id) || existingKeys.has(key) || insertedKeys.has(key)) {
      continue;
    }
    insertedKeys.add(key);
    result.push({
      ...row,
      isDemo: true,
    });
  }

  return result;
}

export interface AdminActivityItem {
  id: string;
  kategori: 'Materi' | 'Tugas' | 'Pengumpulan' | 'Penilaian' | 'Kehadiran' | 'Pengumuman';
  aktor: string;
  peranAktor: 'Guru' | 'Siswa' | 'Admin/Guru';
  judul: string;
  detail: string;
  tanggal: string;
  section: NavSection;
}

function normalizeSortTimestamp(raw: string): number {
  if (!raw) return 0;
  const normalized = raw.length === 10 ? `${raw}T12:00:00` : raw;
  const parsed = new Date(normalized).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function buildAdminActivityFeed(
  data: EduDatabase,
  limitCount: number = 12,
): AdminActivityItem[] {
  const items: (AdminActivityItem & {sortTs: number})[] = [];

  data.materiPembelajaran.forEach((m) => {
    items.push({
      id: `mat-${m.id}`,
      kategori: 'Materi',
      aktor: m.guruNama || 'Guru',
      peranAktor: 'Guru',
      judul: `Mengunggah materi: ${m.judul}`,
      detail: `${m.mataPelajaran} • ${m.kelas}`,
      tanggal: m.tanggalPublikasi,
      section: 'materi',
      sortTs: normalizeSortTimestamp(m.tanggalPublikasi),
    });
  });

  data.tugas.forEach((t) => {
    items.push({
      id: `tgs-${t.id}`,
      kategori: 'Tugas',
      aktor: t.guruNama || 'Guru',
      peranAktor: 'Guru',
      judul: `Membuat tugas: ${t.judul}`,
      detail: `${t.mataPelajaran} • ${t.kelas}`,
      tanggal: t.tanggalPemberian,
      section: 'tugas',
      sortTs: normalizeSortTimestamp(t.tanggalPemberian),
    });
  });

  data.pengumpulanTugas.forEach((p) => {
    items.push({
      id: `sub-${p.id}`,
      kategori: 'Pengumpulan',
      aktor: p.siswaNama,
      peranAktor: 'Siswa',
      judul: `Mengumpulkan: ${p.tugasJudul}`,
      detail: `${p.kelas} • ${p.status}`,
      tanggal: p.waktuPengumpulan,
      section: 'pengumpulan',
      sortTs: normalizeSortTimestamp(p.waktuPengumpulan),
    });
  });

  data.penilaian.forEach((n) => {
    items.push({
      id: `nil-${n.id}`,
      kategori: 'Penilaian',
      aktor: n.guruNama || 'Guru',
      peranAktor: 'Guru',
      judul: `Menilai ${n.siswaNama}: ${n.nilai}`,
      detail: `${n.mataPelajaran} • ${n.tugasJudul}`,
      tanggal: n.tanggalNilai,
      section: 'penilaian',
      sortTs: normalizeSortTimestamp(n.tanggalNilai),
    });
  });

  const kehadiranBuckets = new Map<
    string,
    {tanggal: string; kelas: string; mapel: string; guruNama: string; count: number; hadir: number}
  >();
  data.kehadiran.forEach((k) => {
    const key = `${k.tanggal}|${k.kelas}|${k.mataPelajaran}`;
    const existing = kehadiranBuckets.get(key) || {
      tanggal: k.tanggal,
      kelas: k.kelas,
      mapel: k.mataPelajaran,
      guruNama: k.guruNama || 'Guru',
      count: 0,
      hadir: 0,
    };
    existing.count += 1;
    if (k.status === 'Hadir') existing.hadir += 1;
    kehadiranBuckets.set(key, existing);
  });
  kehadiranBuckets.forEach((b, key) => {
    items.push({
      id: `abs-${key}`,
      kategori: 'Kehadiran',
      aktor: b.guruNama,
      peranAktor: 'Guru',
      judul: `Mencatat presensi ${b.kelas}`,
      detail: `${b.mapel} • ${b.hadir}/${b.count} Hadir`,
      tanggal: b.tanggal,
      section: 'kehadiran',
      sortTs: normalizeSortTimestamp(b.tanggal),
    });
  });

  data.pengumuman.forEach((pg) => {
    items.push({
      id: `pgn-${pg.id}`,
      kategori: 'Pengumuman',
      aktor: pg.pembuatNama || 'Admin',
      peranAktor: pg.pembuatPeran === 'guru' ? 'Guru' : 'Admin/Guru',
      judul: `Pengumuman: ${pg.judul}`,
      detail: `${pg.targetKelas} • Untuk ${pg.targetPeran}`,
      tanggal: pg.tanggal,
      section: 'pengumuman',
      sortTs: normalizeSortTimestamp(pg.tanggal),
    });
  });

  return items
    .sort((a, b) => b.sortTs - a.sortTs)
    .slice(0, limitCount)
    .map(({sortTs: _unused, ...rest}) => rest);
}
