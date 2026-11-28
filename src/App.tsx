import {
  AlertTriangle,
  CalendarDays,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Shield,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchAuthStatus,
  fetchBootstrap,
  getAuthToken,
  setAuthToken,
  type AuthStatusResponse,
} from './api';
import { ChatTab } from './components/ChatTab';
import { LoginView } from './components/LoginView';
import { ManagementTab } from './components/ManagementTab';
import { OverviewTab } from './components/OverviewTab';
import { PhotoLightbox } from './components/PhotoLightbox';
import { ThemeToggle } from './components/ThemeToggle';
import { ViolationSheet } from './components/ViolationSheet';
import { ViolationsTab } from './components/ViolationsTab';
import { WeeklySummaryTab } from './components/WeeklySummaryTab';
import {
  formatRoleLabel,
  type ChatMessage,
  type ClassInfo,
  type PublicStudent,
  type ReminderItem,
  type SessionUser,
  type ThemeMode,
  type Violation,
} from './types';

type TabKey = 'overview' | 'violations' | 'weekly' | 'chat' | 'manage';

function getSavedTheme(): ThemeMode {
  try {
    const val = localStorage.getItem('theme_preference');
    if (val === 'light' || val === 'dark' || val === 'system') return val;
  } catch {
    // Ignore storage errors
  }
  return 'system';
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(getSavedTheme);
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [classInfo, setClassInfo] = useState<ClassInfo | null>(null);
  const [students, setStudents] = useState<PublicStudent[]>([]);
  const [violations, setViolations] = useState<Violation[]>([]);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [violationSheetOpen, setViolationSheetOpen] = useState(false);
  const [lightbox, setLightbox] = useState<{ src: string; caption: string } | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem('theme_preference', theme);
    } catch {
      // Ignore storage errors
    }

    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const isDark = theme === 'dark' || (theme === 'system' && media.matches);
      document.documentElement.classList.toggle('dark', isDark);
    };
    apply();
    if (theme === 'system') {
      media.addEventListener('change', apply);
      return () => media.removeEventListener('change', apply);
    }
    return undefined;
  }, [theme]);

  const loadInitialStatus = useCallback(async () => {
    setBootError(null);
    try {
      const status = await fetchAuthStatus();
      setAuthStatus(status);
    } catch (err) {
      setBootError(err instanceof Error ? err.message : 'Không thể khởi tạo ứng dụng.');
    }
  }, []);

  useEffect(() => {
    loadInitialStatus();
  }, [loadInitialStatus]);

  const loadWorkspaceData = useCallback(async () => {
    setLoadingData(true);
    try {
      const data = await fetchBootstrap();
      setUser(data.user);
      setClassInfo(data.classInfo);
      setStudents(data.students);
      setViolations(data.violations);
      setReminders(data.reminders);
      setMessages(data.messages);
    } catch (err) {
      setBootError(err instanceof Error ? err.message : 'Không thể tải dữ liệu lớp học.');
      setAuthToken(null);
      setUser(null);
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    let disposed = false;

    function connectWs() {
      const token = getAuthToken();
      if (!token || disposed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws?token=${encodeURIComponent(token)}`);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as { type: string; payload: any };
          switch (msg.type) {
            case 'violation:created': {
              const created = msg.payload as Violation;
              setViolations((prev) =>
                prev.some((v) => v.id === created.id) ? prev : [created, ...prev],
              );
              break;
            }
            case 'violation:updated': {
              const updated = msg.payload as Violation;
              setViolations((prev) => prev.map((v) => (v.id === updated.id ? updated : v)));
              break;
            }
            case 'violation:deleted': {
              const { id } = msg.payload as { id: string };
              setViolations((prev) => prev.filter((v) => v.id !== id));
              break;
            }
            case 'reminder:created': {
              const created = msg.payload as ReminderItem;
              setReminders((prev) =>
                prev.some((r) => r.id === created.id) ? prev : [created, ...prev],
              );
              break;
            }
            case 'reminder:updated': {
              const updated = msg.payload as ReminderItem;
              setReminders((prev) =>
                prev.some((r) => r.id === updated.id)
                  ? prev.map((r) => (r.id === updated.id ? updated : r))
                  : [updated, ...prev],
              );
              break;
            }
            case 'reminder:deleted': {
              const { id } = msg.payload as { id: string };
              setReminders((prev) => prev.filter((r) => r.id !== id));
              break;
            }
            case 'chat:created': {
              const created = msg.payload as ChatMessage;
              setMessages((prev) =>
                prev.some((m) => m.id === created.id) ? prev : [...prev, created],
              );
              break;
            }
            case 'student:created': {
              const created = msg.payload as PublicStudent;
              setStudents((prev) =>
                prev.some((s) => s.id === created.id) ? prev : [...prev, created],
              );
              break;
            }
            case 'student:updated': {
              const updated = msg.payload as PublicStudent;
              setStudents((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
              setUser((curr) =>
                curr && curr.id === updated.id
                  ? {
                      ...curr,
                      name: updated.name,
                      role: updated.role,
                      customTitle: updated.customTitle,
                      username: updated.username,
                      group: updated.group,
                    }
                  : curr,
              );
              break;
            }
            case 'student:deleted': {
              const { id } = msg.payload as { id: string };
              setStudents((prev) => prev.filter((s) => s.id !== id));
              setUser((curr) => {
                if (curr && curr.id === id) {
                  setAuthToken(null);
                  return null;
                }
                return curr;
              });
              break;
            }
            case 'class:updated': {
              const updated = msg.payload as ClassInfo;
              setClassInfo(updated);
              break;
            }
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        if (!disposed && getAuthToken()) {
          reconnectTimerRef.current = window.setTimeout(connectWs, 2000);
        }
      };
    }

    connectWs();
    return () => {
      disposed = true;
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
      }
      wsRef.current?.close();
    };
  }, [user?.id]);

  function handleAuthenticated(loggedInUser: SessionUser) {
    setUser(loggedInUser);
    setActiveTab(loggedInUser.role === 'GVCN' ? 'manage' : 'overview');
    loadWorkspaceData();
  }

  function handleLogout() {
    setAuthToken(null);
    wsRef.current?.close();
    setUser(null);
    setClassInfo(null);
    setStudents([]);
    setViolations([]);
    setReminders([]);
    setMessages([]);
    loadInitialStatus();
  }

  if (bootError && !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 dark:bg-slate-950">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center dark:border-slate-800 dark:bg-slate-900">
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">Không thể kết nối</h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{bootError}</p>
          <button
            type="button"
            onClick={loadInitialStatus}
            className="mt-5 min-h-[44px] w-full rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Thử lại
          </button>
        </div>
      </div>
    );
  }

  if (!authStatus) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 dark:bg-slate-950">
        <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
          Đang tải sổ nề nếp...
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginView
        authStatus={authStatus}
        theme={theme}
        onThemeChange={setTheme}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  if (loadingData || !classInfo) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 dark:bg-slate-950">
        <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
          Đang đồng bộ dữ liệu lớp học...
        </p>
      </div>
    );
  }

  const isManager = user.role === 'GVCN' || user.role === 'LOP_TRUONG';
  const canRecord =
    user.role === 'GVCN' ||
    (user.role !== 'HOC_SINH' && Boolean(classInfo.recordPermissions?.[user.role]));
  const canManageReminders =
    isManager || user.role === 'LOP_PHO_LAO_DONG' || user.role === 'LOP_PHO_KI_LUAT';

  const navItems: { key: TabKey; label: string; shortLabel: string; icon: typeof LayoutDashboard }[] = [
    { key: 'overview', label: 'Tổng quan', shortLabel: 'Tổng quan', icon: LayoutDashboard },
    { key: 'violations', label: 'Vi phạm', shortLabel: 'Vi phạm', icon: AlertTriangle },
    { key: 'weekly', label: 'Tuần & Nhắc nhở', shortLabel: 'Tuần', icon: CalendarDays },
    { key: 'chat', label: 'Phòng chat', shortLabel: 'Chat', icon: MessageSquare },
  ];

  if (isManager) {
    navItems.push({
      key: 'manage',
      label: user.role === 'GVCN' ? 'Giáo viên' : 'Quản lý lớp',
      shortLabel: user.role === 'GVCN' ? 'Giáo viên' : 'Quản lý',
      icon: Shield,
    });
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-20 text-slate-900 dark:bg-slate-950 dark:text-slate-100 lg:pb-10">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex h-13 max-w-7xl items-center justify-between gap-4 px-4 lg:hidden">
          <span className="truncate text-base font-bold text-slate-900 dark:text-white">
            {classInfo.className}
          </span>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white whitespace-nowrap shrink-0"
          >
            <LogOut className="h-4 w-4" />
            <span>Thoát</span>
          </button>
        </div>

        <div className="mx-auto hidden h-16 max-w-7xl items-center justify-between gap-8 px-6 lg:flex">
          <a
            href="#overview"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('overview');
            }}
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            {classInfo.className}
          </a>

          <nav className="flex items-center gap-6" aria-label="Điều hướng chính">
            {navItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`min-h-[44px] border-b-2 px-1 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === item.key
                    ? 'border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400'
                    : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:py-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-800 dark:text-slate-200">{user.name}</span> ·{' '}
            {formatRoleLabel(user.role, user.customTitle)}
            {user.group ? ` · Tổ ${user.group}` : ''}
          </p>
          <ThemeToggle theme={theme} onChange={setTheme} />
        </div>

        {activeTab === 'overview' && (
          <OverviewTab
            user={user}
            classInfo={classInfo}
            students={students}
            violations={violations}
            reminders={reminders}
            canRecord={canRecord}
            onOpenNewViolation={() => setViolationSheetOpen(true)}
            onNavigate={(tab) => setActiveTab(tab)}
            onPreviewPhoto={(src, caption) => setLightbox({ src, caption })}
          />
        )}

        {activeTab === 'violations' && (
          <ViolationsTab
            user={user}
            groupCount={classInfo.groupCount}
            violations={violations}
            canRecord={canRecord}
            isManager={isManager}
            onOpenNewViolation={() => setViolationSheetOpen(true)}
            onPreviewPhoto={(src, caption) => setLightbox({ src, caption })}
            onUpdated={(updated) =>
              setViolations((prev) => prev.map((v) => (v.id === updated.id ? updated : v)))
            }
            onDeleted={(id) =>
              setViolations((prev) => prev.filter((v) => v.id !== id))
            }
          />
        )}

        {activeTab === 'weekly' && (
          <WeeklySummaryTab
            violations={violations}
            reminders={reminders}
            canManageReminders={canManageReminders}
            onReminderUpserted={(item) =>
              setReminders((prev) =>
                prev.some((r) => r.id === item.id)
                  ? prev.map((r) => (r.id === item.id ? item : r))
                  : [item, ...prev],
              )
            }
            onReminderDeleted={(id) =>
              setReminders((prev) => prev.filter((r) => r.id !== id))
            }
          />
        )}

        {activeTab === 'chat' && (
          <ChatTab
            user={user}
            messages={messages}
            onMessageCreated={(msg) =>
              setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]))
            }
            onPreviewPhoto={(src, caption) => setLightbox({ src, caption })}
          />
        )}

        {activeTab === 'manage' && isManager && (
          <ManagementTab
            user={user}
            classInfo={classInfo}
            students={students}
            onClassUpdated={setClassInfo}
            onStudentCreated={(created) =>
              setStudents((prev) =>
                prev.some((s) => s.id === created.id) ? prev : [...prev, created],
              )
            }
            onStudentUpdated={(updated) =>
              setStudents((prev) => prev.map((s) => (s.id === updated.id ? updated : s)))
            }
            onStudentDeleted={(id) =>
              setStudents((prev) => prev.filter((s) => s.id !== id))
            }
          />
        )}

        <div className="mt-8 flex justify-end">
          <span className="text-xs font-medium tracking-wide text-slate-400 dark:text-slate-500">
            Cre Gia Bao
          </span>
        </div>
      </main>

      <nav
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe dark:border-slate-800 dark:bg-slate-900/95 lg:hidden"
        aria-label="Điều hướng di động"
      >
        <div
          className={`grid h-16 items-center ${
            navItems.length === 5 ? 'grid-cols-5' : 'grid-cols-4'
          }`}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 px-1 transition-colors ${
                  isActive
                    ? 'text-blue-700 dark:text-blue-400'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={isActive ? 2.4 : 1.9} />
                <span className="truncate text-[11px] font-medium tracking-tight">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {canRecord && (
        <ViolationSheet
          open={violationSheetOpen}
          groupCount={classInfo.groupCount}
          students={students}
          defaultGroup={user.role === 'TO_TRUONG' ? user.group : null}
          onClose={() => setViolationSheetOpen(false)}
          onCreated={(created) =>
            setViolations((prev) =>
              prev.some((v) => v.id === created.id) ? prev : [created, ...prev],
            )
          }
        />
      )}

      <PhotoLightbox
        src={lightbox?.src ?? null}
        caption={lightbox?.caption}
        onClose={() => setLightbox(null)}
      />
    </div>
  );
}
