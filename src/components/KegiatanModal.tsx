import {Bell, Clock} from 'lucide-react';
import React, {useEffect, useState} from 'react';
import {
  KategoriKegiatan,
  KegiatanHarian,
  PrioritasKegiatan,
  SaveResult,
  StatusKegiatan,
} from '../types/edu';
import {
  KATEGORI_KEGIATAN_OPTIONS,
  PRIORITAS_KEGIATAN_OPTIONS,
  REMINDER_MINUTES_OPTIONS,
  STATUS_KEGIATAN_OPTIONS,
} from '../utils/dailyActivityHelpers';
import {Modal} from './Modal';

interface KegiatanModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingItem: KegiatanHarian | null;
  defaultDate: string;
  saving: boolean;
  onSave: (
    payload: Omit<KegiatanHarian, 'id' | 'ownerUid' | 'ownerNama' | 'ownerRole'>,
    existing?: KegiatanHarian,
  ) => Promise<SaveResult>;
  onNotify: (res: SaveResult, msg: string) => void;
}

export function KegiatanModal({
  isOpen,
  onClose,
  editingItem,
  defaultDate,
  saving,
  onSave,
  onNotify,
}: KegiatanModalProps) {
  const [nama, setNama] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [tanggal, setTanggal] = useState(defaultDate);
  const [waktuMulai, setWaktuMulai] = useState('08:00');
  const [waktuSelesai, setWaktuSelesai] = useState('');
  const [kategori, setKategori] = useState<KategoriKegiatan>('Pendidikan');
  const [prioritas, setPrioritas] = useState<PrioritasKegiatan>('Sedang');
  const [status, setStatus] = useState<StatusKegiatan>('Belum dikerjakan');
  const [pengingatAktif, setPengingatAktif] = useState(true);
  const [pengingatMenit, setPengingatMenit] = useState<5 | 10 | 30>(10);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);
    if (editingItem) {
      setNama(editingItem.nama);
      setDeskripsi(editingItem.deskripsi || '');
      setTanggal(editingItem.tanggal);
      setWaktuMulai(editingItem.waktuMulai);
      setWaktuSelesai(editingItem.waktuSelesai || '');
      setKategori(editingItem.kategori);
      setPrioritas(editingItem.prioritas);
      setStatus(editingItem.status);
      setPengingatAktif(editingItem.pengingatAktif);
      setPengingatMenit(editingItem.pengingatMenit || 10);
    } else {
      setNama('');
      setDeskripsi('');
      setTanggal(defaultDate);
      setWaktuMulai('08:00');
      setWaktuSelesai('');
      setKategori('Pendidikan');
      setPrioritas('Sedang');
      setStatus('Belum dikerjakan');
      setPengingatAktif(true);
      setPengingatMenit(10);
    }
  }, [isOpen, editingItem, defaultDate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNama = nama.trim();
    if (cleanNama.length < 2) {
      setFormError('Nama kegiatan wajib diisi minimal 2 karakter.');
      return;
    }
    if (!tanggal) {
      setFormError('Tanggal kegiatan wajib dipilih.');
      return;
    }
    if (!waktuMulai) {
      setFormError('Waktu mulai kegiatan wajib diisi.');
      return;
    }
    if (waktuSelesai && waktuSelesai < waktuMulai) {
      setFormError('Waktu selesai tidak boleh lebih awal dari waktu mulai.');
      return;
    }

    const res = await onSave(
      {
        nama: cleanNama,
        deskripsi: deskripsi.trim(),
        tanggal,
        waktuMulai,
        waktuSelesai: waktuSelesai || '',
        kategori,
        prioritas,
        status,
        pengingatAktif,
        pengingatMenit,
        pengingatDibaca: editingItem ? Boolean(editingItem.pengingatDibaca) : false,
      },
      editingItem || undefined,
    );

    if (res.ok) {
      onNotify(
        res,
        editingItem
          ? 'Kegiatan harian berhasil diperbarui.'
          : 'Kegiatan harian baru berhasil disimpan.',
      );
      onClose();
    } else {
      setFormError(res.error || 'Gagal menyimpan kegiatan harian.');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingItem ? 'Edit Kegiatan Harian' : 'Tambah Kegiatan Baru'}
      subtitle="Catat jadwal, kategori, prioritas, dan pengingat kegiatan Anda."
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-200">
            {formError}
          </div>
        )}

        <div>
          <label
            htmlFor="kh-nama"
            className="mb-1.5 block text-xs font-semibold text-[#FBCFE8]"
          >
            Nama Kegiatan *
          </label>
          <input
            id="kh-nama"
            type="text"
            required
            maxLength={140}
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            placeholder="Contoh: Membaca materi Manajemen Pendidikan Islam"
            className="w-full rounded-xl border border-white/15 bg-[#171722] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#EC4899] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="kh-deskripsi"
            className="mb-1.5 block text-xs font-semibold text-[#FBCFE8]"
          >
            Deskripsi
          </label>
          <textarea
            id="kh-deskripsi"
            rows={2}
            maxLength={800}
            value={deskripsi}
            onChange={(e) => setDeskripsi(e.target.value)}
            placeholder="Rincian target atau catatan pelaksanaan kegiatan..."
            className="w-full rounded-xl border border-white/15 bg-[#171722] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#EC4899] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label
              htmlFor="kh-tanggal"
              className="mb-1.5 block text-xs font-semibold text-[#FBCFE8]"
            >
              Tanggal *
            </label>
            <input
              id="kh-tanggal"
              type="date"
              required
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2.5 text-sm text-white focus:border-[#EC4899] focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="kh-mulai"
              className="mb-1.5 block text-xs font-semibold text-[#FBCFE8]"
            >
              Waktu Mulai *
            </label>
            <div className="relative">
              <Clock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                id="kh-mulai"
                type="time"
                required
                value={waktuMulai}
                onChange={(e) => setWaktuMulai(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#171722] py-2.5 pr-3 pl-9 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label
              htmlFor="kh-selesai"
              className="mb-1.5 block text-xs font-semibold text-[#FBCFE8]"
            >
              Waktu Selesai (opsional)
            </label>
            <input
              id="kh-selesai"
              type="time"
              value={waktuSelesai}
              onChange={(e) => setWaktuSelesai(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2.5 text-sm text-white focus:border-[#EC4899] focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label
              htmlFor="kh-kategori"
              className="mb-1.5 block text-xs font-semibold text-[#FBCFE8]"
            >
              Kategori
            </label>
            <select
              id="kh-kategori"
              value={kategori}
              onChange={(e) => setKategori(e.target.value as KategoriKegiatan)}
              className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2.5 text-sm text-white focus:border-[#EC4899] focus:outline-none"
            >
              {KATEGORI_KEGIATAN_OPTIONS.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="kh-prioritas"
              className="mb-1.5 block text-xs font-semibold text-[#FBCFE8]"
            >
              Prioritas
            </label>
            <select
              id="kh-prioritas"
              value={prioritas}
              onChange={(e) => setPrioritas(e.target.value as PrioritasKegiatan)}
              className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2.5 text-sm text-white focus:border-[#EC4899] focus:outline-none"
            >
              {PRIORITAS_KEGIATAN_OPTIONS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="kh-status"
              className="mb-1.5 block text-xs font-semibold text-[#FBCFE8]"
            >
              Status
            </label>
            <select
              id="kh-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as StatusKegiatan)}
              className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2.5 text-sm text-white focus:border-[#EC4899] focus:outline-none"
            >
              {STATUS_KEGIATAN_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Bell className="h-4 w-4 text-[#F472B6]" />
              <div>
                <p className="text-xs font-semibold text-white">
                  Pengingat Kegiatan
                </p>
                <p className="text-[11px] text-slate-400">
                  Muncul sebagai notifikasi dalam aplikasi saat aplikasi terbuka.
                </p>
              </div>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-200">
              <input
                type="checkbox"
                checked={pengingatAktif}
                onChange={(e) => setPengingatAktif(e.target.checked)}
                className="h-4 w-4 rounded border-white/25 accent-[#EC4899]"
              />
              <span>Aktif</span>
            </label>
          </div>

          {pengingatAktif && (
            <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-2.5">
              <span className="text-[11px] text-slate-300">
                Waktu pengingat:
              </span>
              {REMINDER_MINUTES_OPTIONS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPengingatMenit(m)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                    pengingatMenit === m
                      ? 'bg-gradient-to-r from-[#BE185D] to-[#7E22CE] text-white'
                      : 'border border-white/15 bg-[#171722] text-slate-300 hover:border-[#EC4899]/50'
                  }`}
                >
                  {m} menit sebelum
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-white/10 pt-4">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-white/10 disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-5 py-2 text-sm font-semibold text-white shadow-md hover:opacity-95 disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : 'Simpan Kegiatan'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
