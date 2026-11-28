import type {
  BootstrapPayload,
  ChatMessage,
  ClassInfo,
  PublicStudent,
  ReminderItem,
  ReminderStatus,
  SessionUser,
  StudentRole,
  Violation,
  ViolationStatus,
} from './types';

let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }
  const response = await fetch(path, { ...init, headers });
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('Không thể kết nối máy chủ dữ liệu. Vui lòng kiểm tra kết nối.');
  }
  const data = await response.json();
  if (!response.ok) {
    throw new Error(typeof data?.error === 'string' ? data.error : 'Có lỗi xảy ra.');
  }
  return data as T;
}

export interface AuthStatusResponse {
  teacherClaimed: boolean;
  usingEnvPasscode: boolean;
  className: string;
  schoolYear: string;
  teacherName: string;
  groupCount?: number;
}

export function fetchAuthStatus(): Promise<AuthStatusResponse> {
  return apiRequest<AuthStatusResponse>('/api/auth/status');
}

export async function claimTeacherPasscode(passcode: string, teacherName: string): Promise<{ token: string; user: SessionUser }> {
  const res = await apiRequest<{ token: string; user: SessionUser }>('/api/auth/claim-teacher', {
    method: 'POST',
    body: JSON.stringify({ passcode, teacherName }),
  });
  setAuthToken(res.token);
  return res;
}

export async function loginTeacher(passcode: string): Promise<{ token: string; user: SessionUser }> {
  const res = await apiRequest<{ token: string; user: SessionUser }>('/api/auth/teacher-login', {
    method: 'POST',
    body: JSON.stringify({ passcode }),
  });
  setAuthToken(res.token);
  return res;
}

export async function loginStudentByCode(studentCode: string): Promise<{ token: string; user: SessionUser }> {
  const res = await apiRequest<{ token: string; user: SessionUser }>('/api/auth/student-login', {
    method: 'POST',
    body: JSON.stringify({ studentCode }),
  });
  setAuthToken(res.token);
  return res;
}

export async function loginByAccount(username: string, password: string): Promise<{ token: string; user: SessionUser }> {
  const res = await apiRequest<{ token: string; user: SessionUser }>('/api/auth/account-login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
  setAuthToken(res.token);
  return res;
}

export async function registerStudentAccount(payload: {
  studentCode?: string;
  classJoinCode?: string;
  name?: string;
  group?: number;
  username: string;
  password: string;
}): Promise<{ token: string; user: SessionUser }> {
  const res = await apiRequest<{ token: string; user: SessionUser }>('/api/auth/register-student', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setAuthToken(res.token);
  return res;
}

export function fetchBootstrap(): Promise<BootstrapPayload> {
  return apiRequest<BootstrapPayload>('/api/bootstrap');
}

export function updateClassInfo(payload: Partial<ClassInfo>): Promise<{ classInfo: ClassInfo }> {
  return apiRequest<{ classInfo: ClassInfo }>('/api/class', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function createStudent(payload: {
  name: string;
  group: number;
  role: StudentRole;
  customTitle?: string;
  studentCode?: string;
}): Promise<{ student: PublicStudent }> {
  return apiRequest<{ student: PublicStudent }>('/api/students', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateStudent(
  id: string,
  payload: {
    name?: string;
    group?: number;
    role?: StudentRole;
    customTitle?: string;
    studentCode?: string;
    regenerateCode?: boolean;
  },
): Promise<{ student: PublicStudent }> {
  return apiRequest<{ student: PublicStudent }>(`/api/students/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteStudent(id: string): Promise<{ ok: boolean; id: string }> {
  return apiRequest<{ ok: boolean; id: string }>(`/api/students/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function createViolation(payload: {
  studentId: string;
  category: string;
  description: string;
  points: number;
  photoUrl: string | null;
  occurredAt?: string;
}): Promise<{ violation: Violation }> {
  return apiRequest<{ violation: Violation }>('/api/violations', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateViolation(
  id: string,
  payload: { status?: ViolationStatus; description?: string; points?: number },
): Promise<{ violation: Violation }> {
  return apiRequest<{ violation: Violation }>(`/api/violations/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteViolation(id: string): Promise<{ ok: boolean; id: string }> {
  return apiRequest<{ ok: boolean; id: string }>(`/api/violations/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function createOrUpdateReminder(payload: {
  studentId: string;
  weekKey: string;
  note: string;
}): Promise<{ reminder: ReminderItem }> {
  return apiRequest<{ reminder: ReminderItem }>('/api/reminders', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateReminder(
  id: string,
  payload: { status?: ReminderStatus; note?: string },
): Promise<{ reminder: ReminderItem }> {
  return apiRequest<{ reminder: ReminderItem }>(`/api/reminders/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteReminder(id: string): Promise<{ ok: boolean; id: string }> {
  return apiRequest<{ ok: boolean; id: string }>(`/api/reminders/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function sendChatMessage(payload: {
  text: string;
  photoUrl: string | null;
}): Promise<{ message: ChatMessage }> {
  return apiRequest<{ message: ChatMessage }>('/api/chat', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function compressAndUploadPhoto(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Vui lòng chọn tệp hình ảnh (JPG, PNG, WebP).');
  }
  const dataUrl = await compressImageToDataUrl(file);
  const res = await apiRequest<{ url: string }>('/api/uploads', {
    method: 'POST',
    body: JSON.stringify({ dataUrl }),
  });
  return res.url;
}

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Tệp ảnh không hợp lệ.'));
      img.onload = () => {
        const maxDim = 1280;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Không thể xử lý ảnh trên trình duyệt này.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const out = canvas.toDataURL('image/jpeg', 0.82);
        resolve(out);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
