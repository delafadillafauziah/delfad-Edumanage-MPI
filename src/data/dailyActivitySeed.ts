import {EvaluasiHarian, KegiatanHarian, UserProfile} from '../types/edu';
import {getLocalIsoDate} from '../utils/dailyActivityHelpers';

export function buildStarterDailyActivities(
  profile: UserProfile,
  baseDateIso: string = getLocalIsoDate(),
): {
  kegiatan: Array<Omit<KegiatanHarian, 'id'>>;
  evaluasi: Array<Omit<EvaluasiHarian, 'id'>>;
} {
  const shiftDate = (daysOffset: number): string => {
    const d = new Date(`${baseDateIso}T12:00:00`);
    d.setDate(d.getDate() + daysOffset);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const today = shiftDate(0);
  const yesterday = shiftDate(-1);
  const twoDaysAgo = shiftDate(-2);
  const threeDaysAgo = shiftDate(-3);
  const tomorrow = shiftDate(1);

  const ownerBase = {
    ownerUid: profile.uid,
    ownerNama: profile.displayName,
    ownerRole: profile.role,
    isDemo: true,
  };

  const kegiatan: Array<Omit<KegiatanHarian, 'id'>> = [
    {
      ...ownerBase,
      nama: "Membaca Al-Qur'an dan Tadabbur Pagi",
      deskripsi:
        "Membaca 4 halaman Al-Qur'an setelah subuh beserta catatan tadabbur singkat.",
      tanggal: today,
      waktuMulai: '05:15',
      waktuSelesai: '05:45',
      kategori: 'Ibadah',
      prioritas: 'Tinggi',
      status: 'Selesai',
      pengingatAktif: true,
      pengingatMenit: 10,
      pengingatDibaca: true,
    },
    {
      ...ownerBase,
      nama: 'Merapikan Catatan Keuangan dan Kebutuhan Pribadi',
      deskripsi:
        'Mencatat pengeluaran mingguan dan menyusun alokasi anggaran pekan depan.',
      tanggal: today,
      waktuMulai: '09:30',
      waktuSelesai: '10:30',
      kategori: 'Pribadi',
      prioritas: 'Rendah',
      status: 'Belum dikerjakan',
      pengingatAktif: true,
      pengingatMenit: 5,
      pengingatDibaca: false,
    },
    {
      ...ownerBase,
      nama: 'Membaca Materi Pembelajaran Manajemen Pendidikan Islam',
      deskripsi:
        'Mengkaji konsep Planning, Organizing, Actuating, Controlling, dan Muhasabah.',
      tanggal: today,
      waktuMulai: '13:30',
      waktuSelesai: '15:00',
      kategori: 'Pendidikan',
      prioritas: 'Sedang',
      status: 'Sedang dikerjakan',
      pengingatAktif: true,
      pengingatMenit: 10,
      pengingatDibaca: false,
    },
    {
      ...ownerBase,
      nama: 'Membeli Perlengkapan Ibadah dan Kebutuhan Rumah',
      deskripsi: 'Belanja kebutuhan rutin rumah tangga dan perlengkapan kajian.',
      tanggal: today,
      waktuMulai: '16:00',
      waktuSelesai: '17:30',
      kategori: 'Lainnya',
      prioritas: 'Rendah',
      status: 'Belum dikerjakan',
      pengingatAktif: true,
      pengingatMenit: 30,
      pengingatDibaca: false,
    },
    {
      ...ownerBase,
      nama: 'Mengevaluasi Kegiatan Harian dan Menyusun Rencana Besok',
      deskripsi:
        'Muhasabah capaian hari ini serta menyusun skala prioritas jadwal esok hari.',
      tanggal: today,
      waktuMulai: '20:30',
      waktuSelesai: '21:15',
      kategori: 'Lainnya',
      prioritas: 'Sedang',
      status: 'Belum dikerjakan',
      pengingatAktif: true,
      pengingatMenit: 10,
      pengingatDibaca: false,
    },
    {
      ...ownerBase,
      nama: 'Melaksanakan Ibadah Shalat Dhuha dan Dzikir Pagi',
      deskripsi:
        "Meluangkan waktu pagi untuk shalat sunnah dhuha dan dzikir al-ma'tsurat.",
      tanggal: yesterday,
      waktuMulai: '07:00',
      waktuSelesai: '07:30',
      kategori: 'Ibadah',
      prioritas: 'Sedang',
      status: 'Selesai',
      pengingatAktif: true,
      pengingatMenit: 10,
      pengingatDibaca: true,
    },
    {
      ...ownerBase,
      nama: 'Menyelesaikan Pekerjaan Review Laporan Mingguan',
      deskripsi:
        'Menyusun pengecekan akhir dokumen progres mingguan sebelum diserahkan.',
      tanggal: yesterday,
      waktuMulai: '10:00',
      waktuSelesai: '12:30',
      kategori: 'Pekerjaan',
      prioritas: 'Tinggi',
      status: 'Selesai',
      pengingatAktif: true,
      pengingatMenit: 10,
      pengingatDibaca: true,
    },
    {
      ...ownerBase,
      nama: 'Koordinasi Persiapan Bakti Sosial Organisasi',
      deskripsi:
        'Diskusi pembagian logistik, transportasi, dan konfirmasi relawan lapangan.',
      tanggal: twoDaysAgo,
      waktuMulai: '14:00',
      waktuSelesai: '15:30',
      kategori: 'Organisasi',
      prioritas: 'Sedang',
      status: 'Selesai',
      pengingatAktif: true,
      pengingatMenit: 30,
      pengingatDibaca: true,
    },
    {
      ...ownerBase,
      nama: 'Berolahraga Sore dan Peregangan Ringan',
      deskripsi: 'Latihan kardio ringan selama 35 menit untuk menjaga stamina.',
      tanggal: threeDaysAgo,
      waktuMulai: '16:30',
      waktuSelesai: '17:15',
      kategori: 'Pribadi',
      prioritas: 'Rendah',
      status: 'Selesai',
      pengingatAktif: true,
      pengingatMenit: 10,
      pengingatDibaca: true,
    },
    {
      ...ownerBase,
      nama: 'Menyiapkan Bahan Presentasi Evaluasi Pembelajaran',
      deskripsi: 'Menyiapkan materi paparan evaluasi kinerja dan grafik pencapaian.',
      tanggal: tomorrow,
      waktuMulai: '08:30',
      waktuSelesai: '10:00',
      kategori: 'Pendidikan',
      prioritas: 'Tinggi',
      status: 'Belum dikerjakan',
      pengingatAktif: true,
      pengingatMenit: 30,
      pengingatDibaca: false,
    },
  ];

  const evaluasi: Array<Omit<EvaluasiHarian, 'id'>> = [
    {
      ...ownerBase,
      tanggal: yesterday,
      kegiatanSelesai:
        'Melaksanakan ibadah shalat dhuha, dzikir pagi, serta menyelesaikan review laporan mingguan tepat waktu.',
      kegiatanBelumSelesai: 'Penataan arsip surat masuk masih tersisa sebagian.',
      kendala:
        'Waktu pengecekan angka laporan lebih lama dari perkiraan semula.',
      perbaikan:
        'Menyediakan template pengecekan otomatis dan membatasi distraksi notifikasi.',
      rencanaBerikutnya:
        'Menuntaskan catatan keuangan pribadi dan memperdalam materi Manajemen Pendidikan Islam.',
    },
    {
      ...ownerBase,
      tanggal: twoDaysAgo,
      kegiatanSelesai:
        'Koordinasi persiapan bakti sosial organisasi bersama panitia berjalan lancar.',
      kegiatanBelumSelesai: 'Konfirmasi dua relawan transportasi luar kota.',
      kendala:
        'Rapat dimulai mundur 15 menit karena menunggu beberapa peserta.',
      perbaikan:
        'Mengirim pengingat agenda rapat 30 menit sebelumnya agar lebih disiplin.',
      rencanaBerikutnya:
        'Melaksanakan shalat dhuha pagi dan menyelesaikan review laporan mingguan.',
    },
  ];

  return {kegiatan, evaluasi};
}
