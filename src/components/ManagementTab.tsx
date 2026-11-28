import { Check, Copy, Lock, Pencil, RefreshCw, Shield, Trash2, UserPlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  createStudent,
  deleteStudent,
  updateClassInfo,
  updateStudent,
} from '../api';
import {
  ROLE_LABELS,
  formatRoleLabel,
  getGroupNumbers,
  type ClassInfo,
  type PublicStudent,
  type RecordPermissions,
  type SessionUser,
  type StudentRole,
} from '../types';

interface ManagementTabProps {
  user: SessionUser;
  classInfo: ClassInfo;
  students: PublicStudent[];
  onClassUpdated: (info: ClassInfo) => void;
  onStudentCreated: (student: PublicStudent) => void;
  onStudentUpdated: (student: PublicStudent) => void;
  onStudentDeleted: (id: string) => void;
}

const ASSIGNABLE_ROLES: StudentRole[] = [
  'LOP_TRUONG',
  'LOP_PHO_KI_LUAT',
  'LOP_PHO_HOC_TAP',
  'LOP_PHO_LAO_DONG',
  'LOP_PHO_VAN_NGHE',
  'TO_TRUONG',
  'HOC_SINH',
];

const OFFICER_ROLES: Exclude<StudentRole, 'HOC_SINH'>[] = [
  'LOP_TRUONG',
  'LOP_PHO_KI_LUAT',
  'LOP_PHO_HOC_TAP',
  'LOP_PHO_LAO_DONG',
  'LOP_PHO_VAN_NGHE',
  'TO_TRUONG',
];

export function ManagementTab({
  user,
  classInfo,
  students,
  onClassUpdated,
  onStudentCreated,
  onStudentUpdated,
  onStudentDeleted,
}: ManagementTabProps) {
  const isTeacher = user.role === 'GVCN';
  const groupNumbers = getGroupNumbers(classInfo.groupCount);

  const [className, setClassName] = useState(classInfo.className);
  const [schoolYear, setSchoolYear] = useState(classInfo.schoolYear);
  const [teacherName, setTeacherName] = useState(classInfo.teacherName);
  const [groupCount, setGroupCount] = useState(classInfo.groupCount || 3);
  const [classJoinCode, setClassJoinCode] = useState(classInfo.classJoinCode || '7A32026');
  const [rulesNote, setRulesNote] = useState(classInfo.rulesNote);
  const [savingClass, setSavingClass] = useState(false);
  const [savingPerms, setSavingPerms] = useState(false);
  const [copiedJoinCode, setCopiedJoinCode] = useState(false);

  const [newName, setNewName] = useState('');
  const [newGroup, setNewGroup] = useState<number>(1);
  const [newRole, setNewRole] = useState<StudentRole>('HOC_SINH');
  const [newCustomTitle, setNewCustomTitle] = useState('');
  const [newCode, setNewCode] = useState('');
  const [addingStudent, setAddingStudent] = useState(false);

  const [editingTitleId, setEditingTitleId] = useState<string | null>(null);
  const [titleDraft, setTitleDraft] = useState('');

  const [filterGroup, setFilterGroup] = useState<'ALL' | number>('ALL');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filteredStudents = students.filter(
    (s) => filterGroup === 'ALL' || s.group === filterGroup,
  );

  async function handleSaveClass(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setSavingClass(true);
    try {
      const payload = isTeacher
        ? { className, schoolYear, teacherName, groupCount, classJoinCode, rulesNote }
        : { groupCount, classJoinCode, rulesNote };
      const res = await updateClassInfo(payload);
      onClassUpdated(res.classInfo);
      if (res.classInfo.classJoinCode) {
        setClassJoinCode(res.classInfo.classJoinCode);
      }
      setFeedback('Đã lưu thông tin lớp.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu thông tin lớp.');
    } finally {
      setSavingClass(false);
    }
  }

  async function handleTogglePermission(role: Exclude<StudentRole, 'HOC_SINH'>) {
    setError(null);
    setFeedback(null);
    setSavingPerms(true);
    try {
      const nextPerms: RecordPermissions = {
        ...classInfo.recordPermissions,
        [role]: !classInfo.recordPermissions[role],
        HOC_SINH: false,
      };
      const res = await updateClassInfo({ recordPermissions: nextPerms });
      onClassUpdated(res.classInfo);
      setFeedback(`Đã cập nhật quyền ghi vi phạm cho ${ROLE_LABELS[role]}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật quyền.');
    } finally {
      setSavingPerms(false);
    }
  }

  async function handleAddStudent(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    if (!newName.trim()) {
      setError('Vui lòng nhập họ và tên học sinh.');
      return;
    }
    setAddingStudent(true);
    try {
      const res = await createStudent({
        name: newName.trim(),
        group: Math.min(newGroup, classInfo.groupCount),
        role: newRole,
        customTitle: newCustomTitle.trim() || undefined,
        studentCode: newCode.trim() || undefined,
      });
      onStudentCreated(res.student);
      setNewName('');
      setNewCode('');
      setNewCustomTitle('');
      setNewRole('HOC_SINH');
      setFeedback(
        `Đã thêm ${res.student.name} với mã học sinh ${res.student.studentCode}.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể thêm học sinh.');
    } finally {
      setAddingStudent(false);
    }
  }

  async function handleRoleChange(student: PublicStudent, role: StudentRole) {
    setError(null);
    setBusyId(student.id);
    try {
      const res = await updateStudent(student.id, { role });
      onStudentUpdated(res.student);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật chức vụ.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveCustomTitle(student: PublicStudent) {
    setError(null);
    setBusyId(student.id);
    try {
      const res = await updateStudent(student.id, { customTitle: titleDraft.trim() });
      onStudentUpdated(res.student);
      setEditingTitleId(null);
      setTitleDraft('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu tên chức vụ.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleGroupChange(student: PublicStudent, group: number) {
    setError(null);
    setBusyId(student.id);
    try {
      const res = await updateStudent(student.id, { group });
      onStudentUpdated(res.student);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể đổi tổ.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleRegenerateCode(student: PublicStudent) {
    setError(null);
    setBusyId(student.id);
    try {
      const res = await updateStudent(student.id, { regenerateCode: true });
      onStudentUpdated(res.student);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo mã mới.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteStudent(student: PublicStudent) {
    setError(null);
    setBusyId(student.id);
    try {
      await deleteStudent(student.id);
      onStudentDeleted(student.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xóa học sinh.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleCopyCode(student: PublicStudent) {
    if (!student.studentCode) return;
    try {
      await navigator.clipboard.writeText(student.studentCode);
      setCopiedId(student.id);
      setTimeout(() => setCopiedId((prev) => (prev === student.id ? null : prev)), 1800);
    } catch {
      setFeedback(`Mã của ${student.name}: ${student.studentCode}`);
    }
  }

  async function handleCopyJoinCode() {
    const code = classInfo.classJoinCode || classJoinCode;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedJoinCode(true);
      setTimeout(() => setCopiedJoinCode(false), 1800);
    } catch {
      setFeedback(`Mã tham gia lớp: ${code}`);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-blue-700">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white sm:text-xl">
                {isTeacher ? 'Khu vực riêng Giáo viên chủ nhiệm' : 'Khu vực Quản lý — Lớp trưởng'}
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Thêm học sinh, cấp mã đăng nhập, tự ghi tên chức vụ và chỉnh quyền ghi vi phạm cho
                từng vai trò.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 dark:border-slate-700 dark:bg-slate-800/70">
            <div className="text-xs">
              <span className="text-slate-500 dark:text-slate-400">Mã tham gia lớp:</span>{' '}
              <span className="font-mono text-sm font-bold text-blue-700 dark:text-blue-400">
                {classInfo.classJoinCode || classJoinCode}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyJoinCode}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {copiedJoinCode ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Đã chép</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Chép mã lớp</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300">
          {feedback}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-6">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <UserPlus className="h-4 w-4 text-blue-700 dark:text-blue-400" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Thêm học sinh & Phân công chức vụ
            </h3>
          </div>

          <form onSubmit={handleAddStudent} className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="add-name"
                className="block text-sm font-medium text-slate-800 dark:text-slate-200"
              >
                Họ và tên học sinh
              </label>
              <input
                id="add-name"
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Ví dụ: Nguyễn Văn An"
                className="mt-1.5 min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="add-group"
                  className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                >
                  Tổ
                </label>
                <select
                  id="add-group"
                  value={newGroup}
                  onChange={(e) => setNewGroup(Number(e.target.value))}
                  className="mt-1.5 min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {groupNumbers.map((g) => (
                    <option key={g} value={g}>
                      Tổ {g}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="add-role"
                  className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                >
                  Nhóm quyền
                </label>
                <select
                  id="add-role"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as StudentRole)}
                  className="mt-1.5 min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {ASSIGNABLE_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="add-custom-title"
                className="block text-sm font-medium text-slate-800 dark:text-slate-200"
              >
                Chức vụ tự ghi (tùy chọn)
              </label>
              <input
                id="add-custom-title"
                type="text"
                maxLength={40}
                value={newCustomTitle}
                onChange={(e) => setNewCustomTitle(e.target.value)}
                placeholder="Ví dụ: Sao đỏ, Cờ đỏ, Tổ phó..."
                className="mt-1.5 min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="add-code"
                className="block text-sm font-medium text-slate-800 dark:text-slate-200"
              >
                Mã học sinh (tùy chọn — bỏ trống để tự tạo)
              </label>
              <input
                id="add-code"
                type="text"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                placeholder="Ví dụ: 7A310"
                className="mt-1.5 min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm uppercase text-slate-900 placeholder:font-sans placeholder:normal-case focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={addingStudent}
              className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
            >
              {addingStudent ? 'Đang thêm...' : 'Thêm vào lớp & Cấp mã'}
            </button>
          </form>
        </section>

        <section className="space-y-6 lg:col-span-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="border-b border-slate-100 pb-3 text-base font-semibold text-slate-900 dark:border-slate-800 dark:text-white">
              Quyền ghi vi phạm theo chức vụ
            </h3>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Học sinh thường bị khóa quyền ghi vi phạm. Bạn có thể bật hoặc tắt quyền ghi cho từng
              chức vụ ban cán sự bên dưới.
            </p>

            <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {OFFICER_ROLES.map((r) => {
                const enabled = Boolean(classInfo.recordPermissions?.[r]);
                return (
                  <li key={r} className="flex items-center justify-between py-2.5">
                    <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                      {ROLE_LABELS[r]}
                    </span>
                    <button
                      type="button"
                      disabled={savingPerms}
                      onClick={() => handleTogglePermission(r)}
                      className={`min-h-[38px] rounded-xl border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                        enabled
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {enabled ? 'Được ghi vi phạm' : 'Chỉ xem'}
                    </button>
                  </li>
                );
              })}

              <li className="flex items-center justify-between py-2.5">
                <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
                  Học sinh
                </span>
                <span className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <Lock className="h-3.5 w-3.5" />
                  <span>Không được vào ghi vi phạm</span>
                </span>
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="border-b border-slate-100 pb-3 text-base font-semibold text-slate-900 dark:border-slate-800 dark:text-white">
              Thông tin lớp, Số tổ & Mã tham gia lớp
            </h3>

            <form onSubmit={handleSaveClass} className="mt-4 space-y-4">
              {isTeacher && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="cls-name"
                      className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                    >
                      Tên lớp
                    </label>
                    <input
                      id="cls-name"
                      type="text"
                      value={className}
                      onChange={(e) => setClassName(e.target.value)}
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="cls-year"
                      className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                    >
                      Năm học
                    </label>
                    <input
                      id="cls-year"
                      type="text"
                      value={schoolYear}
                      onChange={(e) => setSchoolYear(e.target.value)}
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="cls-teacher"
                      className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                    >
                      Tên giáo viên chủ nhiệm
                    </label>
                    <input
                      id="cls-teacher"
                      type="text"
                      value={teacherName}
                      onChange={(e) => setTeacherName(e.target.value)}
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="cls-groups"
                    className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                  >
                    Số tổ trong lớp
                  </label>
                  <select
                    id="cls-groups"
                    value={groupCount}
                    onChange={(e) => setGroupCount(Number(e.target.value))}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    {[2, 3, 4, 5, 6].map((cnt) => (
                      <option key={cnt} value={cnt}>
                        {cnt} tổ (Tổ 1 – Tổ {cnt})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="cls-join-code"
                    className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                  >
                    Mã tham gia lớp (đăng ký mới)
                  </label>
                  <input
                    id="cls-join-code"
                    type="text"
                    value={classJoinCode}
                    onChange={(e) => setClassJoinCode(e.target.value.toUpperCase())}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm uppercase text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="cls-rules"
                  className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                >
                  Nội quy & Ghi chú nề nếp
                </label>
                <textarea
                  id="cls-rules"
                  rows={2}
                  value={rulesNote}
                  onChange={(e) => setRulesNote(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <button
                type="submit"
                disabled={savingClass}
                className="flex min-h-[46px] w-full items-center justify-center rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 dark:bg-blue-700 dark:hover:bg-blue-600"
              >
                {savingClass ? 'Đang lưu...' : 'Lưu thông tin lớp'}
              </button>
            </form>
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Danh sách học sinh & Mã đăng nhập ({filteredStudents.length})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Chọn nhóm quyền, bấm &ldquo;Tự ghi chức vụ&rdquo; để ghi tên chức vụ riêng cho từng bạn.
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            {(['ALL', ...groupNumbers] as const).map((g) => (
              <button
                key={String(g)}
                type="button"
                onClick={() => setFilterGroup(g)}
                className={`min-h-[38px] rounded-lg px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  filterGroup === g
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {g === 'ALL' ? 'Cả lớp' : `Tổ ${g}`}
              </button>
            ))}
          </div>
        </div>

        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {filteredStudents.map((student) => {
            const isEditingTitle = editingTitleId === student.id;
            return (
              <li key={student.id} className="py-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <p className="text-base font-semibold text-slate-900 dark:text-white">
                        {student.name}
                      </p>
                      <span className="text-xs font-medium text-blue-700 dark:text-blue-400">
                        {formatRoleLabel(student.role, student.customTitle)}
                      </span>
                      {student.username && (
                        <span className="text-xs text-slate-400 dark:text-slate-500">
                          · @{student.username}
                        </span>
                      )}
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>Mã học sinh:</span>
                      <span className="font-mono text-sm font-semibold text-blue-700 tabular-nums dark:text-blue-400">
                        {student.studentCode || '—'}
                      </span>
                      {student.studentCode && (
                        <button
                          type="button"
                          onClick={() => handleCopyCode(student)}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                        >
                          {copiedId === student.id ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                              <span>Đã chép</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>Sao chép</span>
                            </>
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId === student.id}
                        onClick={() => handleRegenerateCode(student)}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>Đổi mã</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Tổ của ${student.name}`}
                      disabled={busyId === student.id}
                      value={student.group}
                      onChange={(e) => handleGroupChange(student, Number(e.target.value))}
                      className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                    >
                      {groupNumbers.map((g) => (
                        <option key={g} value={g}>
                          Tổ {g}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label={`Chức vụ của ${student.name}`}
                      disabled={busyId === student.id}
                      value={student.role}
                      onChange={(e) => handleRoleChange(student, e.target.value as StudentRole)}
                      className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                    >
                      {ASSIGNABLE_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {ROLE_LABELS[r]}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => {
                        if (isEditingTitle) {
                          setEditingTitleId(null);
                        } else {
                          setEditingTitleId(student.id);
                          setTitleDraft(student.customTitle || '');
                        }
                      }}
                      className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Tự ghi chức vụ</span>
                    </button>

                    {student.id !== user.id && (
                      <button
                        type="button"
                        disabled={busyId === student.id}
                        onClick={() => handleDeleteStudent(student)}
                        className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-red-200 bg-white text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950/50"
                        aria-label={`Xóa ${student.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                {isEditingTitle && (
                  <div className="mt-3 flex flex-col gap-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60 sm:flex-row">
                    <input
                      type="text"
                      maxLength={40}
                      value={titleDraft}
                      onChange={(e) => setTitleDraft(e.target.value)}
                      placeholder="Nhập tên chức vụ tự ghi (để trống để dùng mặc định)..."
                      className="min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busyId === student.id}
                        onClick={() => handleSaveCustomTitle(student)}
                        className="min-h-[44px] flex-1 rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-blue-700 dark:hover:bg-blue-600 sm:flex-initial whitespace-nowrap"
                      >
                        Lưu chức vụ
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingTitleId(null)}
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
      </section>
    </div>
  );
}
