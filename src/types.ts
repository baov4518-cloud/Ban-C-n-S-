export type Role =
  | 'GVCN'
  | 'LOP_TRUONG'
  | 'LOP_PHO_KI_LUAT'
  | 'LOP_PHO_HOC_TAP'
  | 'LOP_PHO_LAO_DONG'
  | 'LOP_PHO_VAN_NGHE'
  | 'TO_TRUONG'
  | 'HOC_SINH';

export type StudentRole = Exclude<Role, 'GVCN'>;

export type RecordPermissions = Record<StudentRole, boolean>;

export type ThemeMode = 'light' | 'dark' | 'system';

export interface ClassInfo {
  className: string;
  schoolYear: string;
  teacherName: string;
  groupCount: number;
  classJoinCode?: string;
  rulesNote: string;
  recordPermissions: RecordPermissions;
}

export interface Student {
  id: string;
  name: string;
  studentCode: string;
  username?: string;
  passwordHash?: string;
  group: number;
  role: StudentRole;
  customTitle?: string;
  createdAt: string;
}

export interface PublicStudent {
  id: string;
  name: string;
  group: number;
  role: StudentRole;
  customTitle?: string;
  username?: string;
  studentCode?: string;
  createdAt: string;
}

export type ViolationStatus = 'PENDING' | 'RESOLVED';

export interface Violation {
  id: string;
  studentId: string;
  studentName: string;
  group: number;
  category: string;
  description: string;
  points: number;
  photoUrl: string | null;
  status: ViolationStatus;
  reportedById: string;
  reportedByName: string;
  reportedByRole: Role;
  reportedByTitle?: string;
  weekKey: string;
  occurredAt: string;
  createdAt: string;
  updatedAt: string;
}

export type ReminderStatus = 'WAITING' | 'DONE';

export interface ReminderItem {
  id: string;
  weekKey: string;
  studentId: string;
  studentName: string;
  group: number;
  violationCount: number;
  totalPoints: number;
  note: string;
  status: ReminderStatus;
  addedById: string;
  addedByName: string;
  addedByRole: Role;
  addedByTitle?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: Role;
  senderTitle?: string;
  senderGroup: number | null;
  text: string;
  photoUrl: string | null;
  createdAt: string;
}

export interface SessionUser {
  id: string;
  name: string;
  role: Role;
  customTitle?: string;
  username?: string;
  group: number | null;
  studentCode?: string;
}

export interface BootstrapPayload {
  user: SessionUser;
  classInfo: ClassInfo;
  students: PublicStudent[];
  violations: Violation[];
  reminders: ReminderItem[];
  messages: ChatMessage[];
}

export const ROLE_LABELS: Record<Role, string> = {
  GVCN: 'Giáo viên chủ nhiệm',
  LOP_TRUONG: 'Lớp trưởng',
  LOP_PHO_KI_LUAT: 'Lớp phó kỉ luật',
  LOP_PHO_HOC_TAP: 'Lớp phó học tập',
  LOP_PHO_LAO_DONG: 'Lớp phó lao động',
  LOP_PHO_VAN_NGHE: 'Lớp phó văn nghệ',
  TO_TRUONG: 'Tổ trưởng',
  HOC_SINH: 'Học sinh',
};

export function formatRoleLabel(role: Role, customTitle?: string): string {
  const trimmed = customTitle?.trim();
  return trimmed ? trimmed : ROLE_LABELS[role];
}

export const VIOLATION_CATEGORIES = [
  'Đi học muộn',
  'Thiếu đồng phục',
  'Không trực nhật',
  'Mất trật tự',
  'Không làm bài tập',
  'Sử dụng điện thoại',
  'Khác',
] as const;

export function getGroupNumbers(groupCount: number): number[] {
  const safeCount = Math.max(1, Math.min(8, Math.floor(groupCount || 3)));
  return Array.from({ length: safeCount }, (_, idx) => idx + 1);
}

export function getIsoWeekKey(dateInput: Date | string): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : new Date(dateInput.getTime());
  if (Number.isNaN(date.getTime())) {
    return getIsoWeekKey(new Date());
  }
  const utc = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((utc.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getWeekDateRangeLabel(weekKey: string): string {
  const match = /^(\d{4})-W(\d{2})$/.exec(weekKey);
  if (!match) return weekKey;
  const year = Number(match[1]);
  const week = Number(match[2]);
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;
  const monday = new Date(jan4);
  monday.setUTCDate(jan4.getUTCDate() - jan4Day + 1 + (week - 1) * 7);
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  const fmt = (d: Date) => `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  return `Tuần ${week} (${fmt(monday)} – ${fmt(sunday)})`;
}
