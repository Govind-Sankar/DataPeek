import {
  LuCircleAlert,
  LuCircleCheck,
  LuColumns3,
  LuCopy,
  LuFileCode,
  LuFileSpreadsheet,
  LuHardDrive,
  LuRows3,
} from 'react-icons/lu';

/**
 * OverviewSection — Displays dataset metadata KPIs and a 6-row sample table.
 */
function OverviewSection({ overview, isLoading, errorMessage }) {
  if (isLoading) {
    return (
      <div className="flex flex-col gap-gutter-xl">
        <div className="flex flex-col gap-1">
          <div className="h-7 w-56 rounded bg-light-surface-subtle dark:bg-dark-surface-subtle animate-pulse" />
          <div className="h-4 w-72 rounded bg-light-surface-subtle dark:bg-dark-surface-subtle animate-pulse" />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-md">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="h-20 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline animate-pulse"
            />
          ))}
        </div>
        <div className="h-64 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline animate-pulse" />
      </div>
    );
  }

  if (errorMessage) {
    return (
      <div
        role="alert"
        className="p-gutter-lg rounded-md bg-light-error-container dark:bg-dark-error-container border border-light-outline dark:border-dark-outline text-light-on-error-container dark:text-dark-on-error-container font-body text-body-md"
      >
        {errorMessage}
      </div>
    );
  }

  if (!overview) {
    return null;
  }

  const metrics = [
    { label: 'File Type', value: overview.file_type || 'CSV', tone: 'default', icon: LuFileSpreadsheet },
    { label: 'Encoding', value: overview.encoding || 'UTF-8', tone: 'default', icon: LuFileCode },
    { label: 'Size', value: overview.size_label, tone: 'default', icon: LuHardDrive },
    {
      label: 'Completeness',
      value: `${overview.completeness}%`,
      tone: overview.completeness >= 95 ? 'success' : 'warning',
      icon: LuCircleCheck,
    },
    { label: 'Rows', value: overview.rows.toLocaleString(), tone: 'default', icon: LuRows3 },
    { label: 'Cols', value: overview.columns.toLocaleString(), tone: 'default', icon: LuColumns3 },
    {
      label: 'Duplicates',
      value: overview.duplicate_rows.toLocaleString(),
      tone: overview.duplicate_rows > 0 ? 'warning' : 'default',
      icon: LuCopy,
    },
    {
      label: 'Missing Cells',
      value: overview.missing_cells.toLocaleString(),
      tone: overview.missing_cells > 0 ? 'error' : 'default',
      icon: LuCircleAlert,
    },
  ];

  const toneClasses = {
    default: 'text-light-on-surface dark:text-dark-on-surface',
    success: 'text-light-on-success-container dark:text-dark-on-success-container',
    warning: 'text-light-on-warning-container dark:text-dark-on-warning-container',
    error: 'text-light-on-error-container dark:text-dark-on-error-container',
  };

  const columns = overview.preview_columns || [];
  const rows = overview.preview_rows || [];

  return (
    <div className="flex flex-col gap-gutter-xl">
      {/* Header */}
      <section className="flex flex-col gap-0.5">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            {overview.name}
          </h1>
          <span className="px-gutter-sm py-0.5 rounded-sm bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted capitalize">
            {overview.source}
          </span>
        </div>
        <p className="font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
          Profiled via DuckDB in{' '}
          <span className="font-mono text-mono-xs tabular-nums">
            {overview.profile_time_ms} ms
          </span>{' '}
          &bull; {overview.encoding} &bull; {overview.file_type}
        </p>
      </section>

      {/* Dataset Overview KPI Grid */}
      <section aria-label="Dataset metrics" className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-md">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <article
              key={metric.label}
              className="p-gutter-md rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline flex flex-col gap-gutter-xs"
            >
              <div className="flex items-center justify-between gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                  {metric.label}
                </span>
                <Icon
                  className="w-6 h-6 text-light-on-surface-muted dark:text-dark-on-surface-muted shrink-0"
                  aria-hidden="true"
                />
              </div>
              <span
                className={`font-mono text-headline-md tabular-nums ${toneClasses[metric.tone]}`}
              >
                {metric.value}
              </span>
            </article>
          );
        })}
      </section>

      {/* 6-Row Data Sample Preview */}
      <section
        aria-label="Data sample preview"
        className="flex flex-col rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface overflow-hidden"
      >
        <div className="px-gutter-lg py-gutter-md border-b border-light-outline dark:border-dark-outline flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
              Data Sample
            </h2>
            <span className="px-1.5 py-0.5 rounded-sm bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline font-mono text-mono-xs text-light-on-surface-muted dark:text-dark-on-surface-muted tabular-nums">
              First {rows.length} {rows.length === 1 ? 'row' : 'rows'}
            </span>
          </div>
          <span className="font-mono text-mono-xs text-light-on-surface-muted dark:text-dark-on-surface-muted tabular-nums">
            Showing {rows.length} of {overview.rows.toLocaleString()} rows
          </span>
        </div>

        <div className="w-full overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead className="bg-light-surface-subtle dark:bg-dark-surface-subtle border-b border-light-outline dark:border-dark-outline">
              <tr>
                <th
                  scope="col"
                  className="w-12 px-gutter-md py-gutter-sm border-r border-light-outline dark:border-dark-outline font-mono text-mono-xs text-light-on-surface-muted dark:text-dark-on-surface-muted text-right"
                >
                  #
                </th>
                {columns.map((col) => (
                  <th
                    key={col.name}
                    scope="col"
                    className="px-gutter-md py-gutter-sm border-r last:border-r-0 border-light-outline dark:border-dark-outline whitespace-nowrap"
                  >
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface">
                        {col.name}
                      </span>
                      <span className="px-1.5 py-0.5 rounded-sm bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline font-mono text-mono-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                        {col.type}
                      </span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline dark:divide-dark-outline font-mono text-mono-sm">
              {rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length + 1}
                    className="px-gutter-lg py-gutter-xl text-center font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted"
                  >
                    No data rows found in this dataset.
                  </td>
                </tr>
              ) : (
                rows.map((row, rowIndex) => (
                  <tr
                    key={rowIndex}
                    className="hover:bg-light-surface-subtle dark:hover:bg-dark-surface-subtle transition-colors duration-state-change"
                  >
                    <td className="px-gutter-md py-gutter-sm border-r border-light-outline dark:border-dark-outline tabular-nums text-right text-light-on-surface-muted dark:text-dark-on-surface-muted">
                      {rowIndex + 1}
                    </td>
                    {columns.map((col) => {
                      const cell = row[col.name];
                      const isNull = cell === null || cell === undefined || cell === '';
                      const isNumeric = typeof cell === 'number';
                      return (
                        <td
                          key={col.name}
                          className={`px-gutter-md py-gutter-sm border-r last:border-r-0 border-light-outline dark:border-dark-outline whitespace-nowrap ${
                            isNull
                              ? 'text-light-on-error-container dark:text-dark-on-error-container italic'
                              : isNumeric
                                ? 'tabular-nums text-right text-light-on-surface dark:text-dark-on-surface'
                                : 'text-light-on-surface dark:text-dark-on-surface'
                          }`}
                        >
                          {isNull ? 'NULL' : String(cell)}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default OverviewSection;
