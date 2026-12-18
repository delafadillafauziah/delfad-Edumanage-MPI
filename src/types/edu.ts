export type UserRole = 'admin' | 'guru' | 'siswa';

export type NavSection =
  | 'dashboard'
  | 'siswa'
  | 'guru'
  | 'kelas'
  | 'kurikulum'
  | 'sarpras'
  | 'keuangan'
  | 'laporan'
  | 'pengguna'
  | 'materi'
  | 'tugas'
  | 'pengumpulan'
  | 'penilaian'
  | 'kehadiran'
  | 'pengumuman'
  | 'notifikasi'
  | 'kegiatan'
  | 'profil';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  kelasSiswa?: string;
  nisn?: string;
  nip?: string;
  telepon?: string;
  alamat?: string;
  bio?: string;
  kelasDiampu?: string[];
  mapelDiampu?: string[];
  emailVerified?: boolean;
  statusAkun?: 'Aktif' | 'Nonaktif';
}

export interface SaveResult {
  ok: boolean;
  error?: string;
  message?: string;
}

export type JenisKelamin = 'Laki-laki' | 'Perempuan';
export type StatusSiswa = 'Aktif' | 'Cuti' | 'Lulus';
export type ProgramSiswa =
  | 'Reguler'
  | "Tahfidz Al-Qur'an"
  | 'IPA Unggulan'
  | 'IPS Terpadu';

export interface Siswa {
  id: string;
  nisn: string;
  nama: string;
  jenisKelamin: JenisKelamin;
  kelas: string;
  program: ProgramSiswa;
  hafalanJuz: number;
  namaWali: string;
  teleponWali: string;
  alamat: string;
  status: StatusSiswa;
  tanggalMasuk: string;
  isDemo?: boolean;
  createdBy?: string;
}

export type PendidikanGuru = 'S1' | 'S2' | 'S3';
export type StatusKepegawaian =
  | 'GTY (Tetap Yayasan)'
  | 'PNS / ASN'
  | 'GTT (Honorer)';
export type StatusGuru = 'Aktif' | 'Cuti';

export interface Guru {
  id: string;
  nip: string;
  nama: string;
  jenisKelamin: JenisKelamin;
  bidangStudi: string;
  jabatan: string;
  pendidikan: PendidikanGuru;
  statusKepegawaian: StatusKepegawaian;
  telepon: string;
  email: string;
  status: StatusGuru;
  isDemo?: boolean;
  createdBy?: string;
}

export type TingkatKelas = 'Kelas X' | 'Kelas XI' | 'Kelas XII';
export type StatusKelas = 'Aktif' | 'Nonaktif';

export interface KelasItem {
  id: string;
  kode: string;
  nama: string;
  tingkat: TingkatKelas;
  program: ProgramSiswa;
  waliKelas: string;
  kapasitas: number;
  ruang: string;
  status: StatusKelas;
  isDemo?: boolean;
  createdBy?: string;
}

export type RumpunMapel =
  | 'PAI & Bahasa Arab'
  | 'Program Khas MPI'
  | 'Ilmu Umum';

export interface MataPelajaran {
  id: string;
  kode: string;
  nama: string;
  rumpun: RumpunMapel;
  tingkat: 'Semua Tingkat' | 'Kelas X' | 'Kelas XI' | 'Kelas XII';
  jpPerMinggu: number;
  kkm: number;
  guruPengampu: string;
  isDemo?: boolean;
  createdBy?: string;
}

export type HariSekolah =
  | 'Senin'
  | 'Selasa'
  | 'Rabu'
  | 'Kamis'
  | 'Jumat'
  | 'Sabtu';

export interface JadwalPelajaran {
  id: string;
  hari: HariSekolah;
  jamWaktu: string;
  kelas: string;
  mataPelajaran: string;
  guru: string;
  ruang: string;
  isDemo?: boolean;
  createdBy?: string;
}

export type KategoriSarpras =
  | 'Gedung & Ruang'
  | 'Sarana Ibadah'
  | 'Laboratorium & IT'
  | 'Perpustakaan'
  | 'Olahraga & Asrama';

export type KondisiSarpras = 'Baik' | 'Perlu Perbaikan' | 'Rusak Berat';

export interface SarprasItem {
  id: string;
  kodeAset: string;
  nama: string;
  kategori: KategoriSarpras;
  lokasi: string;
  jumlah: number;
  satuan: string;
  kondisi: KondisiSarpras;
  tahunPerolehan: number;
  catatan: string;
  isDemo?: boolean;
  createdBy?: string;
}

export type JenisTransaksi = 'Pemasukan' | 'Pengeluaran';
export type KategoriKeuangan =
  | 'SPP Bulanan'
  | 'Infaq & Wakaf'
  | 'Dana BOS'
  | 'Gaji & Tunjangan'
  | 'Operasional & Listrik'
  | 'Pemeliharaan Sarpras'
  | 'Kegiatan Dakwah & Siswa';

export type MetodeBayar = 'Transfer Bank' | 'Tunai' | 'Virtual Account';
export type StatusTransaksi = 'Lunas' | 'Pending';

export interface TransaksiKeuangan {
  id: string;
  kode: string;
  tanggal: string;
  jenis: JenisTransaksi;
  kategori: KategoriKeuangan;
  uraian: string;
  nominal: number;
  metode: MetodeBayar;
  status: StatusTransaksi;
  isDemo?: boolean;
  createdBy?: string;
}

export type BidangLaporan =
  | 'Kesiswaan & Tahfidz'
  | 'Kurikulum & Pembelajaran'
  | 'Sarana & Prasarana'
  | 'Keuangan & Administrasi';

export type StatusLaporan = 'Terpublikasi' | 'Draf';

export interface LaporanEvaluasi {
  id: string;
  judul: string;
  bidang: BidangLaporan;
  periode: string;
  ringkasan: string;
  status: StatusLaporan;
  penulis: string;
  isDemo?: boolean;
  createdBy?: string;
}

export interface MateriPembelajaran {
  id: string;
  judul: string;
  deskripsi: string;
  kelas: string;
  mataPelajaran: string;
  tanggalPublikasi: string;
  namaFile?: string;
  tipeFile?: string;
  fileData?: string;
  tautanUrl?: string;
  guruUid: string;
  guruNama: string;
  isDemo?: boolean;
  createdBy?: string;
}

export interface TugasItem {
  id: string;
  judul: string;
  deskripsi: string;
  kelas: string;
  mataPelajaran: string;
  tanggalPemberian: string;
  batasPengumpulan: string;
  namaLampiran?: string;
  tipeLampiran?: string;
  lampiranData?: string;
  tautanLampiran?: string;
  guruUid: string;
  guruNama: string;
  isDemo?: boolean;
  createdBy?: string;
}

export type StatusTugas =
  | 'Belum Dikerjakan'
  | 'Sudah Dikumpulkan'
  | 'Terlambat'
  | 'Sudah Dinilai';

export interface PengumpulanTugas {
  id: string;
  tugasId: string;
  tugasJudul: string;
  kelas: string;
  mataPelajaran: string;
  siswaUid: string;
  siswaNama: string;
  siswaNisn: string;
  catatan: string;
  namaFile: string;
  tipeFile: string;
  fileData?: string;
  tautanUrl?: string;
  waktuPengumpulan: string;
  status: 'Sudah Dikumpulkan' | 'Terlambat' | 'Sudah Dinilai';
  isDemo?: boolean;
  createdBy?: string;
}

export interface PenilaianTugas {
  id: string;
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
  guruUid: string;
  guruNama: string;
  tanggalNilai: string;
  isDemo?: boolean;
  createdBy?: string;
}

export type StatusKehadiran = 'Hadir' | 'Izin' | 'Sakit' | 'Alpa';

export interface KehadiranSiswa {
  id: string;
  tanggal: string;
  kelas: string;
  mataPelajaran: string;
  siswaId: string;
  siswaUid: string;
  siswaNama: string;
  siswaNisn: string;
  status: StatusKehadiran;
  keterangan: string;
  guruUid: string;
  guruNama: string;
  isDemo?: boolean;
  createdBy?: string;
}

export interface PengumumanItem {
  id: string;
  judul: string;
  isi: string;
  tanggal: string;
  targetKelas: string;
  targetPeran: 'Semua' | 'Siswa' | 'Guru';
  pembuatNama: string;
  pembuatPeran: 'admin' | 'guru';
  isDemo?: boolean;
  createdBy?: string;
}

export type KategoriNotifikasi =
  | 'Tugas Baru'
  | 'Pengumpulan Tugas'
  | 'Penilaian'
  | 'Pengumuman'
  | 'Pembelajaran';

export interface NotifikasiItem {
  id: string;
  audienceKey: string;
  kategori: KategoriNotifikasi;
  judul: string;
  pesan: string;
  linkSection: NavSection;
  refId: string;
  isRead: boolean;
  createdAtIso: string;
  isDemo?: boolean;
  createdBy?: string;
}

export type KategoriKegiatan =
  | 'Pendidikan'
  | 'Ibadah'
  | 'Pekerjaan'
  | 'Pribadi'
  | 'Organisasi'
  | 'Lainnya';

export type PrioritasKegiatan = 'Tinggi' | 'Sedang' | 'Rendah';

export type StatusKegiatan =
  | 'Belum dikerjakan'
  | 'Sedang dikerjakan'
  | 'Selesai';

export type DailyActivityTab =
  | 'ringkasan'
  | 'kegiatan'
  | 'kalender'
  | 'pengingat'
  | 'evaluasi'
  | 'laporan'
  | 'riwayat';

export interface KegiatanHarian {
  id: string;
  nama: string;
  deskripsi: string;
  tanggal: string;
  waktuMulai: string;
  waktuSelesai?: string;
  kategori: KategoriKegiatan;
  prioritas: PrioritasKegiatan;
  status: StatusKegiatan;
  pengingatAktif: boolean;
  pengingatMenit: 5 | 10 | 30;
  pengingatDibaca?: boolean;
  ownerUid: string;
  ownerNama: string;
  ownerRole: UserRole;
  isDemo?: boolean;
  createdBy?: string;
}

export interface EvaluasiHarian {
  id: string;
  tanggal: string;
  kegiatanSelesai: string;
  kegiatanBelumSelesai: string;
  kendala: string;
  perbaikan: string;
  rencanaBerikutnya: string;
  ownerUid: string;
  ownerNama: string;
  ownerRole: UserRole;
  isDemo?: boolean;
  createdBy?: string;
}

export interface EduDatabase {
  siswa: Siswa[];
  guru: Guru[];
  kelas: KelasItem[];
  mataPelajaran: MataPelajaran[];
  jadwal: JadwalPelajaran[];
  sarpras: SarprasItem[];
  keuangan: TransaksiKeuangan[];
  laporan: LaporanEvaluasi[];
  materiPembelajaran: MateriPembelajaran[];
  tugas: TugasItem[];
  pengumpulanTugas: PengumpulanTugas[];
  penilaian: PenilaianTugas[];
  kehadiran: KehadiranSiswa[];
  pengumuman: PengumumanItem[];
  notifikasi: NotifikasiItem[];
  kegiatanHarian: KegiatanHarian[];
  evaluasiHarian: EvaluasiHarian[];
}
