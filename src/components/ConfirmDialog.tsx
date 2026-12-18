import {AlertTriangle} from 'lucide-react';
import {useState} from 'react';
import {Modal} from './Modal';

interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
  title: string;
  message: string;
  confirmLabel?: string;
}

export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Ya, Hapus',
}: ConfirmDialogProps) {
  const [busy, setBusy] = useState(false);

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} maxWidth="md">
      <div className="flex items-start gap-4">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#BE185D]/20 text-[#F472B6]">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div className="min-w-0 space-y-2">
          <p className="text-sm leading-relaxed text-slate-200">{message}</p>
        </div>
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-white/10 pt-4">
        <button
          type="button"
          disabled={busy}
          onClick={onClose}
          className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:bg-white/10 whitespace-nowrap shrink-0 disabled:opacity-50"
        >
          Batal
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={handleConfirm}
          className="rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-95 whitespace-nowrap shrink-0 disabled:opacity-50"
        >
          {busy ? 'Memproses...' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
