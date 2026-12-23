import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowLeft } from 'lucide-react';
import { ThemeRevealToggle } from '../components/layout/ThemeRevealToggle';
import { LucianPasswordReset } from '../features/auth/LucianPasswordReset';
import { LucianSignInCard } from '../features/auth/LucianSignInCard';
import { useAuthStore } from '../state/useAuthStore';
import '../styles/index.css';

const SignInPage: React.FC = () => {
  const { status, user, error, clearError, signIn, signOut, resetPassword, initAuth } =
    useAuthStore();

  const [mode, setMode] = useState<'signin' | 'reset'>('signin');
  const [resetInitialEmail, setResetInitialEmail] = useState('');

  useEffect(() => {
    const unsub = initAuth();
    return () => unsub();
  }, [initAuth]);

  return (
    <div
      className="min-h-screen flex flex-col justify-between px-4 py-6"
      style={{ background: 'var(--ux-page)', color: 'var(--ux-ink)' }}
    >
      <header className="w-full max-w-[440px] mx-auto flex items-center justify-between gap-3">
        <a
          href="./index.html"
          className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg transition-colors"
          style={{
            color: 'var(--ux-ink-2)',
            background: 'var(--ux-surface)',
            border: '1px solid var(--ux-line)',
          }}
        >
          <ArrowLeft size={14} />
          Quay lại Rhythm Studio
        </a>
        <ThemeRevealToggle />
      </header>

      <main className="w-full flex items-center justify-center my-auto py-6">
        {mode === 'signin' ? (
          <LucianSignInCard
            userEmail={user?.email}
            userDisplayName={user?.displayName}
            isAuthenticated={status === 'authenticated' && !!user}
            authError={error}
            onClearError={clearError}
            onSignIn={signIn}
            onSignOut={signOut}
            onForgotPassword={(email) => {
              setResetInitialEmail(email);
              setMode('reset');
            }}
          />
        ) : (
          <LucianPasswordReset
            initialEmail={resetInitialEmail}
            authError={error}
            onClearError={clearError}
            onSendReset={resetPassword}
            onBack={() => {
              clearError();
              setMode('signin');
            }}
          />
        )}
      </main>

      <footer
        className="w-full max-w-[440px] mx-auto text-center text-[11px]"
        style={{ color: 'var(--ux-ink-3)' }}
      >
        Rhythm Studio · Dữ liệu sáng tác ưu tiên lưu cục bộ trên trình duyệt
      </footer>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <SignInPage />
  </React.StrictMode>,
);
