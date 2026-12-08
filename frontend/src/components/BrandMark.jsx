function BrandMark({ showSubtitle = true }) {
  return (
    <div className="flex items-center gap-gutter-md">
      <a
        href="#"
        className="flex items-center gap-gutter-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-accent dark:focus-visible:ring-teal-accent-bright rounded"
      >
        <svg
          width="24"
          height="24"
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
      </a>
    </div>
  );
}

export default BrandMark;
