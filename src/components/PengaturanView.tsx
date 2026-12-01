import React, { useState } from 'react';
import {
  Download,
  Lock,
  Moon,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sun,
} from 'lucide-react';
import { VaultSecurityMeta } from '../lib/api';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PengaturanViewProps {
  isDark: boolean;
  onToggleTheme: () => void;
  meta: VaultSecurityMeta | null;
  onSetPin: (params: {
    action: 'set' | 'disable';
    pin?: string;
    currentPin?: string;
  }) => Promise<void>;
  onLockVault: () => void;
  onExportBackup: () => Promise<void>;
  onResetVault: () => Promise<void>;
}

export function PengaturanView({
  isDark,
  onToggleTheme,
  meta,
  onSetPin,
  onLockVault,
  onExportBackup,
  onResetVault,
}: PengaturanViewProps) {
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [isSavingPin, setIsSavingPin] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const { isInstallable, isInstalled, isDismissed, install, restoreBanner } = usePWAInstall();

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    if (newPin.trim().length < 4) {
      setPinError('PIN baru minimal 4 karakter.');
      return;
    }
    setIsSavingPin(true);
    try {
      await onSetPin({
        action: 'set',
        pin: newPin.trim(),
        currentPin: currentPin.trim() || undefined,
      });
      setCurrentPin('');
      setNewPin('');
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'Gagal memperbarui PIN.');
    } finally {
      setIsSavingPin(false);
    }
  };

  const handleDisablePin = async () => {
    setPinError(null);
    setIsSavingPin(true);
    try {
      await onSetPin({
        action: 'disable',
        currentPin: currentPin.trim() || undefined,
      });
      setCurrentPin('');
      setNewPin('');
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'Gagal menonaktifkan PIN.');
    } finally {
      setIsSavingPin(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Theme Preference */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Tampilan Antarmuka
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Pilih mode terang atau mode gelap yang nyaman untuk aktivitas harian Anda
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            <span>{isDark ? 'Mode Gelap Aktif' : 'Mode Terang Aktif'}</span>
          </button>
        </div>
      </section>

      {/* PWA App Install */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Aplikasi Web Progresif (PWA)
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {isInstalled
                  ? 'SavingMoney sedang berjalan sebagai aplikasi terinstal di perangkat Anda.'
                  : 'Unduh SavingMoney ke layar utama perangkat untuk akses instan seperti aplikasi native.'}
              </p>
            </div>
          </div>

          {!isInstalled && (
            <div className="flex items-center gap-2 shrink-0">
              {isInstallable && (
                <button
                  type="button"
                  onClick={() => void install()}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 whitespace-nowrap shrink-0"
                >
                  Unduh Aplikasi (PWA)
                </button>
              )}
              {isDismissed && (
                <button
                  type="button"
                  onClick={restoreBanner}
                  className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  Tampilkan Notif Dashboard
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Encryption & PIN Security */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-5 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Keamanan & Enkripsi Data Transaksi
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Seluruh saldo, target wishlist, dan transaksi dienkripsi otomatis dengan{' '}
                <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                  {meta?.algorithm ?? 'AES-256-GCM'}
                </span>{' '}
                dan derivasi kunci{' '}
                <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                  {meta?.keyDerivation ?? 'scrypt'}
                </span>
                .
              </p>
            </div>
          </div>
          {meta?.pinEnabled && (
            <button
              type="button"
              onClick={onLockVault}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Lock className="h-3.5 w-3.5" />
              Kunci Sekarang
            </button>
          )}
        </div>

        <form onSubmit={handlePinSubmit} className="mt-5 space-y-4">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Status Kunci PIN: {meta?.pinEnabled ? 'Aktif (Brankas Dilindungi PIN)' : 'Belum Diaktifkan'}
          </p>

          {meta?.pinEnabled && (
            <div>
              <label
                htmlFor="settings-current-pin"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                PIN Saat Ini (diperlukan untuk mengubah atau menonaktifkan PIN)
              </label>
              <input
                id="settings-current-pin"
                type="password"
                value={currentPin}
                onChange={(e) => setCurrentPin(e.target.value)}
                placeholder="Masukkan PIN saat ini"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="settings-new-pin"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              {meta?.pinEnabled ? 'PIN Keamanan Baru (4–24 karakter)' : 'Buat PIN Keamanan (4–24 karakter)'}
            </label>
            <input
              id="settings-new-pin"
              type="password"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              placeholder="Contoh: 123456"
              maxLength={24}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          {pinError && (
            <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
              {pinError}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={isSavingPin}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {meta?.pinEnabled ? 'Perbarui PIN' : 'Aktifkan Kunci PIN'}
            </button>
            {meta?.pinEnabled && (
              <button
                type="button"
                disabled={isSavingPin}
                onClick={handleDisablePin}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                Nonaktifkan PIN
              </button>
            )}
          </div>
        </form>
      </section>

      {/* Data Backup & Reset */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
          Manajemen Data & Konfigurasi Ulang
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Unduh salinan data keuangan Anda atau atur ulang brankas untuk memulai dari saldo awal
          baru.
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" />
            Ekspor Backup JSON
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 transition hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-4 w-4" />
              Reset & Atur Ulang Saldo Awal
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 dark:border-red-900/60 dark:bg-red-950/40">
              <span className="text-xs font-medium text-red-800 dark:text-red-200">
                Hapus semua data?
              </span>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onResetVault();
                  setConfirmReset(false);
                }}
                className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700"
              >
                Ya, Reset Semua
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
