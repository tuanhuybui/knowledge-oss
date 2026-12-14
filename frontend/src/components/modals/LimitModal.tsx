import React from 'react';
import { Rocket } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';

export const LimitModal: React.FC = () => {
  const {
    showLimitModal,
    setShowLimitModal,
    setShowAuthModal,
    setAuthMode,
    setShowPricingModal,
    lang,
    user
  } = useWorkspace();

  if (!showLimitModal) return null;
  const { title, message } = showLimitModal;

  const onClose = () => setShowLimitModal(null);
  const onUpgrade = () => {
    setShowLimitModal(null);
    setShowPricingModal(true);
  };

  const onSignUp = () => {
    setShowLimitModal(null);
    setAuthMode('register');
    setShowAuthModal(true);
  };

  const isVN = lang === 'Vietnamese';

  return (
    <div className="fixed inset-0 bg-[var(--shadow-color)] backdrop-blur-md z-[250] flex items-center justify-center p-6 text-[var(--text-main)]">
      <div className="bg-[var(--surface)] border-2 border-[var(--accent)] rounded-3xl w-full max-w-sm p-10 shadow-[0_0_50px_var(--accent-glow-primary)] animate-in zoom-in-95 duration-300 text-center">
        <div className="w-16 h-16 bg-[var(--accent)] text-[var(--bg)] rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg">
          <Rocket className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-black uppercase tracking-tighter mb-4 italic">
          {title}
        </h2>
        <p className="text-[14px] leading-relaxed text-[var(--text-dim)] mb-8">
          {message}
        </p>
        
        <div className="space-y-3">
          {user ? (
            <button 
              onClick={onUpgrade}
              className="w-full bg-[var(--accent)] text-[var(--bg)] py-4 rounded-2xl font-black uppercase tracking-widest text-[12px] hover:scale-105 transition-all shadow-xl"
            >
              {isVN ? 'Nâng cấp lên bản PRO ngay' : 'Upgrade to PRO Now'}
            </button>
          ) : (
            <button 
              onClick={() => { onClose(); onSignUp(); }}
              className="w-full bg-[var(--accent)] text-[var(--bg)] py-4 rounded-2xl font-black uppercase tracking-widest text-[12px] hover:scale-105 transition-all shadow-xl"
            >
              {isVN ? 'Tham gia miễn phí ngay' : 'Join Now — It\'s Free'}
            </button>
          )}
          <button 
            onClick={onClose}
            className="w-full bg-[var(--btn-hover)] text-[var(--text-dim)] py-3 rounded-2xl font-bold uppercase tracking-widest text-[10px] hover:text-[var(--text-main)] transition-colors"
          >
            {isVN ? 'Để sau' : 'Maybe Later'}
          </button>
        </div>

        <div className="mt-8 pt-6 border-t border-[var(--border)]">
           <p className="text-[10px] text-[var(--text-dim)] uppercase tracking-widest font-bold">Free forever for personal use</p>
        </div>
      </div>
    </div>
  );
};
