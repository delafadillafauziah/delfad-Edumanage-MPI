import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {useCallback, useEffect, useState} from 'react';
import {
  auth,
  db,
  formatReadableFirestoreError,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from '../firebase/config';
import {SaveResult, UserProfile, UserRole} from '../types/edu';

const BOOTSTRAP_ADMIN_EMAIL = 'delaafadillafauziah@gmail.com';

function mapAuthError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('auth/operation-not-allowed')) {
    return 'Provider Email/Password belum diaktifkan di Firebase Console (Authentication → Sign-in method). Gunakan tombol Masuk dengan Google, atau aktifkan Email/Password di Firebase Console.';
  }
  if (msg.includes('auth/popup-closed-by-user')) {
    return 'Jendela login Google ditutup sebelum proses selesai.';
  }
  if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password')) {
    return 'Email atau kata sandi tidak sesuai.';
  }
  if (msg.includes('auth/user-not-found')) {
    return 'Akun email belum terdaftar. Silakan daftar atau masuk menggunakan Google.';
  }
  if (msg.includes('auth/email-already-in-use')) {
    return 'Email sudah terdaftar. Silakan pilih mode Masuk.';
  }
  if (msg.includes('auth/weak-password')) {
    return 'Kata sandi minimal 6 karakter.';
  }
  if (msg.includes('auth/popup-blocked')) {
    return 'Popup login diblokir browser. Izinkan popup untuk situs ini lalu coba lagi.';
  }
  if (msg.includes('auth/requires-recent-login')) {
    return 'Demi keamanan, silakan keluar dan masuk kembali terlebih dahulu sebelum mengganti kata sandi.';
  }
  return msg;
}

const DEMO_PREVIEW_PROFILE: UserProfile = {
  uid: 'demo-admin',
  email: 'delaafadillafauziah@gmail.com',
  displayName: 'Dr. H. Lukmanul Hakim, M.Pd.I',
  role: 'admin',
  statusAkun: 'Aktif',
  kelasSiswa: 'XII IPA 1',
  emailVerified: true,
};

function isAutostartPreviewEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('autostart') === '1';
}

export function useAuth() {
  const autostartForced = isAutostartPreviewEnabled();
  const [isDemoPreview, setIsDemoPreview] = useState<boolean>(true);
  const [showLogin, setShowLogin] = useState<boolean>(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(
    DEMO_PREVIEW_PROFILE,
  );
  const [activeRole, setActiveRole] = useState<UserRole>('admin');
  const [authReady, setAuthReady] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [firestoreStatus, setFirestoreStatus] = useState<{
    checked: boolean;
    connected: boolean;
    message: string;
  }>({
    checked: false,
    connected: false,
    message: 'Memeriksa koneksi Cloud Firestore...',
  });

  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);

  const refreshFirestoreConnection = useCallback(async () => {
    setFirestoreStatus({
      checked: false,
      connected: false,
      message: 'Memeriksa koneksi Cloud Firestore...',
    });
    const res = await testFirestoreConnection();
    setFirestoreStatus({
      checked: true,
      connected: res.connected,
      message: res.message,
    });
    return res;
  }, []);

  useEffect(() => {
    let mounted = true;
    testFirestoreConnection().then((res) => {
      if (!mounted) return;
      setFirestoreStatus({
        checked: true,
        connected: res.connected,
        message: res.message,
      });
    });
    return () => {
      mounted = false;
    };
  }, []);

  const syncUserProfile = useCallback(
    async (user: User, preferredRoleOnLogin?: UserRole) => {
      const userRef = doc(db, 'users', user.uid);
      const isBootstrapAdmin =
        user.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL &&
        user.emailVerified;

      try {
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          const resolvedRole: UserRole = isBootstrapAdmin ? 'admin' : data.role;
          if (isBootstrapAdmin && data.role !== 'admin') {
            await updateDoc(userRef, {
              role: 'admin',
              updatedAt: serverTimestamp(),
            });
          }
          const loaded: UserProfile = {
            uid: user.uid,
            email: data.email || user.email || '',
            displayName: data.displayName || user.displayName || 'Pengguna MPI',
            role: resolvedRole,
            statusAkun: data.statusAkun === 'Nonaktif' ? 'Nonaktif' : 'Aktif',
            kelasSiswa: data.kelasSiswa || 'X Tahfidz',
            nisn: data.nisn || '',
            nip: data.nip || '',
            telepon: data.telepon || '',
            alamat: data.alamat || '',
            bio: data.bio || '',
            kelasDiampu: Array.isArray(data.kelasDiampu) ? data.kelasDiampu : [],
            mapelDiampu: Array.isArray(data.mapelDiampu) ? data.mapelDiampu : [],
            emailVerified: user.emailVerified,
          };
          setProfile(loaded);
          if (resolvedRole === 'admin' && preferredRoleOnLogin) {
            setActiveRole(preferredRoleOnLogin);
          } else {
            setActiveRole(resolvedRole);
          }
          return;
        }

        // First-time user profile creation (only verified users can write per firestore.rules)
        const initialRole: UserRole = isBootstrapAdmin ? 'admin' : 'siswa';
        const newProfile: UserProfile = {
          uid: user.uid,
          email: user.email || '',
          displayName:
            user.displayName || user.email?.split('@')[0] || 'Pengguna MPI',
          role: initialRole,
          statusAkun: 'Aktif',
          kelasSiswa: 'X Tahfidz',
          emailVerified: user.emailVerified,
        };

        if (user.emailVerified) {
          const {emailVerified: _ev, ...firestoreProfile} = newProfile;
          await setDoc(userRef, {
            ...firestoreProfile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        setProfile(newProfile);
        if (initialRole === 'admin' && preferredRoleOnLogin) {
          setActiveRole(preferredRoleOnLogin);
        } else {
          setActiveRole(initialRole);
        }
      } catch (err) {
        setAuthError(formatReadableFirestoreError(err));
        const fallbackRole: UserRole = isBootstrapAdmin ? 'admin' : 'siswa';
        setProfile({
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || 'Pengguna MPI',
          role: fallbackRole,
          kelasSiswa: 'X Tahfidz',
          emailVerified: user.emailVerified,
        });
        setActiveRole(fallbackRole);
      }
    },
    [],
  );

  useEffect(() => {
    if (autostartForced) {
      setIsDemoPreview(true);
      setShowLogin(false);
      setProfile(DEMO_PREVIEW_PROFILE);
      setAuthReady(true);
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        setIsDemoPreview(false);
        setShowLogin(false);
        const storedPref = sessionStorage.getItem('edumanage_preferred_role') as
          | UserRole
          | null;
        await syncUserProfile(user, storedPref || undefined);
      } else {
        setIsDemoPreview(true);
        setProfile(DEMO_PREVIEW_PROFILE);
        setActiveRole('admin');
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [autostartForced, syncUserProfile]);

  const loginWithGoogle = async (preferredRole: UserRole) => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      sessionStorage.setItem('edumanage_preferred_role', preferredRole);
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({prompt: 'select_account'});
      const result = await signInWithPopup(auth, provider);
      await syncUserProfile(result.user, preferredRole);
      return {ok: true};
    } catch (err) {
      const message = mapAuthError(err);
      setAuthError(message);
      return {ok: false, error: message};
    } finally {
      setAuthLoading(false);
    }
  };

  const loginWithEmail = async (
    email: string,
    password: string,
    preferredRole: UserRole,
  ): Promise<SaveResult> => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      sessionStorage.setItem('edumanage_preferred_role', preferredRole);
      const cred = await signInWithEmailAndPassword(auth, email, password);
      if (!cred.user.emailVerified) {
        setAuthError(
          'Email akun belum terverifikasi. Cek inbox email Anda untuk verifikasi agar Cloud Firestore mengizinkan penyimpanan data.',
        );
      }
      await syncUserProfile(cred.user, preferredRole);
      return {ok: true};
    } catch (err) {
      const message = mapAuthError(err);
      setAuthError(message);
      return {ok: false, error: message};
    } finally {
      setAuthLoading(false);
    }
  };

  const registerWithEmail = async (
    displayName: string,
    email: string,
    password: string,
  ): Promise<SaveResult> => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, {displayName});
      await sendEmailVerification(cred.user);
      await syncUserProfile(cred.user, 'siswa');
      return {ok: true};
    } catch (err) {
      const message = mapAuthError(err);
      setAuthError(message);
      return {ok: false, error: message};
    } finally {
      setAuthLoading(false);
    }
  };

  const openLogin = useCallback(() => {
    setAuthError(null);
    setShowLogin(true);
  }, []);

  const enterDemoPreview = useCallback(() => {
    setAuthError(null);
    setIsDemoPreview(true);
    setShowLogin(false);
    setProfile(DEMO_PREVIEW_PROFILE);
    setActiveRole('admin');
    setAuthReady(true);
  }, []);

  const logout = async () => {
    sessionStorage.removeItem('edumanage_preferred_role');
    if (isDemoPreview) {
      setShowLogin(true);
      return;
    }
    await signOut(auth);
    setIsDemoPreview(true);
    setShowLogin(true);
    setProfile(DEMO_PREVIEW_PROFILE);
    setAllUsers([]);
  };

  const switchRoleView = (nextRole: UserRole) => {
    if (!profile) return;
    if (profile.role === 'admin') {
      sessionStorage.setItem('edumanage_preferred_role', nextRole);
      setActiveRole(nextRole);
    } else if (profile.role === 'guru' && (nextRole === 'guru' || nextRole === 'siswa')) {
      setActiveRole(nextRole);
    }
  };

  const loadAllUsers = useCallback(async (): Promise<SaveResult> => {
    if (!profile || profile.role !== 'admin') {
      return {ok: false, error: 'Hanya admin yang dapat melihat daftar pengguna.'};
    }
    try {
      const q = query(collection(db, 'users'), limit(100));
      const snap = await getDocs(q);
      const rows = snap.docs.map((d) => d.data() as UserProfile);
      setAllUsers(rows);
      return {ok: true};
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, 'users');
      } catch (wrapped) {
        return {ok: false, error: formatReadableFirestoreError(wrapped)};
      }
      return {ok: false, error: formatReadableFirestoreError(err)};
    }
  }, [profile]);

  const updateUserRole = async (
    targetUid: string,
    newRole: UserRole,
  ): Promise<SaveResult> => {
    if (!profile || profile.role !== 'admin') {
      return {ok: false, error: 'Hanya admin yang dapat mengubah peran pengguna.'};
    }
    try {
      const ref = doc(db, 'users', targetUid);
      await updateDoc(ref, {
        role: newRole,
        updatedAt: serverTimestamp(),
      });
      setAllUsers((prev) =>
        prev.map((u) => (u.uid === targetUid ? {...u, role: newRole} : u)),
      );
      if (targetUid === profile.uid) {
        setProfile((prev) => (prev ? {...prev, role: newRole} : prev));
      }
      return {ok: true};
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `users/${targetUid}`);
      } catch (wrapped) {
        return {ok: false, error: formatReadableFirestoreError(wrapped)};
      }
      return {ok: false, error: formatReadableFirestoreError(err)};
    }
  };

  const updateUserAccessSettings = async (
    targetUid: string,
    settings: {
      role: UserRole;
      statusAkun?: 'Aktif' | 'Nonaktif';
      kelasSiswa?: string;
      nisn?: string;
      nip?: string;
      kelasDiampu?: string[];
      mapelDiampu?: string[];
    },
  ): Promise<SaveResult> => {
    if (!profile || profile.role !== 'admin') {
      return {ok: false, error: 'Hanya admin yang dapat memperbarui akses pengguna.'};
    }
    const targetUser = allUsers.find((u) => u.uid === targetUid);
    if (
      settings.statusAkun === 'Nonaktif' &&
      (targetUid === profile.uid ||
        targetUser?.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL)
    ) {
      return {
        ok: false,
        error: 'Akun Administrator utama atau akun Anda sendiri tidak dapat dinonaktifkan.',
      };
    }
    try {
      const ref = doc(db, 'users', targetUid);
      const payload = {
        role: settings.role,
        ...(settings.statusAkun ? {statusAkun: settings.statusAkun} : {}),
        kelasSiswa: (settings.kelasSiswa || 'X Tahfidz').slice(0, 60),
        nisn: (settings.nisn || '').trim().slice(0, 20),
        nip: (settings.nip || '').trim().slice(0, 30),
        kelasDiampu: (settings.kelasDiampu || []).slice(0, 20),
        mapelDiampu: (settings.mapelDiampu || []).slice(0, 20),
        updatedAt: serverTimestamp(),
      };
      await updateDoc(ref, payload);
      setAllUsers((prev) =>
        prev.map((u) => (u.uid === targetUid ? {...u, ...payload} : u)),
      );
      if (targetUid === profile.uid) {
        setProfile((prev) => (prev ? {...prev, ...payload} : prev));
      }
      return {ok: true};
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `users/${targetUid}`);
      } catch (wrapped) {
        return {ok: false, error: formatReadableFirestoreError(wrapped)};
      }
      return {ok: false, error: formatReadableFirestoreError(err)};
    }
  };

  const updateUserStatus = async (
    targetUid: string,
    nextStatus: 'Aktif' | 'Nonaktif',
  ): Promise<SaveResult> => {
    if (!profile || profile.role !== 'admin') {
      return {ok: false, error: 'Hanya admin yang dapat mengubah status akun pengguna.'};
    }
    const targetUser = allUsers.find((u) => u.uid === targetUid);
    if (
      nextStatus === 'Nonaktif' &&
      (targetUid === profile.uid ||
        targetUser?.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL)
    ) {
      return {
        ok: false,
        error: 'Akun Administrator utama atau akun yang sedang aktif dipakai tidak dapat dinonaktifkan.',
      };
    }
    try {
      const ref = doc(db, 'users', targetUid);
      await updateDoc(ref, {
        statusAkun: nextStatus,
        updatedAt: serverTimestamp(),
      });
      setAllUsers((prev) =>
        prev.map((u) => (u.uid === targetUid ? {...u, statusAkun: nextStatus} : u)),
      );
      return {ok: true};
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `users/${targetUid}`);
      } catch (wrapped) {
        return {ok: false, error: formatReadableFirestoreError(wrapped)};
      }
      return {ok: false, error: formatReadableFirestoreError(err)};
    }
  };

  const updateOwnProfile = async (updates: {
    displayName: string;
    telepon: string;
    alamat: string;
    bio: string;
    nip?: string;
  }): Promise<SaveResult> => {
    if (!profile || !firebaseUser) {
      return {ok: false, error: 'Sesi login tidak ditemukan.'};
    }
    const cleanName = updates.displayName.trim();
    if (!cleanName) {
      return {ok: false, error: 'Nama tampilan wajib diisi.'};
    }
    try {
      const ref = doc(db, 'users', profile.uid);
      const baseFields: Record<string, unknown> = {
        displayName: cleanName.slice(0, 120),
        telepon: updates.telepon.trim().slice(0, 30),
        alamat: updates.alamat.trim().slice(0, 300),
        bio: updates.bio.trim().slice(0, 300),
        updatedAt: serverTimestamp(),
      };
      if (profile.role === 'guru' || profile.role === 'admin') {
        baseFields.nip = (updates.nip || '').trim().slice(0, 30);
      }

      await updateDoc(ref, baseFields);
      if (firebaseUser.displayName !== cleanName) {
        await updateProfile(firebaseUser, {displayName: cleanName});
      }

      setProfile((prev) =>
        prev
          ? {
              ...prev,
              displayName: cleanName.slice(0, 120),
              telepon: updates.telepon.trim().slice(0, 30),
              alamat: updates.alamat.trim().slice(0, 300),
              bio: updates.bio.trim().slice(0, 300),
              ...(profile.role === 'guru' || profile.role === 'admin'
                ? {nip: (updates.nip || '').trim().slice(0, 30)}
                : {}),
            }
          : prev,
      );
      return {ok: true};
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `users/${profile.uid}`);
      } catch (wrapped) {
        return {ok: false, error: formatReadableFirestoreError(wrapped)};
      }
      return {ok: false, error: formatReadableFirestoreError(err)};
    }
  };

  const resendVerificationEmail = async (): Promise<SaveResult> => {
    if (!firebaseUser) {
      return {ok: false, error: 'Tidak ada akun yang sedang masuk.'};
    }
    try {
      await sendEmailVerification(firebaseUser);
      return {
        ok: true,
        message: 'Email verifikasi telah dikirim ulang. Periksa inbox atau folder spam Anda.',
      };
    } catch (err) {
      return {ok: false, error: mapAuthError(err)};
    }
  };

  const refreshVerificationStatus = async (): Promise<SaveResult> => {
    if (!firebaseUser) {
      return {ok: false, error: 'Tidak ada akun yang sedang masuk.'};
    }
    try {
      await firebaseUser.reload();
      if (auth.currentUser) {
        const storedPref = sessionStorage.getItem('edumanage_preferred_role') as
          | UserRole
          | null;
        await syncUserProfile(auth.currentUser, storedPref || undefined);
        if (!auth.currentUser.emailVerified) {
          return {
            ok: false,
            error: 'Email masih belum terverifikasi. Klik tautan verifikasi di email Anda lalu coba lagi.',
          };
        }
        return {ok: true, message: 'Email berhasil terverifikasi!'};
      }
      return {ok: false, error: 'Sesi pengguna tidak ditemukan.'};
    } catch (err) {
      return {ok: false, error: mapAuthError(err)};
    }
  };

  const hasPasswordProvider = Boolean(
    firebaseUser?.providerData.some((p) => p.providerId === 'password'),
  );
  const hasGoogleProvider = Boolean(
    firebaseUser?.providerData.some((p) => p.providerId === 'google.com'),
  );

  const changeOwnPassword = async (
    currentPassword: string,
    newPassword: string,
  ): Promise<SaveResult> => {
    if (!firebaseUser || !firebaseUser.email) {
      return {ok: false, error: 'Sesi akun tidak ditemukan.'};
    }
    if (!hasPasswordProvider) {
      return {
        ok: false,
        error:
          'Akun ini masuk melalui Google Sign-In. Anda dapat mengirim tautan atur kata sandi ke email jika ingin menambahkan login kata sandi.',
      };
    }
    if (!currentPassword.trim()) {
      return {ok: false, error: 'Masukkan kata sandi saat ini.'};
    }
    if (newPassword.length < 6) {
      return {ok: false, error: 'Kata sandi baru minimal 6 karakter.'};
    }
    try {
      const cred = EmailAuthProvider.credential(firebaseUser.email, currentPassword);
      await reauthenticateWithCredential(firebaseUser, cred);
      await updatePassword(firebaseUser, newPassword);
      return {ok: true, message: 'Kata sandi akun berhasil diperbarui.'};
    } catch (err) {
      return {ok: false, error: mapAuthError(err)};
    }
  };

  const sendOwnPasswordResetEmail = async (): Promise<SaveResult> => {
    if (!firebaseUser || !firebaseUser.email) {
      return {ok: false, error: 'Email akun tidak ditemukan.'};
    }
    try {
      await sendPasswordResetEmail(auth, firebaseUser.email);
      return {
        ok: true,
        message: `Tautan atur ulang kata sandi telah dikirim ke ${firebaseUser.email}.`,
      };
    } catch (err) {
      return {ok: false, error: mapAuthError(err)};
    }
  };

  return {
    isDemoPreview,
    showLogin,
    openLogin,
    enterDemoPreview,
    firebaseUser,
    profile,
    activeRole,
    authReady,
    authError,
    authLoading,
    authProviderInfo: {
      hasPasswordProvider,
      hasGoogleProvider,
    },
    firestoreStatus,
    refreshFirestoreConnection,
    allUsers,
    setAuthError,
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    resendVerificationEmail,
    refreshVerificationStatus,
    logout,
    switchRoleView,
    loadAllUsers,
    updateUserRole,
    updateUserStatus,
    updateUserAccessSettings,
    updateOwnProfile,
    changeOwnPassword,
    sendOwnPasswordResetEmail,
  };
}
