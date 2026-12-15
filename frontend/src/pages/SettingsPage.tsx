import { LogOut, Moon, Sun, User } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { logoutUser } from '../services/authApi';
import { useAuthStore } from '../stores/useAuthStore';
import { useUiStore } from '../stores/useUiStore';
import { formatDateTime } from '../utils/format';

export function SettingsPage() {
  const navigate = useNavigate();
  const { theme, setTheme } = useUiStore();
  const { user, clearSession } = useAuthStore();

  const handleSignOut = async () => {
    await logoutUser();
    clearSession();
    navigate('/');
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[var(--border)] pb-5">
        <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
          Settings
        </h2>
        <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
          Manage your profile, interface appearance, and workspace session.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg-secondary)] text-[var(--text-secondary)]">
              <User className="h-4 w-4" strokeWidth={1.6} />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Account</h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Your signed-in DataMind profile.
              </p>
            </div>
          </div>

          <dl className="divide-y divide-[var(--border)] rounded-md border border-[var(--border)] text-xs">
            <div className="flex items-center justify-between px-4 py-3">
              <dt className="text-[var(--text-secondary)]">Name</dt>
              <dd className="font-medium text-[var(--text-primary)]">
                {user?.display_name || '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <dt className="text-[var(--text-secondary)]">Email</dt>
              <dd className="font-mono text-[var(--text-primary)]">{user?.email}</dd>
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <dt className="text-[var(--text-secondary)]">Member since</dt>
              <dd className="font-mono text-[var(--text-secondary)]">
                {formatDateTime(user?.created_at)}
              </dd>
            </div>
          </dl>

          <div className="pt-1">
            <Button variant="secondary" onClick={() => void handleSignOut()}>
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </Button>
          </div>
        </Card>

        <Card className="space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">Appearance</h3>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Switch between warm editorial light mode and dark pine mode.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button
              variant={theme === 'light' ? 'primary' : 'secondary'}
              onClick={() => setTheme('light')}
            >
              <Sun className="h-3.5 w-3.5" />
              Light Mode
            </Button>
            <Button
              variant={theme === 'dark' ? 'primary' : 'secondary'}
              onClick={() => setTheme('dark')}
            >
              <Moon className="h-3.5 w-3.5" />
              Dark Mode
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
