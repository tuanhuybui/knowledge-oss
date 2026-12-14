import React, { useState, useEffect } from 'react';
import { 
  ChevronRight, 
  FileText, 
  Folder, 
  Book, 
  Settings, 
  Shield, 
  Layout, 
  MessageSquare, 
  HelpCircle, 
  Info, 
  Zap, 
  Link as LinkIcon 
} from 'lucide-react';
import { getSectionId } from '../utils/helpers';

const ICON_MAP: Record<string, React.FC<any>> = {
  Book,
  Settings,
  Shield,
  FileText,
  Layout,
  MessageSquare,
  HelpCircle,
  Info,
  Zap,
  Link: LinkIcon
};

export const RecursiveNav = ({ sections, activeId, onSelect, level = 0, parentId = null }: { sections: any[], activeId: string | null, onSelect: (id: string) => void, level?: number, parentId?: string | null }) => {
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});

  // Auto-expand parents of active section
  useEffect(() => {
    if (!activeId || !sections) return;
    
    const findAndExpand = (items: any[]): boolean => {
      let containsActive = false;
      items.forEach(sec => {
        // Use pre-stamped id when available (mirrors the fix in render below)
        const sid = sec.id ?? getSectionId(sec, null);
        if (activeId === sid || activeId.startsWith(sid + '/')) {
          setExpandedSections(prev => ({ ...prev, [sid]: true }));
          containsActive = true;
        }
      });
      return containsActive;
    };

    findAndExpand(sections);
  }, [activeId, sections, parentId]);

  if (!sections || !Array.isArray(sections)) return null;

  const toggleExpand = (id: string) => {
    setExpandedSections(prev => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <>
      {sections.map((sec, i) => {
        // Prefer the pre-stamped sec.id (set by allSections/addIds) so that
        // the sidebar IDs match exactly what findSectionById searches for.
        // Fall back to getSectionId only for un-stamped raw sections.
        const secId = sec.id ?? getSectionId(sec, parentId);
        const isActive = activeId === secId;
        const hasSub = sec.subsections && sec.subsections.length > 0;
        const isExpanded = expandedSections[secId] ?? false;
        
        return (
          <div key={i} className="flex flex-col">
            <button 
               onClick={() => {
                 onSelect(secId);
                 if (hasSub) toggleExpand(secId);
               }}
               className={`w-full text-left py-1.5 px-3 rounded-lg transition-all flex items-center gap-2.5 group ${
                 isActive 
                   ? 'bg-[var(--accent)]/10 text-[var(--accent)] font-bold' 
                   : 'text-[var(--text-dim)] hover:text-[var(--text-main)] hover:bg-[var(--btn-hover)]/40'
               }`}
               style={{ 
                 marginLeft: level === 0 ? '0' : '8px',
                 paddingLeft: level === 0 ? '12px' : '12px',
                 marginTop: level === 0 && i > 0 ? '8px' : '0'
               }}
            >
              {/* 1. Icon on the Left */}
              {sec.icon && ICON_MAP[sec.icon] ? (
                (() => {
                  const Icon = ICON_MAP[sec.icon];
                  return <Icon className={`w-3.5 h-3.5 shrink-0 transition-opacity ${isActive ? 'opacity-100' : 'opacity-60 group-hover:opacity-100'}`} />;
                })()
              ) : level === 0 ? (
                <Folder className={`w-3.5 h-3.5 shrink-0 opacity-20`} />
              ) : (
                <div className="w-1.5 h-1.5 rounded-full bg-current opacity-20 ml-1 mr-1" />
              )}
              
              {/* 2. Title in the middle */}
              <span className={`truncate text-[12.5px] tracking-tight flex-1 ${level === 0 ? 'font-bold' : 'font-medium'}`}>
                {sec.title}
              </span>

              {/* 3. Indicators on the Right */}
              <div className="flex items-center gap-2 ml-auto">
                {hasSub && level === 0 && (
                  <span className="text-[9px] opacity-20 group-hover:opacity-60 font-bold tabular-nums">
                    {sec.subsections.length}
                  </span>
                )}
                {hasSub && (
                  <ChevronRight className={`w-3.5 h-3.5 shrink-0 transition-transform duration-300 ${isExpanded ? 'rotate-90 text-[var(--accent)]' : 'opacity-40'}`} />
                )}
              </div>
            </button>

            {hasSub && (
              <div 
                className={`grid transition-all duration-300 ease-in-out overflow-hidden ${
                  isExpanded ? 'grid-rows-[1fr] opacity-100 mt-0.5' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                }`}
              >
                <div className="overflow-hidden border-l border-[var(--border)]/30 ml-[23px]">
                  <RecursiveNav 
                    sections={sec.subsections} 
                    activeId={activeId} 
                    onSelect={onSelect} 
                    level={level + 1} 
                    parentId={secId} 
                  />
                </div>
              </div>
            )}
          </div>
        );
      })}
    </>
  );
};

