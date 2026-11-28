import { KeyRound, ShieldCheck, UserCheck, UserPlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  claimTeacherPasscode,
  loginByAccount,
  loginStudentByCode,
  loginTeacher,
  registerStudentAccount,
  type AuthStatusResponse,
} from '../api';
import { getGroupNumbers, type SessionUser, type ThemeMode } from '../types';
import { ThemeToggle } from './ThemeToggle';

interface LoginViewProps {
  authStatus: AuthStatusResponse;
  theme: ThemeMode;
  onThemeChange: (next: ThemeMode) => void;
  onAuthenticated: (user: SessionUser) => void;
}

type PrimaryTab = 'login' | 'register';
type LoginSubMode = 'code' | 'account' | 'teacher';
type RegisterSubMode = 'join_code' | 'activate_student' | 'teacher_claim';

export function LoginView({
  authStatus,
  theme,
  onThemeChange,
  onAuthenticated,
}: LoginViewProps) {
  const [primaryTab, setPrimaryTab] = useState<PrimaryTab>(
    authStatus.teacherClaimed ? 'login' : 'register',
  );
  const [loginMode, setLoginMode] = useState<LoginSubMode>('code');
  const [registerMode, setRegisterMode] = useState<RegisterSubMode>(
    authStatus.teacherClaimed ? 'join_code' : 'teacher_claim',
  );

  // Login states
  const [studentCode, setStudentCode] = useState('');
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [teacherPasscode, setTeacherPasscode] = useState('');

  // Register states
  const [regJoinCode, setRegJoinCode] = useState('');
  const [regStudentCode, setRegStudentCode] = useState('');
  const [regName, setRegName] = useState('');
  const [regGroup, setRegGroup] = useState<number>(1);
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [teacherName, setTeacherName] = useState(authStatus.teacherName || 'Giáo viên chủ nhiệm');
  const [claimPasscode, setClaimPasscode] = useState('');
  const [claimConfirm, setClaimConfirm] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const groupNumbers = getGroupNumbers(authStatus.groupCount || 3);

  async function handleLoginSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (loginMode === 'code') {
      const cleaned = studentCode.trim();
      if (!cleaned) {
        setError('Vui lòng nhập mã học sinh do giáo viên cung cấp.');
        return;
      }
      setLoading(true);
      try {
        const { user } = await loginStudentByCode(cleaned);
        onAuthenticated(user);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Đăng nhập thất bại.');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (loginMode === 'account') {
      if (!loginUsername.trim() || !loginPassword) {
        setError('Vui lòng nhập tên đăng nhập và mật khẩu.');
        return;
      }
      setLoading(true);
      try {
        const { user } = await loginByAccount(loginUsername.trim(), loginPassword);
        onAuthenticated(user);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Đăng nhập thất bại.');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!authStatus.teacherClaimed) {
      setError('Chưa có mật khẩu giáo viên. Hãy chuyển sang mục Đăng ký để tạo mật khẩu lần đầu.');
      return;
    }
    if (!teacherPasscode.trim()) {
      setError('Vui lòng nhập mật khẩu giáo viên.');
      return;
    }
    setLoading(true);
    try {
      const { user } = await loginTeacher(teacherPasscode.trim());
      onAuthenticated(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng nhập thất bại.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRegisterSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (registerMode === 'teacher_claim') {
      if (claimPasscode.trim().length < 4) {
        setError('Mật khẩu giáo viên cần ít nhất 4 ký tự.');
        return;
      }
      if (claimPasscode.trim() !== claimConfirm.trim()) {
        setError('Xác nhận mật khẩu giáo viên chưa khớp.');
        return;
      }
      setLoading(true);
      try {
        const res = await claimTeacherPasscode(claimPasscode.trim(), teacherName.trim());
        onAuthenticated(res.user);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Đăng ký giáo viên thất bại.');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!regUsername.trim() || !regPassword) {
      setError('Vui lòng nhập tên đăng nhập và mật khẩu.');
      return;
    }
    if (regPassword.length < 4) {
      setError('Mật khẩu cần ít nhất 4 ký tự.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setError('Xác nhận mật khẩu chưa khớp.');
      return;
    }

    if (registerMode === 'activate_student') {
      if (!regStudentCode.trim()) {
        setError('Vui lòng nhập mã học sinh do giáo viên cung cấp.');
        return;
      }
      setLoading(true);
      try {
        const res = await registerStudentAccount({
          studentCode: regStudentCode.trim(),
          username: regUsername.trim(),
          password: regPassword,
        });
        onAuthenticated(res.user);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Đăng ký tài khoản thất bại.');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!regJoinCode.trim()) {
      setError('Vui lòng nhập mã tham gia lớp do giáo viên cung cấp.');
      return;
    }
    if (!regName.trim()) {
      setError('Vui lòng nhập họ và tên học sinh.');
      return;
    }
    setLoading(true);
    try {
      const res = await registerStudentAccount({
        classJoinCode: regJoinCode.trim(),
        name: regName.trim(),
        group: regGroup,
        username: regUsername.trim(),
        password: regPassword,
      });
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng ký thất bại.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-6 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto mb-4 flex w-full max-w-5xl items-center justify-between gap-4">
        <span className="text-sm font-semibold text-slate-600 dark:text-slate-400">
          {authStatus.className} · {authStatus.schoolYear}
        </span>
        <ThemeToggle theme={theme} onChange={onThemeChange} />
      </div>

      <div className="mx-auto grid w-full max-w-5xl items-stretch gap-6 lg:grid-cols-12 lg:gap-8">
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 sm:p-8 lg:col-span-6">
          <div>
            <p className="text-sm font-medium text-blue-700 dark:text-blue-400">
              {authStatus.className} · Năm học {authStatus.schoolYear}
            </p>
            <h1 className="mt-3 text-balance text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
              Sổ Nề Nếp & Theo Dõi Vi Phạm Lớp Học
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-600 dark:text-slate-400">
              Cập nhật vi phạm theo thời gian thực ngay trên điện thoại. Học sinh có thể đăng ký
              tài khoản bằng mã lớp hoặc vào nhanh bằng mã học sinh do giáo viên cung cấp.
            </p>
          </div>

          <div className="mt-8 space-y-4 border-t border-slate-100 pt-6 dark:border-slate-800">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400">
                <UserCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Đăng nhập nhanh hoặc Tạo tài khoản
                </h2>
                <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
                  Dùng mã học sinh có sẵn hoặc đăng ký tên đăng nhập & mật khẩu riêng với mã lớp.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Phân quyền rõ ràng & An toàn
                </h2>
                <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
                  Học sinh không thể tự ghi vi phạm; chỉ Giáo viên và Ban cán sự được cấp quyền mới
                  được ghi nhận và tổng hợp tuần.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-center rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 sm:p-8 lg:col-span-6">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => {
                setPrimaryTab('login');
                setError(null);
              }}
              className={`min-h-[44px] rounded-lg px-3 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
                primaryTab === 'login'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => {
                setPrimaryTab('register');
                setError(null);
              }}
              className={`min-h-[44px] rounded-lg px-3 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
                primaryTab === 'register'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Đăng ký
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
            >
              {error}
            </div>
          )}

          {primaryTab === 'login' ? (
            <form onSubmit={handleLoginSubmit} className="mt-5 space-y-4">
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                {(
                  [
                    { id: 'code', label: 'Mã học sinh' },
                    { id: 'account', label: 'Tài khoản' },
                    { id: 'teacher', label: 'Giáo viên' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setLoginMode(item.id);
                      setError(null);
                    }}
                    className={`min-h-[38px] rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      loginMode === item.id
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {loginMode === 'code' && (
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                    Vào nhanh bằng mã học sinh
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Nhập mã do Giáo viên hoặc Lớp trưởng cấp để nhận đúng vai trò của bạn.
                  </p>
                  <label
                    htmlFor="student-code"
                    className="mt-4 block text-sm font-medium text-slate-800 dark:text-slate-200"
                  >
                    Mã học sinh
                  </label>
                  <input
                    id="student-code"
                    type="text"
                    autoComplete="off"
                    autoCapitalize="characters"
                    placeholder="Ví dụ: 7A301"
                    value={studentCode}
                    onChange={(e) => setStudentCode(e.target.value.toUpperCase())}
                    className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-4 font-mono text-base font-medium tracking-wider text-slate-900 placeholder:font-sans placeholder:tracking-normal placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500"
                  />
                </div>
              )}

              {loginMode === 'account' && (
                <div className="space-y-4">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                      Đăng nhập bằng tài khoản
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Dành cho học sinh và ban cán sự đã đăng ký tên đăng nhập & mật khẩu.
                    </p>
                  </div>
                  <div>
                    <label
                      htmlFor="login-username"
                      className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                    >
                      Tên đăng nhập
                    </label>
                    <input
                      id="login-username"
                      type="text"
                      autoComplete="username"
                      placeholder="Nhập tên đăng nhập"
                      value={loginUsername}
                      onChange={(e) => setLoginUsername(e.target.value)}
                      className="mt-1.5 min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-4 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="login-password"
                      className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                    >
                      Mật khẩu
                    </label>
                    <input
                      id="login-password"
                      type="password"
                      autoComplete="current-password"
                      placeholder="Nhập mật khẩu"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      className="mt-1.5 min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-4 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                </div>
              )}

              {loginMode === 'teacher' && (
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                    Đăng nhập Giáo viên chủ nhiệm
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Truy cập khu vực riêng để quản lý danh sách lớp, cấp mã và phân công chức vụ.
                  </p>
                  <label
                    htmlFor="teacher-passcode"
                    className="mt-4 block text-sm font-medium text-slate-800 dark:text-slate-200"
                  >
                    Mật khẩu giáo viên
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="teacher-passcode"
                      type="password"
                      value={teacherPasscode}
                      onChange={(e) => setTeacherPasscode(e.target.value)}
                      placeholder="Nhập mật khẩu giáo viên"
                      className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-4 pr-11 text-base text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                    <KeyRound className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-blue-700 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
              >
                {loading ? 'Đang đăng nhập...' : 'Đăng nhập vào lớp'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="mt-5 space-y-4">
              <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setRegisterMode('join_code');
                    setError(null);
                  }}
                  className={`min-h-[38px] flex-1 rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    registerMode === 'join_code'
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  Học sinh mới (Mã lớp)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRegisterMode('activate_student');
                    setError(null);
                  }}
                  className={`min-h-[38px] flex-1 rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    registerMode === 'activate_student'
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  Có mã học sinh
                </button>
                {!authStatus.teacherClaimed && (
                  <button
                    type="button"
                    onClick={() => {
                      setRegisterMode('teacher_claim');
                      setError(null);
                    }}
                    className={`min-h-[38px] flex-1 rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      registerMode === 'teacher_claim'
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    Giáo viên
                  </button>
                )}
              </div>

              {registerMode === 'teacher_claim' ? (
                <div className="space-y-3.5">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                      Đăng ký Giáo viên chủ nhiệm (lần đầu)
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Tạo mật khẩu quản trị cho Giáo viên chủ nhiệm để quản lý lớp.
                    </p>
                  </div>
                  <div>
                    <label
                      htmlFor="reg-teacher-name"
                      className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                    >
                      Tên giáo viên chủ nhiệm
                    </label>
                    <input
                      id="reg-teacher-name"
                      type="text"
                      value={teacherName}
                      onChange={(e) => setTeacherName(e.target.value)}
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="claim-pass"
                      className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                    >
                      Tạo mật khẩu (tối thiểu 4 ký tự)
                    </label>
                    <input
                      id="claim-pass"
                      type="password"
                      value={claimPasscode}
                      onChange={(e) => setClaimPasscode(e.target.value)}
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="claim-confirm"
                      className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                    >
                      Xác nhận mật khẩu
                    </label>
                    <input
                      id="claim-confirm"
                      type="password"
                      value={claimConfirm}
                      onChange={(e) => setClaimConfirm(e.target.value)}
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {registerMode === 'join_code' ? (
                    <>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="reg-join-code"
                            className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                          >
                            Mã tham gia lớp
                          </label>
                          <input
                            id="reg-join-code"
                            type="text"
                            placeholder="Do giáo viên cấp"
                            value={regJoinCode}
                            onChange={(e) => setRegJoinCode(e.target.value.toUpperCase())}
                            className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm uppercase text-slate-900 placeholder:font-sans placeholder:normal-case focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="reg-group"
                            className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                          >
                            Tổ
                          </label>
                          <select
                            id="reg-group"
                            value={regGroup}
                            onChange={(e) => setRegGroup(Number(e.target.value))}
                            className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                          >
                            {groupNumbers.map((g) => (
                              <option key={g} value={g}>
                                Tổ {g}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="reg-name"
                          className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                        >
                          Họ và tên học sinh
                        </label>
                        <input
                          id="reg-name"
                          type="text"
                          placeholder="Ví dụ: Nguyễn Minh Anh"
                          value={regName}
                          onChange={(e) => setRegName(e.target.value)}
                          className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        />
                      </div>
                    </>
                  ) : (
                    <div>
                      <label
                        htmlFor="reg-student-code"
                        className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                      >
                        Mã học sinh hiện có
                      </label>
                      <input
                        id="reg-student-code"
                        type="text"
                        placeholder="Ví dụ: 7A301"
                        value={regStudentCode}
                        onChange={(e) => setRegStudentCode(e.target.value.toUpperCase())}
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm uppercase text-slate-900 placeholder:font-sans placeholder:normal-case focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="reg-username"
                      className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                    >
                      Tên đăng nhập
                    </label>
                    <input
                      id="reg-username"
                      type="text"
                      autoComplete="username"
                      placeholder="3–30 ký tự không dấu (vd: minhanh7a3)"
                      value={regUsername}
                      onChange={(e) => setRegUsername(e.target.value)}
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="reg-pass"
                        className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                      >
                        Mật khẩu
                      </label>
                      <input
                        id="reg-pass"
                        type="password"
                        autoComplete="new-password"
                        placeholder="Từ 4 ký tự"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="reg-confirm"
                        className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                      >
                        Nhập lại mật khẩu
                      </label>
                      <input
                        id="reg-confirm"
                        type="password"
                        autoComplete="new-password"
                        placeholder="Xác nhận"
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                    </div>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 dark:bg-blue-700 dark:hover:bg-blue-600"
              >
                <UserPlus className="h-4 w-4" />
                <span>{loading ? 'Đang tạo tài khoản...' : 'Đăng ký & Vào lớp'}</span>
              </button>
            </form>
          )}
        </div>
      </div>

      <footer className="mx-auto mt-6 flex w-full max-w-5xl justify-end">
        <span className="text-xs font-medium tracking-wide text-slate-400 dark:text-slate-500">
          Cre Gia Bao
        </span>
      </footer>
    </div>
  );
}
