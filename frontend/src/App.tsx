import React from 'react';
import { 
  Rocket, 
  Settings, 
  X, 
  Check, 
  Sun, 
  Moon, 
  Key, 
  LogOut, 
  Globe, 
  ExternalLink,
  AlertCircle,
  RefreshCw,
  Menu,
  MessageCircle,
  Copy,
  Plus,
  Sparkles,
  MessageSquare
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useWorkspace } from './context/WorkspaceContext';

import { ThemeToggle } from './components/Navigation/ThemeToggle';

// Modular Components
import { WorkspaceSidebar } from './components/Sidebar/WorkspaceSidebar';
import { DocumentEditor } from './components/Editor/DocumentEditor';
import { AgentChat } from './components/Chat/AgentChat';
import { PublicPortal } from './components/Public/PublicPortal';

// Modals
import { AuthModal } from './components/modals/AuthModal';
import { PricingModal } from './components/modals/PricingModal';
import { LimitModal } from './components/modals/LimitModal';
import { ApiKeyModal } from './components/modals/ApiKeyModal';
import { ProjectSettings } from './components/Settings/ProjectSettings';
import { ResetPasswordModal } from './components/modals/ResetPasswordModal';
import { supabase } from './lib/supabase';

export default function App() {
  const {
    currentProject,
    deployResult,
    handleDeploy,
    handleSignOut,
    isDeploying,
    isPublicMode,
    lang,
    menuTimeoutRef,
    publicProject,
    setCustomDomain,
    setCustomDomainPath,
    setDeployResult,
    setLang,
    setShowApiKeySettings,
    setShowAuthModal,
    setShowDomainSettings,
    setShowPricingModal,
    setShowUserMenu,
    setTheme,
    showApiKeySettings,
    showAuthModal,
    showDomainSettings,
    showDomainUpdateSuccess,
    setShowDomainUpdateSuccess,
    domainVerifyMsg,
    setDomainVerifyMsg,
    notifications,
    setNotifications,
    showLimitModal,
    showPricingModal,
    showUserMenu,
    theme,
    user,
    customDomain,
    customDomainPath,
    handleUpdateDomain,
    handleVerifyDomain,
    isVerifyingDomain,
    chatWidth,
    processError,
    setProcessError,
    processPendingDocs,
    handleUpdateProjectSettings,
    isSidebarOpen,
    setIsSidebarOpen,
    isChatOpen,
    setIsChatOpen,
    documents,
    isResolvingContext,
    showBuildComplete,
    setShowBuildComplete
  } = useWorkspace();
  const [lastCopied, setLastCopied] = React.useState<string | null>(null);
  const [showResetPasswordModal, setShowResetPasswordModal] = React.useState(false);

  // Detect password recovery mode from Supabase
  React.useEffect(() => {
    if (!supabase) return;
    
    // Check if we just landed from a recovery link
    const checkRecovery = () => {
      // 1. Check current URL for recovery tokens
      const hash = window.location.hash;
      const isRecovery = hash.includes('type=recovery') || 
                         hash.includes('access_token=') ||
                         window.location.search.includes('type=recovery') ||
                         window.location.href.includes('reset-password');

      if (isRecovery) {
        console.log('[Auth] Detected password recovery flow via URL');
        setShowResetPasswordModal(true);
      }
    };

    // Run immediately
    checkRecovery();

    // 2. Listen for the specific event from Supabase Auth
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      console.log('[Auth] Supabase Event:', event);
      if (event === 'PASSWORD_RECOVERY') {
        setShowResetPasswordModal(true);
      }
    });

    // 3. Handle hash change in case of SPA navigation
    window.addEventListener('hashchange', checkRecovery);

    return () => {
      subscription.unsubscribe();
      window.removeEventListener('hashchange', checkRecovery);
    };
  }, []);

  const activeProj = isPublicMode ? publicProject : currentProject;
  const proDocs = documents.filter(d => d.projectId === activeProj?.id);
  const hasVN = proDocs.some(d => 
    (d.translations?.['Vietnamese']?.documentation?.length || 0) > 0 || 
    (d.processedLang === 'Vietnamese' && (d.documentation?.length || 0) > 0)
  );
  const hasEN = proDocs.some(d => 
    (d.translations?.['English']?.documentation?.length || 0) > 0 || 
    (d.processedLang === 'English' && (d.documentation?.length || 0) > 0)
  );
  const hasMultiLang = hasVN && hasEN;

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setLastCopied(id);
    setTimeout(() => setLastCopied(null), 2000);
  };

  if (isResolvingContext && !showResetPasswordModal) {
    return (
      <div className="bg-[var(--bg)] w-full h-screen flex flex-col items-center justify-center p-6 gap-8">
        {!isPublicMode && (
          <div className="w-16 h-16 bg-[var(--accent)]/10 rounded-3xl flex items-center justify-center animate-pulse">
             <img src="/logo.svg" alt="Loading" className="w-8 h-8 object-contain" />
          </div>
        )}
        
        <div className="h-1 w-32 bg-[var(--border)] rounded-full overflow-hidden">
          <div className="h-full bg-[var(--accent)] w-1/2 animate-[loading_1s_ease-in-out_infinite]"></div>
        </div>
        
        <style>{`
          @keyframes loading {
            0% { transform: translateX(-100%); }
            100% { transform: translateX(250%); }
          }
        `}</style>
      </div>
    );
  }

  return (
    <div className="bg-[var(--bg)] text-[var(--text-main)] font-sans w-full h-[100dvh] overflow-hidden flex flex-col">
      {/* ── Public Mode View ── */}
{isPublicMode ? (
         <PublicPortal />
      ) : (

// TEMP DEBUG: Force public mode for testing if project null
// {isPublicMode ? (publicProject ? <PublicPortal /> : <div>Public mode ON - No project data</div>) : (

        <>
          {/* ── Header ── */}
          <header className="col-span-full h-10 px-4 lg:px-6 border-b border-[var(--border)] flex justify-between items-center bg-[var(--bg)] text-[var(--text-main)] z-20 transition-all font-medium">
            <div className="flex items-center gap-4 lg:gap-10 h-full">
               <button 
                 onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                 className="p-2 -ml-2 text-[var(--text-dim)] hover:text-[var(--text-main)] transition-colors"
               >
                 <Menu className="w-5 h-5" />
               </button>
               <div className="hidden lg:flex items-center gap-6 text-[10px] text-[var(--text-dim)] uppercase tracking-[2px] h-full font-bold">
                  <button className="hover:text-[var(--text-main)] transition-colors h-full px-1 border-b-2 border-transparent">
                    {lang === 'English' ? 'Discussions' : 'Thảo luận'}
                  </button>
                  <button className="hover:text-[var(--text-main)] transition-colors h-full px-1 border-b-2 border-transparent">
                    {lang === 'English' ? 'Categories' : 'Danh mục'}
                  </button>
                  <button className="hover:text-[var(--text-main)] transition-colors h-full px-1 border-b-2 border-transparent">
                    {lang === 'English' ? 'Search' : 'Tìm kiếm'}
                  </button>
                  <button onClick={() => setShowPricingModal(true)} className="hover:text-[var(--text-main)] transition-colors h-full px-1 border-b-2 border-transparent">
                    {lang === 'English' ? 'Pricing' : 'Bảng giá'}
                  </button>
                  <button onClick={() => setShowDomainSettings(true)} className="hover:text-[var(--text-main)] transition-colors h-full px-1 border-b-2 border-transparent">
                    {lang === 'English' ? 'Settings' : 'Cài đặt'}
                  </button>
               </div>
               {/* Mobile Quick Settings */}
               <button 
                 onClick={() => setShowDomainSettings(true)}
                 className="lg:hidden p-2 text-[var(--text-dim)] hover:text-[var(--text-main)] transition-colors"
               >
                 <Settings className="w-4 h-4" />
               </button>
            </div>
        
        <div className="flex items-center gap-3 sm:gap-6 lg:gap-8 h-full">
           <div className="flex items-center gap-3 sm:gap-6 text-[10px] uppercase tracking-[2px] text-[var(--text-dim)] h-full font-bold">
              <div className="flex items-center gap-3 sm:gap-4">
                 {(!isPublicMode || hasVN) && (
                   <div className="relative group">
                     <button onClick={() => setLang('Vietnamese')} className={`hover:text-[var(--text-main)] outline-none transition-colors ${lang === 'Vietnamese' ? 'text-[var(--text-main)]' : ''}`}>VN</button>
                     {!hasVN && !isPublicMode && (
                        <span className="absolute -top-1 -right-2 w-1.5 h-1.5 bg-[var(--accent)] rounded-full animate-pulse" title="Create version"></span>
                     )}
                   </div>
                 )}
                 {(!isPublicMode || (hasVN && hasEN)) && (
                   <span className="opacity-20 font-light -mx-1">/</span>
                 )}
                 {(!isPublicMode || hasEN) && (
                   <div className="relative group">
                     <button onClick={() => setLang('English')} className={`hover:text-[var(--text-main)] outline-none transition-colors ${lang === 'English' ? 'text-[var(--text-main)]' : ''}`}>EN</button>
                     {!hasEN && !isPublicMode && (
                        <span className="absolute -top-1 -right-2 w-1.5 h-1.5 bg-[var(--accent)] rounded-full animate-pulse" title="Create version"></span>
                     )}
                   </div>
                 )}
              </div>
              <button 
                onClick={handleDeploy}
                disabled={isDeploying}
                className={`
                  relative flex items-center gap-2 px-6 py-1.5 rounded-full text-[10px] font-black uppercase tracking-[2px] transition-all duration-500
                  ${isDeploying 
                    ? 'bg-[var(--btn-hover)] text-[var(--text-dim)] cursor-not-allowed opacity-50' 
                    : showBuildComplete
                      ? 'bg-[var(--accent)] text-[var(--bg)] shadow-[0_0_20px_var(--accent-glow-primary)] border-transparent scale-105'
                      : 'bg-transparent text-[var(--text-dim)] border border-[var(--border)] hover:border-[var(--text-main)] hover:text-[var(--text-main)] hover:bg-[var(--btn-hover)]'
                  }
                  active:scale-95 group
                `}
              >
                {/* Highlight Glow Effect when build complete */}
                {showBuildComplete && (
                  <span className="absolute inset-0 rounded-full bg-[var(--accent)] blur-md opacity-20 animate-pulse"></span>
                )}
                
                {isDeploying ? (
                  <RefreshCw className="w-3 h-3 animate-spin opacity-50" />
                ) : (
                  <Rocket className={`w-3 h-3 transition-transform duration-300 ${showBuildComplete ? 'scale-110' : 'opacity-70 group-hover:opacity-100 group-hover:rotate-12'}`} />
                )}
                <span className="hidden sm:inline relative z-10">
                  {isDeploying 
                    ? (lang === 'English' ? 'Deploying' : 'Đang triển khai') 
                    : showBuildComplete 
                      ? (lang === 'English' ? 'Ready to Deploy' : 'Sẵn sàng triển khai')
                      : (lang === 'English' ? 'Deploy' : 'Triển khai')
                  }
                </span>
              </button>

              <div className="flex items-center gap-4 relative">
                {user ? (
                  <div className="relative">
                    <button 
                      onClick={() => setShowUserMenu(!showUserMenu)}
                      className={`
                        w-8 h-8 rounded-full relative flex items-center justify-center transition-all duration-300 active:scale-95
                        ${theme === 'dark' 
                          ? 'bg-white/[0.03] border border-white/10 text-white/90 hover:bg-white/[0.08] hover:border-white/20' 
                          : 'bg-black/[0.03] border border-black/10 text-black/90 hover:bg-black/[0.08] hover:border-black/20'
                        }
                      `}
                    >
                      <span className="text-[11px] font-black tracking-tight leading-none mb-[1px]">
                        {user.email?.[0].toUpperCase()}
                      </span>
                      {notifications.length > 0 && (
                        <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500 border border-[var(--bg)]"></span>
                        </span>
                      )}
                    </button>
                    
                    {showUserMenu && (
                      <div className="absolute top-11 right-0 w-48 bg-[var(--surface)] border border-[var(--border)] rounded-2xl shadow-xl p-2 z-50 animate-in fade-in zoom-in-95 duration-200">
                        <div className="px-4 py-3 border-b border-[var(--border)] mb-1">
                           <p className="text-[10px] text-[var(--text-main)] font-black truncate uppercase tracking-widest leading-none mb-1">{user.email?.split('@')[0]}</p>
                           <p className="text-[9px] text-[var(--text-dim)] truncate uppercase tracking-tight opacity-40">{user.email}</p>
                         </div>

                         {/* Notifications List */}
                         {notifications.length > 0 && (
                           <div className="px-2 py-2 mb-1 border-b border-[var(--border)]">
                             <div className="text-[9px] font-black uppercase tracking-widest text-[var(--text-dim)] mb-2 px-2 flex justify-between items-center">
                               {lang === 'English' ? 'Notifications' : 'Thông báo'}
                               <button onClick={() => setNotifications([])} className="hover:text-[var(--text-main)] transition-colors">Clear</button>
                             </div>
                             <div className="max-h-40 overflow-y-auto space-y-2">
                               {notifications.map(n => (
                                 <div key={n.id} className="p-2.5 rounded-xl bg-[var(--btn-hover)] text-[10px] leading-snug">
                                   <div className="flex items-center gap-1.5 mb-1">
                                     <Check className="w-3 h-3 text-green-500" />
                                     <span className="font-bold text-[var(--text-main)]">{lang === 'English' ? 'Success' : 'Thành công'}</span>
                                   </div>
                                   <p className="text-[var(--text-dim)] font-medium">{n.message}</p>
                                 </div>
                               ))}
                             </div>
                           </div>
                         )}

                         <button 
                           onClick={() => { handleSignOut(); setShowUserMenu(false); }}
                           className="w-full text-left px-3 py-2 mt-1 text-[10px] uppercase tracking-widest font-black text-red-500 hover:bg-red-500/10 rounded-xl transition-colors flex items-center gap-2 group"
                         >
                           <LogOut className="w-3 h-3 opacity-50 group-hover:opacity-100 transition-opacity" /> {lang === 'English' ? 'Sign out' : 'Đăng xuất'}
                         </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <button onClick={() => setShowAuthModal(true)} className="hover:text-[var(--accent)] transition-colors uppercase tracking-[2px]">{lang === 'English' ? 'Sign in' : 'Đăng nhập'}</button>
                )}
              </div>
           </div>
           
           
           <ThemeToggle />
        </div>
      </header>

      {/* Backdrops for Mobile */}
      {(isSidebarOpen || (isChatOpen && window.innerWidth < 1024)) && (
        <div 
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-30 lg:hidden animate-in fade-in duration-300"
          onClick={() => { setIsSidebarOpen(false); setIsChatOpen(false); }}
        />
      )}

          {/* ── Main Layout Body ── */}
          <div 
            className="flex-1 overflow-hidden grid transition-all duration-300 relative workspace-grid"
            style={{ 
              '--chat-width': `${chatWidth}px`,
              '--chat-width-computed': isChatOpen ? 'var(--chat-width)' : '0px',
              '--sidebar-width': isSidebarOpen ? 'minmax(0, 280px)' : '0px'
            } as any}
          >
            <WorkspaceSidebar />
            <DocumentEditor />
            <AgentChat />
          </div>
        </>
      )}

      {/* ── Global Portals (Modals & Overlays) ── */}
      {showAuthModal && <AuthModal />}
      {showPricingModal && <PricingModal />}
      {showLimitModal && <LimitModal />}
      {showApiKeySettings && <ApiKeyModal />}
      {showResetPasswordModal && (
        <ResetPasswordModal onClose={() => setShowResetPasswordModal(false)} />
      )}

      {/* Deploy Notification */}
{deployResult && (
        <div className="fixed top-6 right-6 z-[110] animate-in fade-in slide-in-from-top-4 duration-300">
          <div className="bg-[var(--surface)] border border-[var(--accent)] rounded-xl shadow-[0_0_50px_var(--accent-glow-primary)] p-5 w-[380px]">
            <div className="flex justify-between items-start mb-4">
               <div className="flex items-center gap-2 text-[var(--accent)]">
                  <div className="bg-[var(--accent)]/10 p-2 rounded-lg"><Check className="w-4 h-4" /></div>
                  <span className="font-bold text-xs uppercase tracking-widest">{lang === 'English' ? 'Deploy Successful' : 'Triển khai thành công'}</span>
               </div>
               <button onClick={() => setDeployResult(null)} className="text-[var(--text-dim)] hover:text-[var(--text-main)] transition-colors"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-[13px] text-[var(--text-dim)] mb-4 leading-relaxed">Dự án <b>{currentProject?.name}</b> đã live! Hệ thống có thể mất thời gian để xử lý - Vui lòng load lại trang sau 5 phút. <span className="text-green-500 font-bold">Trang Public</span>: {deployResult.systemUrl || (currentProject ? `${window.location.origin}/p/${encodeURIComponent(currentProject.slug)}` : 'Loading...')}</p>
            <div className="space-y-3">
               <div className="bg-[var(--shadow-color)] rounded-lg p-3 border border-green-500/30 flex flex-col gap-1">
                  <span className="text-[9px] uppercase tracking-wider font-bold text-green-500">{lang === 'English' ? 'Public Site' : 'Trang Public'}</span>
                  <a href={deployResult.systemUrl || '#'} target="_blank" rel="noreferrer" className="text-green-600 font-bold text-[12px] truncate flex items-center gap-1.5 hover:underline bg-green-500/5 px-2 py-1 rounded-md">
                    {import.meta.env.DEV 
                      ? `${window.location.origin}/p/${encodeURIComponent(currentProject?.slug || "")}` 
                      : (deployResult.systemUrl || `${window.location.origin}/p/${encodeURIComponent(currentProject?.slug || "")}`)} 
                    <ExternalLink className="w-3 h-3" />
                  </a>
               </div>
               
               <div className="bg-[var(--shadow-color)] rounded-lg p-3 border border-[var(--btn-hover)] flex flex-col gap-1 text-[10px]">
                  <span className="uppercase tracking-wider text-[var(--text-dim)] opacity-70">API Proxy (devtools)</span>
                  <span className="text-[var(--accent)]/70 font-mono truncate opacity-80">/api/...</span>
                  <span className="text-[8px] text-[var(--text-dim)] mt-1">Local API or configured reverse proxy</span>
               </div>
               
               {deployResult.customUrl && (
                 <div className="bg-[var(--shadow-color)] rounded-lg p-3 border border-[var(--accent)]/30 flex flex-col gap-1 animate-in slide-in-from-top-2 duration-300">
                    <span className="text-[9px] uppercase tracking-wider text-[var(--accent)] font-bold">{lang === 'English' ? 'Custom Domain' : 'Tên miền riêng'}</span>
                    <a href={deployResult.customUrl} target="_blank" rel="noreferrer" className="text-[var(--text-main)] text-[11px] truncate flex items-center gap-1.5 hover:underline font-bold">
                      {deployResult.customUrl} <ExternalLink className="w-3 h-3" />
                    </a>
                 </div>
               )}
            </div>
            <button 
              onClick={() => { setDeployResult(null); setShowDomainSettings(true); }}
              className="w-full mt-4 flex items-center justify-center gap-2 py-2.5 bg-[var(--text-main)] text-[var(--bg)] hover:opacity-90 rounded-lg text-[11px] font-black uppercase tracking-widest transition-all active:scale-[0.98]"
            >
              <Settings className="w-3.5 h-3.5" /> {lang === 'English' ? 'Project Settings' : 'Cài đặt dự án'}
            </button>
          </div>
        </div>
      )}

      {/* Process Error Notification */}
      {processError && (
        <div className="fixed top-6 right-6 z-[110] animate-in fade-in slide-in-from-top-4 duration-300">
          <div className="bg-[var(--surface)] border border-red-500/30 rounded-xl shadow-[0_32px_64px_-12px_rgba(0,0,0,0.5)] p-5 w-[380px]">
            <div className="flex justify-between items-start mb-4">
               <div className="flex items-center gap-2 text-red-500">
                  <div className="bg-red-500/10 p-2 rounded-lg"><AlertCircle className="w-4 h-4" /></div>
                  <span className="font-bold text-xs uppercase tracking-widest">Lỗi xử lý tài liệu</span>
               </div>
               <button onClick={() => setProcessError(null)} className="text-[var(--text-dim)] hover:text-[var(--text-main)] transition-colors"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-[13px] text-[var(--text-dim)] mb-4 leading-relaxed font-medium">
              {processError.message.includes("high demand") 
                ? "Hệ thống AI đang quá tải (503). Vui lòng nhấn thử lại sau giây lát."
                : processError.message}
            </p>
            <button 
              onClick={() => { setProcessError(null); processPendingDocs(); }}
              className="w-full flex items-center justify-center gap-2 py-2.5 bg-[var(--text-main)] text-[var(--bg)] hover:opacity-90 rounded-lg text-[11px] font-black uppercase tracking-widest transition-all active:scale-[0.98] shadow-lg shadow-red-500/10"
            >
              <RefreshCw className="w-3 h-3" /> Thử lại ngay
            </button>
          </div>
        </div>
      )}
      {/* Domain Update Success Notification */}
      {showDomainUpdateSuccess && (
        <div className="fixed top-6 right-6 z-[130] animate-in fade-in slide-in-from-top-4 duration-300">
          <div className="bg-[var(--surface)] border border-green-500/30 rounded-xl shadow-[0_32px_64px_-12px_rgba(0,0,0,0.5)] p-5 w-[380px]">
            <div className="flex justify-between items-start mb-4">
               <div className="flex items-center gap-2 text-green-500">
                  <div className="bg-green-500/10 p-2 rounded-lg"><Check className="w-4 h-4" /></div>
                  <span className="font-bold text-xs uppercase tracking-widest">Cập nhật thành công</span>
               </div>
               <button onClick={() => setShowDomainUpdateSuccess(false)} className="text-[var(--text-dim)] hover:text-[var(--text-main)] transition-colors"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-[13px] text-[var(--text-dim)] mb-4 leading-relaxed font-medium">
              Cấu hình tên miền đã được lưu. Vui lòng cập nhật DNS theo bảng hướng dẫn bên dưới và nhấn <b>Xác thực ngay</b>.
            </p>
            <button 
              onClick={() => setShowDomainUpdateSuccess(false)}
              className="w-full flex items-center justify-center gap-2 py-2.5 bg-[var(--text-main)] text-[var(--bg)] hover:opacity-90 rounded-lg text-[11px] font-black uppercase tracking-widest transition-all active:scale-[0.98]"
            >
              Đã hiểu
            </button>
          </div>
        </div>
      )}

      {/* Domain Verify Notification */}
      {domainVerifyMsg && (
        <div className="fixed top-6 right-6 z-[130] animate-in fade-in slide-in-from-top-4 duration-300">
          <div className={`bg-[var(--surface)] border rounded-xl shadow-[0_32px_64px_-12px_rgba(0,0,0,0.5)] p-5 w-[380px] ${domainVerifyMsg.type === 'success' ? 'border-green-500/30' : 'border-red-500/30'}`}>
            <div className="flex justify-between items-start mb-4">
               <div className={`flex items-center gap-2 ${domainVerifyMsg.type === 'success' ? 'text-green-500' : 'text-red-500'}`}>
                  <div className={`p-2 rounded-lg ${domainVerifyMsg.type === 'success' ? 'bg-green-500/10' : 'bg-red-500/10'}`}>
                    {domainVerifyMsg.type === 'success' ? <Check className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                  </div>
                  <span className="font-bold text-xs uppercase tracking-widest">{domainVerifyMsg.type === 'success' ? 'Thông báo' : 'Cảnh báo'}</span>
               </div>
               <button onClick={() => setDomainVerifyMsg(null)} className="text-[var(--text-dim)] hover:text-[var(--text-main)] transition-colors"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-[13px] text-[var(--text-dim)] mb-4 leading-relaxed font-medium">
              {domainVerifyMsg.message.includes('Xác thực thất bại') ? (
                <>
                  <span className="text-[var(--text-main)] font-semibold mb-2 block">Xác thực thất bại</span>
                  Tên miền chưa trỏ đúng về hệ thống. Lưu ý việc cập nhật DNS có thể mất từ vài phút đến <b className="text-[var(--text-main)]">24h</b> để đồng bộ trên toàn cầu.
                </>
              ) : (
                domainVerifyMsg.message
              )}
            </p>
            <button 
              onClick={() => setDomainVerifyMsg(null)}
              className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-lg text-[11px] font-black uppercase tracking-widest transition-all active:scale-[0.98] ${domainVerifyMsg.type === 'success' ? 'bg-[var(--text-main)] text-[var(--bg)] hover:opacity-90' : 'bg-[var(--text-main)] text-[var(--bg)] hover:bg-neutral-800'}`}
            >
              Đã hiểu
            </button>
          </div>
        </div>
      )}

      {/* Build Complete Notification */}
      {showBuildComplete && (
        <div className="fixed top-6 right-6 z-[140] animate-in fade-in slide-in-from-top-4 duration-300">
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl shadow-[0_40px_100px_rgba(0,0,0,0.4)] p-6 w-[400px] relative overflow-hidden">
            <div className="flex justify-between items-start mb-4 relative z-10">
               <div className="flex flex-col gap-1">
                  <span className="font-black text-xs uppercase tracking-[3px] text-[var(--accent)]">{lang === 'English' ? 'Build Complete' : 'Build Hoàn tất'}</span>
                  <span className="text-[9px] text-[var(--text-dim)] uppercase tracking-widest opacity-60">{lang === 'English' ? 'Data synchronized' : 'Dữ liệu đã được đồng bộ'}</span>
               </div>
               <button onClick={() => setShowBuildComplete(null)} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-[var(--btn-hover)] transition-colors text-[var(--text-dim)] hover:text-[var(--text-main)]">
                 <X className="w-4 h-4" />
               </button>
            </div>

            <div className="relative z-10 space-y-4">
              <p className="text-[14px] text-[var(--text-main)] leading-relaxed font-semibold">
                {lang === 'English' ? 'Knowledge system build complete for project' : 'Xây dựng hệ thống tri thức hoàn tất cho dự án'} <span className="text-[var(--accent)]">"{showBuildComplete.name}"</span>
              </p>
              
              <div className="p-4 bg-[var(--bg)]/50 border border-[var(--border)] rounded-xl">
                 <p className="text-[10px] text-[var(--text-dim)] leading-relaxed uppercase tracking-wider font-bold mb-1">{lang === 'English' ? 'Status' : 'Tình trạng'}</p>
                 <p className="text-[11px] text-[var(--text-main)] leading-tight opacity-80">{lang === 'English' ? 'All documents indexed. AI Chatbot can now access latest knowledge.' : 'Mọi tài liệu đã được lập chỉ mục. Chatbot AI hiện có thể truy cập toàn bộ kiến thức mới nhất.'}</p>
              </div>

              <div className="flex flex-col gap-2 pt-2">
                <div className="flex gap-3">
                  <button 
                    onClick={() => { setShowBuildComplete(null); setIsChatOpen(true); }}
                    className="flex-1 py-3 bg-[var(--accent)] text-[var(--bg)] hover:shadow-[0_10px_30px_var(--accent-glow-primary)] rounded-xl text-[11px] font-black uppercase tracking-[2px] transition-all active:scale-[0.98] flex items-center justify-center gap-2"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    {lang === 'English' ? 'Chat Now' : 'Thử Chat Ngay'}
                  </button>
                  <button 
                    onClick={() => {
                      const url = showBuildComplete.customDomain 
                        ? `https://${showBuildComplete.customDomain}` 
                        : `${window.location.origin}/p/${showBuildComplete.slug}`;
                      window.open(url, '_blank');
                    }}
                    className="flex-1 py-3 bg-[var(--btn-hover)] text-[var(--text-main)] border border-[var(--border)] hover:bg-[var(--btn-active)] rounded-xl text-[11px] font-bold uppercase tracking-widest transition-all active:scale-[0.98] flex items-center justify-center gap-2"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    {lang === 'English' ? 'Preview' : 'Xem Trang Public'}
                  </button>
                </div>
                <button 
                  onClick={() => setShowBuildComplete(null)}
                  className="w-full py-2.5 text-[var(--text-dim)] hover:text-[var(--text-main)] text-[10px] font-bold uppercase tracking-widest transition-all"
                >
                  {lang === 'English' ? 'Dismiss' : 'Bỏ qua'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    {/* Project Settings Full Page */}
    {showDomainSettings && <ProjectSettings />}

      {/* Global CSS Overrides */}
      <style>{`
        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        .prose pre { background: var(--surface) !important; border: 1px solid var(--border) !important; }
        .prose code { color: var(--accent) !important; font-weight: 500 !important; }
      `}</style>
    </div>
  );
}
