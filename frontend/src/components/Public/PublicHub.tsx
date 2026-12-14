import React from 'react';
import { Settings, Sun, Moon, ArrowRight, X, Plus, Clock, Trash2, Loader2, ArrowDown } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useWorkspace } from '../../context/WorkspaceContext';
import { RecursiveNav } from '../RecursiveNav';
import { RecursiveWiki } from '../RecursiveWiki';
import { getSectionId, formatImageUrlsToMarkdown } from '../../utils/helpers';
import { ThemeToggle } from '../Navigation/ThemeToggle';
import { ChatInput } from '../Chat/ChatInput';

export const PublicHub: React.FC = () => {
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
    messages,
    messagesEndRef,
    publicProject,
    scrollToBottom,
    scrollToSection,
    setActiveSectionId,
    setInput,
    setIsPublicChatOpen,
    setIsPublicMode,
    setShowApiKeySettings,
    setShowHistory,
    setShowScrollButton,
    setTheme,
    showHistory,
    showScrollButton,
    startResizingChat,
    theme,
    isLoadingDocuments,
  } = useWorkspace();

  if (!publicProject) return null;

  return (
    <div className="fixed inset-0 bg-[var(--bg)] z-[100] flex flex-col h-screen overflow-hidden">
       <header className="shrink-0 h-11 px-8 border-b border-[var(--border)] bg-[var(--bg)] flex justify-between items-center z-50 transition-all">
          <div className="flex items-center gap-10 h-full">
             <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-[var(--accent)] rounded-[2px] rotate-45"></div>
                <span className="text-[12px] font-black tracking-tight uppercase">{publicProject.name} HUB.</span>
             </div>
          </div>
          
          <div className="flex items-center gap-8 h-full">
             <div className="flex items-center gap-6 text-[10px] uppercase tracking-widest text-[var(--text-dim)] h-full font-bold">
                <div className="flex items-center gap-3 h-full">
                   <button onClick={() => useWorkspace().setLang('Vietnamese')} className={`hover:text-[var(--text-main)] transition-colors ${lang === 'Vietnamese' ? 'text-[var(--text-main)]' : ''}`}>VN</button>
                   <span className="opacity-20">/</span>
                   <button onClick={() => useWorkspace().setLang('English')} className={`hover:text-[var(--text-main)] transition-colors ${lang === 'English' ? 'text-[var(--text-main)]' : ''}`}>EN</button>
                </div>
                
                <div className="flex items-center h-full">
                   <span className="bg-[var(--accent)] text-[var(--bg)] px-3 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest">LIVE</span>
                </div>

                <button 
                  onClick={() => setIsPublicMode(false)}
                  className="hover:text-red-500 transition-colors"
                >
                  CLOSE HUB
                </button>
             </div>
             
             <ThemeToggle />
          </div>
       </header>

       <div className="flex-1 flex overflow-hidden">
          {/* Left Sidebar: Topic Navigation */}
          <aside className="w-72 border-r border-[var(--border)] bg-[var(--surface)] flex flex-col overflow-hidden hidden lg:flex">
             <div className="flex-1 overflow-y-auto px-4 pt-10 pb-10 hide-scrollbar">
                <RecursiveNav 
                  sections={allSections} 
                  activeId={activeSectionId} 
                  onSelect={(id) => setActiveSectionId(id)} 
                />
             </div>
          </aside>

          {/* Central Content */}
          <main className="flex-1 overflow-y-auto p-12 md:p-20 scroll-smooth relative bg-[var(--bg)]">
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
                  <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                     <RecursiveWiki sections={[findSectionById(allSections, activeSectionId)!]} />
                     <div className="mt-20 pt-10 border-t border-[var(--border)] flex justify-between items-center text-[11px] text-[var(--text-dim)] uppercase tracking-widest">
                        <span>Copyright © {new Date().getFullYear()} {publicProject.name}</span>
                                                 <a href="/" target="_blank" rel="noreferrer" className="hover:text-[var(--accent)] transition-colors">
                           Power by Knowledge
                         </a>
                     </div>
                  </div>
                ) : (
                  <div className="text-center py-24 animate-in fade-in duration-700">
                     <div className="w-24 h-24 bg-[var(--accent)] text-[var(--bg)] rounded-3xl flex items-center justify-center font-black text-4xl mx-auto mb-10 tracking-tighter">
                         {publicProject.name.slice(0,2).toUpperCase()}
                     </div>
                     <h1 className="text-[64px] font-black tracking-[-4px] leading-tight mb-8 uppercase text-[var(--text-main)]">
                        {publicProject.name}
                     </h1>
                     <div className="h-[2px] w-24 bg-[var(--accent)] mx-auto mb-10 opacity-30"></div>
                     <p className="text-[var(--text-main)] text-[16px] max-w-lg mx-auto leading-relaxed font-medium">
                        Chọn một đề mục từ danh sách bên trái để khám phá hệ thống tri thức pháp luật.
                     </p>
                  </div>
                )}
             </div>

             {/* Floating Chat Input in Center */}
             {!isPublicChatOpen && (
               <div className="fixed bottom-10 left-1/2 -translate-x-1/2 w-full max-w-xl px-6 pointer-events-none">
                  <div 
                    onClick={() => setIsPublicChatOpen(true)}
                    className="bg-[var(--btn-hover)] rounded-2xl p-4 flex items-center gap-4 cursor-text hover:bg-[var(--btn-active)] transition-all group pointer-events-auto"
                  >
                     <div className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--accent)] font-bold">
                        <ArrowRight className="w-4 h-4 -rotate-90" />
                     </div>
                     <span className="text-[var(--text-dim)] text-sm group-hover:text-[var(--text-main)]">Ask AI about this project...</span>
                  </div>
               </div>
             )}
          </main>

          {/* Right Sidebar: Chat or Details */}
          <aside 
            className={`border-l border-[var(--border)] bg-[var(--surface)] flex flex-col relative ${isResizing ? '' : 'transition-all duration-300'} ${isPublicChatOpen ? 'translate-x-0' : 'hidden md:flex'}`}
            style={{ width: `${chatWidth}px` }}
          >
              {/* Resize Handle */}
              <div 
                onMouseDown={startResizingChat}
                className="absolute left-0 top-0 bottom-0 w-1 bg-transparent hover:bg-[var(--accent)]/30 cursor-col-resize z-50 transition-colors"
              />
             {isPublicChatOpen ? (
               <div className="flex flex-col h-full overflow-hidden">
                  {/* Chat Header */}
                  <div className="p-3.5 border-b border-[var(--border)] flex justify-between items-center bg-[var(--bg)]/50 relative z-20">
                     <div className="flex items-center gap-1.5 pl-1">
                        <div className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] animate-pulse shadow-[0_0_8px_var(--accent-glow-strong)]"></div>
                        <span className="font-bold text-[9px] uppercase tracking-[2px] text-[var(--accent)]">AI Agent Online</span>
                     </div>
                     <div className="flex items-center gap-1">
                        <button 
                          onClick={() => {
                            useWorkspace().setCurrentSessionId(null);
                            const projName = publicProject?.name || 'this project';
                            const welcomeMsg = lang === 'English'
                              ? `Hello, I am your AI assistant, I can help you with questions about ${projName}`
                              : `Chào bạn, tôi là trợ lý AI của bạn, tôi có thể hỗ trợ bạn các câu hỏi về ${projName}`;
                            useWorkspace().setMessages([{ role: 'model', text: welcomeMsg }]);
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
                        <button onClick={() => setIsPublicChatOpen(false)} className="text-[var(--text-dim)] hover:text-[var(--text-main)] transition-colors p-1 ml-1">
                           <X className="w-3.5 h-3.5" />
                        </button>
                     </div>
                  </div>

                  {/* Chat Content (History or Stream) */}
                  {showHistory ? (
                    <div className="flex-1 overflow-y-auto hide-scrollbar bg-[var(--surface)] z-10 flex flex-col p-4 animate-in slide-in-from-right-4 duration-300">
                       <h3 className="text-[10px] uppercase font-black tracking-widest text-[var(--text-dim)] mb-4">Lịch sử trò chuyện</h3>
                       {chatSessions.length === 0 ? (
                         <div className="text-center py-10 text-[var(--text-dim)] text-[11px]">Chưa có lịch sử hội thoại.</div>
                       ) : (
                         <div className="flex flex-col gap-2">
                           {chatSessions.map(session => (
                             <div key={session.id} className={`group flex items-center justify-between p-3 rounded-xl cursor-pointer border transition-all ${currentSessionId === session.id ? 'bg-[var(--btn-active)] border-[var(--border)]' : 'bg-[var(--btn-hover)] border-transparent hover:border-[var(--border)]'}`} onClick={() => loadSession(session)}>
                               <div className="flex flex-col overflow-hidden">
                                 <span className="text-[13px] font-bold text-[var(--text-main)] truncate">{session.title || 'Untitled Session'}</span>
                                 <span className="text-[10px] text-[var(--text-dim)] mt-0.5">{new Date(session.created_at).toLocaleString()}</span>
                               </div>
                               <button 
                                 onClick={(e) => { e.stopPropagation(); deleteSession(session.id); }} 
                                 className={`p-1.5 rounded-md transition-all shrink-0 flex items-center gap-1 ${
                                   deleteSessionId === session.id 
                                   ? 'bg-red-500 text-[var(--bg)] px-2 opacity-100' 
                                   : 'opacity-0 group-hover:opacity-100 hover:bg-red-500/10 hover:text-red-500 text-[var(--text-dim)]'
                                 }`}
                               >
                                 {deleteSessionId === session.id ? (
                                   <span className="text-[10px] font-black tracking-tighter uppercase whitespace-nowrap">Confirm</span>
                                 ) : (
                                   <Trash2 className="w-3.5 h-3.5" />
                                 )}
                               </button>
                             </div>
                           ))}
                         </div>
                       )}
                    </div>
                  ) : (
                    <div className="flex-1 flex flex-col min-h-0 relative">
                        <div 
                          ref={chatContainerRef}
                          onScroll={handleScroll}
                          className="flex-1 overflow-y-auto p-5 hide-scrollbar absolute inset-0"
                        >
                           {messages.map((msg, i) => (
                             <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} mb-8 animate-in fade-in slide-in-from-bottom-2 duration-300`}>
                                <div className={`text-[13px] leading-[1.8] font-normal ${
                                  msg.role === 'user' 
                                    ? 'max-w-[80%] bg-[var(--btn-hover)] px-4 py-3 rounded-2xl text-[var(--text-main)] border border-[var(--border)]/30' 
                                    : `w-full text-[var(--text-main)] prose prose-sm ${theme === 'dark' ? 'prose-invert' : ''} max-w-none`
                                }`}>
                                   {(msg.role === 'model' || msg.role === 'assistant') ? (
                                      msg.text ? (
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
                                         <div className="flex items-center gap-2 py-1">
                                            <div className="flex gap-1">
                                               <div className="w-1 h-1 rounded-full bg-[var(--accent)] animate-bounce [animation-delay:-0.3s]"></div>
                                               <div className="w-1 h-1 rounded-full bg-[var(--accent)] animate-bounce [animation-delay:-0.15s]"></div>
                                               <div className="w-1 h-1 rounded-full bg-[var(--accent)] animate-bounce"></div>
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
                            className="absolute bottom-4 left-1/2 -translate-x-1/2 p-2 bg-[var(--accent)] text-[var(--bg)] rounded-full shadow-lg hover:scale-110 transition-all z-20 flex items-center justify-center animate-in fade-in slide-in-from-bottom-2"
                            title="Scroll to bottom"
                          >
                             <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        )}
                    </div>
                  )}

                  {/* Input Area */}
                  <ChatInput placeholder={lang === 'English' ? "Ask AI anything..." : "Hỏi AI bất cứ điều gì..."} />
               </div>
             ) : (
               <div className="flex-1 flex flex-col overflow-hidden">
                  <div className="p-4 border-b border-[var(--border)] bg-[var(--btn-hover)]">
                     <span className="text-[9px] tracking-[3px] uppercase text-[var(--text-dim)] font-black block">In Page Topics</span>
                  </div>
                  <div className="flex-1 overflow-y-auto p-5 hide-scrollbar space-y-4">
                     {activeSectionId && findSectionById(allSections, activeSectionId) ? (
                       <div className="space-y-4">
                          <p className="text-[12px] text-[var(--text-dim)] leading-relaxed italic">Hiển thị các tiểu mục trong trang hiện tại:</p>
                          {findSectionById(allSections, activeSectionId)?.subsections?.map((sub: any, i: number) => (
                             <button 
                                key={i}
                                onClick={() => {
                                   const subId = getSectionId(sub, activeSectionId);
                                   scrollToSection(subId);
                                }}
                                className="w-full text-left text-[12px] text-[var(--text-dim)] hover:text-[var(--accent)] transition-all flex items-start gap-2 group"
                             >
                                <div className="w-1 h-1 rounded-full bg-[var(--border)] mt-1.5 shrink-0 group-hover:bg-[var(--accent)]" />
                                <span>{sub.title}</span>
                             </button>
                          ))}
                          {!findSectionById(allSections, activeSectionId)?.subsections && (
                             <p className="text-[11px] text-[var(--text-dim)] opacity-50">Không có tiểu mục nào cho phần này.</p>
                          )}
                       </div>
                     ) : (
                       <p className="text-[12px] text-[var(--text-dim)]">Vui lòng chọn một mục để xem tiểu mục.</p>
                     )}
                  </div>
               </div>
             )}
          </aside>
       </div>
    </div>
  );
};
