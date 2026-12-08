import { useEffect, useState } from 'react';
import {
  LuActivity,
  LuBan,
  LuCircleAlert,
  LuCircleCheck,
  LuCircleSlash,
  LuColumns3,
  LuCopy,
  LuFileWarning,
  LuGauge,
  LuGitCompare,
  LuLayers,
  LuLock,
  LuRows3,
  LuScale,
  LuTriangleAlert,
  LuType,
} from 'react-icons/lu';
import { fetchDatasetQuality } from '../../services/datasetApi';

const CATEGORY_ICONS = {
  missing_values: LuCircleSlash,
  duplicates: LuCopy,
  type_inconsistency: LuFileWarning,
  outliers: LuActivity,
  invalid_values: LuBan,
  constant_columns: LuLock,
  high_cardinality: LuLayers,
  data_imbalance: LuScale,
  formatting_issues: LuType,
  correlations: LuGitCompare,
};

const QUALITY_TABS = [
  { id: 'checks', label: 'All Checks (10)' },
  { id: 'missing', label: 'A. Missing Values' },
  { id: 'anomalies', label: 'B. Anomalies & Correlations' },
  { id: 'imbalance', label: 'C. Data Imbalance' },
  { id: 'sampling', label: 'D. Sampling & Representation' },
];

const STATUS_BADGE = {
  healthy: {
    label: 'Healthy',
    classes:
      'bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container',
  },
  warning: {
    label: 'Warning',
    classes:
      'bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container',
  },
  issue: {
    label: 'Issue',
    classes:
      'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container',
  },
};

function EmptyState({ message }) {
  return (
    <div className="p-gutter-lg rounded-md border border-dashed border-light-outline-strong dark:border-dark-outline-strong bg-light-surface dark:bg-dark-surface text-center font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
      {message}
    </div>
  );
}

/**
 * QualitySection — Comprehensive Data Quality Analyzer covering the 10 core checks
 * plus Missing Value Analysis, Anomaly Detection, Data Imbalance, and Sampling Signals.
 */
function QualitySection({ dataset }) {
  const [quality, setQuality] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [activeTab, setActiveTab] = useState('checks');
  const [selectedTargetCol, setSelectedTargetCol] = useState(null);

  useEffect(() => {
    if (!dataset) return;
    let isMounted = true;
    setIsLoading(true);
    setErrorMessage('');
    setSelectedTargetCol(null);

    fetchDatasetQuality(dataset.id, dataset.source)
      .then((data) => {
        if (!isMounted) return;
        setQuality(data);
        const targets = data.data_imbalance?.targets || [];
        if (targets.length > 0) {
          setSelectedTargetCol(targets[0].column);
        }
      })
      .catch((error) => {
        if (!isMounted) return;
        setQuality(null);
        setErrorMessage(
          error instanceof Error ? error.message : 'Failed to run data quality analysis.'
        );
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [dataset]);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-gutter-xl">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-md">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-20 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline animate-pulse"
            />
          ))}
        </div>
        <div className="h-80 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline animate-pulse" />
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

  if (!quality) {
    return null;
  }

  const missing = quality.missing_analysis;
  const anomalies = quality.anomaly_detection;
  const targets = quality.data_imbalance?.targets || [];
  const activeTarget =
    targets.find((t) => t.column === selectedTargetCol) || targets[0] || null;
  const sampling = quality.sampling_representation;

  return (
    <div className="flex flex-col gap-gutter-xl">
      {/* Header */}
      <section className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-0.5">
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Data Quality
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
            {quality.name} &bull; Audited via DuckDB in{' '}
            <span className="font-mono text-mono-xs tabular-nums">
              {quality.profile_time_ms} ms
            </span>
          </p>
        </div>

        <span
          className={`px-gutter-md py-1 rounded-sm font-mono text-mono-sm tabular-nums ${
            quality.quality_score >= 85
              ? STATUS_BADGE.healthy.classes
              : quality.quality_score >= 65
                ? STATUS_BADGE.warning.classes
                : STATUS_BADGE.issue.classes
          }`}
        >
          Quality Score: {quality.quality_score}/100
        </span>
      </section>

      {/* Top KPI Cards */}
      <section aria-label="Quality summary" className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-md">
        <article className="p-gutter-md rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
              Quality Score
            </span>
            <LuGauge className="w-6 h-6 text-teal-accent dark:text-teal-accent-bright shrink-0" aria-hidden="true" />
          </div>
          <span className="font-mono text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {quality.quality_score}%
          </span>
        </article>

        <article className="p-gutter-md rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
              Healthy Checks
            </span>
            <LuCircleCheck className="w-6 h-6 text-light-on-success-container dark:text-dark-on-success-container shrink-0" aria-hidden="true" />
          </div>
          <span className="font-mono text-headline-md text-light-on-success-container dark:text-dark-on-success-container tabular-nums">
            {quality.healthy_checks}
          </span>
        </article>

        <article className="p-gutter-md rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
              Warnings
            </span>
            <LuTriangleAlert className="w-6 h-6 text-light-on-warning-container dark:text-dark-on-warning-container shrink-0" aria-hidden="true" />
          </div>
          <span className="font-mono text-headline-md text-light-on-warning-container dark:text-dark-on-warning-container tabular-nums">
            {quality.warning_checks}
          </span>
        </article>

        <article className="p-gutter-md rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
              Issues
            </span>
            <LuCircleAlert className="w-6 h-6 text-light-on-error-container dark:text-dark-on-error-container shrink-0" aria-hidden="true" />
          </div>
          <span className="font-mono text-headline-md text-light-on-error-container dark:text-dark-on-error-container tabular-nums">
            {quality.issue_checks}
          </span>
        </article>
      </section>

      {/* Sub-navigation Tabs */}
      <div
        role="tablist"
        aria-label="Data quality views"
        className="flex flex-wrap items-center gap-gutter-xs border-b border-light-outline dark:border-dark-outline pb-gutter-sm"
      >
        {QUALITY_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`px-gutter-md py-1.5 rounded font-label text-label-md transition-colors duration-state-change cursor-pointer ${
                isActive
                  ? 'bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container border border-teal-accent/30 dark:border-teal-accent-bright/30'
                  : 'bg-light-surface dark:bg-dark-surface text-light-on-surface-muted dark:text-dark-on-surface-muted border border-light-outline dark:border-dark-outline hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: All 10 Quality Categories */}
      {activeTab === 'checks' && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
          {quality.categories.map((cat) => {
            const badge = STATUS_BADGE[cat.status] || STATUS_BADGE.healthy;
            const CategoryIcon = CATEGORY_ICONS[cat.id] || LuCircleCheck;
            return (
              <article
                key={cat.id}
                className="p-gutter-lg rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface flex items-start justify-between gap-gutter-md"
              >
                <div className="flex items-start gap-gutter-md min-w-0">
                  <div className="w-8 h-8 rounded bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline flex items-center justify-center shrink-0 mt-0.5">
                    <CategoryIcon
                      className="w-5 h-5 text-light-on-surface-muted dark:text-dark-on-surface-muted"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex items-center gap-gutter-sm">
                      <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                        {cat.name}
                      </h2>
                      <span className="font-mono text-mono-xs text-light-on-surface-muted dark:text-dark-on-surface-muted tabular-nums">
                        ({cat.count})
                      </span>
                    </div>
                    <p className="font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                      {cat.description}
                    </p>
                    <p className="font-mono text-mono-xs text-light-on-surface dark:text-dark-on-surface mt-1">
                      {cat.detail}
                    </p>
                  </div>
                </div>

                <span
                  className={`shrink-0 px-gutter-sm py-0.5 rounded-sm font-label text-label-sm ${badge.classes}`}
                >
                  {badge.label}
                </span>
              </article>
            );
          })}
        </section>
      )}

      {/* Tab 2: A. Missing Value Analysis */}
      {activeTab === 'missing' && (
        <section className="flex flex-col gap-gutter-lg">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
            <div className="p-gutter-md rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                  Total Missing Cells
                </span>
                <LuCircleSlash className="w-5 h-5 text-light-on-surface-muted dark:text-dark-on-surface-muted shrink-0" aria-hidden="true" />
              </div>
              <span className="font-mono text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {missing.total_missing_cells.toLocaleString()}
              </span>
            </div>
            <div className="p-gutter-md rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                  Columns with Missing Values
                </span>
                <LuColumns3 className="w-5 h-5 text-light-on-surface-muted dark:text-dark-on-surface-muted shrink-0" aria-hidden="true" />
              </div>
              <span className="font-mono text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {missing.columns.length}
              </span>
            </div>
            <div className="p-gutter-md rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                  Rows with &ge; 2 Missing Fields
                </span>
                <LuRows3 className="w-5 h-5 text-light-on-error-container dark:text-dark-on-error-container shrink-0" aria-hidden="true" />
              </div>
              <span className="font-mono text-headline-md text-light-on-error-container dark:text-dark-on-error-container tabular-nums">
                {missing.multi_missing_rows.toLocaleString()}
              </span>
            </div>
          </div>

          {missing.columns.length === 0 ? (
            <EmptyState message="No missing values, nulls, or empty strings detected in this dataset." />
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-xl">
              <div className="xl:col-span-7 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface overflow-hidden">
                <div className="px-gutter-lg py-gutter-md border-b border-light-outline dark:border-dark-outline">
                  <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                    Columns with Missing Values
                  </h2>
                </div>
                <table className="w-full border-collapse text-left">
                  <thead className="bg-light-surface-subtle dark:bg-dark-surface-subtle border-b border-light-outline dark:border-dark-outline">
                    <tr>
                      <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                        Column
                      </th>
                      <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted text-right">
                        Nulls
                      </th>
                      <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted text-right">
                        Empty
                      </th>
                      <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted text-right">
                        Missing %
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline dark:divide-dark-outline font-mono text-mono-sm">
                    {missing.columns.map((col) => (
                      <tr key={col.column}>
                        <td className="px-gutter-md py-gutter-sm text-light-on-surface dark:text-dark-on-surface">
                          {col.column}
                        </td>
                        <td className="px-gutter-md py-gutter-sm text-right tabular-nums text-light-on-surface dark:text-dark-on-surface">
                          {col.null_count.toLocaleString()}
                        </td>
                        <td className="px-gutter-md py-gutter-sm text-right tabular-nums text-light-on-surface-muted dark:text-dark-on-surface-muted">
                          {col.empty_count.toLocaleString()}
                        </td>
                        <td className="px-gutter-md py-gutter-sm text-right tabular-nums text-light-on-error-container dark:text-dark-on-error-container">
                          {col.missing_pct}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="xl:col-span-5 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface p-gutter-lg flex flex-col gap-gutter-md">
                <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                  Missingness Patterns Across Columns
                </h2>
                {missing.patterns.length === 0 ? (
                  <p className="font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                    No recurring multi-column missingness patterns.
                  </p>
                ) : (
                  <div className="flex flex-col gap-gutter-sm">
                    {missing.patterns.map((pat, idx) => (
                      <div
                        key={idx}
                        className="p-gutter-sm rounded bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline flex items-center justify-between gap-gutter-sm"
                      >
                        <div className="flex flex-wrap gap-1">
                          {pat.columns.map((colName) => (
                            <span
                              key={colName}
                              className="px-1.5 py-0.5 rounded-sm bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline font-mono text-mono-xs text-light-on-surface dark:text-dark-on-surface"
                            >
                              {colName}
                            </span>
                          ))}
                        </div>
                        <span className="font-mono text-mono-xs text-light-on-surface-muted dark:text-dark-on-surface-muted tabular-nums shrink-0">
                          {pat.row_count} rows ({pat.pct}%)
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Tab 3: B. Anomaly Detection & Correlations */}
      {activeTab === 'anomalies' && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg">
          {/* IQR & Z-Score Outliers */}
          <article className="p-gutter-lg rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface flex flex-col gap-gutter-md">
            <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
              Numerical Outliers (IQR &amp; Z-Score)
            </h2>
            {anomalies.iqr_outliers.length === 0 && anomalies.zscore_outliers.length === 0 ? (
              <p className="font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                No IQR (1.5&times;) or Z-score (&gt; 3&sigma;) outliers detected.
              </p>
            ) : (
              <div className="flex flex-col gap-gutter-sm">
                {anomalies.iqr_outliers.map((item) => (
                  <div
                    key={`iqr-${item.column}`}
                    className="p-gutter-sm rounded bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline flex items-center justify-between gap-gutter-sm"
                  >
                    <div>
                      <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface block">
                        {item.column} (IQR)
                      </span>
                      <span className="font-mono text-mono-xs text-light-on-surface-muted dark:text-dark-on-surface-muted tabular-nums">
                        Bounds: [{item.lower_bound}, {item.upper_bound}]
                      </span>
                    </div>
                    <span className="px-gutter-sm py-0.5 rounded-sm bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container font-mono text-mono-xs tabular-nums">
                      {item.outlier_count} ({item.outlier_pct}%)
                    </span>
                  </div>
                ))}
                {anomalies.zscore_outliers.map((item) => (
                  <div
                    key={`z-${item.column}`}
                    className="p-gutter-sm rounded bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline flex items-center justify-between gap-gutter-sm"
                  >
                    <div>
                      <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface block">
                        {item.column} (|Z| &gt; 3)
                      </span>
                      <span className="font-mono text-mono-xs text-light-on-surface-muted dark:text-dark-on-surface-muted tabular-nums">
                        Mean: {item.mean} &bull; SD: {item.std_dev}
                      </span>
                    </div>
                    <span className="px-gutter-sm py-0.5 rounded-sm bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-mono text-mono-xs tabular-nums">
                      {item.outlier_count} ({item.outlier_pct}%)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </article>

          {/* Correlations */}
          <article className="p-gutter-lg rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface flex flex-col gap-gutter-md">
            <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
              Feature Correlations (|r| &ge; 0.7)
            </h2>
            {anomalies.high_correlations.length === 0 ? (
              <p className="font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                No highly correlated numerical feature pairs detected.
              </p>
            ) : (
              <div className="flex flex-col gap-gutter-sm">
                {anomalies.high_correlations.map((pair, idx) => (
                  <div
                    key={idx}
                    className="p-gutter-sm rounded bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline flex items-center justify-between gap-gutter-sm font-mono text-mono-xs"
                  >
                    <span className="text-light-on-surface dark:text-dark-on-surface">
                      {pair.col_a} &harr; {pair.col_b}
                    </span>
                    <span className="text-teal-accent dark:text-teal-accent-bright tabular-nums">
                      r = {pair.pearson_r} ({pair.strength})
                    </span>
                  </div>
                ))}
              </div>
            )}
          </article>

          {/* Unusual Categorical Values */}
          <article className="p-gutter-lg rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface flex flex-col gap-gutter-md">
            <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
              Unusual Categorical Values (&lt; 5% share)
            </h2>
            {anomalies.unusual_categories.length === 0 ? (
              <p className="font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                No rare categorical values flagged.
              </p>
            ) : (
              <div className="flex flex-col gap-gutter-sm">
                {anomalies.unusual_categories.map((entry) => (
                  <div
                    key={entry.column}
                    className="p-gutter-sm rounded bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline flex flex-col gap-1"
                  >
                    <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface">
                      {entry.column}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {entry.rare_values.map((rv) => (
                        <span
                          key={rv.label}
                          className="px-1.5 py-0.5 rounded-sm bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline font-mono text-mono-xs text-light-on-surface-muted dark:text-dark-on-surface-muted tabular-nums"
                        >
                          {rv.label}: {rv.count} ({rv.pct}%)
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </article>

          {/* Type, Formatting, Constraints & Cardinality */}
          <article className="p-gutter-lg rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface flex flex-col gap-gutter-md">
            <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
              Schema, Formatting &amp; Constraint Checks
            </h2>
            {anomalies.type_inconsistencies.length === 0 &&
            anomalies.formatting_issues.length === 0 &&
            anomalies.invalid_values.length === 0 &&
            anomalies.constant_columns.length === 0 &&
            anomalies.high_cardinality_columns.length === 0 ? (
              <p className="font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                No type inconsistencies, formatting drift, constant columns, or constraint violations found.
              </p>
            ) : (
              <div className="flex flex-col gap-gutter-xs font-mono text-mono-xs">
                {anomalies.type_inconsistencies.map((item) => (
                  <div
                    key={`type-${item.column}`}
                    className="p-gutter-sm rounded bg-light-warning-container/40 dark:bg-dark-warning-container/30 border border-light-outline dark:border-dark-outline"
                  >
                    <strong>{item.column}</strong>: {item.issue} ({item.numeric_like_count}/{item.non_null_count})
                  </div>
                ))}
                {anomalies.formatting_issues.map((item) => (
                  <div
                    key={`fmt-${item.column}`}
                    className="p-gutter-sm rounded bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline"
                  >
                    <strong>{item.column}</strong>: {item.whitespace_count} whitespace, {item.casing_variants} casing collision(s)
                  </div>
                ))}
                {anomalies.invalid_values.map((item) => (
                  <div
                    key={`inv-${item.column}`}
                    className="p-gutter-sm rounded bg-light-error-container/50 dark:bg-dark-error-container/40 border border-light-outline dark:border-dark-outline"
                  >
                    <strong>{item.column}</strong>: {item.rule} ({item.invalid_count} invalid)
                  </div>
                ))}
                {anomalies.constant_columns.map((item) => (
                  <div
                    key={`const-${item.column}`}
                    className="p-gutter-sm rounded bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline"
                  >
                    <strong>{item.column}</strong>: Constant column ({item.distinct_count} unique)
                  </div>
                ))}
                {anomalies.high_cardinality_columns.map((item) => (
                  <div
                    key={`hc-${item.column}`}
                    className="p-gutter-sm rounded bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline"
                  >
                    <strong>{item.column}</strong>: High cardinality ({item.distinct_count} unique, {item.uniqueness_pct}%)
                  </div>
                ))}
              </div>
            )}
          </article>
        </section>
      )}

      {/* Tab 4: C. Data Imbalance */}
      {activeTab === 'imbalance' && (
        <section className="flex flex-col gap-gutter-lg">
          {targets.length === 0 ? (
            <EmptyState message="No candidate target columns (2–15 distinct classes) found for imbalance analysis." />
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <span className="font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                  Candidate Target Column:
                </span>
                {targets.map((target) => {
                  const isSelected = activeTarget?.column === target.column;
                  return (
                    <button
                      key={target.column}
                      type="button"
                      onClick={() => setSelectedTargetCol(target.column)}
                      className={`px-gutter-md py-1 rounded font-mono text-mono-xs border transition-colors duration-state-change cursor-pointer ${
                        isSelected
                          ? 'bg-light-primary-container dark:bg-dark-primary-container border-teal-accent dark:border-teal-accent-bright text-light-on-primary-container dark:text-dark-on-primary-container'
                          : 'bg-light-surface dark:bg-dark-surface border-light-outline dark:border-dark-outline text-light-on-surface-muted dark:text-dark-on-surface-muted'
                      }`}
                    >
                      {target.column}
                      {target.is_recommended_target ? ' ★' : ''}
                    </button>
                  );
                })}
              </div>

              {activeTarget && (
                <div className="p-gutter-lg rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface flex flex-col gap-gutter-lg">
                  <div className="flex flex-wrap items-center justify-between gap-gutter-md border-b border-light-outline dark:border-dark-outline pb-gutter-md">
                    <div>
                      <h2 className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface">
                        {activeTarget.column}
                      </h2>
                      <p className="font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                        Minority-to-Majority Ratio:{' '}
                        <span className="font-mono text-mono-sm tabular-nums text-light-on-surface dark:text-dark-on-surface">
                          {activeTarget.minority_to_majority_ratio}
                        </span>{' '}
                        &bull; {activeTarget.class_count} classes
                      </p>
                    </div>
                    <span
                      className={`px-gutter-sm py-0.5 rounded-sm font-label text-label-sm ${
                        activeTarget.severity === 'Severe'
                          ? STATUS_BADGE.issue.classes
                          : activeTarget.severity === 'Moderate'
                            ? STATUS_BADGE.warning.classes
                            : STATUS_BADGE.healthy.classes
                      }`}
                    >
                      {activeTarget.severity} Imbalance
                    </span>
                  </div>

                  <div className="flex flex-col gap-gutter-sm">
                    {activeTarget.classes.map((cls) => (
                      <div key={cls.label} className="flex flex-col gap-1">
                        <div className="flex items-center justify-between font-mono text-mono-xs">
                          <span className="text-light-on-surface dark:text-dark-on-surface">
                            {cls.label}
                          </span>
                          <span className="text-light-on-surface-muted dark:text-dark-on-surface-muted tabular-nums">
                            {cls.count.toLocaleString()} ({cls.pct}%)
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-sm bg-light-surface-subtle dark:bg-dark-surface-subtle overflow-hidden">
                          <div
                            className="h-full bg-teal-accent dark:bg-teal-accent-bright rounded-sm"
                            style={{ width: `${Math.max(2, Math.min(100, cls.pct))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* Tab 5: D. Sampling & Representation Signals */}
      {activeTab === 'sampling' && (
        <section className="flex flex-col gap-gutter-lg">
          <div className="p-gutter-md rounded-md border border-light-outline dark:border-dark-outline bg-light-surface-subtle dark:bg-dark-surface-subtle font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
            {sampling.disclaimer}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg">
            <article className="p-gutter-lg rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface flex flex-col gap-gutter-md">
              <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                Underrepresented Categories &amp; Group Attributes
              </h2>
              {sampling.underrepresented_groups.length === 0 ? (
                <p className="font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                  No underrepresented categories (&lt; 5% share) detected.
                </p>
              ) : (
                <div className="flex flex-col gap-gutter-sm">
                  {sampling.underrepresented_groups.map((grp) => (
                    <div
                      key={grp.column}
                      className="p-gutter-sm rounded bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline flex flex-col gap-1"
                    >
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface">
                          {grp.column}
                        </span>
                        {grp.is_group_attribute && (
                          <span className="px-1.5 py-0.5 rounded-sm bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-label-sm">
                            Group Attribute
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-mono-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                        Dominant: {grp.dominant.label} ({grp.dominant.pct}%)
                      </span>
                      <div className="flex flex-wrap gap-1 mt-0.5">
                        {grp.underrepresented.map((u) => (
                          <span
                            key={u.label}
                            className="px-1.5 py-0.5 rounded-sm bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container font-mono text-mono-xs tabular-nums"
                          >
                            {u.label}: {u.pct}%
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </article>

            <article className="p-gutter-lg rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface flex flex-col gap-gutter-md">
              <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                Subset Distribution Shifts (1st Half vs 2nd Half)
              </h2>
              {sampling.subset_shifts.length === 0 ? (
                <p className="font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                  No significant mean shifts (&ge; 0.45&sigma;) detected between dataset halves.
                </p>
              ) : (
                <div className="flex flex-col gap-gutter-sm">
                  {sampling.subset_shifts.map((shift) => (
                    <div
                      key={shift.column}
                      className="p-gutter-sm rounded bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline flex items-center justify-between gap-gutter-sm font-mono text-mono-xs"
                    >
                      <div>
                        <span className="text-light-on-surface dark:text-dark-on-surface block font-medium">
                          {shift.column}
                        </span>
                        <span className="text-light-on-surface-muted dark:text-dark-on-surface-muted tabular-nums">
                          1st half: {shift.first_half_mean} &rarr; 2nd half: {shift.second_half_mean}
                        </span>
                      </div>
                      <span className="px-gutter-sm py-0.5 rounded-sm bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container tabular-nums">
                        {shift.shift_sigma}&sigma; shift
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </article>
          </div>
        </section>
      )}
    </div>
  );
}

export default QualitySection;
