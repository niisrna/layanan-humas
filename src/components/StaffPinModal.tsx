import { FormEvent, useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Lock, Shield, X } from 'lucide-react';

export const DEMO_STAFF_PIN = '1234';

interface StaffPinModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function StaffPinModal({
  isOpen,
  onClose,
  onSuccess,
}: StaffPinModalProps) {
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setPin('');
    setShowPin(false);
    setError(null);
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 50);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = pin.trim();
    if (!trimmed) {
      setError('Mohon masukkan PIN petugas terlebih dahulu.');
      inputRef.current?.focus();
      return;
    }
    if (trimmed !== DEMO_STAFF_PIN) {
      setError(`PIN belum sesuai. Gunakan PIN demo: ${DEMO_STAFF_PIN}.`);
      inputRef.current?.focus();
      inputRef.current?.select();
      return;
    }
    setError(null);
    onSuccess();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="staff-pin-title"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/55 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Box */}
      <div className="relative z-10 w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/70 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Shield className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="staff-pin-title"
                className="text-base font-bold text-slate-900 dark:text-slate-100"
              >
                Masuk Mode Petugas
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup kotak PIN petugas"
            className="p-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            Masukkan PIN untuk mengaktifkan <strong>Mode Petugas</strong> dan menampilkan tombol verifikasi serta tindak lanjut.
          </p>

          <div className="space-y-1.5">
            <label
              htmlFor="staff-pin-input"
              className="block text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              PIN Petugas
            </label>
            <div className="relative">
              <Lock
                className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={inputRef}
                id="staff-pin-input"
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                maxLength={8}
                autoComplete="off"
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Masukkan PIN"
                className={`w-full pl-10 pr-11 py-2.5 text-base rounded-xl border bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 tabular-nums ${
                  error
                    ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20'
                    : 'border-slate-300 dark:border-slate-600 focus:border-blue-600 focus:ring-blue-600/20'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPin((prev) => !prev)}
                aria-label={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg"
              >
                {showPin ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>

            {error ? (
              <p
                role="alert"
                className="text-sm font-medium text-rose-700 dark:text-rose-300"
              >
                {error}
              </p>
            ) : (
              <p className="text-sm text-slate-600 dark:text-slate-300">
                PIN demo: <strong className="text-slate-900 dark:text-slate-100 tabular-nums">{DEMO_STAFF_PIN}</strong>
              </p>
            )}
          </div>

          <div className="pt-1 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-600 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors whitespace-nowrap"
            >
              Masuk Petugas
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
