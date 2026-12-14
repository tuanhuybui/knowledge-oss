import React, { useState, useEffect, useCallback } from 'react';
import { Lock, Mail, Loader2, AlertCircle, CheckCircle } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { supabase } from '../../lib/supabase';
import { withAppClientKey } from '../../api/appHeaders';

interface AuthFormProps {
  initialMode?: 'login' | 'register';
  onSuccess?: () => void;
}

const AuthForm: React.FC<AuthFormProps> = React.memo(({ 
  initialMode = 'login',
  onSuccess 
}) => {
  const { lang, authMode: globalMode, setAuthMode: setGlobalMode } = useWorkspace();

  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const isVN = lang === 'Vietnamese';

  // Sync with global mode changes if needed
  useEffect(() => {
    if (globalMode && mode !== 'forgot') setMode(globalMode);
  }, [globalMode]);

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccessMsg('');

    try {
      if (!supabase) throw new Error('Supabase client not initialized');
      
      if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
        });
        if (error) throw error;
        setSuccessMsg(isVN ? 'Liên kết khôi phục đã được gửi tới email của bạn.' : 'Password reset link sent to your email.');
      } else if (mode === 'login') {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        if (onSuccess) onSuccess();
      } else {
        // Use backend API for registration to ensure emails and trials are handled
        const apiUrl = import.meta.env.VITE_API_URL || '';
        const response = await fetch(`${apiUrl}/api/auth/register`, {
          method: 'POST',
          headers: withAppClientKey({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ email, password, fullName: email.split('@')[0] })
        });
        
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error || 'Registration failed');
        }

        // Try to sign in immediately after registration
        const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        
        if (signInError) {
          if (signInError.message.includes('Email not confirmed')) {
            setError(isVN ? 'Vui lòng kiểm tra email để xác nhận tài khoản.' : 'Please check your email to confirm your account.');
            return;
          }
          throw signInError;
        }

        if (onSuccess) onSuccess();
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  }, [email, password, mode, isVN, onSuccess]);

  const handleGoogleLogin = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      if (!supabase) throw new Error('Supabase client not initialized');
      
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin
        }
      });
      
      if (error) throw error;
    } catch (err: any) {
      setError(err.message || 'Google login failed');
      setLoading(false);
    }
  }, []);

  return (
    <div className="w-full">
      {error && (
        <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-center gap-3 animate-in fade-in slide-in-from-top-2 duration-300">
          <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
          <span className="text-[11px] font-medium text-red-500">{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="mb-6 p-4 bg-[var(--accent)]/5 border border-[var(--accent)]/20 rounded-2xl flex items-center gap-3 animate-in fade-in slide-in-from-top-2 duration-300">
          <div className="w-8 h-8 rounded-full bg-[var(--accent)]/10 flex items-center justify-center shrink-0">
             <CheckCircle className="w-4 h-4 text-[var(--accent)]" />
          </div>
          <span className="text-[11px] font-bold text-[var(--text-main)] uppercase tracking-wider">{successMsg}</span>
        </div>
      )}

      {mode !== 'forgot' && (
        <div className="space-y-4 mb-6">
          <button 
            onClick={handleGoogleLogin}
            disabled={loading}
            type="button"
            className="w-full bg-[var(--surface-light)] border border-[var(--border)] text-[var(--text-main)] py-3 rounded-xl font-bold text-[11px] uppercase tracking-widest hover:bg-[var(--btn-active)] transition-all flex items-center justify-center gap-3 group"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            {isVN ? 'Tiếp tục với Google' : 'Continue with Google'}
          </button>

          <div className="flex items-center gap-4 py-2">
            <div className="h-[1px] flex-1 bg-[var(--border)] opacity-50"></div>
            <span className="text-[9px] font-bold text-[var(--text-dim)] uppercase tracking-widest">{isVN ? 'Hoặc' : 'Or'}</span>
            <div className="h-[1px] flex-1 bg-[var(--border)] opacity-50"></div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-dim)] mb-2 block">
            {isVN ? 'Địa chỉ Email' : 'Email Address'}
          </label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-dim)]" />
            <input 
              type="email" 
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              className="w-full bg-[var(--btn-active)] border border-[var(--border)] rounded-xl py-3 pl-10 pr-4 text-[16px] md:text-sm focus:border-[var(--accent)] outline-none transition-colors"
            />
          </div>
        </div>

        {mode !== 'forgot' && (
          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-dim)] block">
                {isVN ? 'Mật khẩu' : 'Password'}
              </label>
              {mode === 'login' && (
                <button 
                  type="button"
                  onClick={() => setMode('forgot')}
                  className="text-[9px] font-bold text-[var(--accent)] uppercase tracking-wider hover:underline"
                >
                  {isVN ? 'Quên mật khẩu?' : 'Forgot password?'}
                </button>
              )}
            </div>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-dim)]" />
              <input 
                type="password" 
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-[var(--btn-active)] border border-[var(--border)] rounded-xl py-3 pl-10 pr-4 text-[16px] md:text-sm focus:border-[var(--accent)] outline-none transition-colors"
              />
            </div>
          </div>
        )}

        <button 
          type="submit"
          disabled={loading}
          className="w-full bg-[var(--accent)] text-[var(--bg)] py-3 rounded-xl font-bold uppercase tracking-widest text-[11px] hover:opacity-90 transition-all flex items-center justify-center gap-2 mt-2"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          {mode === 'forgot'
            ? (isVN ? 'Gửi yêu cầu khôi phục' : 'Send reset link')
            : (mode === 'login' 
              ? (isVN ? 'Đăng nhập' : 'Sign In') 
              : (isVN ? 'Tham gia ngay' : 'Join Now')
            )
          }
        </button>
      </form>

      <div className="mt-8 text-center pt-6 border-t border-[var(--border)]">
        <p className="text-[11px] text-[var(--text-dim)] flex items-center justify-center gap-2">
          {mode === 'forgot' 
            ? (isVN ? 'Quay lại' : 'Go back to') 
            : (mode === 'login' 
              ? (isVN ? 'Chưa có tài khoản?' : "Don't have an account?") 
              : (isVN ? 'Đã có tài khoản?' : "Already have an account?")
            )
          }
          <button 
            type="button"
            onClick={() => {
                if (mode === 'forgot') {
                  setMode('login');
                  return;
                }
                const newMode = mode === 'login' ? 'register' : 'login';
                setMode(newMode);
                setGlobalMode(newMode);
            }}
            className="text-[var(--accent)] font-bold hover:underline"
          >
            {mode === 'forgot'
              ? (isVN ? 'Đăng nhập' : 'Sign in')
              : (mode === 'login' 
                ? (isVN ? 'Tạo mới' : 'Create one') 
                : (isVN ? 'Đăng nhập' : 'Sign in')
              )
            }
          </button>
        </p>
      </div>
    </div>
  );
});

AuthForm.displayName = 'AuthForm';

export { AuthForm };
