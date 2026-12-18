import {
  EvaluasiHarian,
  KategoriKegiatan,
  KegiatanHarian,
  PrioritasKegiatan,
  StatusKegiatan,
} from '../types/edu';

export const KATEGORI_KEGIATAN_OPTIONS: KategoriKegiatan[] = [
  'Pendidikan',
  'Ibadah',
  'Pekerjaan',
  'Pribadi',
  'Organisasi',
  'Lainnya',
];

export const PRIORITAS_KEGIATAN_OPTIONS: PrioritasKegiatan[] = [
  'Tinggi',
  'Sedang',
  'Rendah',
];

export const STATUS_KEGIATAN_OPTIONS: StatusKegiatan[] = [
  'Belum dikerjakan',
  'Sedang dikerjakan',
  'Selesai',
];

export const REMINDER_MINUTES_OPTIONS: Array<5 | 10 | 30> = [5, 10, 30];

export function getLocalIsoDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLocalTimeHHMM(date: Date = new Date()): string {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function formatLongDateIndo(isoDate: string): string {
  if (!isoDate) return '-';
  const parsed = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(parsed);
}

export function formatShortDateIndo(isoDate: string): string {
  if (!isoDate) return '-';
  const parsed = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function formatReminderTriggerTime(
  waktuMulai: string,
  menitSebelum: number,
): string {
  const [hStr, mStr] = waktuMulai.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return waktuMulai;
  let totalMin = h * 60 + m - menitSebelum;
  if (totalMin < 0) totalMin += 24 * 60;
  const hh = String(Math.floor(totalMin / 60) % 24).padStart(2, '0');
  const mm = String(totalMin % 60).padStart(2, '0');
  return `${hh}.${mm} WIB`;
}

export function sortKegiatanByDateTime(
  items: KegiatanHarian[],
  direction: 'asc' | 'desc' = 'asc',
): KegiatanHarian[] {
  return [...items].sort((a, b) => {
    const keyA = `${a.tanggal}T${a.waktuMulai || '00:00'}`;
    const keyB = `${b.tanggal}T${b.waktuMulai || '00:00'}`;
    return direction === 'asc'
      ? keyA.localeCompare(keyB)
      : keyB.localeCompare(keyA);
  });
}

export interface DailyActivitySummary {
  total: number;
  selesai: number;
  sedangDikerjakan: number;
  belumDikerjakan: number;
  totalBelumSelesai: number;
  persentaseSelesai: number;
  todayCount: number;
}

export function computeDailyActivitySummary(
  items: KegiatanHarian[],
  todayIso: string,
): DailyActivitySummary {
  const total = items.length;
  const selesai = items.filter((i) => i.status === 'Selesai').length;
  const sedangDikerjakan = items.filter(
    (i) => i.status === 'Sedang dikerjakan',
  ).length;
  const belumDikerjakan = items.filter(
    (i) => i.status === 'Belum dikerjakan',
  ).length;
  const totalBelumSelesai = total - selesai;
  const persentaseSelesai =
    total > 0 ? Math.round((selesai / total) * 100) : 0;
  const todayCount = items.filter((i) => i.tanggal === todayIso).length;

  return {
    total,
    selesai,
    sedangDikerjakan,
    belumDikerjakan,
    totalBelumSelesai,
    persentaseSelesai,
    todayCount,
  };
}

export interface KegiatanFilterOptions {
  search?: string;
  status?: 'Semua' | StatusKegiatan;
  kategori?: 'Semua' | KategoriKegiatan;
  prioritas?: 'Semua' | PrioritasKegiatan;
}

export function filterKegiatanHarian(
  items: KegiatanHarian[],
  filters: KegiatanFilterOptions,
): KegiatanHarian[] {
  const q = (filters.search || '').trim().toLowerCase();
  return sortKegiatanByDateTime(
    items.filter((item) => {
      if (filters.status && filters.status !== 'Semua' && item.status !== filters.status) {
        return false;
      }
      if (
        filters.kategori &&
        filters.kategori !== 'Semua' &&
        item.kategori !== filters.kategori
      ) {
        return false;
      }
      if (
        filters.prioritas &&
        filters.prioritas !== 'Semua' &&
        item.prioritas !== filters.prioritas
      ) {
        return false;
      }
      if (q) {
        const hay = `${item.nama} ${item.deskripsi} ${item.kategori}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }),
    'desc',
  );
}

export function getUpcomingKegiatan(
  items: KegiatanHarian[],
  todayIso: string,
  nowTimeHHMM: string,
  limitCount: number = 5,
): KegiatanHarian[] {
  const currentKey = `${todayIso}T${nowTimeHHMM}`;
  const upcoming = items.filter((item) => {
    if (item.status === 'Selesai') return false;
    const itemKey = `${item.tanggal}T${item.waktuMulai || '00:00'}`;
    return itemKey >= currentKey;
  });
  return sortKegiatanByDateTime(upcoming, 'asc').slice(0, limitCount);
}

export interface ReminderAlertItem {
  kegiatan: KegiatanHarian;
  triggerLabel: string;
  isDueNow: boolean;
  isRead: boolean;
}

export function computeReminderAlerts(
  items: KegiatanHarian[],
  todayIso: string,
  nowTimeHHMM: string,
): {
  activeReminders: KegiatanHarian[];
  dueNotifications: ReminderAlertItem[];
  unreadCount: number;
} {
  const activeReminders = sortKegiatanByDateTime(
    items.filter((i) => i.pengingatAktif && i.status !== 'Selesai'),
    'asc',
  );

  const [nowH, nowM] = nowTimeHHMM.split(':').map(Number);
  const nowMinutes = (nowH || 0) * 60 + (nowM || 0);

  const dueNotifications: ReminderAlertItem[] = [];

  for (const item of activeReminders) {
    if (item.tanggal < todayIso) {
      dueNotifications.push({
        kegiatan: item,
        triggerLabel: `${formatShortDateIndo(item.tanggal)}, ${formatReminderTriggerTime(item.waktuMulai, item.pengingatMenit)}`,
        isDueNow: true,
        isRead: Boolean(item.pengingatDibaca),
      });
    } else if (item.tanggal === todayIso) {
      const [h, m] = (item.waktuMulai || '00:00').split(':').map(Number);
      const startMinutes = (h || 0) * 60 + (m || 0);
      const triggerMinutes = startMinutes - item.pengingatMenit;
      if (nowMinutes >= triggerMinutes) {
        dueNotifications.push({
          kegiatan: item,
          triggerLabel: `${formatShortDateIndo(item.tanggal)}, ${formatReminderTriggerTime(item.waktuMulai, item.pengingatMenit)}`,
          isDueNow: true,
          isRead: Boolean(item.pengingatDibaca),
        });
      }
    }
  }

  const unreadCount = dueNotifications.filter((n) => !n.isRead).length;

  return {
    activeReminders,
    dueNotifications,
    unreadCount,
  };
}

export interface CalendarCell {
  isoDate: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  activities: KegiatanHarian[];
}

export function buildCalendarMonthGrid(
  year: number,
  monthIndex: number, // 0..11
  items: KegiatanHarian[],
): CalendarCell[] {
  const byDate = new Map<string, KegiatanHarian[]>();
  for (const item of items) {
    const list = byDate.get(item.tanggal) || [];
    list.push(item);
    byDate.set(item.tanggal, list);
  }

  const firstDay = new Date(year, monthIndex, 1);
  // Monday-first: Mon=0 .. Sun=6
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  const cells: CalendarCell[] = [];
  for (let i = 0; i < totalCells; i += 1) {
    const cellDate = new Date(year, monthIndex, 1 - startOffset + i);
    const isoDate = getLocalIsoDate(cellDate);
    cells.push({
      isoDate,
      dayNumber: cellDate.getDate(),
      inCurrentMonth: cellDate.getMonth() === monthIndex,
      activities: sortKegiatanByDateTime(byDate.get(isoDate) || [], 'asc'),
    });
  }
  return cells;
}

export function buildEvaluationDraftFromDate(
  items: KegiatanHarian[],
  dateIso: string,
): {
  kegiatanSelesai: string;
  kegiatanBelumSelesai: string;
  completedCount: number;
  pendingCount: number;
} {
  const dayItems = sortKegiatanByDateTime(
    items.filter((i) => i.tanggal === dateIso),
    'asc',
  );
  const completed = dayItems.filter((i) => i.status === 'Selesai');
  const pending = dayItems.filter((i) => i.status !== 'Selesai');

  return {
    kegiatanSelesai:
      completed.length > 0
        ? completed.map((i) => `- ${i.nama} (${i.waktuMulai})`).join('\n')
        : 'Belum ada kegiatan yang berstatus selesai pada tanggal ini.',
    kegiatanBelumSelesai:
      pending.length > 0
        ? pending
            .map((i) => `- ${i.nama} (${i.waktuMulai} · ${i.status})`)
            .join('\n')
        : 'Seluruh kegiatan pada tanggal ini telah diselesaikan.',
    completedCount: completed.length,
    pendingCount: pending.length,
  };
}

export interface DailyReportRow {
  key: string;
  label: string;
  total: number;
  selesai: number;
  sedangDikerjakan: number;
  belumDikerjakan: number;
  persentase: number;
}

function getIsoWeekKey(isoDate: string): {key: string; label: string} {
  const d = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(d.getTime())) return {key: isoDate, label: isoDate};
  const day = (d.getDay() + 6) % 7; // Mon=0
  const monday = new Date(d);
  monday.setDate(d.getDate() - day);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  const monIso = getLocalIsoDate(monday);
  const sunIso = getLocalIsoDate(sunday);
  return {
    key: monIso,
    label: `${formatShortDateIndo(monIso)} – ${formatShortDateIndo(sunIso)}`,
  };
}

export function buildDailyActivityReportStats(
  items: KegiatanHarian[],
  periodMode: 'harian' | 'mingguan' | 'bulanan',
) {
  const dateMap = new Map<string, {total: number; selesai: number}>();
  for (const item of items) {
    const cur = dateMap.get(item.tanggal) || {total: 0, selesai: 0};
    cur.total += 1;
    if (item.status === 'Selesai') cur.selesai += 1;
    dateMap.set(item.tanggal, cur);
  }
  const byDate = Array.from(dateMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([tanggal, stats]) => ({
      tanggal,
      shortLabel: `${tanggal.slice(8, 10)}/${tanggal.slice(5, 7)}`,
      total: stats.total,
      selesai: stats.selesai,
    }));

  const byCategory = KATEGORI_KEGIATAN_OPTIONS.map((kat) => {
    const matching = items.filter((i) => i.kategori === kat);
    const selesai = matching.filter((i) => i.status === 'Selesai').length;
    const total = matching.length;
    return {
      kategori: kat,
      total,
      selesai,
      persentase: total > 0 ? Math.round((selesai / total) * 100) : 0,
    };
  });

  const byPriority = PRIORITAS_KEGIATAN_OPTIONS.map((prio) => {
    const matching = items.filter((i) => i.prioritas === prio);
    const selesai = matching.filter((i) => i.status === 'Selesai').length;
    const total = matching.length;
    return {
      prioritas: prio,
      total,
      selesai,
      persentase: total > 0 ? Math.round((selesai / total) * 100) : 0,
    };
  });

  const bucketMap = new Map<
    string,
    {
      label: string;
      total: number;
      selesai: number;
      sedangDikerjakan: number;
      belumDikerjakan: number;
    }
  >();

  for (const item of items) {
    let key = item.tanggal;
    let label = new Intl.DateTimeFormat('id-ID', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(`${item.tanggal}T12:00:00`));

    if (periodMode === 'mingguan') {
      const wk = getIsoWeekKey(item.tanggal);
      key = wk.key;
      label = wk.label;
    } else if (periodMode === 'bulanan') {
      key = item.tanggal.slice(0, 7);
      const d = new Date(`${key}-01T12:00:00`);
      label = Number.isNaN(d.getTime())
        ? key
        : new Intl.DateTimeFormat('id-ID', {
            month: 'long',
            year: 'numeric',
          }).format(d);
    }

    const cur = bucketMap.get(key) || {
      label,
      total: 0,
      selesai: 0,
      sedangDikerjakan: 0,
      belumDikerjakan: 0,
    };
    cur.total += 1;
    if (item.status === 'Selesai') cur.selesai += 1;
    else if (item.status === 'Sedang dikerjakan') cur.sedangDikerjakan += 1;
    else cur.belumDikerjakan += 1;
    bucketMap.set(key, cur);
  }

  const periodicRows: DailyReportRow[] = Array.from(bucketMap.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([key, row]) => ({
      key,
      label: row.label,
      total: row.total,
      selesai: row.selesai,
      sedangDikerjakan: row.sedangDikerjakan,
      belumDikerjakan: row.belumDikerjakan,
      persentase: row.total > 0 ? Math.round((row.selesai / row.total) * 100) : 0,
    }));

  return {
    byDate,
    byCategory,
    byPriority,
    periodicRows,
  };
}

export function buildDailyActivityCsv(items: KegiatanHarian[]): string {
  const escape = (val: string) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const headers = [
    'Tanggal',
    'Waktu Mulai',
    'Waktu Selesai',
    'Nama Kegiatan',
    'Kategori',
    'Prioritas',
    'Status',
    'Pengingat',
    'Deskripsi',
  ];
  const rows = sortKegiatanByDateTime(items, 'desc').map((item) => [
    item.tanggal,
    item.waktuMulai,
    item.waktuSelesai || '-',
    item.nama,
    item.kategori,
    item.prioritas,
    item.status,
    item.pengingatAktif ? `${item.pengingatMenit} menit sebelum` : 'Tidak aktif',
    item.deskripsi,
  ]);
  return `\uFEFF${[headers, ...rows].map((r) => r.map(escape).join(',')).join('\n')}`;
}

export function sanitizeKegiatanPayload(
  input: Omit<KegiatanHarian, 'id'>,
): Omit<KegiatanHarian, 'id'> {
  return {
    ...input,
    nama: input.nama.trim().slice(0, 140),
    deskripsi: (input.deskripsi || '').trim().slice(0, 800),
    tanggal: input.tanggal.trim().slice(0, 20),
    waktuMulai: input.waktuMulai.trim().slice(0, 10),
    waktuSelesai: input.waktuSelesai?.trim()
      ? input.waktuSelesai.trim().slice(0, 10)
      : '',
    ownerUid: input.ownerUid.slice(0, 128),
    ownerNama: input.ownerNama.slice(0, 120),
  };
}

export function sanitizeEvaluasiPayload(
  input: Omit<EvaluasiHarian, 'id'>,
): Omit<EvaluasiHarian, 'id'> {
  return {
    ...input,
    tanggal: input.tanggal.trim().slice(0, 20),
    kegiatanSelesai: input.kegiatanSelesai.trim().slice(0, 1200),
    kegiatanBelumSelesai: input.kegiatanBelumSelesai.trim().slice(0, 1200),
    kendala: input.kendala.trim().slice(0, 1000),
    perbaikan: input.perbaikan.trim().slice(0, 1000),
    rencanaBerikutnya: input.rencanaBerikutnya.trim().slice(0, 1000),
    ownerUid: input.ownerUid.slice(0, 128),
    ownerNama: input.ownerNama.slice(0, 120),
  };
}
