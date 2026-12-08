import { useCallback, useEffect, useState } from 'react';
import {
  LuChartBar,
  LuCircleCheck,
  LuDownload,
  LuFileCode2,
  LuFileSpreadsheet,
  LuFileText,
  LuPrinter,
  LuSparkles,
  LuTable2,
} from 'react-icons/lu';
import {
  downloadColumnStatsCsv,
  downloadHealthReportHtml,
  exportDatasetExplorerCsv,
  fetchHealthReport,
} from '../../services/datasetApi';

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

const SEVERITY_STYLE = {
  high: 'border-l-4 border-l-light-error dark:border-l-dark-error bg-light-error-container/25 dark:bg-dark-error-container/20',
  medium:
    'border-l-4 border-l-light-warning dark:border-l-dark-warning bg-light-warning-container/25 dark:bg-dark-warning-container/20',
  info: 'border-l-4 border-l-teal-accent dark:border-l-teal-accent-bright bg-light-surface-subtle dark:bg-dark-surface-subtle',
};

/**
 * ReportsSection — One-Click Dataset Health Report, HTML/PDF profile export,
 * Column Statistics CSV export, and quick links to Explorer & Visualization exports.
 */
function ReportsSection({ dataset, onNavigateSection }) {
  const [report, setReport] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isExporting, setIsExporting] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const generateReport = useCallback(() => {
    if (!dataset) return;
    setIsLoading(true);
    setErrorMessage('');

    fetchHealthReport(dataset.id, dataset.source)
      .then((data) => setReport(data))
      .catch((error) => {
        setReport(null);
        setErrorMessage(
          error instanceof Error ? error.message : 'Failed to generate health report.'
        );
      })
      .finally(() => setIsLoading(false));
  }, [dataset]);

  useEffect(() => {
    generateReport();
  }, [generateReport]);

  const handleExportHtml = async () => {
    setIsExporting('html');
    try {
      const blob = await downloadHealthReportHtml(dataset.id, dataset.source);
      triggerDownload(blob, `${dataset.id}_health_report.html`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'HTML export failed.');
    } finally {
      setIsExporting('');
    }
  };

  const handleExportColumnsCsv = async () => {
    setIsExporting('columns');
    try {
      const blob = await downloadColumnStatsCsv(dataset.id, dataset.source);
      triggerDownload(blob, `${dataset.id}_column_stats.csv`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Column CSV export failed.');
    } finally {
      setIsExporting('');
    }
  };

  const handleExportDatasetCsv = async () => {
    setIsExporting('dataset');
    try {
      const blob = await exportDatasetExplorerCsv(dataset.id, {}, dataset.source);
      triggerDownload(blob, `${dataset.id}_export.csv`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Dataset export failed.');
    } finally {
      setIsExporting('');
    }
  };

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <div className="flex flex-col gap-gutter-xl">
      {/* Header + One-Click Health Report */}
      <section className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-0.5">
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Reports &amp; Exports
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
            {dataset.name} &bull; Export profiles, column statistics, filtered data, and health reports
          </p>
        </div>

        <button
          type="button"
          onClick={generateReport}
          disabled={isLoading}
          className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md hover:opacity-90 disabled:opacity-60 cursor-pointer"
        >
          <LuSparkles className="w-4 h-4" aria-hidden="true" />
          <span>{isLoading ? 'Generating...' : 'Generate Health Report'}</span>
        </button>
      </section>

      {/* Export Action Cards */}
      <section aria-label="Export options" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-gutter-md">
        <button
          type="button"
          onClick={handleExportHtml}
          disabled={isExporting === 'html'}
          className="text-left p-gutter-md rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface hover:border-teal-accent dark:hover:border-teal-accent-bright transition-colors duration-state-change flex flex-col gap-gutter-xs cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
              Profile HTML
            </span>
            <LuFileCode2 className="w-4 h-4 text-teal-accent dark:text-teal-accent-bright" aria-hidden="true" />
          </div>
          <span className="font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
            Download standalone HTML report
          </span>
        </button>

        <button
          type="button"
          onClick={handlePrintPdf}
          disabled={!report}
          className="text-left p-gutter-md rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface hover:border-teal-accent dark:hover:border-teal-accent-bright transition-colors duration-state-change flex flex-col gap-gutter-xs cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
              Profile PDF
            </span>
            <LuPrinter className="w-4 h-4 text-teal-accent dark:text-teal-accent-bright" aria-hidden="true" />
          </div>
          <span className="font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
            Print or save report as PDF
          </span>
        </button>

        <button
          type="button"
          onClick={handleExportColumnsCsv}
          disabled={isExporting === 'columns'}
          className="text-left p-gutter-md rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface hover:border-teal-accent dark:hover:border-teal-accent-bright transition-colors duration-state-change flex flex-col gap-gutter-xs cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
              Column Stats CSV
            </span>
            <LuFileSpreadsheet className="w-4 h-4 text-teal-accent dark:text-teal-accent-bright" aria-hidden="true" />
          </div>
          <span className="font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
            Export per-column metrics
          </span>
        </button>

        <button
          type="button"
          onClick={handleExportDatasetCsv}
          disabled={isExporting === 'dataset'}
          className="text-left p-gutter-md rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface hover:border-teal-accent dark:hover:border-teal-accent-bright transition-colors duration-state-change flex flex-col gap-gutter-xs cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
              Dataset CSV
            </span>
            <LuDownload className="w-4 h-4 text-teal-accent dark:text-teal-accent-bright" aria-hidden="true" />
          </div>
          <span className="font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
            Download CSV (or filter in{' '}
            <span
              onClick={(e) => {
                e.stopPropagation();
                onNavigateSection?.('sql');
              }}
              className="underline"
            >
              Explorer
            </span>
            )
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateSection?.('visualizations')}
          className="text-left p-gutter-md rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface hover:border-teal-accent dark:hover:border-teal-accent-bright transition-colors duration-state-change flex flex-col gap-gutter-xs cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
              Charts (PNG / SVG)
            </span>
            <LuChartBar className="w-4 h-4 text-teal-accent dark:text-teal-accent-bright" aria-hidden="true" />
          </div>
          <span className="font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
            Open Visualizations to export
          </span>
        </button>
      </section>

      {errorMessage && (
        <div
          role="alert"
          className="p-gutter-md rounded-md bg-light-error-container dark:bg-dark-error-container font-mono text-mono-xs text-light-on-error-container dark:text-dark-on-error-container"
        >
          {errorMessage}
        </div>
      )}

      {/* Health Report Content */}
      {isLoading ? (
        <div className="h-96 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface animate-pulse" />
      ) : (
        report && (
          <div className="flex flex-col gap-gutter-xl">
            {/* 1. Dataset Overview */}
            <section className="rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between gap-gutter-sm border-b border-light-outline dark:border-dark-outline pb-gutter-sm">
                <div className="flex items-center gap-gutter-sm">
                  <LuFileText className="w-4 h-4 text-teal-accent dark:text-teal-accent-bright" aria-hidden="true" />
                  <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                    Dataset Health Report — Overview
                  </h2>
                </div>
                <span className="font-mono text-mono-xs text-light-on-surface-muted dark:text-dark-on-surface-muted tabular-nums">
                  Quality Score: {report.quality_score}/100 &bull; {report.generated_in_ms} ms
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-gutter-sm">
                {[
                  { label: 'Rows', value: report.overview.rows.toLocaleString() },
                  { label: 'Columns', value: report.overview.columns },
                  { label: 'Size', value: report.overview.size_label },
                  { label: 'Encoding', value: report.overview.encoding },
                  { label: 'Completeness', value: `${report.overview.completeness}%` },
                  { label: 'Duplicates', value: report.overview.duplicate_rows.toLocaleString() },
                  { label: 'Missing Cells', value: report.overview.missing_cells.toLocaleString() },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="p-gutter-sm rounded bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline"
                  >
                    <span className="font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted block">
                      {item.label}
                    </span>
                    <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            {/* 2. Recommendations & Quality Issues */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-xl">
              <article className="rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface p-gutter-lg flex flex-col gap-gutter-md">
                <div className="flex items-center gap-gutter-sm">
                  <LuCircleCheck className="w-4 h-4 text-teal-accent dark:text-teal-accent-bright" aria-hidden="true" />
                  <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                    Recommendations ({report.recommendations.length})
                  </h2>
                </div>
                <div className="flex flex-col gap-gutter-sm">
                  {report.recommendations.map((rec, idx) => (
                    <div
                      key={idx}
                      className={`p-gutter-sm rounded border border-light-outline dark:border-dark-outline ${
                        SEVERITY_STYLE[rec.severity] || SEVERITY_STYLE.info
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                          {rec.title}
                        </span>
                        <span className="font-mono text-mono-xs text-light-on-surface-muted dark:text-dark-on-surface-muted uppercase">
                          {rec.category}
                        </span>
                      </div>
                      <p className="font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted mt-1">
                        {rec.action}
                      </p>
                    </div>
                  ))}
                </div>
              </article>

              <article className="rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface p-gutter-lg flex flex-col gap-gutter-md">
                <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                  Anomalies, Imbalance &amp; Quality Issues
                </h2>

                <div className="grid grid-cols-2 gap-gutter-sm">
                  <div className="p-gutter-sm rounded bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline">
                    <span className="font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted block">
                      IQR Outlier Cols
                    </span>
                    <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                      {report.anomaly_detection.iqr_outliers.length}
                    </span>
                  </div>
                  <div className="p-gutter-sm rounded bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline">
                    <span className="font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted block">
                      Imbalanced Targets
                    </span>
                    <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                      {
                        (report.data_imbalance.targets || []).filter(
                          (t) => t.severity !== 'Balanced'
                        ).length
                      }
                    </span>
                  </div>
                </div>

                {report.quality_issues.length === 0 ? (
                  <p className="font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                    No potential data quality issues flagged across all 10 checks.
                  </p>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    {report.quality_issues.map((issue) => (
                      <div
                        key={issue.id}
                        className="px-gutter-sm py-1.5 rounded bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline flex items-center justify-between gap-2 font-mono text-mono-xs"
                      >
                        <span className="text-light-on-surface dark:text-dark-on-surface">
                          <strong>{issue.name}:</strong> {issue.detail}
                        </span>
                        <span className="uppercase text-light-on-warning-container dark:text-dark-on-warning-container shrink-0">
                          {issue.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            </section>

            {/* 3. Column Statistics Table */}
            <section className="rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface overflow-hidden">
              <div className="px-gutter-lg py-gutter-md border-b border-light-outline dark:border-dark-outline flex items-center gap-gutter-sm">
                <LuTable2 className="w-4 h-4 text-teal-accent dark:text-teal-accent-bright" aria-hidden="true" />
                <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                  Column Statistics Summary
                </h2>
              </div>
              <div className="w-full overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead className="bg-light-surface-subtle dark:bg-dark-surface-subtle border-b border-light-outline dark:border-dark-outline">
                    <tr>
                      {['Column', 'Type', 'Classification', 'Nulls', 'Distinct', 'Mean', 'Min', 'Max'].map(
                        (h) => (
                          <th
                            key={h}
                            className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted"
                          >
                            {h}
                          </th>
                        )
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline dark:divide-dark-outline font-mono text-mono-xs">
                    {report.column_statistics.map((col) => (
                      <tr key={col.name}>
                        <td className="px-gutter-md py-gutter-sm text-light-on-surface dark:text-dark-on-surface font-medium">
                          {col.name}
                        </td>
                        <td className="px-gutter-md py-gutter-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                          {col.type}
                        </td>
                        <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                          {col.detail}
                        </td>
                        <td className="px-gutter-md py-gutter-sm tabular-nums text-light-on-surface dark:text-dark-on-surface">
                          {col.null_count} ({col.null_pct}%)
                        </td>
                        <td className="px-gutter-md py-gutter-sm tabular-nums text-light-on-surface dark:text-dark-on-surface">
                          {col.distinct_count}
                        </td>
                        <td className="px-gutter-md py-gutter-sm tabular-nums text-light-on-surface-muted dark:text-dark-on-surface-muted">
                          {col.mean !== null && col.mean !== undefined ? col.mean : '—'}
                        </td>
                        <td className="px-gutter-md py-gutter-sm tabular-nums text-light-on-surface-muted dark:text-dark-on-surface-muted">
                          {col.min !== null && col.min !== undefined ? String(col.min) : '—'}
                        </td>
                        <td className="px-gutter-md py-gutter-sm tabular-nums text-light-on-surface-muted dark:text-dark-on-surface-muted">
                          {col.max !== null && col.max !== undefined ? String(col.max) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )
      )}
    </div>
  );
}

export default ReportsSection;
