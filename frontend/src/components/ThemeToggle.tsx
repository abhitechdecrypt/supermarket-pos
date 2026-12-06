import React from 'react';
import { motion } from 'framer-motion';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

interface ThemeToggleProps {
  compact?: boolean;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ compact = false }) => {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${isDark ? 'light' : 'dark'} theme`}
      title={`Switch to ${isDark ? 'Daylight Porcelain' : 'Obsidian Night'} theme`}
      className={`group relative inline-flex items-center gap-2 rounded-full p-1 transition-all duration-300 border ${
        isDark
          ? 'bg-slate-900/90 border-slate-700/80 hover:border-emerald-500/50 text-slate-200 shadow-inner'
          : 'bg-white/95 border-slate-300 hover:border-emerald-500/60 text-slate-800 shadow-sm'
      }`}
    >
      <div className="relative flex items-center gap-1 px-1">
        {/* Sliding active indicator */}
        <motion.div
          layout
          transition={{ type: 'spring', stiffness: 500, damping: 32 }}
          className={`absolute top-0 bottom-0 w-7 rounded-full shadow-md ${
            isDark
              ? 'left-0.5 bg-gradient-to-br from-indigo-500 to-cyan-500'
              : 'right-0.5 bg-gradient-to-br from-amber-400 to-orange-500'
          }`}
        />

        <span
          className={`relative z-10 w-6 h-6 flex items-center justify-center rounded-full transition-colors ${
            isDark ? 'text-white' : 'text-slate-400'
          }`}
        >
          <Moon className="w-3.5 h-3.5" />
        </span>

        <span
          className={`relative z-10 w-6 h-6 flex items-center justify-center rounded-full transition-colors ${
            !isDark ? 'text-white' : 'text-slate-500'
          }`}
        >
          <Sun className="w-3.5 h-3.5" />
        </span>
      </div>

      {!compact && (
        <span className="pr-2.5 text-[11px] font-semibold tracking-wide hidden sm:inline">
          {isDark ? 'Obsidian' : 'Daylight'}
        </span>
      )}
    </button>
  );
};
