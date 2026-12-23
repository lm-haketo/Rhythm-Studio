import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { AuthSplitShell } from '../features/auth/AuthSplitShell';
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
    <AuthSplitShell footerNote="Rhythm Studio · Dữ liệu sáng tác ưu tiên lưu cục bộ trên trình duyệt">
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
    </AuthSplitShell>
  );
};

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <SignInPage />
  </React.StrictMode>,
);
