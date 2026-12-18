import {Edit2, Plus, Search, Trash2} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import {
  Guru,
  KelasItem,
  ProgramSiswa,
  SaveResult,
  Siswa,
  StatusKelas,
  TingkatKelas,
  UserRole,
} from '../types/edu';
import {GuruScope} from '../utils/eduHelpers';
import {ConfirmDialog} from './ConfirmDialog';
import {Modal} from './Modal';

interface KelasViewProps {
  kelasList: KelasItem[];
  siswaList: Siswa[];
  guruList: Guru[];
  activeRole: UserRole;
  guruScope?: GuruScope;
  saving: boolean;
  onAdd: (item: Omit<KelasItem, 'id'>) => Promise<SaveResult>;
  onUpdate: (item: KelasItem) => Promise<SaveResult>;
  onDelete: (id: string) => Promise<SaveResult>;
  onNotify: (res: SaveResult, successMsg: string) => void;
}

export function KelasView({
  kelasList,
  siswaList,
  guruList,
  activeRole,
  guruScope,
  saving,
  onAdd,
  onUpdate,
  onDelete,
  onNotify,
}: KelasViewProps) {
  const [search, setSearch] = useState('');
  const [filterTingkat, setFilterTingkat] = useState('Semua');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<KelasItem | null>(null);
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<KelasItem | null>(null);

  const [form, setForm] = useState<Omit<KelasItem, 'id'>>({
    kode: '',
    nama: '',
    tingkat: 'Kelas X',
    program: 'Reguler',
    waliKelas: guruList[0]?.nama || 'Dr. H. Lukmanul Hakim, M.Pd.I',
    kapasitas: 30,
    ruang: 'Gedung A - R.101',
    status: 'Aktif',
  });

  const isAdmin = activeRole === 'admin';
  const isGuruScoped =
    activeRole === 'guru' && Boolean(guruScope?.isExplicitlyScoped);

  const scopedKelasList = useMemo(() => {
    if (!isGuruScoped || !guruScope || guruScope.kelasDiampu.length === 0) {
      return kelasList;
    }
    return kelasList.filter((k) => guruScope.kelasDiampu.includes(k.nama));
  }, [kelasList, isGuruScoped, guruScope]);

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedKelasList.filter((k) => {
      const matchQuery =
        !q ||
        k.nama.toLowerCase().includes(q) ||
        k.kode.toLowerCase().includes(q) ||
        k.waliKelas.toLowerCase().includes(q) ||
        k.ruang.toLowerCase().includes(q);
      const matchTingkat =
        filterTingkat === 'Semua' || k.tingkat === filterTingkat;
      return matchQuery && matchTingkat;
    });
  }, [scopedKelasList, search, filterTingkat]);

  const openAddModal = () => {
    setEditingItem(null);
    setForm({
      kode: '',
      nama: '',
      tingkat: 'Kelas X',
      program: 'Reguler',
      waliKelas: guruList[0]?.nama || 'Dr. H. Lukmanul Hakim, M.Pd.I',
      kapasitas: 30,
      ruang: 'Gedung A - R.101',
      status: 'Aktif',
    });
    setFormError('');
    setIsFormOpen(true);
  };

  const openEditModal = (item: KelasItem) => {
    setEditingItem(item);
    setForm({
      kode: item.kode,
      nama: item.nama,
      tingkat: item.tingkat,
      program: item.program,
      waliKelas: item.waliKelas,
      kapasitas: item.kapasitas,
      ruang: item.ruang,
      status: item.status,
    });
    setFormError('');
    setIsFormOpen(true);
  };

  const waliKelasOptions = useMemo(() => {
    const names = guruList.map((g) => g.nama);
    if (form.waliKelas && !names.includes(form.waliKelas)) {
      return [form.waliKelas, ...names];
    }
    return names;
  }, [guruList, form.waliKelas]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const kode = form.kode.trim();
    const nama = form.nama.trim();
    const waliKelas = form.waliKelas.trim();
    const ruang = form.ruang.trim();
    const kapasitas = Number(form.kapasitas);

    if (kode.length < 2 || kode.length > 20) {
      setFormError('Kode Kelas harus 2–20 karakter.');
      return;
    }
    if (nama.length < 2 || nama.length > 60) {
      setFormError('Nama Kelas harus 2–60 karakter.');
      return;
    }
    if (waliKelas.length < 2 || waliKelas.length > 120) {
      setFormError('Nama Wali Kelas harus 2–120 karakter.');
      return;
    }
    if (ruang.length < 2 || ruang.length > 80) {
      setFormError('Ruang Belajar harus 2–80 karakter.');
      return;
    }
    if (Number.isNaN(kapasitas) || kapasitas < 1 || kapasitas > 100) {
      setFormError('Kapasitas kelas harus berada antara 1 sampai 100.');
      return;
    }

    const payload: Omit<KelasItem, 'id'> = {
      ...form,
      kode,
      nama,
      waliKelas,
      ruang,
      kapasitas,
    };

    const res = editingItem
      ? await onUpdate({...payload, id: editingItem.id})
      : await onAdd(payload);
    if (res.ok) {
      setIsFormOpen(false);
      onNotify(
        res,
        editingItem
          ? `Data kelas "${nama}" berhasil diperbarui.`
          : `Kelas "${nama}" berhasil ditambahkan ke Firestore.`,
      );
    } else {
      setFormError(res.error || 'Gagal menyimpan data kelas.');
      onNotify(res, '');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const res = await onDelete(deleteTarget.id);
    onNotify(res, `Kelas "${deleteTarget.nama}" berhasil dihapus.`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-bold text-white sm:text-2xl">
            Manajemen Data Kelas
          </h1>
          <p className="text-xs text-slate-400 sm:text-sm">
            Pengelolaan rombongan belajar, wali kelas, kapasitas ruang, dan
            program pendidikan.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-4 py-2.5 text-sm font-semibold text-white shadow-md hover:opacity-95 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Kelas</span>
          </button>
        )}
      </div>

      {isGuruScoped && guruScope && guruScope.kelasDiampu.length > 0 && (
        <div className="rounded-xl border border-[#EC4899]/25 bg-[#12121A] px-4 py-2.5 text-xs text-slate-300">
          Menampilkan rombongan kelas yang Anda ampu:{' '}
          <span className="font-semibold text-[#FBCFE8]">
            {guruScope.kelasDiampu.join(', ')}
          </span>
        </div>
      )}

      <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode kelas, nama kelas, wali kelas, atau ruang..."
              aria-label="Cari data kelas"
              className="w-full rounded-xl border border-white/15 bg-[#171722] py-2 pr-4 pl-10 text-sm text-white placeholder:text-slate-500 focus:border-[#EC4899] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-black/40 p-1">
            {(['Semua', 'Kelas X', 'Kelas XI', 'Kelas XII'] as const).map(
              (t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setFilterTingkat(t)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    filterTingkat === t
                      ? 'bg-gradient-to-r from-[#BE185D] to-[#7E22CE] text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {t}
                </button>
              ),
            )}
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-y border-white/10 bg-white/[0.03] text-xs font-semibold text-[#FBCFE8]">
                <th className="px-3 py-3">Kode</th>
                <th className="px-3 py-3">Nama Kelas & Tingkat</th>
                <th className="px-3 py-3">Program</th>
                <th className="px-3 py-3">Wali Kelas</th>
                <th className="px-3 py-3">Ruang</th>
                <th className="px-3 py-3 text-right">Siswa / Kapasitas</th>
                <th className="px-3 py-3">Status</th>
                {isAdmin && <th className="px-3 py-3 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredList.length === 0 ? (
                <tr>
                  <td
                    colSpan={isAdmin ? 8 : 7}
                    className="px-4 py-10 text-center text-sm text-slate-400"
                  >
                    Belum ada data kelas yang sesuai.
                  </td>
                </tr>
              ) : (
                filteredList.map((item) => {
                  const countSiswa = siswaList.filter(
                    (s) => s.kelas === item.nama,
                  ).length;
                  return (
                    <tr key={item.id} className="hover:bg-white/[0.03]">
                      <td className="px-3 py-3 font-mono text-xs font-semibold text-[#F472B6] tabular-nums whitespace-nowrap">
                        {item.kode}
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
                          {item.tingkat}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs text-[#FBCFE8] whitespace-nowrap">
                        {item.program}
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-200">
                        {item.waliKelas}
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-400 whitespace-nowrap">
                        {item.ruang}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-xs text-white tabular-nums whitespace-nowrap">
                        {activeRole === 'siswa'
                          ? `${item.kapasitas} kursi`
                          : `${countSiswa} / ${item.kapasitas}`}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold ${
                            item.status === 'Aktif'
                              ? 'text-emerald-400'
                              : 'text-slate-400'
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      {isAdmin && (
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
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(item)}
                              aria-label={`Hapus ${item.nama}`}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-[#BE185D]/25 hover:text-[#FBCFE8]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingItem ? 'Edit Data Kelas' : 'Tambah Rombongan Kelas'}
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
                Kode Kelas *
              </label>
              <input
                type="text"
                required
                value={form.kode}
                onChange={(e) => setForm({...form, kode: e.target.value})}
                placeholder="Contoh: KLS-10C"
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Nama Kelas *
              </label>
              <input
                type="text"
                required
                value={form.nama}
                onChange={(e) => setForm({...form, nama: e.target.value})}
                placeholder="Contoh: X IPS 1"
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Tingkat
              </label>
              <select
                value={form.tingkat}
                onChange={(e) =>
                  setForm({...form, tingkat: e.target.value as TingkatKelas})
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              >
                <option value="Kelas X">Kelas X</option>
                <option value="Kelas XI">Kelas XI</option>
                <option value="Kelas XII">Kelas XII</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Program
              </label>
              <select
                value={form.program}
                onChange={(e) =>
                  setForm({...form, program: e.target.value as ProgramSiswa})
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              >
                <option value="Reguler">Reguler</option>
                <option value="Tahfidz Al-Qur'an">Tahfidz Al-Qur&apos;an</option>
                <option value="IPA Unggulan">IPA Unggulan</option>
                <option value="IPS Terpadu">IPS Terpadu</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Wali Kelas
              </label>
              {waliKelasOptions.length > 0 ? (
                <select
                  value={form.waliKelas}
                  onChange={(e) =>
                    setForm({...form, waliKelas: e.target.value})
                  }
                  className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
                >
                  {waliKelasOptions.map((namaGuru) => (
                    <option key={namaGuru} value={namaGuru}>
                      {namaGuru}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  required
                  value={form.waliKelas}
                  onChange={(e) =>
                    setForm({...form, waliKelas: e.target.value})
                  }
                  className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
                />
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Ruang Belajar *
              </label>
              <input
                type="text"
                required
                value={form.ruang}
                onChange={(e) => setForm({...form, ruang: e.target.value})}
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Kapasitas Maksimal
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={form.kapasitas}
                onChange={(e) =>
                  setForm({
                    ...form,
                    kapasitas: Math.min(
                      100,
                      Math.max(1, Number(e.target.value) || 1),
                    ),
                  })
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Status Kelas
              </label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({...form, status: e.target.value as StatusKelas})
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              >
                <option value="Aktif">Aktif</option>
                <option value="Nonaktif">Nonaktif</option>
              </select>
            </div>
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
                  : 'Simpan Data Kelas'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Hapus Data Kelas"
        message={`Apakah Anda yakin ingin menghapus kelas "${deleteTarget?.nama}" (${deleteTarget?.kode})?`}
      />
    </div>
  );
}
