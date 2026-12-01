import { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallBanner() {
  const { isInstallable, isInstalled, isIOS, isDismissed, install, dismissBanner } =
    usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled || isDismissed) {
    return null;
  }

  const handleInstallAction = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setShowGuideModal(true);
      }
      return;
    }
    setShowGuideModal(true);
  };

  return (
    <>
      <div
        role="region"
        aria-label="Pemberitahuan Unduh Aplikasi PWA"
        className="flex flex-col justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/35 sm:flex-row sm:items-center sm:px-5 sm:py-4"
      >
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <Smartphone className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              Aplikasi SavingMoney Bisa Diunduh sebagai PWA
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Instal langsung ke perangkat Anda (Android, iOS, atau Desktop) untuk akses lebih
              cepat dari layar utama tanpa membuka tab browser.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
          <button
            type="button"
            onClick={handleInstallAction}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{isInstallable ? 'Unduh Aplikasi' : 'Cara Unduh PWA'}</span>
          </button>

          <button
            type="button"
            onClick={dismissBanner}
            aria-label="Tutup pemberitahuan PWA"
            className="rounded-lg p-2 text-slate-500 transition hover:bg-emerald-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-emerald-900/50 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="pwa-guide-title"
                  className="font-display text-lg font-bold text-slate-900 dark:text-white"
                >
                  Unduh SavingMoney (PWA)
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Panduan instalasi aplikasi ke layar utama perangkat Anda
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="Tutup panduan instalasi PWA"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {isIOS ? (
                <ol className="list-decimal space-y-2 pl-4">
                  <li>
                    Buka halaman ini menggunakan browser <strong>Safari</strong> di iPhone atau
                    iPad Anda.
                  </li>
                  <li>
                    Ketuk ikon <strong>Bagikan (Share)</strong> pada bilah navigasi Safari.
                  </li>
                  <li>
                    Gulir ke bawah lalu pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.
                  </li>
                </ol>
              ) : (
                <ol className="list-decimal space-y-2 pl-4">
                  <li>
                    <strong>Desktop (Chrome / Edge):</strong> Klik ikon <strong>Instal SavingMoney</strong>{' '}
                    di sisi kanan bilah alamat browser, atau buka menu <strong>⋮</strong> lalu pilih{' '}
                    <strong>Simpan dan bagikan → Instal SavingMoney</strong>.
                  </li>
                  <li>
                    <strong>Android (Chrome):</strong> Ketuk menu <strong>⋮</strong> di pojok kanan
                    atas lalu pilih <strong>Tambahkan ke layar utama / Instal aplikasi</strong>.
                  </li>
                  <li>
                    <strong>iOS (Safari):</strong> Ketuk ikon <strong>Bagikan</strong> lalu pilih{' '}
                    <strong>Tambahkan ke Layar Utama</strong>.
                  </li>
                </ol>
              )}
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const { isOnline } = usePWAInstall();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 left-4 z-40 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 shadow-md dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200 md:bottom-6"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>Mode Offline · Menampilkan cache aplikasi</span>
    </div>
  );
}
