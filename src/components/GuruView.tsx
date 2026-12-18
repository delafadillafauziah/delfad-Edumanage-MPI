import {Edit2, Mail, Phone, Plus, Search, Trash2} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import {
  Guru,
  JenisKelamin,
  PendidikanGuru,
  SaveResult,
  StatusGuru,
  StatusKepegawaian,
  UserRole,
} from '../types/edu';
import {ConfirmDialog} from './ConfirmDialog';
import {Modal} from './Modal';

interface GuruViewProps {
  guruList: Guru[];
  activeRole: UserRole;
  saving: boolean;
  onAdd: (item: Omit<Guru, 'id'>) => Promise<SaveResult>;
  onUpdate: (item: Guru) => Promise<SaveResult>;
  onDelete: (id: string) => Promise<SaveResult>;
  onNotify: (res: SaveResult, successMsg: string) => void;
}

const EMPTY_GURU: Omit<Guru, 'id'> = {
  nip: '',
  nama: '',
  jenisKelamin: 'Laki-laki',
  bidangStudi: '',
  jabatan: 'Guru Mapel',
  pendidikan: 'S1',
  statusKepegawaian: 'GTY (Tetap Yayasan)',
  telepon: '',
  email: '',
  status: 'Aktif',
};

export function GuruView({
  guruList,
  activeRole,
  saving,
  onAdd,
  onUpdate,
  onDelete,
  onNotify,
}: GuruViewProps) {
  const [search, setSearch] = useState('');
  const [filterKepegawaian, setFilterKepegawaian] = useState('Semua');
  const [filterStatus, setFilterStatus] = useState('Semua');

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Guru | null>(null);
  const [form, setForm] = useState<Omit<Guru, 'id'>>(EMPTY_GURU);
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Guru | null>(null);

  const isAdmin = activeRole === 'admin';

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return guruList.filter((g) => {
      const matchQuery =
        !q ||
        g.nama.toLowerCase().includes(q) ||
        g.nip.toLowerCase().includes(q) ||
        g.bidangStudi.toLowerCase().includes(q) ||
        g.jabatan.toLowerCase().includes(q);
      const matchPegawai =
        filterKepegawaian === 'Semua' ||
        g.statusKepegawaian === filterKepegawaian;
      const matchStatus =
        filterStatus === 'Semua' || g.status === filterStatus;
      return matchQuery && matchPegawai && matchStatus;
    });
  }, [guruList, search, filterKepegawaian, filterStatus]);

  const openAddModal = () => {
    setEditingItem(null);
    setForm(EMPTY_GURU);
    setFormError('');
    setIsFormOpen(true);
  };

  const openEditModal = (item: Guru) => {
    setEditingItem(item);
    setForm({
      nip: item.nip,
      nama: item.nama,
      jenisKelamin: item.jenisKelamin,
      bidangStudi: item.bidangStudi,
      jabatan: item.jabatan,
      pendidikan: item.pendidikan,
      statusKepegawaian: item.statusKepegawaian,
      telepon: item.telepon,
      email: item.email,
      status: item.status,
    });
    setFormError('');
    setIsFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = {
      ...form,
      nip: form.nip.trim(),
      nama: form.nama.trim(),
      bidangStudi: form.bidangStudi.trim(),
      jabatan: form.jabatan.trim(),
      telepon: form.telepon.trim(),
      email: form.email.trim(),
    };

    if (cleaned.nip.length < 4 || cleaned.nip.length > 30) {
      setFormError('NIP/NUPTK wajib terdiri dari 4 sampai 30 karakter.');
      return;
    }
    if (cleaned.nama.length < 2 || cleaned.nama.length > 120) {
      setFormError('Nama lengkap guru minimal 2 karakter (maks. 120).');
      return;
    }
    if (cleaned.bidangStudi.length < 2 || cleaned.bidangStudi.length > 120) {
      setFormError('Bidang studi minimal 2 karakter (maks. 120).');
      return;
    }
    if (cleaned.jabatan.length < 2 || cleaned.jabatan.length > 100) {
      setFormError('Jabatan / tugas minimal 2 karakter (maks. 100).');
      return;
    }
    if (cleaned.telepon.length > 30 || cleaned.email.length > 120) {
      setFormError('Nomor telepon maksimal 30 karakter dan email maksimal 120 karakter.');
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
          ? `Data guru "${cleaned.nama}" berhasil diperbarui.`
          : `Data guru "${cleaned.nama}" berhasil disimpan ke Firestore.`,
      );
    } else {
      setFormError(res.error || 'Gagal menyimpan data guru.');
      onNotify(res, '');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const res = await onDelete(deleteTarget.id);
    onNotify(res, `Data guru "${deleteTarget.nama}" berhasil dihapus.`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-bold text-white sm:text-2xl">
            Manajemen Data Guru & Pendidik
          </h1>
          <p className="text-xs text-slate-400 sm:text-sm">
            Administrasi asatidz, wali kelas, dan tenaga kependidikan madrasah.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-4 py-2.5 text-sm font-semibold text-white shadow-md hover:opacity-95 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Guru</span>
          </button>
        )}
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama guru, NIP, jabatan, atau bidang studi..."
              aria-label="Cari data guru"
              className="w-full rounded-xl border border-white/15 bg-[#171722] py-2 pr-4 pl-10 text-sm text-white placeholder:text-slate-500 focus:border-[#EC4899] focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterKepegawaian}
              onChange={(e) => setFilterKepegawaian(e.target.value)}
              aria-label="Filter status kepegawaian"
              className="rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-xs font-medium text-white focus:border-[#EC4899] focus:outline-none sm:text-sm"
            >
              <option value="Semua">Semua Status Pegawai</option>
              <option value="GTY (Tetap Yayasan)">GTY (Tetap Yayasan)</option>
              <option value="PNS / ASN">PNS / ASN</option>
              <option value="GTT (Honorer)">GTT (Honorer)</option>
            </select>

            <div className="flex items-center gap-1 rounded-xl bg-black/40 p-1">
              {(['Semua', 'Aktif', 'Cuti'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilterStatus(st)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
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
                <th className="px-3 py-3">NIP / NUPTK</th>
                <th className="px-3 py-3">Nama Pendidik</th>
                <th className="px-3 py-3">Bidang Studi & Jabatan</th>
                <th className="px-3 py-3">Kepegawaian</th>
                <th className="px-3 py-3">Kontak</th>
                <th className="px-3 py-3">Status</th>
                {isAdmin && <th className="px-3 py-3 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredList.length === 0 ? (
                <tr>
                  <td
                    colSpan={isAdmin ? 7 : 6}
                    className="px-4 py-10 text-center text-sm text-slate-400"
                  >
                    Tidak ada data guru yang ditemukan.
                  </td>
                </tr>
              ) : (
                filteredList.map((item) => (
                  <tr key={item.id} className="hover:bg-white/[0.03]">
                    <td className="px-3 py-3 font-mono text-xs text-slate-300 tabular-nums whitespace-nowrap">
                      {item.nip}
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
                        {item.jenisKelamin} · Pendidikan {item.pendidikan}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-medium text-[#FBCFE8]">
                        {item.bidangStudi}
                      </div>
                      <div className="text-xs text-slate-400">
                        {item.jabatan}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-300 whitespace-nowrap">
                      {item.statusKepegawaian}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-1.5 font-mono text-xs text-slate-300 tabular-nums">
                        <Phone className="h-3 w-3 text-[#F472B6]" />
                        <span>{item.telepon || '-'}</span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400">
                        <Mail className="h-3 w-3 text-[#F472B6]" />
                        <span className="max-w-[180px] truncate">
                          {item.email || '-'}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold ${
                          item.status === 'Aktif'
                            ? 'text-emerald-400'
                            : 'text-amber-300'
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
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingItem ? 'Edit Data Guru' : 'Tambah Data Guru Baru'}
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
                NIP / NUPTK *
              </label>
              <input
                type="text"
                required
                value={form.nip}
                onChange={(e) => setForm({...form, nip: e.target.value})}
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Nama Lengkap & Gelar *
              </label>
              <input
                type="text"
                required
                value={form.nama}
                onChange={(e) => setForm({...form, nama: e.target.value})}
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Jenis Kelamin
              </label>
              <select
                value={form.jenisKelamin}
                onChange={(e) =>
                  setForm({
                    ...form,
                    jenisKelamin: e.target.value as JenisKelamin,
                  })
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              >
                <option value="Laki-laki">Laki-laki</option>
                <option value="Perempuan">Perempuan</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Pendidikan Terakhir
              </label>
              <select
                value={form.pendidikan}
                onChange={(e) =>
                  setForm({
                    ...form,
                    pendidikan: e.target.value as PendidikanGuru,
                  })
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              >
                <option value="S1">S1</option>
                <option value="S2">S2</option>
                <option value="S3">S3</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Bidang Studi *
              </label>
              <input
                type="text"
                required
                value={form.bidangStudi}
                onChange={(e) =>
                  setForm({...form, bidangStudi: e.target.value})
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Jabatan / Tugas
              </label>
              <input
                type="text"
                value={form.jabatan}
                onChange={(e) => setForm({...form, jabatan: e.target.value})}
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Status Kepegawaian
              </label>
              <select
                value={form.statusKepegawaian}
                onChange={(e) =>
                  setForm({
                    ...form,
                    statusKepegawaian: e.target.value as StatusKepegawaian,
                  })
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              >
                <option value="GTY (Tetap Yayasan)">GTY (Tetap Yayasan)</option>
                <option value="PNS / ASN">PNS / ASN</option>
                <option value="GTT (Honorer)">GTT (Honorer)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Status Mengajar
              </label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({...form, status: e.target.value as StatusGuru})
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              >
                <option value="Aktif">Aktif</option>
                <option value="Cuti">Cuti</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                No. Telepon
              </label>
              <input
                type="text"
                value={form.telepon}
                onChange={(e) => setForm({...form, telepon: e.target.value})}
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Email Madrasah
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({...form, email: e.target.value})}
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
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
                  : 'Simpan Data Guru'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Hapus Data Guru"
        message={`Apakah Anda yakin ingin menghapus data guru "${deleteTarget?.nama}"?`}
      />
    </div>
  );
}
