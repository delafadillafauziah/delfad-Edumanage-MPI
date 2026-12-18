import {Edit2, Plus, Search, Trash2} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import {
  KategoriSarpras,
  KondisiSarpras,
  SarprasItem,
  SaveResult,
  UserRole,
} from '../types/edu';
import {ConfirmDialog} from './ConfirmDialog';
import {Modal} from './Modal';

interface SarprasViewProps {
  sarprasList: SarprasItem[];
  activeRole: UserRole;
  saving: boolean;
  onAdd: (item: Omit<SarprasItem, 'id'>) => Promise<SaveResult>;
  onUpdate: (item: SarprasItem) => Promise<SaveResult>;
  onDelete: (id: string) => Promise<SaveResult>;
  onNotify: (res: SaveResult, successMsg: string) => void;
}

const KATEGORI_OPTIONS: KategoriSarpras[] = [
  'Gedung & Ruang',
  'Sarana Ibadah',
  'Laboratorium & IT',
  'Perpustakaan',
  'Olahraga & Asrama',
];

const EMPTY_SARPRAS: Omit<SarprasItem, 'id'> = {
  kodeAset: '',
  nama: '',
  kategori: 'Gedung & Ruang',
  lokasi: '',
  jumlah: 1,
  satuan: 'Unit',
  kondisi: 'Baik',
  tahunPerolehan: new Date().getFullYear(),
  catatan: '',
};

export function SarprasView({
  sarprasList,
  activeRole,
  saving,
  onAdd,
  onUpdate,
  onDelete,
  onNotify,
}: SarprasViewProps) {
  const [search, setSearch] = useState('');
  const [filterKategori, setFilterKategori] = useState('Semua');
  const [filterKondisi, setFilterKondisi] = useState('Semua');

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SarprasItem | null>(null);
  const [form, setForm] = useState<Omit<SarprasItem, 'id'>>(EMPTY_SARPRAS);
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<SarprasItem | null>(null);

  const isAdmin = activeRole === 'admin';
  const canEdit = activeRole === 'admin';

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sarprasList.filter((item) => {
      const matchQuery =
        !q ||
        item.nama.toLowerCase().includes(q) ||
        item.kodeAset.toLowerCase().includes(q) ||
        item.lokasi.toLowerCase().includes(q);
      const matchKategori =
        filterKategori === 'Semua' || item.kategori === filterKategori;
      const matchKondisi =
        filterKondisi === 'Semua' || item.kondisi === filterKondisi;
      return matchQuery && matchKategori && matchKondisi;
    });
  }, [sarprasList, search, filterKategori, filterKondisi]);

  const totalUnit = sarprasList.reduce((acc, s) => acc + s.jumlah, 0);
  const jumlahBaik = sarprasList.filter((s) => s.kondisi === 'Baik').length;
  const jumlahPerbaikan = sarprasList.filter(
    (s) => s.kondisi !== 'Baik',
  ).length;

  const openAddModal = () => {
    setEditingItem(null);
    setForm(EMPTY_SARPRAS);
    setFormError('');
    setIsFormOpen(true);
  };

  const openEditModal = (item: SarprasItem) => {
    setEditingItem(item);
    setForm({
      kodeAset: item.kodeAset,
      nama: item.nama,
      kategori: item.kategori,
      lokasi: item.lokasi,
      jumlah: item.jumlah,
      satuan: item.satuan,
      kondisi: item.kondisi,
      tahunPerolehan: item.tahunPerolehan,
      catatan: item.catatan,
    });
    setFormError('');
    setIsFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const kodeAset = form.kodeAset.trim();
    const nama = form.nama.trim();
    const lokasi = form.lokasi.trim();
    const satuan = form.satuan.trim();
    const catatan = form.catatan.trim();
    const jumlah = Number(form.jumlah);
    const tahunPerolehan = Number(form.tahunPerolehan);

    if (kodeAset.length < 2 || kodeAset.length > 30) {
      setFormError('Kode Aset harus 2–30 karakter.');
      return;
    }
    if (nama.length < 2 || nama.length > 140) {
      setFormError('Nama Sarana / Fasilitas harus 2–140 karakter.');
      return;
    }
    if (lokasi.length < 2 || lokasi.length > 100) {
      setFormError('Lokasi Penempatan harus 2–100 karakter.');
      return;
    }
    if (satuan.length < 1 || satuan.length > 30) {
      setFormError('Satuan harus 1–30 karakter (mis. Unit, Buah, Ruang).');
      return;
    }
    if (Number.isNaN(jumlah) || jumlah < 1 || jumlah > 100000) {
      setFormError('Jumlah unit harus antara 1 sampai 100.000.');
      return;
    }
    if (
      Number.isNaN(tahunPerolehan) ||
      tahunPerolehan < 1980 ||
      tahunPerolehan > 2050
    ) {
      setFormError('Tahun perolehan harus antara 1980 sampai 2050.');
      return;
    }
    if (catatan.length > 300) {
      setFormError('Catatan kondisi maksimal 300 karakter.');
      return;
    }

    const payload: Omit<SarprasItem, 'id'> = {
      ...form,
      kodeAset,
      nama,
      lokasi,
      satuan,
      catatan,
      jumlah,
      tahunPerolehan,
    };

    const res = editingItem
      ? await onUpdate({...payload, id: editingItem.id})
      : await onAdd(payload);

    if (res.ok) {
      setIsFormOpen(false);
      onNotify(
        res,
        editingItem
          ? `Sarana "${nama}" berhasil diperbarui.`
          : `Sarana "${nama}" berhasil ditambahkan ke Firestore.`,
      );
    } else {
      setFormError(res.error || 'Gagal menyimpan sarana prasarana.');
      onNotify(res, '');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const res = await onDelete(deleteTarget.id);
    onNotify(res, `Aset "${deleteTarget.nama}" berhasil dihapus.`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-bold text-white sm:text-2xl">
            Manajemen Sarana & Prasarana
          </h1>
          <p className="text-xs text-slate-400 sm:text-sm">
            Inventarisasi aset madrasah, masjid, laboratorium, asrama, dan
            pemantauan kelayakan fasilitas.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-4 py-2.5 text-sm font-semibold text-white shadow-md hover:opacity-95 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Fasilitas</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4">
          <p className="text-xs font-medium text-[#FBCFE8]">
            Total Jenis Aset & Unit
          </p>
          <p className="mt-1 font-display text-xl font-bold text-white tabular-nums sm:text-2xl">
            {sarprasList.length} aset · {totalUnit} unit
          </p>
        </div>
        <div className="rounded-2xl border border-[#EC4899]/30 bg-gradient-to-br from-[#BE185D]/15 to-transparent p-4">
          <p className="text-xs font-medium text-[#F472B6]">Kondisi Baik</p>
          <p className="mt-1 font-display text-xl font-bold text-white tabular-nums sm:text-2xl">
            {jumlahBaik} fasilitas siap pakai
          </p>
        </div>
        <div className="rounded-2xl border border-[#9333EA]/30 bg-gradient-to-br from-[#7E22CE]/15 to-transparent p-4">
          <p className="text-xs font-medium text-[#E9D5FF]">
            Perlu Perbaikan / Penggantian
          </p>
          <p className="mt-1 font-display text-xl font-bold text-white tabular-nums sm:text-2xl">
            {jumlahPerbaikan} item ditindaklanjuti
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode aset, nama sarana, atau lokasi..."
              aria-label="Cari sarana prasarana"
              className="w-full rounded-xl border border-white/15 bg-[#171722] py-2 pr-4 pl-10 text-sm text-white placeholder:text-slate-500 focus:border-[#EC4899] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterKategori}
              onChange={(e) => setFilterKategori(e.target.value)}
              aria-label="Filter kategori fasilitas"
              className="rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-xs font-medium text-white focus:border-[#EC4899] focus:outline-none sm:text-sm"
            >
              <option value="Semua">Semua Kategori</option>
              {KATEGORI_OPTIONS.map((kat) => (
                <option key={kat} value={kat}>
                  {kat}
                </option>
              ))}
            </select>

            <div className="flex flex-wrap items-center gap-1 rounded-xl bg-black/40 p-1">
              {(
                ['Semua', 'Baik', 'Perlu Perbaikan', 'Rusak Berat'] as const
              ).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFilterKondisi(k)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    filterKondisi === k
                      ? 'bg-gradient-to-r from-[#BE185D] to-[#7E22CE] text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-y border-white/10 bg-white/[0.03] text-xs font-semibold text-[#FBCFE8]">
                <th className="px-3 py-3">Kode Aset</th>
                <th className="px-3 py-3">Nama Fasilitas</th>
                <th className="px-3 py-3">Kategori</th>
                <th className="px-3 py-3">Lokasi</th>
                <th className="px-3 py-3 text-right">Jumlah</th>
                <th className="px-3 py-3 text-right">Tahun</th>
                <th className="px-3 py-3">Kondisi</th>
                {canEdit && <th className="px-3 py-3 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredList.length === 0 ? (
                <tr>
                  <td
                    colSpan={canEdit ? 8 : 7}
                    className="px-4 py-10 text-center text-sm text-slate-400"
                  >
                    Tidak ada data sarana prasarana yang cocok.
                  </td>
                </tr>
              ) : (
                filteredList.map((item) => (
                  <tr key={item.id} className="hover:bg-white/[0.03]">
                    <td className="px-3 py-3 font-mono text-xs font-semibold text-[#F472B6] tabular-nums whitespace-nowrap">
                      {item.kodeAset}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2 font-semibold text-white">
                        <span>{item.nama}</span>
                        {item.isDemo && (
                          <span className="text-[10px] font-medium text-[#F472B6]/80">
                            (Contoh)
                          </span>
                        )}
                      </div>
                      {item.catatan && (
                        <div className="max-w-md text-xs text-slate-400 truncate">
                          {item.catatan}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 text-xs text-[#FBCFE8] whitespace-nowrap">
                      {item.kategori}
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-300 whitespace-nowrap">
                      {item.lokasi}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-xs font-semibold text-white tabular-nums whitespace-nowrap">
                      {item.jumlah} {item.satuan}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-xs text-slate-400 tabular-nums">
                      {item.tahunPerolehan}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold ${
                          item.kondisi === 'Baik'
                            ? 'text-emerald-400'
                            : item.kondisi === 'Perlu Perbaikan'
                              ? 'text-amber-300'
                              : 'text-red-400'
                        }`}
                      >
                        {item.kondisi}
                      </span>
                    </td>
                    {canEdit && (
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
                          {isAdmin && (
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
      </div>

      <Modal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={
          editingItem
            ? 'Edit Sarana & Prasarana'
            : 'Tambah Sarana / Fasilitas Baru'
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
                Kode Aset *
              </label>
              <input
                type="text"
                required
                disabled={!isAdmin && Boolean(editingItem)}
                value={form.kodeAset}
                onChange={(e) => setForm({...form, kodeAset: e.target.value})}
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white disabled:opacity-60 focus:border-[#EC4899] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Nama Sarana / Fasilitas *
              </label>
              <input
                type="text"
                required
                disabled={!isAdmin && Boolean(editingItem)}
                value={form.nama}
                onChange={(e) => setForm({...form, nama: e.target.value})}
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white disabled:opacity-60 focus:border-[#EC4899] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Kategori
              </label>
              <select
                disabled={!isAdmin && Boolean(editingItem)}
                value={form.kategori}
                onChange={(e) =>
                  setForm({
                    ...form,
                    kategori: e.target.value as KategoriSarpras,
                  })
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white disabled:opacity-60 focus:border-[#EC4899] focus:outline-none"
              >
                {KATEGORI_OPTIONS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Lokasi Penempatan *
              </label>
              <input
                type="text"
                required
                disabled={!isAdmin && Boolean(editingItem)}
                value={form.lokasi}
                onChange={(e) => setForm({...form, lokasi: e.target.value})}
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white disabled:opacity-60 focus:border-[#EC4899] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Jumlah
              </label>
              <input
                type="number"
                min={1}
                max={100000}
                disabled={!isAdmin && Boolean(editingItem)}
                value={form.jumlah}
                onChange={(e) =>
                  setForm({
                    ...form,
                    jumlah: Math.min(
                      100000,
                      Math.max(1, Number(e.target.value) || 1),
                    ),
                  })
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white disabled:opacity-60 focus:border-[#EC4899] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Satuan
              </label>
              <input
                type="text"
                disabled={!isAdmin && Boolean(editingItem)}
                value={form.satuan}
                onChange={(e) => setForm({...form, satuan: e.target.value})}
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white disabled:opacity-60 focus:border-[#EC4899] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Kondisi Saat Ini
              </label>
              <select
                value={form.kondisi}
                onChange={(e) =>
                  setForm({...form, kondisi: e.target.value as KondisiSarpras})
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              >
                <option value="Baik">Baik</option>
                <option value="Perlu Perbaikan">Perlu Perbaikan</option>
                <option value="Rusak Berat">Rusak Berat</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Tahun Perolehan
              </label>
              <input
                type="number"
                min={1980}
                max={2050}
                disabled={!isAdmin && Boolean(editingItem)}
                value={form.tahunPerolehan}
                onChange={(e) =>
                  setForm({...form, tahunPerolehan: Number(e.target.value)})
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white disabled:opacity-60 focus:border-[#EC4899] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
              Catatan Kondisi / Pemeliharaan
            </label>
            <textarea
              rows={2}
              value={form.catatan}
              onChange={(e) => setForm({...form, catatan: e.target.value})}
              className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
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
                  : 'Simpan Fasilitas'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Hapus Data Sarana & Prasarana"
        message={`Apakah Anda yakin ingin menghapus aset "${deleteTarget?.nama}" (${deleteTarget?.kodeAset})?`}
      />
    </div>
  );
}
