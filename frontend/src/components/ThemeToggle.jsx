import { LuMoon, LuSun } from 'react-icons/lu';

function ThemeToggle({ theme, onChange }) {
  const isDark = theme === 'dark';

  return (
    <div
      className="inline-flex items-center p-0.5 rounded bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline"
      role="group"
      aria-label="Color theme"
    >
      <button
        type="button"
        onClick={() => onChange('light')}
        aria-pressed={!isDark}
        aria-label="Light mode"
        className={`inline-flex items-center gap-1 px-gutter-sm py-1 rounded-sm font-label text-label-sm transition-colors duration-state-change cursor-pointer ${
          !isDark
            ? 'bg-light-surface text-light-on-surface border border-light-outline'
            : 'bg-transparent text-dark-on-surface-muted border border-transparent hover:text-dark-on-surface'
        }`}
      >
        <LuSun className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Light</span>
      </button>

      <button
        type="button"
        onClick={() => onChange('dark')}
        aria-pressed={isDark}
        aria-label="Dark mode"
        className={`inline-flex items-center gap-1 px-gutter-sm py-1 rounded-sm font-label text-label-sm transition-colors duration-state-change cursor-pointer ${
          isDark
            ? 'bg-dark-surface text-dark-on-surface border border-dark-outline'
            : 'bg-transparent text-light-on-surface-muted border border-transparent hover:text-light-on-surface'
        }`}
      >
        <LuMoon className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Dark</span>
      </button>
    </div>
  );
}

export default ThemeToggle;
