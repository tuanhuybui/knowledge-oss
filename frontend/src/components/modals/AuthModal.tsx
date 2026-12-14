import React from 'react';
import { Lock, X } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { AuthForm } from '../auth/AuthForm';

export const AuthModal: React.FC = () => {
  const {
    setShowAuthModal,
    authMode
  } = useWorkspace();

  const onClose = () => setShowAuthModal(false);

  return (
    <div className="fixed inset-0 bg-[var(--shadow-color)] backdrop-blur-sm z-[200] flex items-center justify-center p-6 text-[var(--text-main)]">
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl w-full max-w-sm p-8 shadow-2xl animate-in zoom-in-95 duration-200">
        <div className="flex justify-between items-center mb-8">
          <h2 className="text-xl font-bold uppercase tracking-tighter flex items-center gap-2">
            <Lock className="w-5 h-5 text-[var(--accent)]" /> 
            {authMode === 'login' ? 'Welcome Back' : 'Create Account'}
          </h2>
          <button onClick={onClose} className="text-[var(--text-dim)] hover:text-[var(--text-main)] transition-colors"><X className="w-5 h-5" /></button>
        </div>

        <AuthForm 
          initialMode={authMode} 
          onSuccess={() => setShowAuthModal(false)} 
        />
      </div>
    </div>
  );
};
