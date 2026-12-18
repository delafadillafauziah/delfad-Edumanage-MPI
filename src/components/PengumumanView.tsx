import {Edit2, Megaphone, Plus, Search, Trash2} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import {
  EduDatabase,
  PengumumanItem,
  SaveResult,
  UserProfile,
  UserRole,
} from '../types/edu';
import {resolveGuruScope} from '../utils/eduHelpers';
import {formatTanggalIndo} from '../utils/formatters';
import {ConfirmDialog} from './ConfirmDialog';
import {Modal} from './Modal';

interface PengumumanViewProps {
  data: EduDatabase;
  profile: UserProfile;
  activeRole: UserRole;
  saving: boolean;
  onAdd: (item: Omit<PengumumanItem, 'id'>) => Promise<SaveResult>;
  onUpdate: (item: PengumumanItem) => Promise<SaveResult>;
  onDelete: (id: string) => Promise<SaveResult>;
  onNotify: (res: SaveResult, successMsg: string) => void;
}

export function PengumumanView({
  data,
  profile,
  activeRole,
  saving,
  onAdd,
  onUpdate,
  onDelete,
  onNotify,
}: PengumumanViewProps) {
  const isSiswa = activeRole === 'siswa';
  const canManage = activeRole === 'guru' || activeRole === 'admin';
  const siswaKelas = profile.kelasSiswa || 'X Tahfidz';
  const guruScope = useMemo(
    () => resolveGuruScope(profile, activeRole, data),
    [profile, activeRole, data],
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [filterKelas, setFilterKelas] = useState('Semua');
  const [filterTargetPeran, setFilterTargetPeran] = useState('SemuaFilter');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PengumumanItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PengumumanItem | null>(null);
  const [formError, setFormError] = useState('');

  const [form, setForm] = useState({
    judul: '',
    isi: '',
    tanggal: new Date().toISOString().slice(0, 10),
    targetKelas: 'Semua Kelas',
    targetPeran: 'Siswa' as 'Semua' | 'Siswa' | 'Guru',
  });

  const visibleAnnouncements = useMemo(() => {
    return data.pengumuman
      .filter((p) => {
        if (isSiswa) {
          const classMatches =
            p.targetKelas === 'Semua Kelas' || p.targetKelas === siswaKelas;
          const roleMatches = p.targetPeran !== 'Guru';
          if (!classMatches || !roleMatches) return false;
        } else if (
          activeRole === 'guru' &&
          guruScope.isExplicitlyScoped &&
          p.targetKelas !== 'Semua Kelas' &&
          !guruScope.kelasDiampu.includes(p.targetKelas) &&
          p.createdBy !== profile.uid
        ) {
          return false;
        } else if (
          filterKelas !== 'Semua' &&
          p.targetKelas !== filterKelas
        ) {
          return false;
        }
        if (
          !isSiswa &&
          filterTargetPeran !== 'SemuaFilter' &&
          p.targetPeran !== filterTargetPeran
        ) {
          return false;
        }
        const q = searchQuery.trim().toLowerCase();
        if (q) {
          return (
            p.judul.toLowerCase().includes(q) ||
            p.isi.toLowerCase().includes(q) ||
            p.pembuatNama.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [
    data.pengumuman,
    isSiswa,
    siswaKelas,
    activeRole,
    guruScope,
    profile.uid,
    filterKelas,
    filterTargetPeran,
    searchQuery,
  ]);

  const openAddModal = () => {
    setEditingItem(null);
    setFormError('');
    setForm({
      judul: '',
      isi: '',
      tanggal: new Date().toISOString().slice(0, 10),
      targetKelas: guruScope.kelasDiampu[0] || 'Semua Kelas',
      targetPeran: 'Siswa',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (item: PengumumanItem) => {
    setEditingItem(item);
    setFormError('');
    setForm({
      judul: item.judul,
      isi: item.isi,
      tanggal: item.tanggal,
      targetKelas: item.targetKelas,
      targetPeran: item.targetPeran,
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.judul.trim().length < 3 || form.isi.trim().length < 5) {
      setFormError('Judul (min. 3 karakter) dan isi pengumuman (min. 5 karakter) wajib diisi.');
      return;
    }

    const payload: Omit<PengumumanItem, 'id'> = {
      judul: form.judul.trim(),
      isi: form.isi.trim(),
      tanggal: form.tanggal,
      targetKelas: form.targetKelas,
      targetPeran: form.targetPeran,
      pembuatNama: editingItem?.pembuatNama || profile.displayName,
      pembuatPeran:
        editingItem?.pembuatPeran ||
        (profile.role === 'admin' ? 'admin' : 'guru'),
    };

    const res = editingItem
      ? await onUpdate({
          ...payload,
          id: editingItem.id,
          createdBy: editingItem.createdBy,
        })
      : await onAdd(payload);

    if (res.ok) {
      setIsModalOpen(false);
      onNotify(
        res,
        editingItem
          ? `Pengumuman "${form.judul}" berhasil diperbarui.`
          : `Pengumuman "${form.judul}" berhasil diterbitkan.`,
      );
    } else {
      setFormError(res.error || 'Gagal menyimpan pengumuman.');
      onNotify(res, '');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-bold text-white sm:text-2xl">
            Pengumuman Sekolah & Kelas
          </h1>
          <p className="text-xs text-slate-400 sm:text-sm">
            {isSiswa
              ? `Informasi resmi dari Admin dan Guru untuk kelas ${siswaKelas} serta seluruh santri.`
              : 'Publikasikan pengumuman untuk kelas yang diampu atau seluruh warga sekolah.'}
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-4 py-2.5 text-xs font-semibold text-white shadow-md hover:opacity-95 sm:text-sm whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Buat Pengumuman</span>
          </button>
        )}
      </div>

      <div
        className={`grid grid-cols-1 gap-3 rounded-2xl border border-white/10 bg-[#12121A] p-4 ${
          !isSiswa ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
        }`}
      >
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari judul atau isi pengumuman..."
            className="w-full rounded-xl border border-white/15 bg-[#171722] py-2 pl-9 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-[#EC4899] focus:outline-none sm:text-sm"
          />
        </div>

        {!isSiswa ? (
          <>
            <select
              value={filterKelas}
              onChange={(e) => setFilterKelas(e.target.value)}
              aria-label="Filter target kelas"
              className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-xs text-white focus:border-[#EC4899] focus:outline-none sm:text-sm"
            >
              <option value="Semua">Semua Target Kelas</option>
              <option value="Semua Kelas">Semua Kelas (Umum)</option>
              {data.kelas.map((k) => (
                <option key={k.id} value={k.nama}>
                  {k.nama}
                </option>
              ))}
            </select>

            <select
              value={filterTargetPeran}
              onChange={(e) => setFilterTargetPeran(e.target.value)}
              aria-label="Filter target peran"
              className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-xs text-white focus:border-[#EC4899] focus:outline-none sm:text-sm"
            >
              <option value="SemuaFilter">Semua Target Penerima</option>
              <option value="Semua">Semua Warga Sekolah</option>
              <option value="Siswa">Khusus Siswa</option>
              <option value="Guru">Khusus Guru</option>
            </select>
          </>
        ) : (
          <div className="flex items-center justify-between rounded-xl border border-[#EC4899]/25 bg-[#1A1320] px-3.5 py-2 text-xs">
            <span className="text-slate-300">Cakupan Pengumuman</span>
            <span className="font-semibold text-[#FBCFE8]">
              Semua Kelas & {siswaKelas}
            </span>
          </div>
        )}
      </div>

      {visibleAnnouncements.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#12121A] px-6 py-12 text-center">
          <Megaphone className="mx-auto h-9 w-9 text-[#F472B6]/70" />
          <h2 className="mt-3 font-display text-base font-semibold text-white">
            Belum Ada Pengumuman
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Pengumuman terbaru dari madrasah dan guru akan tampil di halaman ini.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {visibleAnnouncements.map((item) => {
            const isOwn =
              profile.role === 'admin' || item.createdBy === profile.uid;
            return (
              <article
                key={item.id}
                className="rounded-2xl border border-white/10 bg-[#12121A] p-5 transition-colors hover:border-[#EC4899]/35"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                      <span className="font-semibold text-[#F472B6]">
                        {item.targetKelas}
                      </span>
                      <span className="text-slate-600">·</span>
                      <span className="text-[#FBCFE8]">
                        Untuk {item.targetPeran}
                      </span>
                      <span className="text-slate-600">·</span>
                      <span className="font-mono text-slate-400 tabular-nums">
                        {formatTanggalIndo(item.tanggal)}
                      </span>
                    </div>
                    <h2 className="font-display text-base font-bold text-white sm:text-lg">
                      {item.judul}
                      {item.isDemo && (
                        <span className="ml-2 text-[10px] font-medium text-[#F472B6]">
                          (Contoh)
                        </span>
                      )}
                    </h2>
                  </div>

                  {canManage && isOwn && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        aria-label={`Edit ${item.judul}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        aria-label={`Hapus ${item.judul}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:bg-[#BE185D]/25 hover:text-[#FBCFE8]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>

                <p className="mt-3 whitespace-pre-line text-xs leading-relaxed text-slate-200 sm:text-sm">
                  {item.isi}
                </p>

                <p className="mt-3 text-[11px] text-slate-400">
                  Diterbitkan oleh{' '}
                  <span className="font-medium text-[#FBCFE8]">
                    {item.pembuatNama}
                  </span>{' '}
                  ({item.pembuatPeran === 'admin' ? 'Administrator' : 'Guru'})
                </p>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingItem ? 'Edit Pengumuman' : 'Buat Pengumuman Baru'}
        subtitle="Informasi akan langsung tampil dan mengirim notifikasi ke target penerima"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-red-500/40 bg-red-950/60 px-4 py-2.5 text-xs font-medium text-red-200">
              {formError}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
              Judul Pengumuman *
            </label>
            <input
              type="text"
              required
              value={form.judul}
              onChange={(e) => setForm({...form, judul: e.target.value})}
              placeholder="Contoh: Jadwal Remedial & Pengayaan Kelas XI"
              className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Target Kelas *
              </label>
              <select
                value={form.targetKelas}
                onChange={(e) =>
                  setForm({...form, targetKelas: e.target.value})
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              >
                <option value="Semua Kelas">Semua Kelas</option>
                {(guruScope.kelasDiampu.length > 0
                  ? guruScope.kelasDiampu
                  : data.kelas.map((k) => k.nama)
                ).map((kName) => (
                  <option key={kName} value={kName}>
                    {kName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Penerima
              </label>
              <select
                value={form.targetPeran}
                onChange={(e) =>
                  setForm({
                    ...form,
                    targetPeran: e.target.value as 'Semua' | 'Siswa' | 'Guru',
                  })
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              >
                <option value="Siswa">Siswa</option>
                <option value="Semua">Semua</option>
                <option value="Guru">Guru</option>
              </select>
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
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
              Isi Pengumuman *
            </label>
            <textarea
              rows={4}
              required
              value={form.isi}
              onChange={(e) => setForm({...form, isi: e.target.value})}
              placeholder="Tuliskan rincian pengumuman secara lengkap dan jelas..."
              className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-white/10 pt-4">
            <button
              type="button"
              disabled={saving}
              onClick={() => setIsModalOpen(false)}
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
                  : 'Terbitkan Pengumuman'}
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
          onNotify(
            res,
            `Pengumuman "${deleteTarget.judul}" berhasil dihapus.`,
          );
        }}
        title="Hapus Pengumuman"
        message={`Hapus pengumuman "${deleteTarget?.judul}"?`}
      />
    </div>
  );
}
