import React from 'react';
import { Settings, X, ExternalLink } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';

export const ApiKeyModal: React.FC = () => {
  const {
    userApiKey,
    setUserApiKey,
    setShowApiKeySettings,
  } = useWorkspace();

  const onClose = () => setShowApiKeySettings(false);
  const onChange = (key: string) => setUserApiKey(key);
  return (
    <div className="fixed inset-0 bg-[var(--shadow-color)] backdrop-blur-sm z-[150] flex items-center justify-center p-6 text-[var(--text-main)]">
       <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl w-full max-w-md p-8 shadow-2xl animate-in zoom-in-95 duration-200">
          <div className="flex justify-between items-center mb-6">
             <h2 className="text-lg font-bold uppercase tracking-tighter flex items-center gap-2">
               <Settings className="w-5 h-5 text-[var(--accent)]" /> 
               AI Configuration
             </h2>
             <button onClick={onClose} className="text-[var(--text-dim)] hover:text-[var(--text-main)] transition-colors"><X className="w-5 h-5" /></button>
          </div>
          
          <div className="space-y-6">
            <div>
               <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-dim)] mb-2 block">Gemini API Key</label>
               <input 
                   type="password" 
                   value={userApiKey}
                   onChange={(e) => onChange(e.target.value)}
                   placeholder="Paste your API Key here..."
                   className="w-full bg-[var(--btn-active)] border border-[var(--border)] rounded-xl p-3 text-[16px] md:text-xs font-mono focus:border-[var(--accent)] outline-none transition-all shadow-inner"
               />
               <p className="text-[10px] text-[var(--text-dim)] mt-2 leading-relaxed italic">
                   Nếu bị lỗi 400 (Invalid API Key), vui lòng cung cấp Key cá nhân của bạn.
                   <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" className="text-[var(--accent)] hover:underline ml-1 inline-flex items-center gap-0.5">
                     Lấy tại đây <ExternalLink className="w-2 h-2" />
                 </a>
               </p>
            </div>

            <div className="p-4 bg-[var(--accent)]/5 rounded-xl border border-[var(--accent)]/20">
               <p className="text-[11px] leading-relaxed text-[var(--text-dim)]">
                 <span className="font-bold text-[var(--accent)]">Lưu ý:</span> Key chỉ giữ trong bộ nhớ của phiên hiện tại và được gửi qua HTTPS đến backend để gọi nhà cung cấp AI. Không nhập key vào hệ thống không đáng tin cậy.
               </p>
            </div>

            <button 
               onClick={onClose}
               className="w-full bg-[var(--accent)] text-[var(--bg)] py-3 rounded-xl font-bold uppercase tracking-widest text-[11px] hover:opacity-90 transition-all shadow-[0_4px_15px_var(--accent-glow-primary)]"
            >
               Apply Settings
            </button>
          </div>
       </div>
    </div>
  );
};
