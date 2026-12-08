import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LuArrowDown,
  LuArrowUp,
  LuArrowUpDown,
  LuCheck,
  LuChevronDown,
  LuChevronUp,
  LuColumns3,
  LuCopy,
  LuDownload,
  LuFilter,
  LuHistory,
  LuPin,
  LuPlay,
  LuPlus,
  LuRotateCcw,
  LuSearch,
  LuTerminal,
  LuTrash2,
} from 'react-icons/lu';
import {
  exportDatasetExplorerCsv,
  queryDatasetExplorer,
} from '../../services/datasetApi';

const OPERATORS = ['=', '!=', '>', '<', '>=', '<=', 'CONTAINS', 'IS NULL', 'IS NOT NULL'];
const PAGE_SIZES = [25, 50, 100];

/**
 * SqlExplorerSection — Server-side paginated Data Explorer with search, filters,
 * column hide/reorder/pin, cell/row copy, CSV export, and a live SQL Query Window.
 */
function SqlExplorerSection({ dataset }) {
  const sqlTextareaRef = useRef(null);

  // Query state
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [sortBy, setSortBy] = useState(null);
  const [sortDir, setSortDir] = useState('asc');
  const [filters, setFilters] = useState([]);
  const [appliedFilters, setAppliedFilters] = useState([]);
  const [showFilters, setShowFilters] = useState(false);

  // Custom SQL state
  const [sqlText, setSqlText] = useState('SELECT *\nFROM dataset;');
  const [activeSqlQuery, setActiveSqlQuery] = useState(null);
  const [queryHistory, setQueryHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const [isSqlCollapsed, setIsSqlCollapsed] = useState(false);

  // Result state
  const [result, setResult] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Column management (order, hidden, pinned)
  const [columnOrder, setColumnOrder] = useState([]);
  const [hiddenColumns, setHiddenColumns] = useState([]);
  const [pinnedColumns, setPinnedColumns] = useState([]);
  const [showColumnMenu, setShowColumnMenu] = useState(false);

  // Selection & Copy feedback
  const [selectedRows, setSelectedRows] = useState([]);
  const [copyFeedback, setCopyFeedback] = useState('');

  // Reset state when dataset changes
  useEffect(() => {
    setPage(1);
    setSearchInput('');
    setAppliedSearch('');
    setSortBy(null);
    setSortDir('asc');
    setFilters([]);
    setAppliedFilters([]);
    setActiveSqlQuery(null);
    setSqlText('SELECT *\nFROM dataset;');
    setColumnOrder([]);
    setHiddenColumns([]);
    setPinnedColumns([]);
    setSelectedRows([]);
  }, [dataset?.id, dataset?.source]);

  const executeQuery = useCallback(() => {
    if (!dataset) return;
    setIsLoading(true);
    setErrorMessage('');

    queryDatasetExplorer(
      dataset.id,
      {
        page,
        page_size: pageSize,
        search: appliedSearch || null,
        sort_by: sortBy,
        sort_dir: sortDir,
        filters: appliedFilters,
        sql_query: activeSqlQuery,
      },
      dataset.source
    )
      .then((res) => {
        setResult(res);
        setSelectedRows([]);
        if (!activeSqlQuery && res.generated_sql) {
          setSqlText(res.generated_sql);
        }
        const incomingNames = (res.columns || []).map((c) => c.name);
        setColumnOrder((prev) => {
          if (prev.length === 0) return incomingNames;
          const kept = prev.filter((name) => incomingNames.includes(name));
          const added = incomingNames.filter((name) => !kept.includes(name));
          return [...kept, ...added];
        });
      })
      .catch((error) => {
        setErrorMessage(
          error instanceof Error ? error.message : 'Failed to execute query.'
        );
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [
    dataset,
    page,
    pageSize,
    appliedSearch,
    sortBy,
    sortDir,
    appliedFilters,
    activeSqlQuery,
  ]);

  useEffect(() => {
    executeQuery();
  }, [executeQuery]);

  // Visible columns ordered with pinned columns first
  const visibleColumns = useMemo(() => {
    const colMap = new Map((result?.columns || []).map((c) => [c.name, c]));
    const ordered = columnOrder
      .filter((name) => colMap.has(name) && !hiddenColumns.includes(name))
      .map((name) => colMap.get(name));
    const pinned = ordered.filter((c) => pinnedColumns.includes(c.name));
    const unpinned = ordered.filter((c) => !pinnedColumns.includes(c.name));
    return [...pinned, ...unpinned];
  }, [result?.columns, columnOrder, hiddenColumns, pinnedColumns]);

  const showCopied = (msg) => {
    setCopyFeedback(msg);
    setTimeout(() => setCopyFeedback(''), 1800);
  };

  const handleCopyText = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      showCopied(label);
    } catch {
      showCopied('Clipboard unavailable');
    }
  };

  const handleCopySelectedRows = () => {
    if (selectedRows.length === 0 || !result?.rows) return;
    const cols = visibleColumns.map((c) => c.name);
    const header = cols.join('\t');
    const lines = selectedRows.map((rowIdx) => {
      const row = result.rows[rowIdx] || {};
      return cols.map((c) => (row[c] === null || row[c] === undefined ? '' : String(row[c]))).join('\t');
    });
    handleCopyText([header, ...lines].join('\n'), `Copied ${selectedRows.length} row(s)`);
  };

  const handleSort = (colName) => {
    if (activeSqlQuery) return; // Custom SQL controls its own ORDER BY
    setPage(1);
    if (sortBy === colName) {
      if (sortDir === 'asc') {
        setSortDir('desc');
      } else {
        setSortBy(null);
        setSortDir('asc');
      }
    } else {
      setSortBy(colName);
      setSortDir('asc');
    }
  };

  const handleMoveColumn = (colName, direction) => {
    setColumnOrder((prev) => {
      const idx = prev.indexOf(colName);
      if (idx === -1) return prev;
      const target = direction === 'up' ? idx - 1 : idx + 1;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const handleTogglePin = (colName) => {
    setPinnedColumns((prev) =>
      prev.includes(colName) ? prev.filter((c) => c !== colName) : [...prev, colName]
    );
  };

  const handleToggleHide = (colName) => {
    setHiddenColumns((prev) =>
      prev.includes(colName) ? prev.filter((c) => c !== colName) : [...prev, colName]
    );
  };

  const handleRunCustomSql = (queryOverride = null) => {
    const query = (queryOverride ?? sqlText).trim();
    if (!query) return;
    setPage(1);
    setActiveSqlQuery(query);
    setQueryHistory((prev) => {
      const filtered = prev.filter((q) => q !== query);
      return [query, ...filtered].slice(0, 10);
    });
  };

  const handleResetToExplorer = () => {
    setPage(1);
    setActiveSqlQuery(null);
    setAppliedSearch('');
    setSearchInput('');
    setFilters([]);
    setAppliedFilters([]);
    setSortBy(null);
    setSortDir('asc');
  };

  const handleDownloadCsv = async () => {
    try {
      const blob = await exportDatasetExplorerCsv(
        dataset.id,
        {
          search: appliedSearch || null,
          sort_by: sortBy,
          sort_dir: sortDir,
          filters: appliedFilters,
          sql_query: activeSqlQuery,
          selected_columns: visibleColumns.map((c) => c.name),
        },
        dataset.source
      );
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${dataset.id}_filtered.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to export CSV.'
      );
    }
  };

  const insertTokenIntoSql = (token) => {
    const el = sqlTextareaRef.current;
    if (!el) {
      setSqlText((prev) => `${prev} ${token}`);
      return;
    }
    const start = el.selectionStart ?? sqlText.length;
    const end = el.selectionEnd ?? sqlText.length;
    const next = sqlText.slice(0, start) + token + sqlText.slice(end);
    setSqlText(next);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    }, 0);
  };

  const rows = result?.rows || [];
  const totalRows = result?.total_rows ?? 0;
  const totalPages = result?.total_pages ?? 1;
  const startRow = totalRows === 0 ? 0 : (page - 1) * pageSize + 1;
  const endRow = Math.min(totalRows, page * pageSize);
  const allOnPageSelected = rows.length > 0 && selectedRows.length === rows.length;

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {/* Upper Central Area: Header + Scrollable Data Table */}
      <div className="flex-1 min-h-0 p-gutter-xl pb-gutter-md flex flex-col gap-gutter-md overflow-hidden">
        {/* Header */}
        <section className="shrink-0 flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-gutter-sm">
            <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
              SQL &amp; Data Explorer
            </h1>
            {activeSqlQuery && (
              <span className="px-gutter-sm py-0.5 rounded-sm bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-mono text-mono-xs">
                Custom SQL Active
              </span>
            )}
          </div>
          <p className="font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
            {dataset.name} &bull; Click any cell to copy &bull; Query or filter via DuckDB
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-xs">
          {copyFeedback && (
            <span className="inline-flex items-center gap-1 px-gutter-sm py-1 rounded-sm bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container font-mono text-mono-xs">
              <LuCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{copyFeedback}</span>
            </span>
          )}

          {selectedRows.length > 0 && (
            <button
              type="button"
              onClick={handleCopySelectedRows}
              className="inline-flex items-center gap-1.5 px-gutter-md py-1.5 rounded bg-light-surface dark:bg-dark-surface border border-teal-accent dark:border-teal-accent-bright font-label text-label-sm text-light-on-surface dark:text-dark-on-surface cursor-pointer"
            >
              <LuCopy className="w-3.5 h-3.5 text-teal-accent dark:text-teal-accent-bright" aria-hidden="true" />
              <span>Copy Selected ({selectedRows.length})</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleDownloadCsv}
            disabled={!result}
            className="inline-flex items-center gap-1.5 px-gutter-md py-1.5 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            <LuDownload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download CSV</span>
          </button>
        </div>
      </section>

      {/* Data Table Card */}
      <section className="flex-1 min-h-0 flex flex-col rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface overflow-hidden">
        {/* Toolbar */}
        <div className="px-gutter-lg py-gutter-md border-b border-light-outline dark:border-dark-outline flex flex-wrap items-center justify-between gap-gutter-md">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setActiveSqlQuery(null);
              setPage(1);
              setAppliedSearch(searchInput);
            }}
            className="flex items-center gap-gutter-xs flex-1 min-w-[220px] max-w-md"
          >
            <div className="relative w-full">
              <LuSearch
                className="w-4 h-4 text-light-on-surface-muted dark:text-dark-on-surface-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search values across all columns..."
                className="w-full pl-8 pr-gutter-md py-1.5 rounded bg-light-canvas dark:bg-dark-canvas border border-light-outline dark:border-dark-outline text-body-sm font-body text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-teal-accent dark:focus:border-teal-accent-bright"
              />
            </div>
            <button
              type="submit"
              className="px-gutter-md py-1.5 rounded bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:border-teal-accent dark:hover:border-teal-accent-bright cursor-pointer"
            >
              Search
            </button>
          </form>

          <div className="flex items-center gap-gutter-sm relative">
            <button
              type="button"
              onClick={() => setShowFilters((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-gutter-sm py-1.5 rounded border font-label text-label-sm cursor-pointer ${
                appliedFilters.length > 0 || showFilters
                  ? 'bg-light-primary-container dark:bg-dark-primary-container border-teal-accent/40 dark:border-teal-accent-bright/40 text-light-on-primary-container dark:text-dark-on-primary-container'
                  : 'bg-light-surface-subtle dark:bg-dark-surface-subtle border-light-outline dark:border-dark-outline text-light-on-surface dark:text-dark-on-surface'
              }`}
            >
              <LuFilter className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Filters{appliedFilters.length > 0 ? ` (${appliedFilters.length})` : ''}</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowColumnMenu((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-gutter-sm py-1.5 rounded bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:border-teal-accent dark:hover:border-teal-accent-bright cursor-pointer"
              >
                <LuColumns3 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  Columns ({visibleColumns.length}/{columnOrder.length})
                </span>
              </button>

              {showColumnMenu && (
                <div className="absolute right-0 mt-1 w-72 max-h-80 overflow-y-auto z-30 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface p-gutter-sm shadow-lg flex flex-col gap-1">
                  <div className="px-gutter-xs py-1 flex items-center justify-between border-b border-light-outline dark:border-dark-outline">
                    <span className="font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                      Hide, Reorder &amp; Pin
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setHiddenColumns([]);
                        setPinnedColumns([]);
                        setColumnOrder((result?.columns || []).map((c) => c.name));
                      }}
                      className="font-label text-label-sm text-teal-accent dark:text-teal-accent-bright cursor-pointer"
                    >
                      Reset
                    </button>
                  </div>
                  {columnOrder.map((colName, idx) => {
                    const isHidden = hiddenColumns.includes(colName);
                    const isPinned = pinnedColumns.includes(colName);
                    return (
                      <div
                        key={colName}
                        className="flex items-center justify-between gap-1 px-gutter-xs py-1 rounded hover:bg-light-surface-subtle dark:hover:bg-dark-surface-subtle"
                      >
                        <label className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={!isHidden}
                            onChange={() => handleToggleHide(colName)}
                            className="rounded-sm border-light-outline-strong dark:border-dark-outline-strong text-teal-accent"
                          />
                          <span className="font-mono text-mono-xs text-light-on-surface dark:text-dark-on-surface truncate">
                            {colName}
                          </span>
                        </label>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleTogglePin(colName)}
                            title={isPinned ? 'Unpin column' : 'Pin column left'}
                            className={`p-1 rounded cursor-pointer ${
                              isPinned
                                ? 'text-teal-accent dark:text-teal-accent-bright bg-light-primary-container dark:bg-dark-primary-container'
                                : 'text-light-on-surface-muted dark:text-dark-on-surface-muted hover:text-light-on-surface dark:hover:text-dark-on-surface'
                            }`}
                          >
                            <LuPin className="w-3 h-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveColumn(colName, 'up')}
                            title="Move left"
                            className="p-1 rounded text-light-on-surface-muted dark:text-dark-on-surface-muted disabled:opacity-30 cursor-pointer"
                          >
                            <LuArrowUp className="w-3 h-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === columnOrder.length - 1}
                            onClick={() => handleMoveColumn(colName, 'down')}
                            title="Move right"
                            className="p-1 rounded text-light-on-surface-muted dark:text-dark-on-surface-muted disabled:opacity-30 cursor-pointer"
                          >
                            <LuArrowDown className="w-3 h-3" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Filter Builder Drawer */}
        {showFilters && (
          <div className="px-gutter-lg py-gutter-md border-b border-light-outline dark:border-dark-outline bg-light-surface-subtle dark:bg-dark-surface-subtle flex flex-col gap-gutter-xs">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                Column Filters (auto-generates SQL below)
              </span>
              <button
                type="button"
                onClick={() => {
                  const firstCol = columnOrder[0] || '';
                  if (firstCol) {
                    setFilters((prev) => [...prev, { column: firstCol, operator: '=', value: '' }]);
                  }
                }}
                className="inline-flex items-center gap-1 px-gutter-sm py-1 rounded bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline font-label text-label-sm text-light-on-surface dark:text-dark-on-surface cursor-pointer"
              >
                <LuPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Condition</span>
              </button>
            </div>

            {filters.map((flt, idx) => (
              <div key={idx} className="flex flex-wrap items-center gap-gutter-sm">
                <select
                  value={flt.column}
                  onChange={(e) =>
                    setFilters((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, column: e.target.value } : item))
                    )
                  }
                  className="px-gutter-sm py-1 rounded bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline font-mono text-mono-xs text-light-on-surface dark:text-dark-on-surface"
                >
                  {columnOrder.map((colName) => (
                    <option key={colName} value={colName}>
                      {colName}
                    </option>
                  ))}
                </select>
                <select
                  value={flt.operator}
                  onChange={(e) =>
                    setFilters((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, operator: e.target.value } : item))
                    )
                  }
                  className="px-gutter-sm py-1 rounded bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline font-mono text-mono-xs text-light-on-surface dark:text-dark-on-surface"
                >
                  {OPERATORS.map((op) => (
                    <option key={op} value={op}>
                      {op}
                    </option>
                  ))}
                </select>
                {flt.operator !== 'IS NULL' && flt.operator !== 'IS NOT NULL' && (
                  <input
                    type="text"
                    placeholder="Value..."
                    value={flt.value}
                    onChange={(e) =>
                      setFilters((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, value: e.target.value } : item))
                      )
                    }
                    className="px-gutter-sm py-1 rounded bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline font-mono text-mono-xs text-light-on-surface dark:text-dark-on-surface"
                  />
                )}
                <button
                  type="button"
                  onClick={() => {
                    const next = filters.filter((_, i) => i !== idx);
                    setFilters(next);
                    if (next.length === 0) {
                      setAppliedFilters([]);
                      setPage(1);
                    }
                  }}
                  className="p-1 text-light-on-surface-muted dark:text-dark-on-surface-muted hover:text-light-error dark:hover:text-dark-error cursor-pointer"
                >
                  <LuTrash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}

            {filters.length > 0 && (
              <div className="flex items-center gap-gutter-sm mt-1">
                <button
                  type="button"
                  onClick={() => {
                    setActiveSqlQuery(null);
                    setPage(1);
                    setAppliedFilters(filters);
                  }}
                  className="px-gutter-md py-1 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm cursor-pointer"
                >
                  Apply Filters
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFilters([]);
                    setAppliedFilters([]);
                    setPage(1);
                  }}
                  className="px-gutter-md py-1 rounded bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted cursor-pointer"
                >
                  Clear
                </button>
              </div>
            )}
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="mx-gutter-lg my-gutter-sm p-gutter-sm rounded bg-light-error-container dark:bg-dark-error-container font-mono text-mono-xs text-light-on-error-container dark:text-dark-on-error-container"
          >
            {errorMessage}
          </div>
        )}

        {/* Paginated Table */}
        <div className="flex-1 min-h-0 w-full overflow-auto">
          <table className="w-full border-collapse text-left">
            <thead className="sticky top-0 z-20 bg-light-surface-subtle dark:bg-dark-surface-subtle border-b border-light-outline dark:border-dark-outline">
              <tr>
                <th scope="col" className="w-10 px-gutter-md py-gutter-sm">
                  <input
                    type="checkbox"
                    checked={allOnPageSelected}
                    onChange={(e) =>
                      setSelectedRows(e.target.checked ? rows.map((_, i) => i) : [])
                    }
                    aria-label="Select all rows on page"
                    className="rounded-sm border-light-outline-strong dark:border-dark-outline-strong text-teal-accent"
                  />
                </th>
                {visibleColumns.map((col) => {
                  const isPinned = pinnedColumns.includes(col.name);
                  const isSorted = sortBy === col.name;
                  return (
                    <th
                      key={col.name}
                      scope="col"
                      onClick={() => handleSort(col.name)}
                      className={`px-gutter-md py-gutter-sm border-r last:border-r-0 border-light-outline dark:border-dark-outline whitespace-nowrap ${
                        !activeSqlQuery ? 'cursor-pointer select-none' : ''
                      } ${
                        isPinned
                          ? 'sticky left-0 z-20 bg-light-primary-container/80 dark:bg-dark-primary-container/80'
                          : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface flex items-center gap-1">
                          {isPinned && (
                            <LuPin className="w-3 h-3 text-teal-accent dark:text-teal-accent-bright" aria-hidden="true" />
                          )}
                          {col.name}
                        </span>
                        <div className="flex items-center gap-1">
                          <span className="px-1.5 py-0.5 rounded-sm bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline font-mono text-mono-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
                            {col.type}
                          </span>
                          {!activeSqlQuery &&
                            (isSorted ? (
                              sortDir === 'asc' ? (
                                <LuArrowUp className="w-3.5 h-3.5 text-teal-accent dark:text-teal-accent-bright" aria-hidden="true" />
                              ) : (
                                <LuArrowDown className="w-3.5 h-3.5 text-teal-accent dark:text-teal-accent-bright" aria-hidden="true" />
                              )
                            ) : (
                              <LuArrowUpDown className="w-3 h-3 text-light-on-surface-muted dark:text-dark-on-surface-muted opacity-50" aria-hidden="true" />
                            ))}
                        </div>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline dark:divide-dark-outline font-mono text-mono-sm">
              {isLoading ? (
                <tr>
                  <td
                    colSpan={visibleColumns.length + 1}
                    className="px-gutter-lg py-gutter-xl text-center font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted"
                  >
                    Executing query...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={visibleColumns.length + 1}
                    className="px-gutter-lg py-gutter-xl text-center font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted"
                  >
                    No matching rows found.
                  </td>
                </tr>
              ) : (
                rows.map((row, rowIdx) => {
                  const isSelected = selectedRows.includes(rowIdx);
                  return (
                    <tr
                      key={rowIdx}
                      aria-selected={isSelected}
                      className={
                        isSelected
                          ? 'bg-light-primary-container/40 dark:bg-dark-primary-container/25'
                          : 'hover:bg-light-surface-subtle dark:hover:bg-dark-surface-subtle'
                      }
                    >
                      <td className="w-10 px-gutter-md py-gutter-sm">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={(e) =>
                            setSelectedRows((prev) =>
                              e.target.checked
                                ? [...prev, rowIdx]
                                : prev.filter((i) => i !== rowIdx)
                            )
                          }
                          aria-label={`Select row ${rowIdx + 1}`}
                          className="rounded-sm border-light-outline-strong dark:border-dark-outline-strong text-teal-accent"
                        />
                      </td>
                      {visibleColumns.map((col) => {
                        const val = row[col.name];
                        const isNull = val === null || val === undefined || val === '';
                        const isNumeric = typeof val === 'number';
                        const isPinned = pinnedColumns.includes(col.name);
                        return (
                          <td
                            key={col.name}
                            onClick={() =>
                              handleCopyText(
                                isNull ? '' : String(val),
                                `Copied ${col.name}`
                              )
                            }
                            title="Click to copy cell"
                            className={`px-gutter-md py-gutter-sm border-r last:border-r-0 border-light-outline dark:border-dark-outline whitespace-nowrap cursor-copy ${
                              isPinned
                                ? 'sticky left-0 z-10 bg-light-surface dark:bg-dark-surface'
                                : ''
                            } ${
                              isNull
                                ? 'text-light-on-error-container dark:text-dark-on-error-container italic'
                                : isNumeric
                                  ? 'tabular-nums text-right text-light-on-surface dark:text-dark-on-surface'
                                  : 'text-light-on-surface dark:text-dark-on-surface'
                            }`}
                          >
                            {isNull ? 'NULL' : String(val)}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="shrink-0 px-gutter-lg py-gutter-sm border-t border-light-outline dark:border-dark-outline bg-light-surface-subtle dark:bg-dark-surface-subtle flex flex-wrap items-center justify-between gap-gutter-md">
          <span className="font-mono text-mono-xs text-light-on-surface-muted dark:text-dark-on-surface-muted tabular-nums">
            Showing {startRow.toLocaleString()}–{endRow.toLocaleString()} of{' '}
            {totalRows.toLocaleString()} rows
          </span>

          <div className="flex items-center gap-gutter-sm">
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              aria-label="Rows per page"
              className="px-gutter-sm py-1 rounded bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline font-mono text-mono-xs text-light-on-surface dark:text-dark-on-surface"
            >
              {PAGE_SIZES.map((sz) => (
                <option key={sz} value={sz}>
                  {sz} / page
                </option>
              ))}
            </select>

            <div className="flex items-center gap-gutter-xs">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-gutter-sm py-1 rounded bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline font-mono text-mono-xs text-light-on-surface dark:text-dark-on-surface disabled:opacity-40 cursor-pointer"
              >
                Prev
              </button>
              <span className="px-gutter-sm py-1 font-mono text-mono-xs text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-gutter-sm py-1 rounded bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline font-mono text-mono-xs text-light-on-surface dark:text-dark-on-surface disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </section>
      </div>

      {/* Fixed Bottom SQL Query Panel (Docked in Central Panel) */}
      <section
        aria-label="SQL Query Panel"
        className="shrink-0 border-t border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface px-gutter-xl py-gutter-md flex flex-col gap-gutter-sm"
      >
        <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <LuTerminal
              className="w-[18px] h-[18px] text-teal-accent dark:text-teal-accent-bright"
              aria-hidden="true"
            />
            <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
              SQL Query Window
            </h2>
            <span className="px-1.5 py-0.5 rounded-sm bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline font-mono text-mono-xs text-light-on-surface-muted dark:text-dark-on-surface-muted">
              FROM dataset
            </span>
            {result?.execution_ms && (
              <span className="px-1.5 py-0.5 rounded-sm bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container font-mono text-mono-xs tabular-nums">
                {result.execution_ms} ms
              </span>
            )}
          </div>

          <div className="flex items-center gap-gutter-xs">
            <button
              type="button"
              onClick={() => setShowHistory((prev) => !prev)}
              className="inline-flex items-center gap-1 px-gutter-sm py-1 rounded bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
            >
              <LuHistory className="w-3.5 h-3.5" aria-hidden="true" />
              <span>History ({queryHistory.length})</span>
            </button>
            <button
              type="button"
              onClick={handleResetToExplorer}
              className="inline-flex items-center gap-1 px-gutter-sm py-1 rounded bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
            >
              <LuRotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              onClick={() => handleRunCustomSql()}
              className="inline-flex items-center gap-1 px-gutter-md py-1 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm hover:opacity-90 cursor-pointer"
            >
              <LuPlay className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Run Query</span>
            </button>
            <button
              type="button"
              onClick={() => setIsSqlCollapsed((prev) => !prev)}
              aria-label={isSqlCollapsed ? 'Expand SQL panel' : 'Collapse SQL panel'}
              className="p-1 rounded text-light-on-surface-muted dark:text-dark-on-surface-muted hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-subtle dark:hover:bg-dark-surface-subtle cursor-pointer"
            >
              {isSqlCollapsed ? (
                <LuChevronUp className="w-4 h-4" aria-hidden="true" />
              ) : (
                <LuChevronDown className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </header>

        {!isSqlCollapsed && (
          <>
            {/* Quick Column Insert Chips */}
            {columnOrder.length > 0 && (
              <div className="flex flex-wrap items-center gap-1">
                <span className="font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted mr-1">
                  Columns:
                </span>
                {columnOrder.map((colName) => (
                  <button
                    key={colName}
                    type="button"
                    onClick={() => insertTokenIntoSql(colName)}
                    className="px-1.5 py-0.5 rounded-sm bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline font-mono text-mono-xs text-light-on-surface-muted dark:text-dark-on-surface-muted hover:border-teal-accent dark:hover:border-teal-accent-bright hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
                  >
                    {colName}
                  </button>
                ))}
              </div>
            )}

            <textarea
              ref={sqlTextareaRef}
              rows={6}
              value={sqlText}
              onChange={(e) => setSqlText(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                  e.preventDefault();
                  handleRunCustomSql();
                }
              }}
              spellCheck={false}
              aria-label="SQL Query Editor"
              className="w-full min-h-[140px] p-gutter-md rounded bg-light-canvas dark:bg-dark-canvas border border-light-outline dark:border-dark-outline font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-teal-accent dark:focus:border-teal-accent-bright resize-y"
            />

            {showHistory && (
              <div className="p-gutter-sm rounded bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-outline dark:border-dark-outline flex flex-col gap-1 max-h-28 overflow-y-auto">
                <span className="font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                  Recent Queries
                </span>
                {queryHistory.length === 0 ? (
                  <span className="font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted">
                    No custom SQL queries executed yet.
                  </span>
                ) : (
                  queryHistory.map((q, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setSqlText(q);
                        handleRunCustomSql(q);
                      }}
                      className="text-left px-gutter-sm py-1 rounded bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline font-mono text-mono-xs text-light-on-surface dark:text-dark-on-surface hover:border-teal-accent dark:hover:border-teal-accent-bright truncate cursor-pointer"
                    >
                      {q}
                    </button>
                  ))
                )}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

export default SqlExplorerSection;
