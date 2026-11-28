import { AlertCircle, CheckCircle2, Clock, Plus, Users } from 'lucide-react';
import {
  formatRoleLabel,
  getIsoWeekKey,
  getWeekDateRangeLabel,
  type ClassInfo,
  type PublicStudent,
  type ReminderItem,
  type SessionUser,
  type Violation,
} from '../types';

interface OverviewTabProps {
  user: SessionUser;
  classInfo: ClassInfo;
  students: PublicStudent[];
  violations: Violation[];
  reminders: ReminderItem[];
  canRecord: boolean;
  onOpenNewViolation: () => void;
  onNavigate: (tab: 'violations' | 'weekly' | 'chat' | 'manage') => void;
  onPreviewPhoto: (src: string, caption: string) => void;
}

export function OverviewTab({
  user,
  classInfo,
  students,
  violations,
  reminders,
  canRecord,
  onOpenNewViolation,
  onNavigate,
  onPreviewPhoto,
}: OverviewTabProps) {
  const currentWeek = getIsoWeekKey(new Date());
  const weekViolations = violations.filter((v) => v.weekKey === currentWeek);
  const weekPoints = weekViolations.reduce((sum, v) => sum + v.points, 0);
  const pendingReminders = reminders.filter(
    (r) => r.weekKey === currentWeek && r.status === 'WAITING',
  ).length;
  const officers = students.filter((s) => s.role !== 'HOC_SINH');
  const recentViolations = violations.slice(0, 5);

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
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {getWeekDateRangeLabel(currentWeek)} · {classInfo.teacherName}
          </p>
          <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">
            Xin chào, {user.name}
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Vai trò:{' '}
            <span className="font-semibold text-slate-900 dark:text-white">
              {formatRoleLabel(user.role, user.customTitle)}
            </span>
            {user.group ? ` · Tổ ${user.group}` : ''}
          </p>
        </div>

        {canRecord && (
          <button
            type="button"
            onClick={onOpenNewViolation}
            className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Ghi vi phạm ngay</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Vi phạm tuần này</span>
            <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-white sm:text-3xl">
            {weekViolations.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Lượt ghi nhận</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Tổng điểm trừ</span>
            <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-white sm:text-3xl">
            -{weekPoints}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Trong tuần hiện tại</p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('weekly')}
          className="rounded-2xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700 sm:p-5"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Danh sách nhắc nhở</span>
            <CheckCircle2 className="h-4 w-4 text-blue-700 dark:text-blue-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-white sm:text-3xl">
            {pendingReminders}
          </p>
          <p className="mt-1 text-xs text-blue-700 dark:text-blue-400">Chờ hoàn thành</p>
        </button>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Sĩ số lớp</span>
            <Users className="h-4 w-4 text-slate-600 dark:text-slate-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-white sm:text-3xl">
            {students.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {officers.length} ban cán sự
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Cập nhật vi phạm gần đây
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('violations')}
              className="min-h-[36px] text-sm font-medium text-blue-700 hover:underline dark:text-blue-400 whitespace-nowrap"
            >
              Xem tất cả
            </button>
          </div>

          {recentViolations.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Chưa có vi phạm nào được ghi nhận.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentViolations.map((v) => (
                <li key={v.id} className="flex items-start justify-between gap-3 py-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {v.studentName}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Tổ {v.group} · {v.category} ·{' '}
                      <span className="font-mono font-semibold text-red-600 tabular-nums dark:text-red-400">
                        -{v.points}đ
                      </span>{' '}
                      · {formatTime(v.occurredAt)}
                    </p>
                    {v.description && v.description !== v.category && (
                      <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
                        {v.description}
                      </p>
                    )}
                    <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                      Ghi bởi {v.reportedByName} (
                      {formatRoleLabel(v.reportedByRole, v.reportedByTitle)}) ·{' '}
                      <span
                        className={
                          v.status === 'RESOLVED'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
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
                      className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800"
                    >
                      <img
                        src={v.photoUrl}
                        alt={`Minh chứng ${v.studentName}`}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="space-y-6 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Nội quy & Lưu ý lớp
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {classInfo.rulesNote || 'Chưa có ghi chú nội quy.'}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="border-b border-slate-100 pb-3 text-base font-semibold text-slate-900 dark:border-slate-800 dark:text-white">
              Ban cán sự lớp phụ trách
            </h3>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              <li className="flex items-center justify-between py-2.5 text-sm">
                <span className="font-medium text-slate-900 dark:text-white">
                  {classInfo.teacherName}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Giáo viên chủ nhiệm
                </span>
              </li>
              {officers.map((o) => (
                <li key={o.id} className="flex items-center justify-between py-2.5 text-sm">
                  <span className="font-medium text-slate-900 dark:text-white">{o.name}</span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {formatRoleLabel(o.role, o.customTitle)} · Tổ {o.group}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
