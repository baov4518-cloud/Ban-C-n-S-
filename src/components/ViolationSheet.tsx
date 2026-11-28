import { Camera, ImagePlus, Trash2, X } from 'lucide-react';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { compressAndUploadPhoto, createViolation } from '../api';
import {
  VIOLATION_CATEGORIES,
  type PublicStudent,
  type Violation,
} from '../types';

interface ViolationSheetProps {
  open: boolean;
  groupCount: number;
  students: PublicStudent[];
  defaultGroup?: number | null;
  onClose: () => void;
  onCreated: (violation: Violation) => void;
}

export function ViolationSheet({
  open,
  groupCount,
  students,
  defaultGroup,
  onClose,
  onCreated,
}: ViolationSheetProps) {
  const [groupFilter, setGroupFilter] = useState<number | 'all'>(defaultGroup ?? 'all');
  const [studentId, setStudentId] = useState('');
  const [category, setCategory] = useState<string>(VIOLATION_CATEGORIES[0]);
  const [points, setPoints] = useState<number>(2);
  const [description, setDescription] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const groupNumbers = Array.from({ length: Math.max(1, groupCount) }, (_, i) => i + 1);
  const filteredStudents =
    groupFilter === 'all' ? students : students.filter((s) => s.group === groupFilter);

  async function handlePhotoChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const url = await compressAndUploadPhoto(file);
      setPhotoUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tải ảnh thất bại.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const chosenId = studentId || filteredStudents[0]?.id || '';
    if (!chosenId) {
      setError('Vui lòng chọn học sinh.');
      return;
    }
    setSubmitting(true);
    try {
      const { violation } = await createViolation({
        studentId: chosenId,
        category,
        description: description.trim() || category,
        points,
        photoUrl,
      });
      onCreated(violation);
      setStudentId('');
      setDescription('');
      setPhotoUrl(null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu vi phạm.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 pb-8 text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 sm:max-w-lg sm:rounded-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200 dark:bg-slate-700 sm:hidden" />

        <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Ghi nhận vi phạm mới
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            aria-label="Đóng"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
              {error}
            </div>
          )}

          <div>
            <span className="block text-sm font-medium text-slate-800 dark:text-slate-200">
              Lọc nhanh theo tổ
            </span>
            <div className="mt-2 flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              {(['all', ...groupNumbers] as const).map((g) => (
                <button
                  key={String(g)}
                  type="button"
                  onClick={() => {
                    setGroupFilter(g);
                    setStudentId('');
                  }}
                  className={`min-h-[40px] flex-1 rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    groupFilter === g
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {g === 'all' ? 'Tất cả' : `Tổ ${g}`}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="vio-student"
              className="block text-sm font-medium text-slate-800 dark:text-slate-200"
            >
              Học sinh vi phạm
            </label>
            <select
              id="vio-student"
              value={studentId || filteredStudents[0]?.id || ''}
              onChange={(e) => setStudentId(e.target.value)}
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              {filteredStudents.length === 0 ? (
                <option value="">Không có học sinh trong tổ này</option>
              ) : (
                filteredStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} (Tổ {s.group})
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <span className="block text-sm font-medium text-slate-800 dark:text-slate-200">
              Lỗi vi phạm
            </span>
            <div className="mt-2 flex flex-wrap gap-2">
              {VIOLATION_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`min-h-[40px] rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    category === cat
                      ? 'border-blue-700 bg-blue-700 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-sm font-medium text-slate-800 dark:text-slate-200">
              Điểm trừ nề nếp
            </span>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {[1, 2, 3, 5].map((pt) => (
                <button
                  key={pt}
                  type="button"
                  onClick={() => setPoints(pt)}
                  className={`min-h-[44px] rounded-xl border font-mono text-sm font-semibold tabular-nums transition-colors ${
                    points === pt
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-blue-600 dark:bg-blue-700'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  -{pt} điểm
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="vio-desc"
              className="block text-sm font-medium text-slate-800 dark:text-slate-200"
            >
              Ghi chú chi tiết
            </label>
            <textarea
              id="vio-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ví dụ: Đi muộn 10 phút tiết 1, chưa trực nhật dãy 2..."
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500"
            />
          </div>

          <div>
            <span className="block text-sm font-medium text-slate-800 dark:text-slate-200">
              Ảnh minh chứng (tùy chọn)
            </span>
            {photoUrl ? (
              <div className="relative mt-2 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800">
                <img
                  src={photoUrl}
                  alt="Ảnh minh chứng vi phạm"
                  referrerPolicy="no-referrer"
                  className="max-h-48 w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setPhotoUrl(null)}
                  className="absolute right-2 top-2 inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-slate-900/80 text-white hover:bg-slate-900"
                  aria-label="Xóa ảnh"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <label className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700">
                  <Camera className="h-4 w-4" />
                  <span>{uploading ? 'Đang tải...' : 'Chụp ảnh'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handlePhotoChange}
                    disabled={uploading}
                    className="hidden"
                  />
                </label>
                <label className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700">
                  <ImagePlus className="h-4 w-4" />
                  <span>{uploading ? 'Đang tải...' : 'Chọn từ máy'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoChange}
                    disabled={uploading}
                    className="hidden"
                  />
                </label>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting || uploading}
            className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-blue-700 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
          >
            {submitting ? 'Đang lưu...' : 'Xác nhận ghi vi phạm'}
          </button>
        </form>
      </div>
    </div>
  );
}
