import { useEffect, useState } from 'react';
import { LuCalendar, LuColumns3, LuHash, LuTag } from 'react-icons/lu';
import { fetchDatasetSchema, fetchVisualizationData } from '../../services/datasetApi';
import VizCharts from './VizCharts';

/**
 * SchemaSection — Column-type summary cards, full-width interactive schema table,
 * and Quick Visualize card below the table.
 */
function SchemaSection({ dataset, selectedColumn, onSelectColumn, theme = 'light' }) {
  const [schemaData, setSchemaData] = useState(null);
  const [isLoadingSchema, setIsLoadingSchema] = useState(false);
  const [schemaError, setSchemaError] = useState('');

  const [quickChartType, setQuickChartType] = useState('histogram');
  const [quickVizData, setQuickVizData] = useState(null);
  const [isLoadingQuickViz, setIsLoadingQuickViz] = useState(false);

  useEffect(() => {
    if (!dataset) return;
    let isMounted = true;
    setIsLoadingSchema(true);
    setSchemaError('');

    fetchDatasetSchema(dataset.id, dataset.source)
      .then((data) => {
        if (!isMounted) return;
        setSchemaData(data);
        if (data.columns && data.columns.length > 0) {
          onSelectColumn(data.columns[0].name);
        } else {
          onSelectColumn(null);
        }
      })
      .catch((error) => {
        if (!isMounted) return;
        setSchemaData(null);
        onSelectColumn(null);
        setSchemaError(
          error instanceof Error ? error.message : 'Failed to load dataset schema.'
        );
      })
      .finally(() => {
        if (isMounted) {
          setIsLoadingSchema(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [dataset, onSelectColumn]);

  const activeColMeta = schemaData?.columns?.find((c) => c.name === selectedColumn) || null;
  const otherNumerical = schemaData?.columns?.find(
    (c) => c.category === 'numerical' && c.name !== selectedColumn
  )?.name;

  useEffect(() => {
    if (!activeColMeta) return;
    if (activeColMeta.category === 'numerical') {
      setQuickChartType('histogram');
    } else if (activeColMeta.category === 'datetime') {
      setQuickChartType('line');
    } else {
      setQuickChartType('bar');
    }
    setQuickVizData(null);
  }, [activeColMeta?.name, activeColMeta?.category]);

  useEffect(() => {
    if (!dataset || !activeColMeta) return;
    let isMounted = true;
    setIsLoadingQuickViz(true);

    let payload;
    if (quickChartType === 'histogram') {
      payload = { chart_type: 'histogram', x_column: activeColMeta.name, bins: 10 };
    } else if (quickChartType === 'box') {
      payload = { chart_type: 'box', y_column: activeColMeta.name };
    } else if (quickChartType === 'scatter' && otherNumerical) {
      payload = {
        chart_type: 'scatter',
        x_column: activeColMeta.name,
        y_column: otherNumerical,
      };
    } else if (quickChartType === 'line') {
      payload = { chart_type: 'line', x_column: activeColMeta.name, aggregation: 'COUNT' };
    } else {
      payload = { chart_type: 'bar', x_column: activeColMeta.name, aggregation: 'COUNT' };
    }

    fetchVisualizationData(dataset.id, payload, dataset.source)
      .then((res) => {
        if (isMounted) setQuickVizData(res.data);
      })
      .catch(() => {
        if (isMounted) setQuickVizData(null);
      })
      .finally(() => {
        if (isMounted) setIsLoadingQuickViz(false);
      });

    return () => {
      isMounted = false;
    };
  }, [dataset, activeColMeta, quickChartType, otherNumerical]);

  if (isLoadingSchema) {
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
        <div className="h-72 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline animate-pulse" />
      </div>
    );
  }

  if (schemaError) {
    return (
      <div
        role="alert"
        className="p-gutter-lg rounded-md bg-light-error-container dark:bg-dark-error-container border border-light-outline dark:border-dark-outline text-light-on-error-container dark:text-dark-on-error-container font-body text-body-md"
      >
        {schemaError}
      </div>
    );
  }

  if (!schemaData) {
    return null;
  }

  const summaryCards = [
    { label: 'Total Columns', value: schemaData.total_columns, icon: LuColumns3 },
    { label: 'Numerical Columns', value: schemaData.numerical_count, icon: LuHash },
    { label: 'Categorical Columns', value: schemaData.categorical_count, icon: LuTag },
    { label: 'Date / Time Columns', value: schemaData.datetime_count, icon: LuCalendar },
  ];

  return (
    <div className="flex flex-col gap-gutter-xl">
      {/* Header */}
      <section className="flex flex-col gap-0.5">
        <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
          Data Schema
        </h1>
        <p className="font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
          {schemaData.name} &bull; {schemaData.total_columns} columns inspected via DuckDB in{' '}
          <span className="font-mono text-mono-xs tabular-nums">
            {schemaData.profile_time_ms} ms
          </span>
        </p>
      </section>

      {/* Column-Type Summary Cards */}
      <section aria-label="Schema summary" className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-md">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <article
              key={card.label}
              className="p-gutter-md rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline flex flex-col gap-gutter-xs"
            >
              <div className="flex items-center justify-between gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                  {card.label}
                </span>
                <Icon
                  className="w-6 h-6 text-light-on-surface-muted dark:text-dark-on-surface-muted shrink-0"
                  aria-hidden="true"
                />
              </div>
              <span className="font-mono text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {card.value.toLocaleString()}
              </span>
            </article>
          );
        })}
      </section>

      {/* Full-Width Schema Table */}
      <section className="flex flex-col rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface overflow-hidden">
        <div className="px-gutter-lg py-gutter-md border-b border-light-outline dark:border-dark-outline flex items-center justify-between gap-gutter-md">
          <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
            Columns
          </h2>
          <span className="font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
            Click a column to inspect statistics
          </span>
        </div>

        <div className="w-full overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead className="bg-light-surface-subtle dark:bg-dark-surface-subtle border-b border-light-outline dark:border-dark-outline">
              <tr>
                <th
                  scope="col"
                  className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted"
                >
                  Column Name
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted"
                >
                  Type
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted"
                >
                  Classification
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted text-right"
                >
                  Nulls
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted text-right"
                >
                  Distinct
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted text-right"
                >
                  Duplicates
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline dark:divide-dark-outline font-mono text-mono-sm">
              {schemaData.columns.map((col) => {
                const isSelected = col.name === selectedColumn;
                return (
                  <tr
                    key={col.name}
                    onClick={() => onSelectColumn(col.name)}
                    aria-selected={isSelected}
                    className={`cursor-pointer transition-colors duration-state-change ${
                      isSelected
                        ? 'bg-light-primary-container/40 dark:bg-dark-primary-container/25'
                        : 'hover:bg-light-surface-subtle dark:hover:bg-dark-surface-subtle'
                    }`}
                  >
                    <td className="px-gutter-md py-gutter-sm text-light-on-surface dark:text-dark-on-surface font-medium whitespace-nowrap">
                      {col.name}
                    </td>
                    <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                      <span className="px-1.5 py-0.5 rounded-sm bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline font-mono text-mono-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                        {col.type}
                      </span>
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted whitespace-nowrap">
                      {col.detail}
                    </td>
                    <td
                      className={`px-gutter-md py-gutter-sm text-right tabular-nums whitespace-nowrap ${
                        col.null_count > 0
                          ? 'text-light-on-error-container dark:text-dark-on-error-container'
                          : 'text-light-on-surface-muted dark:text-dark-on-surface-muted'
                      }`}
                    >
                      {col.null_count.toLocaleString()} ({col.null_pct}%)
                    </td>
                    <td className="px-gutter-md py-gutter-sm text-right tabular-nums text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
                      {col.distinct_count.toLocaleString()}
                    </td>
                    <td className="px-gutter-md py-gutter-sm text-right tabular-nums text-light-on-surface-muted dark:text-dark-on-surface-muted whitespace-nowrap">
                      {col.duplicate_values.toLocaleString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Quick Visualize (Below Schema Table) */}
      {activeColMeta && (
        <section
          aria-label="Quick visualize"
          className="rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface p-gutter-lg flex flex-col gap-gutter-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                Quick Visualize
              </h2>
              <span className="px-1.5 py-0.5 rounded-sm bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline font-mono text-mono-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                {activeColMeta.name} ({activeColMeta.detail})
              </span>
            </div>

            {activeColMeta.category === 'numerical' && (
              <div className="inline-flex items-center gap-1">
                {[
                  { id: 'histogram', label: 'Histogram' },
                  { id: 'box', label: 'Box Plot' },
                  ...(otherNumerical
                    ? [{ id: 'scatter', label: `Scatter vs ${otherNumerical}` }]
                    : []),
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setQuickVizData(null);
                      setQuickChartType(opt.id);
                    }}
                    className={`px-gutter-sm py-1 rounded font-label text-label-sm border transition-colors duration-state-change cursor-pointer ${
                      quickChartType === opt.id
                        ? 'bg-light-primary-container dark:bg-dark-primary-container border-teal-accent/40 dark:border-teal-accent-bright/40 text-light-on-primary-container dark:text-dark-on-primary-container'
                        : 'bg-light-surface-subtle dark:bg-dark-surface-subtle border-light-outline dark:border-dark-outline text-light-on-surface-muted dark:text-dark-on-surface-muted'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {isLoadingQuickViz ? (
            <div className="h-[220px] rounded bg-light-surface-subtle dark:bg-dark-surface-subtle animate-pulse" />
          ) : (
            <VizCharts
              chartType={quickChartType}
              data={quickVizData}
              theme={theme}
              heightClass="h-[300px]"
            />
          )}
        </section>
      )}
    </div>
  );
}

export default SchemaSection;
