import { Check, Plus, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { deleteViolation, updateViolation } from '../api';
import { formatRoleLabel, getGroupNumbers, type SessionUser, type Violation } from '../types';

interface ViolationsTabProps {
  user: SessionUser;
  groupCount: number;
  violations: Violation[];
  canRecord: boolean;
  isManager: boolean;
  onOpenNewViolation: () => void;
  onPreviewPhoto: (src: string, caption: string) => void;
  onUpdated: (v: Violation) => void;
  onDeleted: (id: string) => void;
}

export function ViolationsTab({
  user,
  groupCount,
  violations,
  canRecord,
  isManager,
  onOpenNewViolation,
  onPreviewPhoto,
  onUpdated,
  onDeleted,
}: ViolationsTabProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'RESOLVED'>('ALL');
  const [groupFilter, setGroupFilter] = useState<'ALL' | number>('ALL');
  const [onlyMine, setOnlyMine] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filtered = violations.filter((v) => {
    if (onlyMine && v.studentId !== user.id) return false;
    if (statusFilter !== 'ALL' && v.status !== statusFilter) return false;
    if (groupFilter !== 'ALL' && v.group !== groupFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const match =
        v.studentName.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  });

  async function handleToggleStatus(v: Violation) {
    setError(null);
    setBusyId(v.id);
    try {
      const nextStatus = v.status === 'PENDING' ? 'RESOLVED' : 'PENDING';
      const res = await updateViolation(v.id, { status: nextStatus });
      onUpdated(res.violation);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(v: Violation) {
    setError(null);
    setBusyId(v.id);
    try {
      await deleteViolation(v.id);
      onDeleted(v.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xóa mục vi phạm.');
    } finally {
      setBusyId(null);
    }
  }

  function formatTime(iso: string): string {
    const d = new Date(iso);
    return d.toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white sm:text-xl">
            Sổ theo dõi vi phạm
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Cập nhật trực tiếp theo thời gian thực ·{' '}
            <span className="tabular-nums">{filtered.length}</span> mục
          </p>
        </div>

        {canRecord && (
          <button
            type="button"
            onClick={onOpenNewViolation}
            className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Ghi vi phạm</span>
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm tên học sinh, lỗi vi phạm..."
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-slate-950"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            {(
              [
                { id: 'ALL', label: 'Tất cả' },
                { id: 'PENDING', label: 'Chờ xử lý' },
                { id: 'RESOLVED', label: 'Đã xử lý' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                  statusFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            {(['ALL', ...getGroupNumbers(groupCount)] as const).map((g) => (
              <button
                key={String(g)}
                type="button"
                onClick={() => setGroupFilter(g)}
                className={`min-h-[38px] rounded-lg px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  groupFilter === g
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {g === 'ALL' ? 'Cả lớp' : `Tổ ${g}`}
              </button>
            ))}
          </div>

          {user.role !== 'GVCN' && (
            <button
              type="button"
              onClick={() => setOnlyMine((prev) => !prev)}
              className={`min-h-[40px] rounded-xl border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                onlyMine
                  ? 'border-blue-700 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300'
                  : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              Vi phạm của tôi
            </button>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {filtered.length === 0 ? (
          <div className="px-4 py-12 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Không có vi phạm phù hợp bộ lọc.
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Thử đổi bộ lọc tổ hoặc từ khóa tìm kiếm.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((v) => {
              const canEditThis =
                isManager ||
                user.role === 'LOP_PHO_KI_LUAT' ||
                (canRecord && v.reportedById === user.id);
              return (
                <li key={v.id} className="p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                          {v.studentName}
                        </h3>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          Tổ {v.group}
                        </span>
                        <span
                          className="text-xs text-slate-300 dark:text-slate-700"
                          aria-hidden="true"
                        >
                          ·
                        </span>
                        <span className="font-mono text-xs font-semibold text-red-600 tabular-nums dark:text-red-400">
                          -{v.points} điểm
                        </span>
                      </div>

                      <p className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-200">
                        {v.category}
                      </p>
                      {v.description && v.description !== v.category && (
                        <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
                          {v.description}
                        </p>
                      )}

                      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                        {formatTime(v.occurredAt)} · Ghi bởi {v.reportedByName} (
                        {formatRoleLabel(v.reportedByRole, v.reportedByTitle)}) ·{' '}
                        <span
                          className={
                            v.status === 'RESOLVED'
                              ? 'font-medium text-emerald-700 dark:text-emerald-400'
                              : 'font-medium text-amber-700 dark:text-amber-400'
                          }
                        >
                          {v.status === 'RESOLVED' ? 'Đã xử lý' : 'Chờ xử lý'}
                        </span>
                      </p>
                    </div>

                    {v.photoUrl && (
                      <button
                        type="button"
                        onClick={() => onPreviewPhoto(v.photoUrl!, `${v.studentName} · ${v.category}`)}
                        className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800"
                      >
                        <img
                          src={v.photoUrl}
                          alt={`Ảnh minh chứng ${v.studentName}`}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      </button>
                    )}
                  </div>

                  {canEditThis && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                      <button
                        type="button"
                        disabled={busyId === v.id}
                        onClick={() => handleToggleStatus(v)}
                        className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                          v.status === 'RESOLVED'
                            ? 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-900/50'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>
                          {v.status === 'RESOLVED' ? 'Mở lại chờ xử lý' : 'Đánh dấu đã nhắc'}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={busyId === v.id}
                        onClick={() => handleDelete(v)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 dark:border-red-900/60 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950/50 whitespace-nowrap"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Xóa</span>
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
