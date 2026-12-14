import React from 'react';
import { Settings, Sun, Moon, ArrowRight, X, Plus, Clock, Trash2, Loader2, ArrowDown, Menu, List, Hash, FileText, ChevronRight, ChevronDown, Folder, AlertCircle } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useWorkspace } from '../../context/WorkspaceContext';
import { RecursiveNav } from '../RecursiveNav';
import { RecursiveWiki } from '../RecursiveWiki';
import { getSectionId, extractEmail, extractAllContactInfo, mergeSections, extractFirstUrl, formatImageUrlsToMarkdown } from '../../utils/helpers';
import { ChatInput } from '../Chat/ChatInput';
import { SectionNavigator } from '../Navigation/SectionNavigator';
import { ThemeToggle } from '../Navigation/ThemeToggle';
import { withAppClientKey } from '../../api/appHeaders';
import { storeProjectAccessToken } from '../../api/projectAccess';

export const PublicPortal: React.FC = () => {
   const API_URL = import.meta.env.DEV ? '' : (import.meta.env.VITE_API_URL || '');
   const {
      activeSectionId,
      allSections,
      chatContainerRef,
      chatSessions,
      chatWidth,
      currentSessionId,
      deleteSession,
      deleteSessionId,
      findSectionById,
      handleChat,
      handleScroll,
      input,
      isChatting,
      isPublicChatOpen,
      isResizing,
      lang,
      loadSession,
      loadPublicProject,
      messages,
      messagesEndRef,
      publicProject,
      scrollToBottom,
      scrollToSection,
      setActiveSectionId,
      setInput,
      setIsPublicChatOpen,
      setIsPublicMode,
      setLang,
      setShowApiKeySettings,
      setShowHistory,
      setShowScrollButton,
      setTheme,
      showHistory,
      showScrollButton,
      startResizingChat,
      theme,
      isLoadingDocuments,
      isSidebarOpen,
      setIsSidebarOpen,
      isWidgetMode,
      documents,
      setCurrentSessionId,
      setMessages
   } = useWorkspace();

    React.useEffect(() => {
       if (isWidgetMode) {
          setIsPublicChatOpen(true);
       }
    }, [isWidgetMode, setIsPublicChatOpen]);

    // Logic to transform specific documentation sections into "Real URLs" in the header
    const categories = React.useMemo(() => [
        { key: 'register', keywords: /đăng ký|register|tạo tài khoản/i, label: lang === 'English' ? 'Register' : 'Đăng ký' },
        { key: 'policy', keywords: /chính sách|bảo mật|điều khoản|privacy|terms|policy/i, label: lang === 'English' ? 'Policy' : 'Chính sách' },
        { key: 'pricing', keywords: /giá|pricing|gói dịch vụ|bảng giá/i, label: lang === 'English' ? 'Pricing' : 'Bảng giá' },
        { key: 'contact', keywords: /liên hệ|hỗ trợ|contact|support/i, label: lang === 'English' ? 'Contact' : 'Liên hệ' },
        { key: 'discussion', keywords: /thảo luận|discussion|discussions|diễn đàn/i, label: lang === 'English' ? 'Discussions' : 'Thảo luận' },
        { key: 'categories', keywords: /danh mục|category|categories|phân loại/i, label: lang === 'English' ? 'Categories' : 'Danh mục' },
        { key: 'search', keywords: /tìm kiếm|search|tra cứu/i, label: lang === 'English' ? 'Search' : 'Tìm kiếm' },
        { key: 'settings', keywords: /cài đặt|settings|cấu hình/i, label: lang === 'English' ? 'Settings' : 'Cài đặt' },
    ], [lang]);

   const foundSection = React.useMemo(() => 
      activeSectionId ? findSectionById(allSections, activeSectionId) : null
   , [activeSectionId, allSections, findSectionById]);

    // Helper to localize labels that match system keywords
    const getLocalizedLabel = React.useCallback((originalLabel: string) => {
       const cat = categories.find(c => c.keywords.test(originalLabel));
       return cat ? cat.label : originalLabel;
    }, [categories]);

   const toc = React.useMemo(() => {
      const content = foundSection?.content;
      if (!content) return [];
      const lines = content.split('\n');
      const headers: { id: string; text: string; level: number }[] = [];
      lines.forEach((line) => {
        const match = line.match(/^(#{1,6})\s+(.+)$/);
        if (match) {
          const text = match[2];
          const id = text.toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-');
          headers.push({
            id,
            text,
            level: match[1].length
          });
        }
      });
      return headers;
   }, [foundSection]);

    const [showContactDropdown, setShowContactDropdown] = React.useState(false);
    const initialThemeApplied = React.useRef<string | null>(null);

    const publicDocScrollRef = React.useRef<HTMLElement>(null);
   const [isDocAtBottom, setIsDocAtBottom] = React.useState(false);

   const handlePublicDocScroll = React.useCallback(() => {
      const el = publicDocScrollRef.current;
      if (!el) return;
      const threshold = 100;
      const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < threshold;
      setIsDocAtBottom(atBottom);
   }, []);

   const matchedSections = categories.map(cat => {
      const section = allSections.find(s => cat.keywords.test(s.title || ''));
      if (!section) return null;
      
      const id = getSectionId(section);
      let url = `?s=${id}`;
      let isExternal = false;
      let contactInfo: { type: string, value: string, label: string }[] = [];

      if (cat.key === 'contact') {
         contactInfo = extractAllContactInfo(section.content || '');
         if (contactInfo.length === 1) {
            url = contactInfo[0].value;
            isExternal = true;
         }
      } else {
         const webUrl = extractFirstUrl(section.content || '');
         if (webUrl) {
            url = webUrl;
            isExternal = true;
         }
      }
      return { label: cat.label, url, id, isExternal, contactInfo };
   }).filter(Boolean) as { label: string; url: string; id: string; isExternal: boolean; contactInfo: any[] }[];

   // Enhanced Sidebar Logic: Group by Document
   const publicDocsWithSections = React.useMemo(() => {
      if (!publicProject) return [];
      
      const projectDocs = documents.filter(d => d.projectId === publicProject.id);
      
      return projectDocs.map(doc => {
         const docSections = doc.translations?.[lang]?.documentation || 
                            (doc.processedLang === lang ? doc.documentation : []) || [];
         
         return {
            id: doc.id,
            name: doc.name,
            sections: docSections
         };
      }).filter(d => d.sections.length > 0);
   }, [publicProject, documents, lang]);

   // SEO & Favicon (Non-Visual, can stay in useEffect)
   React.useEffect(() => {
      if (!publicProject) return;

      const currentTitle = publicProject.seoTitle || publicProject.name;
      const currentDesc = publicProject.seoDescription || publicProject.description || '';
      const currentLogo = publicProject.logoLightUrl || publicProject.logoDarkUrl;

      // 1. Metadata Management
      document.title = currentTitle;
      const updateMetaTag = (selector: string, content: string, attr: string = 'content') => {
         let tag = document.querySelector(selector);
         if (!tag) {
            tag = document.createElement('meta');
            if (selector.includes('property')) {
               const prop = selector.match(/property="(.+?)"/)?.[1];
               if (prop) tag.setAttribute('property', prop);
            } else if (selector.includes('name')) {
               const name = selector.match(/name="(.+?)"/)?.[1];
               if (name) tag.setAttribute('name', name);
            }
            document.head.appendChild(tag);
         }
         tag.setAttribute(attr, content);
      };

      updateMetaTag('meta[name="description"]', currentDesc);
      updateMetaTag('meta[property="og:title"]', currentTitle);
      updateMetaTag('meta[property="og:description"]', currentDesc);
      updateMetaTag('meta[property="og:image"]', currentLogo || '/logo.svg');
      updateMetaTag('meta[name="twitter:title"]', currentTitle);
      updateMetaTag('meta[name="twitter:description"]', currentDesc);
      updateMetaTag('meta[name="twitter:image"]', currentLogo || '/logo.svg');

      // 2. Favicon Management
      if (currentLogo) {
         const existingFavicon = document.querySelector('link[rel="icon"]');
         if (existingFavicon && existingFavicon.id !== 'dynamic-favicon') {
            existingFavicon.remove();
         }
         const links = [
            { rel: 'icon', id: 'dynamic-favicon' },
            { rel: 'shortcut icon', id: 'dynamic-shortcut' },
            { rel: 'apple-touch-icon', id: 'dynamic-apple-icon' }
         ];
         links.forEach(({ rel, id }) => {
            let link = document.getElementById(id) as HTMLLinkElement;
            if (!link) {
               link = document.createElement('link');
               link.id = id;
               link.rel = rel;
               document.head.appendChild(link);
            }
            link.href = currentLogo;
         });
      }
   }, [publicProject]);

   // Visual Branding (Use useLayoutEffect to prevent flicker)
   React.useLayoutEffect(() => {
      if (!publicProject || !publicProject.brandConfig) return;

      const { light, dark, defaultTheme } = publicProject.brandConfig;
      
      // 1. Initial Theme Selection
      if (initialThemeApplied.current !== defaultTheme && defaultTheme) {
         setTheme(defaultTheme);
         initialThemeApplied.current = defaultTheme;
      }

      const root = document.documentElement;
      const activeConfig = theme === 'light' ? light : dark;
      
      // 2. Apply "No Transitions" trick to prevent theme switch lag
      root.classList.add('no-transitions');

      // 3. Update CSS Variables (High Performance)
      const vars = {
         '--bg': activeConfig.bg,
         '--text-main': activeConfig.text,
         '--font-sans': activeConfig.font,
         '--header-text': activeConfig.headerText || activeConfig.text,
         '--sidebar-bg': activeConfig.sidebar || (theme === 'dark' ? '#0F0F11' : '#FFFFFF'),
         '--chat-bg': activeConfig.chatBg || activeConfig.bg,
         '--chat-input-bg': activeConfig.chatInput || (theme === 'dark' ? '#1C1C1E' : '#F3F4F6'),
         '--accent': activeConfig.accent || (theme === 'dark' ? '#FFFFFF' : '#000000'),
         '--border-strong': theme === 'dark' ? 'rgba(255, 255, 255, 0.2)' : 'rgba(74, 55, 40, 0.15)',
         '--chat-width': `${chatWidth}px`
      };

      Object.entries(vars).forEach(([key, value]) => {
         if (value) root.style.setProperty(key, value);
      });
      
      // 4. Inject only essential dynamic styles (media queries, etc)
      const styleId = 'dynamic-branding-styles';
      let styleEl = document.getElementById(styleId);
      if (!styleEl) {
         styleEl = document.createElement('style');
         styleEl.id = styleId;
         document.head.appendChild(styleEl);
      }
      
      styleEl.textContent = `
         @media (min-width: 1024px) {
            .public-main-content {
               padding-right: calc(var(--chat-width) + 60px) !important;
               padding-left: 60px !important;
            }
         }
      `;

      // 5. Cleanup "No Transitions"
      const timeout = setTimeout(() => {
         root.classList.remove('no-transitions');
      }, 50);

      return () => {
         clearTimeout(timeout);
      };
   }, [publicProject?.id, theme, chatWidth]);

   // Filtered sections for the "Main" part of the sidebar if they are not in a document (unlikely but possible)
   const globalSections = allSections.filter(s => 
      !categories.some(cat => cat.keywords.test(s.title || ''))
   );

   // The new Unified Knowledge Tree representing the merged contents of all documents
   const mergedProjectTree = React.useMemo(() => {
     return mergeSections(globalSections);
   }, [globalSections]);

   // Navigation Helper: Flatten all sections across the merged tree for Prev/Next logic
   const flatNavigation = React.useMemo(() => {
     const flatten = (sections: any[], parentId: string | null = null): { id: string, title: string }[] => {
       let result: { id: string, title: string }[] = [];
       sections.forEach(sec => {
         // Must use pre-stamped sec.id (same as RecursiveNav) so that
         // currentIndex correctly matches activeSectionId.
         const id = sec.id ?? getSectionId(sec, parentId);
         result.push({ id, title: sec.title });
         if (sec.subsections && sec.subsections.length > 0) {
           result = [...result, ...flatten(sec.subsections, id)];
         }
       });
       return result;
     };

     return flatten(mergedProjectTree);
   }, [mergedProjectTree]);

   const currentIndex = React.useMemo(() => 
     flatNavigation.findIndex(n => n.id === activeSectionId)
   , [flatNavigation, activeSectionId]);

    const prevSection = currentIndex > 0 ? flatNavigation[currentIndex - 1] : null;
    const nextSection = currentIndex < flatNavigation.length - 1 ? flatNavigation[currentIndex + 1] : null;

    // Language Switch Reset Logic: Reset to first section when language changes
    const lastLang = React.useRef(lang);
    React.useEffect(() => {
       if (lastLang.current !== lang) {
          if (flatNavigation && flatNavigation.length > 0) {
             setActiveSectionId(flatNavigation[0].id);
             // Scroll to top
             publicDocScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
          }
          lastLang.current = lang;
       }
    }, [lang, flatNavigation, setActiveSectionId]);

    const [expandedDocs, setExpandedDocs] = React.useState<Record<string, boolean>>({});
   
   // Auto-expand document containing the active section
   React.useEffect(() => {
      if (!activeSectionId || publicDocsWithSections.length === 0) return;
      
      publicDocsWithSections.forEach(doc => {
         const findInSection = (sections: any[]): boolean => {
            return sections.some(s => {
               const sid = s.id || s.title; // Basic check
               if (activeSectionId.startsWith(sid)) return true;
               if (s.subsections) return findInSection(s.subsections);
               return false;
            });
         };
         
         if (findInSection(doc.sections)) {
            setExpandedDocs(prev => ({ ...prev, [doc.id]: true }));
         }
      });
   }, [activeSectionId, publicDocsWithSections]);

   const proDocs = documents.filter(d => d.projectId === publicProject?.id);
   const hasVN = proDocs.some(d => 
     (d.translations?.['Vietnamese']?.documentation?.length || 0) > 0 || 
     (d.processedLang === 'Vietnamese' && (d.documentation?.length || 0) > 0)
   );
   const hasEN = proDocs.some(d => 
     (d.translations?.['English']?.documentation?.length || 0) > 0 || 
     (d.processedLang === 'English' && (d.documentation?.length || 0) > 0)
   );
   const hasMultiLang = hasVN && hasEN;

   const isAuthenticated = publicProject?.accessGranted === true;

   const [entryPassword, setEntryPassword] = React.useState('');
   const [isVerifying, setIsVerifying] = React.useState(false);
   const [authError, setAuthError] = React.useState('');

   const handleVerifyPassword = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!publicProject) return;
      setIsVerifying(true);
      setAuthError('');
      try {
         const res = await fetch(`${API_URL}/api/public/projects/${publicProject.slug}/verify-password`, {
            method: 'POST',
            headers: withAppClientKey({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({ password: entryPassword })
         });
         if (res.ok) {
            const result = await res.json();
            if (typeof result.token !== 'string') throw new Error('Missing access token');
            storeProjectAccessToken(publicProject.slug, result.token);
            setEntryPassword('');
            await loadPublicProject(publicProject.slug);
         } else {
            setAuthError('Mật khẩu không chính xác. Vui lòng thử lại.');
         }
      } catch (err) {
         setAuthError(lang === 'English' ? 'Connection error.' : 'Lỗi kết nối máy chủ.');
      } finally {
         setIsVerifying(false);
      }
   };

   // Widget Mode - Check if Bubble is Enabled
   if (isWidgetMode && publicProject?.brandConfig?.bubble?.enabled === false) {
      return (
         <div className="fixed inset-0 bg-[var(--bg)] z-[300] flex flex-col items-center justify-center p-8 text-center animate-in fade-in duration-300">
            <div className="w-16 h-16 bg-red-500/10 text-red-500 rounded-full flex items-center justify-center mb-6 mx-auto">
               <AlertCircle className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-bold text-[var(--header-text)] mb-2 uppercase tracking-tight">
               {lang === 'English' ? 'Chat Disabled' : 'Hệ thống Chat đã tắt'}
            </h2>
            <p className="text-[13px] text-[var(--text-dim)] max-w-[280px] leading-relaxed mx-auto font-medium">
               {lang === 'English' 
                 ? 'This chat widget has been disabled by the administrator.' 
                 : 'Hệ thống chat của dự án này hiện đang tạm dừng hoạt động.'}
            </p>
         </div>
      );
   }

   if (!publicProject) {
      if (isLoadingDocuments) {
         return (
            <div className="fixed inset-0 bg-[var(--bg)] z-[100] flex items-center justify-center">
               <div className="flex flex-col items-center gap-4">
                  <div className="w-12 h-12 border-4 border-[var(--accent)] border-t-transparent rounded-full animate-spin"></div>
                  <span className="text-[10px] font-black uppercase tracking-[3px] text-[var(--text-dim)] animate-pulse">Initializing...</span>
               </div>
            </div>
         );
      }
      return (
         <div className="fixed inset-0 bg-[var(--bg)] z-[100] flex items-center justify-center">
            <div className="text-center">
               <div className="w-24 h-24 bg-[var(--accent)]/10 rounded-3xl flex items-center justify-center mb-6 mx-auto">
                  <AlertCircle className="w-12 h-12 text-[var(--accent)]" />
               </div>
               <h2 className="text-xl font-bold text-[var(--header-text)] mb-2">Project Not Found</h2>
               <p className="text-[var(--text-dim)] text-sm max-w-sm mx-auto mb-6">
                  Unable to load public portal. The project slug may be incorrect.
               </p>
               <button
                  onClick={() => window.location.href = '/'}
                  className="px-4 py-2 bg-[var(--accent)] text-[var(--bg)] rounded-lg font-medium hover:opacity-90 transition-all"
               >
                  Go Back Home
               </button>
            </div>
         </div>
      );
   }

   // Password Protection Shield
   if (publicProject.isAuthEnabled && !isAuthenticated) {
      return (
         <div className="fixed inset-0 bg-[var(--bg)] z-[200] flex items-center justify-center p-6 backdrop-blur-xl">
            <div className="w-full max-w-sm bg-[var(--surface)] border border-[var(--border)] rounded-[2.5rem] p-10 shadow-[0_32px_64px_-12px_rgba(0,0,0,0.5)]">
               {publicProject.logoDarkUrl || publicProject.logoLightUrl ? (
                  <img 
                    src={theme === 'dark' 
                      ? (publicProject.logoDarkUrl || publicProject.logoLightUrl) 
                      : (publicProject.logoLightUrl || publicProject.logoDarkUrl)
                    } 
                    alt="Logo" 
                    className="w-16 h-16 object-contain mx-auto mb-8 drop-shadow-xl" 
                  />
               ) : (
                  <div className="w-16 h-16 bg-[var(--accent)] text-[var(--bg)] rounded-3xl flex items-center justify-center font-black text-2xl mx-auto mb-8 tracking-tighter shadow-[0_0_30px_var(--accent-glow-subtle)]">
                     {publicProject.name.slice(0, 2).toUpperCase()}
                  </div>
               )}
               <h2 className="text-2xl font-black text-center mb-2 tracking-[-1px] text-[var(--header-text)] uppercase">{publicProject.name}</h2>
               <p className="text-[11px] text-[var(--text-dim)] uppercase tracking-widest text-center mb-8 font-bold opacity-60">
                 {lang === 'English' ? 'Protected Documentation' : 'Tài liệu được bảo vệ'}
               </p>

               <form onSubmit={handleVerifyPassword} className="space-y-4">
                  <div>
                     <input
                        type="password"
                        autoFocus
                        placeholder={lang === 'English' ? "Enter password" : "Nhập mật khẩu"}
                        value={entryPassword}
                        onChange={(e) => setEntryPassword(e.target.value)}
                        className="w-full bg-[var(--shadow-color)] border border-[var(--border)] rounded-2xl px-5 py-4 text-[16px] md:text-sm outline-none focus:border-[var(--accent)] transition-all text-center font-medium placeholder:opacity-50"
                     />
                  </div>
                  {authError && <p className="text-[11px] text-red-500 text-center font-bold animate-pulse">{authError}</p>}
                  <button
                     type="submit"
                     disabled={isVerifying || !entryPassword}
                     className="w-full py-4 bg-[var(--text-main)] text-[var(--bg)] rounded-2xl font-black text-xs uppercase tracking-[3px] hover:opacity-90 transition-all active:scale-[0.98] disabled:opacity-30 shadow-xl"
                  >
                     {isVerifying ? (lang === 'English' ? 'Verifying...' : 'Đang xác thực...') : (lang === 'English' ? 'Access Knowledge' : 'Truy cập tri thức')}
                  </button>
               </form>

               <button
                  onClick={() => setIsPublicMode(false)}
                  className="w-full mt-6 text-[10px] uppercase font-bold tracking-widest text-[var(--text-dim)] hover:text-[var(--text-main)] transition-colors"
               >
                  {lang === 'English' ? 'Exit Hub' : 'Thoát Hub'}
               </button>
            </div>
         </div>
      );
   }

   return (
      <div className={`fixed inset-0 bg-[var(--bg)] z-[100] flex h-screen overflow-hidden ${isWidgetMode ? 'rounded-none' : ''}`}>
         <div className="flex-1 flex flex-col min-w-0 h-full relative overflow-hidden transition-all duration-300">
            {!isWidgetMode && (
          <header 
            style={{ paddingRight: isPublicChatOpen ? `${chatWidth + 32}px` : '32px', paddingLeft: '32px' }}
            className={`h-12 border-b border-[var(--border)] bg-[var(--bg)]/80 backdrop-blur-md flex justify-between items-center z-50 sticky top-0 font-medium ${isResizing ? '' : 'transition-all duration-300'}`}
          >
            <div className="flex items-center gap-4 lg:gap-10 h-full">
               <button
                  onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                  className="lg:hidden p-2 -ml-2 text-[var(--text-dim)] hover:text-[var(--text-main)] transition-colors"
               >
                  <Menu className="w-5 h-5" />
               </button>
                 <div className="flex items-center">
                    {publicProject.logoDarkUrl || publicProject.logoLightUrl ? (
                       <img 
                         src={theme === 'dark' 
                           ? (publicProject.logoDarkUrl || publicProject.logoLightUrl) 
                           : (publicProject.logoLightUrl || publicProject.logoDarkUrl)
                         } 
                         alt="Logo" 
                         className="h-7 w-auto object-contain mr-3" 
                       />
                    ) : null}
                   <span className="text-[14px] font-black tracking-[-0.5px] uppercase text-[var(--header-text)]">{publicProject.name}</span>
                </div>
            </div>

            <div className="flex items-center gap-6 h-full">
               <div className="flex items-center gap-4 text-[10px] uppercase tracking-widest text-[var(--header-text)] h-full font-bold">
                   {/* Explicit Custom Header Links */}
                   {(publicProject.headerLinks && publicProject.headerLinks.length > 0) ? (
                      publicProject.headerLinks.map((link, idx) => (
                        <a
                          key={idx}
                          href={link.url}
                          target="_blank"
                          rel="noreferrer"
                          className="bg-[var(--accent)] text-[var(--bg)] px-4 py-1.5 rounded-full hover:opacity-90 transition-all hidden md:block whitespace-nowrap"
                        >
                           {getLocalizedLabel(link.label)}
                        </a>
                      ))
                   ) : (
                      /* Fallback: Special Links from Documentation (Detached) */
                      matchedSections.map((link, idx) => {
                        const isContact = link.contactInfo && link.contactInfo.length > 1;
                        
                        return (
                          <div key={idx} className="relative">
                            <button
                              onClick={(e) => {
                                if (isContact) {
                                  e.preventDefault();
                                  setShowContactDropdown(!showContactDropdown);
                                } else if (!link.isExternal) {
                                  e.preventDefault();
                                  setActiveSectionId(link.id);
                                  scrollToSection(link.id);
                                  window.history.pushState({}, '', link.url);
                                } else {
                                  // External link behavior: manually navigate since it's a button but behaving like a link
                                  window.open(link.url, '_blank', 'noreferrer');
                                }
                              }}
                              className={`${idx === 0 ? 'bg-[var(--accent)] text-[var(--bg)] px-4 py-1.5 rounded-full' : 'hover:text-[var(--text-main)]'} transition-all hidden md:flex items-center gap-1.5 whitespace-nowrap`}
                            >
                              {getLocalizedLabel(link.label)}
                              {isContact && <ArrowDown className={`w-3 h-3 transition-transform ${showContactDropdown ? 'rotate-180' : ''}`} />}
                            </button>

                            {isContact && showContactDropdown && (
                              <>
                                <div className="fixed inset-0 z-[60]" onClick={() => setShowContactDropdown(false)} />
                                <div className="absolute top-full mt-2 right-0 w-48 bg-[var(--surface)] border border-[var(--border)] rounded-2xl shadow-2xl overflow-hidden z-[70] animate-in fade-in slide-in-from-top-2 duration-200">
                                  <div className="p-2 space-y-1">
                                    {link.contactInfo.map((info: any, i: number) => (
                                      <a
                                        key={i}
                                        href={info.value}
                                        target="_blank"
                                        rel="noreferrer"
                                        onClick={() => setShowContactDropdown(false)}
                                        className="flex flex-col px-4 py-2.5 rounded-xl hover:bg-[var(--btn-hover)] transition-colors group"
                                      >
                                        <span className="text-[10px] font-black uppercase tracking-widest text-[var(--accent)] opacity-70 group-hover:opacity-100">{info.label}</span>
                                        <span className="text-[12px] text-[var(--text-main)] truncate mt-0.5">{info.type.toUpperCase()}</span>
                                      </a>
                                    ))}
                                    <button
                                      onClick={() => {
                                        setShowContactDropdown(false);
                                        setActiveSectionId(link.id);
                                        scrollToSection(link.id);
                                        window.history.pushState({}, '', link.url);
                                      }}
                                      className="w-full text-left px-4 py-2.5 rounded-xl hover:bg-[var(--btn-hover)] transition-colors border-t border-[var(--border)] mt-1"
                                    >
                                       <span className="text-[10px] font-black uppercase tracking-widest text-[var(--text-dim)]">{lang === 'English' ? 'View full detail' : 'Xem chi tiết'}</span>
                                    </button>
                                  </div>
                                </div>
                              </>
                            )}
                          </div>
                        );
                      })
                   )}

                   {hasMultiLang && (
                     <div className="flex items-center gap-3 px-4 h-6 border-l border-[var(--border)] ml-2">
                        <button onClick={() => setLang('Vietnamese')} className={`hover:text-[var(--text-main)] transition-colors ${lang === 'Vietnamese' ? 'text-[var(--text-main)]' : ''}`}>VN</button>
                        <span className="opacity-20 text-[12px]">/</span>
                        <button onClick={() => setLang('English')} className={`hover:text-[var(--text-main)] transition-colors ${lang === 'English' ? 'text-[var(--text-main)]' : ''}`}>EN</button>
                     </div>
                   )}
                </div>

               <ThemeToggle />
            </div>
         </header>
         )}

         {/* Mobile Backdrops */}
         {(isSidebarOpen || isPublicChatOpen) && (
            <div
               className="fixed inset-0 bg-black/30 backdrop-blur-[2px] z-[90] lg:hidden animate-in fade-in duration-300"
               onClick={() => { setIsSidebarOpen(false); setIsPublicChatOpen(false); }}
            />
         )}

         <div className="flex-1 flex overflow-hidden">
            {/* Left Sidebar: Topic Navigation */}
            {!isWidgetMode && (
               <aside 
                 className={`fixed lg:sticky top-0 lg:top-12 left-0 h-full lg:h-[calc(100vh-48px)] w-72 bg-[var(--sidebar-bg)] border-r border-[var(--border)] z-[100] lg:z-40 transition-transform duration-300 flex flex-col ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
               >
               <div className="p-6 lg:hidden flex justify-between items-center border-b border-[var(--border)]/50 shrink-0">
                  <div className="flex items-center gap-3 overflow-hidden">
                     {publicProject?.logoLightUrl && (
                        <img 
                           src={theme === 'light' ? (publicProject.logoLightUrl || publicProject.logoDarkUrl) : (publicProject.logoDarkUrl || publicProject.logoLightUrl)} 
                           alt="Logo" 
                           className="h-6 w-auto object-contain shrink-0"
                        />
                     )}
                     <span className="text-[11px] font-black uppercase tracking-tight text-[var(--header-text)] truncate">
                        {publicProject?.name}
                     </span>
                  </div>
                  <button
                     onClick={() => setIsSidebarOpen(false)}
                     className="text-[var(--text-dim)] hover:text-[var(--text-main)] transition-colors p-1 shrink-0"
                  >
                     <X className="w-4 h-4" />
                  </button>
               </div>
               <div className="flex-1 overflow-y-auto px-4 pt-4 lg:pt-8 pb-10 hide-scrollbar">
                  {/* Mobile Navigation Links */}
                  <div className="lg:hidden mb-6">
                     <div className="flex flex-row items-center gap-2 overflow-x-auto pb-4 hide-scrollbar -mx-2 px-2">
                       {publicProject.headerLinks && publicProject.headerLinks.length > 0 ? (
                          publicProject.headerLinks.map((link, idx) => (
                             <a
                               key={idx}
                               href={link.url}
                               target="_blank"
                               rel="noreferrer"
                               className="py-1.5 px-4 rounded-full bg-[var(--accent)] text-[var(--bg)] font-bold shadow-md flex items-center gap-2 text-[11px] uppercase tracking-wider whitespace-nowrap shrink-0"
                               onClick={() => setIsSidebarOpen(false)}
                             >
                                {getLocalizedLabel(link.label)}
                             </a>
                          ))
                       ) : (
                          matchedSections.map((link, idx) => {
                             const isContact = link.contactInfo && link.contactInfo.length > 1;
                             return (
                                <button
                                   key={idx}
                                   onClick={() => {
                                      if (isContact) {
                                         setActiveSectionId(link.id);
                                         scrollToSection(link.id);
                                      } else if (!link.isExternal) {
                                         setActiveSectionId(link.id);
                                         scrollToSection(link.id);
                                         window.history.pushState({}, '', link.url);
                                      } else {
                                         window.open(link.url, '_blank', 'noreferrer');
                                      }
                                      setIsSidebarOpen(false);
                                   }}
                                   className={`transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                                      idx === 0 
                                      ? 'py-1.5 px-4 rounded-full bg-[var(--text-main)] text-[var(--bg)] font-bold shadow-md text-[11px] uppercase tracking-wider' 
                                      : 'py-1.5 px-3 text-[var(--text-dim)] hover:text-[var(--text-main)] text-[13px] font-medium'
                                   }`}
                                >
                                   {getLocalizedLabel(link.label)}
                                </button>
                             );
                          })
                       )}
                     </div>
                     
                     <div className="h-[1px] bg-[var(--border)]/20 mx-3 mt-2 mb-4"></div>
                  </div>

                  <div className="space-y-1">
                     {mergedProjectTree.length > 0 ? (
                        <div className="pl-1">
                           <RecursiveNav
                              sections={mergedProjectTree}
                              activeId={activeSectionId}
                              onSelect={(id) => {
                                 setActiveSectionId(id);
                                 scrollToSection(id);
                              }}
                           />
                        </div>
                     ) : !isLoadingDocuments && (
                        <div className="py-10 text-center px-4">
                           <Folder className="w-8 h-8 text-[var(--border)] mx-auto mb-4 opacity-20" />
                           <p className="text-[11px] text-[var(--text-dim)] uppercase font-black tracking-widest leading-relaxed">
                              {lang === 'English' ? 'No content for this language.' : 'Chưa có nội dung cho ngôn ngữ này.'}
                           </p>
                         </div>
                      )}
                   </div>
                </div>
                {/* Sidebar Footer */}
                <div className="p-6 border-t border-[var(--border)]/30 shrink-0 mt-auto bg-[var(--sidebar-bg)]">
                   <div className="flex flex-col gap-1.5">
                      <span className="text-[9px] uppercase font-black tracking-widest text-[var(--text-dim)] opacity-40">
                         © {new Date().getFullYear()} {publicProject.name}
                      </span>
                      <a 
                         href="/" 
                         target="_blank" 
                         rel="noopener noreferrer"
                         className="flex items-center gap-2 group transition-opacity hover:opacity-100 opacity-40"
                      >
                         <span className="text-[8px] uppercase font-black tracking-[2px] text-[var(--text-dim)] group-hover:text-[var(--accent)] transition-colors">
                            Powered by Knowledge
                         </span>
                      </a>
                   </div>
                </div>

            </aside>
            )}

            {/* Central Content */}
            {!isWidgetMode && (
            <main ref={publicDocScrollRef} onScroll={handlePublicDocScroll} className={`flex-1 overflow-y-auto py-8 px-4 md:px-[60px] scroll-smooth relative bg-[var(--bg)] public-main-content ${isResizing ? '' : 'transition-all duration-300'}`}>
               <div className="max-w-3xl mx-auto">
                  {isLoadingDocuments ? (
                     <div className="w-full space-y-10 animate-pulse py-10">
                        <div className="h-16 bg-[var(--btn-hover)] rounded-2xl w-2/3 mx-auto"></div>
                        <div className="h-1 w-20 bg-[var(--accent)]/30 mx-auto"></div>
                        <div className="space-y-6">
                           <div className="h-4 bg-[var(--btn-hover)] rounded-md w-full"></div>
                           <div className="h-4 bg-[var(--btn-hover)] rounded-md w-full"></div>
                           <div className="h-4 bg-[var(--btn-hover)] rounded-md w-4/5"></div>
                        </div>
                        <div className="h-80 bg-[var(--btn-hover)] rounded-[2rem] w-full"></div>
                     </div>
                  ) : activeSectionId && findSectionById(allSections, activeSectionId) ? (
                     <div>
                        <RecursiveWiki sections={[findSectionById(allSections, activeSectionId)!]} />
                        
                        {/* Next / Previous Navigation */}
                        {(prevSection || nextSection) && (
                          <div className="mt-12 flex items-stretch gap-2">
                            {prevSection ? (
                              <button
                                onClick={() => {
                                  setActiveSectionId(prevSection.id);
                                  scrollToSection(prevSection.id);
                                }}
                                className="flex-1 flex items-center gap-2 p-3 rounded-xl bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)] transition-all group min-w-0"
                              >
                                <div className="w-7 h-7 rounded-full bg-[var(--btn-hover)] flex items-center justify-center shrink-0 group-hover:bg-[var(--accent)] group-hover:text-[var(--bg)] transition-all">
                                  <ChevronRight className="w-3.5 h-3.5 rotate-180" />
                                </div>
                                <div className="flex flex-col items-start min-w-0 flex-1">
                                  <span className="text-[8px] font-black uppercase tracking-[1px] text-[var(--text-dim)] group-hover:text-[var(--accent)] transition-colors">
                                    {lang === 'English' ? 'Prev' : 'Trước'}
                                  </span>
                                  <span className="text-[11px] font-bold text-[var(--header-text)] truncate w-full">{prevSection.title}</span>
                                </div>
                              </button>
                            ) : <div className="flex-1" />}

                            {nextSection ? (
                              <button
                                onClick={() => {
                                  setActiveSectionId(nextSection.id);
                                  scrollToSection(nextSection.id);
                                }}
                                className="flex-1 flex items-center justify-end gap-2 p-3 rounded-xl bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)] transition-all group min-w-0 text-right"
                              >
                                <div className="flex flex-col items-end min-w-0 flex-1">
                                  <span className="text-[8px] font-black uppercase tracking-[1px] text-[var(--text-dim)] group-hover:text-[var(--accent)] transition-colors">
                                    {lang === 'English' ? 'Next' : 'Sau'}
                                  </span>
                                  <span className="text-[11px] font-bold text-[var(--header-text)] truncate w-full">{nextSection.title}</span>
                                </div>
                                <div className="w-7 h-7 rounded-full bg-[var(--btn-hover)] flex items-center justify-center shrink-0 group-hover:bg-[var(--accent)] group-hover:text-[var(--bg)] transition-all">
                                   <ChevronRight className="w-3.5 h-3.5" />
                                </div>
                              </button>
                            ) : <div className="flex-1" />}
                          </div>
                        )}

                        <div className="mt-20" />
                     </div>
                  ) : (
                     <div className="text-center py-24">
                        <div className="w-24 h-24 bg-[var(--accent)] text-[var(--bg)] rounded-3xl flex items-center justify-center font-black text-4xl mx-auto mb-10 tracking-tighter">
                           {publicProject.name.slice(0, 2).toUpperCase()}
                        </div>
                        <h1 className="text-4xl sm:text-5xl lg:text-[64px] font-black tracking-[-2px] sm:tracking-[-4px] leading-tight mb-8 uppercase text-[var(--header-text)]">
                           {publicProject.name}
                        </h1>
                        <div className="h-[2px] w-24 bg-[var(--accent)] mx-auto mb-10 opacity-30"></div>
                        <p className="text-[var(--text-main)] text-[16px] max-w-lg mx-auto leading-relaxed font-medium">
                           {lang === 'English' 
                              ? 'Select a topic from the sidebar to explore the knowledge base.' 
                              : 'Chọn một đề mục từ danh sách bên trái để khám phá hệ thống tri thức.'}
                        </p>
                     </div>
                  )}
               </div>

               {/* Floating Chat Input in Center */}
               {!isPublicChatOpen && !isWidgetMode && (
                  <div className={`fixed bottom-4 md:bottom-10 left-1/2 -translate-x-1/2 w-full max-w-3xl px-4 md:px-6 pointer-events-none transition-all duration-500 ${isDocAtBottom ? 'opacity-0 translate-y-4 pointer-events-none' : 'opacity-100 translate-y-0'}`}>
                     <div
                        onClick={() => setIsPublicChatOpen(true)}
                        className="bg-[var(--surface)]/80 dark:bg-[var(--surface)]/60 backdrop-blur-3xl rounded-2xl p-4 flex items-center gap-4 cursor-text hover:bg-[var(--surface)]/90 dark:hover:bg-[var(--surface)]/80 transition-all group pointer-events-auto border border-[var(--text-dim)]/20 dark:border-[var(--border)]/30 shadow-[0_8px_24px_-4px_rgba(0,0,0,0.08)] dark:shadow-[0_8px_32px_-4px_rgba(0,0,0,0.6)]"
                     >
                        <div className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--accent)] font-bold bg-[var(--accent)]/10">
                           <ArrowRight className="w-4 h-4 -rotate-90" />
                        </div>
                        <span className="text-[var(--text-dim)] text-sm group-hover:text-[var(--text-main)]">
                           {lang === 'English' ? 'Ask AI about this project...' : `Hỏi AI về ${publicProject.name}...`}
                        </span>
                     </div>
                  </div>
               )}
            </main>
            )}

            </div>
         </div>
         <aside
            className={`agent-chat-panel border-l border-[var(--border)] flex flex-col fixed right-0 z-[100] lg:z-[60] w-full ${isPublicChatOpen ? 'top-0 h-[100dvh] translate-x-0' : 'top-12 h-[calc(100vh-48px)] translate-x-full lg:translate-x-0'} ${isResizing ? '' : 'transition-all duration-300'}`}
               style={{ width: isWidgetMode ? '100%' : `${chatWidth}px` }}
            >
               {/* Resize Handle */}
               {!isWidgetMode && (
                 <div
                    onMouseDown={startResizingChat}
                    className="absolute left-0 top-0 bottom-0 w-1 bg-transparent hover:bg-[var(--accent)]/30 cursor-col-resize z-50 transition-colors"
                 ></div>
               )}
               {isPublicChatOpen ? (
                  <div className="flex flex-col h-full overflow-hidden">
                     {/* Chat Header */}
                     <div className="h-12 px-4 border-b border-[var(--border)] flex justify-between items-center bg-[var(--chat-bg)]/50 relative z-20">
                        <div className="flex items-center gap-1.5 pl-1">
                           <div className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] animate-pulse shadow-[0_0_8px_var(--accent-glow-strong)]"></div>
                           <span className="font-bold text-[9px] uppercase tracking-[2px] text-[var(--accent)]">
                              {lang === 'English' ? `${publicProject?.name} Assistant` : `${publicProject?.name} Assistant`}
                           </span>
                        </div>
                        <div className="flex items-center gap-1">
                           <button
                              onClick={() => {
                                 setCurrentSessionId(null);
setMessages([{ 
                                    role: 'model', 
                                    text: lang === 'English' 
                                      ? `Hello, I am your AI assistant, I can help you with questions about ${publicProject?.name || 'this project'}` 
                                      : `Chào bạn, tôi là trợ lý AI của bạn, tôi có thể hỗ trợ bạn các câu hỏi về ${publicProject?.name || 'dự án này'}`
                                 }]);
                                 setShowHistory(false);
                              }}
                              className="p-1.5 hover:bg-[var(--btn-hover)] rounded-md text-[var(--text-dim)] hover:text-[var(--text-main)] transition-colors"
                              title="New Chat"
                           >
                              <Plus className="w-3.5 h-3.5" />
                           </button>
                           <button onClick={() => setShowHistory(!showHistory)} className={`p-1.5 rounded-md transition-colors ${showHistory ? 'bg-[var(--accent)] text-[var(--bg)]' : 'hover:bg-[var(--btn-hover)] text-[var(--text-dim)] hover:text-[var(--text-main)]'}`} title="Chat History">
                              <Clock className="w-3.5 h-3.5" />
                           </button>
                           {isWidgetMode ? (
                             <button onClick={() => window.parent.postMessage('close-knowledge-widget', '*')} className="text-[var(--text-dim)] hover:text-[var(--text-main)] transition-colors p-1 ml-1" title="Close Widget">
                                <X className="w-3.5 h-3.5" />
                             </button>
                           ) : (
                             <button onClick={() => setIsPublicChatOpen(false)} className="text-[var(--text-dim)] hover:text-[var(--text-main)] transition-colors p-1 ml-1" title="Close Chat">
                                <X className="w-3.5 h-3.5" />
                             </button>
                           )}
                        </div>
                     </div>

                     {/* Chat Content (History or Stream) */}
                     <div className="flex-1 flex flex-col min-h-0 h-full relative">
                        {/* History Dropdown Overlay */}
                        {showHistory && (
                           <>
                             {/* Invisible Backdrop to close history on outside click */}
                             <div 
                                className="fixed inset-0 z-40" 
                                onClick={() => setShowHistory(false)} 
                             />
                             <div className="absolute top-2 right-4 w-72 max-h-[70vh] flex flex-col bg-[var(--chat-bg)]/95 backdrop-blur-xl border border-[var(--border)] shadow-2xl rounded-2xl z-50 animate-in fade-in slide-in-from-top-2 duration-200 overflow-hidden">
                                <div className="p-2 border-b border-[var(--border)] flex justify-between items-center bg-[var(--chat-bg)]/50">
                                   <span className="text-[10px] font-black uppercase tracking-widest pl-2 opacity-50">History</span>
                                   <button onClick={() => setShowHistory(false)} className="p-1 hover:bg-[var(--btn-hover)] rounded-md transition-colors">
                                      <X className="w-3 h-3 text-[var(--text-dim)]" />
                                   </button>
                                </div>
                                <div className="overflow-y-auto hide-scrollbar p-2 space-y-1">
                                  {chatSessions.length === 0 ? (
                                     <div className="py-8 px-6 text-center">
                                        <span className="text-[10px] text-[var(--text-dim)] font-black uppercase tracking-widest">No History Yet</span>
                                     </div>
                                  ) : chatSessions.map(session => (
                                     <div 
                                        key={session.id} 
                                        onClick={() => loadSession(session)}
                                        className={`group flex items-center justify-between py-2 px-3 rounded-xl cursor-pointer transition-all duration-200 border ${currentSessionId === session.id ? 'bg-[var(--accent)] text-[var(--bg)] border-[var(--accent)] shadow-lg' : 'border-transparent hover:bg-[var(--btn-hover)] text-[var(--text-dim)] hover:text-[var(--text-main)] hover:border-[var(--border)]'}`}
                                     >
                                        <div className="flex flex-col flex-1 truncate pr-3">
                                           <span className={`text-[11px] tracking-tight truncate ${currentSessionId === session.id ? 'font-bold' : 'font-medium'}`}>
                                              {session.title || 'untitled session'}
                                           </span>
                                           <span className={`text-[8px] font-black uppercase tracking-widest opacity-40 tabular-nums mt-0.5 ${currentSessionId === session.id ? 'text-[var(--bg)]' : ''}`}>
                                              {new Date(session.created_at).toLocaleDateString()}
                                           </span>
                                        </div>
                                        <button 
                                           onClick={(e) => { e.stopPropagation(); deleteSession(session.id); }}
                                           className={`p-1.5 rounded-md transition-all ${deleteSessionId === session.id ? 'bg-red-500 text-white' : 'text-red-500/50 hover:text-red-500 opacity-0 group-hover:opacity-100 hover:bg-red-500/10'}`}
                                        >
                                           {deleteSessionId === session.id ? <span className="text-[8px] font-bold">OK</span> : <Trash2 className="w-3 h-3" />}
                                        </button>
                                     </div>
                                  ))}
                                </div>
                             </div>
                           </>
                        )}
                        <div className="flex-1 relative min-h-0 h-full">
                           <div
                              ref={chatContainerRef}
                              onScroll={handleScroll}
                              className={`flex-1 ${isChatting ? 'overflow-hidden' : 'overflow-y-auto'} p-5 ${isChatting ? (isWidgetMode ? 'pb-32' : 'pb-[60vh]') : 'pb-28'} hide-scrollbar absolute inset-0`}
                           >
                              {messages.map((msg, i) => (
                                 <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} mb-8 animate-in fade-in slide-in-from-bottom-2 duration-300`}>
                                    <div className={`text-[13px] leading-[1.8] font-normal ${msg.role === 'user'
                                       ? 'max-w-[80%] bg-[var(--btn-hover)] px-4 py-3 rounded-2xl text-[var(--text-main)] border border-[var(--border)]/30'
                                       : `w-full text-[var(--text-main)] prose prose-sm ${theme === 'dark' ? 'prose-invert' : ''} max-w-none`
                                       }`}>
                                       {(msg.role === 'model' || msg.role === 'assistant') ? (
                                          msg.text?.trim() ? (
                                             <ReactMarkdown 
                                               remarkPlugins={[remarkGfm]}
                                               components={{
                                                 img: ({ src, alt }) => (
                                                   <span className="block my-4 text-center">
                                                     <img 
                                                       src={src} 
                                                       alt={alt || ''} 
                                                       className="max-w-full h-auto rounded-xl mx-auto border border-[var(--border)] shadow-sm"
                                                       loading="lazy"
                                                     />
                                                     {alt && <span className="block mt-2 text-[11px] text-[var(--text-dim)] italic">{alt}</span>}
                                                   </span>
                                                 ),
                                                 a: ({ href, children }) => (
                                                   <a href={href} target="_blank" rel="noopener noreferrer" className="text-[var(--accent)] underline underline-offset-2 hover:opacity-80 transition-opacity">
                                                     {children}
                                                   </a>
                                                 )
                                               }}
                                             >
                                                {formatImageUrlsToMarkdown(msg.text)}
                                             </ReactMarkdown>
                                          ) : (
                                             <div className="flex items-center gap-2 py-1 min-w-[200px] h-6 overflow-hidden">
                                               <div className="flex items-center shrink-0">
                                                 <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--accent)]" />
                                               </div>
                                               <div className="relative w-full h-full flex items-center">
                                                 <div 
                                                   key={msg.status || 'processing'} 
                                                   className="absolute left-0 text-[12px] font-normal text-[var(--text-dim)] animate-in slide-in-from-bottom-2 fade-in duration-300"
                                                 >
                                                   {msg.status || (lang === 'English' ? 'Processing...' : 'Đang xử lý...')}
                                                 </div>
                                               </div>
                                             </div>
                                          )
                                       ) : (
                                          <div className="whitespace-pre-wrap">{msg.text}</div>
                                       )}
                                    </div>
                                 </div>
                                  ))}
                              <div ref={messagesEndRef} />
                           </div>

                           {showScrollButton && (
                              <button
                                 onClick={() => scrollToBottom()}
                                 className="absolute bottom-24 left-1/2 -translate-x-1/2 p-2 bg-[var(--accent)] text-[var(--bg)] rounded-full shadow-lg hover:scale-110 transition-all z-20 flex items-center justify-center animate-in fade-in slide-in-from-bottom-2"
                                 title="Scroll to bottom"
                              >
                                 <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                           )}
                         </div>
                         <ChatInput placeholder={lang === 'English' ? "Ask AI anything..." : "Hỏi AI bất cứ điều gì..."} />
                      </div>
                  </div>
               ) : (
                  <div className="flex flex-col h-full bg-[var(--chat-bg)]">
                     <div className="flex-1 overflow-y-auto px-6 py-4 hide-scrollbar">
                        <div className="space-y-8">
                           {toc.length > 0 && (
                              <div className="space-y-4">
                                 <div className="flex items-center gap-2 px-1">
                                    <div className="w-5 h-5 rounded-lg bg-[var(--accent)]/10 flex items-center justify-center">
                                       <Hash className="w-2.5 h-2.5 text-[var(--accent)]" />
                                    </div>
                                    <span className="text-[9px] uppercase font-black tracking-[3px] text-[var(--text-dim)]">
                                       {lang === 'English' ? 'On this page' : 'Mục lục'}
                                    </span>
                                 </div>
                                 <nav className="flex flex-col gap-1 ml-4 pl-4 border-l border-[var(--border)]/30">
                                    {toc.map((item, idx) => (
                                       <button 
                                         key={idx}
                                         onClick={() => scrollToSection(item.id)}
                                         className={`text-left text-[11px] py-1.5 px-2 rounded-lg transition-all duration-300 hover:text-[var(--accent)] hover:bg-[var(--btn-hover)] text-[var(--text-dim)] ${item.level === 1 ? 'font-bold text-[var(--text-main)]' : item.level === 2 ? 'pl-4 opacity-70' : 'pl-6 opacity-50'}`}
                                       >
                                         {item.text}
                                       </button>
                                    ))}
                                 </nav>
                              </div>
                           )}

                           <SectionNavigator
                              sections={foundSection ? [foundSection] : allSections}
                              activeId={activeSectionId}
                           />
                        </div>
                     </div>
                  </div>
               )}
         </aside>
      </div>
   );
};
