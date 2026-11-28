import { CheckCircle2, ClipboardList, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  createOrUpdateReminder,
  deleteReminder,
  updateReminder,
} from '../api';
import {
  formatRoleLabel,
  getIsoWeekKey,
  getWeekDateRangeLabel,
  type ReminderItem,
  type Violation,
} from '../types';

interface WeeklySummaryTabProps {
  violations: Violation[];
  reminders: ReminderItem[];
  canManageReminders: boolean;
  onReminderUpserted: (item: ReminderItem) => void;
  onReminderDeleted: (id: string) => void;
}

interface WeeklyStudentSummary {
  studentId: string;
  studentName: string;
  group: number;
  count: number;
  totalPoints: number;
  categories: string[];
}

export function WeeklySummaryTab({
  violations,
  reminders,
  canManageReminders,
  onReminderUpserted,
  onReminderDeleted,
}: WeeklySummaryTabProps) {
  const currentWeek = getIsoWeekKey(new Date());
  const availableWeeks = useMemo(() => {
    const set = new Set<string>([currentWeek]);
    for (const v of violations) set.add(v.weekKey);
    for (const r of reminders) set.add(r.weekKey);
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [currentWeek, violations, reminders]);

  const [selectedWeek, setSelectedWeek] = useState<string>(currentWeek);
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const weekSummary = useMemo<WeeklyStudentSummary[]>(() => {
    const map = new Map<string, WeeklyStudentSummary>();
    for (const v of violations) {
      if (v.weekKey !== selectedWeek) continue;
      const existing = map.get(v.studentId);
      if (existing) {
        existing.count += 1;
        existing.totalPoints += v.points;
        if (!existing.categories.includes(v.category)) {
          existing.categories.push(v.category);
        }
      } else {
        map.set(v.studentId, {
          studentId: v.studentId,
          studentName: v.studentName,
          group: v.group,
          count: 1,
          totalPoints: v.points,
          categories: [v.category],
        });
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => b.totalPoints - a.totalPoints || b.count - a.count,
    );
  }, [violations, selectedWeek]);

  const weekReminders = useMemo(
    () => reminders.filter((r) => r.weekKey === selectedWeek),
    [reminders, selectedWeek],
  );

  const reminderStudentIds = useMemo(
    () => new Set(weekReminders.map((r) => r.studentId)),
    [weekReminders],
  );

  async function handleAddReminder(studentId: string) {
    setError(null);
    setBusyId(studentId);
    try {
      const res = await createOrUpdateReminder({
        studentId,
        weekKey: selectedWeek,
        note: noteInput.trim() || 'Nhắc nhở nề nếp & trực nhật bổ sung',
      });
      onReminderUpserted(res.reminder);
      setEditingStudentId(null);
      setNoteInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể ghi vào danh sách nhắc nhở.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleReminder(item: ReminderItem) {
    setError(null);
    setBusyId(item.id);
    try {
      const nextStatus = item.status === 'WAITING' ? 'DONE' : 'WAITING';
      const res = await updateReminder(item.id, { status: nextStatus });
      onReminderUpserted(res.reminder);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái nhắc nhở.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteReminder(id: string) {
    setError(null);
    setBusyId(id);
    try {
      await deleteReminder(id);
      onReminderDeleted(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xóa khỏi danh sách nhắc nhở.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white sm:text-xl">
            Tổng vi phạm tuần & Danh sách nhắc nhở
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Lớp phó lao động, Lớp phó kỉ luật, Lớp trưởng và GVCN theo dõi tổng hợp để ghi tên
            nhắc nhở cuối tuần.
          </p>
        </div>

        <select
          aria-label="Chọn tuần"
          value={selectedWeek}
          onChange={(e) => setSelectedWeek(e.target.value)}
          className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
        >
          {availableWeeks.map((wk) => (
            <option key={wk} value={wk}>
              {getWeekDateRangeLabel(wk)}
              {wk === currentWeek ? ' (Hiện tại)' : ''}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Tổng hợp vi phạm trong tuần
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sắp xếp từ điểm trừ cao nhất xuống thấp nhất
              </p>
            </div>
            <span className="font-mono text-sm font-semibold text-slate-700 tabular-nums dark:text-slate-300">
              {weekSummary.length} học sinh
            </span>
          </div>

          {weekSummary.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Tuần này chưa có học sinh nào vi phạm.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {weekSummary.map((row) => {
                const alreadyInList = reminderStudentIds.has(row.studentId);
                const isEditing = editingStudentId === row.studentId;
                return (
                  <li key={row.studentId} className="py-3.5">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <p className="text-base font-semibold text-slate-900 dark:text-white">
                          {row.studentName}{' '}
                          <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                            · Tổ {row.group}
                          </span>
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                          <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-200">
                            {row.count} lần
                          </span>{' '}
                          ·{' '}
                          <span className="font-mono font-semibold text-red-600 tabular-nums dark:text-red-400">
                            -{row.totalPoints} điểm
                          </span>{' '}
                          · {row.categories.join(', ')}
                        </p>
                      </div>

                      {canManageReminders && (
                        <button
                          type="button"
                          onClick={() => {
                            if (isEditing) {
                              setEditingStudentId(null);
                            } else {
                              setEditingStudentId(row.studentId);
                              setNoteInput('Nhắc nhở nề nếp & trực nhật bổ sung');
                            }
                          }}
                          className={`inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                            alreadyInList
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300'
                              : 'border-blue-700 bg-blue-700 text-white hover:bg-blue-800'
                          }`}
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>
                            {alreadyInList ? 'Cập nhật nhắc nhở' : 'Ghi vào nhắc nhở'}
                          </span>
                        </button>
                      )}
                    </div>

                    {isEditing && canManageReminders && (
                      <div className="mt-3 flex flex-col gap-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60 sm:flex-row">
                        <input
                          type="text"
                          value={noteInput}
                          onChange={(e) => setNoteInput(e.target.value)}
                          placeholder="Ghi chú nhắc nhở (ví dụ: Trực nhật bù thứ 6)..."
                          className="min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={busyId === row.studentId}
                            onClick={() => handleAddReminder(row.studentId)}
                            className="min-h-[44px] flex-1 rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-blue-700 dark:hover:bg-blue-600 sm:flex-initial whitespace-nowrap"
                          >
                            {busyId === row.studentId ? 'Đang lưu...' : 'Lưu tên'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingStudentId(null)}
                            className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
                          >
                            Hủy
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-blue-700 dark:text-blue-400" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Danh sách nhắc nhở tuần
              </h3>
            </div>
            <span className="font-mono text-sm font-semibold text-slate-700 tabular-nums dark:text-slate-300">
              {weekReminders.length} tên
            </span>
          </div>

          {weekReminders.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Chưa có học sinh nào trong danh sách nhắc nhở tuần này.
              </p>
              {canManageReminders && weekSummary.length > 0 && (
                <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                  Bấm &ldquo;Ghi vào nhắc nhở&rdquo; ở bảng tổng hợp bên cạnh để thêm tên.
                </p>
              )}
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {weekReminders.map((item) => (
                <li key={item.id} className="py-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {item.studentName}{' '}
                        <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                          · Tổ {item.group}
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono tabular-nums">{item.violationCount} lần</span> ·{' '}
                        <span className="font-mono text-red-600 tabular-nums dark:text-red-400">
                          -{item.totalPoints}đ
                        </span>{' '}
                        ·{' '}
                        <span
                          className={
                            item.status === 'DONE'
                              ? 'font-medium text-emerald-700 dark:text-emerald-400'
                              : 'font-medium text-amber-700 dark:text-amber-400'
                          }
                        >
                          {item.status === 'DONE' ? 'Đã hoàn thành' : 'Chờ nhắc nhở'}
                        </span>
                      </p>
                      <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">{item.note}</p>
                      <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                        Ghi bởi {item.addedByName} (
                        {formatRoleLabel(item.addedByRole, item.addedByTitle)})
                      </p>
                    </div>
                  </div>

                  {canManageReminders && (
                    <div className="mt-2.5 flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleToggleReminder(item)}
                        className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                          item.status === 'DONE'
                            ? 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{item.status === 'DONE' ? 'Đặt lại chờ' : 'Đã xong'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleDeleteReminder(item.id)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950/50 whitespace-nowrap"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Gỡ tên</span>
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
