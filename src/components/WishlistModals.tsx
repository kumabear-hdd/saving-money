import React, { useEffect, useState } from 'react';
import { X, Upload, Image as ImageIcon, CheckCircle2, Trash2 } from 'lucide-react';
import {
  formatIDR,
  formatPercent,
  getGoalProgress,
  parseNumericInput,
  PRESET_WISHLIST_IMAGES,
  Transaction,
  TRANSACTION_CATEGORY_LABELS,
  WishlistItem,
} from '../lib/finance';
import { api } from '../lib/api';

interface WishlistFormModalProps {
  isOpen: boolean;
  editingGoal: WishlistItem | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSave: (params: {
    goalId?: string;
    name: string;
    targetPrice: number;
    imageUrl?: string | null;
  }) => Promise<void>;
}

const PRESET_GALLERY = [
  { label: 'Sepatu', url: PRESET_WISHLIST_IMAGES.shoes },
  { label: 'Headphone', url: PRESET_WISHLIST_IMAGES.headphones },
  { label: 'Laptop', url: PRESET_WISHLIST_IMAGES.laptop },
];

const MAX_INLINE_COMPRESS_THRESHOLD = 350 * 1024;

async function optimizeImageDataUrl(dataUrl: string): Promise<string> {
  if (dataUrl.length <= MAX_INLINE_COMPRESS_THRESHOLD || typeof document === 'undefined') {
    return dataUrl;
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 960;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const compressed = canvas.toDataURL('image/jpeg', 0.82);
      resolve(compressed.length < dataUrl.length ? compressed : dataUrl);
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export function WishlistFormModal({
  isOpen,
  editingGoal,
  isSubmitting,
  onClose,
  onSave,
}: WishlistFormModalProps) {
  const [name, setName] = useState('');
  const [rawPrice, setRawPrice] = useState('');
  const [imageUrl, setImageUrl] = useState<string>('');
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingGoal) {
      setName(editingGoal.name);
      setRawPrice(String(editingGoal.targetPrice));
      setImageUrl(editingGoal.imageUrl || '');
    } else {
      setName('');
      setRawPrice('');
      setImageUrl('');
    }
    setError(null);
  }, [isOpen, editingGoal]);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.target;
    const file = inputEl.files?.[0];
    if (!file) return;
    setError(null);

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Format gambar harus JPEG, PNG, atau WebP.');
      inputEl.value = '';
      return;
    }
    if (file.size > 2.5 * 1024 * 1024) {
      setError('Ukuran gambar maksimal adalah 2,5 MB.');
      inputEl.value = '';
      return;
    }

    setIsUploading(true);
    try {
      const rawDataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
        reader.readAsDataURL(file);
      });
      const optimizedDataUrl = await optimizeImageDataUrl(rawDataUrl);
      const res = await api.uploadImage(optimizedDataUrl);
      setImageUrl(res.imageUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunggah gambar.');
    } finally {
      inputEl.value = '';
      setIsUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedPrice = parseNumericInput(rawPrice);
    if (!name.trim() || name.trim().length < 2) {
      setError('Nama barang minimal 2 karakter.');
      return;
    }
    if (Number.isNaN(parsedPrice) || parsedPrice <= 0) {
      setError('Harga target harus lebih dari Rp0.');
      return;
    }
    if (editingGoal && parsedPrice < editingGoal.savedAmount) {
      setError(
        `Harga target minimal ${formatIDR(editingGoal.savedAmount)} sesuai tabungan yang sudah terkumpul.`
      );
      return;
    }

    try {
      await onSave({
        goalId: editingGoal?.id,
        name: name.trim(),
        targetPrice: parsedPrice,
        imageUrl: imageUrl.trim() ? imageUrl.trim() : null,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan target barang.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wishlist-form-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <h2
            id="wishlist-form-title"
            className="font-display text-lg font-bold text-slate-900 dark:text-white"
          >
            {editingGoal ? 'Edit Target Wishlist' : 'Tambah Barang Impian'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form wishlist"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div>
            <label
              htmlFor="goal-name"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Nama Barang
            </label>
            <input
              id="goal-name"
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Sepatu Lari atau Laptop Kerja"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="goal-price"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Harga Target (IDR)
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 font-mono text-sm font-semibold text-slate-500 dark:text-slate-400">
                Rp
              </span>
              <input
                id="goal-price"
                type="text"
                inputMode="numeric"
                required
                value={rawPrice}
                onChange={(e) => setRawPrice(e.target.value.replace(/[^\d]/g, ''))}
                placeholder="300000"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 font-mono text-base font-semibold tabular-nums text-slate-900 outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            {editingGoal && (
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Tabungan terkumpul saat ini:{' '}
                <span className="font-mono font-semibold tabular-nums">
                  {formatIDR(editingGoal.savedAmount)}
                </span>
                . Sisa target akan dihitung ulang otomatis tanpa mengubah riwayat transaksi.
              </p>
            )}
          </div>

          <div>
            <span className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Foto Barang (Opsional)
            </span>
            <div className="mt-2 flex items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700">
                <Upload className="h-4 w-4" />
                <span>{isUploading ? 'Mengunggah...' : 'Unggah Foto'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  disabled={isUploading}
                  className="sr-only"
                />
              </label>

              {imageUrl && (
                <button
                  type="button"
                  onClick={() => setImageUrl('')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:underline dark:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Hapus foto
                </button>
              )}
            </div>

            <div className="mt-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Atau pilih ilustrasi produk cepat:
              </p>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {PRESET_GALLERY.map((item) => (
                  <button
                    key={item.url}
                    type="button"
                    onClick={() => setImageUrl(item.url)}
                    className={`overflow-hidden rounded-xl border text-left transition ${
                      imageUrl === item.url
                        ? 'border-emerald-600 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 hover:border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    <img
                      src={item.url}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="aspect-4/3 w-full object-cover"
                    />
                    <span className="block px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300">
                      {item.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {imageUrl && (
              <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
                <img
                  src={imageUrl}
                  alt="Pratinjau foto barang"
                  referrerPolicy="no-referrer"
                  className="aspect-4/3 w-full object-cover"
                />
              </div>
            )}
          </div>

          {error && (
            <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isUploading}
              className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {isSubmitting ? 'Menyimpan...' : editingGoal ? 'Simpan Perubahan' : 'Tambah Target'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface GoalDetailModalProps {
  goal: WishlistItem | null;
  transactions: Transaction[];
  onClose: () => void;
  onDepositClick: (goalId: string) => void;
  onPurchaseClick: (goalId: string) => void;
}

export function GoalDetailModal({
  goal,
  transactions,
  onClose,
  onDepositClick,
  onPurchaseClick,
}: GoalDetailModalProps) {
  if (!goal) return null;

  const progress = getGoalProgress(goal);
  const relatedTx = transactions.filter((t) => t.goalId === goal.id);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="goal-detail-title"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Detail Progress Tabungan · {progress.statusLabel}
            </p>
            <h2
              id="goal-detail-title"
              className="font-display text-lg font-bold text-slate-900 dark:text-white"
            >
              {goal.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Tutup detail ${goal.name}`}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6 p-6">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-800">
            {goal.imageUrl ? (
              <img
                src={goal.imageUrl}
                alt={goal.name}
                referrerPolicy="no-referrer"
                className="aspect-4/3 w-full object-cover"
              />
            ) : (
              <div className="flex aspect-4/3 w-full flex-col items-center justify-center gap-2 bg-linear-to-br from-slate-100 to-slate-200 text-slate-500 dark:from-slate-800 dark:to-slate-900 dark:text-slate-400">
                <ImageIcon className="h-8 w-8" />
                <span className="text-xs font-medium">{goal.name}</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-4 border-y border-slate-200 py-4 dark:border-slate-800">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Harga Target</p>
              <p className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                {formatIDR(goal.targetPrice)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Terkumpul</p>
              <p className="mt-1 font-mono text-sm font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {formatIDR(goal.savedAmount)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Sisa Target</p>
              <p className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                {formatIDR(progress.remaining)}
              </p>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-slate-600 dark:text-slate-400">Progress Tabungan</span>
              <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                {formatPercent(progress.progress)}
              </span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all duration-300 dark:bg-emerald-500"
                style={{ width: `${progress.progress}%` }}
              />
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Riwayat Transaksi Target ({relatedTx.length})
            </h3>
            {relatedTx.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Belum ada setoran atau penarikan untuk target ini.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {relatedTx.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {TRANSACTION_CATEGORY_LABELS[tx.category]} ·{' '}
                        <span className="font-normal text-slate-500 dark:text-slate-400">
                          {new Date(tx.date).toLocaleDateString('id-ID', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </p>
                      <p className="truncate text-slate-500 dark:text-slate-400">
                        {tx.description}
                      </p>
                    </div>
                    <span
                      className={`font-mono font-semibold tabular-nums whitespace-nowrap shrink-0 ${
                        tx.category === 'withdrawal'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {tx.category === 'withdrawal' ? '-' : '+'}
                      {formatIDR(tx.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {goal.status === 'active' && (
            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              {progress.isAchieved ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onPurchaseClick(goal.id);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 whitespace-nowrap shrink-0"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Tandai Sudah Dibeli
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onDepositClick(goal.id);
                  }}
                  className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 whitespace-nowrap shrink-0"
                >
                  Setor ke Target Ini
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
