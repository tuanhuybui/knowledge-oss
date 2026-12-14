import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';

export const ThemeToggle: React.FC = () => {
  const { theme, setTheme } = useWorkspace();
  const isDark = theme === 'dark';

  return (
    <button
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      className={`
        relative w-12 h-6 rounded-full transition-all duration-500 ease-in-out cursor-pointer
        ${isDark ? 'bg-transparent' : 'bg-transparent'}
        border-[0.5px] border-[var(--border-strong)]
        flex items-center group overflow-hidden
      `}
      aria-label="Toggle Theme"
    >
      {/* Sliding Circle */}
      <div
        className={`
          absolute w-4.5 h-4.5 rounded-full transition-all duration-500 ease-[cubic-bezier(0.23,1,0.32,1)]
          border-[0.5px] border-[var(--border-strong)]
          ${isDark 
            ? 'translate-x-1 bg-white' 
            : 'translate-x-6 bg-[#1a1a1a]'
          }
        `}
      />
      
      {/* Icons - Subtly centered in their respective halves */}
      <div className="flex w-full justify-between px-1.5 z-10 pointer-events-none">
        <Sun className={`w-3 h-3 transition-opacity duration-500 ${isDark ? 'opacity-20 text-white' : 'opacity-100 text-black'}`} />
        <Moon className={`w-3 h-3 transition-opacity duration-500 ${isDark ? 'opacity-100 text-[var(--accent)]' : 'opacity-20 text-black'}`} />
      </div>
    </button>
  );
};
