import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { 
  Project, 
  Document, 
  ChatMessage, 
  ProjectPurpose, 
  Notification,
  ProjectDocumentation
} from '../types';
import { supabase } from '../lib/supabase';
import { withAppClientKey } from '../api/appHeaders';
import { getProjectAccessToken } from '../api/projectAccess';

// Resolve path-based portals on any self-hosted origin. Host-based routing is opt-in.
function resolvePortalSlug(): string | null {
  const { hostname, pathname, search, hash } = window.location;
  const pathMatch = pathname.match(/^\/p\/([^/]+)/);
  if (pathMatch) { try { return decodeURIComponent(pathMatch[1]); } catch { return null; } }
  const direct = new URLSearchParams(search).get('p') || new URLSearchParams(hash.replace(/^#/, '')).get('p');
  if (direct) return direct;
  const suffix = String(import.meta.env.VITE_DOMAIN_SUFFIX || '').toLowerCase().replace(/^\.+|\.+$/g, '');
  if (!suffix || import.meta.env.VITE_ENABLE_DOMAIN_ROUTING !== 'true') return null;
  const host = hostname.toLowerCase();
  if (host === suffix || ['www','app','api'].some(sub => host === sub + '.' + suffix)) return null;
  if (host.endsWith('.' + suffix)) return host.slice(0, -(suffix.length + 1));
  return host;
}

export const useAppState = () => {
  const API_URL = import.meta.env.DEV ? '' : (import.meta.env.VITE_API_URL || '');
  const [user, setUser] = useState<any>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [currentProject, setCurrentProject] = useState<Project | null>(null);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [activeDocumentId, setActiveDocumentId] = useState<string>('');
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isChatting, setIsChatting] = useState(false);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [chatSessions, setChatSessions] = useState<any[]>([]);
  const [isPublicMode, setIsPublicMode] = useState(() => !!resolvePortalSlug());

  const [publicProject, setPublicProject] = useState<Project | null>(null);
  const [isPublicChatOpen, setIsPublicChatOpen] = useState(false);
  const safeStorage = {
    getItem: (key: string) => {
      try {
        return localStorage.getItem(key);
      } catch (e) {
        return null;
      }
    },
    setItem: (key: string, value: string) => {
      try {
        localStorage.setItem(key, value);
      } catch (e) {}
    }
  };

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    // 1. In Public Mode, check if we have a cached default theme for this slug
    const path = window.location.pathname;
    const isPublicPath = path.startsWith('/p/');
    if (isPublicPath) {
      const slug = path.split('/p/')[1]?.split('/')[0];
      if (slug) {
         const cached = sessionStorage.getItem(`brand_${slug}`);
         if (cached) {
            try {
               const config = JSON.parse(cached);
               if (config.defaultTheme) return config.defaultTheme;
            } catch (e) {}
         }
      }
    }
    
    // 2. Fallback to localStorage or default 'dark'
    return (safeStorage.getItem('theme') as 'light' | 'dark') || 'dark';
  });
  const [lang, setLang] = useState<'Vietnamese' | 'English'>('Vietnamese');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatWidth, setChatWidth] = useState(350);
  const [isResizing, setIsResizing] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    safeStorage.setItem('theme', theme);
  }, [theme]);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showPricingModal, setShowPricingModal] = useState(false);
  const [showLimitModal, setShowLimitModal] = useState<Notification | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [userApiKey, setUserApiKey] = useState<string | null>(null);
  useEffect(() => { try { localStorage.removeItem('user_api_key'); } catch {} }, []);

  const [showApiKeySettings, setShowApiKeySettings] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [pendingDocs, setPendingDocs] = useState<Document[]>([]);
  const [isParsing, setIsParsing] = useState(false);
  const [docSummary, setDocSummary] = useState('');
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectDesc, setNewProjectDesc] = useState('');
  const [projectPurpose, setProjectPurpose] = useState<ProjectPurpose>('auto');
  const [isCreatingProject, setIsCreatingProject] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteDocId, setDeleteDocId] = useState<string | null>(null);
  const [deleteSessionId, setDeleteSessionId] = useState<string | null>(null);
  const [expandedDocs, setExpandedDocs] = useState<Record<string, boolean>>({});
  const [isDeploying, setIsDeploying] = useState(false);
  const [deployResult, setDeployResult] = useState<any>(null);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [customDomain, setCustomDomain] = useState('');
  const [customDomainPath, setCustomDomainPath] = useState('');
  const [showDomainSettings, setShowDomainSettings] = useState(false);
  const [isVerifyingDomain, setIsVerifyingDomain] = useState(false);
  const [domainVerifyMsg, setDomainVerifyMsg] = useState<{ type: 'success' | 'error', message: string } | null>(null);
  const [showDomainUpdateSuccess, setShowDomainUpdateSuccess] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isLoadingDocuments, setIsLoadingDocuments] = useState(false);
  const [isResolvingContext, setIsResolvingContext] = useState(() => !!resolvePortalSlug());

  const [isWidgetMode, setIsWidgetMode] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('mode') === 'widget';
  });
  const [showBuildComplete, setShowBuildComplete] = useState<Project | null>(null);
  const [processError, setProcessError] = useState<Notification | null>(null);
  const [pendingReviewDocs, setPendingReviewDocs] = useState<Document[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const menuTimeoutRef = useRef<any>(null);

  const visitorId = useMemo(() => {
    let id = safeStorage.getItem('visitor_id');
    if (!id) {
      id = uuidv4();
      safeStorage.setItem('visitor_id', id);
    }
    return id;
  }, []);

  const sessionRef = useRef<any>(null);
  const [userProfile, setUserProfile] = useState<any>(null);

  const checkSubscriptionStatus = useCallback(async () => {
    try {
      const headers = await getHeaders();
      const res = await fetch(`${API_URL}/api/profile`, { headers });
      if (res.status === 403 || res.ok) {
        const profile = await res.json();
        setUserProfile(profile);
        if (profile.subscription_status === 'blocked') {
          setShowLimitModal({
            id: 'expired',
            title: lang === 'English' ? 'Trial Expired' : 'Dùng thử đã hết hạn',
            message: lang === 'English' 
              ? 'Your 14-day trial has ended. Please upgrade to Pro to continue using all features.' 
              : 'Thời gian dùng thử 14 ngày của bạn đã kết thúc. Vui lòng nâng cấp lên bản Pro để tiếp tục sử dụng.'
          });
        }
      }
    } catch (err) {}
  }, [lang]);

  const handleResponse = async (res: Response) => {
    if (res.status === 403) {
      const data = await res.json();
      setShowLimitModal({
        id: 'blocked',
        title: lang === 'English' ? 'Action Restricted' : 'Hành động bị chặn',
        message: data.error || (lang === 'English' ? 'Your trial has ended. Please upgrade to continue.' : 'Dùng thử đã kết thúc. Vui lòng nâng cấp để tiếp tục.')
      });
      return null;
    }
    return res;
  };

  const getHeaders = async () => {
    const headers: any = {
      'Content-Type': 'application/json',
      'x-visitor-id': visitorId
    };

    if (supabase) {
      if (!sessionRef.current) {
        const { data: { session } } = await supabase.auth.getSession();
        sessionRef.current = session;
      }
      const session = sessionRef.current;
      if (session?.access_token) {
        headers['Authorization'] = `Bearer ${session.access_token}`;
      }
    }

    if (isPublicMode && publicProject) {
      const token = getProjectAccessToken(publicProject.slug);
      if (token) headers['x-project-access-token'] = token;
    }
    return withAppClientKey(headers);
  };

  const fetchSessions = async (projectId: string) => {
    try {
      const headers = await getHeaders();
      const res = await fetch(`${API_URL}/api/chat/sessions?projectId=${projectId}`, { headers });
      if (res.ok) {
        const data = await res.json();
        setChatSessions(data);
      }
    } catch (err: any) {
      console.error("Lỗi lấy danh sách phiên: ", err.message);
    }
  };

  const fetchDocuments = async (projectId: string) => {
    setIsLoadingDocuments(true);
    try {
      // Use public endpoint for public mode (no auth required)
      const endpoint = isPublicMode 
        ? `${API_URL}/api/public/documents/${projectId}`
        : `${API_URL}/api/documents?projectId=${projectId}`;
      
      const options: RequestInit = { headers: withAppClientKey() };
      if (!isPublicMode) {
        const headers = await getHeaders();
        options.headers = headers;
      }
      
      const res = await fetch(endpoint, options);
      if (res.ok) {
        const data = await res.json();
        setDocuments(data);
      }
    } catch (err: any) {
      console.error("Lỗi lấy danh sách tài liệu: ", err.message);
    } finally {
      setIsLoadingDocuments(false);
    }
  };

  const applyBrandTheme = (config: any, currentTheme: 'light' | 'dark') => {
    if (!config) return;
    const active = currentTheme === 'light' ? config.light : config.dark;
    if (!active) return;
    const root = document.documentElement;
    
    // Use a small trick to prevent transition flickering during initial load
    root.classList.add('no-transitions');
    
    const vars = {
      '--bg': active.bg,
      '--text-main': active.text,
      '--font-sans': active.font,
      '--accent': active.accent,
      '--header-text': active.headerText || active.text,
      '--sidebar-bg': active.sidebar || (currentTheme === 'dark' ? '#0F0F11' : '#FFFFFF'),
      '--chat-bg': active.chatBg || active.bg,
      '--chat-input-bg': active.chatInput || (currentTheme === 'dark' ? '#1C1C1E' : '#F3F4F6'),
      '--border-strong': currentTheme === 'dark' ? 'rgba(255, 255, 255, 0.2)' : 'rgba(74, 55, 40, 0.15)'
    };

    Object.entries(vars).forEach(([key, value]) => {
      if (value) root.style.setProperty(key, value);
    });

    setTimeout(() => {
      root.classList.remove('no-transitions');
    }, 50);
  };

  const loadPublicProject = async (slug: string) => {
    try {
      setIsLoadingDocuments(true);

      // Restore from cache immediately if available to prevent flicker
      const cached = sessionStorage.getItem(`brand_${slug}`);
      if (cached) {
         try {
            const config = JSON.parse(cached);
            // If the brand has a default theme, we should ideally respect it
            // but we'll apply based on current theme first
            applyBrandTheme(config, theme);
         } catch (e) {}
      }

      setDocuments([]);
      const token = getProjectAccessToken(slug);
      const accessHeaders = withAppClientKey(token ? { 'x-project-access-token': token } : {});
      // 1. Fetch basic project info (fast) and bundle (slow) in parallel
      const [projectRes, bundleRes] = await Promise.all([
        fetch(`${API_URL}/api/public/projects/${encodeURIComponent(slug)}`, { headers: accessHeaders, cache: 'no-store' }).catch(() => null),
        fetch(`${API_URL}/api/public/bundle/${encodeURIComponent(slug)}`, { headers: accessHeaders, cache: 'no-store' }).catch(() => null)
      ]);

      // 2. Handle Project Metadata immediately if available
      if (projectRes && projectRes.ok) {
        const project = await projectRes.json();
        setPublicProject(project);
        if (project.brandConfig) {
          sessionStorage.setItem(`brand_${slug}`, JSON.stringify(project.brandConfig));
          applyBrandTheme(project.brandConfig, theme);
        }
        setIsPublicMode(true);
        if (project.accessGranted) fetchSessions(project.id);
      } else {
        setPublicProject(null);
      }

      // 3. Handle Bundle (Documents)
      if (bundleRes && bundleRes.ok) {
        const { project, documents: docs } = await bundleRes.json();
        setDocuments(docs || []);
        // Update project if bundle has more fresh data
        if (project) {
          setPublicProject(prev => ({ ...prev, ...project }));
          if (project.brandConfig) {
             applyBrandTheme(project.brandConfig, theme);
          }
        }
      } else if (!projectRes?.ok) {
        console.error(`[Public] ❌ Project not found.`);
      }
    } catch (err: any) {
      console.error("[Public] ❌ Error: ", err.message);
    } finally {
      setIsLoadingDocuments(false);
    }
  };

  useEffect(() => {
    if (publicProject) {
      setActiveSectionId(null);
      setCurrentSessionId(null);
      const projName = publicProject.name;
      const welcomeMsg = lang === 'English'
        ? `Hello, I am your AI assistant, I can help you with questions about ${projName}`
        : `Chào bạn, tôi là trợ lý AI của bạn, tôi có thể hỗ trợ bạn các câu hỏi về ${projName}`;
      setMessages([{ role: 'model', text: welcomeMsg }]);
      setIsPublicChatOpen(false);
    }
  }, [publicProject?.id, lang]);

  useEffect(() => {
    if (currentProject && !isPublicMode) {
      fetchDocuments(currentProject.id);
      fetchSessions(currentProject.id);
    }
  }, [currentProject?.id, isPublicMode]);


  const fetchProjects = async () => {
    try {
      const headers = await getHeaders();
      const res = await fetch(`${API_URL}/api/projects`, { headers });
      if (res.ok) {
        const data = await res.json();
        setProjects(data);
      }
    } catch (err) {}
  };
  useEffect(() => {
    if (projects.length > 0 && !currentProject && !isPublicMode) {
      setCurrentProject(projects[0]);
    }
  }, [projects, currentProject, isPublicMode]);

  useEffect(() => {
    if (user) {
      fetchProjects();
      checkSubscriptionStatus();
    }
  }, [user, checkSubscriptionStatus]);

  // Auth Hydration
  useEffect(() => {
    let isMounted = true;

    const hydrate = async () => {
      if (!supabase) return;
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (isMounted) {
          sessionRef.current = session;
          if (session?.user) {
            setUser(session.user);
          }
        }
      } catch (err) {
        console.error("Hydration error:", err);
      }
    };
    hydrate();

    if (!supabase) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!isMounted) return;
      
      sessionRef.current = session;
      if (session?.user) {
        setUser(session.user);
      } else if (event === 'SIGNED_OUT') {
        setUser(null);
        setProjects([]);
        setCurrentProject(null);
        setDocuments([]);
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // Synchronous Slug Detection to prevent initialization flash
  const detectSlug = resolvePortalSlug;

  const initialSlug = useMemo(() => detectSlug(), []);
  const isPublicSlugDetected = useRef<boolean>(!!initialSlug);

  // Public Mode Detection Effect
  useEffect(() => {
    if (initialSlug) {
      const init = async () => {
        setIsResolvingContext(true);
        await loadPublicProject(initialSlug);
        setIsResolvingContext(false);
      };
      init();
    }
  }, [initialSlug]);

  const handleCreateProject = async () => {
    if (!newProjectName.trim()) return;
    try {
      const headers = await getHeaders();
      const res = await fetch(`${API_URL}/api/projects`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ name: newProjectName, description: '', purpose: projectPurpose })
      });
      const handledRes = await handleResponse(res);
      if (handledRes && handledRes.ok) {
        const newProj = await handledRes.json();
        setProjects([...projects, newProj]);
        setNewProjectName('');
        setProjectPurpose('auto');
        setIsCreatingProject(false);
        setCurrentProject(newProj);
      }
    } catch (err: any) {
      console.error("Lỗi tạo dự án: ", err.message);
    }
  };

  const handleDeleteProject = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (deletingId !== id) {
      setDeletingId(id);
      setTimeout(() => setDeletingId(null), 3000);
      return;
    }
    try {
      const headers = await getHeaders();
      const res = await fetch(`${API_URL}/api/projects/${id}`, {
        method: 'DELETE',
        headers
      });
      if (res.ok) {
        setProjects(projects.filter(p => p.id !== id));
        if (currentProject?.id === id) setCurrentProject(null);
        setDeletingId(null);
      }
    } catch (err: any) {
      console.error("Lỗi xóa dự án: ", err.message);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !currentProject) return;
    
    setIsUploading(true);
    const formData = new FormData();
    for (let i = 0; i < files.length; i++) {
        formData.append('files', files[i]);
    }
    formData.append('projectId', currentProject.id);

    try {
        const headers = await getHeaders();
        // Remove Content-Type so browser sets it with boundary for FormData
        const { 'Content-Type': _, ...uploadHeaders } = headers;

        const res = await fetch(`${API_URL}/api/documents/upload`, {
            method: 'POST',
            headers: uploadHeaders,
            body: formData
        });
        const handledRes = await handleResponse(res);
        if (handledRes && handledRes.ok) {
            const newDocs = await handledRes.json();
            // Instead of adding to documents immediately, we add to pendingReviewDocs
            setPendingReviewDocs(prev => [...prev, ...newDocs]);
            // Also switch to the first one for immediate review
            if (newDocs.length > 0) {
              setActiveDocumentId(newDocs[0].id);
            }
        }
    } catch (err: any) {
        console.error("Error uploading files: ", err.message);
    } finally {
        setIsUploading(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleConfirmUpload = async (docsToSave: Document[]) => {
    if (docsToSave.length === 0) return;
    try {
      const headers = await getHeaders();
      const res = await fetch(`${API_URL}/api/documents/bulk`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ documents: docsToSave })
      });
      if (res.ok) {
        setDocuments(prev => [...prev, ...docsToSave]);
        setPendingDocs(prev => [...prev, ...docsToSave]);
        setPendingReviewDocs(prev => prev.filter(p => !docsToSave.find(d => d.id === p.id)));
        return true;
      }
    } catch (err: any) {
      console.error("Error confirming upload: ", err.message);
    }
    return false;
  };

  const processPendingDocs = async () => {
    const activeProj = isPublicMode ? publicProject : currentProject;
    if (!activeProj) return;

    // 1. Regular docs that need build or update
    const proDocs = documents.filter(d => d.projectId === activeProj.id);
    const regularToBuild = proDocs.filter(d => {
      const trans = d.translations?.[lang];
      if (!trans) return true;
      // Re-build if document was updated after last process
      return d.updatedAt && trans.lastProcessedAt && new Date(d.updatedAt) > new Date(trans.lastProcessedAt);
    });

    // 2. Pending review docs that need build
    const reviewToBuild = pendingReviewDocs.filter(d => d.projectId === activeProj.id);
    
    const allToBuildIds = [...regularToBuild.map(d => d.id), ...reviewToBuild.map(d => d.id)];
    if (allToBuildIds.length === 0) return;

    setIsProcessing(true);
    setProcessError(null);
    try {
        // Automatically confirm pending docs if any
        if (reviewToBuild.length > 0) {
          await handleConfirmUpload(reviewToBuild);
        }

        const headers = await getHeaders();
        const res = await fetch(`${API_URL}/api/documents/process`, {
            method: 'POST',
            headers,
            body: JSON.stringify({ 
              documentIds: allToBuildIds,
              targetLang: lang 
            })
        });
        const handledRes = await handleResponse(res);
        if (handledRes && handledRes.ok) {
            const updatedDocs = await handledRes.json();
            setDocuments(prev => prev.map(d => {
              const updated = updatedDocs.find((u: Document) => u.id === d.id);
              return updated || d;
            }));
            setShowBuildComplete(activeProj);
            setTimeout(() => setShowBuildComplete(null), 5000);
        } else if (handledRes) {
          const err = await handledRes.json();
          setProcessError({ id: uuidv4(), title: 'Lỗi build', message: err.error || 'Build failed.' });
        }
    } catch (err: any) {
        setProcessError({ id: uuidv4(), title: 'Lỗi trích xuất', message: err.message });
    } finally {
        setIsProcessing(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0 && currentProject) {
      const dataTransfer = new DataTransfer();
      for (let i = 0; i < files.length; i++) {
        dataTransfer.items.add(files[i]);
      }
      if (fileInputRef.current) {
        fileInputRef.current.files = dataTransfer.files;
        const event = { target: fileInputRef.current } as React.ChangeEvent<HTMLInputElement>;
        handleFileUpload(event);
      }
    }
  };

  const handleUpdateDocumentContent = async (id: string, newContent: string) => {
    try {
      const headers = await getHeaders();
      const res = await fetch(`${API_URL}/api/documents/${id}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ content: newContent })
      });
      if (res.ok) {
        const updatedDoc = await res.json();
        setDocuments(prev => prev.map(d => d.id === id ? updatedDoc : d));
        return true;
      }
      return false;
    } catch (err: any) {
      console.error("Lỗi cập nhật nội dung: ", err.message);
      return false;
    }
  };

  /**
   * Updates the documentation tree structure for a document (tree reordering, section add/rename).
   * Performs an optimistic update immediately so the sidebar syncs without waiting for server.
   */
  const handleUpdateDocumentStructure = async (
    docId: string,
    newDocumentation: any[],
    lang: string
  ): Promise<boolean> => {
    // Optimistic update: reflect changes immediately in local state
    setDocuments(prev => prev.map(d => {
      if (d.id !== docId) return d;
      const prevTrans = d.translations || {};
      const updatedTranslations: Document['translations'] = {
        ...prevTrans,
        [lang]: {
          fullContent: prevTrans[lang]?.fullContent ?? '',
          lastProcessedAt: prevTrans[lang]?.lastProcessedAt,
          documentation: newDocumentation as any,
        }
      };
      return {
        ...d,
        documentation: newDocumentation as any,
        translations: updatedTranslations
      };
    }));

    try {
      const headers = await getHeaders();
      const docToUpdate = documents.find(d => d.id === docId);
      const updatedTranslations = {
        ...(docToUpdate?.translations || {}),
        [lang]: {
          ...(docToUpdate?.translations?.[lang] || {}),
          documentation: newDocumentation
        }
      };
      const res = await fetch(`${API_URL}/api/documents/${docId}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          documentation: newDocumentation,
          translations: updatedTranslations
        })
      });
      return res.ok;
    } catch (err: any) {
      console.error('Lỗi cập nhật cấu trúc tài liệu: ', err.message);
      return false;
    }
  };

  const handleDeleteDocument = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (deleteDocId !== id) {
      setDeleteDocId(id);
      setTimeout(() => setDeleteDocId(null), 3000);
      return;
    }
    try {
      const headers = await getHeaders();
      const res = await fetch(`${API_URL}/api/documents/${id}`, {
        method: 'DELETE',
        headers
      });
      if (res.ok) {
        setDocuments(documents.filter(d => d.id !== id));
        if (activeDocumentId === id) setActiveDocumentId('');
        setDeleteDocId(null);
      }
    } catch (err: any) {
      console.error("Lỗi xóa tài liệu: ", err.message);
    }
  };

  const scrollToBottom = (smooth = true) => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' });
    }
  };

  const handleScroll = () => {
    if (!chatContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = chatContainerRef.current;
    setShowScrollButton(scrollHeight - scrollTop - clientHeight > 100);
  };

  // Auto-scroll removed as per request to prevent jumps during/after streaming
  /*
  useEffect(() => {
    scrollToBottom();
  }, [messages]);
  */

  const handleChat = async (message: string, lang: string = 'Vietnamese') => {
    const activeProj = isPublicMode ? publicProject : currentProject;
    if (!message.trim() || !activeProj) return;

    const userMsg: ChatMessage = { role: 'user', text: message };
    const assistantMsg: ChatMessage = { role: 'model', text: '', status: '' };
    setMessages(prev => [...prev, userMsg, assistantMsg]);
    setInput('');
    setIsChatting(true);

    try {
      const headers = await getHeaders();
      const res = await fetch(`${API_URL}/api/chat`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          projectId: activeProj.id,
          message,
          sessionId: currentSessionId,
          lang
        })
      });

      if (res.ok) {
        const reader = res.body?.getReader();
        if (!reader) return;

        const decoder = new TextDecoder('utf-8');
        let lineBuffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          lineBuffer += chunk;

          const lines = lineBuffer.split('\n');
          lineBuffer = lines.pop() || '';

          for (const line of lines) {
            const trimmedLine = line.trim();
            if (!trimmedLine || !trimmedLine.startsWith('data: ')) continue;

            try {
              const data = JSON.parse(trimmedLine.slice(6));
              if (data.type === 'status') {
                 setMessages(prev => {
                   const last = prev[prev.length - 1];
                   return [...prev.slice(0, -1), { ...last, status: data.content }];
                 });
              } else if (data.type === 'text') {
                 setMessages(prev => {
                   const last = prev[prev.length - 1];
                   return [...prev.slice(0, -1), { ...last, text: (last.text || '') + data.content }];
                 });
              } else if (data.type === 'info') {
                if (data.sessionId && !currentSessionId) {
                  setCurrentSessionId(data.sessionId);
                  fetchSessions(activeProj.id);
                }
              } else if (data.type === 'error') {
                const isAnonymousChatLimit =
                  data.code === 'anonymous_limit' ||
                  /Anonymous chỉ được chat 3 lần/i.test(data.content || '');

                if (isAnonymousChatLimit) {
                  setMessages(prev => {
                    const last = prev[prev.length - 1];
                    if (last?.role === 'model' && !last.text) return prev.slice(0, -1);
                    return prev;
                  });
                  setShowLimitModal({
                    id: uuidv4(),
                    title: lang === 'English' ? 'Sign Up To Continue' : 'Đăng ký để tiếp tục',
                    message: lang === 'English'
                      ? 'You have used the free anonymous chat limit. Create a free account or sign in to continue chatting with this document.'
                      : 'Bạn đã dùng hết lượt chat miễn phí khi chưa đăng nhập. Vui lòng đăng ký hoặc đăng nhập để tiếp tục chat với tài liệu.'
                  });
                } else {
                  setMessages(prev => {
                    const last = prev[prev.length - 1];
                    return [...prev.slice(0, -1), { ...last, status: '', text: (last.text || '') + '\n\n**[Lỗi]** ' + data.content }];
                  });
                }
              }
            } catch (e) {
              console.error("Error parsing SSE line:", line, e);
            }
          }
        }
      }
    } catch (err: any) {
      console.error("Lỗi chat: ", err.message);
    } finally {
      setIsChatting(false);
    }
  };

  const loadSession = async (session: any) => {
    setCurrentSessionId(session.id);
    setShowHistory(false);
    try {
      const headers = await getHeaders();
      const res = await fetch(`${API_URL}/api/chat/sessions/${session.id}/messages`, { headers });
      if (res.ok) {
        const data = await res.json();
        setMessages(data.map((m: any) => ({ role: m.role, text: m.content })));
      }
    } catch (err: any) {
      console.error("Lỗi lấy tin nhắn: ", err.message);
    }
  };

  const deleteSession = async (id: string) => {
    if (deleteSessionId !== id) {
      setDeleteSessionId(id);
      setTimeout(() => setDeleteSessionId(null), 3000);
      return;
    }
    const activeProj = isPublicMode ? publicProject : currentProject;
    if (!activeProj) return;

    try {
      const headers = await getHeaders();
      const res = await fetch(`${API_URL}/api/chat/sessions/${id}`, {
        method: 'DELETE',
        headers
      });
      if (res.ok) {
        setChatSessions(chatSessions.filter(s => s.id !== id));
        if (currentSessionId === id) {
           setCurrentSessionId(null);
           setMessages([]);
        }
        setDeleteSessionId(null);
      }
    } catch (err: any) {
      console.error("Lỗi xóa phiên: ", err.message);
    }
  };


  const handleSignOut = async () => {
    if (supabase) await supabase.auth.signOut();
    setUser(null);
    setProjects([]);
    setCurrentProject(null);
    setDocuments([]);
  };

  const startResizingChat = (e: React.MouseEvent) => {
    setIsResizing(true);
    e.preventDefault();
  };

  const stopResizingChat = () => {
    setIsResizing(false);
  };

  const handleMouseMoveChat = (e: MouseEvent) => {
    if (!isResizing) return;
    const newWidth = window.innerWidth - e.clientX;
    if (newWidth > 280 && newWidth < 800) {
      setChatWidth(newWidth);
    }
  };

  useEffect(() => {
    window.addEventListener('mousemove', handleMouseMoveChat);
    window.addEventListener('mouseup', stopResizingChat);
    return () => {
      window.removeEventListener('mousemove', handleMouseMoveChat);
      window.removeEventListener('mouseup', stopResizingChat);
    };
  }, [isResizing]);

  const toggleDocExpand = (docId: string) => {
    setExpandedDocs(prev => ({ ...prev, [docId]: !prev[docId] }));
  };

const handleDeploy = async () => {
    if (!currentProject) return;
    setIsDeploying(true);
    try {
      const headers = await getHeaders();
      const res = await fetch(`${API_URL}/api/projects/${currentProject.id}/deploy`, {
        method: 'POST',
        headers
      });
      const handledRes = await handleResponse(res);
      if (handledRes && handledRes.ok) {
        const data = await handledRes.json();
        
        // Local dev override
        let displayUrl = data.systemUrl;
        if (import.meta.env.DEV && currentProject.slug) {
          displayUrl = `${window.location.origin}/p/${encodeURIComponent(currentProject.slug)}`;
          data.systemUrl = displayUrl; // Override for notification
        }
        
        setDeployResult(data);
        setCurrentProject({ ...currentProject, isDeployed: true, slug: data.slug });
      }
    } catch (err: any) {
      console.error("Lỗi deploy: ", err.message);
    } finally {
      setIsDeploying(false);
    }
  };

  const findSectionById = useCallback((sections: any[], id: string): any | null => {
    for (const section of sections) {
        if (section.id === id || (section.parentId + '-' + section.title) === id || section.title === id) return section;
        if (section.subsections) {
            const found = findSectionById(section.subsections, id);
            if (found) return found;
        }
    }
    return null;
  }, []);

  const handleSaveDocument = async (docId: string, content: string) => {
     try {
       const headers = await getHeaders();
        const res = await fetch(`${API_URL}/api/documents/${docId}`, {
          method: 'PUT',
          headers,
          body: JSON.stringify({ content })
        });
        const handledRes = await handleResponse(res);
        if (handledRes && handledRes.ok) {
          const updated = await handledRes.json();
          setDocuments(prev => prev.map(d => d.id === docId ? updated : d));
          return updated;
        }
     } catch (err) {}
  };

  const handleUpdateDomain = async () => {
    if (!currentProject) return;
    try {
      const headers = await getHeaders();
      const res = await fetch(`${API_URL}/api/projects/${currentProject.id}/custom-domain`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ customDomain, customDomainPath })
      });
      if (res.ok) {
        const data = await res.json();
        setCurrentProject(data);
        setShowDomainUpdateSuccess(true);
        setTimeout(() => setShowDomainUpdateSuccess(false), 3000);
      } else {
        const error = await res.json();
        alert("Lỗi cấu hình: " + (error.error || "Không xác định"));
      }
    } catch (err: any) {
      alert("Lỗi cấu hình: " + err.message);
    }
  };

  const handleRemoveDomain = async () => {
    if (!currentProject) return;
    try {
      const headers = await getHeaders();
      const res = await fetch(`${API_URL}/api/projects/${currentProject.id}/custom-domain`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ customDomain: '', customDomainPath: '' })
      });
      if (res.ok) {
        const data = await res.json();
        setCurrentProject(data);
        setCustomDomain('');
        setCustomDomainPath('');
      } else {
        const error = await res.json();
        alert("Lỗi xóa cấu hình: " + (error.error || "Không xác định"));
      }
    } catch (err: any) {
      alert("Lỗi xóa cấu hình: " + err.message);
    }
  };

  const handleVerifyDomain = async () => {
    if (!currentProject) return;
    setIsVerifyingDomain(true);
    setDomainVerifyMsg(null);
    try {
      const headers = await getHeaders();
      const res = await fetch(`${API_URL}/api/projects/${currentProject.id}/custom-domain/verify`, {
        method: 'POST',
        headers
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setCurrentProject(data.project);
        setDomainVerifyMsg({ type: 'success', message: "Xác thực tên miền thành công!" });
      } else {
        setDomainVerifyMsg({ type: 'error', message: "Xác thực thất bại: Tên miền chưa trỏ đúng về hệ thống. Lưu ý việc cập nhật DNS có thể mất từ vài phút đến 24h để đồng bộ trên toàn cầu." });
      }
    } catch (err: any) {
       setDomainVerifyMsg({ type: 'error', message: "Lỗi hệ thống khi xác thực: " + err.message });
    } finally {
      setIsVerifyingDomain(false);
    }
  };

  const handleUpdateProjectSettings = async (settings: { 
    isAuthEnabled?: boolean, 
    password?: string, 
    headerLinks?: { label: string, url: string }[],
    logoLightUrl?: string,
    logoDarkUrl?: string,
    seoTitle?: string,
    seoDescription?: string,
    brandConfig?: any
  }) => {
    if (!currentProject) return;
    try {
      const headers = await getHeaders();
      const res = await fetch(`${API_URL}/api/projects/${currentProject.id}/settings`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(settings)
      });
      if (res.ok) {
        const data = await res.json();
        setCurrentProject(data);
        return data;
      }
    } catch (err: any) {
      console.error("Lỗi cập nhật cài đặt: ", err.message);
    }
  };

  const allSections = React.useMemo(() => {
    const activeProj = isPublicMode ? publicProject : currentProject;
    if (!activeProj) return [];
    
    // Project-level documentation
    const projectDocs = activeProj.documentation || [];
    
    const activeDocs = documents.filter(d => d.projectId === activeProj.id);
    const addIds = (sections: any[], pId: string | null = null): any[] => sections.map(s => {
      const slug = s.title?.toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-');
      const fullId = pId ? `${pId}/${slug}` : slug;
      return {
        ...s,
        id: fullId,
        subsections: s.subsections ? addIds(s.subsections, fullId) : undefined
      };
    });
    
    return [
      ...addIds(projectDocs),
      ...addIds(activeDocs.flatMap(d => {
        if (d.translations?.[lang]?.documentation) return d.translations[lang].documentation;
        if (d.processedLang === lang && d.documentation) return d.documentation;
        return [];
      }))
    ];

  }, [currentProject, publicProject, isPublicMode, documents, lang]);

  useEffect(() => {
    const activeProj = isPublicMode ? publicProject : currentProject;
    if (!activeProj) return;

    const urlParams = new URLSearchParams(window.location.search);
    const deepLinkId = urlParams.get('s') || urlParams.get('section');
    
    if (deepLinkId) {
      setActiveSectionId(deepLinkId);
      return;
    }
    
    const projectDocs = documents.filter(d => d.projectId === activeProj.id);
    // Find the first document that has ANY documentation for the CURRENT language
    const firstDocWithContent = projectDocs.find(d => 
      (d.translations?.[lang]?.documentation?.length || 0) > 0 || 
      (d.documentation && d.documentation.length > 0)
    );

    if (firstDocWithContent && !activeSectionId) {
      setActiveDocumentId(firstDocWithContent.id);
      // Auto-select first section for public mode
      if (isPublicMode && allSections.length > 0) {
        setActiveSectionId(allSections[0].id);
      }
    }
  }, [currentProject?.id, publicProject?.id, isPublicMode, lang, documents, activeSectionId, allSections]);


  return {
    activeDocumentId,
    setActiveDocumentId,
    isParsing,
    setIsParsing,
    docSummary,
    setDocSummary,
    handleSaveDocument,
    newProjectDesc,
    setNewProjectDesc,
    activeSectionId,
    allSections,
    billingCycle,
    chatContainerRef,
    chatSessions,
    chatWidth,
    currentProject,
    currentSessionId,
    customDomain,
    deleteDocId,
    deleteSession,
    deleteSessionId,
    deletingId,
    deployResult,
    documents,
    expandedDocs,
    fetchDocuments,
    fetchProjects,
    fetchSessions,
    fileInputRef,
    findSectionById,
    handleChat,
    handleCreateProject,
    handleDeleteDocument,
    handleUpdateDocumentContent,
    handleUpdateDocumentStructure,
    handleDeleteProject,
    handleDeploy,
    handleDragLeave,
    handleDragOver,
    handleDrop,
    handleFileUpload,
    pendingReviewDocs,
    handleConfirmUpload,
    handleMouseMoveChat,
    handleScroll,
    handleSignOut,
    input,
    isChatting,
    isCreatingProject,
    setIsCreatingProject,
    isDeploying,
    setIsDeploying,
    isDragging,
    setIsDragging,
    isProcessing,
    setIsProcessing,
    isPublicChatOpen,
    setIsPublicChatOpen,
    isPublicMode,
    setIsPublicMode,
    isResizing,
    isUploading,
    setIsUploading,
    lang,
    setLang,
    loadPublicProject,
    loadSession,
    menuTimeoutRef,
    messages,
    setMessages,
    messagesEndRef,
    newProjectName,
    setNewProjectName,
    pendingDocs,
    setPendingDocs,
    processFiles: async () => {}, // Placeholder as it was missing or redundant
    processPendingDocs,
    projects,
    setProjects,
    publicProject,
    setPublicProject,
    scrollToBottom,
    scrollToSection: (id: string) => {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    },
    setActiveSectionId,
    setBillingCycle,
    setChatSessions,
    setChatWidth,
    setCurrentProject,
    setCurrentSessionId,
    setCustomDomain,
    setDeleteDocId,
    setDeleteSessionId,
    setDeletingId,
    setDeployResult,
    setDocuments,
    setExpandedDocs,
    setInput,
    setIsChatting,
    setCustomDomainPath,
    setShowApiKeySettings,
    setShowAuthModal,
    setShowDomainSettings,
    setShowHistory,
    setShowLimitModal,
    setShowPricingModal,
    setShowScrollButton,
    setShowUserMenu,
    setTheme,
    setUser,
    setUserApiKey,
    showApiKeySettings,
    showAuthModal,
    authMode,
    setAuthMode,
    showDomainSettings,
    showDomainUpdateSuccess,
    setShowDomainUpdateSuccess,
    showHistory,
    showLimitModal,
    showPricingModal,
    showScrollButton,
    showUserMenu,
    startResizingChat,
    stopResizingChat,
    theme,
    toggleDocExpand,
    user,
    userApiKey,
    visitorId,
    isLoadingDocuments,
    setIsLoadingDocuments,
    isResolvingContext,
    setIsResolvingContext,
    isWidgetMode,
    isVerifyingDomain,
    customDomainPath,
    notifications,
    setNotifications,
    handleUpdateDomain,
    handleRemoveDomain,
    handleVerifyDomain,
    domainVerifyMsg,
    setDomainVerifyMsg,
    handleUpdateProjectSettings,
    isSidebarOpen,
    setIsSidebarOpen,
    isChatOpen,    
    setIsChatOpen,
    projectPurpose,
    setProjectPurpose,
    showBuildComplete,
    setShowBuildComplete,
    processError,
    setProcessError,
    getHeaders
  };
};
