import {Edit2, Plus, Search, Trash2} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import {
  JenisTransaksi,
  KategoriKeuangan,
  MetodeBayar,
  SaveResult,
  StatusTransaksi,
  TransaksiKeuangan,
} from '../types/edu';
import {formatRupiah, formatTanggalIndo} from '../utils/formatters';
import {ConfirmDialog} from './ConfirmDialog';
import {Modal} from './Modal';

interface KeuanganViewProps {
  transaksiList: TransaksiKeuangan[];
  saving: boolean;
  onAdd: (item: Omit<TransaksiKeuangan, 'id'>) => Promise<SaveResult>;
  onUpdate: (item: TransaksiKeuangan) => Promise<SaveResult>;
  onDelete: (id: string) => Promise<SaveResult>;
  onNotify: (res: SaveResult, successMsg: string) => void;
}

const INCOME_CATEGORIES: KategoriKeuangan[] = [
  'SPP Bulanan',
  'Infaq & Wakaf',
  'Dana BOS',
];

const EXPENSE_CATEGORIES: KategoriKeuangan[] = [
  'Gaji & Tunjangan',
  'Operasional & Listrik',
  'Pemeliharaan Sarpras',
  'Kegiatan Dakwah & Siswa',
];

const ALL_CATEGORIES: KategoriKeuangan[] = [
  ...INCOME_CATEGORIES,
  ...EXPENSE_CATEGORIES,
];

export function KeuanganView({
  transaksiList,
  saving,
  onAdd,
  onUpdate,
  onDelete,
  onNotify,
}: KeuanganViewProps) {
  const [search, setSearch] = useState('');
  const [filterJenis, setFilterJenis] = useState<string>('Semua');
  const [filterKategori, setFilterKategori] = useState<string>('Semua');

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<TransaksiKeuangan | null>(
    null,
  );
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState<Omit<TransaksiKeuangan, 'id'>>({
    kode: '',
    tanggal: new Date().toISOString().slice(0, 10),
    jenis: 'Pemasukan',
    kategori: 'SPP Bulanan',
    uraian: '',
    nominal: 500000,
    metode: 'Transfer Bank',
    status: 'Lunas',
  });
  const [deleteTarget, setDeleteTarget] = useState<TransaksiKeuangan | null>(
    null,
  );

  const totalPemasukan = useMemo(
    () =>
      transaksiList
        .filter((t) => t.jenis === 'Pemasukan')
        .reduce((acc, t) => acc + t.nominal, 0),
    [transaksiList],
  );
  const totalPengeluaran = useMemo(
    () =>
      transaksiList
        .filter((t) => t.jenis === 'Pengeluaran')
        .reduce((acc, t) => acc + t.nominal, 0),
    [transaksiList],
  );
  const saldo = totalPemasukan - totalPengeluaran;
  const pendingCount = transaksiList.filter(
    (t) => t.status === 'Pending',
  ).length;

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transaksiList.filter((item) => {
      const matchQuery =
        !q ||
        item.uraian.toLowerCase().includes(q) ||
        item.kode.toLowerCase().includes(q) ||
        item.kategori.toLowerCase().includes(q);
      const matchJenis =
        filterJenis === 'Semua' || item.jenis === filterJenis;
      const matchKat =
        filterKategori === 'Semua' || item.kategori === filterKategori;
      return matchQuery && matchJenis && matchKat;
    });
  }, [transaksiList, search, filterJenis, filterKategori]);

  const openAddModal = () => {
    setEditingItem(null);
    setFormError('');
    setForm({
      kode: `TRX-${new Date().toISOString().slice(2, 7).replace('-', '')}-${String(
        transaksiList.length + 1,
      ).padStart(2, '0')}`,
      tanggal: new Date().toISOString().slice(0, 10),
      jenis: 'Pemasukan',
      kategori: 'SPP Bulanan',
      uraian: '',
      nominal: 500000,
      metode: 'Transfer Bank',
      status: 'Lunas',
    });
    setIsFormOpen(true);
  };

  const openEditModal = (item: TransaksiKeuangan) => {
    setEditingItem(item);
    setFormError('');
    setForm({
      kode: item.kode,
      tanggal: item.tanggal,
      jenis: item.jenis,
      kategori: item.kategori,
      uraian: item.uraian,
      nominal: item.nominal,
      metode: item.metode,
      status: item.status,
    });
    setIsFormOpen(true);
  };

  const handleJenisChange = (jenis: JenisTransaksi) => {
    const defaultCat =
      jenis === 'Pemasukan' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0];
    setForm((prev) => ({
      ...prev,
      jenis,
      kategori: defaultCat,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const kode = form.kode.trim();
    const tanggal = form.tanggal.trim();
    const uraian = form.uraian.trim();
    const nominal = Number(form.nominal);

    if (kode.length < 2 || kode.length > 30) {
      setFormError('Kode Transaksi harus 2–30 karakter.');
      return;
    }
    if (tanggal.length < 8 || tanggal.length > 20) {
      setFormError('Tanggal transaksi wajib diisi dengan format yang benar.');
      return;
    }
    if (uraian.length < 2 || uraian.length > 250) {
      setFormError('Uraian transaksi harus 2–250 karakter.');
      return;
    }
    if (Number.isNaN(nominal) || nominal <= 0 || nominal > 10_000_000_000) {
      setFormError('Nominal harus lebih dari 0 dan maksimal Rp 10.000.000.000.');
      return;
    }

    const payload: Omit<TransaksiKeuangan, 'id'> = {
      ...form,
      kode,
      tanggal,
      uraian,
      nominal,
    };

    const res = editingItem
      ? await onUpdate({...payload, id: editingItem.id})
      : await onAdd(payload);

    if (res.ok) {
      setIsFormOpen(false);
      onNotify(
        res,
        editingItem
          ? `Transaksi "${kode}" berhasil diperbarui.`
          : `Transaksi "${kode}" berhasil dicatat ke Firestore.`,
      );
    } else {
      setFormError(res.error || 'Gagal menyimpan transaksi.');
      onNotify(res, '');
    }
  };

  const modalCategories =
    form.jenis === 'Pemasukan' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-bold text-white sm:text-2xl">
            Manajemen Keuangan Sekolah
          </h1>
          <p className="text-xs text-slate-400 sm:text-sm">
            Pencatatan penerimaan SPP, infaq wakaf, dana BOS, dan realisasi
            anggaran belanja madrasah.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-4 py-2.5 text-sm font-semibold text-white shadow-md hover:opacity-95 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Catat Transaksi</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-[#EC4899]/30 bg-gradient-to-br from-[#BE185D]/20 to-[#7E22CE]/20 p-4">
          <p className="text-xs font-medium text-[#FBCFE8]">Saldo Kas Bersih</p>
          <p className="mt-1 font-mono text-lg font-bold text-white tabular-nums break-words sm:text-xl">
            {formatRupiah(saldo)}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4">
          <p className="text-xs font-medium text-[#F472B6]">Total Pemasukan</p>
          <p className="mt-1 font-mono text-lg font-bold text-white tabular-nums break-words sm:text-xl">
            {formatRupiah(totalPemasukan)}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4">
          <p className="text-xs font-medium text-[#E9D5FF]">
            Total Pengeluaran
          </p>
          <p className="mt-1 font-mono text-lg font-bold text-white tabular-nums break-words sm:text-xl">
            {formatRupiah(totalPengeluaran)}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#12121A] p-4">
          <p className="text-xs font-medium text-slate-300">
            Transaksi Pending
          </p>
          <p className="mt-1 font-display text-lg font-bold text-white tabular-nums sm:text-xl">
            {pendingCount} transaksi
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
              placeholder="Cari kode transaksi, uraian, atau kategori..."
              aria-label="Cari transaksi keuangan"
              className="w-full rounded-xl border border-white/15 bg-[#171722] py-2 pr-4 pl-10 text-sm text-white placeholder:text-slate-500 focus:border-[#EC4899] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterKategori}
              onChange={(e) => setFilterKategori(e.target.value)}
              aria-label="Filter kategori keuangan"
              className="rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-xs font-medium text-white focus:border-[#EC4899] focus:outline-none sm:text-sm"
            >
              <option value="Semua">Semua Kategori</option>
              {ALL_CATEGORIES.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 rounded-xl bg-black/40 p-1">
              {(['Semua', 'Pemasukan', 'Pengeluaran'] as const).map((j) => (
                <button
                  key={j}
                  type="button"
                  onClick={() => setFilterJenis(j)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    filterJenis === j
                      ? 'bg-gradient-to-r from-[#BE185D] to-[#7E22CE] text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {j}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-y border-white/10 bg-white/[0.03] text-xs font-semibold text-[#FBCFE8]">
                <th className="px-3 py-3">Kode</th>
                <th className="px-3 py-3">Tanggal</th>
                <th className="px-3 py-3">Jenis & Kategori</th>
                <th className="px-3 py-3">Uraian Transaksi</th>
                <th className="px-3 py-3">Metode</th>
                <th className="px-3 py-3 text-right">Nominal</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredList.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-10 text-center text-sm text-slate-400"
                  >
                    Belum ada catatan transaksi yang cocok.
                  </td>
                </tr>
              ) : (
                filteredList.map((item) => {
                  const isIncome = item.jenis === 'Pemasukan';
                  return (
                    <tr key={item.id} className="hover:bg-white/[0.03]">
                      <td className="px-3 py-3 font-mono text-xs font-semibold text-[#F472B6] tabular-nums whitespace-nowrap">
                        {item.kode}
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-slate-300 tabular-nums whitespace-nowrap">
                        {formatTanggalIndo(item.tanggal)}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div
                          className={`text-xs font-semibold ${
                            isIncome ? 'text-[#F472B6]' : 'text-[#E9D5FF]'
                          }`}
                        >
                          {item.jenis}
                        </div>
                        <div className="text-xs text-slate-400">
                          {item.kategori}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-sm text-slate-200">
                        {item.uraian}
                        {item.isDemo && (
                          <span className="ml-2 text-[10px] font-medium text-[#F472B6]">
                            (Contoh)
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-400 whitespace-nowrap">
                        {item.metode}
                      </td>
                      <td
                        className={`px-3 py-3 text-right font-mono text-xs font-bold tabular-nums whitespace-nowrap ${
                          isIncome ? 'text-[#F472B6]' : 'text-white'
                        }`}
                      >
                        {isIncome ? '+' : '-'}
                        {formatRupiah(item.nominal)}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold ${
                            item.status === 'Lunas'
                              ? 'text-emerald-400'
                              : 'text-amber-300'
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            aria-label={`Edit transaksi ${item.kode}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            aria-label={`Hapus transaksi ${item.kode}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-[#BE185D]/25 hover:text-[#FBCFE8]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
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
        title={
          editingItem ? 'Edit Transaksi Keuangan' : 'Catat Transaksi Baru'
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
                Kode Transaksi *
              </label>
              <input
                type="text"
                required
                value={form.kode}
                onChange={(e) => setForm({...form, kode: e.target.value})}
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Tanggal *
              </label>
              <input
                type="date"
                required
                value={form.tanggal}
                onChange={(e) => setForm({...form, tanggal: e.target.value})}
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Jenis Transaksi
              </label>
              <select
                value={form.jenis}
                onChange={(e) =>
                  handleJenisChange(e.target.value as JenisTransaksi)
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              >
                <option value="Pemasukan">Pemasukan</option>
                <option value="Pengeluaran">Pengeluaran</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Kategori
              </label>
              <select
                value={form.kategori}
                onChange={(e) =>
                  setForm({
                    ...form,
                    kategori: e.target.value as KategoriKeuangan,
                  })
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              >
                {modalCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Nominal (Rp) *
              </label>
              <input
                type="number"
                min={1000}
                max={10000000000}
                step={500}
                required
                value={form.nominal}
                onChange={(e) =>
                  setForm({
                    ...form,
                    nominal: Math.min(
                      10_000_000_000,
                      Math.max(0, Number(e.target.value)),
                    ),
                  })
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Metode Pembayaran
              </label>
              <select
                value={form.metode}
                onChange={(e) =>
                  setForm({...form, metode: e.target.value as MetodeBayar})
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              >
                <option value="Transfer Bank">Transfer Bank</option>
                <option value="Virtual Account">Virtual Account</option>
                <option value="Tunai">Tunai</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
              Status Transaksi
            </label>
            <select
              value={form.status}
              onChange={(e) =>
                setForm({...form, status: e.target.value as StatusTransaksi})
              }
              className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
            >
              <option value="Lunas">Lunas</option>
              <option value="Pending">Pending</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
              Uraian / Keterangan *
            </label>
            <textarea
              rows={2}
              required
              value={form.uraian}
              onChange={(e) => setForm({...form, uraian: e.target.value})}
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
                  : 'Simpan Transaksi'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          const res = await onDelete(deleteTarget.id);
          onNotify(res, `Transaksi "${deleteTarget.kode}" berhasil dihapus.`);
        }}
        title="Hapus Transaksi Keuangan"
        message={`Apakah Anda yakin ingin menghapus transaksi "${deleteTarget?.kode}" (${deleteTarget?.uraian})?`}
      />
    </div>
  );
}
