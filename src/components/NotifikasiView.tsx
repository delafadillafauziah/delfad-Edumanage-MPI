import {ArrowRight, Bell, CheckCheck, Clock} from 'lucide-react';
import {useMemo, useState} from 'react';
import {
  EduDatabase,
  KategoriNotifikasi,
  NavSection,
  NotifikasiItem,
  UserProfile,
  UserRole,
} from '../types/edu';
import {
  formatDateTimeIndo,
  getDeadlineUrgency,
} from '../utils/eduHelpers';

interface NotifikasiViewProps {
  data: EduDatabase;
  profile: UserProfile;
  activeRole: UserRole;
  onMarkRead: (notif: NotifikasiItem) => Promise<void>;
  onNavigateSection: (section: NavSection, contextTugasId?: string) => void;
}

const KATEGORI_LIST: KategoriNotifikasi[] = [
  'Tugas Baru',
  'Pengumpulan Tugas',
  'Penilaian',
  'Pengumuman',
  'Pembelajaran',
];

function formatAudienceLabel(audienceKey: string): string {
  if (audienceKey === 'role:guru') return 'Untuk Guru';
  if (audienceKey === 'kelas:Semua Kelas') return 'Semua Kelas';
  if (audienceKey.startsWith('kelas:')) {
    return `Kelas ${audienceKey.slice('kelas:'.length)}`;
  }
  if (audienceKey.startsWith('user:')) return 'Pribadi Siswa/Guru';
  return audienceKey;
}

export function NotifikasiView({
  data,
  profile,
  activeRole,
  onMarkRead,
  onNavigateSection,
}: NotifikasiViewProps) {
  const isSiswa = activeRole === 'siswa';
  const siswaKelas = profile.kelasSiswa || 'X Tahfidz';
  const [filterKategori, setFilterKategori] = useState<string>('Semua');

  const roleScopedNotifs = useMemo(() => {
    return data.notifikasi
      .filter((n) => {
        if (activeRole === 'admin') {
          return filterKategori === 'Semua' || n.kategori === filterKategori;
        }
        if (isSiswa) {
          return (
            n.audienceKey === `user:${profile.uid}` ||
            n.audienceKey === 'kelas:Semua Kelas' ||
            n.audienceKey === `kelas:${siswaKelas}`
          );
        }
        return (
          n.audienceKey === `user:${profile.uid}` ||
          n.audienceKey === 'role:guru' ||
          n.audienceKey === 'kelas:Semua Kelas'
        );
      })
      .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
  }, [data.notifikasi, activeRole, filterKategori, isSiswa, profile.uid, siswaKelas]);

  // Live deadline alerts for Siswa (unsubmitted tasks approaching or past deadline)
  const deadlineReminders = useMemo(() => {
    if (!isSiswa) return [];
    return data.tugas
      .filter((t) => t.kelas === siswaKelas)
      .filter(
        (t) =>
          !data.pengumpulanTugas.some(
            (p) => p.tugasId === t.id && p.siswaUid === profile.uid,
          ),
      )
      .map((t) => ({
        tugas: t,
        urgency: getDeadlineUrgency(t.batasPengumpulan),
      }))
      .filter((item) => item.urgency.isSoon || item.urgency.isOverdue);
  }, [isSiswa, data.tugas, data.pengumpulanTugas, siswaKelas, profile.uid]);

  const unreadCount = roleScopedNotifs.filter((n) => !n.isRead).length;

  const handleMarkAllRead = async () => {
    const unread = roleScopedNotifs.filter((n) => !n.isRead);
    await Promise.all(unread.map((n) => onMarkRead(n)));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-bold text-white sm:text-2xl">
            Pusat Notifikasi
          </h1>
          <p className="text-xs text-slate-400 sm:text-sm">
            {isSiswa
              ? 'Pemberitahuan tugas baru, pengingat batas waktu pengumpulan, penilaian, dan pengumuman.'
              : activeRole === 'admin'
                ? 'Pantau seluruh notifikasi akademik, pengumpulan tugas, penilaian, dan pengumuman lintas kelas.'
                : 'Pemberitahuan pengumpulan tugas siswa, informasi pembelajaran, dan aktivitas akademik.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {activeRole === 'admin' && (
            <select
              value={filterKategori}
              onChange={(e) => setFilterKategori(e.target.value)}
              aria-label="Filter kategori notifikasi"
              className="rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-xs text-white focus:border-[#EC4899] focus:outline-none sm:text-sm"
            >
              <option value="Semua">Semua Kategori</option>
              {KATEGORI_LIST.map((kat) => (
                <option key={kat} value={kat}>
                  {kat}
                </option>
              ))}
            </select>
          )}
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-2 rounded-xl border border-[#EC4899]/40 bg-[#1A1320] px-4 py-2 text-xs font-semibold text-[#FBCFE8] hover:bg-[#BE185D]/25 whitespace-nowrap shrink-0"
            >
              <CheckCheck className="h-4 w-4 text-[#F472B6]" />
              <span>Tandai Semua Dibaca ({unreadCount})</span>
            </button>
          )}
        </div>
      </div>

      {isSiswa && deadlineReminders.length > 0 && (
        <div className="space-y-2.5 rounded-2xl border border-amber-500/35 bg-[#1A1412] p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
            <Clock className="h-4 w-4" />
            <span>Pengingat Batas Waktu Pengumpulan Tugas</span>
          </div>
          <div className="space-y-2">
            {deadlineReminders.map(({tugas, urgency}) => (
              <div
                key={tugas.id}
                className="flex flex-col gap-2 rounded-xl border border-white/10 bg-black/35 p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white">
                    {tugas.judul} · {tugas.mataPelajaran}
                  </p>
                  <p className="font-mono text-[11px] text-amber-200/85 tabular-nums">
                    Batas: {formatDateTimeIndo(tugas.batasPengumpulan)} (
                    {urgency.label})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateSection('pengumpulan', tugas.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95 whitespace-nowrap shrink-0"
                >
                  <span>Kumpulkan Sekarang</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {roleScopedNotifs.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#12121A] px-6 py-12 text-center">
          <Bell className="mx-auto h-9 w-9 text-[#F472B6]/70" />
          <h2 className="mt-3 font-display text-base font-semibold text-white">
            Belum Ada Notifikasi
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Aktivitas terbaru terkait materi, tugas, pengumpulan, nilai, dan
            pengumuman akan muncul di sini.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {roleScopedNotifs.map((n) => (
            <div
              key={n.id}
              className={`flex flex-col gap-3 rounded-2xl border p-4 transition-colors sm:flex-row sm:items-center sm:justify-between ${
                n.isRead
                  ? 'border-white/10 bg-[#12121A]'
                  : 'border-[#EC4899]/40 bg-[#18121E]'
              }`}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                  {!n.isRead && (
                    <span
                      className="h-2 w-2 rounded-full bg-[#EC4899]"
                      aria-label="Belum dibaca"
                    />
                  )}
                  <span className="font-semibold text-[#F472B6]">
                    {n.kategori}
                  </span>
                  {activeRole === 'admin' && (
                    <>
                      <span className="text-slate-600">·</span>
                      <span className="text-[#E9D5FF]">
                        {formatAudienceLabel(n.audienceKey)}
                      </span>
                    </>
                  )}
                  <span className="text-slate-600">·</span>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {formatDateTimeIndo(n.createdAtIso)}
                  </span>
                </div>
                <p className="font-display text-sm font-semibold text-white">
                  {n.judul}
                  {n.isDemo && (
                    <span className="ml-2 text-[10px] font-medium text-[#F472B6]">
                      (Contoh)
                    </span>
                  )}
                </p>
                <p className="text-xs leading-relaxed text-slate-300">
                  {n.pesan}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => onMarkRead(n)}
                    className="rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap"
                  >
                    Tandai Dibaca
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (!n.isRead) onMarkRead(n);
                    onNavigateSection(n.linkSection);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95 whitespace-nowrap"
                >
                  <span>Buka</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
