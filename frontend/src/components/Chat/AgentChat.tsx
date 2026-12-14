import React from 'react';
import { Plus, Clock, Trash2, ArrowDown, ArrowRight, Loader2, Upload, X } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useWorkspace } from '../../context/WorkspaceContext';
import { ChatInput } from './ChatInput';
import { SectionNavigator } from '../Navigation/SectionNavigator';
import { formatImageUrlsToMarkdown } from '../../utils/helpers';

export const AgentChat: React.FC = () => {
  const {
    chatWidth,
    isDragging,
    isResizing,
    theme,
    currentProject,
    messages,
    setMessages,
    input,
    setInput,
    isChatting,
    handleChat,
    showHistory,
    setShowHistory,
    chatSessions,
    currentSessionId,
    setCurrentSessionId,
    loadSession,
    deleteSession,
    deleteSessionId,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    startResizingChat,
    chatContainerRef,
    messagesEndRef,
    handleScroll,
    showScrollButton,
    scrollToBottom,
    activeSectionId,
    findSectionById,
    allSections,
    isChatOpen,
    setIsChatOpen,
    lang
  } = useWorkspace();

  return (
    <aside 
      className={`agent-chat-panel bg-[var(--surface)] border-l border-[var(--border)] flex flex-col h-full overflow-hidden 
        fixed lg:relative inset-0 lg:inset-y-0 lg:right-0 w-full transition-all duration-300
        z-[100] lg:z-40
        ${isChatOpen ? 'translate-x-0 opacity-100' : 'translate-x-full lg:translate-x-full opacity-0 pointer-events-none'}
        ${isDragging ? 'ring-2 ring-inset ring-[var(--accent)]' : ''} ${isChatOpen ? 'lg:flex' : 'lg:hidden'}`}
      style={{ width: 'var(--chat-width)' } as any}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div 
        onMouseDown={startResizingChat}
        className="absolute left-0 top-0 bottom-0 w-1 bg-transparent hover:bg-[var(--accent)]/30 cursor-col-resize z-50 transition-colors hidden lg:block"
      ></div>

      {isDragging && (
        <div className="absolute inset-0 z-50 bg-[var(--accent)]/10 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center pointer-events-none">
          <div className="w-16 h-16 bg-[var(--accent)] text-[var(--bg)] rounded-full flex items-center justify-center mb-4 shadow-2xl animate-bounce">
            <Upload className="w-8 h-8" />
          </div>
          <p className="text-[var(--accent)] font-bold text-lg uppercase tracking-tighter">
            {lang === 'English' ? 'Drop files here to add context' : 'Thả file vào đây để thêm vào tri thức'}
          </p>
          <p className="text-[var(--text-dim)] text-xs mt-2 uppercase tracking-widest font-bold">
            {lang === 'English' ? 'Supports PDF, DOCX' : 'Hỗ trợ PDF, DOCX'}
          </p>
        </div>
      )}

      {/* Chat Header */}
      <div className="p-3.5 border-b border-[var(--border)] flex justify-between items-center bg-[var(--bg)]/50 backdrop-blur-md relative z-20">
         <div className="flex items-center gap-1.5 pl-1">
            <div className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] animate-pulse shadow-[0_0_8px_var(--accent-glow-strong)]"></div>
            <span className="font-bold text-[9px] uppercase tracking-[2px] text-[var(--accent)]">
              {lang === 'English' ? 'AI Agent Online' : 'AI Agent trực tuyến'}
            </span>
         </div>
         <div className="flex items-center gap-1">
            <button 
              onClick={() => {
                setCurrentSessionId(null);
                setMessages([{ 
                  role: 'model', 
                  text: lang === 'English' ? 'New session started. How can I help you?' : 'Phiên mới bắt đầu. Bạn cần tôi giúp gì?' 
                }]);
                setShowHistory(false);
              }} 
              className="p-1.5 hover:bg-[var(--btn-hover)] rounded-md text-[var(--text-dim)] hover:text-[var(--text-main)] transition-colors"
              title="New Chat"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button 
              onClick={() => setShowHistory(!showHistory)} 
              className={`p-1.5 rounded-md transition-colors ${showHistory ? 'bg-[var(--accent)] text-[var(--bg)]' : 'hover:bg-[var(--btn-hover)] text-[var(--text-dim)] hover:text-[var(--text-main)]'}`}
              title="Chat History"
            >
              <Clock className="w-3.5 h-3.5" />
            </button>
            <button 
              onClick={() => setIsChatOpen(false)}
              className="p-1.5 hover:bg-[var(--btn-hover)] rounded-md text-[var(--text-dim)] hover:text-[var(--text-main)] transition-colors ml-1"
              title="Close Chat"
            >
              <X className="w-3.5 h-3.5" />
            </button>
         </div>
      </div>

      {isChatOpen ? (
        <div className="flex-1 flex flex-col min-h-0 relative">
          {/* History Dropdown Overlay */}
          {showHistory && (
            <>
              {/* Invisible Backdrop to close history on outside click */}
              <div 
                 className="fixed inset-0 z-40" 
                 onClick={() => setShowHistory(false)} 
              />
              <div className="absolute top-2 right-4 w-64 max-h-[60vh] overflow-y-auto hide-scrollbar z-50 animate-in fade-in slide-in-from-top-2 duration-200">
              <div className="space-y-2">
                {chatSessions.length === 0 ? (
                  <div className="bg-[var(--surface)]/95 backdrop-blur-xl border border-[var(--border)]/50 shadow-xl rounded-2xl py-4 px-6 text-center">
                     <span className="text-[10px] text-[var(--text-dim)] font-black uppercase tracking-widest">No History Yet</span>
                  </div>
                ) : chatSessions.map(session => (
                   <div 
                     key={session.id} 
                     onClick={() => loadSession(session)}
                     className={`group flex items-center justify-between py-2.5 px-4 rounded-2xl cursor-pointer transition-all duration-300 shadow-xl border ${currentSessionId === session.id ? 'bg-[var(--accent)] text-[var(--bg)] border-[var(--accent)]' : 'bg-[var(--surface)]/95 backdrop-blur-xl border-[var(--border)]/50 text-[var(--text-dim)] hover:text-[var(--text-main)] hover:border-[var(--border)] hover:bg-[var(--btn-hover)]'}`}
                   >
                     <div className="flex flex-col flex-1 truncate pr-3">
                       <span className={`text-[11px] tracking-tight truncate ${currentSessionId === session.id ? 'font-bold' : 'font-medium'}`}>
                         {session.title || (lang === 'English' ? 'untitled session' : 'phiên chưa đặt tên')}
                       </span>
                       <span className="text-[9px] font-black uppercase tracking-widest opacity-40 tabular-nums mt-0.5">
                         {new Date(session.created_at).toLocaleDateString()}
                       </span>
                     </div>
                     <button 
                       onClick={(e) => { e.stopPropagation(); deleteSession(session.id); }}
                       className={`px-2 py-1 rounded-md text-[9px] font-black uppercase tracking-tighter transition-all ${deleteSessionId === session.id ? 'bg-red-500 text-white shadow-[0_0_10px_rgba(239,68,68,0.5)]' : 'text-red-500/50 hover:text-red-500 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 hover:bg-red-500/10'}`}
                     >
                       {deleteSessionId === session.id ? 'CONFIRM' : <Trash2 className="w-3.5 h-3.5" />}
                     </button>
                   </div>
                ))}
              </div>
            </div>
            </>
          )}

          <div className="flex-1 relative min-h-0">
              <div 
                ref={chatContainerRef as React.RefObject<HTMLDivElement>}
                onScroll={handleScroll}
                className={`flex-1 px-8 pt-4 ${isChatting ? 'pb-[60vh]' : 'pb-28'} flex flex-col gap-6 overflow-y-auto hide-scrollbar absolute inset-0`}
              >
                {messages.map((msg, index) => (
                  <div key={index} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} mb-8 animate-in fade-in slide-in-from-bottom-2 duration-300`}>
                    <div
                      className={`text-[13px] leading-[1.8] font-normal ${
                        msg.role === 'user'
                          ? 'max-w-[85%] bg-[var(--btn-hover)] px-4 py-3 rounded-2xl border border-[var(--border)]/30 text-[var(--text-main)]'
                          : `w-full text-[var(--text-main)] prose prose-sm ${theme === 'dark' ? 'prose-invert' : ''} max-w-none`
                      }`}
                    >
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
                <div ref={messagesEndRef as React.RefObject<HTMLDivElement>}></div>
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

              {/* Floating Chat Input */}
              <ChatInput placeholder="Ask anything..." />
          </div>
        </div>
      ) : (
        <SectionNavigator 
          sections={activeSectionId && findSectionById(allSections, activeSectionId) 
            ? [findSectionById(allSections, activeSectionId)] 
            : allSections
          } 
          activeId={activeSectionId}
        />
      )}
    </aside>
  );
};
