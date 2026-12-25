import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import {
  fetchAdminStatus,
  loginAdmin,
  setupInitialAdmin,
  type AdminSession,
} from '../services/settingsApi';

interface AdminLoginPageProps {
  onLoginSuccess: (session: AdminSession) => void;
  onNavigateHome: () => void;
}

export function AdminLoginPage({
  onLoginSuccess,
  onNavigateHome,
}: AdminLoginPageProps) {
  const [needsInitialSetup, setNeedsInitialSetup] = useState(false);
  const [statusLoaded, setStatusLoaded] = useState(false);

  // Login form state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Controlled one-time preview setup state (locked once claimed or when Supabase/env secrets are configured)
  const [setupUsername, setSetupUsername] = useState('');
  const [setupEmail, setSetupEmail] = useState('');
  const [setupPassword, setSetupPassword] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let active = true;
    fetchAdminStatus()
      .then((res) => {
        if (active) {
          setNeedsInitialSetup(Boolean(res.needsInitialSetup));
          setStatusLoaded(true);
        }
      })
      .catch(() => {
        if (active) {
          setStatusLoaded(true);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!identifier.trim() || !password) {
      setErrorMessage('Please enter both Username / Email ID and Password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const session = await loginAdmin({
        identifier: identifier.trim(),
        password,
      });
      onLoginSuccess(session);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Invalid administrator credentials.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInitialSetupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!setupUsername.trim() || !setupEmail.trim() || !setupPassword) {
      setErrorMessage('Please fill in Username, Email ID, and Password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const session = await setupInitialAdmin({
        username: setupUsername.trim(),
        email: setupEmail.trim(),
        password: setupPassword,
      });
      onLoginSuccess(session);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to complete administrator initialization.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0A192F] text-white flex flex-col">
      <header className="border-b border-white/10 bg-[#071326]">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={onNavigateHome}
            className="flex items-center cursor-pointer border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C169] rounded-md"
            aria-label="Back to Punjab Lottery Tickets Buy"
          >
            <img
              src="/assets/aistudio/Punjab_Lottery_Gold_Emblem_82663281.png"
              alt="Punjab Lottery Tickets Buy"
              referrerPolicy="no-referrer"
              className="h-10 w-auto object-contain sm:h-12"
            />
          </button>

          <button
            type="button"
            onClick={onNavigateHome}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C169] whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Back to Website</span>
          </button>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-md rounded-2xl border border-[#D4AF37]/30 bg-white p-6 text-[#0A192F] shadow-2xl sm:p-8">
          <div className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#0A192F] text-[#E5C169]">
              {needsInitialSetup ? (
                <ShieldCheck className="h-6 w-6" aria-hidden="true" />
              ) : (
                <Lock className="h-6 w-6" aria-hidden="true" />
              )}
            </div>
            <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-[#0A192F]">
              {needsInitialSetup
                ? 'Initial Administrator Setup'
                : 'Admin Panel Login'}
            </h1>
            <p className="mt-1.5 text-xs text-slate-600 sm:text-sm">
              {needsInitialSetup
                ? 'Set the authorized administrator credentials once to lock and activate the Admin Panel.'
                : 'Authorized administrator access only.'}
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800 sm:text-sm"
            >
              {errorMessage}
            </div>
          )}

          {!statusLoaded ? (
            <div className="mt-8 py-6 text-center text-sm text-slate-500">
              Checking administrator authentication...
            </div>
          ) : needsInitialSetup ? (
            <form
              onSubmit={handleInitialSetupSubmit}
              className="mt-6 space-y-4"
              noValidate
            >
              <div>
                <label
                  htmlFor="setup-username"
                  className="block text-xs font-semibold text-[#0A192F] sm:text-sm"
                >
                  Admin Username
                </label>
                <input
                  id="setup-username"
                  type="text"
                  value={setupUsername}
                  onChange={(e) => setSetupUsername(e.target.value)}
                  autoComplete="username"
                  required
                  placeholder="Enter admin username"
                  className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0A192F] placeholder:text-slate-400 focus:border-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
                />
              </div>

              <div>
                <label
                  htmlFor="setup-email"
                  className="block text-xs font-semibold text-[#0A192F] sm:text-sm"
                >
                  Admin Email ID
                </label>
                <input
                  id="setup-email"
                  type="email"
                  value={setupEmail}
                  onChange={(e) => setSetupEmail(e.target.value)}
                  autoComplete="email"
                  required
                  placeholder="Enter admin email address"
                  className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0A192F] placeholder:text-slate-400 focus:border-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
                />
              </div>

              <div>
                <label
                  htmlFor="setup-password"
                  className="block text-xs font-semibold text-[#0A192F] sm:text-sm"
                >
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="setup-password"
                    type={showPassword ? 'text' : 'password'}
                    value={setupPassword}
                    onChange={(e) => setSetupPassword(e.target.value)}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    placeholder="Minimum 8 characters"
                    className="block w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-3.5 pr-11 text-sm text-[#0A192F] placeholder:text-slate-400 focus:border-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? 'Hide password' : 'Show password'
                    }
                    className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:text-[#0A192F]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-2 inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center rounded-xl bg-[#0A192F] px-5 py-2.5 text-sm font-bold tracking-wide text-[#E5C169] shadow-sm transition-colors hover:bg-[#13294B] disabled:cursor-not-allowed disabled:opacity-65"
              >
                {isSubmitting ? 'INITIALIZING...' : 'INITIALIZE ADMIN'}
              </button>
            </form>
          ) : (
            <form
              onSubmit={handleLoginSubmit}
              className="mt-6 space-y-4"
              noValidate
            >
              <div>
                <label
                  htmlFor="admin-identifier"
                  className="block text-xs font-semibold text-[#0A192F] sm:text-sm"
                >
                  Username / Email ID
                </label>
                <input
                  id="admin-identifier"
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  autoComplete="username"
                  required
                  placeholder="Enter your username or email ID"
                  className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0A192F] placeholder:text-slate-400 focus:border-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-xs font-semibold text-[#0A192F] sm:text-sm"
                >
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                    placeholder="Enter your password"
                    className="block w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-3.5 pr-11 text-sm text-[#0A192F] placeholder:text-slate-400 focus:border-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? 'Hide password' : 'Show password'
                    }
                    className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:text-[#0A192F]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-2 inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center rounded-xl bg-[#0A192F] px-5 py-2.5 text-sm font-bold tracking-wide text-[#E5C169] shadow-sm transition-colors hover:bg-[#13294B] disabled:cursor-not-allowed disabled:opacity-65"
              >
                {isSubmitting ? 'SIGNING IN...' : 'LOGIN'}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
