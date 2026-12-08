import { useCallback, useEffect, useRef, useState } from 'react';
import {
  LuActivity,
  LuBox,
  LuChartBar,
  LuChartColumn,
  LuChartLine,
  LuChartPie,
  LuChartScatter,
  LuDownload,
  LuFilter,
  LuGrid3X3,
  LuLayoutGrid,
  LuPlus,
  LuSlidersHorizontal,
  LuTrash2,
} from 'react-icons/lu';
import { fetchDatasetSchema, fetchVisualizationData } from '../../services/datasetApi';
import VizCharts from './VizCharts';

const CHART_TYPES = [
  { id: 'histogram', label: 'Histogram', icon: LuChartColumn },
  { id: 'bar', label: 'Bar', icon: LuChartBar },
  { id: 'line', label: 'Line', icon: LuChartLine },
  { id: 'scatter', label: 'Scatter', icon: LuChartScatter },
  { id: 'box', label: 'Box Plot', icon: LuBox },
  { id: 'pie', label: 'Pie / Donut', icon: LuChartPie },
  { id: 'correlation_heatmap', label: 'Correlations', icon: LuGrid3X3 },
  { id: 'missing_heatmap', label: 'Missingness', icon: LuActivity },
];

const AGGREGATIONS = ['COUNT', 'SUM', 'AVG', 'MIN', 'MAX'];
const OPERATORS = ['=', '!=', '>', '<', '>=', '<=', 'CONTAINS', 'IS NOT NULL'];

function pickBestCategorical(catCols, fallbackCols = []) {
  const nonId = catCols.filter(
    (c) => !/(^|_)id$/i.test(c.name) && (c.distinct_count || 0) > 1 && (c.distinct_count || 0) <= 25
  );
  if (nonId.length > 0) return nonId[0].name;
  const nonIdAny = catCols.filter((c) => !/(^|_)id$/i.test(c.name));
  if (nonIdAny.length > 0) return nonIdAny[0].name;
  return catCols[0]?.name || fallbackCols[0]?.name || '';
}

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

function buildCsvFromChartData(chartType, data) {
  if (!data) return '';
  if (chartType === 'histogram' && data.bins) {
    return ['bin,min,max,count', ...data.bins.map((b) => `"${b.label}",${b.min},${b.max},${b.count}`)].join('\n');
  }
  if ((chartType === 'bar' || chartType === 'pie') && data.items) {
    return ['label,value', ...data.items.map((i) => `"${String(i.label).replace(/"/g, '""')}",${i.value}`)].join('\n');
  }
  if (chartType === 'line' && data.points) {
    return ['x,y', ...data.points.map((p) => `"${String(p.label).replace(/"/g, '""')}",${p.value}`)].join('\n');
  }
  if (chartType === 'scatter' && data.points) {
    return ['x,y', ...data.points.map((p) => `${p.x},${p.y}`)].join('\n');
  }
  if (chartType === 'box' && data.boxes) {
    return [
      'group,min,q1,median,q3,max,count',
      ...data.boxes.map((b) => `"${b.label}",${b.min},${b.q1},${b.median},${b.q3},${b.max},${b.count}`),
    ].join('\n');
  }
  if (chartType === 'correlation_heatmap' && data.columns && data.matrix) {
    const header = ['column', ...data.columns].join(',');
    const rows = data.matrix.map((row, idx) => `"${data.columns[idx]}",${row.join(',')}`);
    return [header, ...rows].join('\n');
  }
  if (chartType === 'missing_heatmap' && data.columns && data.buckets) {
    const header = ['slice', ...data.columns].join(',');
    const rows = data.buckets.map((b) => `"${b.label}",${b.values.join(',')}`);
    return [header, ...rows].join('\n');
  }
  return '';
}

function DashboardCard({ title, subtitle, chartType, data, theme, datasetId }) {
  const cardSvgRef = useRef(null);

  const exportSvg = () => {
    if (!cardSvgRef.current) return;
    const svgStr = new XMLSerializer().serializeToString(cardSvgRef.current);
    triggerDownload(new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' }), `${datasetId}_${chartType}.svg`);
  };

  const exportCsv = () => {
    const csv = buildCsvFromChartData(chartType, data);
    if (!csv) return;
    triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `${datasetId}_${chartType}.csv`);
  };

  return (
    <article className="rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface p-gutter-md flex flex-col gap-gutter-sm">
      <div className="flex items-start justify-between gap-gutter-sm">
        <div className="min-w-0">
          <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
            {title}
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted truncate">
            {subtitle}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={exportSvg}
            disabled={!data}
            className="px-2 py-0.5 rounded bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline font-mono text-mono-xs text-light-on-surface-muted dark:text-dark-on-surface-muted hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
          >
            SVG
          </button>
          <button
            type="button"
            onClick={exportCsv}
            disabled={!data}
            className="px-2 py-0.5 rounded bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline font-mono text-mono-xs text-light-on-surface-muted dark:text-dark-on-surface-muted hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
          >
            CSV
          </button>
        </div>
      </div>

      <VizCharts
        chartType={chartType}
        data={data}
        theme={theme}
        svgRef={cardSvgRef}
        heightClass="h-[200px]"
      />
    </article>
  );
}

/**
 * VisualizationSection — Multi-chart Dashboard overview + Custom Chart Builder.
 */
function VisualizationSection({ dataset, theme }) {
  const customSvgRef = useRef(null);

  const [mode, setMode] = useState('dashboard'); // 'dashboard' | 'custom'
  const [columnsMeta, setColumnsMeta] = useState([]);

  // Dashboard 4-chart state
  const [dashboardCharts, setDashboardCharts] = useState([]);
  const [isLoadingDashboard, setIsLoadingDashboard] = useState(false);

  // Custom builder state
  const [chartType, setChartType] = useState('histogram');
  const [xColumn, setXColumn] = useState('');
  const [yColumn, setYColumn] = useState('');
  const [aggregation, setAggregation] = useState('COUNT');
  const [filters, setFilters] = useState([]);
  const [appliedFilters, setAppliedFilters] = useState([]);
  const [vizResult, setVizResult] = useState(null);
  const [isLoadingCustom, setIsLoadingCustom] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Load schema columns once per dataset
  useEffect(() => {
    if (!dataset) return;
    let isMounted = true;
    setFilters([]);
    setAppliedFilters([]);

    fetchDatasetSchema(dataset.id, dataset.source)
      .then((schema) => {
        if (!isMounted) return;
        const cols = schema.columns || [];
        setColumnsMeta(cols);

        const numCols = cols.filter((c) => c.category === 'numerical');
        const catCols = cols.filter((c) => c.category === 'categorical');
        const firstNum = numCols[0]?.name || '';
        const secondNum = numCols[1]?.name || firstNum;
        const firstCat = pickBestCategorical(catCols, cols);

        setXColumn(firstNum || firstCat);
        setYColumn(secondNum || firstNum);
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [dataset]);

  // Fetch 4 complementary charts for Dashboard mode
  useEffect(() => {
    if (!dataset || columnsMeta.length === 0 || mode !== 'dashboard') return;
    let isMounted = true;
    setIsLoadingDashboard(true);
    setErrorMessage('');

    const numCols = columnsMeta.filter((c) => c.category === 'numerical');
    const catCols = columnsMeta.filter((c) => c.category === 'categorical');
    const firstNum = numCols[0]?.name || null;
    const secondNum = numCols[1]?.name || null;
    const firstCat = pickBestCategorical(catCols, columnsMeta) || null;
    const secondCat =
      catCols.find((c) => c.name !== firstCat && !/(^|_)id$/i.test(c.name))?.name || firstCat;

    const specs = [
      firstNum
        ? {
            title: `Distribution of ${firstNum}`,
            subtitle: 'Histogram showing how values are spread across ranges',
            payload: { chart_type: 'histogram', x_column: firstNum, bins: 10, filters: appliedFilters },
          }
        : {
            title: `Counts by ${firstCat}`,
            subtitle: 'Frequency breakdown across categories',
            payload: { chart_type: 'bar', x_column: firstCat, aggregation: 'COUNT', filters: appliedFilters },
          },
      {
        title: `Records by ${firstCat}`,
        subtitle: 'Category counts compared side-by-side',
        payload: { chart_type: 'bar', x_column: firstCat, aggregation: 'COUNT', filters: appliedFilters },
      },
      firstNum
        ? {
            title: `Outliers & Spread: ${firstNum}`,
            subtitle: firstCat && firstCat !== firstNum
              ? `Min, quartiles, and median grouped by ${firstCat}`
              : 'Min, quartiles (Q1/Q3), median, and max',
            payload: {
              chart_type: 'box',
              x_column: firstCat && firstCat !== firstNum ? firstCat : null,
              y_column: firstNum,
              filters: appliedFilters,
            },
          }
        : {
            title: `Share of ${secondCat}`,
            subtitle: 'Proportional breakdown',
            payload: { chart_type: 'pie', x_column: secondCat, aggregation: 'COUNT', filters: appliedFilters },
          },
      numCols.length >= 2 && secondNum
        ? {
            title: `${firstNum} vs ${secondNum}`,
            subtitle: 'Scatter plot showing relationship between two numeric fields',
            payload: { chart_type: 'scatter', x_column: firstNum, y_column: secondNum, filters: appliedFilters },
          }
        : {
            title: `Proportions of ${secondCat}`,
            subtitle: 'Donut chart showing share of each category',
            payload: { chart_type: 'pie', x_column: secondCat, aggregation: 'COUNT', filters: appliedFilters },
          },
    ];

    Promise.all(
      specs.map((spec) =>
        fetchVisualizationData(dataset.id, spec.payload, dataset.source).then((res) => ({
          ...spec,
          chartType: spec.payload.chart_type,
          data: res.data,
        }))
      )
    )
      .then((results) => {
        if (isMounted) setDashboardCharts(results);
      })
      .catch((error) => {
        if (isMounted) {
          setErrorMessage(error instanceof Error ? error.message : 'Failed to load dashboard charts.');
        }
      })
      .finally(() => {
        if (isMounted) setIsLoadingDashboard(false);
      });

    return () => {
      isMounted = false;
    };
  }, [dataset, columnsMeta, mode, appliedFilters]);

  // Fetch single chart for Custom Builder mode
  const runCustomVisualization = useCallback(() => {
    if (!dataset || columnsMeta.length === 0 || mode !== 'custom') return;
    setIsLoadingCustom(true);
    setErrorMessage('');

    fetchVisualizationData(
      dataset.id,
      {
        chart_type: chartType,
        x_column: xColumn || null,
        y_column: yColumn || null,
        aggregation,
        bins: 12,
        filters: appliedFilters,
      },
      dataset.source
    )
      .then((res) => setVizResult(res))
      .catch((error) => {
        setErrorMessage(error instanceof Error ? error.message : 'Failed to generate visualization.');
      })
      .finally(() => setIsLoadingCustom(false));
  }, [dataset, columnsMeta.length, mode, chartType, xColumn, yColumn, aggregation, appliedFilters]);

  useEffect(() => {
    runCustomVisualization();
  }, [runCustomVisualization]);

  const handleChartTypeChange = (nextType) => {
    setVizResult(null);
    setChartType(nextType);
    const numCols = columnsMeta.filter((c) => c.category === 'numerical');
    const catCols = columnsMeta.filter((c) => c.category === 'categorical');
    const dtCols = columnsMeta.filter((c) => c.category === 'datetime');
    const bestCat = pickBestCategorical(catCols, columnsMeta);

    if (nextType === 'histogram' && numCols[0]) {
      setXColumn(numCols[0].name);
    } else if (nextType === 'bar' || nextType === 'pie') {
      if (bestCat) setXColumn(bestCat);
      if (numCols[0]) setYColumn(numCols[0].name);
    } else if (nextType === 'line') {
      setXColumn(dtCols[0]?.name || bestCat || columnsMeta[0]?.name || '');
      if (numCols[0]) setYColumn(numCols[0].name);
    } else if (nextType === 'scatter') {
      if (numCols[0]) setXColumn(numCols[0].name);
      if (numCols[1]) setYColumn(numCols[1].name);
    } else if (nextType === 'box') {
      setXColumn(bestCat || '');
      if (numCols[0]) setYColumn(numCols[0].name);
    }
  };

  const handleExportCustomSvg = () => {
    if (!customSvgRef.current) return;
    const svgStr = new XMLSerializer().serializeToString(customSvgRef.current);
    triggerDownload(new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' }), `${dataset.id}_${chartType}.svg`);
  };

  const handleExportCustomPng = () => {
    if (!customSvgRef.current) return;
    const svgStr = new XMLSerializer().serializeToString(customSvgRef.current);
    const url = URL.createObjectURL(new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' }));
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1280;
      canvas.height = 480;
      canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((pngBlob) => {
        if (pngBlob) triggerDownload(pngBlob, `${dataset.id}_${chartType}.png`);
      }, 'image/png');
    };
    img.src = url;
  };

  const handleExportCustomCsv = () => {
    const csv = buildCsvFromChartData(chartType, vizResult?.data);
    if (csv) triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `${dataset.id}_${chartType}_data.csv`);
  };

  const showXAxis = ['histogram', 'bar', 'line', 'scatter', 'box', 'pie'].includes(chartType);
  const showYAxis = ['bar', 'line', 'scatter', 'box'].includes(chartType);
  const showAggregation = ['bar', 'line'].includes(chartType);

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Header + Mode Switcher */}
      <section className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-0.5">
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Visualizations
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
            {dataset.name} &bull; Multi-chart overview or custom DuckDB chart builder
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <div className="inline-flex items-center p-0.5 rounded bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline">
            <button
              type="button"
              onClick={() => setMode('dashboard')}
              className={`inline-flex items-center gap-1.5 px-gutter-md py-1 rounded-sm font-label text-label-sm cursor-pointer ${
                mode === 'dashboard'
                  ? 'bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface border border-light-outline dark:border-dark-outline'
                  : 'text-light-on-surface-muted dark:text-dark-on-surface-muted border border-transparent'
              }`}
            >
              <LuLayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Overview Dashboard</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('custom')}
              className={`inline-flex items-center gap-1.5 px-gutter-md py-1 rounded-sm font-label text-label-sm cursor-pointer ${
                mode === 'custom'
                  ? 'bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface border border-light-outline dark:border-dark-outline'
                  : 'text-light-on-surface-muted dark:text-dark-on-surface-muted border border-transparent'
              }`}
            >
              <LuSlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Custom Chart</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              const defaultCol = columnsMeta[0]?.name || '';
              if (defaultCol) setFilters((prev) => [...prev, { column: defaultCol, operator: '=', value: '' }]);
            }}
            className="inline-flex items-center gap-1.5 px-gutter-md py-1.5 rounded bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:border-teal-accent dark:hover:border-teal-accent-bright cursor-pointer"
          >
            <LuPlus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add Filter</span>
          </button>
        </div>
      </section>

      {/* Filter Bar (Applies to both Dashboard and Custom modes) */}
      {filters.length > 0 && (
        <section className="p-gutter-md rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface flex flex-col gap-gutter-xs">
          {filters.map((flt, idx) => (
            <div key={idx} className="flex flex-wrap items-center gap-gutter-sm">
              <LuFilter className="w-3.5 h-3.5 text-light-on-surface-muted dark:text-dark-on-surface-muted shrink-0" aria-hidden="true" />
              <select
                value={flt.column}
                onChange={(e) =>
                  setFilters((prev) => prev.map((item, i) => (i === idx ? { ...item, column: e.target.value } : item)))
                }
                className="px-gutter-sm py-1 rounded bg-light-canvas dark:bg-dark-canvas border border-light-outline dark:border-dark-outline font-mono text-mono-xs text-light-on-surface dark:text-dark-on-surface"
              >
                {columnsMeta.map((col) => (
                  <option key={col.name} value={col.name}>
                    {col.name}
                  </option>
                ))}
              </select>
              <select
                value={flt.operator}
                onChange={(e) =>
                  setFilters((prev) => prev.map((item, i) => (i === idx ? { ...item, operator: e.target.value } : item)))
                }
                className="px-gutter-sm py-1 rounded bg-light-canvas dark:bg-dark-canvas border border-light-outline dark:border-dark-outline font-mono text-mono-xs text-light-on-surface dark:text-dark-on-surface"
              >
                {OPERATORS.map((op) => (
                  <option key={op} value={op}>
                    {op}
                  </option>
                ))}
              </select>
              {flt.operator !== 'IS NOT NULL' && (
                <input
                  type="text"
                  placeholder="Value..."
                  value={flt.value}
                  onChange={(e) =>
                    setFilters((prev) => prev.map((item, i) => (i === idx ? { ...item, value: e.target.value } : item)))
                  }
                  className="px-gutter-sm py-1 rounded bg-light-canvas dark:bg-dark-canvas border border-light-outline dark:border-dark-outline font-mono text-mono-xs text-light-on-surface dark:text-dark-on-surface"
                />
              )}
              <button
                type="button"
                onClick={() => {
                  const next = filters.filter((_, i) => i !== idx);
                  setFilters(next);
                  if (next.length === 0) {
                    setAppliedFilters([]);
                  }
                }}
                aria-label="Remove filter"
                className="p-1 rounded text-light-on-surface-muted dark:text-dark-on-surface-muted hover:text-light-error dark:hover:text-dark-error cursor-pointer"
              >
                <LuTrash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
          <div className="flex items-center gap-gutter-sm mt-1">
            <button
              type="button"
              onClick={() => setAppliedFilters(filters)}
              className="px-gutter-md py-1 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm hover:opacity-90 cursor-pointer"
            >
              Apply Filters
            </button>
            <button
              type="button"
              onClick={() => {
                setFilters([]);
                setAppliedFilters([]);
              }}
              className="px-gutter-md py-1 rounded bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted cursor-pointer"
            >
              Clear
            </button>
          </div>
        </section>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="p-gutter-sm rounded bg-light-error-container dark:bg-dark-error-container font-mono text-mono-xs text-light-on-error-container dark:text-dark-on-error-container"
        >
          {errorMessage}
        </div>
      )}

      {/* MODE 1: 2x2 OVERVIEW DASHBOARD */}
      {mode === 'dashboard' && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md">
          {isLoadingDashboard
            ? Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-[268px] rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface animate-pulse"
                />
              ))
            : dashboardCharts.map((chart, idx) => (
                <DashboardCard
                  key={`${chart.chartType}-${idx}`}
                  title={chart.title}
                  subtitle={chart.subtitle}
                  chartType={chart.chartType}
                  data={chart.data}
                  theme={theme}
                  datasetId={dataset.id}
                />
              ))}
        </section>
      )}

      {/* MODE 2: CUSTOM CHART BUILDER */}
      {mode === 'custom' && (
        <div className="flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex flex-wrap items-center gap-gutter-xs">
              {CHART_TYPES.map((ct) => {
                const Icon = ct.icon;
                const isActive = chartType === ct.id;
                return (
                  <button
                    key={ct.id}
                    type="button"
                    onClick={() => handleChartTypeChange(ct.id)}
                    className={`inline-flex items-center gap-1.5 px-gutter-sm py-1.5 rounded font-label text-label-sm border transition-colors duration-state-change cursor-pointer ${
                      isActive
                        ? 'bg-light-primary-container dark:bg-dark-primary-container border-teal-accent/40 dark:border-teal-accent-bright/40 text-light-on-primary-container dark:text-dark-on-primary-container'
                        : 'bg-light-surface dark:bg-dark-surface border-light-outline dark:border-dark-outline text-light-on-surface-muted dark:text-dark-on-surface-muted hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{ct.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-gutter-xs">
              <button
                type="button"
                onClick={handleExportCustomSvg}
                disabled={!vizResult}
                className="inline-flex items-center gap-1 px-gutter-sm py-1 rounded bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline font-label text-label-sm text-light-on-surface dark:text-dark-on-surface cursor-pointer"
              >
                <LuDownload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>SVG</span>
              </button>
              <button
                type="button"
                onClick={handleExportCustomPng}
                disabled={!vizResult}
                className="inline-flex items-center gap-1 px-gutter-sm py-1 rounded bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline font-label text-label-sm text-light-on-surface dark:text-dark-on-surface cursor-pointer"
              >
                <LuDownload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>PNG</span>
              </button>
              <button
                type="button"
                onClick={handleExportCustomCsv}
                disabled={!vizResult}
                className="inline-flex items-center gap-1 px-gutter-sm py-1 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm cursor-pointer"
              >
                <LuDownload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>CSV</span>
              </button>
            </div>
          </div>

          {(showXAxis || showYAxis || showAggregation) && (
            <div className="p-gutter-md rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface flex flex-wrap items-end gap-gutter-md">
              {showXAxis && (
                <label className="flex flex-col gap-1 min-w-[180px]">
                  <span className="font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                    {chartType === 'box' ? 'Group By (Optional X)' : 'X Axis'}
                  </span>
                  <select
                    value={xColumn}
                    onChange={(e) => setXColumn(e.target.value)}
                    className="px-gutter-sm py-1.5 rounded bg-light-canvas dark:bg-dark-canvas border border-light-outline dark:border-dark-outline font-mono text-mono-xs text-light-on-surface dark:text-dark-on-surface"
                  >
                    {chartType === 'box' && <option value="">None (All rows)</option>}
                    {columnsMeta.map((col) => (
                      <option key={col.name} value={col.name}>
                        {col.name} ({col.category})
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {showYAxis && (
                <label className="flex flex-col gap-1 min-w-[180px]">
                  <span className="font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                    Y Axis
                  </span>
                  <select
                    value={yColumn}
                    onChange={(e) => setYColumn(e.target.value)}
                    disabled={showAggregation && aggregation === 'COUNT'}
                    className="px-gutter-sm py-1.5 rounded bg-light-canvas dark:bg-dark-canvas border border-light-outline dark:border-dark-outline font-mono text-mono-xs text-light-on-surface dark:text-dark-on-surface disabled:opacity-50"
                  >
                    {columnsMeta.map((col) => (
                      <option key={col.name} value={col.name}>
                        {col.name} ({col.category})
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {showAggregation && (
                <label className="flex flex-col gap-1 min-w-[120px]">
                  <span className="font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                    Aggregation
                  </span>
                  <select
                    value={aggregation}
                    onChange={(e) => setAggregation(e.target.value)}
                    className="px-gutter-sm py-1.5 rounded bg-light-canvas dark:bg-dark-canvas border border-light-outline dark:border-dark-outline font-mono text-mono-xs text-light-on-surface dark:text-dark-on-surface"
                  >
                    {AGGREGATIONS.map((agg) => (
                      <option key={agg} value={agg}>
                        {agg}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          )}

          <div className="rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface p-gutter-md">
            {isLoadingCustom ? (
              <div className="h-[260px] rounded bg-light-surface-subtle dark:bg-dark-surface-subtle animate-pulse" />
            ) : (
              <VizCharts
                chartType={chartType}
                data={vizResult?.data}
                theme={theme}
                svgRef={customSvgRef}
                heightClass="h-[400px]"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default VisualizationSection;
