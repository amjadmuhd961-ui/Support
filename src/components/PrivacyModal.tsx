import React from 'react';
import { ShieldCheck, Trash2, X } from 'lucide-react';

interface PrivacyModalProps {
  open: boolean;
  onClose: () => void;
  onClearAllHistory: () => void;
  conversationCount: number;
}

export function PrivacyModal({
  open,
  onClose,
  onClearAllHistory,
  conversationCount,
}: PrivacyModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
            <h2
              id="privacy-modal-title"
              className="text-lg font-semibold text-zinc-950 dark:text-white"
            >
              Privasi & Keselamatan Data Anda
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close privacy dialog"
            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
          <p>
            AiDigita Support menyimpan sejarah perbualan anda secara selamat supaya bantuan teknikal
            dapat disambung tanpa perlu mengulang penerangan.
          </p>
          <p>
            <strong className="text-zinc-900 dark:text-white font-medium">
              Jangan sekali-kali berkongsi maklumat sensitif
            </strong>{' '}
            seperti kata laluan akaun, kod OTP, API secret, kod pemulihan (recovery codes), atau
            nombor kad bank di dalam ruang chat atau tangkap layar.
          </p>
          <p>
            Apabila anda memilih untuk berhubung dengan Coach Amjad melalui WhatsApp, hanya ringkasan
            isu bukan sensitif yang disertakan secara automatik.
          </p>
        </div>

        <div className="mt-6 pt-4 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={conversationCount === 0}
            onClick={() => {
              onClearAllHistory();
              onClose();
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-40 disabled:pointer-events-none transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            Padam Semua Sejarah ({conversationCount})
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm font-medium bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 hover:opacity-90 transition-opacity"
          >
            Faham & Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
