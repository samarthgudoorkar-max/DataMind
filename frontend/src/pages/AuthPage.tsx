import { AlertCircle, ArrowLeft } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { DataMindMark } from '../components/brand/DataMindMark';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { useThemeSync } from '../hooks/useTheme';
import { DataMindApiError } from '../services/apiClient';
import { loginUser, signupUser } from '../services/authApi';
import { useAuthStore } from '../stores/useAuthStore';

interface AuthPageProps {
  mode: 'login' | 'signup';
}

export function AuthPage({ mode }: AuthPageProps) {
  useThemeSync();
  const navigate = useNavigate();
  const location = useLocation();
  const { token, user, setSession } = useAuthStore();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (token && user) {
    return <Navigate to="/app" replace />;
  }

  const fromPath =
    (location.state as { from?: string } | null)?.from || '/app';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!email.trim() || !password) {
      setErrorMessage('Please enter your email and password.');
      return;
    }
    if (mode === 'signup' && password.length < 8) {
      setErrorMessage('Password must be at least 8 characters long.');
      return;
    }

    setSubmitting(true);
    try {
      const response =
        mode === 'signup'
          ? await signupUser({
              email: email.trim(),
              password,
              display_name: displayName.trim() || undefined,
            })
          : await loginUser({ email: email.trim(), password });
      setSession(response.access_token, response.user);
      navigate(fromPath, { replace: true });
    } catch (err) {
      if (err instanceof DataMindApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Authentication failed. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[var(--bg-canvas)] px-4 py-12 text-[var(--text-primary)]">
      <div className="mx-auto w-full max-w-md">
        <Link
          to="/"
          className="mb-8 inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to DataMind
        </Link>

        <Card className="p-8">
          <div className="mb-6 flex items-center gap-3">
            <DataMindMark size={28} />
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                {mode === 'signup' ? 'Create your workspace' : 'Sign in to DataMind'}
              </h1>
              <p className="text-xs text-[var(--text-secondary)]">
                {mode === 'signup'
                  ? 'Start uploading datasets and inspecting insights.'
                  : 'Access your datasets, analyses, and saved reports.'}
              </p>
            </div>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            {mode === 'signup' ? (
              <div>
                <label
                  htmlFor="auth-display-name"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Full name
                </label>
                <input
                  id="auth-display-name"
                  type="text"
                  autoComplete="name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="mt-1.5 w-full rounded-md border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-[13px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            ) : null}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Email address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="mt-1.5 w-full rounded-md border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-[13px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'signup' ? 'At least 8 characters' : 'Enter your password'}
                className="mt-1.5 w-full rounded-md border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-[13px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            {errorMessage ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-[var(--error)]/40 bg-[var(--error-soft)] p-3 text-xs text-[var(--error)]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            ) : null}

            <Button
              type="submit"
              variant="primary"
              disabled={submitting}
              className="mt-2 w-full py-2.5"
            >
              {submitting
                ? mode === 'signup'
                  ? 'Creating workspace...'
                  : 'Signing in...'
                : mode === 'signup'
                  ? 'Get started'
                  : 'Sign in'}
            </Button>
          </form>

          <p className="mt-6 border-t border-[var(--border)] pt-5 text-center text-xs text-[var(--text-secondary)]">
            {mode === 'signup' ? (
              <>
                Already have an account?{' '}
                <Link to="/login" className="font-medium text-[var(--accent)] hover:underline">
                  Sign in
                </Link>
              </>
            ) : (
              <>
                New to DataMind?{' '}
                <Link to="/signup" className="font-medium text-[var(--accent)] hover:underline">
                  Get started
                </Link>
              </>
            )}
          </p>
        </Card>
      </div>
    </div>
  );
}
