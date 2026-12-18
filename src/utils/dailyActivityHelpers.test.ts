import test from 'node:test';
import assert from 'node:assert/strict';
import {KegiatanHarian} from '../types/edu';
import {
  buildCalendarMonthGrid,
  buildDailyActivityCsv,
  buildDailyActivityReportStats,
  buildEvaluationDraftFromDate,
  computeDailyActivitySummary,
  computeReminderAlerts,
  filterKegiatanHarian,
  formatReminderTriggerTime,
  getUpcomingKegiatan,
  sanitizeKegiatanPayload,
} from './dailyActivityHelpers';

const SAMPLE_ITEMS: KegiatanHarian[] = [
  {
    id: 'kh-1',
    nama: 'Membaca Al-Quran dan Tadabbur Pagi',
    deskripsi: 'Membaca 4 halaman setelah subuh',
    tanggal: '2026-12-14',
    waktuMulai: '05:15',
    waktuSelesai: '05:45',
    kategori: 'Ibadah',
    prioritas: 'Sedang',
    status: 'Selesai',
    pengingatAktif: true,
    pengingatMenit: 10,
    ownerUid: 'u1',
    ownerNama: 'Dela',
    ownerRole: 'admin',
  },
  {
    id: 'kh-2',
    nama: 'Merapikan Catatan Keuangan',
    deskripsi: 'Rekap pengeluaran mingguan',
    tanggal: '2026-12-14',
    waktuMulai: '09:30',
    waktuSelesai: '10:30',
    kategori: 'Pribadi',
    prioritas: 'Rendah',
    status: 'Belum dikerjakan',
    pengingatAktif: true,
    pengingatMenit: 5,
    ownerUid: 'u1',
    ownerNama: 'Dela',
    ownerRole: 'admin',
  },
  {
    id: 'kh-3',
    nama: 'Menyusun Laporan Mingguan MPI',
    deskripsi: 'Review capaian pembelajaran',
    tanggal: '2026-12-15',
    waktuMulai: '10:00',
    waktuSelesai: '12:00',
    kategori: 'Pekerjaan',
    prioritas: 'Tinggi',
    status: 'Sedang dikerjakan',
    pengingatAktif: true,
    pengingatMenit: 30,
    ownerUid: 'u1',
    ownerNama: 'Dela',
    ownerRole: 'admin',
  },
];

test('computeDailyActivitySummary computes totals and percentages accurately', () => {
  const summary = computeDailyActivitySummary(SAMPLE_ITEMS, '2026-12-14');
  assert.equal(summary.total, 3);
  assert.equal(summary.selesai, 1);
  assert.equal(summary.sedangDikerjakan, 1);
  assert.equal(summary.belumDikerjakan, 1);
  assert.equal(summary.totalBelumSelesai, 2);
  assert.equal(summary.persentaseSelesai, 33);
  assert.equal(summary.todayCount, 2);
});

test('filterKegiatanHarian filters by status, kategori, prioritas, and search term', () => {
  const onlyIbadah = filterKegiatanHarian(SAMPLE_ITEMS, {kategori: 'Ibadah'});
  assert.equal(onlyIbadah.length, 1);
  assert.equal(onlyIbadah[0].id, 'kh-1');

  const searchMatch = filterKegiatanHarian(SAMPLE_ITEMS, {search: 'keuangan'});
  assert.equal(searchMatch.length, 1);
  assert.equal(searchMatch[0].id, 'kh-2');

  const prioTinggi = filterKegiatanHarian(SAMPLE_ITEMS, {prioritas: 'Tinggi'});
  assert.equal(prioTinggi.length, 1);
  assert.equal(prioTinggi[0].id, 'kh-3');
});

test('getUpcomingKegiatan excludes completed items and past times', () => {
  const upcoming = getUpcomingKegiatan(SAMPLE_ITEMS, '2026-12-14', '09:00');
  assert.deepEqual(
    upcoming.map((i) => i.id),
    ['kh-2', 'kh-3'],
  );
});

test('computeReminderAlerts identifies triggered reminders and active list', () => {
  assert.equal(formatReminderTriggerTime('09:30', 5), '09.25 WIB');
  assert.equal(formatReminderTriggerTime('00:05', 10), '23.55 WIB');

  const alerts = computeReminderAlerts(SAMPLE_ITEMS, '2026-12-14', '09:26');
  assert.equal(alerts.activeReminders.length, 2);
  assert.equal(alerts.dueNotifications.length, 1);
  assert.equal(alerts.dueNotifications[0].kegiatan.id, 'kh-2');
  assert.equal(alerts.unreadCount, 1);
});

test('buildCalendarMonthGrid builds Monday-first grid with activity counts', () => {
  const grid = buildCalendarMonthGrid(2026, 11, SAMPLE_ITEMS); // December 2026
  assert.equal(grid.length % 7, 0);
  const dec14 = grid.find((c) => c.isoDate === '2026-12-14');
  assert.ok(dec14);
  assert.equal(dec14.inCurrentMonth, true);
  assert.equal(dec14.activities.length, 2);
});

test('buildEvaluationDraftFromDate separates completed and pending tasks', () => {
  const draft = buildEvaluationDraftFromDate(SAMPLE_ITEMS, '2026-12-14');
  assert.equal(draft.completedCount, 1);
  assert.equal(draft.pendingCount, 1);
  assert.match(draft.kegiatanSelesai, /Al-Quran/);
  assert.match(draft.kegiatanBelumSelesai, /Keuangan/);
});

test('buildDailyActivityReportStats aggregates category, priority, and periodic summaries', () => {
  const report = buildDailyActivityReportStats(SAMPLE_ITEMS, 'harian');
  assert.equal(report.byDate.length, 2);
  const ibadah = report.byCategory.find((c) => c.kategori === 'Ibadah');
  assert.equal(ibadah?.persentase, 100);
  assert.equal(report.periodicRows.length, 2);
  assert.equal(report.periodicRows[0].key, '2026-12-15');
});

test('buildDailyActivityCsv and sanitizeKegiatanPayload respect formatting and limits', () => {
  const csv = buildDailyActivityCsv(SAMPLE_ITEMS);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.match(csv, /"Merapikan Catatan Keuangan"/);

  const longTitle = 'A'.repeat(200);
  const sanitized = sanitizeKegiatanPayload({
    ...SAMPLE_ITEMS[0],
    nama: `  ${longTitle}  `,
  });
  assert.equal(sanitized.nama.length, 140);
});
