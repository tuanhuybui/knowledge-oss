import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { RecursiveWiki, DocSection } from '../RecursiveWiki';
import { ArrowRight, FileText, Clock, AlignLeft, Hash, ChevronRight, Rocket, Loader2, X, Sparkles, Database, Globe, CheckCircle2 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { motion, AnimatePresence } from 'motion/react';

const PROCESS_DETAILS = [
  {
    id: 1,
    title: 'Ingest.',
    description: 'Tự động trích xuất nội dung từ PDF/DOCX, chuẩn hoá cấu trúc dữ liệu thô.',
    longDescription: 'Quy trình khởi đầu bằng việc thu thập và làm sạch dữ liệu từ các nguồn tài liệu thô. Hệ thống AI của chúng tôi không chỉ đọc chữ mà còn hiểu cấu trúc văn bản.',
    details: [
      'Hỗ trợ đa định dạng: PDF, DOCX, TXT, và nhiều hơn nữa.',
      'Công nghệ OCR tiên tiến: Tự động nhận diện chữ viết trong ảnh và file scan.',
      'Làm sạch dữ liệu: Loại bỏ nhiễu, chuẩn hoá văn bản thô sang cấu trúc tri thức.',
      'Trích xuất metadata: Tự động phân loại tác giả, tiêu đề, và các thông tin quan trọng.'
    ]
  },
  {
    id: 2,
    title: 'Embed.',
    description: 'Phân tích ngữ nghĩa thông minh và chuyển đổi định dạng tài liệu thành trang Wiki.',
    longDescription: 'Chuyển đổi dữ liệu tĩnh thành mạng lưới tri thức sống động nhờ công nghệ Embedding và Vector Database hiện đại nhất.',
    details: [
      'Phân đoạn thông minh (Chunking): Chia nhỏ tài liệu dựa trên ngữ nghĩa thay vì độ dài.',
      'Neural Search: Sử dụng các mô hình ngôn ngữ lớn (LLM) để hiểu sâu nội dung.',
      'Cấu trúc Wiki: Tự động tạo liên kết giữa các phần, tạo thành cây tri thức logic.',
      'Vector Indexing: Lưu trữ vào cơ sở dữ liệu tốc độ cao cho kết quả tìm kiếm tức thì.'
    ]
  },
  {
    id: 3,
    title: 'Deploy.',
    description: 'Deploy dự án và tự động vận hành Chatbot AI trên domain web riêng.',
    longDescription: 'Đưa tri thức của bạn ra thế giới chỉ với một cú click. Tự động hóa toàn bộ quy trình triển khai hạ tầng và bảo mật.',
    details: [
      'Integration: Đồng bộ hoá tự động để quản lý phiên bản chuyên nghiệp.',
      'AI Chatbot Interface: Giao diện chat thông minh được tối ưu và cá nhân hoá thương hiệu.',
      'Custom Domains: Chạy trực tiếp trên tên miền riêng của bạn với chứng chỉ SSL tự động.',
      'Analytics: Theo dõi hiệu suất và phản hồi của người dùng trong thời gian thực.'
    ]
  }
];

export const DocumentEditor: React.FC = () => {
  const {
    currentProject,
    activeSectionId,
    findSectionById,
    allSections,
    isLoadingDocuments,
    theme,
    isChatOpen,
    setIsChatOpen,
    activeDocumentId,
    documents,
    lang,
    isUploading,
    isProcessing,
    processPendingDocs,
    handleUpdateDocumentContent,
    handleUpdateDocumentStructure,
    pendingReviewDocs,
    handleConfirmUpload
  } = useWorkspace();

  const foundSection = useMemo(() => activeSectionId ? findSectionById(allSections, activeSectionId) : null, [activeSectionId, allSections]);
  const activeDoc = useMemo(() => {
    if (foundSection) return null;
    const doc = documents.find(d => d.id === activeDocumentId);
    if (doc) return doc;
    return pendingReviewDocs.find(d => d.id === activeDocumentId);
  }, [foundSection, activeDocumentId, documents, pendingReviewDocs]);
  
  // Prioritize translated version for the current language
  const contentToRender = activeDoc?.translations?.[lang]?.fullContent || activeDoc?.fullContent || activeDoc?.content;
  
  const lastProcessedAt = activeDoc?.translations?.[lang]?.lastProcessedAt;
  const isUpToDate = !activeDoc?.updatedAt || (lastProcessedAt && new Date(lastProcessedAt) > new Date(activeDoc.updatedAt));
  const isCorrectLang = !!activeDoc?.translations?.[lang] && !!isUpToDate;

  const [isEditing, setIsEditing] = useState(false);
  const [editedContent, setEditedContent] = useState('');

  useEffect(() => {
    if (activeDoc) {
      setEditedContent(contentToRender || '');
    }
  }, [activeDoc, contentToRender]);

  const [activeProcess, setActiveProcess] = useState<number | null>(null);

  const docScrollRef = useRef<HTMLDivElement>(null);
  const [isDocAtBottom, setIsDocAtBottom] = useState(false);

  const handleDocScroll = useCallback(() => {
    const el = docScrollRef.current;
    if (!el) return;
    const threshold = 100;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < threshold;
    setIsDocAtBottom(atBottom);
  }, []);

  const handleSave = async () => {
    if (activeDoc) {
      const success = await handleUpdateDocumentContent(activeDoc.id, editedContent);
      if (success) {
        setIsEditing(false);
      }
    }
  };

  const toc = useMemo(() => {
    if (!contentToRender) return [];
    const lines = contentToRender.split('\n');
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
  }, [contentToRender]);

  const wordCount = useMemo(() => contentToRender?.split(/\s+/).length || 0, [contentToRender]);
  const readingTime = useMemo(() => Math.ceil(wordCount / 200), [wordCount]);

  const Heading = ({ level, children, ...props }: any) => {
    const text = React.Children.toArray(children).join('');
    const id = text.toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-');
    const Tag = `h${level}` as any;
    return <Tag id={id} {...props}>{children}</Tag>;
  };

  return (
    <main className="bg-[var(--bg)] relative overflow-hidden flex flex-col h-full z-0">
      {!currentProject ? (
        // Default Dashboard (No project selected)
        <div className="p-8 sm:p-12 lg:p-16 flex flex-col justify-between h-full max-w-[1600px] mx-auto w-full overflow-hidden relative">
          <div className="shrink-0 flex items-center gap-4 mb-8">
            <span className="text-[10px] tracking-[3px] uppercase text-[var(--text-dim)] font-bold">The Process</span>
            <div className="h-[1px] flex-1 bg-[var(--border)] opacity-20"></div>
          </div>
          
          <div className="relative flex-1 flex flex-col justify-center my-6 min-h-[320px]">
            <div className="flex flex-col md:flex-row gap-4 items-stretch h-full">
              {PROCESS_DETAILS.map((step) => {
                const isActive = activeProcess === step.id;
                const isAnyActive = activeProcess !== null;
                
                return (
                  <motion.div 
                    key={step.id}
                    layout
                    onClick={() => !isActive && setActiveProcess(step.id)}
                    className={`
                      relative p-4 md:p-6 lg:p-7 border rounded-[1.25rem] md:rounded-[1.5rem] bg-[var(--surface)]/30 backdrop-blur-xl 
                      transition-all duration-300 cursor-pointer overflow-hidden border-[var(--border)]
                      flex flex-col
                      ${isActive ? 'flex-[6] min-h-[300px] md:min-h-0 cursor-default border-[var(--accent)]/30 shadow-[0_40px_100px_-20px_rgba(0,0,0,0.3)]' : isAnyActive ? 'h-[72px] md:h-auto md:flex-1 opacity-25 hover:opacity-100' : 'flex-1 min-h-[100px] md:min-h-0 hover:border-[var(--text-dim)]/50'}
                    `}
                    animate={{ 
                      flex: isActive ? 6 : (isAnyActive ? 0 : 2),
                      height: (isAnyActive && !isActive) ? '72px' : 'auto'
                    }}
                    transition={{ type: "spring", damping: 30, stiffness: 200, mass: 0.8 }}
                  >
                    {/* Background Number */}
                    <div className="absolute -top-4 -right-4 text-[120px] font-black text-[var(--text-main)] opacity-[0.02] pointer-events-none select-none">
                      0{step.id}
                    </div>

                    <div className="flex flex-col h-full">
                      <div className="flex justify-between items-start mb-6">
                        <div className="flex flex-col">
                           <span className="text-[9px] text-[var(--accent)] font-black tracking-[4px] uppercase mb-1">0{step.id}</span>
                           <motion.h3 
                             layout="position"
                             className={`font-semibold tracking-[-0.5px] md:tracking-[-1px] leading-[0.9] ${isActive ? 'text-[20px] md:text-[32px] lg:text-[48px]' : 'text-[16px] md:text-[24px] lg:text-[32px]'}`}
                           >
                             {step.title}
                           </motion.h3>
                        </div>
                        
                        {isActive && (
                          <button 
                            onClick={(e) => { e.stopPropagation(); setActiveProcess(null); }}
                            className="p-1.5 md:p-2 rounded-full hover:bg-[var(--btn-hover)] text-[var(--text-dim)] hover:text-[var(--text-main)] transition-colors"
                          >
                            <X className="w-4 h-4 md:w-5 h-5" />
                          </button>
                        )}
                      </div>

                      <AnimatePresence mode="wait">
                        {isActive ? (
                          <motion.div 
                            key="expanded"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="flex-1 min-h-0 flex flex-col lg:flex-row gap-6 overflow-hidden"
                          >
                            <div className="lg:w-1/4 shrink-0">
                              <p className="text-[11px] md:text-[12px] text-[var(--text-dim)] leading-relaxed font-normal">
                                {step.longDescription}
                              </p>
                            </div>
                            <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar space-y-1.5 max-h-[140px] md:max-h-none">
                              {step.details.map((detail, idx) => (
                                <div key={idx} className="flex gap-3 items-center p-2 rounded-xl bg-[var(--bg)]/40 border border-[var(--border)] group">
                                  <div className="w-1 h-1 rounded-full bg-[var(--accent)] shrink-0" />
                                  <p className="text-[11px] text-[var(--text-main)]/90 font-medium leading-tight">
                                    {detail}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </motion.div>
                        ) : (
                          <motion.div 
                            key="collapsed"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="mt-auto hidden md:block"
                          >
                             <p className="text-[12px] text-[var(--text-dim)] leading-snug font-normal max-w-[160px] line-clamp-2">
                               {step.description}
                             </p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>

          <div className="mt-auto">
            <div className="text-[clamp(2.5rem,10vh+2vw,6rem)] font-black leading-[0.85] tracking-[-5px] text-[var(--text-main)] uppercase select-none pointer-events-none opacity-90 pb-4">
              Knowledge<br className="hidden sm:block" /> Is Liquid.
            </div>
          </div>
        </div>
      ) : (
        // Project Dashboard (Detailed View Mode)
        <>
        <div ref={docScrollRef} onScroll={handleDocScroll} className="flex-1 overflow-y-auto bg-[var(--bg)] flex flex-col h-full relative">

            <div className="w-full max-w-[1400px] mx-auto px-6 md:px-10 py-10 hide-scrollbar flex flex-col items-center relative">
              <div className="w-full relative">
              {(() => {
                if (isLoadingDocuments) {
                  return (
                    <div className="w-full space-y-8 animate-pulse">
                      <div className="h-12 bg-[var(--btn-hover)] rounded-xl w-3/4"></div>
                      <div className="space-y-4">
                        <div className="h-4 bg-[var(--btn-hover)] rounded-md w-full"></div>
                        <div className="h-4 bg-[var(--btn-hover)] rounded-md w-full"></div>
                        <div className="h-4 bg-[var(--btn-hover)] rounded-md w-5/6"></div>
                      </div>
                      <div className="h-64 bg-[var(--btn-hover)] rounded-2xl w-full"></div>
                    </div>
                  );
                }

                if (foundSection) {
                  // Find the document that owns this section
                  const ownerDoc = documents.find(d =>
                    (d.translations?.[lang]?.documentation ?? d.documentation ?? [])
                      .some((s: any) => s.id === foundSection.id || foundSection.id?.startsWith(s.id))
                  );
                  const ownerDocSections: DocSection[] =
                    ownerDoc?.translations?.[lang]?.documentation ??
                    (ownerDoc?.processedLang === lang ? ownerDoc?.documentation : null) ??
                    [];

                  return (
                    <div className="w-full">
                      <RecursiveWiki
                        sections={ownerDocSections.length > 0 ? ownerDocSections : [foundSection]}
                        theme={theme}
                        editable
                        lang={lang}
                        onUpdate={(newSections) => {
                          if (ownerDoc) {
                            handleUpdateDocumentStructure(ownerDoc.id, newSections, lang);
                          }
                        }}
                      />
                    </div>
                  );
                }
                
                if (activeDoc) {
                  return (
                    <div className="w-full flex flex-col lg:flex-row justify-center items-start gap-12 relative px-4 md:px-10">
                       {/* Reading Progress Bar (Fixed at top of document area) */}
                       <div className="fixed top-0 left-0 w-full h-[2px] bg-transparent z-[100] pointer-events-none">
                          <div id="reading-progress" className="h-full bg-[var(--accent)] shadow-[0_0_15px_var(--accent)] transition-all duration-300" style={{ width: '0%' }}></div>
                       </div>

                       {/* Main Content Area */}
                       <div className="flex-1 max-w-4xl space-y-12 pb-32">
                          {/* Build UI Integrated Here */}
                          {!isCorrectLang && !isUploading && (
                             <div className="p-8 rounded-3xl bg-[var(--accent)]/[0.03] border border-[var(--accent)]/10 flex flex-col items-center text-center mb-10 animate-in fade-in slide-in-from-top-4 duration-500">
                                <h2 className="text-[24px] md:text-[32px] font-light text-center mb-3 tracking-[-1px] text-[var(--text-main)]">
                                  {lastProcessedAt 
                                    ? (lang === 'Vietnamese' ? 'Cập Nhật Phiên Bản' : 'Update Version')
                                    : (lang === 'Vietnamese' ? 'Phiên Bản Chưa Cập Nhật' : 'Version Pending')}
                                </h2>
                                <p className="text-[12px] text-[var(--text-dim)] text-center mb-6 font-normal max-w-md leading-relaxed">
                                  {lastProcessedAt
                                    ? (lang === 'Vietnamese' 
                                        ? 'Tài liệu đã được chỉnh sửa. Vui lòng xây dựng lại để cập nhật tri thức mới nhất.' 
                                        : 'Document has been edited. Please rebuild to update the knowledge map.')
                                    : (lang === 'Vietnamese' 
                                        ? 'Tài liệu này chưa có bản phân tích Tiếng Việt. Vui lòng tiến hành xây dựng để hệ thống cập nhật.'
                                        : 'This document has not been processed in English yet. Please build the knowledge map to translate.')}
                                </p>
                                <button 
                                  onClick={() => processPendingDocs()}
                                  disabled={isProcessing}
                                  className="h-9 px-8 bg-[var(--accent)] text-[var(--bg)] rounded-full text-[10px] font-bold uppercase tracking-widest transition-all flex items-center justify-center gap-2 shadow-[0_0_20px_var(--accent-glow-primary)] hover:opacity-90 active:scale-95 disabled:opacity-50"
                                >
                                  {isProcessing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Rocket className="w-3.5 h-3.5" />}
                                  <span>{isProcessing ? (lang === "Vietnamese" ? "ĐANG XỬ LÝ..." : "PROCESSING...") : (lang === "Vietnamese" ? (lastProcessedAt ? "CẬP NHẬT TRÍ THỨC" : "Xây Dựng Phiên Bản VN") : (lastProcessedAt ? "UPDATE KNOWLEDGE" : "Build Knowledge Map"))}</span>
                                </button>
                             </div>
                          )}
                          <div className="flex flex-col gap-6 border-b border-[var(--border)] pb-10 mb-10">
                            <div className="flex items-center justify-between">
                               <div className="flex items-center gap-2 text-[var(--accent)]">
                                 <FileText className="w-4 h-4" />
                                 <span className="text-[10px] uppercase font-bold tracking-[3px]">
                                    {lang === 'Vietnamese' ? 'Văn bản gốc' : 'Source Reader'}
                                 </span>
                               </div>
                               <div className="flex items-center gap-4 text-[10px] text-[var(--text-dim)] font-bold uppercase tracking-widest">
                                 <button 
                                   onClick={() => setIsEditing(!isEditing)}
                                   className={`flex items-center gap-1.5 px-3 py-1 rounded-full transition-all ${isEditing ? 'bg-[var(--accent)] text-[var(--bg)]' : 'bg-[var(--btn-hover)] hover:bg-[var(--btn-active)]'}`}
                                 >
                                    <Sparkles className="w-3 h-3" />
                                    <span>{isEditing ? (lang === 'Vietnamese' ? 'Xong' : 'Done') : (lang === 'Vietnamese' ? 'Chỉnh sửa' : 'Edit')}</span>
                                 </button>

                                 {isEditing && (
                                   <button 
                                     onClick={handleSave}
                                     className="flex items-center gap-1.5 bg-[var(--accent)]/10 text-[var(--accent)] px-3 py-1 rounded-full hover:bg-[var(--accent)]/20 transition-all"
                                   >
                                      <CheckCircle2 className="w-3 h-3" />
                                      <span>{lang === 'Vietnamese' ? 'Lưu' : 'Save'}</span>
                                   </button>
                                 )}
                                 <div className="flex items-center gap-1.5 bg-[var(--btn-hover)] px-2.5 py-1 rounded-full">
                                    <Clock className="w-3 h-3" />
                                    <span>{readingTime} {lang === 'Vietnamese' ? 'phút đọc' : 'min read'}</span>
                                 </div>
                               </div>
                            </div>
                            
                            <h1 className="text-[40px] md:text-[56px] font-black tracking-[-1px] text-[var(--text-main)] leading-[1.1]">
                              {activeDoc.name}
                            </h1>
                            <p className="text-[14px] text-[var(--text-dim)] font-medium leading-relaxed max-w-2xl">
                               {activeDoc.summary}
                            </p>
                          </div>
                          
                          {activeDoc && !isCorrectLang && activeDoc.summary === "Xử lý hoàn tất." && (
                            <div className="mb-10 p-5 rounded-2xl bg-[var(--accent-bg-subtle)] border border-[var(--accent)]/20 flex flex-col gap-2">
                               <p className="text-[13px] text-[var(--accent)] font-semibold flex items-center gap-2">
                                 <Hash className="w-4 h-4" />
                                 {lang === 'Vietnamese' ? 'Chưa có bản tiếng Việt' : 'English version missing'}
                               </p>
                               <p className="text-[12px] text-[var(--text-dim)] leading-relaxed">
                                 {lang === 'Vietnamese' 
                                   ? 'Tài liệu này hiện mới chỉ được xử lý bằng ngôn ngữ khác. Nhấn "Build Knowledge Map" ở thanh bên để dịch và tạo mục lục tiếng Việt.' 
                                   : 'This document has not been processed in English yet. Click "Build Knowledge Map" in the sidebar to translate and generate the English structural map.'}
                               </p>
                            </div>
                          )}
                          
                          {isEditing ? (
                            <textarea
                              value={editedContent}
                              onChange={(e) => setEditedContent(e.target.value)}
                              className="w-full min-h-[60vh] bg-transparent border border-[var(--border)] rounded-2xl p-6 font-mono text-sm focus:outline-none focus:border-[var(--accent)] transition-colors resize-none hide-scrollbar text-[var(--text-main)]"
                              placeholder={lang === 'Vietnamese' ? 'Nhập nội dung Markdown tại đây...' : 'Enter Markdown content here...'}
                            />
                          ) : contentToRender ? (
                            <div 
                              className={`prose ${theme === 'dark' ? 'prose-invert' : ''} max-w-none document-view-content clear-text-content font-sans text-[17px] leading-[1.8] text-[var(--text-main)]/90`}
                              onScroll={(e) => {
                                const el = e.currentTarget;
                                const progress = (el.scrollTop / (el.scrollHeight - el.clientHeight)) * 100;
                                const bar = document.getElementById('reading-progress');
                                if (bar) bar.style.width = `${progress}%`;
                              }}
                            >
                               <ReactMarkdown 
                                 remarkPlugins={[remarkGfm]}
                                 components={{
                                   h1: (props) => <Heading level={1} {...props} />,
                                   h2: (props) => <Heading level={2} {...props} />,
                                   h3: (props) => <Heading level={3} {...props} />,
                                   h4: (props) => <Heading level={4} {...props} />,
                                   h5: (props) => <Heading level={5} {...props} />,
                                   h6: (props) => <Heading level={6} {...props} />,
                                 }}
                               >
                                  {contentToRender}
                                </ReactMarkdown>
                            </div>
                          ) : (
                            <div className="py-20 text-center text-[var(--text-dim)] border border-dashed border-[var(--border)] rounded-3xl bg-[var(--surface)]/30 backdrop-blur-sm">
                              <p className="text-[13px] font-medium tracking-wide">No structured content available.</p>
                            </div>
                          )}
                           {/* Integrated Chat Trigger Bar (Sticky at Viewport Bottom) */}
                           {/* Integrated Chat Trigger Bar (Sticky at Viewport Bottom) */}
                           {!isChatOpen && isCorrectLang && !isEditing && ( 
                              <div className={`sticky bottom-10 w-full flex justify-center z-20 animate-in slide-in-from-bottom-8 duration-700 sm:duration-1000 pointer-events-none transition-all duration-500 ${isDocAtBottom ? "opacity-0 translate-y-4 pointer-events-none" : "opacity-100 translate-y-0"}`}> 
                                 <div 
                                   onClick={() => setIsChatOpen(true)} 
                                   className="w-full max-w-lg bg-[var(--surface)]/20 backdrop-blur-3xl rounded-2xl p-4 flex items-center gap-4 cursor-text hover:bg-[var(--surface)]/40 transition-all group pointer-events-auto border border-[var(--border)] shadow-[0_32px_64px_-16px_rgba(0,0,0,0.3)]" 
                                 > 
                                    <div className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--accent)] font-bold bg-[var(--accent)]/10"> 
                                       <ArrowRight className="w-4 h-4 -rotate-90" /> 
                                    </div> 
                                    <span className="text-[var(--text-dim)] text-sm group-hover:text-[var(--text-main)] transition-colors font-medium">Ask AI about this document...</span> 
                                 </div> 
                              </div> 
                           )}
                        </div>

                       {/* Sidebar Navigation (ToC) */}
                       {toc.length > 0 && !isChatOpen && (
                          <div className="hidden xl:block w-64 shrink-0 sticky top-20">
                             <div className=" space-y-8 max-h-[calc(100vh-200px)] overflow-y-auto hide-scrollbar pb-10 pr-2">
                                <div className="space-y-4">
                                   <div className="flex items-center gap-2 text-[var(--text-dim)]">
                                      <Hash className="w-3 h-3" />
                                      <span className="text-[9px] uppercase font-black tracking-[3px]">Contents</span>
                                   </div>
                                   <nav className="flex flex-col gap-1 border-l border-[var(--border)] ml-1.5">
                                      {toc.map((item, idx) => (
                                         <a 
                                           key={idx}
                                           href={`#${item.id}`}
                                           className={`text-[11px] py-2 px-4 transition-all hover:text-[var(--accent)] border-l-2 border-transparent -ml-[2px] hover:border-[var(--accent)] truncate ${item.level === 1 ? 'font-bold' : item.level === 2 ? 'pl-6 opacity-70' : 'pl-8 opacity-50'}`}
                                         >
                                           {item.text}
                                         </a>
                                      ))}
                                   </nav>
                                </div>
                             </div>
                          </div>
                       )}
                    </div>
                  );
                }

                return (
                  <div className="flex flex-col items-center py-32">
                    <h1 className="text-4xl sm:text-5xl lg:text-7xl font-black tracking-[-2px] sm:tracking-[-3px] leading-[0.9] mb-8 uppercase text-[var(--text-main)] transition-all">
                      {currentProject.name}
                    </h1>
                    <div className="h-[1px] w-20 bg-[var(--border)] mb-8"></div>
                    <p className="text-[var(--text-dim)] text-[13px] max-w-sm text-center font-normal leading-relaxed">
                      Select a section from the side navigation to start browsing your documentation, or drag files to the sidebar to add sources.
                    </p>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>

        
        {/* Contextual Action Bar */}
        <div className="h-10 border-t border-[var(--border)] bg-[var(--bg)] flex justify-between items-center px-6 lg:px-12 shrink-0">
           <div className="flex items-center gap-6">
              <span className="text-[9px] uppercase tracking-[2px] text-[var(--text-dim)] font-bold">Workspace: {currentProject.slug}</span>
           </div>
           <div className="flex items-center gap-4">
              <span className="text-[9px] uppercase tracking-[2px] text-[var(--text-dim)] font-bold">{currentProject.isDeployed ? 'SYSTEM_LIVE' : 'ENVIRONMENT_STAGING'}</span>
              <div className={`w-1.5 h-1.5 rounded-full ${currentProject.isDeployed ? 'bg-[var(--text-main)]' : 'bg-orange-500'}`}></div>
           </div>
        </div>
        </>
      )}
      <style>{`
        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: var(--border); border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: var(--text-dim); }
        .prose pre { background: var(--surface) !important; border: 1px solid var(--border) !important; }
        .prose code { color: var(--accent) !important; font-weight: 500 !important; }
      `}</style>
    </main>
  );
};
