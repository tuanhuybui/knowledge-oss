import React, { useState, useEffect, useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';

interface ChatInputProps {
  placeholder?: string;
}

export const ChatInput: React.FC<ChatInputProps> = ({ placeholder }) => {
  const { isChatting, handleChat, currentProject, isPublicMode, publicProject, lang, scrollToBottom } = useWorkspace();
  const [localInput, setLocalInput] = useState('');
  const [bottomOffset, setBottomOffset] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize textarea logic (no scroll side-effect)
  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    textarea.style.height = 'auto';
    const newHeight = Math.min(textarea.scrollHeight, window.innerHeight * 0.5);
    textarea.style.height = `${newHeight}px`;
  }, [localInput]);

  // Adjust layout offset for mobile soft-keyboard
  useEffect(() => {
    if (!window.visualViewport) return;

    const handleVisualViewportChange = () => {
      if (!window.visualViewport) return;
      const isMobile = window.innerWidth < 768;
      
      // On mobile, the browser handles the keyboard by resizing the viewport.
      // Adding manual offset often causes it to float too high.
      if (isMobile) {
        setBottomOffset(0);
        return;
      }

      const offset = window.innerHeight - window.visualViewport.height;
      setBottomOffset(Math.max(0, offset));
    };

    window.visualViewport.addEventListener('resize', handleVisualViewportChange);
    window.visualViewport.addEventListener('scroll', handleVisualViewportChange);

    return () => {
      window.visualViewport?.removeEventListener('resize', handleVisualViewportChange);
      window.visualViewport?.removeEventListener('scroll', handleVisualViewportChange);
    };
  }, []);

  const defaultPlaceholder = lang === 'English' ? "Ask anything..." : "Hỏi bất cứ điều gì...";
  const displayPlaceholder = placeholder || defaultPlaceholder;

  const activeProj = isPublicMode ? publicProject : currentProject;
  const isDisabled = !activeProj;

  const submit = () => {
    if (!localInput.trim() || isChatting || isDisabled) return;
    handleChat(localInput, lang);
    setLocalInput('');
    if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
    }
    // Scroll to bottom immediately after user sends message
    setTimeout(scrollToBottom, 100);
  };

  return (
    <div 
      className="absolute bottom-0 left-0 right-0 z-50 pointer-events-none transition-[bottom] duration-200 ease-out [transform:translateZ(0)]"
      style={{ bottom: `${bottomOffset}px` }}
    >
      <div className="bg-[var(--chat-input-bg)] rounded-2xl mx-6 md:mx-8 mb-2 md:mb-6 p-3 flex items-end gap-4 border border-[var(--border-strong)] hover:brightness-110 transition-all group backdrop-blur-3xl pointer-events-auto">
         <textarea
           ref={textareaRef}
           rows={1}
           value={localInput}
           onChange={(e) => setLocalInput(e.target.value)}
           onKeyDown={(e) => {
             // On mobile, Enter should create a newline, not send.
             const isMobile = window.innerWidth < 768;
             if (e.key === 'Enter' && !isMobile && !e.shiftKey && !e.nativeEvent.isComposing) {
               e.preventDefault();
               submit();
             }
           }}
           placeholder={displayPlaceholder}
           disabled={isDisabled}
           className="w-full bg-transparent outline-none text-[16px] md:text-[13px] text-[var(--text-main)] placeholder:text-[var(--text-dim)]/50 font-normal disabled:opacity-50 py-2 resize-none max-h-[50vh] overflow-y-auto hide-scrollbar"
         />
         <button 
           onClick={submit}
           disabled={!localInput.trim() || isChatting || isDisabled}
           className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all shrink-0 cursor-pointer hover:scale-105 active:scale-95 mb-0.5 ${localInput.trim() ? 'bg-[var(--accent)] text-[var(--bg)] shadow-lg' : 'bg-[var(--border)]/30 text-[var(--text-dim)] opacity-50 cursor-not-allowed'}`}
         >
            <ArrowRight className={`w-4 h-4 transition-transform duration-300 ${localInput.trim() ? '-rotate-90' : ''}`} />
         </button>
      </div>
    </div>
  );
};
