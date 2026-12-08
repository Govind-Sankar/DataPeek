function StatTile({ label, value, tone = 'default' }) {
  const toneClasses = {
    default: 'text-light-on-surface dark:text-dark-on-surface',
    error: 'text-light-on-error-container dark:text-dark-on-error-container',
    warning: 'text-light-on-warning-container dark:text-dark-on-warning-container',
    success: 'text-light-on-success-container dark:text-dark-on-success-container',
  };

  const display =
    value === null || value === undefined || value === ''
      ? '—'
      : typeof value === 'number'
        ? value.toLocaleString()
        : String(value);

  return (
    <div className="p-gutter-sm rounded bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline">
      <span className="font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted block">
        {label}
      </span>
      <span
        className={`font-mono text-mono-md tabular-nums break-all ${toneClasses[tone]}`}
      >
        {display}
      </span>
    </div>
  );
}

function FrequencyBars({ items, labelKey = 'value', title = 'Frequency Distribution' }) {
  if (!items || items.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-outline dark:border-dark-outline">
      <span className="font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
        {title}
      </span>
      <div className="flex flex-col gap-gutter-xs">
        {items.map((item, idx) => (
          <div key={`${item[labelKey]}-${idx}`} className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-gutter-sm font-mono text-mono-xs">
              <span className="text-light-on-surface dark:text-dark-on-surface truncate">
                {item[labelKey]}
              </span>
              <span className="text-light-on-surface-muted dark:text-dark-on-surface-muted tabular-nums shrink-0">
                {item.count.toLocaleString()} ({item.pct}%)
              </span>
            </div>
            <div className="h-1.5 w-full rounded-sm bg-light-surface-subtle dark:bg-dark-surface-subtle overflow-hidden">
              <div
                className="h-full bg-teal-accent dark:bg-teal-accent-bright rounded-sm"
                style={{ width: `${Math.max(2, Math.min(100, item.pct))}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * ColumnStatsPanel — Right-hand Column Inspector displaying type-specific statistics.
 */
function ColumnStatsPanel({ columnStats, isLoading, errorMessage }) {
  const panelClasses =
    'w-80 xl:w-96 shrink-0 h-full border-l border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface p-gutter-lg flex flex-col gap-gutter-lg overflow-y-auto';

  if (isLoading) {
    return (
      <aside aria-label="Column statistics" className={`${panelClasses} animate-pulse`}>
        <div className="h-6 w-36 rounded bg-light-surface-subtle dark:bg-dark-surface-subtle" />
        <div className="grid grid-cols-2 gap-gutter-md">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-14 rounded bg-light-surface-subtle dark:bg-dark-surface-subtle"
            />
          ))}
        </div>
      </aside>
    );
  }

  if (errorMessage) {
    return (
      <aside aria-label="Column statistics" className={panelClasses}>
        <p className="font-mono text-mono-xs text-light-error dark:text-dark-error">
          {errorMessage}
        </p>
      </aside>
    );
  }

  if (!columnStats) {
    return (
      <aside
        aria-label="Column statistics"
        className={`${panelClasses} items-center justify-center text-center`}
      >
        <p className="font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
          Select a column row from the schema table to inspect its statistics.
        </p>
      </aside>
    );
  }

  const { category, stats = {} } = columnStats;

  return (
    <aside aria-label="Column statistics" className={panelClasses}>
      {/* Inspector Header */}
      <div className="flex items-start justify-between gap-gutter-sm border-b border-light-outline dark:border-dark-outline pb-gutter-md">
        <div className="min-w-0">
          <span className="font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
            Column Statistics
          </span>
          <h2 className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface mt-0.5 truncate">
            {columnStats.name}
          </h2>
          <span className="font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
            {columnStats.detail}
          </span>
        </div>
        <span className="shrink-0 px-1.5 py-0.5 rounded-sm bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-mono text-mono-xs">
          {columnStats.type}
        </span>
      </div>

      {/* Base Null & Distinct */}
      <div className="grid grid-cols-2 gap-gutter-md">
        <StatTile
          label="Nulls"
          value={`${columnStats.null_count.toLocaleString()} (${columnStats.null_pct}%)`}
          tone={columnStats.null_count > 0 ? 'error' : 'default'}
        />
        <StatTile label="Distinct" value={columnStats.distinct_count} />
      </div>

      {/* Numerical Stats */}
      {category === 'numerical' && (
        <>
          <div className="grid grid-cols-2 gap-gutter-md">
            <StatTile label="Mean" value={stats.mean} />
            <StatTile label="Median" value={stats.median} />
            <StatTile label="Mode" value={stats.mode} />
            <StatTile label="Std Dev" value={stats.std_dev} />
            <StatTile label="Variance" value={stats.variance} />
            <StatTile label="Unique Values" value={stats.unique_count} />
            <StatTile label="Min" value={stats.min} />
            <StatTile label="Max" value={stats.max} />
            <StatTile label="Zero Count" value={stats.zero_count} />
            <StatTile label="Negative Count" value={stats.negative_count} />
          </div>

          <div className="flex flex-col gap-gutter-xs pt-gutter-sm border-t border-light-outline dark:border-dark-outline">
            <span className="font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
              Quartiles
            </span>
            <div className="grid grid-cols-3 gap-gutter-sm">
              <StatTile label="Q1 (25%)" value={stats.q1} />
              <StatTile label="Q2 (50%)" value={stats.q2} />
              <StatTile label="Q3 (75%)" value={stats.q3} />
            </div>
          </div>
        </>
      )}

      {/* Categorical Stats */}
      {category === 'categorical' && (
        <>
          <div className="grid grid-cols-2 gap-gutter-md">
            <StatTile label="Unique Categories" value={stats.unique_categories} />
            <StatTile label="Cardinality" value={`${stats.cardinality_pct}%`} />
          </div>

          {stats.most_frequent && (
            <div className="p-gutter-sm rounded bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                Most Frequent
              </span>
              <div className="flex items-center justify-between gap-gutter-sm font-mono text-mono-sm">
                <span className="text-light-on-surface dark:text-dark-on-surface truncate">
                  {stats.most_frequent.value}
                </span>
                <span className="text-teal-accent dark:text-teal-accent-bright tabular-nums shrink-0">
                  {stats.most_frequent.count.toLocaleString()} ({stats.most_frequent.pct}%)
                </span>
              </div>
            </div>
          )}

          {stats.least_frequent && stats.least_frequent.length > 0 && (
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                Least Frequent
              </span>
              <div className="flex flex-col gap-1">
                {stats.least_frequent.map((item, idx) => (
                  <div
                    key={`${item.value}-${idx}`}
                    className="px-gutter-sm py-1 rounded bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline flex items-center justify-between gap-gutter-sm font-mono text-mono-xs"
                  >
                    <span className="text-light-on-surface dark:text-dark-on-surface truncate">
                      {item.value}
                    </span>
                    <span className="text-light-on-surface-muted dark:text-dark-on-surface-muted tabular-nums shrink-0">
                      {item.count.toLocaleString()} ({item.pct}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <FrequencyBars
            items={stats.frequency_distribution}
            labelKey="value"
            title="Frequency & Category Proportions"
          />
        </>
      )}

      {/* Date/Time Stats */}
      {category === 'datetime' && (
        <>
          <div className="grid grid-cols-2 gap-gutter-md">
            <StatTile label="Earliest Date" value={stats.earliest} />
            <StatTile label="Latest Date" value={stats.latest} />
            <StatTile
              label="Date Range"
              value={stats.range_days !== null ? `${stats.range_days.toLocaleString()} days` : '—'}
            />
            <StatTile
              label="Missing Calendar Days"
              value={
                stats.missing_calendar_days !== null
                  ? stats.missing_calendar_days.toLocaleString()
                  : 'N/A'
              }
            />
          </div>

          <FrequencyBars
            items={stats.frequency_distribution}
            labelKey="label"
            title="Frequency Distribution (by Month)"
          />
        </>
      )}
    </aside>
  );
}

export default ColumnStatsPanel;
