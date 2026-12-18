import {Download, ExternalLink, FileText} from 'lucide-react';
import {useEffect, useMemo} from 'react';
import {
  dataUrlToBlob,
  downloadAttachment,
  isPreviewableAttachment,
} from '../utils/eduHelpers';
import {Modal} from './Modal';

export interface PreviewAttachmentTarget {
  title: string;
  namaFile?: string;
  tipeFile?: string;
  fileData?: string;
  tautanUrl?: string;
}

interface AttachmentPreviewModalProps {
  target: PreviewAttachmentTarget | null;
  onClose: () => void;
}

export function AttachmentPreviewModal({
  target,
  onClose,
}: AttachmentPreviewModalProps) {
  const previewType = useMemo(
    () =>
      target
        ? isPreviewableAttachment(target.tipeFile, target.namaFile)
        : 'none',
    [target],
  );

  const blobUrl = useMemo(() => {
    if (!target?.fileData || (previewType !== 'image' && previewType !== 'pdf')) {
      return null;
    }
    const blob = dataUrlToBlob(target.fileData, target.tipeFile);
    return blob ? URL.createObjectURL(blob) : null;
  }, [target, previewType]);

  useEffect(() => {
    return () => {
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [blobUrl]);

  const decodedText = useMemo(() => {
    if (!target?.fileData || previewType !== 'text') return '';
    try {
      const idx = target.fileData.indexOf(',');
      if (idx === -1) return '';
      const raw = atob(target.fileData.slice(idx + 1));
      const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
      return new TextDecoder('utf-8').decode(bytes);
    } catch {
      return 'Pratinjau teks tidak dapat dibaca. Silakan unduh file untuk membukanya.';
    }
  }, [target, previewType]);

  if (!target) return null;

  return (
    <Modal
      isOpen={Boolean(target)}
      onClose={onClose}
      title={target.title}
      subtitle={target.namaFile || 'Lampiran Materi / Tugas'}
      maxWidth="xl"
    >
      <div className="space-y-4">
        {target.fileData && previewType === 'image' && blobUrl && (
          <div className="overflow-hidden rounded-xl border border-white/10 bg-black/50 p-2 text-center">
            <img
              src={blobUrl}
              alt={target.namaFile || target.title}
              className="mx-auto max-h-[60vh] rounded-lg object-contain"
            />
          </div>
        )}

        {target.fileData && previewType === 'pdf' && blobUrl && (
          <div className="overflow-hidden rounded-xl border border-white/10 bg-black/50">
            <iframe
              src={blobUrl}
              title={target.namaFile || target.title}
              className="h-[60vh] w-full"
            />
          </div>
        )}

        {target.fileData && previewType === 'text' && (
          <pre className="max-h-[50vh] overflow-auto whitespace-pre-wrap rounded-xl border border-white/10 bg-black/50 p-4 font-mono text-xs leading-relaxed text-slate-200">
            {decodedText}
          </pre>
        )}

        {target.fileData && previewType === 'none' && (
          <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/40 p-4">
            <FileText className="h-8 w-8 shrink-0 text-[#F472B6]" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">
                {target.namaFile}
              </p>
              <p className="text-xs text-slate-400">
                Format dokumen ini siap diunduh ke perangkat Anda untuk dibuka di aplikasi perkantoran.
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-white/10 pt-4">
          {target.tautanUrl && (
            <a
              href={target.tautanUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-[#EC4899]/40 bg-white/5 px-4 py-2 text-xs font-semibold text-[#FBCFE8] hover:bg-white/10 whitespace-nowrap"
            >
              <ExternalLink className="h-4 w-4" />
              <span>Buka Tautan Eksternal</span>
            </a>
          )}
          {target.fileData && (
            <button
              type="button"
              onClick={() =>
                downloadAttachment(
                  target.namaFile,
                  target.tipeFile,
                  target.fileData,
                )
              }
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-4 py-2 text-xs font-semibold text-white hover:opacity-95 whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              <span>Unduh File</span>
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
