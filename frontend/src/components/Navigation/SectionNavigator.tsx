import React from 'react';
import { List, ChevronRight } from 'lucide-react';
import { getSectionId } from '../../utils/helpers';
import { useWorkspace } from '../../context/WorkspaceContext';

interface SectionNavigatorProps {
  sections: any[];
  activeId: string | null;
  level?: number;
  parentId?: string | null;
}

export const SectionNavigator: React.FC<SectionNavigatorProps> = ({ sections, activeId, level = 0, parentId = null }) => {
  const { lang } = useWorkspace();
  if (!sections || sections.length === 0) return null;

  const scrollToId = (id: string) => {
    const element = document.getElementById(id);
    if (element) {
      // Offset for header if needed, but smooth scroll is usually fine
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className={`flex flex-col ${level === 0 ? 'h-full bg-transparent py-4' : ''}`}>
      <div className={`flex flex-col gap-1 ${level > 0 ? 'ml-2 pl-4 border-l border-[var(--border)]/20 mt-1' : ''}`}>
        {sections.map((sec, i) => {
          const secId = getSectionId(sec, parentId);
          const isActive = activeId === secId || activeId?.startsWith(secId + '/');
          const hasSubs = sec.subsections && sec.subsections.length > 0;
          
          return (
            <div key={i} className="flex flex-col relative">
              <button
                onClick={() => scrollToId(secId)}
                className={`group flex items-center gap-2 text-left py-1.5 px-2 rounded-lg transition-all duration-300 relative ${
                  isActive 
                    ? 'text-[var(--accent)] font-bold' 
                    : 'text-[var(--text-dim)] hover:text-[var(--text-main)]'
                }`}
              >
                {/* Active Indicator Bar */}
                {isActive && (
                  <div className="absolute left-[-17px] top-1/2 -translate-y-1/2 w-[2px] h-4 bg-[var(--accent)] rounded-full shadow-[0_0_8px_var(--accent-glow-primary)]" />
                )}
                
                <span className={`text-[11px] truncate tracking-tight`}>
                  {sec.title}
                </span>
                {hasSubs && (
                   <ChevronRight className={`w-2.5 h-2.5 ml-auto opacity-20 transition-transform ${isActive ? 'rotate-90 opacity-100' : ''}`} />
                )}
              </button>
              
              {hasSubs && (
                <SectionNavigator 
                  sections={sec.subsections} 
                  activeId={activeId} 
                  level={level + 1} 
                  parentId={secId} 
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
