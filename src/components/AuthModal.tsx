import React, { useEffect, useState } from 'react';
import { sendEmailVerification } from 'firebase/auth';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Lock,
  Mail,
  RefreshCw,
  UserPlus,
  X,
} from 'lucide-react';
import { UserProfile } from '../types';
import {
  auth,
  CaseMindAuthError,
  formatAuthError,
  registerWithEmail,
  resetPassword,
  signInWithEmail,
  signInWithGoogle,
  verifyAndCompleteSignIn,
} from '../lib/firebase';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLogin: (user: UserProfile) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, onLogin }) => {
  const [authMode, setAuthMode] = useState<'LOGIN' | 'SIGNUP'>('LOGIN');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [offerRedirectFallback, setOfferRedirectFallback] = useState(false);
  const [verificationPending, setVerificationPending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  if (!isOpen) return null;

  const clearMessages = () => {
    setError(null);
    setNotice(null);
    setOfferRedirectFallback(false);
  };

  const showError = (reason: unknown) => {
    if (reason instanceof CaseMindAuthError) {
      setError(reason.message);
      if (reason.code === 'auth/popup-blocked') {
        setOfferRedirectFallback(true);
      }
      if (reason.code === 'email-not-verified') {
        setVerificationPending(true);
      }
      return;
    }
    setError(formatAuthError(reason));
  };

  const handleEmailSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    clearMessages();

    if (authMode === 'SIGNUP' && name.trim().length < 3) {
      setError('Enter your full name (at least 3 characters).');
      return;
    }
    if (!email.trim() || !password) {
      setError('Enter your email address and password.');
      return;
    }
    if (authMode === 'SIGNUP' && password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setIsLoading(true);
    try {
      if (authMode === 'SIGNUP') {
        await registerWithEmail(name, email, password);
        setVerificationPending(true);
        setResendCooldown(60);
        setNotice('Verification email sent. Please check your inbox and spam folder.');
        setAuthMode('LOGIN');
        setPassword('');
      } else {
        const user = await signInWithEmail(email, password);
        setVerificationPending(false);
        onLogin(user);
        onClose();
      }
    } catch (reason) {
      showError(reason);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendVerification = async () => {
    clearMessages();
    const currentUser = auth.currentUser;
    if (!currentUser) {
      setError('Sign in with your email and password first to resend the verification email.');
      return;
    }
    if (resendCooldown > 0) return;

    setIsLoading(true);
    try {
      await sendEmailVerification(currentUser);
      setResendCooldown(60);
      setNotice('Verification email sent. Please check your inbox and spam folder.');
    } catch (reason) {
      showError(reason);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCheckVerified = async () => {
    clearMessages();
    setIsLoading(true);
    try {
      const profile = await verifyAndCompleteSignIn();
      setVerificationPending(false);
      onLogin(profile);
      onClose();
    } catch (reason) {
      showError(reason);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async (useRedirect = false) => {
    clearMessages();
    setIsLoading(true);
    try {
      const user = await signInWithGoogle(useRedirect);
      if (user) {
        setVerificationPending(false);
        onLogin(user);
        onClose();
      }
    } catch (reason) {
      showError(reason);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    clearMessages();
    if (!email.trim()) {
      setError('Enter your email address first so we can send a password reset link.');
      return;
    }

    setIsLoading(true);
    try {
      await resetPassword(email);
      setNotice('If an account exists for this address, a password reset link has been sent.');
    } catch (reason) {
      showError(reason);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-[var(--cm-bg-card)] border border-[var(--cm-border-strong)] rounded-2xl max-w-md w-full p-6 sm:p-7 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-[var(--cm-border)] pb-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#6366F1]/15 border border-[#6366F1]/30 flex items-center justify-center text-[#818CF8]">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[var(--cm-text-primary)]">
                {authMode === 'LOGIN' ? 'Sign In to CaseMind' : 'Create CaseMind Account'}
              </h3>
              <p className="text-[11px] text-[var(--cm-text-muted)]">
                Verified Firebase Authentication & RBAC
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close sign-in dialog"
            className="p-1.5 rounded-lg text-[var(--cm-text-muted)] hover:text-[var(--cm-text-primary)] hover:bg-[var(--cm-bg-elevated)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex rounded-xl bg-[var(--cm-bg-secondary)] p-1 border border-[var(--cm-border)]">
          {(['LOGIN', 'SIGNUP'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => {
                setAuthMode(mode);
                clearMessages();
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                authMode === mode
                  ? 'bg-[#6366F1] text-white'
                  : 'text-[var(--cm-text-secondary)] hover:text-[var(--cm-text-primary)]'
              }`}
            >
              {mode === 'LOGIN' ? 'Sign In' : 'Create Account'}
            </button>
          ))}
        </div>

        {error && (
          <div
            role="alert"
            className="p-3 bg-[#EF4444]/15 border border-[#EF4444]/35 rounded-xl text-xs text-[#F87171] space-y-2"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
            {offerRedirectFallback && (
              <button
                type="button"
                onClick={() => handleGoogleSignIn(true)}
                className="w-full py-1.5 px-3 rounded-lg bg-[#EF4444]/20 hover:bg-[#EF4444]/30 text-white font-semibold text-[11px] cursor-pointer"
              >
                Use Redirect Sign-In Instead
              </button>
            )}
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="p-3 bg-[#22C55E]/15 border border-[#22C55E]/35 rounded-xl text-xs text-[#4ADE80] flex items-start gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{notice}</span>
          </div>
        )}

        {/* Email Verification Recovery Panel */}
        {verificationPending && auth.currentUser && (
          <div className="p-4 rounded-xl bg-[#38BDF8]/10 border border-[#38BDF8]/30 space-y-3 text-xs">
            <div className="flex items-center gap-2 font-semibold text-[#38BDF8]">
              <Mail className="w-4 h-4 shrink-0" />
              <span>Email Verification Required ({auth.currentUser.email})</span>
            </div>
            <p className="text-[var(--cm-text-secondary)] leading-relaxed">
              Click the verification link sent to your email, then click below to refresh your session.
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={handleCheckVerified}
                disabled={isLoading}
                className="flex-1 py-2 px-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#05070B] font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>I&apos;ve verified my email</span>
              </button>
              <button
                type="button"
                onClick={handleResendVerification}
                disabled={isLoading || resendCooldown > 0}
                className="flex-1 py-2 px-3 rounded-lg bg-[var(--cm-bg-secondary)] hover:bg-[var(--cm-bg-elevated)] border border-[var(--cm-border-strong)] text-[var(--cm-text-primary)] font-semibold disabled:opacity-50 cursor-pointer"
              >
                {resendCooldown > 0
                  ? `Resend in ${resendCooldown}s`
                  : 'Resend Verification Email'}
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleEmailSubmit} className="space-y-3.5 text-xs">
          {authMode === 'SIGNUP' && (
            <div>
              <label
                htmlFor="signup-name"
                className="font-mono text-[11px] text-[var(--cm-text-secondary)] uppercase block mb-1"
              >
                Full Name
              </label>
              <input
                id="signup-name"
                autoComplete="name"
                required
                minLength={3}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] rounded-lg text-[var(--cm-text-primary)] focus:outline-none focus:border-[#6366F1]"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="font-mono text-[11px] text-[var(--cm-text-secondary)] uppercase block mb-1"
            >
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] rounded-lg text-[var(--cm-text-primary)] focus:outline-none focus:border-[#6366F1]"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="font-mono text-[11px] text-[var(--cm-text-secondary)] uppercase block mb-1"
            >
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              autoComplete={authMode === 'LOGIN' ? 'current-password' : 'new-password'}
              required
              minLength={authMode === 'SIGNUP' ? 6 : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] rounded-lg text-[var(--cm-text-primary)] focus:outline-none focus:border-[#6366F1]"
            />
          </div>

          {authMode === 'LOGIN' && (
            <button
              type="button"
              onClick={handlePasswordReset}
              disabled={isLoading}
              className="text-xs text-[#38BDF8] hover:underline disabled:opacity-50 cursor-pointer"
            >
              Forgot password?
            </button>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-2.5 bg-[#6366F1] hover:bg-[#5558E6] text-white font-semibold text-xs rounded-lg flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            <span>
              {isLoading
                ? 'Please wait…'
                : authMode === 'LOGIN'
                ? 'Sign In'
                : 'Create Account & Verify Email'}
            </span>
            {authMode === 'LOGIN' ? (
              <ArrowRight className="w-3.5 h-3.5" />
            ) : (
              <UserPlus className="w-3.5 h-3.5" />
            )}
          </button>
        </form>

        <div className="relative flex items-center justify-center">
          <div className="border-t border-[var(--cm-border)] w-full" />
          <span className="bg-[var(--cm-bg-card)] px-3 text-[10px] font-mono text-[var(--cm-text-muted)] uppercase shrink-0">
            Or continue with
          </span>
          <div className="border-t border-[var(--cm-border)] w-full" />
        </div>

        <button
          type="button"
          onClick={() => handleGoogleSignIn(false)}
          disabled={isLoading}
          className="w-full py-2.5 px-4 rounded-lg bg-[var(--cm-bg-secondary)] hover:bg-[var(--cm-bg-elevated)] border border-[var(--cm-border-strong)] text-[var(--cm-text-primary)] text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
        >
          <span className="text-sm font-bold text-[#38BDF8]">G</span>
          <span>Continue with Google</span>
        </button>

        <p className="text-[11px] text-center text-[var(--cm-text-muted)] leading-relaxed">
          Email accounts require verification before accessing protected data. New accounts start with the read-only{' '}
          <strong className="font-mono text-[var(--cm-text-secondary)]">VIEWER</strong> role.
        </p>
      </div>
    </div>
  );
};
