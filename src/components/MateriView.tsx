import {
  BookOpen,
  Download,
  Edit2,
  ExternalLink,
  Eye,
  FileUp,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import {
  EduDatabase,
  MateriPembelajaran,
  SaveResult,
  UserProfile,
  UserRole,
} from '../types/edu';
import {
  ALLOWED_UPLOAD_EXTENSIONS,
  downloadAttachment,
  readUploadFile,
  resolveGuruScope,
} from '../utils/eduHelpers';
import {formatTanggalIndo} from '../utils/formatters';
import {
  AttachmentPreviewModal,
  PreviewAttachmentTarget,
} from './AttachmentPreviewModal';
import {ConfirmDialog} from './ConfirmDialog';
import {Modal} from './Modal';

interface MateriViewProps {
  data: EduDatabase;
  profile: UserProfile;
  activeRole: UserRole;
  saving: boolean;
  onAdd: (item: Omit<MateriPembelajaran, 'id'>) => Promise<SaveResult>;
  onUpdate: (item: MateriPembelajaran) => Promise<SaveResult>;
  onDelete: (id: string) => Promise<SaveResult>;
  onNotify: (res: SaveResult, successMsg: string) => void;
}

export function MateriView({
  data,
  profile,
  activeRole,
  saving,
  onAdd,
  onUpdate,
  onDelete,
  onNotify,
}: MateriViewProps) {
  const isSiswa = activeRole === 'siswa';
  const canManage = activeRole === 'guru' || activeRole === 'admin';
  const guruScope = useMemo(
    () => resolveGuruScope(profile, activeRole, data),
    [profile, activeRole, data],
  );

  const siswaKelas = profile.kelasSiswa || 'X Tahfidz';

  const [searchQuery, setSearchQuery] = useState('');
  const [filterKelas, setFilterKelas] = useState<string>('Semua');
  const [filterMapel, setFilterMapel] = useState<string>('Semua');
  const [filterGuru, setFilterGuru] = useState<string>('Semua');

  const [previewTarget, setPreviewTarget] =
    useState<PreviewAttachmentTarget | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MateriPembelajaran | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MateriPembelajaran | null>(
    null,
  );
  const [formError, setFormError] = useState('');
  const [uploadingFile, setUploadingFile] = useState(false);

  const defaultKelas = guruScope.kelasDiampu[0] || data.kelas[0]?.nama || 'X Tahfidz';
  const defaultMapel =
    guruScope.mapelDiampu[0] || data.mataPelajaran[0]?.nama || "Tahfidz & Tahsin Al-Qur'an";

  const [form, setForm] = useState({
    judul: '',
    deskripsi: '',
    kelas: defaultKelas,
    mataPelajaran: defaultMapel,
    tanggalPublikasi: new Date().toISOString().slice(0, 10),
    namaFile: '',
    tipeFile: '',
    fileData: '',
    tautanUrl: '',
  });

  const scopedMaterials = useMemo(() => {
    return data.materiPembelajaran.filter((item) => {
      if (isSiswa && item.kelas !== siswaKelas) {
        return false;
      }
      if (
        activeRole === 'guru' &&
        guruScope.isExplicitlyScoped &&
        item.guruUid !== profile.uid &&
        item.createdBy !== profile.uid &&
        !(guruScope.matchedGuru && item.guruNama === guruScope.matchedGuru.nama) &&
        !guruScope.kelasDiampu.includes(item.kelas)
      ) {
        return false;
      }
      if (!isSiswa && filterKelas !== 'Semua' && item.kelas !== filterKelas) {
        return false;
      }
      if (filterMapel !== 'Semua' && item.mataPelajaran !== filterMapel) {
        return false;
      }
      if (activeRole === 'admin' && filterGuru !== 'Semua' && item.guruNama !== filterGuru) {
        return false;
      }
      const q = searchQuery.trim().toLowerCase();
      if (q) {
        return (
          item.judul.toLowerCase().includes(q) ||
          item.deskripsi.toLowerCase().includes(q) ||
          item.mataPelajaran.toLowerCase().includes(q) ||
          item.guruNama.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [
    data.materiPembelajaran,
    isSiswa,
    siswaKelas,
    activeRole,
    guruScope,
    profile.uid,
    filterKelas,
    filterMapel,
    filterGuru,
    searchQuery,
  ]);

  const filterKelasOptions = useMemo(() => {
    if (activeRole === 'guru' && guruScope.isExplicitlyScoped) {
      return guruScope.kelasDiampu;
    }
    return data.kelas.map((k) => k.nama);
  }, [activeRole, guruScope, data.kelas]);

  const mapelFilterOptions = useMemo(() => {
    const names = new Set<string>();
    data.mataPelajaran.forEach((m) => names.add(m.nama));
    data.materiPembelajaran.forEach((m) => {
      if (!isSiswa || m.kelas === siswaKelas) names.add(m.mataPelajaran);
    });
    return Array.from(names);
  }, [data.mataPelajaran, data.materiPembelajaran, isSiswa, siswaKelas]);

  const guruFilterOptions = useMemo(() => {
    const names = new Set<string>();
    data.guru.forEach((g) => names.add(g.nama));
    data.materiPembelajaran.forEach((m) => {
      if (m.guruNama) names.add(m.guruNama);
    });
    return Array.from(names);
  }, [data.guru, data.materiPembelajaran]);

  const openAddModal = () => {
    setEditingItem(null);
    setFormError('');
    setForm({
      judul: '',
      deskripsi: '',
      kelas: guruScope.kelasDiampu[0] || data.kelas[0]?.nama || 'X Tahfidz',
      mataPelajaran:
        guruScope.mapelDiampu[0] ||
        data.mataPelajaran[0]?.nama ||
        "Tahfidz & Tahsin Al-Qur'an",
      tanggalPublikasi: new Date().toISOString().slice(0, 10),
      namaFile: '',
      tipeFile: '',
      fileData: '',
      tautanUrl: '',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (item: MateriPembelajaran) => {
    setEditingItem(item);
    setFormError('');
    setForm({
      judul: item.judul,
      deskripsi: item.deskripsi,
      kelas: item.kelas,
      mataPelajaran: item.mataPelajaran,
      tanggalPublikasi: item.tanggalPublikasi,
      namaFile: item.namaFile || '',
      tipeFile: item.tipeFile || '',
      fileData: item.fileData || '',
      tautanUrl: item.tautanUrl || '',
    });
    setIsModalOpen(true);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    setFormError('');
    const result = await readUploadFile(file);
    setUploadingFile(false);
    if (!result.ok) {
      setFormError(result.error || 'File gagal dibaca.');
      return;
    }
    setForm((prev) => ({
      ...prev,
      namaFile: result.namaFile || '',
      tipeFile: result.tipeFile || '',
      fileData: result.fileData || '',
    }));
  };

  const formKelasOptions = useMemo(() => {
    const base =
      guruScope.kelasDiampu.length > 0
        ? guruScope.kelasDiampu
        : data.kelas.map((k) => k.nama);
    if (form.kelas && !base.includes(form.kelas)) {
      return [form.kelas, ...base];
    }
    return base;
  }, [guruScope.kelasDiampu, data.kelas, form.kelas]);

  const formMapelOptions = useMemo(() => {
    const base =
      guruScope.mapelDiampu.length > 0
        ? guruScope.mapelDiampu
        : data.mataPelajaran.map((m) => m.nama);
    if (form.mataPelajaran && !base.includes(form.mataPelajaran)) {
      return [form.mataPelajaran, ...base];
    }
    return base;
  }, [guruScope.mapelDiampu, data.mataPelajaran, form.mataPelajaran]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const judul = form.judul.trim();
    const deskripsi = form.deskripsi.trim();
    const tautanUrl = form.tautanUrl.trim();
    const kelas = form.kelas.trim();
    const mataPelajaran = form.mataPelajaran.trim();
    const tanggalPublikasi = form.tanggalPublikasi.trim();

    if (judul.length < 2 || judul.length > 140) {
      setFormError('Judul materi harus 2–140 karakter.');
      return;
    }
    if (deskripsi.length < 3 || deskripsi.length > 1000) {
      setFormError('Deskripsi materi harus 3–1.000 karakter.');
      return;
    }
    if (!kelas || kelas.length > 60 || !mataPelajaran || mataPelajaran.length > 120) {
      setFormError('Kelas tujuan dan mata pelajaran wajib dipilih.');
      return;
    }
    if (tanggalPublikasi.length < 8 || tanggalPublikasi.length > 20) {
      setFormError('Tanggal publikasi wajib diisi.');
      return;
    }
    if (tautanUrl.length > 500) {
      setFormError('Tautan URL maksimal 500 karakter.');
      return;
    }

    const payload: Omit<MateriPembelajaran, 'id'> = {
      judul,
      deskripsi,
      kelas,
      mataPelajaran,
      tanggalPublikasi,
      ...(form.namaFile ? {namaFile: form.namaFile} : {}),
      ...(form.tipeFile ? {tipeFile: form.tipeFile} : {}),
      ...(form.fileData ? {fileData: form.fileData} : {}),
      ...(tautanUrl ? {tautanUrl} : {}),
      guruUid: editingItem?.guruUid || profile.uid,
      guruNama: editingItem?.guruNama || profile.displayName,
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
          ? `Materi "${form.judul}" berhasil diperbarui.`
          : `Materi "${form.judul}" berhasil dipublikasikan untuk kelas ${form.kelas}.`,
      );
    } else {
      setFormError(res.error || 'Gagal menyimpan materi pembelajaran.');
      onNotify(res, '');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-bold text-white sm:text-2xl">
            Materi Pembelajaran
          </h1>
          <p className="text-xs text-slate-400 sm:text-sm">
            {isSiswa
              ? `Bahan ajar dan modul pembelajaran untuk kelas ${siswaKelas}.`
              : 'Unggah bahan ajar, tentukan kelas dan mata pelajaran tujuan, serta kelola publikasi materi.'}
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-4 py-2.5 text-xs font-semibold text-white shadow-md hover:opacity-95 sm:text-sm whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Materi</span>
          </button>
        )}
      </div>

      {/* Filters */}
      <div
        className={`grid grid-cols-1 gap-3 rounded-2xl border border-white/10 bg-[#12121A] p-4 ${
          activeRole === 'admin' ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-3'
        }`}
      >
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari judul materi, topik, atau guru..."
            className="w-full rounded-xl border border-white/15 bg-[#171722] py-2 pl-9 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-[#EC4899] focus:outline-none sm:text-sm"
          />
        </div>

        <select
          value={filterMapel}
          onChange={(e) => setFilterMapel(e.target.value)}
          aria-label="Filter mata pelajaran"
          className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-xs text-white focus:border-[#EC4899] focus:outline-none sm:text-sm"
        >
          <option value="Semua">Semua Mata Pelajaran</option>
          {mapelFilterOptions.map((mp) => (
            <option key={mp} value={mp}>
              {mp}
            </option>
          ))}
        </select>

        {!isSiswa ? (
          <select
            value={filterKelas}
            onChange={(e) => setFilterKelas(e.target.value)}
            aria-label="Filter kelas tujuan"
            className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-xs text-white focus:border-[#EC4899] focus:outline-none sm:text-sm"
          >
            <option value="Semua">Semua Kelas</option>
            {filterKelasOptions.map((kName) => (
              <option key={kName} value={kName}>
                {kName}
              </option>
            ))}
          </select>
        ) : (
          <div className="flex items-center justify-between rounded-xl border border-[#EC4899]/25 bg-[#1A1320] px-3.5 py-2 text-xs">
            <span className="text-slate-300">Kelas Anda</span>
            <span className="font-semibold text-[#FBCFE8]">{siswaKelas}</span>
          </div>
        )}

        {activeRole === 'admin' && (
          <select
            value={filterGuru}
            onChange={(e) => setFilterGuru(e.target.value)}
            aria-label="Filter guru pembuat materi"
            className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-xs text-white focus:border-[#EC4899] focus:outline-none sm:text-sm"
          >
            <option value="Semua">Semua Guru Pengunggah</option>
            {guruFilterOptions.map((nama) => (
              <option key={nama} value={nama}>
                {nama}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Materials Grid */}
      {scopedMaterials.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#12121A] px-6 py-12 text-center">
          <BookOpen className="mx-auto h-9 w-9 text-[#F472B6]/70" />
          <h2 className="mt-3 font-display text-base font-semibold text-white">
            Belum Ada Materi Pembelajaran
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            {isSiswa
              ? `Belum ada materi yang dipublikasikan untuk kelas ${siswaKelas} sesuai filter yang dipilih.`
              : 'Klik tombol "Tambah Materi" untuk mengunggah bahan ajar pertama Anda.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {scopedMaterials.map((item) => {
            const isOwnMaterial =
              profile.role === 'admin' ||
              item.createdBy === profile.uid ||
              item.guruUid === profile.uid;
            const hasFile = Boolean(item.fileData);
            const hasLink = Boolean(item.tautanUrl);

            return (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#12121A] p-5 transition-colors hover:border-[#EC4899]/35"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#F472B6] truncate">
                        {item.mataPelajaran} · {item.kelas}
                      </p>
                      <h2 className="mt-0.5 font-display text-base font-bold text-white">
                        {item.judul}
                        {item.isDemo && (
                          <span className="ml-2 text-[10px] font-medium text-[#F472B6]">
                            (Contoh)
                          </span>
                        )}
                      </h2>
                    </div>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums whitespace-nowrap shrink-0">
                      {formatTanggalIndo(item.tanggalPublikasi)}
                    </span>
                  </div>

                  <p className="text-xs leading-relaxed text-slate-300">
                    {item.deskripsi}
                  </p>

                  <p className="text-[11px] text-slate-400">
                    Pengampu: <span className="text-slate-200">{item.guruNama}</span>
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {hasFile && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewTarget({
                              title: item.judul,
                              namaFile: item.namaFile,
                              tipeFile: item.tipeFile,
                              fileData: item.fileData,
                              tautanUrl: item.tautanUrl,
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#FBCFE8] hover:bg-white/10 whitespace-nowrap"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Lihat</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            downloadAttachment(
                              item.namaFile,
                              item.tipeFile,
                              item.fileData,
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#EC4899]/35 bg-[#1A1320] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#BE185D]/25 whitespace-nowrap"
                        >
                          <Download className="h-3.5 w-3.5 text-[#F472B6]" />
                          <span>Unduh</span>
                        </button>
                      </>
                    )}
                    {hasLink && (
                      <a
                        href={item.tautanUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap"
                      >
                        <ExternalLink className="h-3.5 w-3.5 text-[#A855F7]" />
                        <span>Tautan Materi</span>
                      </a>
                    )}
                    {!hasFile && !hasLink && (
                      <span className="text-[11px] text-slate-500">
                        Materi teks ringkas (tanpa file lampiran)
                      </span>
                    )}
                  </div>

                  {canManage && isOwnMaterial && (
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
              </article>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={
          editingItem ? 'Edit Materi Pembelajaran' : 'Tambah Materi Pembelajaran'
        }
        subtitle="Publikasikan modul atau file pembelajaran untuk kelas tujuan"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-red-500/40 bg-red-950/60 px-4 py-2.5 text-xs font-medium text-red-200">
              {formError}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
              Judul Materi *
            </label>
            <input
              type="text"
              required
              value={form.judul}
              onChange={(e) => setForm({...form, judul: e.target.value})}
              placeholder="Contoh: Modul Hukum Bacaan Mad & Waqaf"
              className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Kelas Tujuan *
              </label>
              <select
                value={form.kelas}
                onChange={(e) => setForm({...form, kelas: e.target.value})}
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              >
                {formKelasOptions.map((kName) => (
                  <option key={kName} value={kName}>
                    {kName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Mata Pelajaran *
              </label>
              <select
                value={form.mataPelajaran}
                onChange={(e) =>
                  setForm({...form, mataPelajaran: e.target.value})
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              >
                {formMapelOptions.map((mName) => (
                  <option key={mName} value={mName}>
                    {mName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Tanggal Publikasi *
              </label>
              <input
                type="date"
                required
                value={form.tanggalPublikasi}
                onChange={(e) =>
                  setForm({...form, tanggalPublikasi: e.target.value})
                }
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
              Deskripsi Materi *
            </label>
            <textarea
              rows={3}
              required
              value={form.deskripsi}
              onChange={(e) => setForm({...form, deskripsi: e.target.value})}
              placeholder="Jelaskan kompetensi dasar, ringkasan isi materi, atau petunjuk belajar siswa..."
              className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Unggah File Materi (Maks. 450 KB)
              </label>
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#EC4899]/40 bg-[#171722] px-3 py-2.5 text-xs text-slate-300 hover:border-[#EC4899]">
                <FileUp className="h-4 w-4 shrink-0 text-[#F472B6]" />
                <span className="truncate">
                  {uploadingFile
                    ? 'Membaca file...'
                    : form.namaFile || `Pilih (${ALLOWED_UPLOAD_EXTENSIONS.slice(0, 5).join(', ')})`}
                </span>
                <input
                  type="file"
                  accept={ALLOWED_UPLOAD_EXTENSIONS.join(',')}
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
              {form.namaFile && (
                <button
                  type="button"
                  onClick={() =>
                    setForm({...form, namaFile: '', tipeFile: '', fileData: ''})
                  }
                  className="mt-1 text-[11px] text-[#F472B6] hover:underline"
                >
                  Hapus file terpilih
                </button>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#FBCFE8]">
                Tautan URL Tambahan (Opsional)
              </label>
              <input
                type="url"
                value={form.tautanUrl}
                onChange={(e) => setForm({...form, tautanUrl: e.target.value})}
                placeholder="https://drive.google.com/..."
                className="w-full rounded-xl border border-white/15 bg-[#171722] px-3 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-white/10 pt-4">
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
              disabled={saving || uploadingFile}
              className="rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-5 py-2 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50"
            >
              {saving
                ? 'Menyimpan...'
                : editingItem
                  ? 'Simpan Perubahan'
                  : 'Publikasikan Materi'}
            </button>
          </div>
        </form>
      </Modal>

      <AttachmentPreviewModal
        target={previewTarget}
        onClose={() => setPreviewTarget(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          const res = await onDelete(deleteTarget.id);
          onNotify(
            res,
            `Materi "${deleteTarget.judul}" berhasil dihapus dari Cloud Firestore.`,
          );
        }}
        title="Hapus Materi Pembelajaran"
        message={`Apakah Anda yakin ingin menghapus materi "${deleteTarget?.judul}"?`}
      />
    </div>
  );
}
