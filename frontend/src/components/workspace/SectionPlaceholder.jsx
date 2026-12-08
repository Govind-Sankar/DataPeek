/**
 * SectionPlaceholder — Clean placeholder shell for upcoming workspace modules.
 */
function SectionPlaceholder({ title, description }) {
  return (
    <section className="rounded-md border border-dashed border-light-outline-strong dark:border-dark-outline-strong bg-light-surface dark:bg-dark-surface p-section flex flex-col items-start gap-gutter-sm">
      <span className="px-gutter-sm py-0.5 rounded-sm bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline font-mono text-mono-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
        Planned Module
      </span>
      <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
        {title}
      </h1>
      <p className="font-body text-body-md text-light-on-surface-muted dark:text-dark-on-surface-muted max-w-xl">
        {description}
      </p>
    </section>
  );
}

export default SectionPlaceholder;
