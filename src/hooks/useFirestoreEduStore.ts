import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {SEED_DATA} from '../data/seedData';
import {
  db,
  firebaseMeta,
  formatReadableFirestoreError,
  handleFirestoreError,
  OperationType,
} from '../firebase/config';
import {
  EduDatabase,
  EvaluasiHarian,
  Guru,
  JadwalPelajaran,
  KategoriNotifikasi,
  KegiatanHarian,
  KehadiranSiswa,
  KelasItem,
  LaporanEvaluasi,
  MataPelajaran,
  MateriPembelajaran,
  NavSection,
  NotifikasiItem,
  PengumumanItem,
  PengumpulanTugas,
  PenilaianTugas,
  SarprasItem,
  SaveResult,
  Siswa,
  TransaksiKeuangan,
  TugasItem,
  UserProfile,
  UserRole,
} from '../types/edu';
import {buildStarterDailyActivities} from '../data/dailyActivitySeed';
import {
  sanitizeEvaluasiPayload,
  sanitizeKegiatanPayload,
} from '../utils/dailyActivityHelpers';
import {
  filterMissingSeedDocs,
  parseDeadlineTimestamp,
  slugifyDocId,
} from '../utils/eduHelpers';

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

function getReadNotifStorageKey(uid: string) {
  return `edumanage_notif_read_${firebaseMeta.projectId}_${uid}`;
}

function loadLocalReadNotifs(uid?: string): Set<string> {
  if (!uid) return new Set();
  try {
    const raw = localStorage.getItem(getReadNotifStorageKey(uid));
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed) : new Set();
  } catch {
    return new Set();
  }
}

function saveLocalReadNotifs(uid: string, ids: Set<string>) {
  try {
    localStorage.setItem(getReadNotifStorageKey(uid), JSON.stringify(Array.from(ids)));
  } catch {
    // ignore storage errors
  }
}

function stripMeta<T extends Record<string, unknown>>(obj: T): T {
  const clone = {...obj};
  delete clone.createdAt;
  delete clone.updatedAt;
  return clone;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      clean[k] = v;
    }
  }
  return clean;
}

function sortByIdNatural<T extends {id: string}>(items: T[]): T[] {
  return [...items].sort((a, b) =>
    a.id.localeCompare(b.id, undefined, {numeric: true, sensitivity: 'base'}),
  );
}

function dedupeById<T extends {id: string}>(items: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of items) {
    map.set(item.id, item);
  }
  return sortByIdNatural(Array.from(map.values()));
}

export function useFirestoreEduStore(
  authReady: boolean,
  profile: UserProfile | null,
  activeRole: UserRole,
  isDemoPreview: boolean = false,
) {
  const [data, setData] = useState<EduDatabase>(EMPTY_DB);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [localReadNotifIds, setLocalReadNotifIds] = useState<Set<string>>(new Set());
  const seedInFlightRef = useRef(false);
  const profileRef = useRef(profile);
  profileRef.current = profile;

  useEffect(() => {
    setLocalReadNotifIds(loadLocalReadNotifs(profile?.uid));
  }, [profile?.uid]);

  const clearLoadError = useCallback(() => {
    setLoadError(null);
  }, []);

  const fetchQueryList = useCallback(
    async <T extends {id: string}>(
      colName: string,
      q: ReturnType<typeof query>,
    ): Promise<T[]> => {
      try {
        const snap = await getDocs(q);
        return snap.docs.map((d) => ({
          ...stripMeta(d.data() as Record<string, unknown>),
          id: d.id,
        })) as T[];
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, colName);
      }
    },
    [],
  );

  const fetchCollection = useCallback(
    async <T extends {id: string}>(
      colName: string,
      roleFilter?: UserRole,
    ): Promise<T[]> => {
      const colRef = collection(db, colName);
      const q =
        colName === 'laporan' && roleFilter === 'siswa'
          ? query(colRef, where('status', '==', 'Terpublikasi'), limit(250))
          : query(colRef, limit(250));
      const mapped = await fetchQueryList<T>(colName, q);
      return sortByIdNatural(mapped);
    },
    [fetchQueryList],
  );

  const fetchLearningCollections = useCallback(
    async (currentProfile: UserProfile, effectiveRole: UserRole) => {
      const siswaKelas = currentProfile.kelasSiswa || 'X Tahfidz';
      const isEffectiveAdmin = effectiveRole === 'admin';

      // When effectiveRole === 'siswa', ALWAYS scope to student's class / UID / NISN
      if (effectiveRole === 'siswa') {
        const [
          materiPembelajaran,
          tugas,
          pengumpulanTugas,
          penilaianByUid,
          penilaianByNisn,
          kehadiranByUid,
          kehadiranByNisn,
          pengumumanAll,
          pengumumanKelas,
          notifUser,
          notifAll,
          notifKelas,
        ] = await Promise.all([
          fetchQueryList<MateriPembelajaran>(
            'materiPembelajaran',
            query(
              collection(db, 'materiPembelajaran'),
              where('kelas', '==', siswaKelas),
              limit(100),
            ),
          ),
          fetchQueryList<TugasItem>(
            'tugas',
            query(collection(db, 'tugas'), where('kelas', '==', siswaKelas), limit(100)),
          ),
          fetchQueryList<PengumpulanTugas>(
            'pengumpulanTugas',
            query(
              collection(db, 'pengumpulanTugas'),
              where('siswaUid', '==', currentProfile.uid),
              limit(100),
            ),
          ),
          fetchQueryList<PenilaianTugas>(
            'penilaian',
            query(
              collection(db, 'penilaian'),
              where('siswaUid', '==', currentProfile.uid),
              limit(100),
            ),
          ),
          currentProfile.nisn
            ? fetchQueryList<PenilaianTugas>(
                'penilaian',
                query(
                  collection(db, 'penilaian'),
                  where('siswaNisn', '==', currentProfile.nisn),
                  limit(100),
                ),
              )
            : Promise.resolve([] as PenilaianTugas[]),
          fetchQueryList<KehadiranSiswa>(
            'kehadiran',
            query(
              collection(db, 'kehadiran'),
              where('siswaUid', '==', currentProfile.uid),
              limit(100),
            ),
          ),
          currentProfile.nisn
            ? fetchQueryList<KehadiranSiswa>(
                'kehadiran',
                query(
                  collection(db, 'kehadiran'),
                  where('siswaNisn', '==', currentProfile.nisn),
                  limit(100),
                ),
              )
            : Promise.resolve([] as KehadiranSiswa[]),
          fetchQueryList<PengumumanItem>(
            'pengumuman',
            query(
              collection(db, 'pengumuman'),
              where('targetKelas', '==', 'Semua Kelas'),
              limit(100),
            ),
          ),
          fetchQueryList<PengumumanItem>(
            'pengumuman',
            query(
              collection(db, 'pengumuman'),
              where('targetKelas', '==', siswaKelas),
              limit(100),
            ),
          ),
          fetchQueryList<NotifikasiItem>(
            'notifikasi',
            query(
              collection(db, 'notifikasi'),
              where('audienceKey', '==', `user:${currentProfile.uid}`),
              limit(50),
            ),
          ),
          fetchQueryList<NotifikasiItem>(
            'notifikasi',
            query(
              collection(db, 'notifikasi'),
              where('audienceKey', '==', 'kelas:Semua Kelas'),
              limit(50),
            ),
          ),
          fetchQueryList<NotifikasiItem>(
            'notifikasi',
            query(
              collection(db, 'notifikasi'),
              where('audienceKey', '==', `kelas:${siswaKelas}`),
              limit(50),
            ),
          ),
        ]);

        return {
          materiPembelajaran: sortByIdNatural(materiPembelajaran),
          tugas: sortByIdNatural(tugas),
          pengumpulanTugas: sortByIdNatural(pengumpulanTugas),
          penilaian: dedupeById([...penilaianByUid, ...penilaianByNisn]),
          kehadiran: dedupeById([...kehadiranByUid, ...kehadiranByNisn]),
          pengumuman: dedupeById([...pengumumanAll, ...pengumumanKelas]),
          notifikasi: dedupeById([...notifUser, ...notifAll, ...notifKelas]),
        };
      }

      // Admin or Guru
      const [
        materiPembelajaran,
        tugas,
        pengumpulanTugas,
        penilaian,
        kehadiran,
        pengumuman,
        notifikasi,
      ] = await Promise.all([
        fetchCollection<MateriPembelajaran>('materiPembelajaran'),
        fetchCollection<TugasItem>('tugas'),
        fetchCollection<PengumpulanTugas>('pengumpulanTugas'),
        fetchCollection<PenilaianTugas>('penilaian'),
        fetchCollection<KehadiranSiswa>('kehadiran'),
        fetchCollection<PengumumanItem>('pengumuman'),
        isEffectiveAdmin
          ? fetchCollection<NotifikasiItem>('notifikasi')
          : Promise.all([
              fetchQueryList<NotifikasiItem>(
                'notifikasi',
                query(
                  collection(db, 'notifikasi'),
                  where('audienceKey', '==', `user:${currentProfile.uid}`),
                  limit(50),
                ),
              ),
              fetchQueryList<NotifikasiItem>(
                'notifikasi',
                query(
                  collection(db, 'notifikasi'),
                  where('audienceKey', '==', 'role:guru'),
                  limit(50),
                ),
              ),
              fetchQueryList<NotifikasiItem>(
                'notifikasi',
                query(
                  collection(db, 'notifikasi'),
                  where('audienceKey', '==', 'kelas:Semua Kelas'),
                  limit(50),
                ),
              ),
            ]).then(([a, b, c]) => dedupeById([...a, ...b, ...c])),
      ]);

      return {
        materiPembelajaran,
        tugas,
        pengumpulanTugas,
        penilaian,
        kehadiran,
        pengumuman,
        notifikasi,
      };
    },
    [fetchCollection, fetchQueryList],
  );

  const writeSeedToFirestore = useCallback(
    async (adminUid: string): Promise<{insertedCount: number; totalCount: number}> => {
      const collectionsToSeed: Array<{
        colName: keyof EduDatabase;
        rows: Array<{id: string}>;
      }> = [
        {colName: 'siswa', rows: SEED_DATA.siswa},
        {colName: 'guru', rows: SEED_DATA.guru},
        {colName: 'kelas', rows: SEED_DATA.kelas},
        {colName: 'mataPelajaran', rows: SEED_DATA.mataPelajaran},
        {colName: 'jadwal', rows: SEED_DATA.jadwal},
        {colName: 'sarpras', rows: SEED_DATA.sarpras},
        {colName: 'keuangan', rows: SEED_DATA.keuangan},
        {colName: 'laporan', rows: SEED_DATA.laporan},
        {colName: 'materiPembelajaran', rows: SEED_DATA.materiPembelajaran},
        {colName: 'tugas', rows: SEED_DATA.tugas},
        {colName: 'pengumpulanTugas', rows: SEED_DATA.pengumpulanTugas},
        {colName: 'penilaian', rows: SEED_DATA.penilaian},
        {colName: 'kehadiran', rows: SEED_DATA.kehadiran},
        {colName: 'pengumuman', rows: SEED_DATA.pengumuman},
        {colName: 'notifikasi', rows: SEED_DATA.notifikasi},
      ];

      const totalCount = collectionsToSeed.reduce((acc, c) => acc + c.rows.length, 0);

      const pendingWrites: Array<{
        colName: keyof EduDatabase;
        id: string;
        payload: Record<string, unknown>;
      }> = [];

      for (const {colName, rows} of collectionsToSeed) {
        const existingSnap = await getDocs(query(collection(db, colName), limit(250)));
        const existingDocs = existingSnap.docs.map((d) => ({
          ...(d.data() as Record<string, unknown>),
          id: d.id,
        }));
        const missingRows = filterMissingSeedDocs(colName, rows, existingDocs);
        for (const row of missingRows) {
          const {id, ...rest} = row as Record<string, unknown> & {id: string};
          pendingWrites.push({
            colName,
            id,
            payload: stripUndefined(rest),
          });
        }
      }

      const BATCH_CHUNK = 400;
      for (let i = 0; i < pendingWrites.length; i += BATCH_CHUNK) {
        const chunk = pendingWrites.slice(i, i + BATCH_CHUNK);
        const batch = writeBatch(db);
        for (const item of chunk) {
          batch.set(doc(db, item.colName, item.id), {
            ...item.payload,
            isDemo: true,
            createdBy: adminUid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }

      return {insertedCount: pendingWrites.length, totalCount};
    },
    [],
  );

  const refreshData = useCallback(async () => {
    const currentProfile = profileRef.current;
    if (
      !authReady ||
      !currentProfile ||
      currentProfile.emailVerified === false ||
      currentProfile.statusAkun === 'Nonaktif'
    ) {
      setData(EMPTY_DB);
      return;
    }

    if (isDemoPreview) {
      const starter = buildStarterDailyActivities(currentProfile);
      setData({
        ...SEED_DATA,
        kegiatanHarian: starter.kegiatan.map((k, idx) => ({
          ...k,
          id: `kh-demo-${idx + 1}`,
          createdBy: currentProfile.uid,
        })),
        evaluasiHarian: starter.evaluasi.map((e, idx) => ({
          ...e,
          id: `eh-demo-${idx + 1}`,
          createdBy: currentProfile.uid,
        })),
      });
      setLoading(false);
      setLoadError(null);
      return;
    }

    setLoading(true);
    setLoadError(null);
    const effectiveRole =
      currentProfile.role === 'admin' ? activeRole : currentProfile.role;

    try {
      const [
        [kelas, mataPelajaran, jadwal, sarpras, laporan],
        learning,
        kegiatanHarian,
        evaluasiHarian,
      ] = await Promise.all([
        Promise.all([
          fetchCollection<KelasItem>('kelas'),
          fetchCollection<MataPelajaran>('mataPelajaran'),
          fetchCollection<JadwalPelajaran>('jadwal'),
          fetchCollection<SarprasItem>('sarpras'),
          fetchCollection<LaporanEvaluasi>('laporan', effectiveRole),
        ]),
        fetchLearningCollections(currentProfile, effectiveRole),
        fetchQueryList<KegiatanHarian>(
          'kegiatanHarian',
          query(
            collection(db, 'kegiatanHarian'),
            where('ownerUid', '==', currentProfile.uid),
            limit(250),
          ),
        ),
        fetchQueryList<EvaluasiHarian>(
          'evaluasiHarian',
          query(
            collection(db, 'evaluasiHarian'),
            where('ownerUid', '==', currentProfile.uid),
            limit(100),
          ),
        ),
      ]);

      let siswa: Siswa[] = [];
      let guru: Guru[] = [];
      let keuangan: TransaksiKeuangan[] = [];

      if (
        (currentProfile.role === 'admin' || currentProfile.role === 'guru') &&
        effectiveRole !== 'siswa'
      ) {
        [siswa, guru] = await Promise.all([
          fetchCollection<Siswa>('siswa'),
          fetchCollection<Guru>('guru'),
        ]);
      }

      if (currentProfile.role === 'admin' && effectiveRole === 'admin') {
        keuangan = await fetchCollection<TransaksiKeuangan>('keuangan');
      }

      setData({
        siswa,
        guru,
        kelas,
        mataPelajaran,
        jadwal,
        sarpras,
        keuangan,
        laporan,
        ...learning,
        kegiatanHarian: sortByIdNatural(kegiatanHarian),
        evaluasiHarian: sortByIdNatural(evaluasiHarian),
      });
    } catch (err) {
      setLoadError(formatReadableFirestoreError(err));
    } finally {
      setLoading(false);
    }
  }, [
    authReady,
    isDemoPreview,
    profile?.uid,
    profile?.role,
    profile?.emailVerified,
    profile?.statusAkun,
    profile?.kelasSiswa,
    profile?.nisn,
    activeRole,
    fetchCollection,
    fetchLearningCollections,
    fetchQueryList,
  ]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  const seedSampleDataToFirestore = async (): Promise<SaveResult> => {
    if (!profile) {
      return {ok: false, error: 'Anda harus masuk terlebih dahulu.'};
    }
    if (profile.emailVerified === false) {
      return {
        ok: false,
        error: 'Email akun belum terverifikasi. Verifikasi email Anda terlebih dahulu.',
      };
    }
    if (profile.role !== 'admin') {
      return {
        ok: false,
        error: 'Hanya akun Admin yang dapat mengisi data contoh ke Firestore.',
      };
    }
    if (seedInFlightRef.current) {
      return {
        ok: false,
        error: 'Pengisian data contoh sedang diproses. Mohon tunggu sebentar.',
      };
    }
    seedInFlightRef.current = true;
    setSaving(true);
    try {
      const {insertedCount, totalCount} = await writeSeedToFirestore(profile.uid);
      await refreshData();
      if (insertedCount === 0) {
        return {
          ok: true,
          message: `Seluruh ${totalCount} data contoh MA Al-Hikmah Terpadu sudah ada di Cloud Firestore (tidak ada data duplikat dibuat).`,
        };
      }
      return {
        ok: true,
        message: `Berhasil menyimpan ${insertedCount} data contoh ke Cloud Firestore.`,
      };
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, 'seed_database');
      } catch (wrapped) {
        return {ok: false, error: formatReadableFirestoreError(wrapped)};
      }
      return {ok: false, error: formatReadableFirestoreError(err)};
    } finally {
      seedInFlightRef.current = false;
      setSaving(false);
    }
  };

  async function emitNotification(input: {
    audienceKey: string;
    kategori: KategoriNotifikasi;
    judul: string;
    pesan: string;
    linkSection: NavSection;
    refId: string;
  }) {
    if (!profile) return;
    const id = `ntf-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const payload = {
      audienceKey: input.audienceKey.slice(0, 140),
      kategori: input.kategori,
      judul: input.judul.slice(0, 140),
      pesan: input.pesan.slice(0, 500),
      linkSection: input.linkSection,
      refId: input.refId.slice(0, 128),
      isRead: false,
      createdAtIso: new Date().toISOString().slice(0, 19),
    };
    try {
      await setDoc(doc(db, 'notifikasi', id), {
        ...payload,
        createdBy: profile.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setData((prev) => ({
        ...prev,
        notifikasi: [{...payload, id, createdBy: profile.uid}, ...prev.notifikasi],
      }));
    } catch {
      // Non-fatal side notification should not revert main record save
    }
  }

  async function createDoc<T extends {id: string}>(
    colName: keyof EduDatabase,
    prefix: string,
    payload: Omit<T, 'id'>,
    customId?: string,
  ): Promise<{res: SaveResult; createdId?: string}> {
    if (!profile) {
      return {res: {ok: false, error: 'Sesi login tidak aktif. Data gagal disimpan.'}};
    }
    const id = customId || `${prefix}-${Date.now()}`;
    const cleanPayload = stripUndefined(payload as Record<string, unknown>);
    if (isDemoPreview) {
      const createdItem = {
        ...cleanPayload,
        id,
        createdBy: profile.uid,
      } as unknown as T;
      setData((prev) => ({
        ...prev,
        [colName]: [
          createdItem,
          ...(prev[colName] as unknown as T[]).filter((i) => i.id !== id),
        ],
      }));
      return {res: {ok: true}, createdId: id};
    }

    setSaving(true);
    const docPath = `${colName}/${id}`;
    try {
      await setDoc(doc(db, colName, id), {
        ...cleanPayload,
        createdBy: profile.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const createdItem = {
        ...cleanPayload,
        id,
        createdBy: profile.uid,
      } as unknown as T;
      setData((prev) => ({
        ...prev,
        [colName]: [
          createdItem,
          ...(prev[colName] as unknown as T[]).filter((i) => i.id !== id),
        ],
      }));
      return {res: {ok: true}, createdId: id};
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, docPath);
      } catch (wrapped) {
        return {res: {ok: false, error: formatReadableFirestoreError(wrapped)}};
      }
      return {res: {ok: false, error: formatReadableFirestoreError(err)}};
    } finally {
      setSaving(false);
    }
  }

  async function updateExistingDoc<T extends {id: string}>(
    colName: keyof EduDatabase,
    updated: T,
    partialFields?: Partial<T>,
  ): Promise<SaveResult> {
    if (!profile) {
      return {ok: false, error: 'Sesi login tidak aktif. Data gagal diperbarui.'};
    }
    if (isDemoPreview) {
      setData((prev) => ({
        ...prev,
        [colName]: (prev[colName] as unknown as T[]).map((item) =>
          item.id === updated.id ? {...item, ...updated} : item,
        ),
      }));
      return {ok: true};
    }
    setSaving(true);
    const docPath = `${colName}/${updated.id}`;
    try {
      const {id: _id, createdBy: _cb, ...rest} = updated as Record<
        string,
        unknown
      >;
      const fieldsToWrite = partialFields
        ? {...stripUndefined(partialFields as Record<string, unknown>), updatedAt: serverTimestamp()}
        : {...stripUndefined(rest), updatedAt: serverTimestamp()};

      await updateDoc(doc(db, colName, updated.id), fieldsToWrite);
      setData((prev) => ({
        ...prev,
        [colName]: (prev[colName] as unknown as T[]).map((item) =>
          item.id === updated.id ? {...item, ...updated} : item,
        ),
      }));
      return {ok: true};
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, docPath);
      } catch (wrapped) {
        return {ok: false, error: formatReadableFirestoreError(wrapped)};
      }
      return {ok: false, error: formatReadableFirestoreError(err)};
    } finally {
      setSaving(false);
    }
  }

  async function removeDoc(
    colName: keyof EduDatabase,
    id: string,
  ): Promise<SaveResult> {
    if (!profile) {
      return {ok: false, error: 'Sesi login tidak aktif. Data gagal dihapus.'};
    }
    if (isDemoPreview) {
      setData((prev) => ({
        ...prev,
        [colName]: (prev[colName] as Array<{id: string}>).filter(
          (item) => item.id !== id,
        ),
      }));
      return {ok: true};
    }
    setSaving(true);
    const docPath = `${colName}/${id}`;
    try {
      await deleteDoc(doc(db, colName, id));
      setData((prev) => ({
        ...prev,
        [colName]: (prev[colName] as Array<{id: string}>).filter(
          (item) => item.id !== id,
        ),
      }));
      return {ok: true};
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, docPath);
      } catch (wrapped) {
        return {ok: false, error: formatReadableFirestoreError(wrapped)};
      }
      return {ok: false, error: formatReadableFirestoreError(err)};
    } finally {
      setSaving(false);
    }
  }

  // Merge local broadcast read markers with Firestore isRead
  const enrichedNotifikasi = useMemo(() => {
    return data.notifikasi.map((n) => ({
      ...n,
      isRead: n.isRead || localReadNotifIds.has(n.id),
    }));
  }, [data.notifikasi, localReadNotifIds]);

  const dataWithNotifs = useMemo(
    () => ({
      ...data,
      notifikasi: enrichedNotifikasi,
    }),
    [data, enrichedNotifikasi],
  );

  // Specialized workflows for new modules
  const addMateri = async (item: Omit<MateriPembelajaran, 'id'>): Promise<SaveResult> => {
    const {res, createdId} = await createDoc<MateriPembelajaran>('materiPembelajaran', 'mat', item);
    if (res.ok && createdId) {
      await emitNotification({
        audienceKey: `kelas:${item.kelas}`,
        kategori: 'Pembelajaran',
        judul: `Materi Baru: ${item.judul}`,
        pesan: `${item.guruNama} mengunggah materi ${item.mataPelajaran} untuk kelas ${item.kelas}.`,
        linkSection: 'materi',
        refId: createdId,
      });
    }
    return res;
  };

  const updateMateri = (item: MateriPembelajaran) => {
    if (profile?.role === 'guru') {
      return updateExistingDoc<MateriPembelajaran>('materiPembelajaran', item, {
        judul: item.judul,
        deskripsi: item.deskripsi,
        kelas: item.kelas,
        mataPelajaran: item.mataPelajaran,
        tanggalPublikasi: item.tanggalPublikasi,
        namaFile: item.namaFile ?? '',
        tipeFile: item.tipeFile ?? '',
        fileData: item.fileData ?? '',
        tautanUrl: item.tautanUrl ?? '',
      });
    }
    return updateExistingDoc<MateriPembelajaran>('materiPembelajaran', item);
  };

  const addTugas = async (item: Omit<TugasItem, 'id'>): Promise<SaveResult> => {
    const {res, createdId} = await createDoc<TugasItem>('tugas', 'tgs', item);
    if (res.ok && createdId) {
      await emitNotification({
        audienceKey: `kelas:${item.kelas}`,
        kategori: 'Tugas Baru',
        judul: `Tugas Baru: ${item.judul}`,
        pesan: `Batas pengumpulan ${item.batasPengumpulan.replace('T', ' ')} · ${item.mataPelajaran} (${item.kelas}).`,
        linkSection: 'tugas',
        refId: createdId,
      });
    }
    return res;
  };

  const updateTugas = (item: TugasItem) => {
    if (profile?.role === 'guru') {
      return updateExistingDoc<TugasItem>('tugas', item, {
        judul: item.judul,
        deskripsi: item.deskripsi,
        kelas: item.kelas,
        mataPelajaran: item.mataPelajaran,
        tanggalPemberian: item.tanggalPemberian,
        batasPengumpulan: item.batasPengumpulan,
        namaLampiran: item.namaLampiran ?? '',
        tipeLampiran: item.tipeLampiran ?? '',
        lampiranData: item.lampiranData ?? '',
        tautanLampiran: item.tautanLampiran ?? '',
      });
    }
    return updateExistingDoc<TugasItem>('tugas', item);
  };

  const submitTugas = async (input: {
    tugas: TugasItem;
    catatan: string;
    namaFile: string;
    tipeFile: string;
    fileData?: string;
    tautanUrl?: string;
  }): Promise<SaveResult> => {
    if (!profile) {
      return {ok: false, error: 'Sesi login tidak aktif.'};
    }
    if (!input.fileData && !input.tautanUrl?.trim()) {
      return {
        ok: false,
        error: 'Lampirkan file jawaban atau tautan URL jawaban sebelum mengumpulkan.',
      };
    }
    const submissionId = `${slugifyDocId(input.tugas.id)}__${slugifyDocId(profile.uid)}`;
    const existingLocal = data.pengumpulanTugas.find(
      (p) => p.id === submissionId || (p.tugasId === input.tugas.id && p.siswaUid === profile.uid),
    );
    if (existingLocal) {
      return {
        ok: false,
        error: `Tugas "${input.tugas.judul}" sudah Anda kumpulkan sebelumnya (${existingLocal.status}). Duplikasi pengumpulan dicegah.`,
      };
    }

    setSaving(true);
    try {
      const existingSnap = await getDoc(doc(db, 'pengumpulanTugas', submissionId));
      if (existingSnap.exists()) {
        setSaving(false);
        await refreshData();
        return {
          ok: false,
          error: `Tugas "${input.tugas.judul}" sudah tercatat terkumpul di Cloud Firestore.`,
        };
      }

      const nowIso = new Date().toISOString().slice(0, 16);
      const isLate = Date.now() > parseDeadlineTimestamp(input.tugas.batasPengumpulan);
      const status: 'Sudah Dikumpulkan' | 'Terlambat' = isLate
        ? 'Terlambat'
        : 'Sudah Dikumpulkan';

      const payload: Omit<PengumpulanTugas, 'id'> = {
        tugasId: input.tugas.id,
        tugasJudul: input.tugas.judul,
        kelas: input.tugas.kelas,
        mataPelajaran: input.tugas.mataPelajaran,
        siswaUid: profile.uid,
        siswaNama: profile.displayName,
        siswaNisn: profile.nisn || '',
        catatan: input.catatan.trim(),
        namaFile: input.namaFile || 'Tautan Jawaban',
        tipeFile: input.tipeFile || 'text/uri-list',
        ...(input.fileData ? {fileData: input.fileData} : {}),
        ...(input.tautanUrl?.trim() ? {tautanUrl: input.tautanUrl.trim()} : {}),
        waktuPengumpulan: nowIso,
        status,
      };

      await setDoc(doc(db, 'pengumpulanTugas', submissionId), {
        ...stripUndefined(payload as unknown as Record<string, unknown>),
        createdBy: profile.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const created: PengumpulanTugas = {
        ...payload,
        id: submissionId,
        createdBy: profile.uid,
      };
      setData((prev) => ({
        ...prev,
        pengumpulanTugas: [created, ...prev.pengumpulanTugas],
      }));

      await emitNotification({
        audienceKey: 'role:guru',
        kategori: 'Pengumpulan Tugas',
        judul: `Pengumpulan Tugas: ${profile.displayName}`,
        pesan: `Mengumpulkan "${input.tugas.judul}" (${input.tugas.kelas}) · Status: ${status}.`,
        linkSection: 'pengumpulan',
        refId: submissionId,
      });

      return {
        ok: true,
        message: isLate
          ? `Jawaban tugas "${input.tugas.judul}" terkumpul dengan status Terlambat.`
          : `Jawaban tugas "${input.tugas.judul}" berhasil dikumpulkan tepat waktu.`,
      };
    } catch (err) {
      try {
        handleFirestoreError(
          err,
          OperationType.CREATE,
          `pengumpulanTugas/${submissionId}`,
        );
      } catch (wrapped) {
        return {ok: false, error: formatReadableFirestoreError(wrapped)};
      }
      return {ok: false, error: formatReadableFirestoreError(err)};
    } finally {
      setSaving(false);
    }
  };

  const reviseTugasSubmission = async (input: {
    existing: PengumpulanTugas;
    tugas: TugasItem;
    catatan: string;
    namaFile: string;
    tipeFile: string;
    fileData?: string;
    tautanUrl?: string;
  }): Promise<SaveResult> => {
    if (!profile) {
      return {ok: false, error: 'Sesi login tidak aktif.'};
    }
    if (input.existing.status === 'Sudah Dinilai') {
      return {
        ok: false,
        error: 'Jawaban sudah dinilai guru dan tidak dapat diubah lagi.',
      };
    }
    if (!input.fileData && !input.tautanUrl?.trim()) {
      return {
        ok: false,
        error: 'Lampirkan file jawaban atau tautan URL jawaban sebelum memperbarui.',
      };
    }

    setSaving(true);
    try {
      const nowIso = new Date().toISOString().slice(0, 16);
      const isLate = Date.now() > parseDeadlineTimestamp(input.tugas.batasPengumpulan);
      const status: 'Sudah Dikumpulkan' | 'Terlambat' = isLate
        ? 'Terlambat'
        : 'Sudah Dikumpulkan';

      const updatedFields = {
        catatan: input.catatan.trim(),
        namaFile: input.namaFile || 'Tautan Jawaban',
        tipeFile: input.tipeFile || 'text/uri-list',
        fileData: input.fileData ?? '',
        tautanUrl: input.tautanUrl?.trim() ?? '',
        waktuPengumpulan: nowIso,
        status,
      };

      await updateDoc(doc(db, 'pengumpulanTugas', input.existing.id), {
        ...updatedFields,
        updatedAt: serverTimestamp(),
      });

      setData((prev) => ({
        ...prev,
        pengumpulanTugas: prev.pengumpulanTugas.map((p) =>
          p.id === input.existing.id ? {...p, ...updatedFields} : p,
        ),
      }));

      return {
        ok: true,
        message: isLate
          ? `Revisi jawaban "${input.tugas.judul}" diperbarui dengan status Terlambat.`
          : `Revisi jawaban "${input.tugas.judul}" berhasil diperbarui sebelum dinilai.`,
      };
    } catch (err) {
      try {
        handleFirestoreError(
          err,
          OperationType.UPDATE,
          `pengumpulanTugas/${input.existing.id}`,
        );
      } catch (wrapped) {
        return {ok: false, error: formatReadableFirestoreError(wrapped)};
      }
      return {ok: false, error: formatReadableFirestoreError(err)};
    } finally {
      setSaving(false);
    }
  };

  const savePenilaian = async (input: {
    existingId?: string;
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
  }): Promise<SaveResult> => {
    if (!profile) {
      return {ok: false, error: 'Sesi login tidak aktif.'};
    }
    const clampedScore = Math.max(0, Math.min(100, Math.round(input.nilai)));
    const docId =
      input.existingId ||
      `${slugifyDocId(input.tugasId)}__${slugifyDocId(input.siswaUid)}`;
    const tanggalNilai = new Date().toISOString().slice(0, 10);

    setSaving(true);
    try {
      const ref = doc(db, 'penilaian', docId);
      const existingLocal = data.penilaian.find((p) => p.id === docId);

      if (existingLocal) {
        if (profile.role === 'guru') {
          await updateDoc(ref, {
            nilai: clampedScore,
            komentar: input.komentar.trim(),
            tanggalNilai,
            ...(input.pengumpulanId ? {pengumpulanId: input.pengumpulanId} : {}),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(ref, {
            tugasJudul: input.tugasJudul,
            kelas: input.kelas,
            mataPelajaran: input.mataPelajaran,
            siswaNama: input.siswaNama,
            siswaNisn: input.siswaNisn,
            nilai: clampedScore,
            komentar: input.komentar.trim(),
            guruUid: profile.uid,
            guruNama: profile.displayName,
            tanggalNilai,
            ...(input.pengumpulanId ? {pengumpulanId: input.pengumpulanId} : {}),
            updatedAt: serverTimestamp(),
          });
        }

        setData((prev) => ({
          ...prev,
          penilaian: prev.penilaian.map((p) =>
            p.id === docId
              ? {
                  ...p,
                  nilai: clampedScore,
                  komentar: input.komentar.trim(),
                  tanggalNilai,
                }
              : p,
          ),
        }));
      } else {
        const payload: Omit<PenilaianTugas, 'id'> = {
          tugasId: input.tugasId,
          tugasJudul: input.tugasJudul,
          ...(input.pengumpulanId ? {pengumpulanId: input.pengumpulanId} : {}),
          kelas: input.kelas,
          mataPelajaran: input.mataPelajaran,
          siswaUid: input.siswaUid,
          siswaNama: input.siswaNama,
          siswaNisn: input.siswaNisn || '',
          nilai: clampedScore,
          komentar: input.komentar.trim(),
          guruUid: profile.uid,
          guruNama: profile.displayName,
          tanggalNilai,
        };
        await setDoc(ref, {
          ...stripUndefined(payload as unknown as Record<string, unknown>),
          createdBy: profile.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        setData((prev) => ({
          ...prev,
          penilaian: [
            {...payload, id: docId, createdBy: profile.uid},
            ...prev.penilaian,
          ],
        }));
      }

      if (input.pengumpulanId) {
        try {
          await updateDoc(doc(db, 'pengumpulanTugas', input.pengumpulanId), {
            status: 'Sudah Dinilai',
            updatedAt: serverTimestamp(),
          });
          setData((prev) => ({
            ...prev,
            pengumpulanTugas: prev.pengumpulanTugas.map((sub) =>
              sub.id === input.pengumpulanId
                ? {...sub, status: 'Sudah Dinilai'}
                : sub,
            ),
          }));
        } catch {
          // ignore if submission doc is synthetic or already updated
        }
      }

      if (input.siswaUid && !input.siswaUid.startsWith('nisn_')) {
        await emitNotification({
          audienceKey: `user:${input.siswaUid}`,
          kategori: 'Penilaian',
          judul: `Nilai Tugas Keluar: ${clampedScore}`,
          pesan: `${profile.displayName} memberikan nilai ${clampedScore} untuk tugas "${input.tugasJudul}".`,
          linkSection: 'penilaian',
          refId: docId,
        });
      }

      return {ok: true};
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, `penilaian/${docId}`);
      } catch (wrapped) {
        return {ok: false, error: formatReadableFirestoreError(wrapped)};
      }
      return {ok: false, error: formatReadableFirestoreError(err)};
    } finally {
      setSaving(false);
    }
  };

  const saveKehadiranBatch = async (
    entries: Array<Omit<KehadiranSiswa, 'id' | 'guruUid' | 'guruNama'>>,
  ): Promise<SaveResult> => {
    if (!profile) {
      return {ok: false, error: 'Sesi login tidak aktif.'};
    }
    if (entries.length === 0) {
      return {ok: false, error: 'Tidak ada siswa untuk dicatat kehadirannya.'};
    }
    setSaving(true);
    try {
      const savedRows: KehadiranSiswa[] = [];
      const BATCH_LIMIT = 400;
      for (let i = 0; i < entries.length; i += BATCH_LIMIT) {
        const chunk = entries.slice(i, i + BATCH_LIMIT);
        const batch = writeBatch(db);
        for (const entry of chunk) {
          const docId = `${slugifyDocId(entry.tanggal)}__${slugifyDocId(entry.kelas)}__${slugifyDocId(entry.siswaId)}`;
          const ref = doc(db, 'kehadiran', docId);
          const existingLocal = data.kehadiran.find((k) => k.id === docId);

          if (existingLocal) {
            if (profile.role === 'guru') {
              batch.update(ref, {
                status: entry.status,
                keterangan: entry.keterangan.trim(),
                siswaUid: entry.siswaUid,
                updatedAt: serverTimestamp(),
              });
            } else {
              batch.update(ref, {
                ...entry,
                keterangan: entry.keterangan.trim(),
                guruUid: profile.uid,
                guruNama: profile.displayName,
                updatedAt: serverTimestamp(),
              });
            }
            savedRows.push({
              ...existingLocal,
              status: entry.status,
              keterangan: entry.keterangan.trim(),
              siswaUid: entry.siswaUid,
            });
          } else {
            const payload: Omit<KehadiranSiswa, 'id'> = {
              ...entry,
              keterangan: entry.keterangan.trim(),
              guruUid: profile.uid,
              guruNama: profile.displayName,
            };
            batch.set(ref, {
              ...stripUndefined(payload as unknown as Record<string, unknown>),
              createdBy: profile.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            savedRows.push({...payload, id: docId, createdBy: profile.uid});
          }
        }
        await batch.commit();
      }

      setData((prev) => {
        const map = new Map(prev.kehadiran.map((k) => [k.id, k]));
        for (const r of savedRows) {
          map.set(r.id, r);
        }
        return {
          ...prev,
          kehadiran: sortByIdNatural(Array.from(map.values())),
        };
      });

      return {ok: true};
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, 'kehadiran');
      } catch (wrapped) {
        return {ok: false, error: formatReadableFirestoreError(wrapped)};
      }
      return {ok: false, error: formatReadableFirestoreError(err)};
    } finally {
      setSaving(false);
    }
  };

  const addPengumuman = async (
    item: Omit<PengumumanItem, 'id'>,
  ): Promise<SaveResult> => {
    const {res, createdId} = await createDoc<PengumumanItem>(
      'pengumuman',
      'pgn',
      item,
    );
    if (res.ok && createdId) {
      await emitNotification({
        audienceKey:
          item.targetPeran === 'Guru'
            ? 'role:guru'
            : `kelas:${item.targetKelas}`,
        kategori: 'Pengumuman',
        judul: `Pengumuman: ${item.judul}`,
        pesan: item.isi.slice(0, 180),
        linkSection: 'pengumuman',
        refId: createdId,
      });
    }
    return res;
  };

  const updatePengumuman = (item: PengumumanItem) => {
    if (profile?.role === 'guru') {
      return updateExistingDoc<PengumumanItem>('pengumuman', item, {
        judul: item.judul,
        isi: item.isi,
        tanggal: item.tanggal,
        targetKelas: item.targetKelas,
        targetPeran: item.targetPeran,
      });
    }
    return updateExistingDoc<PengumumanItem>('pengumuman', item);
  };

  const markNotifikasiRead = async (notif: NotifikasiItem): Promise<void> => {
    if (!profile) return;
    const nextRead = new Set(localReadNotifIds);
    nextRead.add(notif.id);
    setLocalReadNotifIds(nextRead);
    saveLocalReadNotifs(profile.uid, nextRead);

    if (notif.audienceKey === `user:${profile.uid}` || profile.role === 'admin') {
      try {
        await updateDoc(doc(db, 'notifikasi', notif.id), {
          isRead: true,
          updatedAt: serverTimestamp(),
        });
        setData((prev) => ({
          ...prev,
          notifikasi: prev.notifikasi.map((n) =>
            n.id === notif.id ? {...n, isRead: true} : n,
          ),
        }));
      } catch {
        // local state already marks read for the current user
      }
    }
  };

  const addKegiatanHarian = async (
    input: Omit<KegiatanHarian, 'id' | 'ownerUid' | 'ownerNama' | 'ownerRole'>,
  ): Promise<SaveResult> => {
    if (!profile) {
      return {ok: false, error: 'Sesi login tidak aktif.'};
    }
    const sanitized = sanitizeKegiatanPayload({
      ...input,
      ownerUid: profile.uid,
      ownerNama: profile.displayName,
      ownerRole: activeRole,
    });
    const {res} = await createDoc<KegiatanHarian>('kegiatanHarian', 'kh', sanitized);
    return res;
  };

  const updateKegiatanHarian = async (
    updated: KegiatanHarian,
  ): Promise<SaveResult> => {
    const sanitized = sanitizeKegiatanPayload(updated);
    const merged: KegiatanHarian = {
      ...updated,
      ...sanitized,
    };
    return updateExistingDoc<KegiatanHarian>('kegiatanHarian', merged, {
      nama: merged.nama,
      deskripsi: merged.deskripsi,
      tanggal: merged.tanggal,
      waktuMulai: merged.waktuMulai,
      waktuSelesai: merged.waktuSelesai ?? '',
      kategori: merged.kategori,
      prioritas: merged.prioritas,
      status: merged.status,
      pengingatAktif: merged.pengingatAktif,
      pengingatMenit: merged.pengingatMenit,
      pengingatDibaca: Boolean(merged.pengingatDibaca),
    });
  };

  const saveEvaluasiHarian = async (
    input: Omit<EvaluasiHarian, 'id' | 'ownerUid' | 'ownerNama' | 'ownerRole'>,
    existingId?: string,
  ): Promise<SaveResult> => {
    if (!profile) {
      return {ok: false, error: 'Sesi login tidak aktif.'};
    }
    const sanitized = sanitizeEvaluasiPayload({
      ...input,
      ownerUid: profile.uid,
      ownerNama: profile.displayName,
      ownerRole: activeRole,
    });

    const targetExisting =
      (existingId && data.evaluasiHarian.find((e) => e.id === existingId)) ||
      data.evaluasiHarian.find(
        (e) => e.tanggal === sanitized.tanggal && e.ownerUid === profile.uid,
      );

    if (targetExisting) {
      return updateExistingDoc<EvaluasiHarian>(
        'evaluasiHarian',
        {...targetExisting, ...sanitized},
        {
          tanggal: sanitized.tanggal,
          kegiatanSelesai: sanitized.kegiatanSelesai,
          kegiatanBelumSelesai: sanitized.kegiatanBelumSelesai,
          kendala: sanitized.kendala,
          perbaikan: sanitized.perbaikan,
          rencanaBerikutnya: sanitized.rencanaBerikutnya,
        },
      );
    }

    const customId = `eh_${slugifyDocId(profile.uid)}_${slugifyDocId(sanitized.tanggal)}`;
    const {res} = await createDoc<EvaluasiHarian>(
      'evaluasiHarian',
      'eh',
      sanitized,
      customId,
    );
    return res;
  };

  const seedStarterKegiatanHarian = async (): Promise<SaveResult> => {
    if (!profile) {
      return {ok: false, error: 'Sesi login tidak aktif.'};
    }
    const starter = buildStarterDailyActivities(profile);
    if (isDemoPreview) {
      setData((prev) => ({
        ...prev,
        kegiatanHarian:
          prev.kegiatanHarian.length > 0
            ? prev.kegiatanHarian
            : starter.kegiatan.map((k, idx) => ({
                ...k,
                id: `kh-demo-${idx + 1}`,
                createdBy: profile.uid,
              })),
        evaluasiHarian:
          prev.evaluasiHarian.length > 0
            ? prev.evaluasiHarian
            : starter.evaluasi.map((e, idx) => ({
                ...e,
                id: `eh-demo-${idx + 1}`,
                createdBy: profile.uid,
              })),
      }));
      return {ok: true, message: 'Contoh kegiatan harian siap digunakan.'};
    }

    setSaving(true);
    try {
      const batch = writeBatch(db);
      const newKegiatan: KegiatanHarian[] = [];
      const newEvaluasi: EvaluasiHarian[] = [];

      starter.kegiatan.forEach((k, idx) => {
        const docId = `kh_${slugifyDocId(profile.uid)}_${idx + 1}`;
        if (!data.kegiatanHarian.some((existing) => existing.id === docId)) {
          const clean = stripUndefined(
            sanitizeKegiatanPayload(k) as unknown as Record<string, unknown>,
          );
          batch.set(doc(db, 'kegiatanHarian', docId), {
            ...clean,
            createdBy: profile.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          newKegiatan.push({
            ...(clean as Omit<KegiatanHarian, 'id'>),
            id: docId,
            createdBy: profile.uid,
          });
        }
      });

      starter.evaluasi.forEach((e) => {
        const docId = `eh_${slugifyDocId(profile.uid)}_${slugifyDocId(e.tanggal)}`;
        if (!data.evaluasiHarian.some((existing) => existing.id === docId)) {
          const clean = stripUndefined(
            sanitizeEvaluasiPayload(e) as unknown as Record<string, unknown>,
          );
          batch.set(doc(db, 'evaluasiHarian', docId), {
            ...clean,
            createdBy: profile.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          newEvaluasi.push({
            ...(clean as Omit<EvaluasiHarian, 'id'>),
            id: docId,
            createdBy: profile.uid,
          });
        }
      });

      if (newKegiatan.length === 0 && newEvaluasi.length === 0) {
        return {
          ok: true,
          message: 'Seluruh contoh kegiatan harian sudah tersimpan di Cloud Firestore.',
        };
      }

      await batch.commit();
      setData((prev) => ({
        ...prev,
        kegiatanHarian: [...newKegiatan, ...prev.kegiatanHarian],
        evaluasiHarian: [...newEvaluasi, ...prev.evaluasiHarian],
      }));

      return {
        ok: true,
        message: `Berhasil menambahkan ${newKegiatan.length} contoh kegiatan & ${newEvaluasi.length} evaluasi harian ke Cloud Firestore.`,
      };
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, 'kegiatanHarian');
      } catch (wrapped) {
        return {ok: false, error: formatReadableFirestoreError(wrapped)};
      }
      return {ok: false, error: formatReadableFirestoreError(err)};
    } finally {
      setSaving(false);
    }
  };

  return {
    data: dataWithNotifs,
    loading,
    saving,
    loadError,
    clearLoadError,
    refreshData,
    seedSampleDataToFirestore,
    // Siswa
    addSiswa: async (item: Omit<Siswa, 'id'>) => (await createDoc<Siswa>('siswa', 'sw', item)).res,
    updateSiswa: (item: Siswa) => {
      if (profile?.role === 'guru') {
        return updateExistingDoc<Siswa>('siswa', item, {
          hafalanJuz: item.hafalanJuz,
          status: item.status,
        });
      }
      return updateExistingDoc<Siswa>('siswa', item);
    },
    deleteSiswa: (id: string) => removeDoc('siswa', id),
    // Guru
    addGuru: async (item: Omit<Guru, 'id'>) => (await createDoc<Guru>('guru', 'gr', item)).res,
    updateGuru: (item: Guru) => updateExistingDoc<Guru>('guru', item),
    deleteGuru: (id: string) => removeDoc('guru', id),
    // Kelas
    addKelas: async (item: Omit<KelasItem, 'id'>) =>
      (await createDoc<KelasItem>('kelas', 'kl', item)).res,
    updateKelas: (item: KelasItem) => updateExistingDoc<KelasItem>('kelas', item),
    deleteKelas: (id: string) => removeDoc('kelas', id),
    // Mata Pelajaran (khusus Admin)
    addMataPelajaran: async (item: Omit<MataPelajaran, 'id'>) =>
      (await createDoc<MataPelajaran>('mataPelajaran', 'mp', item)).res,
    updateMataPelajaran: (item: MataPelajaran) =>
      updateExistingDoc<MataPelajaran>('mataPelajaran', item),
    deleteMataPelajaran: (id: string) => removeDoc('mataPelajaran', id),
    // Jadwal (khusus Admin)
    addJadwal: async (item: Omit<JadwalPelajaran, 'id'>) =>
      (await createDoc<JadwalPelajaran>('jadwal', 'jd', item)).res,
    updateJadwal: (item: JadwalPelajaran) =>
      updateExistingDoc<JadwalPelajaran>('jadwal', item),
    deleteJadwal: (id: string) => removeDoc('jadwal', id),
    // Sarpras (khusus Admin)
    addSarpras: async (item: Omit<SarprasItem, 'id'>) =>
      (await createDoc<SarprasItem>('sarpras', 'sp', item)).res,
    updateSarpras: (item: SarprasItem) =>
      updateExistingDoc<SarprasItem>('sarpras', item),
    deleteSarpras: (id: string) => removeDoc('sarpras', id),
    // Keuangan
    addTransaksi: async (item: Omit<TransaksiKeuangan, 'id'>) =>
      (await createDoc<TransaksiKeuangan>('keuangan', 'keu', item)).res,
    updateTransaksi: (item: TransaksiKeuangan) =>
      updateExistingDoc<TransaksiKeuangan>('keuangan', item),
    deleteTransaksi: (id: string) => removeDoc('keuangan', id),
    // Laporan
    addLaporan: async (item: Omit<LaporanEvaluasi, 'id'>) =>
      (await createDoc<LaporanEvaluasi>('laporan', 'lap', item)).res,
    updateLaporan: (item: LaporanEvaluasi) => {
      if (profile?.role === 'guru') {
        return updateExistingDoc<LaporanEvaluasi>('laporan', item, {
          judul: item.judul,
          bidang: item.bidang,
          periode: item.periode,
          ringkasan: item.ringkasan,
          status: item.status,
        });
      }
      return updateExistingDoc<LaporanEvaluasi>('laporan', item);
    },
    deleteLaporan: (id: string) => removeDoc('laporan', id),
    // Materi Pembelajaran
    addMateri,
    updateMateri,
    deleteMateri: (id: string) => removeDoc('materiPembelajaran', id),
    // Manajemen Tugas
    addTugas,
    updateTugas,
    deleteTugas: (id: string) => removeDoc('tugas', id),
    // Pengumpulan Tugas
    submitTugas,
    reviseTugasSubmission,
    // Penilaian
    savePenilaian,
    deletePenilaian: (id: string) => removeDoc('penilaian', id),
    // Kehadiran Siswa
    saveKehadiranBatch,
    deleteKehadiran: (id: string) => removeDoc('kehadiran', id),
    // Pengumuman
    addPengumuman,
    updatePengumuman,
    deletePengumuman: (id: string) => removeDoc('pengumuman', id),
    // Notifikasi
    markNotifikasiRead,
    // Kegiatan Harian & Evaluasi Muhasabah
    addKegiatanHarian,
    updateKegiatanHarian,
    deleteKegiatanHarian: (id: string) => removeDoc('kegiatanHarian', id),
    saveEvaluasiHarian,
    deleteEvaluasiHarian: (id: string) => removeDoc('evaluasiHarian', id),
    seedStarterKegiatanHarian,
  };
}
