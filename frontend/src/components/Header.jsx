import { LuFolderOpen } from 'react-icons/lu';
import BrandMark from './BrandMark';
import ThemeToggle from './ThemeToggle';

function Header({ theme, onThemeChange, onSampleJump }) {
  return (
    <header className="w-full border-b border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface">
      <div className="mx-auto px-page-margin h-14 flex items-center justify-between gap-gutter-lg">
        <BrandMark />

        <div className="flex items-center gap-gutter-sm">
          {/* <button
            type="button"
            onClick={onSampleJump}
            className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md border border-light-outline dark:border-dark-outline hover:bg-light-surface-subtle dark:hover:bg-dark-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-accent dark:focus-visible:ring-teal-accent-bright transition-colors duration-state-change ease-state-change cursor-pointer"
          >
            <LuFolderOpen
              className="w-4 h-4 text-light-on-surface-muted dark:text-dark-on-surface-muted"
              aria-hidden="true"
            />
            <span>Sample Datasets</span>
          </button> */}

          <ThemeToggle theme={theme} onChange={onThemeChange} />
        </div>
      </div>
    </header>
  );
}

export default Header;
