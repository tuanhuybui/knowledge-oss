import React from 'react';
import { Folder, Plus, Trash2, FileText, ChevronDown, ChevronRight, Upload, Loader2, Rocket, X, Sparkles } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { RecursiveNav } from '../RecursiveNav';
import { PROJECT_PURPOSE_OPTIONS } from '../../types';
import { mergeSections } from '../../utils/helpers';

export const WorkspaceSidebar: React.FC = () => {
  const {
    isDragging,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    setIsCreatingProject,
    isCreatingProject,
    newProjectName,
    setNewProjectName,
    handleCreateProject,
    projects,
    currentProject,
    setCurrentProject,
    handleDeleteProject,
    deletingId,
    documents,
    toggleDocExpand,
    expandedDocs,
    deleteDocId,
    handleDeleteDocument,
    activeSectionId,
    setActiveSectionId,
    pendingDocs,
    setPendingDocs,
    processPendingDocs,
    isProcessing,
    isUploading,
    fileInputRef,
    handleFileUpload,
    isSidebarOpen,
    setIsSidebarOpen,
    projectPurpose,
    setProjectPurpose,
    activeDocumentId,
    setActiveDocumentId,
    lang,
    allSections,
    theme,
    pendingReviewDocs,
    handleConfirmUpload
  } = useWorkspace();
  
  const [topPanelHeight, setTopPanelHeight] = React.useState(320);
  const [isResizing, setIsResizing] = React.useState(false);
  const [startY, setStartY] = React.useState(0);
  const [startHeight, setStartHeight] = React.useState(0);
  const sidebarRef = React.useRef<HTMLElement>(null);

  const startResizing = React.useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
    setStartY(e.clientY);
    setStartHeight(topPanelHeight);
  }, [topPanelHeight]);

  const stopResizing = React.useCallback(() => {
    setIsResizing(false);
  }, []);

  const resize = React.useCallback((e: MouseEvent) => {
    if (isResizing) {
      const delta = e.clientY - startY;
      const newHeight = startHeight + delta;
      if (sidebarRef.current) {
        const totalHeight = sidebarRef.current.offsetHeight;
        if (newHeight > 150 && newHeight < totalHeight - 200) {
          setTopPanelHeight(newHeight);
        }
      }
    }
  }, [isResizing, startY, startHeight]);

  React.useEffect(() => {
    if (isResizing) {
      window.addEventListener('mousemove', resize);
      window.addEventListener('mouseup', stopResizing);
    }
    return () => {
      window.removeEventListener('mousemove', resize);
      window.removeEventListener('mouseup', stopResizing);
    };
  }, [isResizing, resize, stopResizing]);
  const proDocs = documents.filter(d => d.projectId === currentProject?.id);
  const reviewDocs = pendingReviewDocs.filter(d => d.projectId === currentProject?.id);
  
  const docsNeedingVN = proDocs.filter(d => 
    (d.translations?.['Vietnamese']?.documentation?.length || 0) === 0 &&
    !(d.processedLang === 'Vietnamese' && (d.documentation?.length || 0) > 0)
  );

  const docsNeedingEN = proDocs.filter(d => 
    (d.translations?.['English']?.documentation?.length || 0) === 0 || 
    (d.processedLang === 'English' && (d.documentation?.length || 0) === 0)
  );

  // Simplified check for the current view
  const currentDocsNeedBuild = lang === 'Vietnamese' ? docsNeedingVN : docsNeedingEN;
  const altDocsNeedBuild = lang === 'Vietnamese' ? docsNeedingEN : docsNeedingVN;
  const altLang = lang === 'Vietnamese' ? 'English' : 'Vietnamese';

  // The new Unified Knowledge Tree representing the merged contents of all documents for Admin visualization
  const mergedAdminTree = React.useMemo(() => {
    // allSections already filters out categories, so we just merge what is returned as document roots
    return mergeSections(allSections);
  }, [allSections]);

  return (
    <aside 
      ref={sidebarRef}
      className={`border-r border-[var(--border)] bg-[var(--surface)] flex flex-col z-40 overflow-hidden h-full 
        ${isResizing ? 'transition-none' : 'transition-all duration-300'}
        fixed lg:relative inset-y-0 left-0 w-[280px] lg:w-full
        ${isSidebarOpen ? 'translate-x-0 opacity-100' : '-translate-x-full lg:-translate-x-full opacity-0 pointer-events-none'}
        ${isDragging ? 'ring-2 ring-inset ring-[var(--accent)]/50' : ''}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Brand Header */}
      <div className="p-8 pb-8 flex flex-col shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 group">
            <div className="w-8 h-8 flex items-center justify-center transition-transform duration-500 group-hover:scale-110">
              {(currentProject?.logoDarkUrl || currentProject?.logoLightUrl) ? (
                 <img 
                   src={theme === 'dark' 
                     ? (currentProject.logoDarkUrl || currentProject.logoLightUrl) 
                     : (currentProject.logoLightUrl || currentProject.logoDarkUrl)
                   } 
                   alt="Logo" 
                   className="w-full h-full object-contain" 
                 />
              ) : (
                 <img src="/logo.svg" alt="Knowledge Logo" className="w-full h-full object-contain" />
              )}
            </div>
            <span className="text-[15px] font-bold tracking-tight text-[var(--text-main)]">Knowledge</span>
          </div>
          
          <button 
            onClick={() => setIsSidebarOpen(false)}
            className="p-1 text-[var(--text-dim)] hover:text-[var(--text-main)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-8 flex items-center justify-between border-t border-[var(--border)] pt-6">
          <span className="text-[9px] font-bold tracking-[0.2em] uppercase text-[var(--text-dim)]/50">{lang === 'English' ? 'Workspaces' : 'Không gian làm việc'}</span>
          <button 
            onClick={() => setIsCreatingProject(!isCreatingProject)} 
            className="text-[9px] font-bold uppercase tracking-widest text-[var(--accent)] hover:opacity-80 transition-opacity"
          >
            {lang === 'English' ? 'New' : 'Thêm mới'}
          </button>
        </div>
      </div>
      
      {/* Top Half: Workspaces */}
      <div style={{ height: topPanelHeight }} className="flex flex-col shrink-0 overflow-hidden border-b border-[var(--border)] relative">
        <div 
          onMouseDown={startResizing}
          className={`absolute bottom-0 left-0 w-full h-1 cursor-ns-resize z-50 transition-colors ${isResizing ? 'bg-[var(--accent)]' : 'hover:bg-[var(--accent)]/30'}`}
        />
        <div className="px-8 flex-1 overflow-y-auto mb-4 hide-scrollbar">
          {isCreatingProject && (
            <div className="mb-4 space-y-2">
              <input 
                type="text" 
                value={newProjectName} 
                onChange={e => setNewProjectName(e.target.value)} 
                placeholder={lang === 'English' ? "New..." : "Tên dự án..."}                className="w-full bg-[var(--btn-active)] text-[var(--text-main)] text-[16px] md:text-[13px] px-3 py-2 rounded border border-[var(--border)] outline-none focus:border-[var(--accent)]"
              />
              <div className="relative">
                <select
                  value={projectPurpose}
                  onChange={e => setProjectPurpose(e.target.value as any)}
                  className="w-full bg-[var(--btn-active)] text-[var(--text-main)] text-[11px] px-3 py-2 rounded border border-[var(--border)] outline-none focus:border-[var(--accent)] appearance-none cursor-pointer pr-8"
                >
                  {PROJECT_PURPOSE_OPTIONS.map(opt => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-[var(--text-dim)] pointer-events-none" />
              </div>
              <button onClick={handleCreateProject} className="w-full bg-[var(--accent)] text-[var(--bg)] px-3 py-2 rounded font-bold text-[11px] uppercase tracking-[2px]">{lang === 'English' ? 'Create Workspace' : 'Tạo không gian'}</button>
            </div>
          )}
          
          <div className="space-y-4">
            {projects.length === 0 && !isCreatingProject ? (
              <div className="text-[11px] text-[var(--text-dim)] leading-relaxed">{lang === 'English' ? 'No projects active. Start a new workspace above.' : 'Chưa có dự án nào. Hãy tạo một cái mới bên trên.'}</div>
            ) : projects.map(proj => (
              <div 
                key={proj.id} 
                onClick={() => setCurrentProject(proj)}
                className={`group flex items-center justify-between py-1.5 px-3 -mx-3 rounded-lg cursor-pointer transition-all duration-300 ${currentProject?.id === proj.id ? 'bg-[var(--btn-hover)] text-[var(--text-main)]' : 'text-[var(--text-dim)] hover:text-[var(--text-main)] hover:bg-[var(--btn-hover)]/50'}`}
              >
                <div className="flex items-center gap-2 flex-1 overflow-hidden pr-4">
                  <span className={`text-[12px] tracking-tight truncate ${currentProject?.id === proj.id ? 'font-medium' : 'font-normal'}`}>{proj.name}</span>
                </div>
                <button 
                   onClick={(e) => handleDeleteProject(proj.id, e)}
                   className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-tighter transition-all ${deletingId === proj.id ? 'bg-red-500 text-white opacity-100 scale-100 ring-4 ring-red-500/20' : 'text-red-500/50 hover:text-red-500 opacity-0 group-hover:opacity-100'}`}
                >
                   {deletingId === proj.id ? (lang === 'English' ? 'CONFIRM' : 'XÁC NHẬN') : <Trash2 className="w-3 h-3" />}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Middle Half: Source Documents & Tree Navigation */}
      <div className="flex flex-col flex-1 overflow-hidden relative">
        <div className="p-6 pb-2 flex justify-between items-center shrink-0">
          <span className="text-[10px] uppercase tracking-[2px] text-[var(--text-dim)] block font-bold">{lang === 'English' ? 'Documents' : 'Tài liệu'}</span>
          <span className="text-[9px] text-[var(--accent)] font-black uppercase tracking-widest">[{documents.filter(d => d.projectId === currentProject?.id).length}]</span>
        </div>
        
        <div className="px-6 flex-1 overflow-y-auto pb-32 hide-scrollbar space-y-6">
           {!currentProject ? (
              <div className="text-[11px] text-[var(--text-dim)] opacity-50 py-10 text-center">{lang === 'English' ? 'Select workspace to browse.' : 'Chọn dự án để xem tài liệu.'}</div>
           ) : documents.filter(d => d.projectId === currentProject.id).length === 0 && reviewDocs.length === 0 ? (
              <div className="text-[11px] text-[var(--text-dim)] opacity-50 py-10 text-center">{lang === 'English' ? 'No sources added. Drag & drop files to ingest.' : 'Chưa có tài liệu. Kéo thả file để nạp tri thức.'}</div>
           ) : (
              <>
                 {/* Pending Review Section */}
                 {reviewDocs.length > 0 && (
                    <div className="space-y-2 mb-6">
                       <span className="text-[9px] uppercase tracking-[2px] text-[var(--accent)] block font-black mb-3">{lang === 'English' ? 'Pending Review' : 'Đang kiểm tra'}</span>
                       {reviewDocs.map(doc => (
                          <div 
                            key={doc.id}
                            onClick={() => setActiveDocumentId(doc.id)}
                            className={`group flex items-center justify-between py-2 px-3 -mx-3 rounded-lg cursor-pointer transition-all border border-dashed ${activeDocumentId === doc.id ? 'bg-[var(--accent)]/5 border-[var(--accent)]/30' : 'border-transparent hover:bg-[var(--btn-hover)]/30'}`}
                          >
                            <span className={`text-[12px] truncate flex-1 font-medium ${activeDocumentId === doc.id ? 'text-[var(--accent)]' : 'text-[var(--text-dim)] group-hover:text-[var(--text-main)]'}`}>{doc.name}</span>
                            <div className="flex items-center gap-2">
                               <Sparkles className="w-3 h-3 text-[var(--accent)] animate-pulse" />
                            </div>
                          </div>
                       ))}
                    </div>
                 )}

                 {/* Source Files Section */}
                 <div className="space-y-2">
                    {documents.filter(d => d.projectId === currentProject.id).map(doc => (
                       <div 
                         key={doc.id}
                         onClick={(e) => setActiveDocumentId(doc.id)}
                         className={`group flex items-center justify-between py-2 px-3 -mx-3 rounded-lg cursor-pointer transition-all ${activeDocumentId === doc.id ? 'bg-[var(--btn-hover)]' : 'hover:bg-[var(--btn-hover)]/50'}`}
                       >
                         <span className={`text-[12px] transition-colors truncate flex-1 font-normal ${activeDocumentId === doc.id ? 'text-[var(--text-main)] font-medium' : 'text-[var(--text-dim)] group-hover:text-[var(--text-main)]'}`}>{doc.name}</span>
                         <div className="flex items-center gap-2">
                           <button 
                             onClick={(e) => handleDeleteDocument(doc.id, e)}
                             className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-tighter transition-all ${deleteDocId === doc.id ? 'bg-red-500 text-white opacity-100 scale-100 ring-4 ring-red-500/20' : 'text-red-500/50 hover:text-red-500 opacity-0 group-hover:opacity-100'}`}
                           >
                             {deleteDocId === doc.id ? (lang === 'English' ? 'CONFIRM' : 'XÁC NHẬN') : <Trash2 className="w-3 h-3" />}
                           </button>
                           <span className="text-[10px] text-[var(--text-dim)] opacity-40 tabular-nums font-medium">DOC</span>
                         </div>
                       </div>
                    ))}
                 </div>

                 {/* Unified Knowledge Tree Section */}
                 {mergedAdminTree.length > 0 && (
                    <div className="pt-4 border-t border-[var(--border)]">
                       <span className="text-[10px] uppercase tracking-[2px] text-[var(--text-dim)] block font-bold mb-3">{lang === 'English' ? 'Knowledge Tree' : 'Cây tri thức'}</span>
                       <div className="pl-1">
                          <RecursiveNav 
                             sections={mergedAdminTree} 
                             activeId={activeSectionId} 
                             onSelect={(id) => setActiveSectionId(id)} 
                          />
                       </div>
                    </div>
                 )}
              </>
           )}
        </div>
      </div>

      {/* Sidebar Footer: Upload Action (Floating) */}
      <div className="absolute bottom-0 left-0 w-full px-6 pb-6 pt-10 bg-gradient-to-t from-[var(--bg)] to-transparent space-y-3 z-10 pointer-events-none">
          {currentProject && currentDocsNeedBuild.length > 0 && (
            <div className="p-4 bg-[var(--accent-bg-subtle)] border border-[var(--border)] rounded-2xl animate-in slide-in-from-bottom-2 space-y-3">
               <div className="space-y-2">
                 <p className="text-[9px] text-[var(--accent)] uppercase tracking-widest font-black">
                   {lang === 'English' ? 'Needs Build' : 'Cần xây dựng'} ({currentDocsNeedBuild.length})
                 </p>
                 <button 
                   onClick={() => processPendingDocs()}
                   disabled={isProcessing}
                   className="w-full h-9 bg-[var(--accent)] text-[var(--bg)] rounded-lg text-[10px] font-bold uppercase tracking-widest hover:opacity-90 transition-all flex items-center justify-center gap-2 shadow-[0_0_20px_var(--accent-glow-primary)]"
                 >
                   {isProcessing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Rocket className="w-3.5 h-3.5" />}
                   {isProcessing ? (lang === 'English' ? 'Processing...' : 'Đang xử lý...') : (lang === 'English' ? 'Build System' : 'Xây dựng hệ thống')}
                 </button>
               </div>
            </div>
          )}

        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={isUploading || !currentProject}
          className="w-full flex items-center justify-center gap-2 border border-[var(--border)] text-[var(--text-dim)] hover:text-[var(--text-main)] hover:bg-[var(--btn-hover)] py-3 px-4 rounded-xl font-bold transition-all disabled:opacity-50 text-[10px] uppercase tracking-widest cursor-pointer bg-[var(--surface)]/10 backdrop-blur-md pointer-events-auto"
        >
          {isUploading ? <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--accent)]" /> : <Upload className="w-3.5 h-3.5 text-[var(--text-dim)]" />}
          {isUploading ? (lang === 'English' ? "Analysing Files..." : "Phân tích file...") : (lang === 'English' ? "Ingest Knowledge Source" : "Nạp nguồn tri thức")}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          accept=".pdf,.docx,.txt,.md"
          multiple
          onChange={handleFileUpload}
        />
      </div>
    </aside>
  );
};
