import { useRef } from 'react';
import { LuMoon, LuSun, LuUpload, LuX } from 'react-icons/lu';

/**
 * WorkspaceTopBar — Sticky workspace header with DataPeek brand, dataset file tabs,
 * CSV upload trigger, and minimal icon-only theme switcher.
 */
function WorkspaceTopBar({
  datasets,
  activeDatasetKey,
  onSelectDataset,
  onCloseDataset,
  onUploadFile,
  onGoHome,
  theme,
  onThemeChange,
  isUploading = false,
}) {
  const fileInputRef = useRef(null);
  const isDark = theme === 'dark';

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (file) {
      onUploadFile(file);
    }
    event.target.value = '';
  };

  return (
    <header className="sticky top-0 z-30 w-full h-14 border-b border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface px-gutter-lg flex items-center justify-between gap-gutter-lg">
      {/* Left: Brand + Dataset Filename Tabs */}
      <div className="flex items-center gap-gutter-md min-w-0 flex-1">
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-gutter-sm shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-accent dark:focus-visible:ring-teal-accent-bright rounded cursor-pointer"
          title="Back to Home"
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="text-teal-accent dark:text-teal-accent-bright shrink-0"
          >
            <rect
              x="3"
              y="3"
              width="18"
              height="18"
              rx="3"
              stroke="currentColor"
              strokeWidth="1.75"
            />
            <line x1="3" y1="9" x2="21" y2="9" stroke="currentColor" strokeWidth="1.5" />
            <line x1="9" y1="9" x2="9" y2="21" stroke="currentColor" strokeWidth="1.5" />
            <rect x="12.5" y="12.5" width="5" height="5" rx="1" fill="currentColor" />
          </svg>
          <span className="font-headline text-title-sm text-light-on-surface dark:text-dark-on-surface tracking-tight">
            DataPeek
          </span>
        </button>

        <div
          className="h-5 w-px bg-light-outline dark:bg-dark-outline hidden sm:block shrink-0"
          aria-hidden="true"
        />

        {/* Dataset Tabs (filename only) */}
        <nav
          aria-label="Open datasets"
          className="flex items-center gap-gutter-xs overflow-x-auto min-w-0"
        >
          {datasets.map((dataset) => {
            const key = `${dataset.source}:${dataset.id}`;
            const isActive = key === activeDatasetKey;

            return (
              <div
                key={key}
                className={`group inline-flex items-center gap-1.5 px-gutter-md py-1.5 rounded border transition-colors duration-state-change shrink-0 ${
                  isActive
                    ? 'bg-light-primary-container dark:bg-dark-primary-container border-teal-accent/40 dark:border-teal-accent-bright/40 text-light-on-primary-container dark:text-dark-on-primary-container'
                    : 'bg-light-surface-subtle dark:bg-dark-surface-subtle border-light-outline dark:border-dark-outline text-light-on-surface-muted dark:text-dark-on-surface-muted hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectDataset(key)}
                  className="inline-flex items-center gap-1.5 font-mono text-mono-sm cursor-pointer focus-visible:outline-none"
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      isActive
                        ? 'bg-teal-accent dark:bg-teal-accent-bright'
                        : 'bg-light-outline-strong dark:bg-dark-outline-strong'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate max-w-[180px]">{dataset.name}</span>
                </button>

                {datasets.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onCloseDataset(key)}
                    aria-label={`Close ${dataset.name}`}
                    className="p-0.5 rounded-sm opacity-60 hover:opacity-100 hover:bg-light-surface dark:hover:bg-dark-surface cursor-pointer"
                  >
                    <LuX className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}
              </div>
            );
          })}
        </nav>
      </div>

      {/* Right: Upload CSV + Minimal Theme Switcher */}
      <div className="flex items-center gap-gutter-sm shrink-0">
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv"
          className="sr-only"
          onChange={handleFileChange}
        />
        <button
          type="button"
          disabled={isUploading}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md border border-transparent hover:opacity-90 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-accent dark:focus-visible:ring-teal-accent-bright transition-opacity duration-state-change ease-state-change cursor-pointer"
        >
          <LuUpload className="w-4 h-4" aria-hidden="true" />
          <span>{isUploading ? 'Uploading...' : 'Upload CSV'}</span>
        </button>

        <div
          className="inline-flex items-center p-0.5 rounded bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline"
          role="group"
          aria-label="Color theme"
        >
          <button
            type="button"
            onClick={() => onThemeChange('light')}
            aria-pressed={!isDark}
            aria-label="Light mode"
            className={`inline-flex items-center justify-center p-1.5 rounded-sm transition-colors duration-state-change cursor-pointer ${
              !isDark
                ? 'bg-light-surface text-light-on-surface border border-light-outline'
                : 'bg-transparent text-dark-on-surface-muted border border-transparent hover:text-dark-on-surface'
            }`}
          >
            <LuSun className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onThemeChange('dark')}
            aria-pressed={isDark}
            aria-label="Dark mode"
            className={`inline-flex items-center justify-center p-1.5 rounded-sm transition-colors duration-state-change cursor-pointer ${
              isDark
                ? 'bg-dark-surface text-dark-on-surface border border-dark-outline'
                : 'bg-transparent text-light-on-surface-muted border border-transparent hover:text-light-on-surface'
            }`}
          >
            <LuMoon className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}

export default WorkspaceTopBar;
