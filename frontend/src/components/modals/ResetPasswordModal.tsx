import React, { useState } from 'react';
import { Lock, Loader2, CheckCircle, X, AlertCircle } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useWorkspace } from '../../context/WorkspaceContext';

interface ResetPasswordModalProps {
  onClose: () => void;
}

export const ResetPasswordModal: React.FC<ResetPasswordModalProps> = ({ onClose }) => {
  const { lang } = useWorkspace();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const isVN = lang === 'Vietnamese';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError(isVN ? 'Mật khẩu xác nhận không khớp.' : 'Passwords do not match.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      if (!supabase) throw new Error('Supabase client not initialized');
      
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      
      setSuccess(true);
      setTimeout(() => {
        onClose();
        window.location.hash = ''; // Clear hash tokens
      }, 2000);
    } catch (err: any) {
      setError(err.message || 'Failed to update password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 z-[500] flex items-center justify-center p-4">
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-3xl w-full max-w-sm p-8 shadow-2xl animate-in zoom-in-95 duration-200 relative">
        {!success && (
          <button 
            onClick={onClose} 
            className="absolute top-5 right-5 text-[var(--text-dim)] hover:text-[var(--text-main)] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        )}

        {success ? (
          <div className="flex flex-col items-center gap-4 py-8 text-center">
            <CheckCircle className="w-14 h-14 text-[var(--accent)]" />
            <h3 className="text-xl font-black uppercase tracking-tighter">
              {isVN ? 'Thành công!' : 'Success!'}
            </h3>
            <p className="text-[13px] text-[var(--text-dim)]">
              {isVN ? 'Mật khẩu của bạn đã được cập nhật.' : 'Your password has been updated.'}
            </p>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2 mb-6">
              <Lock className="w-5 h-5 text-[var(--accent)]" />
              <h3 className="text-lg font-black uppercase tracking-tighter">
                {isVN ? 'Đặt lại mật khẩu' : 'Reset Password'}
              </h3>
            </div>

            {error && (
              <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-xl flex items-center gap-2 text-red-500 text-[11px] font-bold">
                <AlertCircle className="w-4 h-4" />
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-dim)] mb-1.5 block">
                  {isVN ? 'Mật khẩu mới' : 'New Password'}
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-dim)]" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-[var(--btn-active)] border border-[var(--border)] rounded-xl py-3 pl-10 pr-4 text-[16px] md:text-sm focus:border-[var(--accent)] outline-none transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-dim)] mb-1.5 block">
                  {isVN ? 'Xác nhận mật khẩu' : 'Confirm Password'}
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-dim)]" />
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-[var(--btn-active)] border border-[var(--border)] rounded-xl py-3 pl-10 pr-4 text-[16px] md:text-sm focus:border-[var(--accent)] outline-none transition-all"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[var(--accent)] text-[var(--bg)] py-3.5 rounded-xl font-black uppercase tracking-widest text-[12px] hover:opacity-90 transition-all flex items-center justify-center gap-2 mt-2"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
                {isVN ? 'Cập nhật mật khẩu' : 'Update Password'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
