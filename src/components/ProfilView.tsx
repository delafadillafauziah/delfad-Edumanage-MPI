import {KeyRound, Mail, Save, Shield, UserCheck} from 'lucide-react';
import React, {useEffect, useMemo, useState} from 'react';
import {
  EduDatabase,
  SaveResult,
  UserProfile,
  UserRole,
} from '../types/edu';
import {resolveGuruScope} from '../utils/eduHelpers';

interface ProfilViewProps {
  data: EduDatabase;
  profile: UserProfile;
  activeRole: UserRole;
  hasPasswordProvider?: boolean;
  hasGoogleProvider?: boolean;
  onUpdateOwnProfile: (updates: {
    displayName: string;
    telepon: string;
    alamat: string;
    bio: string;
    nip?: string;
  }) => Promise<SaveResult>;
  onChangePassword?: (
    currentPassword: string,
    newPassword: string,
  ) => Promise<SaveResult>;
  onSendPasswordReset?: () => Promise<SaveResult>;
  onNotify: (res: SaveResult, successMsg: string) => void;
}

export function ProfilView({
  data,
  profile,
  activeRole,
  hasPasswordProvider = false,
  hasGoogleProvider = true,
  onUpdateOwnProfile,
  onChangePassword,
  onSendPasswordReset,
  onNotify,
}: ProfilViewProps) {
  const isSiswaView = activeRole === 'siswa';
  const isGuruAccount = profile.role === 'guru' || profile.role === 'admin';
  const guruScope = useMemo(
    () => resolveGuruScope(profile, activeRole, data),
    [profile, activeRole, data],
  );

  const matchedSiswaRecord = useMemo(() => {
    if (!profile.nisn) return undefined;
    return data.siswa.find((s) => s.nisn === profile.nisn);
  }, [data.siswa, profile.nisn]);

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [telepon, setTelepon] = useState(profile.telepon || '');
  const [alamat, setAlamat] = useState(profile.alamat || '');
  const [bio, setBio] = useState(profile.bio || '');
  const [nip, setNip] = useState(profile.nip || '');
  const [saving, setSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setTelepon(profile.telepon || '');
    setAlamat(profile.alamat || '');
    setBio(profile.bio || '');
    setNip(profile.nip || '');
  }, [profile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await onUpdateOwnProfile({
        displayName,
        telepon,
        alamat,
        bio,
        ...(isGuruAccount ? {nip} : {}),
      });
      onNotify(res, 'Profil akun Anda berhasil diperbarui di Cloud Firestore.');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onChangePassword) return;
    if (newPassword !== confirmPassword) {
      onNotify(
        {ok: false, error: 'Konfirmasi kata sandi baru tidak cocok.'},
        '',
      );
      return;
    }
    setUpdatingPassword(true);
    try {
      const res = await onChangePassword(currentPassword, newPassword);
      if (res.ok) {
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      }
      onNotify(res, res.message || 'Kata sandi akun berhasil diperbarui.');
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleSendReset = async () => {
    if (!onSendPasswordReset) return;
    setSendingReset(true);
    try {
      const res = await onSendPasswordReset();
      onNotify(
        res,
        res.message || `Email atur ulang kata sandi dikirim ke ${profile.email}.`,
      );
    } finally {
      setSendingReset(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-xl font-bold text-white sm:text-2xl">
          Profil Saya
        </h1>
        <p className="text-xs text-slate-400 sm:text-sm">
          Informasi identitas akun, penempatan akademik, serta pembaruan biodata
          yang diizinkan sesuai peran.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Identity Summary Card */}
        <div className="space-y-4 rounded-2xl border border-[#EC4899]/30 bg-[#12121A] p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#BE185D] to-[#7E22CE] font-display text-lg font-bold text-white">
              {profile.displayName.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-white truncate">
                {profile.displayName}
              </h2>
              <p className="text-xs text-[#FBCFE8] truncate">{profile.email}</p>
            </div>
          </div>

          <div className="space-y-2.5 border-t border-white/10 pt-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Peran Akun</span>
              <span className="font-semibold uppercase text-[#F472B6]">
                {profile.role}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">UID Akun</span>
              <span className="font-mono text-slate-300 truncate max-w-[160px]">
                {profile.uid}
              </span>
            </div>

            {isSiswaView ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Kelas Terdaftar</span>
                  <span className="font-semibold text-white">
                    {profile.kelasSiswa || 'X Tahfidz'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">NISN</span>
                  <span className="font-mono text-slate-200 tabular-nums">
                    {profile.nisn || 'Belum ditautkan Admin'}
                  </span>
                </div>
                {matchedSiswaRecord && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Capaian Hafalan</span>
                    <span className="font-mono font-semibold text-[#F472B6] tabular-nums">
                      {matchedSiswaRecord.hafalanJuz} Juz
                    </span>
                  </div>
                )}
              </>
            ) : activeRole === 'admin' ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Wewenang</span>
                  <span className="font-semibold text-[#FBCFE8]">
                    Administrator (Akses Penuh Seluruh Modul)
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Cakupan Kelas</span>
                  <span className="font-medium text-white">
                    Semua Kelas & Pembelajaran
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">NIP / ID Pegawai</span>
                  <span className="font-mono text-slate-200 tabular-nums">
                    {profile.nip || '-'}
                  </span>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">NIP</span>
                  <span className="font-mono text-slate-200 tabular-nums">
                    {profile.nip || guruScope.matchedGuru?.nip || '-'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">Kelas Diampu</span>
                  <p className="mt-0.5 font-medium text-white">
                    {guruScope.isExplicitlyScoped
                      ? guruScope.kelasDiampu.join(' · ')
                      : 'Semua Kelas Aktif'}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">Mata Pelajaran</span>
                  <p className="mt-0.5 font-medium text-[#FBCFE8]">
                    {guruScope.mapelDiampu.slice(0, 4).join(' · ') || '-'}
                  </p>
                </div>
              </>
            )}
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-white/10 bg-black/35 p-3 text-[11px] text-slate-400">
            <Shield className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#A855F7]" />
            <span>
              {isSiswaView
                ? 'Perubahan kelas, NISN, nilai, atau hak akses peran hanya dapat dilakukan oleh Administrator.'
                : activeRole === 'admin'
                  ? 'Sebagai Administrator, Anda memiliki akses penuh terhadap seluruh modul akademik, keuangan, hak akses, dan integrasi Firebase.'
                  : 'Hak akses peran dan penempatan kelas resmi dikelola oleh Administrator madrasah.'}
            </span>
          </div>
        </div>

        {/* Editable Permitted Profile Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-white/10 bg-[#12121A] p-5 lg:col-span-2"
        >
          <div className="flex items-center gap-2 border-b border-white/10 pb-3">
            <UserCheck className="h-5 w-5 text-[#F472B6]" />
            <h2 className="font-display text-base font-semibold text-white">
              Perbarui Informasi Profil
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Nama Lengkap / Tampilan *
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Nomor Telepon / WhatsApp
              </label>
              <input
                type="text"
                value={telepon}
                onChange={(e) => setTelepon(e.target.value)}
                placeholder="0812xxxxxxxx"
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
            </div>

            {isGuruAccount && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                  NIP / NUPTK
                </label>
                <input
                  type="text"
                  value={nip}
                  onChange={(e) => setNip(e.target.value)}
                  placeholder="Masukkan NIP Anda"
                  className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 font-mono text-sm text-white focus:border-[#EC4899] focus:outline-none"
                />
              </div>
            )}

            <div className={isGuruAccount ? '' : 'sm:col-span-2'}>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Alamat Domisili
              </label>
              <input
                type="text"
                value={alamat}
                onChange={(e) => setAlamat(e.target.value)}
                placeholder="Alamat tempat tinggal..."
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
              Bio / Catatan Akademik Singkat
            </label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Contoh: Wali kelas X Tahfidz / Santri program Tahfidz Al-Qur'an..."
              className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
            />
          </div>

          <div className="flex justify-end border-t border-white/10 pt-4">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-5 py-2.5 text-xs font-semibold text-white shadow-md hover:opacity-95 disabled:opacity-50 sm:text-sm whitespace-nowrap"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Profil'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Account Security & Password Management */}
      <div className="rounded-2xl border border-white/10 bg-[#12121A] p-5">
        <div className="flex flex-col gap-3 border-b border-white/10 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-5 w-5 text-[#A855F7]" />
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                Keamanan Akun & Pengaturan Kata Sandi
              </h2>
              <p className="text-xs text-slate-400">
                Metode masuk aktif:{' '}
                <span className="font-semibold text-[#FBCFE8]">
                  {[
                    hasGoogleProvider ? 'Google Sign-In' : null,
                    hasPasswordProvider ? 'Email & Kata Sandi' : null,
                  ]
                    .filter(Boolean)
                    .join(' + ') || 'Firebase Auth'}
                </span>{' '}
                · Status:{' '}
                <span className="font-semibold text-emerald-400">
                  {profile.emailVerified ? 'Email Terverifikasi' : 'Belum Terverifikasi'}
                </span>
              </p>
            </div>
          </div>

          {onSendPasswordReset && (
            <button
              type="button"
              disabled={sendingReset}
              onClick={handleSendReset}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-[#FBCFE8] hover:bg-white/10 disabled:opacity-50 whitespace-nowrap"
            >
              <Mail className="h-3.5 w-3.5" />
              <span>
                {sendingReset
                  ? 'Mengirim...'
                  : hasPasswordProvider
                    ? 'Kirim Email Reset Kata Sandi'
                    : 'Kirim Tautan Atur Kata Sandi'}
              </span>
            </button>
          )}
        </div>

        {hasPasswordProvider && onChangePassword ? (
          <form onSubmit={handlePasswordSubmit} className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                  Kata Sandi Saat Ini *
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                  Kata Sandi Baru *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                  Konfirmasi Kata Sandi Baru *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi kata sandi baru"
                  className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={updatingPassword}
                className="inline-flex items-center gap-2 rounded-xl border border-[#EC4899]/40 bg-[#1A1320] px-4 py-2 text-xs font-semibold text-[#FBCFE8] hover:bg-[#EC4899]/15 disabled:opacity-50"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>
                  {updatingPassword ? 'Memperbarui...' : 'Perbarui Kata Sandi'}
                </span>
              </button>
            </div>
          </form>
        ) : (
          <p className="mt-4 text-xs leading-relaxed text-slate-400">
            Akun Anda terautentikasi menggunakan <strong className="text-white">Google Sign-In</strong>.
            Pengelolaan kata sandi utama mengikuti akun Google Anda, atau klik{' '}
            <strong className="text-[#FBCFE8]">Kirim Tautan Atur Kata Sandi</strong>{' '}
            jika ingin mengaktifkan kata sandi email cadangan.
          </p>
        )}
      </div>
    </div>
  );
}
