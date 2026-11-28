import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import {
  getIsoWeekKey,
  type ChatMessage,
  type ClassInfo,
  type PublicStudent,
  type RecordPermissions,
  type ReminderItem,
  type Role,
  type SessionUser,
  type Student,
  type StudentRole,
  type Violation,
} from './src/types.ts';

interface DatabaseState {
  teacherPasscodeHash: string | null;
  classInfo: ClassInfo;
  students: Student[];
  violations: Violation[];
  reminders: ReminderItem[];
  messages: ChatMessage[];
}

interface TokenPayload {
  sub: string;
  role: Role;
  exp: number;
}

interface AuthenticatedRequest extends Request {
  sessionUser?: SessionUser;
}

interface AuthedSocket {
  ws: WebSocket;
  user: SessionUser;
}

const PORT =
  process.env.NODE_ENV === 'production' && process.env.PORT
    ? Number(process.env.PORT)
    : 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.resolve(DATA_DIR, 'db.json');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const VALID_ROLES: StudentRole[] = [
  'LOP_TRUONG',
  'LOP_PHO_KI_LUAT',
  'LOP_PHO_HOC_TAP',
  'LOP_PHO_LAO_DONG',
  'LOP_PHO_VAN_NGHE',
  'TO_TRUONG',
  'HOC_SINH',
];

const DEFAULT_RECORD_PERMISSIONS: RecordPermissions = {
  LOP_TRUONG: true,
  LOP_PHO_KI_LUAT: true,
  LOP_PHO_HOC_TAP: true,
  LOP_PHO_LAO_DONG: true,
  LOP_PHO_VAN_NGHE: true,
  TO_TRUONG: true,
  HOC_SINH: false,
};

function ensureDirs(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const DEMO_STUDENT_IDS = new Set([
  'st-01',
  'st-02',
  'st-03',
  'st-04',
  'st-05',
  'st-06',
  'st-07',
  'st-08',
  'st-09',
  'st-10',
  'st-11',
  'st-12',
]);
const DEMO_VIOLATION_IDS = new Set(['vio-01', 'vio-02', 'vio-03', 'vio-04']);
const DEMO_REMINDER_IDS = new Set(['rem-01']);
const DEMO_MESSAGE_IDS = new Set(['msg-01', 'msg-02']);

function createInitialDb(): DatabaseState {
  return {
    teacherPasscodeHash: null,
    classInfo: {
      className: 'Lớp 7A3',
      schoolYear: '2026 - 2027',
      teacherName: 'Giáo viên chủ nhiệm',
      groupCount: 3,
      classJoinCode: '7A32026',
      rulesNote: 'Đi học đúng giờ trước 07:00, mặc đúng đồng phục, trực nhật sạch sẽ cuối mỗi buổi học.',
      recordPermissions: { ...DEFAULT_RECORD_PERMISSIONS },
    },
    students: [],
    violations: [],
    reminders: [],
    messages: [],
  };
}

function normalizeDb(parsed: DatabaseState): DatabaseState {
  let changed = false;

  const filteredStudents = parsed.students.filter((s) => !DEMO_STUDENT_IDS.has(s.id));
  if (filteredStudents.length !== parsed.students.length) {
    parsed.students = filteredStudents;
    changed = true;
  }

  const filteredViolations = parsed.violations.filter((v) => !DEMO_VIOLATION_IDS.has(v.id));
  if (filteredViolations.length !== parsed.violations.length) {
    parsed.violations = filteredViolations;
    changed = true;
  }

  const filteredReminders = parsed.reminders.filter((r) => !DEMO_REMINDER_IDS.has(r.id));
  if (filteredReminders.length !== parsed.reminders.length) {
    parsed.reminders = filteredReminders;
    changed = true;
  }

  const filteredMessages = parsed.messages.filter((m) => !DEMO_MESSAGE_IDS.has(m.id));
  if (filteredMessages.length !== parsed.messages.length) {
    parsed.messages = filteredMessages;
    changed = true;
  }

  if (!parsed.classInfo.groupCount || parsed.classInfo.groupCount < 1) {
    parsed.classInfo.groupCount = 3;
    changed = true;
  }
  if (!parsed.classInfo.classJoinCode) {
    parsed.classInfo.classJoinCode = '7A32026';
    changed = true;
  }
  if (parsed.classInfo.className === 'Lớp 10A1') {
    parsed.classInfo.className = 'Lớp 7A3';
    parsed.classInfo.groupCount = 3;
    for (const s of parsed.students) {
      if (s.group > 3) s.group = ((s.group - 1) % 3) + 1;
      if (/^10A1(\d+)$/.test(s.studentCode)) {
        s.studentCode = s.studentCode.replace(/^10A1/, '7A3');
      }
    }
    for (const v of parsed.violations) {
      if (v.group > 3) v.group = ((v.group - 1) % 3) + 1;
    }
    for (const r of parsed.reminders) {
      if (r.group > 3) r.group = ((r.group - 1) % 3) + 1;
    }
    changed = true;
  }
  parsed.classInfo.recordPermissions = {
    ...DEFAULT_RECORD_PERMISSIONS,
    ...(parsed.classInfo.recordPermissions || {}),
    HOC_SINH: false,
  };
  if (changed) {
    saveDb(parsed);
  }
  return parsed;
}

function loadDb(): DatabaseState {
  ensureDirs();
  if (!fs.existsSync(DB_FILE)) {
    const initial = createInitialDb();
    saveDb(initial);
    return initial;
  }
  const raw = fs.readFileSync(DB_FILE, 'utf8');
  const parsed = JSON.parse(raw) as DatabaseState;
  return normalizeDb(parsed);
}

function saveDb(state: DatabaseState): void {
  ensureDirs();
  const tmpFile = `${DB_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

let db: DatabaseState = loadDb();

function hashPasscode(passcode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPasscodeHash(passcode: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const candidate = crypto.scryptSync(passcode, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (candidate.length !== original.length) return false;
  return crypto.timingSafeEqual(candidate, original);
}

function verifyEnvPasscode(candidate: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(candidate).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

function getEnvTeacherPasscode(): string {
  return (process.env.TEACHER_PASSCODE || '').trim();
}

function isTeacherConfigured(): boolean {
  return Boolean(getEnvTeacherPasscode() || db.teacherPasscodeHash);
}

function signToken(sub: string, role: Role): string {
  const payload: TokenPayload = {
    sub,
    role,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function resolveUserFromToken(token: string): SessionUser | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as TokenPayload;
    if (!payload || typeof payload.sub !== 'string' || typeof payload.exp !== 'number') {
      return null;
    }
    if (Date.now() > payload.exp) {
      return null;
    }
    if (payload.sub === 'teacher' && payload.role === 'GVCN') {
      return {
        id: 'teacher',
        name: db.classInfo.teacherName,
        role: 'GVCN',
        group: null,
      };
    }
    const student = db.students.find((s) => s.id === payload.sub);
    if (!student) {
      return null;
    }
    return {
      id: student.id,
      name: student.name,
      role: student.role,
      customTitle: student.customTitle,
      group: student.group,
      studentCode: student.studentCode,
    };
  } catch {
    return null;
  }
}

function isManager(role: Role): boolean {
  return role === 'GVCN' || role === 'LOP_TRUONG';
}

function canRecordViolation(role: Role): boolean {
  if (role === 'GVCN') return true;
  if (role === 'HOC_SINH') return false;
  return Boolean(db.classInfo.recordPermissions?.[role]);
}

function canManageReminders(role: Role): boolean {
  return (
    role === 'GVCN' ||
    role === 'LOP_TRUONG' ||
    role === 'LOP_PHO_LAO_DONG' ||
    role === 'LOP_PHO_KI_LUAT'
  );
}

function sanitizeClassInfo(info: ClassInfo, includeSecrets: boolean): ClassInfo {
  if (includeSecrets) return info;
  const { classJoinCode: _omit, ...rest } = info;
  return rest;
}

function serializeStudent(student: Student, includeCode: boolean): PublicStudent {
  const base: PublicStudent = {
    id: student.id,
    name: student.name,
    group: student.group,
    role: student.role,
    customTitle: student.customTitle,
    username: student.username,
    createdAt: student.createdAt,
  };
  if (includeCode) {
    base.studentCode = student.studentCode;
  }
  return base;
}

function normalizeStudentCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
}

function generateUniqueStudentCode(): string {
  const existing = new Set(db.students.map((s) => s.studentCode.toUpperCase()));
  for (let i = 0; i < 50; i += 1) {
    const num = Math.floor(10 + Math.random() * 90);
    const code = `7A3${num}`;
    if (!existing.has(code)) return code;
  }
  return `7A3${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
}

function computeWeeklyStudentStats(studentId: string, weekKey: string) {
  const matching = db.violations.filter((v) => v.studentId === studentId && v.weekKey === weekKey);
  return {
    violationCount: matching.length,
    totalPoints: matching.reduce((sum, v) => sum + v.points, 0),
  };
}

function isValidUploadUrl(url: unknown): url is string {
  return typeof url === 'string' && /^\/api\/uploads\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(url);
}

const clients = new Set<AuthedSocket>();

function broadcastEvent(type: string, payload: unknown, managerOnlyPayload?: unknown): void {
  const standardMsg = JSON.stringify({ type, payload });
  const managerMsg = managerOnlyPayload !== undefined ? JSON.stringify({ type, payload: managerOnlyPayload }) : standardMsg;
  for (const client of clients) {
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(isManager(client.user.role) ? managerMsg : standardMsg);
    }
  }
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Vui lòng đăng nhập để tiếp tục.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const user = resolveUserFromToken(token);
  if (!user) {
    res.status(401).json({ error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' });
    return;
  }
  req.sessionUser = user;
  next();
}

const app = express();
app.use(express.json({ limit: '4mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/auth/status', (_req, res) => {
  res.json({
    teacherClaimed: isTeacherConfigured(),
    usingEnvPasscode: Boolean(getEnvTeacherPasscode()),
    className: db.classInfo.className,
    schoolYear: db.classInfo.schoolYear,
    teacherName: db.classInfo.teacherName,
    groupCount: db.classInfo.groupCount,
  });
});

app.post('/api/auth/claim-teacher', (req, res) => {
  if (isTeacherConfigured()) {
    res.status(409).json({ error: 'Mật khẩu giáo viên đã được thiết lập trước đó.' });
    return;
  }
  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
  const teacherName = typeof req.body?.teacherName === 'string' ? req.body.teacherName.trim() : '';
  if (passcode.length < 4 || passcode.length > 64) {
    res.status(400).json({ error: 'Mật khẩu giáo viên phải từ 4 đến 64 ký tự.' });
    return;
  }
  db.teacherPasscodeHash = hashPasscode(passcode);
  if (teacherName && teacherName.length <= 80) {
    db.classInfo.teacherName = teacherName;
  }
  saveDb(db);
  const token = signToken('teacher', 'GVCN');
  const user: SessionUser = {
    id: 'teacher',
    name: db.classInfo.teacherName,
    role: 'GVCN',
    group: null,
  };
  res.json({ token, user });
});

app.post('/api/auth/teacher-login', (req, res) => {
  if (!isTeacherConfigured()) {
    res.status(400).json({ error: 'Chưa thiết lập mật khẩu giáo viên.' });
    return;
  }
  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
  if (!passcode) {
    res.status(400).json({ error: 'Vui lòng nhập mật khẩu giáo viên.' });
    return;
  }
  const envPass = getEnvTeacherPasscode();
  const ok = envPass
    ? verifyEnvPasscode(passcode, envPass)
    : db.teacherPasscodeHash
      ? verifyPasscodeHash(passcode, db.teacherPasscodeHash)
      : false;
  if (!ok) {
    res.status(401).json({ error: 'Mật khẩu giáo viên không đúng.' });
    return;
  }
  const token = signToken('teacher', 'GVCN');
  const user: SessionUser = {
    id: 'teacher',
    name: db.classInfo.teacherName,
    role: 'GVCN',
    group: null,
  };
  res.json({ token, user });
});

app.post('/api/auth/student-login', (req, res) => {
  const rawCode = typeof req.body?.studentCode === 'string' ? req.body.studentCode : '';
  const code = normalizeStudentCode(rawCode);
  if (!code || code.length > 32) {
    res.status(400).json({ error: 'Vui lòng nhập mã học sinh hợp lệ.' });
    return;
  }
  const student = db.students.find((s) => s.studentCode.toUpperCase() === code);
  if (!student) {
    res.status(401).json({ error: 'Không tìm thấy mã học sinh này trong danh sách lớp.' });
    return;
  }
  const token = signToken(student.id, student.role);
  const user: SessionUser = {
    id: student.id,
    name: student.name,
    role: student.role,
    customTitle: student.customTitle,
    username: student.username,
    group: student.group,
    studentCode: student.studentCode,
  };
  res.json({ token, user });
});

app.post('/api/auth/account-login', (req, res) => {
  const usernameRaw = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!usernameRaw || !password) {
    res.status(400).json({ error: 'Vui lòng nhập tên đăng nhập và mật khẩu.' });
    return;
  }
  const student = db.students.find(
    (s) => s.username && s.username.toLowerCase() === usernameRaw.toLowerCase(),
  );
  if (!student || !student.passwordHash || !verifyPasscodeHash(password, student.passwordHash)) {
    res.status(401).json({ error: 'Tên đăng nhập hoặc mật khẩu không đúng.' });
    return;
  }
  const token = signToken(student.id, student.role);
  const user: SessionUser = {
    id: student.id,
    name: student.name,
    role: student.role,
    customTitle: student.customTitle,
    username: student.username,
    group: student.group,
    studentCode: student.studentCode,
  };
  res.json({ token, user });
});

app.post('/api/auth/register-student', (req, res) => {
  const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const studentCodeRaw = typeof req.body?.studentCode === 'string' ? req.body.studentCode : '';
  const classJoinCodeRaw = typeof req.body?.classJoinCode === 'string' ? req.body.classJoinCode : '';

  if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(username)) {
    res.status(400).json({ error: 'Tên đăng nhập phải từ 3–30 ký tự (chữ cái, số, _, ., -).' });
    return;
  }
  if (password.length < 4 || password.length > 64) {
    res.status(400).json({ error: 'Mật khẩu phải từ 4 đến 64 ký tự.' });
    return;
  }
  if (db.students.some((s) => s.username && s.username.toLowerCase() === username.toLowerCase())) {
    res.status(409).json({ error: 'Tên đăng nhập này đã được sử dụng.' });
    return;
  }

  const normalizedStudentCode = normalizeStudentCode(studentCodeRaw);
  if (normalizedStudentCode) {
    const existing = db.students.find(
      (s) => s.studentCode.toUpperCase() === normalizedStudentCode,
    );
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy mã học sinh này trong danh sách lớp.' });
      return;
    }
    if (existing.passwordHash) {
      res.status(409).json({ error: 'Mã học sinh này đã đăng ký tài khoản rồi. Hãy chuyển sang tab Đăng nhập.' });
      return;
    }
    existing.username = username;
    existing.passwordHash = hashPasscode(password);
    saveDb(db);
    broadcastEvent(
      'student:updated',
      serializeStudent(existing, false),
      serializeStudent(existing, true),
    );
    const token = signToken(existing.id, existing.role);
    const user: SessionUser = {
      id: existing.id,
      name: existing.name,
      role: existing.role,
      customTitle: existing.customTitle,
      username: existing.username,
      group: existing.group,
      studentCode: existing.studentCode,
    };
    res.status(201).json({ token, user });
    return;
  }

  const normalizedJoin = normalizeStudentCode(classJoinCodeRaw);
  const expectedJoin = normalizeStudentCode(db.classInfo.classJoinCode || '');
  if (!normalizedJoin || !expectedJoin || !verifyEnvPasscode(normalizedJoin, expectedJoin)) {
    res.status(401).json({ error: 'Mã tham gia lớp không đúng. Vui lòng hỏi giáo viên chủ nhiệm hoặc lớp trưởng.' });
    return;
  }

  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const group = Number(req.body?.group ?? 1);
  if (name.length < 2 || name.length > 80) {
    res.status(400).json({ error: 'Họ và tên phải từ 2 đến 80 ký tự.' });
    return;
  }
  if (!Number.isInteger(group) || group < 1 || group > db.classInfo.groupCount) {
    res.status(400).json({ error: `Tổ phải từ Tổ 1 đến Tổ ${db.classInfo.groupCount}.` });
    return;
  }

  const newStudent: Student = {
    id: `st-${crypto.randomUUID().slice(0, 8)}`,
    name,
    studentCode: generateUniqueStudentCode(),
    username,
    passwordHash: hashPasscode(password),
    group,
    role: 'HOC_SINH',
    createdAt: new Date().toISOString(),
  };
  db.students.push(newStudent);
  saveDb(db);

  broadcastEvent(
    'student:created',
    serializeStudent(newStudent, false),
    serializeStudent(newStudent, true),
  );

  const token = signToken(newStudent.id, newStudent.role);
  const user: SessionUser = {
    id: newStudent.id,
    name: newStudent.name,
    role: newStudent.role,
    username: newStudent.username,
    group: newStudent.group,
    studentCode: newStudent.studentCode,
  };
  res.status(201).json({ token, user });
});

app.get('/api/bootstrap', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.sessionUser!;
  const includeCodes = isManager(user.role);
  res.json({
    user,
    classInfo: sanitizeClassInfo(db.classInfo, includeCodes),
    students: db.students.map((s) => serializeStudent(s, includeCodes)),
    violations: db.violations,
    reminders: db.reminders,
    messages: db.messages,
  });
});

app.patch('/api/class', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.sessionUser!;
  if (!isManager(user.role)) {
    res.status(403).json({ error: 'Chỉ Giáo viên chủ nhiệm hoặc Lớp trưởng mới được chỉnh sửa thông tin lớp.' });
    return;
  }
  const { className, schoolYear, teacherName, rulesNote, groupCount, classJoinCode, recordPermissions } = req.body ?? {};
  if (user.role === 'GVCN') {
    if (typeof className === 'string' && className.trim().length > 0 && className.trim().length <= 40) {
      db.classInfo.className = className.trim();
    }
    if (typeof schoolYear === 'string' && schoolYear.trim().length > 0 && schoolYear.trim().length <= 30) {
      db.classInfo.schoolYear = schoolYear.trim();
    }
    if (typeof teacherName === 'string' && teacherName.trim().length > 0 && teacherName.trim().length <= 80) {
      db.classInfo.teacherName = teacherName.trim();
    }
  }
  if (typeof classJoinCode === 'string') {
    const normalizedJoin = normalizeStudentCode(classJoinCode);
    if (normalizedJoin.length < 3 || normalizedJoin.length > 20) {
      res.status(400).json({ error: 'Mã tham gia lớp phải từ 3 đến 20 ký tự chữ hoặc số.' });
      return;
    }
    db.classInfo.classJoinCode = normalizedJoin;
  }
  if (groupCount !== undefined) {
    const parsedCount = Number(groupCount);
    if (!Number.isInteger(parsedCount) || parsedCount < 1 || parsedCount > 8) {
      res.status(400).json({ error: 'Số tổ phải từ 1 đến 8.' });
      return;
    }
    db.classInfo.groupCount = parsedCount;
  }
  if (recordPermissions && typeof recordPermissions === 'object') {
    const nextPerms: RecordPermissions = { ...db.classInfo.recordPermissions };
    for (const roleKey of VALID_ROLES) {
      if (roleKey === 'HOC_SINH') {
        nextPerms.HOC_SINH = false;
      } else if (typeof recordPermissions[roleKey] === 'boolean') {
        nextPerms[roleKey] = recordPermissions[roleKey];
      }
    }
    db.classInfo.recordPermissions = nextPerms;
  }
  if (typeof rulesNote === 'string' && rulesNote.trim().length <= 400) {
    db.classInfo.rulesNote = rulesNote.trim();
  }
  saveDb(db);
  broadcastEvent(
    'class:updated',
    sanitizeClassInfo(db.classInfo, false),
    sanitizeClassInfo(db.classInfo, true),
  );
  res.json({ classInfo: sanitizeClassInfo(db.classInfo, true) });
});

app.post('/api/students', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.sessionUser!;
  if (!isManager(user.role)) {
    res.status(403).json({ error: 'Bạn không có quyền thêm học sinh hoặc phân công ban cán sự.' });
    return;
  }
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const group = Number(req.body?.group);
  const role = req.body?.role as StudentRole;
  const customTitle = typeof req.body?.customTitle === 'string' ? req.body.customTitle.trim() : '';
  const requestedCode = typeof req.body?.studentCode === 'string' ? normalizeStudentCode(req.body.studentCode) : '';

  if (name.length < 2 || name.length > 80) {
    res.status(400).json({ error: 'Họ tên học sinh phải từ 2 đến 80 ký tự.' });
    return;
  }
  if (!Number.isInteger(group) || group < 1 || group > db.classInfo.groupCount) {
    res.status(400).json({ error: `Tổ phải từ Tổ 1 đến Tổ ${db.classInfo.groupCount}.` });
    return;
  }
  if (!VALID_ROLES.includes(role)) {
    res.status(400).json({ error: 'Chức vụ không hợp lệ.' });
    return;
  }
  if (customTitle.length > 40) {
    res.status(400).json({ error: 'Tên chức vụ tự ghi tối đa 40 ký tự.' });
    return;
  }
  const studentCode = requestedCode || generateUniqueStudentCode();
  if (studentCode.length < 3 || studentCode.length > 20) {
    res.status(400).json({ error: 'Mã học sinh phải từ 3 đến 20 ký tự chữ hoặc số.' });
    return;
  }
  if (db.students.some((s) => s.studentCode.toUpperCase() === studentCode)) {
    res.status(409).json({ error: `Mã học sinh ${studentCode} đã tồn tại.` });
    return;
  }

  const newStudent: Student = {
    id: `st-${crypto.randomUUID().slice(0, 8)}`,
    name,
    studentCode,
    group,
    role,
    ...(customTitle ? { customTitle } : {}),
    createdAt: new Date().toISOString(),
  };
  db.students.push(newStudent);
  saveDb(db);

  broadcastEvent(
    'student:created',
    serializeStudent(newStudent, false),
    serializeStudent(newStudent, true),
  );
  res.status(201).json({ student: serializeStudent(newStudent, true) });
});

app.patch('/api/students/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.sessionUser!;
  if (!isManager(user.role)) {
    res.status(403).json({ error: 'Bạn không có quyền chỉnh sửa học sinh hoặc chức vụ.' });
    return;
  }
  const student = db.students.find((s) => s.id === req.params.id);
  if (!student) {
    res.status(404).json({ error: 'Không tìm thấy học sinh.' });
    return;
  }
  if (typeof req.body?.name === 'string') {
    const trimmed = req.body.name.trim();
    if (trimmed.length < 2 || trimmed.length > 80) {
      res.status(400).json({ error: 'Họ tên học sinh phải từ 2 đến 80 ký tự.' });
      return;
    }
    student.name = trimmed;
  }
  if (req.body?.group !== undefined) {
    const group = Number(req.body.group);
    if (!Number.isInteger(group) || group < 1 || group > db.classInfo.groupCount) {
      res.status(400).json({ error: `Tổ phải từ Tổ 1 đến Tổ ${db.classInfo.groupCount}.` });
      return;
    }
    student.group = group;
  }
  if (req.body?.role !== undefined) {
    const role = req.body.role as StudentRole;
    if (!VALID_ROLES.includes(role)) {
      res.status(400).json({ error: 'Chức vụ không hợp lệ.' });
      return;
    }
    if (user.role === 'LOP_TRUONG' && student.id === user.id && role !== 'LOP_TRUONG') {
      res.status(400).json({ error: 'Chỉ giáo viên chủ nhiệm mới có thể thay đổi quyền Lớp trưởng của bạn.' });
      return;
    }
    student.role = role;
  }
  if (req.body?.customTitle !== undefined) {
    const title = typeof req.body.customTitle === 'string' ? req.body.customTitle.trim() : '';
    if (title.length > 40) {
      res.status(400).json({ error: 'Tên chức vụ tự ghi tối đa 40 ký tự.' });
      return;
    }
    if (title) {
      student.customTitle = title;
    } else {
      delete student.customTitle;
    }
  }
  if (req.body?.regenerateCode === true) {
    student.studentCode = generateUniqueStudentCode();
  } else if (typeof req.body?.studentCode === 'string') {
    const normalized = normalizeStudentCode(req.body.studentCode);
    if (normalized.length < 3 || normalized.length > 20) {
      res.status(400).json({ error: 'Mã học sinh phải từ 3 đến 20 ký tự.' });
      return;
    }
    if (db.students.some((s) => s.id !== student.id && s.studentCode.toUpperCase() === normalized)) {
      res.status(409).json({ error: `Mã học sinh ${normalized} đã được dùng cho học sinh khác.` });
      return;
    }
    student.studentCode = normalized;
  }

  saveDb(db);
  broadcastEvent(
    'student:updated',
    serializeStudent(student, false),
    serializeStudent(student, true),
  );
  res.json({ student: serializeStudent(student, true) });
});

app.delete('/api/students/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.sessionUser!;
  if (!isManager(user.role)) {
    res.status(403).json({ error: 'Bạn không có quyền xóa học sinh.' });
    return;
  }
  if (req.params.id === user.id) {
    res.status(400).json({ error: 'Không thể tự xóa tài khoản đang đăng nhập.' });
    return;
  }
  const idx = db.students.findIndex((s) => s.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Không tìm thấy học sinh.' });
    return;
  }
  const [removed] = db.students.splice(idx, 1);
  saveDb(db);
  broadcastEvent('student:deleted', { id: removed.id });
  res.json({ ok: true, id: removed.id });
});

app.post('/api/violations', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.sessionUser!;
  if (!canRecordViolation(user.role)) {
    res.status(403).json({ error: 'Học sinh không có quyền vào ghi vi phạm. Chỉ giáo viên và chức vụ được cấp quyền mới có thể ghi.' });
    return;
  }
  const studentId = typeof req.body?.studentId === 'string' ? req.body.studentId : '';
  const student = db.students.find((s) => s.id === studentId);
  if (!student) {
    res.status(400).json({ error: 'Học sinh không tồn tại trong danh sách lớp.' });
    return;
  }
  const category = typeof req.body?.category === 'string' ? req.body.category.trim() : '';
  const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
  const points = Number(req.body?.points ?? 1);
  const photoUrl = req.body?.photoUrl ?? null;
  const occurredAtInput = typeof req.body?.occurredAt === 'string' ? new Date(req.body.occurredAt) : new Date();
  const occurredAt = Number.isNaN(occurredAtInput.getTime()) ? new Date().toISOString() : occurredAtInput.toISOString();

  if (category.length < 2 || category.length > 60) {
    res.status(400).json({ error: 'Loại vi phạm không hợp lệ.' });
    return;
  }
  if (description.length > 400) {
    res.status(400).json({ error: 'Mô tả tối đa 400 ký tự.' });
    return;
  }
  if (!Number.isInteger(points) || points < 1 || points > 20) {
    res.status(400).json({ error: 'Điểm trừ phải là số nguyên từ 1 đến 20.' });
    return;
  }
  if (photoUrl !== null && !isValidUploadUrl(photoUrl)) {
    res.status(400).json({ error: 'Đường dẫn ảnh đính kèm không hợp lệ.' });
    return;
  }

  const nowIso = new Date().toISOString();
  const violation: Violation = {
    id: `vio-${crypto.randomUUID().slice(0, 8)}`,
    studentId: student.id,
    studentName: student.name,
    group: student.group,
    category,
    description: description || category,
    points,
    photoUrl,
    status: 'PENDING',
    reportedById: user.id,
    reportedByName: user.name,
    reportedByRole: user.role,
    ...(user.customTitle ? { reportedByTitle: user.customTitle } : {}),
    weekKey: getIsoWeekKey(occurredAt),
    occurredAt,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  db.violations.unshift(violation);
  saveDb(db);
  broadcastEvent('violation:created', violation);
  res.status(201).json({ violation });
});

app.patch('/api/violations/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.sessionUser!;
  const violation = db.violations.find((v) => v.id === req.params.id);
  if (!violation) {
    res.status(404).json({ error: 'Không tìm thấy mục vi phạm.' });
    return;
  }
  const allowed =
    isManager(user.role) ||
    user.role === 'LOP_PHO_KI_LUAT' ||
    (canRecordViolation(user.role) && violation.reportedById === user.id);
  if (!allowed) {
    res.status(403).json({ error: 'Bạn không có quyền cập nhật mục vi phạm này.' });
    return;
  }
  if (req.body?.status === 'PENDING' || req.body?.status === 'RESOLVED') {
    violation.status = req.body.status;
  }
  if (typeof req.body?.description === 'string' && req.body.description.trim().length <= 400) {
    violation.description = req.body.description.trim() || violation.category;
  }
  if (req.body?.points !== undefined) {
    const pts = Number(req.body.points);
    if (!Number.isInteger(pts) || pts < 1 || pts > 20) {
      res.status(400).json({ error: 'Điểm trừ phải từ 1 đến 20.' });
      return;
    }
    violation.points = pts;
  }
  violation.updatedAt = new Date().toISOString();
  saveDb(db);
  broadcastEvent('violation:updated', violation);
  res.json({ violation });
});

app.delete('/api/violations/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.sessionUser!;
  const idx = db.violations.findIndex((v) => v.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Không tìm thấy mục vi phạm.' });
    return;
  }
  const violation = db.violations[idx];
  const allowed =
    isManager(user.role) ||
    user.role === 'LOP_PHO_KI_LUAT' ||
    (canRecordViolation(user.role) && violation.reportedById === user.id);
  if (!allowed) {
    res.status(403).json({ error: 'Bạn không có quyền xóa mục vi phạm này.' });
    return;
  }
  db.violations.splice(idx, 1);
  saveDb(db);
  broadcastEvent('violation:deleted', { id: violation.id });
  res.json({ ok: true, id: violation.id });
});

app.post('/api/reminders', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.sessionUser!;
  if (!canManageReminders(user.role)) {
    res.status(403).json({ error: 'Chỉ Lớp phó lao động, Lớp trưởng hoặc GVCN mới được ghi tên vào danh sách nhắc nhở.' });
    return;
  }
  const studentId = typeof req.body?.studentId === 'string' ? req.body.studentId : '';
  const weekKey = typeof req.body?.weekKey === 'string' && /^\d{4}-W\d{2}$/.test(req.body.weekKey)
    ? req.body.weekKey
    : getIsoWeekKey(new Date());
  const note = typeof req.body?.note === 'string' ? req.body.note.trim() : '';

  const student = db.students.find((s) => s.id === studentId);
  if (!student) {
    res.status(400).json({ error: 'Không tìm thấy học sinh.' });
    return;
  }
  if (note.length > 300) {
    res.status(400).json({ error: 'Ghi chú nhắc nhở tối đa 300 ký tự.' });
    return;
  }

  const stats = computeWeeklyStudentStats(student.id, weekKey);
  const existing = db.reminders.find((r) => r.studentId === student.id && r.weekKey === weekKey);
  const nowIso = new Date().toISOString();

  if (existing) {
    existing.violationCount = stats.violationCount;
    existing.totalPoints = stats.totalPoints;
    if (note) existing.note = note;
    existing.updatedAt = nowIso;
    saveDb(db);
    broadcastEvent('reminder:updated', existing);
    res.json({ reminder: existing });
    return;
  }

  const reminder: ReminderItem = {
    id: `rem-${crypto.randomUUID().slice(0, 8)}`,
    weekKey,
    studentId: student.id,
    studentName: student.name,
    group: student.group,
    violationCount: stats.violationCount,
    totalPoints: stats.totalPoints,
    note: note || 'Nhắc nhở nề nếp & trực nhật bổ sung',
    status: 'WAITING',
    addedById: user.id,
    addedByName: user.name,
    addedByRole: user.role,
    ...(user.customTitle ? { addedByTitle: user.customTitle } : {}),
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  db.reminders.unshift(reminder);
  saveDb(db);
  broadcastEvent('reminder:created', reminder);
  res.status(201).json({ reminder });
});

app.patch('/api/reminders/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.sessionUser!;
  if (!canManageReminders(user.role)) {
    res.status(403).json({ error: 'Bạn không có quyền cập nhật danh sách nhắc nhở.' });
    return;
  }
  const reminder = db.reminders.find((r) => r.id === req.params.id);
  if (!reminder) {
    res.status(404).json({ error: 'Không tìm thấy mục nhắc nhở.' });
    return;
  }
  if (req.body?.status === 'WAITING' || req.body?.status === 'DONE') {
    reminder.status = req.body.status;
  }
  if (typeof req.body?.note === 'string' && req.body.note.trim().length <= 300) {
    reminder.note = req.body.note.trim() || reminder.note;
  }
  const stats = computeWeeklyStudentStats(reminder.studentId, reminder.weekKey);
  reminder.violationCount = stats.violationCount;
  reminder.totalPoints = stats.totalPoints;
  reminder.updatedAt = new Date().toISOString();
  saveDb(db);
  broadcastEvent('reminder:updated', reminder);
  res.json({ reminder });
});

app.delete('/api/reminders/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.sessionUser!;
  if (!canManageReminders(user.role)) {
    res.status(403).json({ error: 'Bạn không có quyền xóa mục nhắc nhở.' });
    return;
  }
  const idx = db.reminders.findIndex((r) => r.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Không tìm thấy mục nhắc nhở.' });
    return;
  }
  const [removed] = db.reminders.splice(idx, 1);
  saveDb(db);
  broadcastEvent('reminder:deleted', { id: removed.id });
  res.json({ ok: true, id: removed.id });
});

app.post('/api/chat', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.sessionUser!;
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  const photoUrl = req.body?.photoUrl ?? null;

  if (!text && !photoUrl) {
    res.status(400).json({ error: 'Vui lòng nhập nội dung hoặc chọn ảnh để gửi.' });
    return;
  }
  if (text.length > 1000) {
    res.status(400).json({ error: 'Tin nhắn tối đa 1000 ký tự.' });
    return;
  }
  if (photoUrl !== null && !isValidUploadUrl(photoUrl)) {
    res.status(400).json({ error: 'Ảnh đính kèm không hợp lệ.' });
    return;
  }

  const msg: ChatMessage = {
    id: `msg-${crypto.randomUUID().slice(0, 8)}`,
    senderId: user.id,
    senderName: user.name,
    senderRole: user.role,
    ...(user.customTitle ? { senderTitle: user.customTitle } : {}),
    senderGroup: user.group,
    text,
    photoUrl,
    createdAt: new Date().toISOString(),
  };

  db.messages.push(msg);
  if (db.messages.length > 250) {
    db.messages = db.messages.slice(-250);
  }
  saveDb(db);
  broadcastEvent('chat:created', msg);
  res.status(201).json({ message: msg });
});

app.post('/api/uploads', requireAuth, (req: AuthenticatedRequest, res) => {
  const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) {
    res.status(400).json({ error: 'Chỉ hỗ trợ tải lên ảnh JPG, PNG hoặc WebP.' });
    return;
  }
  const mime = match[1];
  const base64Body = match[2];
  const buffer = Buffer.from(base64Body, 'base64');
  if (buffer.length === 0 || buffer.length > 2 * 1024 * 1024) {
    res.status(400).json({ error: 'Kích thước ảnh vượt quá 2MB.' });
    return;
  }

  let ext = 'jpg';
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng = buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  const isWebp =
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';

  if (mime === 'image/jpeg' && isJpeg) {
    ext = 'jpg';
  } else if (mime === 'image/png' && isPng) {
    ext = 'png';
  } else if (mime === 'image/webp' && isWebp) {
    ext = 'webp';
  } else {
    res.status(400).json({ error: 'Tệp ảnh không đúng định dạng thực tế.' });
    return;
  }

  ensureDirs();
  const filename = `${crypto.randomUUID()}.${ext}`;
  const targetPath = path.resolve(UPLOADS_DIR, filename);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    res.status(400).json({ error: 'Tên tệp không hợp lệ.' });
    return;
  }
  fs.writeFileSync(targetPath, buffer);
  res.status(201).json({ url: `/api/uploads/${filename}` });
});

app.get('/api/uploads/:filename', (req, res) => {
  const filename = req.params.filename;
  if (!/^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(filename)) {
    res.status(404).end();
    return;
  }
  const targetPath = path.resolve(UPLOADS_DIR, filename);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(targetPath)) {
    res.status(404).end();
    return;
  }
  const ext = path.extname(filename);
  const contentType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  res.setHeader('Content-Type', contentType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  fs.createReadStream(targetPath).pipe(res);
});

const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });

server.on('upgrade', (request, socket, head) => {
  const urlStr = request.url || '';
  if (!urlStr.startsWith('/ws')) {
    socket.destroy();
    return;
  }
  const parsed = new URL(urlStr, 'http://localhost');
  const token = parsed.searchParams.get('token') || '';
  const user = token ? resolveUserFromToken(token) : null;
  if (!user) {
    socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
    socket.destroy();
    return;
  }
  wss.handleUpgrade(request, socket, head, (ws) => {
    const client: AuthedSocket = { ws, user };
    clients.add(client);
    ws.on('close', () => {
      clients.delete(client);
    });
    ws.on('error', () => {
      clients.delete(client);
    });
    ws.send(JSON.stringify({ type: 'connected', payload: { userId: user.id } }));
  });
});

async function start(): Promise<void> {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

start();
