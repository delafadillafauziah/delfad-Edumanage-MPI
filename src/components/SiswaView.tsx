import {Edit2, Plus, Search, Trash2} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import {KELAS_OPTIONS} from '../data/seedData';
import {
  JenisKelamin,
  KelasItem,
  ProgramSiswa,
  SaveResult,
  Siswa,
  StatusSiswa,
  UserRole,
} from '../types/edu';
import {GuruScope} from '../utils/eduHelpers';
import {ConfirmDialog} from './ConfirmDialog';
import {Modal} from './Modal';

interface SiswaViewProps {
  siswaList: Siswa[];
  kelasList: KelasItem[];
  activeRole: UserRole;
  guruScope?: GuruScope;
  saving: boolean;
  onAdd: (item: Omit<Siswa, 'id'>) => Promise<SaveResult>;
  onUpdate: (item: Siswa) => Promise<SaveResult>;
  onDelete: (id: string) => Promise<SaveResult>;
  onNotify: (res: SaveResult, successMsg: string) => void;
}

const EMPTY_FORM: Omit<Siswa, 'id'> = {
  nisn: '',
  nama: '',
  jenisKelamin: 'Perempuan',
  kelas: KELAS_OPTIONS[0],
  program: 'Reguler',
  hafalanJuz: 1,
  namaWali: '',
  teleponWali: '',
  alamat: '',
  status: 'Aktif',
  tanggalMasuk: new Date().toISOString().slice(0, 10),
};

export function SiswaView({
  siswaList,
  kelasList,
  activeRole,
  guruScope,
  saving,
  onAdd,
  onUpdate,
  onDelete,
  onNotify,
}: SiswaViewProps) {
  const [search, setSearch] = useState('');
  const [filterKelas, setFilterKelas] = useState<string>('Semua');
  const [filterStatus, setFilterStatus] = useState<string>('Semua');

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Siswa | null>(null);
  const [form, setForm] = useState<Omit<Siswa, 'id'>>(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Siswa | null>(null);

  const canCreateOrDelete = activeRole === 'admin';
  const canEditFull = activeRole === 'admin';
  const canEditLimited = activeRole === 'admin' || activeRole === 'guru';

  const isGuruScoped =
    activeRole === 'guru' && Boolean(guruScope?.isExplicitlyScoped);

  const scopedSiswaList = useMemo(() => {
    if (!isGuruScoped || !guruScope || guruScope.kelasDiampu.length === 0) {
      return siswaList;
    }
    return siswaList.filter((s) => guruScope.kelasDiampu.includes(s.kelas));
  }, [siswaList, isGuruScoped, guruScope]);

  const kelasOptions = useMemo(() => {
    if (isGuruScoped && guruScope && guruScope.kelasDiampu.length > 0) {
      return guruScope.kelasDiampu;
    }
    const all = new Set([
      ...KELAS_OPTIONS,
      ...kelasList.map((k) => k.nama),
      ...scopedSiswaList.map((s) => s.kelas),
    ]);
    return Array.from(all);
  }, [kelasList, scopedSiswaList, isGuruScoped, guruScope]);

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedSiswaList.filter((s) => {
      const matchQuery =
        !q ||
        s.nama.toLowerCase().includes(q) ||
        s.nisn.toLowerCase().includes(q) ||
        s.namaWali.toLowerCase().includes(q) ||
        s.program.toLowerCase().includes(q);
      const matchKelas = filterKelas === 'Semua' || s.kelas === filterKelas;
      const matchStatus =
        filterStatus === 'Semua' || s.status === filterStatus;
      return matchQuery && matchKelas && matchStatus;
    });
  }, [scopedSiswaList, search, filterKelas, filterStatus]);

  const openAddModal = () => {
    setEditingItem(null);
    setForm({...EMPTY_FORM, kelas: kelasOptions[0] || KELAS_OPTIONS[0]});
    setFormError('');
    setIsFormOpen(true);
  };

  const openEditModal = (item: Siswa) => {
    setEditingItem(item);
    setForm({
      nisn: item.nisn,
      nama: item.nama,
      jenisKelamin: item.jenisKelamin,
      kelas: item.kelas,
      program: item.program,
      hafalanJuz: item.hafalanJuz,
      namaWali: item.namaWali,
      teleponWali: item.teleponWali,
      alamat: item.alamat,
      status: item.status,
      tanggalMasuk: item.tanggalMasuk,
    });
    setFormError('');
    setIsFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = {
      ...form,
      nisn: form.nisn.trim(),
      nama: form.nama.trim(),
      namaWali: form.namaWali.trim(),
      teleponWali: form.teleponWali.trim(),
      alamat: form.alamat.trim(),
      hafalanJuz: Math.max(0, Math.min(30, Number(form.hafalanJuz) || 0)),
    };

    if (cleaned.nisn.length < 4 || cleaned.nisn.length > 20) {
      setFormError('NISN wajib terdiri dari 4 sampai 20 karakter.');
      return;
    }
    if (cleaned.nama.length < 2 || cleaned.nama.length > 120) {
      setFormError('Nama lengkap siswa minimal 2 karakter (maks. 120).');
      return;
    }
    if (cleaned.namaWali.length < 2 || cleaned.namaWali.length > 120) {
      setFormError('Nama wali murid minimal 2 karakter (maks. 120).');
      return;
    }
    if (cleaned.teleponWali.length > 30 || cleaned.alamat.length > 300) {
      setFormError('Nomor telepon wali maksimal 30 karakter dan alamat maksimal 300 karakter.');
      return;
    }
    if (!cleaned.tanggalMasuk || cleaned.tanggalMasuk.length < 4) {
      setFormError('Tanggal masuk wajib diisi.');
      return;
    }

    const res = editingItem
      ? await onUpdate({...cleaned, id: editingItem.id})
      : await onAdd(cleaned);

    if (res.ok) {
      setIsFormOpen(false);
      onNotify(
        res,
        editingItem
          ? `Data siswa "${cleaned.nama}" berhasil diperbarui ke Firestore.`
          : `Data siswa "${cleaned.nama}" berhasil disimpan ke Firestore.`,
      );
    } else {
      setFormError(res.error || 'Gagal menyimpan data siswa.');
      onNotify(res, '');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const res = await onDelete(deleteTarget.id);
    onNotify(
      res,
      `Data siswa "${deleteTarget.nama}" berhasil dihapus dari Firestore.`,
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-bold text-white sm:text-2xl">
            Manajemen Data Siswa
          </h1>
          <p className="text-xs text-slate-400 sm:text-sm">
            {activeRole === 'guru'
              ? 'Mode Guru: Anda dapat melihat data siswa pada kelas yang Anda ampu serta memperbarui capaian hafalan Juz dan status aktif.'
              : 'Kelola biodata peserta didik, rombongan belajar, wali murid, dan capaian hafalan Al-Qur’an.'}
          </p>
        </div>
        {canCreateOrDelete && (
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-4 py-2.5 text-sm font-semibold text-white shadow-md hover:opacity-95 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Siswa</span>
          </button>
        )}
      </div>

      {isGuruScoped && guruScope && guruScope.kelasDiampu.length > 0 && (
        <div className="rounded-xl border border-[#EC4899]/25 bg-[#12121A] px-4 py-2.5 text-xs text-slate-300">
          Menampilkan siswa pada kelas yang Anda ampu:{' '}
          <span className="font-semibold text-[#FBCFE8]">
            {guruScope.kelasDiampu.join(', ')}
          </span>
        </div>
      )}

      <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama siswa, NISN, program, atau nama wali..."
              aria-label="Cari data siswa"
              className="w-full rounded-xl border border-white/15 bg-[#171722] py-2 pr-4 pl-10 text-sm text-white placeholder:text-slate-500 focus:border-[#EC4899] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterKelas}
              onChange={(e) => setFilterKelas(e.target.value)}
              aria-label="Filter berdasarkan kelas"
              className="rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-xs font-medium text-white focus:border-[#EC4899] focus:outline-none sm:text-sm"
            >
              <option value="Semua">Semua Kelas</option>
              {kelasOptions.map((kls) => (
                <option key={kls} value={kls}>
                  {kls}
                </option>
              ))}
            </select>

            <div className="flex flex-wrap items-center gap-1 rounded-xl bg-black/40 p-1">
              {(['Semua', 'Aktif', 'Cuti', 'Lulus'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilterStatus(st)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    filterStatus === st
                      ? 'bg-gradient-to-r from-[#BE185D] to-[#7E22CE] text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-y border-white/10 bg-white/[0.03] text-xs font-semibold text-[#FBCFE8]">
                <th className="px-3 py-3">NISN</th>
                <th className="px-3 py-3">Nama Siswa</th>
                <th className="px-3 py-3">Kelas & Program</th>
                <th className="px-3 py-3 text-right">Hafalan</th>
                <th className="px-3 py-3">Wali Murid</th>
                <th className="px-3 py-3">Status</th>
                {canEditLimited && (
                  <th className="px-3 py-3 text-right">Aksi</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredList.length === 0 ? (
                <tr>
                  <td
                    colSpan={canEditLimited ? 7 : 6}
                    className="px-4 py-10 text-center text-sm text-slate-400"
                  >
                    Tidak ada data siswa yang ditemukan.
                  </td>
                </tr>
              ) : (
                filteredList.map((item) => (
                  <tr key={item.id} className="hover:bg-white/[0.03]">
                    <td className="px-3 py-3 font-mono text-xs text-slate-300 tabular-nums whitespace-nowrap">
                      {item.nisn}
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-semibold text-white">
                        {item.nama}
                        {item.isDemo && (
                          <span className="ml-2 text-[10px] font-medium text-[#F472B6]">
                            (Contoh)
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-400">
                        {item.jenisKelamin} · {item.alamat || 'Alamat belum diisi'}
                      </div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <div className="font-medium text-[#FBCFE8]">
                        {item.kelas}
                      </div>
                      <div className="text-xs text-slate-400">
                        {item.program}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-xs font-semibold text-[#F472B6] tabular-nums whitespace-nowrap">
                      {item.hafalanJuz} Juz
                    </td>
                    <td className="px-3 py-3">
                      <div className="text-xs font-medium text-slate-200">
                        {item.namaWali}
                      </div>
                      <div className="font-mono text-xs text-slate-400 tabular-nums">
                        {item.teleponWali || '-'}
                      </div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold ${
                          item.status === 'Aktif'
                            ? 'text-emerald-400'
                            : item.status === 'Cuti'
                              ? 'text-amber-300'
                              : 'text-[#FBCFE8]'
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    {canEditLimited && (
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            aria-label={`Edit ${item.nama}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          {canCreateOrDelete && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(item)}
                              aria-label={`Hapus ${item.nama}`}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-[#BE185D]/25 hover:text-[#FBCFE8]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3 text-xs text-slate-400 tabular-nums">
          <span>
            Menampilkan {filteredList.length} dari {scopedSiswaList.length} siswa
          </span>
        </div>
      </div>

      <Modal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingItem ? 'Edit Data Siswa' : 'Tambah Siswa Baru'}
        subtitle={
          !canEditFull && editingItem
            ? 'Sebagai Guru, Anda dapat memperbarui capaian hafalan Juz dan status siswa.'
            : 'Perubahan disimpan langsung ke Cloud Firestore.'
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-red-500/40 bg-red-950/60 px-4 py-2.5 text-xs font-medium text-red-200">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                NISN *
              </label>
              <input
                type="text"
                required
                disabled={!canEditFull && Boolean(editingItem)}
                value={form.nisn}
                onChange={(e) => setForm({...form, nisn: e.target.value})}
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white disabled:opacity-60 focus:border-[#EC4899] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Nama Lengkap *
              </label>
              <input
                type="text"
                required
                disabled={!canEditFull && Boolean(editingItem)}
                value={form.nama}
                onChange={(e) => setForm({...form, nama: e.target.value})}
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white disabled:opacity-60 focus:border-[#EC4899] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Jenis Kelamin
              </label>
              <select
                disabled={!canEditFull && Boolean(editingItem)}
                value={form.jenisKelamin}
                onChange={(e) =>
                  setForm({
                    ...form,
                    jenisKelamin: e.target.value as JenisKelamin,
                  })
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white disabled:opacity-60 focus:border-[#EC4899] focus:outline-none"
              >
                <option value="Laki-laki">Laki-laki</option>
                <option value="Perempuan">Perempuan</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Kelas
              </label>
              <select
                disabled={!canEditFull && Boolean(editingItem)}
                value={form.kelas}
                onChange={(e) => setForm({...form, kelas: e.target.value})}
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white disabled:opacity-60 focus:border-[#EC4899] focus:outline-none"
              >
                {kelasOptions.map((kls) => (
                  <option key={kls} value={kls}>
                    {kls}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Program Pendidikan
              </label>
              <select
                disabled={!canEditFull && Boolean(editingItem)}
                value={form.program}
                onChange={(e) =>
                  setForm({...form, program: e.target.value as ProgramSiswa})
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white disabled:opacity-60 focus:border-[#EC4899] focus:outline-none"
              >
                <option value="Reguler">Reguler</option>
                <option value="Tahfidz Al-Qur'an">Tahfidz Al-Qur&apos;an</option>
                <option value="IPA Unggulan">IPA Unggulan</option>
                <option value="IPS Terpadu">IPS Terpadu</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Capaian Hafalan (Juz)
              </label>
              <input
                type="number"
                min={0}
                max={30}
                value={form.hafalanJuz}
                onChange={(e) =>
                  setForm({
                    ...form,
                    hafalanJuz: Math.max(0, Math.min(30, Number(e.target.value))),
                  })
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Nama Wali Murid *
              </label>
              <input
                type="text"
                required
                disabled={!canEditFull && Boolean(editingItem)}
                value={form.namaWali}
                onChange={(e) => setForm({...form, namaWali: e.target.value})}
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white disabled:opacity-60 focus:border-[#EC4899] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                No. Telepon Wali
              </label>
              <input
                type="text"
                disabled={!canEditFull && Boolean(editingItem)}
                value={form.teleponWali}
                onChange={(e) =>
                  setForm({...form, teleponWali: e.target.value})
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white disabled:opacity-60 focus:border-[#EC4899] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Status Siswa
              </label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({...form, status: e.target.value as StatusSiswa})
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              >
                <option value="Aktif">Aktif</option>
                <option value="Cuti">Cuti</option>
                <option value="Lulus">Lulus</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Tanggal Masuk
              </label>
              <input
                type="date"
                disabled={!canEditFull && Boolean(editingItem)}
                value={form.tanggalMasuk}
                onChange={(e) =>
                  setForm({...form, tanggalMasuk: e.target.value})
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white disabled:opacity-60 focus:border-[#EC4899] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
              Alamat Lengkap
            </label>
            <textarea
              rows={2}
              disabled={!canEditFull && Boolean(editingItem)}
              value={form.alamat}
              onChange={(e) => setForm({...form, alamat: e.target.value})}
              className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white disabled:opacity-60 focus:border-[#EC4899] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-white/10 pt-4">
            <button
              type="button"
              disabled={saving}
              onClick={() => setIsFormOpen(false)}
              className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-white/10"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-5 py-2 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50"
            >
              {saving
                ? 'Menyimpan...'
                : editingItem
                  ? 'Simpan Perubahan'
                  : 'Simpan Data Siswa'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Hapus Data Siswa"
        message={`Apakah Anda yakin ingin menghapus data siswa "${deleteTarget?.nama}" (NISN: ${deleteTarget?.nisn})?`}
      />
    </div>
  );
}
