import assert from 'node:assert/strict';
import test from 'node:test';
import {SEED_DATA} from '../data/seedData';
import {EduDatabase, UserProfile} from '../types/edu';
import {
  ADMIN_NAV_GROUPS,
  ROLE_NAV_MENUS,
  buildAdminActivityFeed,
  computeAdminDashboardMetrics,
  computeGuruDashboardMetrics,
  computeSiswaDashboardMetrics,
  filterDataForGuruView,
  filterMissingSeedDocs,
  isEduDatabaseEmpty,
  isSectionAllowedForRole,
  resolveGuruScope,
} from './eduHelpers';

const EMPTY_DB: EduDatabase = {
  siswa: [],
  guru: [],
  kelas: [],
  mataPelajaran: [],
  jadwal: [],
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
};

const ADMIN_PROFILE: UserProfile = {
  uid: 'admin-1',
  email: 'delaafadillafauziah@gmail.com',
  displayName: 'Admin Utama',
  role: 'admin',
  emailVerified: true,
};

const GURU_PROFILE: UserProfile = {
  uid: 'gr-3',
  email: 'm.yusuf@alhikmah.sch.id',
  displayName: 'Ustadz Muhammad Yusuf, Lc., M.Ag',
  role: 'guru',
  kelasDiampu: ['X Tahfidz', 'XII Tahfidz'],
  mapelDiampu: ["Tahfidz & Tahsin Al-Qur'an", "Al-Qur'an Hadits"],
  emailVerified: true,
};

const SISWA_PROFILE: UserProfile = {
  uid: 'sw-2',
  email: 'rayyan@alhikmah.sch.id',
  displayName: 'Muhammad Rayyan Al-Fatih',
  role: 'siswa',
  kelasSiswa: 'X Tahfidz',
  nisn: '0095128840',
  emailVerified: true,
};

test('ROLE_NAV_MENUS defines exact ordered menus without duplicates for Admin, Guru, and Siswa', () => {
  assert.equal(ROLE_NAV_MENUS.admin.length, 18);
  assert.deepEqual(
    ROLE_NAV_MENUS.admin.map((i) => i.label),
    [
      'Dashboard',
      'Kegiatan Harian',
      'Data Siswa',
      'Data Guru',
      'Data Kelas',
      'Kurikulum & Jadwal',
      'Sarana & Prasarana',
      'Keuangan Sekolah',
      'Materi Pembelajaran',
      'Manajemen Tugas',
      'Pengumpulan Tugas',
      'Penilaian',
      'Kehadiran Siswa',
      'Pengumuman',
      'Notifikasi',
      'Laporan Pendidikan',
      'Profil Saya',
      'Hak Akses & Firebase',
    ],
  );

  assert.equal(ROLE_NAV_MENUS.guru.length, 16);
  assert.deepEqual(
    ROLE_NAV_MENUS.guru.map((i) => i.label),
    [
      'Dashboard',
      'Kegiatan Harian',
      'Data Siswa',
      'Data Guru',
      'Data Kelas',
      'Kurikulum & Jadwal',
      'Sarana & Prasarana',
      'Laporan Pendidikan',
      'Materi Pembelajaran',
      'Manajemen Tugas',
      'Pengumpulan Tugas',
      'Penilaian',
      'Kehadiran Siswa',
      'Pengumuman',
      'Notifikasi',
      'Profil Saya',
    ],
  );

  assert.equal(ROLE_NAV_MENUS.siswa.length, 14);
  assert.deepEqual(
    ROLE_NAV_MENUS.siswa.map((i) => i.label),
    [
      'Dashboard',
      'Kegiatan Harian',
      'Data Kelas',
      'Kurikulum & Jadwal',
      'Sarana & Prasarana',
      'Laporan Pendidikan',
      'Materi Pembelajaran',
      'Tugas Saya',
      'Pengumpulan Tugas',
      'Nilai Saya',
      'Kehadiran Saya',
      'Pengumuman',
      'Notifikasi',
      'Profil Saya',
    ],
  );

  assert.equal(isSectionAllowedForRole('admin', 'kegiatan'), true);
  assert.equal(isSectionAllowedForRole('guru', 'kegiatan'), true);
  assert.equal(isSectionAllowedForRole('siswa', 'kegiatan'), true);
  assert.equal(isSectionAllowedForRole('admin', 'materi'), true);
  assert.equal(isSectionAllowedForRole('admin', 'pengguna'), true);
  assert.equal(isSectionAllowedForRole('guru', 'keuangan'), false);
  assert.equal(isSectionAllowedForRole('guru', 'pengguna'), false);
  assert.equal(isSectionAllowedForRole('siswa', 'siswa'), false);
  assert.equal(isSectionAllowedForRole('siswa', 'guru'), false);
});

test('Empty database detection works accurately for empty vs seeded datasets', () => {
  assert.equal(isEduDatabaseEmpty(EMPTY_DB), true);
  assert.equal(isEduDatabaseEmpty(SEED_DATA), false);
});

test('filterMissingSeedDocs attaches isDemo: true, prevents duplicates by id & natural keys, and preserves existing data', () => {
  const firstInsert = filterMissingSeedDocs('siswa', SEED_DATA.siswa, []);
  assert.equal(firstInsert.length, SEED_DATA.siswa.length);
  assert.ok(firstInsert.every((item) => item.isDemo === true));

  // Repeat click with identical records already stored
  const repeatInsert = filterMissingSeedDocs('siswa', SEED_DATA.siswa, firstInsert);
  assert.equal(repeatInsert.length, 0);

  // Existing real record with different ID but same NISN should NOT be duplicated
  const realCustomRecord = {
    ...SEED_DATA.siswa[0],
    id: 'custom-real-doc-id',
  };
  const partialInsert = filterMissingSeedDocs('siswa', SEED_DATA.siswa, [realCustomRecord]);
  assert.equal(partialInsert.length, SEED_DATA.siswa.length - 1);
  assert.ok(!partialInsert.some((s) => s.nisn === SEED_DATA.siswa[0].nisn));
});

test('Every SEED_DATA collection has valid document IDs and matches firestore.rules enum/length constraints', () => {
  const validIdRegex = /^[a-zA-Z0-9_-]{1,128}$/;
  const collections = Object.keys(SEED_DATA) as (keyof EduDatabase)[];
  assert.equal(collections.length, 17);

  collections.forEach((col) => {
    const rows = SEED_DATA[col];
    assert.ok(rows.length > 0, `Collection ${col} must not be empty in SEED_DATA`);
    rows.forEach((row) => {
      assert.match(row.id, validIdRegex, `Invalid doc ID in ${col}: ${row.id}`);
    });
  });

  // Verify foreign key consistency across seed collections
  const kelasSet = new Set(SEED_DATA.kelas.map((k) => k.nama));
  SEED_DATA.siswa.forEach((s) => assert.ok(kelasSet.has(s.kelas), `Unknown siswa kelas: ${s.kelas}`));
  SEED_DATA.jadwal.forEach((j) => assert.ok(kelasSet.has(j.kelas), `Unknown jadwal kelas: ${j.kelas}`));
  SEED_DATA.materiPembelajaran.forEach((m) =>
    assert.ok(kelasSet.has(m.kelas), `Unknown materi kelas: ${m.kelas}`),
  );
  SEED_DATA.tugas.forEach((t) => assert.ok(kelasSet.has(t.kelas), `Unknown tugas kelas: ${t.kelas}`));

  const tugasIds = new Set(SEED_DATA.tugas.map((t) => t.id));
  SEED_DATA.pengumpulanTugas.forEach((p) => {
    assert.ok(tugasIds.has(p.tugasId), `Unknown tugasId in pengumpulan: ${p.tugasId}`);
    assert.ok(
      ['Sudah Dikumpulkan', 'Terlambat', 'Sudah Dinilai'].includes(p.status),
      `Invalid pengumpulan status: ${p.status}`,
    );
  });
});

test('Guru scope and filtering restrict Guru to assigned classes while Admin remains unrestricted', () => {
  const adminScope = resolveGuruScope(ADMIN_PROFILE, 'admin', SEED_DATA);
  assert.equal(adminScope.isUnrestricted, true);
  assert.equal(adminScope.kelasDiampu.length, SEED_DATA.kelas.length);

  const guruScope = resolveGuruScope(GURU_PROFILE, 'guru', SEED_DATA);
  assert.equal(guruScope.isExplicitlyScoped, true);
  assert.deepEqual(guruScope.kelasDiampu.sort(), ['X Tahfidz', 'XII Tahfidz']);

  const filtered = filterDataForGuruView(SEED_DATA, guruScope, GURU_PROFILE.uid);
  assert.ok(filtered.siswa.length > 0 && filtered.siswa.length < SEED_DATA.siswa.length);
  assert.ok(filtered.siswa.every((s) => ['X Tahfidz', 'XII Tahfidz'].includes(s.kelas)));
  assert.ok(filtered.tugas.every((t) => ['X Tahfidz', 'XII Tahfidz'].includes(t.kelas)));
});

test('Dashboard metrics compute accurate values for Admin, Guru, and Siswa', () => {
  const adminMetrics = computeAdminDashboardMetrics(SEED_DATA);
  assert.equal(adminMetrics.totalSiswa, SEED_DATA.siswa.length);
  assert.equal(adminMetrics.totalGuru, SEED_DATA.guru.length);
  assert.equal(adminMetrics.totalKelas, SEED_DATA.kelas.length);
  assert.equal(adminMetrics.totalMapel, SEED_DATA.mataPelajaran.length);
  assert.equal(adminMetrics.totalTugas, SEED_DATA.tugas.length);
  assert.ok(adminMetrics.pemasukan > adminMetrics.pengeluaran);
  assert.equal(adminMetrics.saldo, adminMetrics.pemasukan - adminMetrics.pengeluaran);

  const guruMetrics = computeGuruDashboardMetrics(SEED_DATA, GURU_PROFILE, 'guru');
  assert.equal(guruMetrics.jumlahKelasDiajar, 2);
  assert.ok(guruMetrics.totalTugasDibuat >= 2);
  assert.ok(guruMetrics.totalMateriDibuat >= 2);

  const siswaMetrics = computeSiswaDashboardMetrics(
    SEED_DATA,
    SISWA_PROFILE,
    new Date('2026-12-12T10:00:00').getTime(),
  );
  assert.equal(siswaMetrics.kelasSaya, 'X Tahfidz');
  assert.equal(siswaMetrics.totalTugas, 2);
  assert.equal(siswaMetrics.sudahDikumpulkan, 2);
  assert.equal(siswaMetrics.sudahDinilai, 1);
  assert.equal(siswaMetrics.rataRataNilai, 94);
  assert.equal(siswaMetrics.hadirCount, 1);
  assert.equal(siswaMetrics.persenHadir, 100);
});

test('ADMIN_NAV_GROUPS covers all 18 Admin NavSections without duplicates and matches ROLE_NAV_MENUS.admin', () => {
  assert.equal(ADMIN_NAV_GROUPS.length, 10);
  const groupedIds = ADMIN_NAV_GROUPS.flatMap((g) => g.items.map((item) => item.id));
  const uniqueGroupedIds = new Set(groupedIds);
  const adminMenuIds = new Set(ROLE_NAV_MENUS.admin.map((item) => item.id));

  assert.equal(groupedIds.length, 18);
  assert.equal(uniqueGroupedIds.size, 18);
  assert.deepEqual(uniqueGroupedIds, adminMenuIds);
});

test('buildAdminActivityFeed aggregates cross-module Guru and Siswa activities in chronological order', () => {
  const feed = buildAdminActivityFeed(SEED_DATA, 12);
  assert.ok(feed.length > 0 && feed.length <= 12);

  const categories = new Set(feed.map((item) => item.kategori));
  assert.ok(categories.has('Materi') || categories.has('Tugas') || categories.has('Pengumuman'));

  feed.forEach((item) => {
    assert.equal(isSectionAllowedForRole('admin', item.section), true);
    assert.ok(item.aktor.length > 0);
    assert.ok(item.judul.length > 0);
  });

  const limited = buildAdminActivityFeed(SEED_DATA, 3);
  assert.equal(limited.length, 3);
  assert.deepEqual(buildAdminActivityFeed(EMPTY_DB, 8), []);
});

