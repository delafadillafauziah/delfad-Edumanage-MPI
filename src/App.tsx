/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {Menu} from 'lucide-react';
import {useEffect, useMemo, useState} from 'react';
import {ConfirmDialog} from './components/ConfirmDialog';
import {DashboardView} from './components/DashboardView';
import {ErrorBoundary} from './components/ErrorBoundary';
import {GuruView} from './components/GuruView';
import {KehadiranView} from './components/KehadiranView';
import {KegiatanHarianView} from './components/KegiatanHarianView';
import {KelasView} from './components/KelasView';
import {KeuanganView} from './components/KeuanganView';
import {KurikulumView} from './components/KurikulumView';
import {LaporanView} from './components/LaporanView';
import {LoginView} from './components/LoginView';
import {MateriView} from './components/MateriView';
import {NotifikasiView} from './components/NotifikasiView';
import {PengumumanView} from './components/PengumumanView';
import {PengumpulanView} from './components/PengumpulanView';
import {PenggunaView} from './components/PenggunaView';
import {PenilaianView} from './components/PenilaianView';
import {ProfilView} from './components/ProfilView';
import {SarprasView} from './components/SarprasView';
import {Sidebar} from './components/Sidebar';
import {SiswaView} from './components/SiswaView';
import {ToastBanner, ToastState} from './components/ToastBanner';
import {TugasView} from './components/TugasView';
import {useAuth} from './hooks/useAuth';
import {useFirestoreEduStore} from './hooks/useFirestoreEduStore';
import {NavSection, SaveResult} from './types/edu';
import {
  computeReminderAlerts,
  getLocalIsoDate,
  getLocalTimeHHMM,
} from './utils/dailyActivityHelpers';
import {
  getDeadlineUrgency,
  isSectionAllowedForRole,
  resolveGuruScope,
} from './utils/eduHelpers';

const SECTION_TITLES: Record<NavSection, string> = {
  dashboard: 'Dashboard Utama',
  kegiatan: 'Kegiatan Harian & Muhasabah',
  siswa: 'Manajemen Data Siswa',
  guru: 'Manajemen Data Guru',
  kelas: 'Manajemen Data Kelas',
  kurikulum: 'Kurikulum & Jadwal Pelajaran',
  sarpras: 'Sarana & Prasarana',
  keuangan: 'Keuangan Sekolah',
  laporan: 'Laporan Data Pendidikan',
  pengguna: 'Hak Akses & Firebase',
  materi: 'Materi Pembelajaran',
  tugas: 'Manajemen Tugas',
  pengumpulan: 'Pengumpulan Tugas',
  penilaian: 'Penilaian & Hasil Belajar',
  kehadiran: 'Kehadiran Siswa',
  pengumuman: 'Pengumuman',
  notifikasi: 'Pusat Notifikasi',
  profil: 'Profil Saya',
};

function EduManageShell() {
  const {
    isDemoPreview,
    showLogin,
    openLogin,
    enterDemoPreview,
    profile,
    activeRole,
    authReady,
    authError,
    authLoading,
    authProviderInfo,
    firestoreStatus,
    allUsers,
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    resendVerificationEmail,
    refreshVerificationStatus,
    refreshFirestoreConnection,
    logout,
    switchRoleView,
    loadAllUsers,
    updateUserRole,
    updateUserStatus,
    updateUserAccessSettings,
    updateOwnProfile,
    changeOwnPassword,
    sendOwnPasswordResetEmail,
  } = useAuth();

  const {
    data,
    loading,
    saving,
    loadError,
    clearLoadError,
    seedSampleDataToFirestore,
    addSiswa,
    updateSiswa,
    deleteSiswa,
    addGuru,
    updateGuru,
    deleteGuru,
    addKelas,
    updateKelas,
    deleteKelas,
    addMataPelajaran,
    updateMataPelajaran,
    deleteMataPelajaran,
    addJadwal,
    updateJadwal,
    deleteJadwal,
    addSarpras,
    updateSarpras,
    deleteSarpras,
    addTransaksi,
    updateTransaksi,
    deleteTransaksi,
    addLaporan,
    updateLaporan,
    deleteLaporan,
    addMateri,
    updateMateri,
    deleteMateri,
    addTugas,
    updateTugas,
    deleteTugas,
    submitTugas,
    reviseTugasSubmission,
    savePenilaian,
    deletePenilaian,
    saveKehadiranBatch,
    deleteKehadiran,
    addPengumuman,
    updatePengumuman,
    deletePengumuman,
    markNotifikasiRead,
    addKegiatanHarian,
    updateKegiatanHarian,
    deleteKegiatanHarian,
    saveEvaluasiHarian,
    deleteEvaluasiHarian,
    seedStarterKegiatanHarian,
  } = useFirestoreEduStore(authReady, profile, activeRole, isDemoPreview);

  const [activeSection, setActiveSection] = useState<NavSection>(() => {
    if (typeof window === 'undefined') return 'dashboard';
    const requested = new URLSearchParams(window.location.search).get('section');
    if (requested && requested in SECTION_TITLES) {
      return requested as NavSection;
    }
    return 'dashboard';
  });
  const [preselectedTugasId, setPreselectedTugasId] = useState<
    string | undefined
  >(undefined);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isSeedDialogOpen, setIsSeedDialogOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Guard activeSection whenever activeRole changes so restricted tabs never stay open
  useEffect(() => {
    if (!isSectionAllowedForRole(activeRole, activeSection)) {
      setActiveSection('dashboard');
    }
  }, [activeRole, activeSection]);

  const guruScope = useMemo(
    () => (profile ? resolveGuruScope(profile, activeRole, data) : undefined),
    [profile, activeRole, data],
  );

  const unreadNotifCount = useMemo(() => {
    if (!profile) return 0;
    const siswaKelas = profile.kelasSiswa || 'X Tahfidz';
    const unreadNotifs = data.notifikasi.filter((n) => {
      if (n.isRead) return false;
      if (activeRole === 'siswa') {
        return (
          n.audienceKey === `user:${profile.uid}` ||
          n.audienceKey === 'kelas:Semua Kelas' ||
          n.audienceKey === `kelas:${siswaKelas}`
        );
      }
      if (activeRole === 'guru') {
        return (
          n.audienceKey === `user:${profile.uid}` ||
          n.audienceKey === 'role:guru' ||
          n.audienceKey === 'kelas:Semua Kelas'
        );
      }
      return true;
    }).length;

    if (activeRole !== 'siswa') return unreadNotifs;

    const deadlineAlerts = data.tugas
      .filter((t) => t.kelas === siswaKelas)
      .filter(
        (t) =>
          !data.pengumpulanTugas.some(
            (p) => p.tugasId === t.id && p.siswaUid === profile.uid,
          ),
      )
      .filter((t) => {
        const u = getDeadlineUrgency(t.batasPengumpulan);
        return u.isSoon || u.isOverdue;
      }).length;

    return unreadNotifs + deadlineAlerts;
  }, [profile, activeRole, data.notifikasi, data.tugas, data.pengumpulanTugas]);

  const dailyReminderBadgeCount = useMemo(
    () =>
      computeReminderAlerts(
        data.kegiatanHarian,
        getLocalIsoDate(),
        getLocalTimeHHMM(),
      ).unreadCount,
    [data.kegiatanHarian],
  );

  const handleNavigateSection = (
    section: NavSection,
    contextTugasId?: string,
  ) => {
    setPreselectedTugasId(contextTugasId);
    setActiveSection(section);
  };

  const handleNotify = (res: SaveResult, successMsg: string) => {
    if (res.ok) {
      if (successMsg) setToast({type: 'success', message: successMsg});
    } else {
      setToast({
        type: 'error',
        message:
          res.error || 'Terjadi kegagalan saat menyimpan ke Cloud Firestore.',
      });
    }
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09090D] text-white">
        <div className="text-center space-y-2">
          <div className="mx-auto h-9 w-9 animate-spin rounded-full border-2 border-[#EC4899] border-t-transparent" />
          <p className="text-sm text-[#FBCFE8]">Menyiapkan sesi EduManage MPI...</p>
        </div>
      </div>
    );
  }

  if (!profile || showLogin) {
    return (
      <LoginView
        authLoading={authLoading}
        authError={authError}
        firestoreStatus={firestoreStatus}
        onLoginGoogle={loginWithGoogle}
        onLoginEmail={loginWithEmail}
        onRegisterEmail={registerWithEmail}
        onContinueDemo={enterDemoPreview}
      />
    );
  }

  if (profile.emailVerified === false) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09090D] px-4 text-white">
        <div className="w-full max-w-md space-y-4 rounded-2xl border border-[#EC4899]/35 bg-[#12121A] p-6">
          <h1 className="font-display text-lg font-bold text-white">
            Verifikasi Email Diperlukan
          </h1>
          <p className="text-xs leading-relaxed text-slate-300">
            Akun <span className="font-semibold text-[#FBCFE8]">{profile.email}</span>{' '}
            belum terverifikasi. Sesuai aturan keamanan Cloud Firestore, hanya akun
            dengan email terverifikasi yang dapat membaca dan menyimpan data sekolah.
          </p>
          <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={async () => {
                const res = await refreshVerificationStatus();
                handleNotify(res, res.message || 'Status verifikasi diperbarui.');
              }}
              className="rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-4 py-2.5 text-xs font-semibold text-white hover:opacity-95"
            >
              Saya Sudah Verifikasi (Periksa Ulang)
            </button>
            <button
              type="button"
              onClick={async () => {
                const res = await resendVerificationEmail();
                handleNotify(res, res.message || 'Email verifikasi dikirim.');
              }}
              className="rounded-xl border border-[#EC4899]/40 bg-white/5 px-4 py-2.5 text-xs font-semibold text-[#FBCFE8] hover:bg-white/10"
            >
              Kirim Ulang Email Verifikasi
            </button>
            <button
              type="button"
              onClick={logout}
              className="rounded-xl border border-white/15 bg-transparent px-4 py-2 text-xs text-slate-300 hover:bg-white/5"
            >
              Keluar & Masuk dengan Google
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (profile.statusAkun === 'Nonaktif') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09090D] px-4 text-white">
        <div className="w-full max-w-md space-y-4 rounded-2xl border border-amber-500/35 bg-[#12121A] p-6">
          <h1 className="font-display text-lg font-bold text-white">
            Akun Dinonaktifkan
          </h1>
          <p className="text-xs leading-relaxed text-slate-300">
            Akun <span className="font-semibold text-[#FBCFE8]">{profile.email}</span>{' '}
            saat ini berstatus <span className="font-semibold text-amber-300">Nonaktif</span>{' '}
            oleh Administrator sekolah sehingga akses ke data pembelajaran dibatasi.
            Hubungi Administrator madrasah untuk mengaktifkan kembali akun Anda.
          </p>
          <button
            type="button"
            onClick={logout}
            className="w-full rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-4 py-2.5 text-xs font-semibold text-white hover:opacity-95"
          >
            Keluar dari Akun
          </button>
        </div>
      </div>
    );
  }

  const activeHeaderTitle =
    activeRole === 'siswa' && activeSection === 'tugas'
      ? 'Tugas Saya'
      : activeRole === 'siswa' && activeSection === 'penilaian'
        ? 'Nilai Saya'
        : activeRole === 'siswa' && activeSection === 'kehadiran'
          ? 'Kehadiran Saya'
          : SECTION_TITLES[activeSection];

  return (
    <div className="flex min-h-screen w-full max-w-full overflow-x-hidden bg-[#09090D] text-white">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={(sec) => handleNavigateSection(sec)}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        profile={profile}
        activeRole={activeRole}
        unreadNotifCount={unreadNotifCount}
        dailyReminderBadgeCount={dailyReminderBadgeCount}
        isDemoPreview={isDemoPreview}
        onSwitchRole={switchRoleView}
        onRequestSeed={() => setIsSeedDialogOpen(true)}
        onLogout={isDemoPreview ? openLogin : logout}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-white/10 bg-[#09090D]/90 px-4 py-3 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              aria-label="Buka menu navigasi"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-[#12121A] text-white hover:border-[#EC4899] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-xs sm:text-sm">
              <span className="hidden text-slate-400 sm:inline whitespace-nowrap">
                EduManage MPI
              </span>
              <span className="hidden text-slate-600 sm:inline">/</span>
              <span className="font-semibold text-white truncate">
                {activeHeaderTitle}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="hidden rounded-lg border border-[#EC4899]/30 bg-[#1A1320] px-2.5 py-1 text-[11px] font-semibold uppercase text-[#FBCFE8] sm:inline-block">
              {activeRole}
            </span>
            {isDemoPreview && (
              <button
                type="button"
                onClick={openLogin}
                className="rounded-xl border border-[#EC4899]/40 bg-[#1A1320] px-3 py-2 text-xs font-semibold text-[#FBCFE8] hover:bg-[#BE185D]/25 whitespace-nowrap shrink-0"
              >
                Masuk Cloud
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveSection('laporan')}
              className="rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95 whitespace-nowrap shrink-0"
            >
              Rekap Laporan
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1320px] min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          {loadError && (
            <ToastBanner
              toast={{type: 'error', message: loadError}}
              onDismiss={clearLoadError}
            />
          )}
          <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

          {activeSection === 'dashboard' && (
            <DashboardView
              data={data}
              profile={profile}
              activeRole={activeRole}
              loading={loading}
              firestoreStatus={firestoreStatus}
              onRetryConnection={refreshFirestoreConnection}
              onNavigate={handleNavigateSection}
              onSeedSample={
                profile.role === 'admin'
                  ? () => setIsSeedDialogOpen(true)
                  : undefined
              }
            />
          )}

          {activeSection === 'siswa' && activeRole !== 'siswa' && (
            <SiswaView
              siswaList={data.siswa}
              kelasList={data.kelas}
              activeRole={activeRole}
              guruScope={guruScope}
              saving={saving}
              onAdd={addSiswa}
              onUpdate={updateSiswa}
              onDelete={deleteSiswa}
              onNotify={handleNotify}
            />
          )}

          {activeSection === 'guru' && activeRole !== 'siswa' && (
            <GuruView
              guruList={data.guru}
              activeRole={activeRole}
              saving={saving}
              onAdd={addGuru}
              onUpdate={updateGuru}
              onDelete={deleteGuru}
              onNotify={handleNotify}
            />
          )}

          {activeSection === 'kelas' && (
            <KelasView
              kelasList={data.kelas}
              siswaList={data.siswa}
              guruList={data.guru}
              activeRole={activeRole}
              guruScope={guruScope}
              saving={saving}
              onAdd={addKelas}
              onUpdate={updateKelas}
              onDelete={deleteKelas}
              onNotify={handleNotify}
            />
          )}

          {activeSection === 'kurikulum' && (
            <KurikulumView
              mapelList={data.mataPelajaran}
              jadwalList={data.jadwal}
              guruList={data.guru}
              kelasList={data.kelas}
              profile={profile}
              activeRole={activeRole}
              saving={saving}
              onAddMapel={addMataPelajaran}
              onUpdateMapel={updateMataPelajaran}
              onDeleteMapel={deleteMataPelajaran}
              onAddJadwal={addJadwal}
              onUpdateJadwal={updateJadwal}
              onDeleteJadwal={deleteJadwal}
              onNotify={handleNotify}
            />
          )}

          {activeSection === 'sarpras' && (
            <SarprasView
              sarprasList={data.sarpras}
              activeRole={activeRole}
              saving={saving}
              onAdd={addSarpras}
              onUpdate={updateSarpras}
              onDelete={deleteSarpras}
              onNotify={handleNotify}
            />
          )}

          {activeSection === 'keuangan' && activeRole === 'admin' && (
            <KeuanganView
              transaksiList={data.keuangan}
              saving={saving}
              onAdd={addTransaksi}
              onUpdate={updateTransaksi}
              onDelete={deleteTransaksi}
              onNotify={handleNotify}
            />
          )}

          {activeSection === 'laporan' && (
            <LaporanView
              data={data}
              profile={profile}
              activeRole={activeRole}
              saving={saving}
              onAddLaporan={addLaporan}
              onUpdateLaporan={updateLaporan}
              onDeleteLaporan={deleteLaporan}
              onNotify={handleNotify}
            />
          )}

          {activeSection === 'pengguna' && activeRole === 'admin' && (
            <PenggunaView
              currentUser={profile}
              allUsers={allUsers}
              kelasList={data.kelas}
              mapelList={data.mataPelajaran}
              siswaList={data.siswa}
              eduData={data}
              firestoreStatus={firestoreStatus}
              onLoadUsers={loadAllUsers}
              onRetryConnection={refreshFirestoreConnection}
              onUpdateRole={updateUserRole}
              onUpdateStatus={updateUserStatus}
              onUpdateAccessSettings={updateUserAccessSettings}
              onNavigateSection={(sec) => handleNavigateSection(sec)}
              onNotify={handleNotify}
            />
          )}

          {activeSection === 'materi' && (
            <MateriView
              data={data}
              profile={profile}
              activeRole={activeRole}
              saving={saving}
              onAdd={addMateri}
              onUpdate={updateMateri}
              onDelete={deleteMateri}
              onNotify={handleNotify}
            />
          )}

          {activeSection === 'tugas' && (
            <TugasView
              data={data}
              profile={profile}
              activeRole={activeRole}
              saving={saving}
              onAdd={addTugas}
              onUpdate={updateTugas}
              onDelete={deleteTugas}
              onNavigateSection={handleNavigateSection}
              onNotify={handleNotify}
            />
          )}

          {activeSection === 'pengumpulan' && (
            <PengumpulanView
              data={data}
              profile={profile}
              activeRole={activeRole}
              saving={saving}
              preselectedTugasId={preselectedTugasId}
              onSubmitTugas={submitTugas}
              onReviseTugas={reviseTugasSubmission}
              onSavePenilaian={savePenilaian}
              onNotify={handleNotify}
            />
          )}

          {activeSection === 'penilaian' && (
            <PenilaianView
              data={data}
              profile={profile}
              activeRole={activeRole}
              saving={saving}
              onSavePenilaian={savePenilaian}
              onDeletePenilaian={deletePenilaian}
              onNotify={handleNotify}
            />
          )}

          {activeSection === 'kehadiran' && (
            <KehadiranView
              data={data}
              profile={profile}
              activeRole={activeRole}
              saving={saving}
              onSaveKehadiranBatch={saveKehadiranBatch}
              onDeleteKehadiran={deleteKehadiran}
              onNotify={handleNotify}
            />
          )}

          {activeSection === 'pengumuman' && (
            <PengumumanView
              data={data}
              profile={profile}
              activeRole={activeRole}
              saving={saving}
              onAdd={addPengumuman}
              onUpdate={updatePengumuman}
              onDelete={deletePengumuman}
              onNotify={handleNotify}
            />
          )}

          {activeSection === 'notifikasi' && (
            <NotifikasiView
              data={data}
              profile={profile}
              activeRole={activeRole}
              onMarkRead={markNotifikasiRead}
              onNavigateSection={handleNavigateSection}
            />
          )}

          {activeSection === 'kegiatan' && (
            <KegiatanHarianView
              kegiatanList={data.kegiatanHarian}
              evaluasiList={data.evaluasiHarian}
              profile={profile}
              saving={saving}
              onAddKegiatan={addKegiatanHarian}
              onUpdateKegiatan={updateKegiatanHarian}
              onDeleteKegiatan={deleteKegiatanHarian}
              onSaveEvaluasi={saveEvaluasiHarian}
              onDeleteEvaluasi={deleteEvaluasiHarian}
              onSeedStarter={seedStarterKegiatanHarian}
              onNotify={handleNotify}
            />
          )}

          {activeSection === 'profil' && (
            <ProfilView
              data={data}
              profile={profile}
              activeRole={activeRole}
              hasPasswordProvider={authProviderInfo.hasPasswordProvider}
              hasGoogleProvider={authProviderInfo.hasGoogleProvider}
              onUpdateOwnProfile={updateOwnProfile}
              onChangePassword={changeOwnPassword}
              onSendPasswordReset={sendOwnPasswordResetEmail}
              onNotify={handleNotify}
            />
          )}
        </main>
      </div>

      <ConfirmDialog
        isOpen={isSeedDialogOpen}
        onClose={() => setIsSeedDialogOpen(false)}
        onConfirm={async () => {
          const res = await seedSampleDataToFirestore();
          handleNotify(
            res,
            res.message ||
              'Data contoh MA Al-Hikmah Terpadu berhasil disimpan ke Cloud Firestore.',
          );
        }}
        title="Isi Data Contoh ke Cloud Firestore"
        message="Tindakan ini akan menyimpan data contoh awal yang belum ada (siswa, guru, kelas, kurikulum, jadwal, sarpras, keuangan, laporan, materi, tugas, penilaian, kehadiran, pengumuman, dan notifikasi) ke Cloud Firestore tanpa membuat duplikasi jika diklik ulang. Lanjutkan?"
        confirmLabel="Ya, Isi Data Contoh"
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <EduManageShell />
    </ErrorBoundary>
  );
}
