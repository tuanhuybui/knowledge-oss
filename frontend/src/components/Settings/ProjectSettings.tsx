import React, { useState, useEffect } from 'react';
import { 
  X, Check, Settings as SettingsIcon, Globe, Shield, Plus,
  ExternalLink, Copy, Link as LinkIcon, Image as ImageIcon, Save, Search, Palette, Type, Sun, Moon,
  Layout, MessageSquare, Info, ChevronRight, Menu, Lock
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';

const FONT_OPTIONS = [
  { name: 'Inter (Sans)', value: 'Inter, sans-serif' },
  { name: 'Plus Jakarta Sans', value: 'Plus Jakarta Sans, sans-serif' },
  { name: 'Outfit', value: 'Outfit, sans-serif' },
  { name: 'Montserrat', value: 'Montserrat, sans-serif' },
  { name: 'Lexend', value: 'Lexend, sans-serif' },
  { name: 'Playfair Display (Serif)', value: 'Playfair Display, serif' },
  { name: 'Crimson Pro (Serif)', value: 'Crimson Pro, serif' },
];

const TABS = [
  { id: 'general', label: 'Tổng quan', icon: Globe, en: 'General' },
  { id: 'branding', label: 'Thương hiệu', icon: Palette, en: 'Branding' },
  { id: 'seo', label: 'SEO', icon: Search, en: 'SEO' },
  { id: 'security', label: 'Bảo mật', icon: Shield, en: 'Security' },
  { id: 'navigation', label: 'Điều hướng', icon: LinkIcon, en: 'Navigation' },
  { id: 'widget', label: 'Chat Widget', icon: MessageSquare, en: 'Chat Widget' },
];

const DEFAULT_BRAND_CONFIG = {
  light: { 
    bg: '#FBFBFB', 
    text: 'rgb(74, 55, 40)', 
    headerText: 'rgb(74, 55, 40)',
    sidebar: '#FFFFFF',
    chatBg: '#FBFBFB',
    chatInput: '#FFFFFF',
    accent: '#000000',
    font: 'Inter, sans-serif' 
  },
  dark: { 
    bg: '#0A0A0B', 
    text: '#FFFFFF', 
    headerText: '#FFFFFF',
    sidebar: '#0F0F11',
    chatBg: '#0A0A0B',
    chatInput: '#0F0F11',
    accent: '#FFFFFF',
    font: 'Inter, sans-serif' 
  },
  defaultTheme: 'dark' as const,
  bubble: { enabled: true, color: '#000000', iconUrl: '' }
};

const ColorInput: React.FC<{
  label: string;
  value: string;
  onChange: (val: string) => void;
  isDark?: boolean;
}> = ({ label, value, onChange, isDark }) => (
  <div className="space-y-1 min-w-0 flex-1">
    <label className={`text-[8px] font-black uppercase tracking-widest ${isDark ? 'text-white/40' : 'text-neutral-500'}`}>{label}</label>
    <div className={`group flex items-center gap-1.5 p-1 rounded-lg border transition-all ${isDark ? 'bg-white/5 border-white/10 hover:border-white/20' : 'bg-white border-neutral-200 hover:border-neutral-300'}`}>
      <div className="relative w-5 h-5 shrink-0">
        <input 
          type="color" 
          value={value && value.startsWith('#') ? value : '#000000'} 
          onChange={(e) => onChange(e.target.value)}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" 
        />
        <div 
          className="w-full h-full rounded border border-black/5 flex items-center justify-center overflow-hidden"
          style={{ backgroundColor: value || '#000000' }}
        >
           <Palette className={`w-2 h-2 ${isDark ? 'text-white/20' : 'text-black/10'}`} />
        </div>
      </div>
      <input 
        type="text" 
        value={value || ''} 
        onChange={(e) => onChange(e.target.value)}
        className={`flex-1 bg-transparent border-none p-0 text-[9px] font-mono outline-none min-w-0 truncate tabular-nums ${isDark ? 'text-white/90' : 'text-neutral-800'}`} 
      />
    </div>
  </div>
);

const SecurityInfo: React.FC = () => (
  <div className="p-4 bg-[var(--accent)]/5 border border-[var(--accent)]/10 rounded-xl space-y-3">
    <div className="flex items-center gap-2 text-[var(--accent)]">
       <Shield className="w-3.5 h-3.5" />
       <span className="text-[10px] font-black uppercase tracking-widest">Bảo mật & Quyền riêng tư</span>
    </div>
    <ul className="space-y-3">
       {[
         { title: 'Mã hóa HTTPS', desc: 'Mọi giao tiếp giữa bong bóng chat và máy chủ đều được mã hóa toàn diện.' },
         { title: 'Cô lập dữ liệu', desc: 'Widget chạy trong một iframe cô lập, không thể truy cập dữ liệu nhạy cảm trên website của bạn.' },
         { title: 'Kiểm soát truy cập', desc: 'Nếu bạn bật "Bảo mật quyền truy cập", khách hàng vẫn phải nhập mật khẩu ngay cả khi dùng bubble.' }
       ].map((item, i) => (
         <li key={i} className="space-y-1">
           <div className="text-[10px] font-bold text-[var(--text-main)] uppercase tracking-tight flex items-center gap-1.5">
             <div className="w-1 h-1 rounded-full bg-[var(--accent)] opacity-40" />
             {item.title}
           </div>
           <p className="text-[10px] text-[var(--text-dim)] leading-relaxed pl-2.5 opacity-80">{item.desc}</p>
         </li>
       ))}
    </ul>
  </div>
);

export const ProjectSettings: React.FC = () => {
  const {
    currentProject,
    customDomain,
    handleUpdateDomain,
    handleRemoveDomain,
    handleVerifyDomain,
    isVerifyingDomain,
    setShowDomainSettings,
    handleUpdateProjectSettings,
    setProcessError,
    setCustomDomain,
    lang
  } = useWorkspace();

  const [activeTab, setActiveTab] = useState('general');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [isEditingDomain, setIsEditingDomain] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [lastCopied, setLastCopied] = useState<string | null>(null);

  const [localSettings, setLocalSettings] = useState({
    logoLightUrl: currentProject?.logoLightUrl || '',
    logoDarkUrl: currentProject?.logoDarkUrl || '',
    isAuthEnabled: currentProject?.isAuthEnabled || false,
    password: '',
    headerLinks: currentProject?.headerLinks || [],
    seoTitle: currentProject?.seoTitle || '',
    seoDescription: currentProject?.seoDescription || '',
    brandConfig: currentProject?.brandConfig || DEFAULT_BRAND_CONFIG
  });

  useEffect(() => {
    if (currentProject) {
      setLocalSettings({
        logoLightUrl: currentProject.logoLightUrl || '',
        logoDarkUrl: currentProject.logoDarkUrl || '',
        isAuthEnabled: currentProject.isAuthEnabled || false,
        password: '',
        headerLinks: currentProject.headerLinks || [],
        seoTitle: currentProject.seoTitle || '',
        seoDescription: currentProject.seoDescription || '',
        brandConfig: currentProject.brandConfig || DEFAULT_BRAND_CONFIG
      });
      setHasChanges(false);
    }
  }, [currentProject?.id]);

  const updateLocal = (update: Partial<typeof localSettings>) => {
    setLocalSettings(prev => ({ ...prev, ...update }));
    setHasChanges(true);
  };

  const handleGlobalSave = async () => {
    if (!currentProject) return;
    setIsSaving(true);
    try {
      const updated = await handleUpdateProjectSettings(localSettings);
      if (!updated) { window.alert('Could not save settings. Check the password and try again.'); return; }
      setLocalSettings(prev => ({ ...prev, password: '' }));
      setHasChanges(false);
    } finally {
      setIsSaving(false);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setLastCopied(id);
    setTimeout(() => setLastCopied(null), 2000);
  };

  if (!currentProject) return null;

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>, mode: 'light' | 'dark') => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 500 * 1024) return setProcessError({ message: 'Max size 500KB.' } as any);
    const reader = new FileReader();
    reader.onloadend = () => {
      if (mode === 'light') updateLocal({ logoLightUrl: reader.result as string });
      else updateLocal({ logoDarkUrl: reader.result as string });
    };
    reader.readAsDataURL(file);
  };

  const publicLink = currentProject.customDomain && currentProject.isDomainVerified
    ? `https://${currentProject.customDomain}`
    : `${window.location.origin}/p/${encodeURIComponent(currentProject.slug)}`;

  return (
    <div className="fixed inset-0 z-[200] bg-[var(--bg)] flex flex-col h-screen overflow-hidden animate-in fade-in duration-300">
      <header className="shrink-0 h-14 px-4 md:px-6 border-b border-[var(--border)] bg-[var(--bg)] flex justify-between items-center z-50">
        <div className="flex items-center gap-3 md:gap-4 overflow-hidden">
          <div className="flex items-center gap-2.5 shrink-0">
            <SettingsIcon className="w-4 h-4 text-[var(--accent)]" />
            <h1 className="hidden sm:block text-[11px] font-black uppercase tracking-[3px] text-[var(--text-main)]">Project Settings</h1>
          </div>
          <div className="hidden sm:block w-[1px] h-5 bg-[var(--border)] shrink-0" />
          <span className="text-[11px] font-black text-[var(--accent)] uppercase tracking-tight truncate">{currentProject.name}</span>
        </div>
        <div className="flex items-center gap-4">
          {hasChanges && (
            <button 
              onClick={handleGlobalSave}
              disabled={isSaving}
              className="px-6 py-2 bg-[var(--accent)] text-[var(--bg)] rounded-full text-[10px] font-black uppercase tracking-widest hover:brightness-110 transition-all flex items-center gap-2"
            >
              <Save className="w-3.5 h-3.5" /> {isSaving ? 'Saving...' : 'Save Changes'}
            </button>
          )}
          <button onClick={() => setShowDomainSettings(false)} className="w-9 h-9 flex items-center justify-center rounded-xl hover:bg-red-500/10 hover:text-red-500 transition-all text-[var(--text-dim)] border border-transparent hover:border-red-500/20">
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        <aside className="shrink-0 w-full lg:w-60 border-b lg:border-b-0 lg:border-r border-[var(--border)] bg-[var(--surface)]/30 backdrop-blur-sm flex flex-row lg:flex-col p-2 lg:p-4 gap-1.5 overflow-x-auto lg:overflow-y-auto no-scrollbar scroll-smooth">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-none lg:w-full flex items-center gap-3 px-4 py-2.5 lg:py-3 rounded-xl transition-all group ${
                  isActive ? 'bg-[var(--accent)] text-[var(--bg)] font-bold lg:translate-x-1' : 'text-[var(--text-dim)] hover:text-[var(--text-main)] hover:bg-[var(--btn-hover)]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 lg:w-4 h-4 ${isActive ? 'opacity-100' : 'opacity-50 group-hover:opacity-80'}`} />
                <span className="text-[11px] lg:text-[12px] uppercase tracking-wider font-black whitespace-nowrap lg:truncate">{lang === 'English' ? tab.en : tab.label}</span>
              </button>
            );
          })}
        </aside>

        <main className="flex-1 overflow-y-auto bg-[var(--bg)] p-4 md:p-8 lg:p-12 scroll-smooth">
          <div className="w-full space-y-8 animate-in fade-in duration-500">
            {activeTab === 'general' && (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
                <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 space-y-5">
                  <div className="flex items-center gap-2 mb-1">
                     <Globe className="w-4 h-4 text-[var(--accent)]" />
                     <h3 className="text-[12px] font-black uppercase tracking-widest text-[var(--text-main)]">Deployment</h3>
                  </div>
                  <div className="flex items-center justify-between p-4 bg-[var(--bg)] border border-[var(--border)] rounded-xl">
                    <span className="text-[11px] font-bold text-[var(--text-dim)] uppercase tracking-tight">Status</span>
                    <div className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest flex items-center gap-2 ${currentProject.isDeployed ? 'bg-green-500/10 text-green-500' : 'bg-orange-500/10 text-orange-500'}`}>
                      <div className={`w-1.5 h-1.5 rounded-full ${currentProject.isDeployed ? 'bg-green-500 animate-pulse' : 'bg-orange-500'}`} />
                      {currentProject.isDeployed ? 'Live' : 'Pending'}
                    </div>
                  </div>
                  {currentProject.isDeployed && (
                    <div className="flex flex-col gap-2 p-4 bg-[var(--bg)] border border-[var(--border)] rounded-xl group transition-all hover:border-[var(--accent)]/30">
                      <span className="text-[9px] uppercase tracking-widest text-[var(--text-dim)] font-black opacity-60">Public Portal Link</span>
                      <a href={publicLink} target="_blank" rel="noreferrer" className="text-[var(--accent)] hover:underline font-bold text-[15px] flex items-center gap-2 truncate">
                        {publicLink} <ExternalLink className="w-4 h-4 opacity-40 group-hover:opacity-100 transition-opacity" />
                      </a>
                    </div>
                  )}
                </div>

                <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 space-y-5">
                  <div className="flex items-center gap-2 mb-1">
                     <SettingsIcon className="w-4 h-4 text-[var(--accent)]" />
                     <h3 className="text-[12px] font-black uppercase tracking-widest text-[var(--text-main)]">Domain Settings</h3>
                  </div>
                  {currentProject.customDomain && !isEditingDomain ? (
                    <div className="space-y-5">
                      <div className="flex items-center justify-between p-4 bg-[var(--bg)] border border-[var(--border)] rounded-xl">
                        <div className="flex flex-col gap-0.5">
                          <span className="text-[14px] font-bold text-[var(--text-main)] flex items-center gap-2">
                            {currentProject.customDomain} {currentProject.isDomainVerified && <Check className="w-4 h-4 text-green-500" />}
                          </span>
                          <span className="text-[9px] uppercase font-black tracking-widest text-[var(--text-dim)] opacity-60">Custom Domain Connected</span>
                        </div>
                        <div className="flex gap-1.5">
                          <button onClick={() => setIsEditingDomain(true)} className="p-2 hover:bg-[var(--btn-hover)] rounded-xl transition-all"><SettingsIcon className="w-4 h-4" /></button>
                          <button onClick={() => setShowDeleteConfirm(true)} className="p-2 hover:bg-red-500/10 text-red-500 rounded-xl transition-all"><X className="w-4 h-4" /></button>
                        </div>
                      </div>
                      {currentProject.customDomainToken && (
                        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] overflow-x-auto no-scrollbar">
                           <div className="min-w-[400px]">
                           <div className="grid grid-cols-4 bg-[var(--btn-hover)] p-3 px-4 text-[9px] font-black uppercase tracking-widest text-[var(--text-dim)]">
                             <span>Type</span><span>Host</span><span className="col-span-2">Value</span>
                           </div>
                           <div className="divide-y divide-[var(--border)] font-mono text-[10px]">
                             <div className="grid grid-cols-4 p-3 px-4 items-center">
                               <span className="font-bold text-[var(--accent)] uppercase">CNAME</span><span className="opacity-50">@</span>
                               <div className="col-span-2 flex items-center justify-between gap-2">
                                 <span className="break-all opacity-80">cname.vercel-dns.com</span>
                                 <button onClick={() => copyToClipboard('cname.vercel-dns.com', 'cname')} className="p-1.5 hover:bg-[var(--btn-hover)] rounded-lg shrink-0 transition-all active:scale-90"><Copy className="w-3.5 h-3.5" /></button>
                               </div>
                             </div>
                             <div className="grid grid-cols-4 p-3 px-4 items-center">
                               <span className="font-bold text-[var(--accent)] uppercase">TXT</span><span className="opacity-50">_vercel</span>
                               <div className="col-span-2 flex items-center justify-between gap-2">
                                 <span className="break-all opacity-80 leading-relaxed">vc-domain-verify={currentProject.customDomain},{currentProject.customDomainToken}</span>
                                 <button onClick={() => copyToClipboard(`vc-domain-verify=${currentProject.customDomain},${currentProject.customDomainToken}`, 'txt')} className="p-1.5 hover:bg-[var(--btn-hover)] rounded-lg shrink-0 transition-all active:scale-90"><Copy className="w-3.5 h-3.5" /></button>
                               </div>
                             </div>
                           </div>
                           </div>
                        </div>
                      )}
                      <button onClick={handleVerifyDomain} disabled={currentProject.isDomainVerified || isVerifyingDomain} className={`w-full py-3 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all ${currentProject.isDomainVerified ? 'bg-green-500/10 text-green-500 cursor-default border border-green-500/20' : 'bg-[var(--text-main)] text-[var(--bg)] hover:brightness-110'}`}>
                        {isVerifyingDomain ? 'Verifying...' : currentProject.isDomainVerified ? 'Verified Success' : 'Verify Configuration'}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase tracking-widest text-[var(--text-dim)]">Domain URL</label>
                        <input type="text" placeholder="docs.yourcompany.com" value={customDomain} onChange={(e) => setCustomDomain(e.target.value)} className="w-full bg-[var(--bg)] border border-[var(--border)] rounded-xl py-3 px-4 outline-none focus:border-[var(--accent)] text-[14px] font-medium transition-all" />
                      </div>
                      <button onClick={handleUpdateDomain} className="w-full py-3 bg-[var(--text-main)] text-[var(--bg)] rounded-xl font-black text-[10px] uppercase tracking-widest hover:brightness-110">Connect Domain</button>
                      {currentProject.customDomain && <button onClick={() => setIsEditingDomain(false)} className="w-full text-[10px] uppercase font-black text-[var(--text-dim)] hover:text-red-500 transition-colors">Cancel Edit</button>}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'branding' && (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
                <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 space-y-6">
                   <div className="flex items-center gap-2 mb-1">
                      <ImageIcon className="w-4 h-4 text-[var(--accent)]" />
                      <h3 className="text-[12px] font-black uppercase tracking-widest text-[var(--text-main)]">Brand Identity</h3>
                   </div>
                   <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                      {[ { mode: 'dark', label: 'Dark Logo', url: localSettings.logoDarkUrl, bg: 'bg-white', text: 'Black on White' }, { mode: 'light', label: 'Light Logo', url: localSettings.logoLightUrl, bg: 'bg-[#0F0F11]', text: 'White on Dark' }].map(l => (
                        <div key={l.mode} className="space-y-3">
                           <div className="flex flex-col">
                             <span className="text-[10px] font-bold text-[var(--text-main)] uppercase tracking-tight">{l.label}</span>
                             <span className="text-[8px] uppercase tracking-widest text-[var(--text-dim)] opacity-50">{l.text}</span>
                           </div>
                           <div className={`aspect-square rounded-2xl border border-[var(--border)] ${l.bg} flex items-center justify-center overflow-hidden relative group transition-all hover:border-[var(--accent)]/30`}>
                              {l.url ? <img src={l.url} className="w-full h-full object-contain p-4 transition-transform group-hover:scale-105" /> : <ImageIcon className="w-6 h-6 opacity-5" />}
                              <div className="absolute inset-0 bg-black/70 opacity-0 group-hover:opacity-100 transition-all flex flex-col items-center justify-center gap-2.5 backdrop-blur-xs">
                                 <input type="file" accept="image/png" onChange={(e) => handleLogoUpload(e, l.mode as any)} className="absolute inset-0 opacity-0 cursor-pointer" />
                                 <button className="px-5 py-1.5 bg-white text-black text-[9px] font-black uppercase rounded-lg">Upload New</button>
                                 {l.url && <button onClick={() => updateLocal({ [l.mode === 'light' ? 'logoLightUrl' : 'logoDarkUrl']: '' })} className="text-[9px] font-bold text-red-400 hover:text-red-300">Remove Image</button>}
                              </div>
                           </div>
                        </div>
                      ))}
                   </div>
                </div>

                <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 space-y-8">
                   <div className="flex items-center gap-2 mb-1">
                      <Palette className="w-4 h-4 text-[var(--accent)]" />
                      <h3 className="text-[12px] font-black uppercase tracking-widest text-[var(--text-main)]">Visual Style</h3>
                   </div>
                   <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                      <div className="space-y-3">
                         <label className="text-[10px] font-black uppercase tracking-widest text-[var(--text-dim)]">Default Theme</label>
                         <div className="flex p-1.5 bg-[var(--bg)] border border-[var(--border)] rounded-xl">
                            {['light', 'dark'].map(t => (
                              <button key={t} onClick={() => updateLocal({ brandConfig: { ...localSettings.brandConfig, defaultTheme: t as any } })} className={`flex-1 py-2.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${localSettings.brandConfig.defaultTheme === t ? 'bg-[var(--accent)] text-[var(--bg)]' : 'text-[var(--text-dim)] hover:text-[var(--text-main)]'}`}>{t}</button>
                            ))}
                         </div>
                      </div>
                      <div className="space-y-3">
                         <label className="text-[10px] font-black uppercase tracking-widest text-[var(--text-dim)]">Typography</label>
                         <select value={localSettings.brandConfig.light.font} onChange={(e) => { const f = e.target.value; updateLocal({ brandConfig: { ...localSettings.brandConfig, light: { ...localSettings.brandConfig.light, font: f }, dark: { ...localSettings.brandConfig.dark, font: f } } }); }} className="w-full bg-[var(--bg)] border border-[var(--border)] rounded-xl px-4 py-3 text-[13px] outline-none font-medium focus:border-[var(--accent)] transition-all">
                            {FONT_OPTIONS.map(f => <option key={f.value} value={f.value}>{f.name}</option>)}
                         </select>
                      </div>
                   </div>
                   <div className="grid grid-cols-1 gap-6 pt-6 border-t border-[var(--border)]/30">
                      {[ 
                        { theme: 'light', label: 'Light Theme', icon: Sun, bg: '#F9F9F9', border: 'border-neutral-200' },
                        { theme: 'dark', label: 'Dark Theme', icon: Moon, bg: '#0A0A0B', border: 'border-white/5' }
                      ].map(t => (
                        <div key={t.theme} className={`p-4 rounded-2xl space-y-4 border ${t.border}`} style={{ backgroundColor: t.bg }}>
                           <span className={`text-[9px] font-black uppercase tracking-widest flex items-center gap-2 ${t.theme === 'light' ? 'text-neutral-400' : 'text-white/20'}`}>
                             <t.icon className="w-3 h-3" /> {t.label}
                           </span>
                           <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-4">
                              <ColorInput label="Background" value={(localSettings.brandConfig as any)[t.theme].bg} onChange={(v) => updateLocal({ brandConfig: { ...localSettings.brandConfig, [t.theme]: { ...(localSettings.brandConfig as any)[t.theme], bg: v } } })} isDark={t.theme === 'dark'} />
                              <ColorInput label="Main Text" value={(localSettings.brandConfig as any)[t.theme].text} onChange={(v) => updateLocal({ brandConfig: { ...localSettings.brandConfig, [t.theme]: { ...(localSettings.brandConfig as any)[t.theme], text: v } } })} isDark={t.theme === 'dark'} />
                              <ColorInput label="Header Text" value={(localSettings.brandConfig as any)[t.theme].headerText || (localSettings.brandConfig as any)[t.theme].text} onChange={(v) => updateLocal({ brandConfig: { ...localSettings.brandConfig, [t.theme]: { ...(localSettings.brandConfig as any)[t.theme], headerText: v } } })} isDark={t.theme === 'dark'} />
                              <ColorInput label="Button Color" value={(localSettings.brandConfig as any)[t.theme].accent || (t.theme === 'dark' ? '#FFFFFF' : '#000000')} onChange={(v) => updateLocal({ brandConfig: { ...localSettings.brandConfig, [t.theme]: { ...(localSettings.brandConfig as any)[t.theme], accent: v } } })} isDark={t.theme === 'dark'} />
                              <ColorInput label="Sidebar" value={(localSettings.brandConfig as any)[t.theme].sidebar || (t.theme === 'dark' ? '#0F0F11' : '#FFFFFF')} onChange={(v) => updateLocal({ brandConfig: { ...localSettings.brandConfig, [t.theme]: { ...(localSettings.brandConfig as any)[t.theme], sidebar: v } } })} isDark={t.theme === 'dark'} />
                              <ColorInput label="Chat Bg" value={(localSettings.brandConfig as any)[t.theme].chatBg || (localSettings.brandConfig as any)[t.theme].bg} onChange={(v) => updateLocal({ brandConfig: { ...localSettings.brandConfig, [t.theme]: { ...(localSettings.brandConfig as any)[t.theme], chatBg: v } } })} isDark={t.theme === 'dark'} />
                              <ColorInput label="Chat Input" value={(localSettings.brandConfig as any)[t.theme].chatInput || (t.theme === 'dark' ? '#0F0F11' : '#FFFFFF')} onChange={(v) => updateLocal({ brandConfig: { ...localSettings.brandConfig, [t.theme]: { ...(localSettings.brandConfig as any)[t.theme], chatInput: v } } })} isDark={t.theme === 'dark'} />
                           </div>
                        </div>
                      ))}
                   </div>
                </div>
              </div>
            )}

            {activeTab === 'seo' && (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
                <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 space-y-6">
                   <div className="flex items-center gap-2 mb-1">
                      <Search className="w-4 h-4 text-[var(--accent)]" />
                      <h3 className="text-[12px] font-black uppercase tracking-widest text-[var(--text-main)]">Search Optimization</h3>
                   </div>
                   <div className="space-y-6">
                      <div className="space-y-2.5">
                         <div className="flex justify-between text-[10px] font-black uppercase tracking-widest text-[var(--text-dim)]"><span>Title Tag</span><span className={localSettings.seoTitle.length > 60 ? 'text-red-500' : 'opacity-60'}>{localSettings.seoTitle.length}/60</span></div>
                         <input type="text" placeholder={currentProject.name} value={localSettings.seoTitle} onChange={(e) => updateLocal({ seoTitle: e.target.value })} className="w-full bg-[var(--bg)] border border-[var(--border)] rounded-xl px-4 py-3.5 text-[14px] font-medium outline-none focus:border-[var(--accent)] transition-all" />
                      </div>
                      <div className="space-y-2.5">
                         <div className="flex justify-between text-[10px] font-black uppercase tracking-widest text-[var(--text-dim)]"><span>Meta Description</span><span className={localSettings.seoDescription.length > 160 ? 'text-red-500' : 'opacity-60'}>{localSettings.seoDescription.length}/160</span></div>
                         <textarea rows={4} placeholder={currentProject.description || "Describe your project for search engines..."} value={localSettings.seoDescription} onChange={(e) => updateLocal({ seoDescription: e.target.value })} className="w-full bg-[var(--bg)] border border-[var(--border)] rounded-xl px-4 py-3.5 text-[14px] font-medium outline-none resize-none leading-relaxed focus:border-[var(--accent)] transition-all" />
                      </div>
                   </div>
                </div>
                <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 space-y-5">
                   <div className="flex items-center gap-2 mb-1">
                      <ExternalLink className="w-4 h-4 text-[var(--accent)]" />
                      <h3 className="text-[12px] font-black uppercase tracking-widest text-[var(--text-main)]">Google Result Preview</h3>
                   </div>
                   <div className="p-6 bg-white border border-neutral-200 rounded-2xl space-y-1.5">
                      <div className="text-[12px] text-neutral-500 flex items-center gap-1.5 truncate mb-0.5">
                        <Globe className="w-3 h-3" /> {publicLink}
                      </div>
                      <div className="text-[#1a0dab] text-[18px] hover:underline cursor-pointer truncate font-medium">{localSettings.seoTitle || currentProject.name}</div>
                      <div className="text-[#4d5156] text-[13px] line-clamp-3 leading-relaxed opacity-90">{localSettings.seoDescription || currentProject.description || "No description provided. Search engines will generate one from content."}</div>
                   </div>
                </div>
              </div>
            )}

            {activeTab === 'security' && (
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
                <div className="xl:col-span-2 bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 md:p-8 space-y-8">
                   <div className="flex items-center justify-between">
                      <div className="space-y-1">
                         <h3 className="text-[15px] font-bold text-[var(--text-main)] uppercase tracking-tight flex items-center gap-2">
                           <Lock className="w-4 h-4 text-[var(--accent)]" /> Bảo mật quyền truy cập (Private Documentation)
                         </h3>
                         <p className="text-[12px] text-[var(--text-dim)] opacity-80">Yêu cầu mật khẩu chung để xem nội dung trang Public và sử dụng Chat Widget.</p>
                      </div>
                      <button onClick={() => updateLocal({ isAuthEnabled: !localSettings.isAuthEnabled })} className={`w-14 h-7 rounded-full transition-all relative shrink-0 ${localSettings.isAuthEnabled ? 'bg-[var(--accent)]' : 'bg-neutral-800'}`}>
                        <div className={`absolute top-1 w-5 h-5 rounded-full bg-white transition-all ${localSettings.isAuthEnabled ? 'left-8' : 'left-1'}`} />
                      </button>
                   </div>
                   {localSettings.isAuthEnabled && (
                     <div className="pt-8 border-t border-[var(--border)]/30 animate-in slide-in-from-top-4 duration-300">
                        <div className="space-y-3 max-w-sm">
                           <label className="text-[10px] font-black uppercase tracking-widest text-[var(--text-dim)]">Mật khẩu truy cập chung</label>
                           <input type="password" placeholder="Nhập mật khẩu mới..." value={localSettings.password} onChange={(e) => updateLocal({ password: e.target.value })} className="w-full bg-[var(--bg)] border border-[var(--border)] rounded-xl px-4 py-3.5 text-[14px] font-medium outline-none focus:border-[var(--accent)] transition-all" />
                           <p className="text-[10px] text-[var(--text-dim)] italic opacity-60">Mật khẩu này sẽ được yêu cầu cho tất cả khách truy cập không xác thực.</p>
                        </div>
                     </div>
                   )}
                </div>
                <div className="space-y-6">
                   <SecurityInfo />
                </div>
              </div>
            )}

            {activeTab === 'navigation' && (
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
                 <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 space-y-5">
                    <h3 className="text-[12px] font-black uppercase tracking-widest text-[var(--text-main)]">Add Portal Link</h3>
                    <div className="space-y-4">
                       <div className="space-y-1.5">
                          <label className="text-[9px] font-black uppercase tracking-widest text-[var(--text-dim)]">Link Label</label>
                          <input id="link-l" type="text" placeholder="e.g. Documentation, Help" className="w-full bg-[var(--bg)] border border-[var(--border)] rounded-xl px-4 py-3 text-[13px] font-medium outline-none focus:border-[var(--accent)]" />
                       </div>
                       <div className="space-y-1.5">
                          <label className="text-[9px] font-black uppercase tracking-widest text-[var(--text-dim)]">Destination URL</label>
                          <input id="link-u" type="text" placeholder="https://yourwebsite.com" className="w-full bg-[var(--bg)] border border-[var(--border)] rounded-xl px-4 py-3 text-[13px] font-medium outline-none focus:border-[var(--accent)]" />
                       </div>
                       <button onClick={() => { const l = document.getElementById('link-l') as any, u = document.getElementById('link-u') as any; if (l.value && u.value) { updateLocal({ headerLinks: [...localSettings.headerLinks, { label: l.value, url: u.value }] }); l.value = ''; u.value = ''; } }} className="w-full py-3 bg-[var(--text-main)] text-[var(--bg)] rounded-xl font-black text-[10px] uppercase tracking-widest hover:brightness-110 transition-all active:scale-98">Add Link to Header</button>
                    </div>
                 </div>
                 <div className="xl:col-span-2 bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 flex flex-col gap-5">
                    <h3 className="text-[12px] font-black uppercase tracking-widest text-[var(--text-main)]">Active Header Links</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                       {localSettings.headerLinks.map((link, idx) => (
                         <div key={idx} className="flex items-center justify-between bg-[var(--bg)] border border-[var(--border)] p-4 rounded-xl group hover:border-[var(--accent)]/50 transition-all hover:bg-[var(--btn-hover)]">
                            <div className="flex flex-col gap-0.5 overflow-hidden">
                               <span className="font-bold text-[13px] text-[var(--text-main)] truncate">{link.label}</span>
                               <span className="text-[10px] text-[var(--text-dim)] truncate opacity-50 font-mono tracking-tight">{link.url}</span>
                            </div>
                            <button onClick={() => updateLocal({ headerLinks: localSettings.headerLinks.filter((_, i) => i !== idx) })} className="w-8 h-8 flex items-center justify-center text-[var(--text-dim)] hover:text-red-500 hover:bg-red-500/5 rounded-lg transition-all"><X className="w-4 h-4" /></button>
                         </div>
                       ))}
                       {localSettings.headerLinks.length === 0 && <div className="col-span-full py-16 text-center border-2 border-dashed border-[var(--border)] rounded-2xl opacity-20 text-[10px] font-black uppercase tracking-widest">No navigation links configured</div>}
                    </div>
                 </div>
              </div>
            )}

            {activeTab === 'widget' && (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
                 <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 space-y-8">
                    <div className="flex items-center justify-between">
                       <div className="space-y-1">
                          <h3 className="text-[12px] font-black uppercase tracking-widest text-[var(--text-main)]">Enable Bubble Widget</h3>
                          <p className="text-[10px] text-[var(--text-dim)] opacity-70">Show the floating chat button on your external websites.</p>
                       </div>
                       <button onClick={() => { const b = (localSettings.brandConfig as any)?.bubble || { enabled: true, color: '#000000', iconUrl: '' }; updateLocal({ brandConfig: { ...localSettings.brandConfig, bubble: { ...b, enabled: !b.enabled } } }); }} className={`w-14 h-7 rounded-full transition-all relative shrink-0 ${(localSettings.brandConfig as any)?.bubble?.enabled !== false ? 'bg-[var(--accent)]' : 'bg-neutral-800'}`}>
                         <div className={`absolute top-1 w-5 h-5 rounded-full bg-white transition-all ${(localSettings.brandConfig as any)?.bubble?.enabled !== false ? 'left-8' : 'left-1'}`} />
                       </button>
                    </div>
                    <div className="space-y-6 pt-6 border-t border-[var(--border)]/30">
                       <h4 className="text-[10px] font-black uppercase tracking-widest text-[var(--text-dim)] flex items-center gap-2"><Palette className="w-3.5 h-3.5" /> Appearance Settings</h4>
                       <div className="flex flex-col sm:flex-row gap-6 sm:gap-10">
                          <ColorInput label="Button Color" value={(localSettings.brandConfig as any)?.bubble?.color || '#000000'} onChange={(val) => updateLocal({ brandConfig: { ...localSettings.brandConfig, bubble: { ...((localSettings.brandConfig as any)?.bubble || {}), color: val } } })} />
                          <div className="space-y-2.5">
                             <label className="text-[9px] font-black uppercase tracking-widest text-[var(--text-dim)]">Custom Icon</label>
                             <div className="flex items-center gap-4">
                                <div className="w-12 h-12 rounded-xl border border-[var(--border)] bg-[var(--bg)] flex items-center justify-center overflow-hidden relative group">
                                   {(localSettings.brandConfig as any)?.bubble?.iconUrl ? <img src={(localSettings.brandConfig as any).bubble.iconUrl} className="w-full h-full object-contain p-2" /> : <MessageSquare className="w-5 h-5 opacity-10" />}
                                   {(localSettings.brandConfig as any)?.bubble?.iconUrl && <button onClick={() => updateLocal({ brandConfig: { ...localSettings.brandConfig, bubble: { ...((localSettings.brandConfig as any)?.bubble || {}), iconUrl: '' } } })} className="absolute inset-0 bg-red-500/80 text-white opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all"><X className="w-4 h-4" /></button>}
                                </div>
                                <div className="relative">
                                   <input type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) { const r = new FileReader(); r.onloadend = () => updateLocal({ brandConfig: { ...localSettings.brandConfig, bubble: { ...((localSettings.brandConfig as any)?.bubble || {}), iconUrl: r.result as string } } }); r.readAsDataURL(f); } }} className="absolute inset-0 opacity-0 cursor-pointer" />
                                   <button className="px-4 py-2 bg-[var(--btn-hover)] text-[9px] font-black uppercase rounded-lg hover:bg-[var(--btn-active)] transition-all">Upload Icon</button>
                                </div>
                             </div>
                          </div>
                       </div>
                    </div>
                    <div className="pt-2">
                       <SecurityInfo />
                    </div>
                 </div>
                 <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 space-y-6">
                    <div className="space-y-1">
                       <h3 className="text-[12px] font-black uppercase tracking-widest text-[var(--text-main)]">Hướng dẫn nhúng (Embedding Guide)</h3>
                       <p className="text-[11px] text-[var(--text-dim)] leading-relaxed">Dán đoạn mã dưới đây vào file HTML website của bạn, tốt nhất là ngay trước thẻ đóng <code className="text-[var(--accent)] font-mono font-bold">&lt;/body&gt;</code>.</p>
                    </div>
                    <div className="bg-[#0A0A0B] rounded-2xl p-6 relative group overflow-hidden border border-white/5">
                       <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-[var(--accent)] to-transparent opacity-40" />
                       <pre className="text-[11px] text-indigo-300 font-mono overflow-x-auto hide-scrollbar leading-relaxed">{`<script 
  src="${window.location.origin}/bubble.js" 
  data-project="${currentProject.slug}"
></script>`}</pre>
                       <button onClick={() => copyToClipboard(`<script src="${window.location.origin}/bubble.js" data-project="${currentProject.slug}"></script>`, 'bubble')} className="absolute top-4 right-4 p-2 bg-white/5 hover:bg-white/10 rounded-xl text-white transition-all opacity-0 group-hover:opacity-100 backdrop-blur-sm border border-white/10">
                         {lastCopied === 'bubble' ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                       </button>
                    </div>
                    <div className="p-4 bg-blue-500/5 border border-blue-500/10 rounded-xl flex gap-4">
                       <Info className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
                       <p className="text-[11px] text-[var(--text-dim)] leading-relaxed italic">
                         Note: The chat UI uses an iframe. Only embed scripts from an instance you trust.
                       </p>
                    </div>
                 </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {showDeleteConfirm && (
        <div className="fixed inset-0 z-[300] bg-black/70 backdrop-blur-md flex items-center justify-center p-4 sm:p-6">
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-10 max-w-sm w-full animate-in zoom-in-95 duration-200 text-center">
            <div className="w-16 h-16 bg-red-500/10 text-red-500 rounded-3xl flex items-center justify-center mb-6 mx-auto">
              <Shield className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold mb-2 uppercase tracking-tighter">Remove Domain?</h3>
            <p className="text-[13px] text-[var(--text-dim)] mb-10 leading-relaxed">This will disconnect your custom domain. Your portal will return to the system default URL.</p>
            <div className="grid grid-cols-2 gap-4">
              <button onClick={() => setShowDeleteConfirm(false)} className="py-4 bg-[var(--btn-hover)] rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-[var(--btn-active)] transition-all">Cancel</button>
              <button onClick={async () => { await handleRemoveDomain(); setShowDeleteConfirm(false); }} className="py-4 bg-red-500 text-white rounded-2xl font-black text-[10px] uppercase tracking-widest hover:brightness-110 transition-all">Confirm</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
