import { useCallback, useEffect, useState } from 'react';
import ColumnStatsPanel from '../components/workspace/ColumnStatsPanel';
import OverviewSection from '../components/workspace/OverviewSection';
import QualitySection from '../components/workspace/QualitySection';
import ReportsSection from '../components/workspace/ReportsSection';
import SchemaSection from '../components/workspace/SchemaSection';
import SectionPlaceholder from '../components/workspace/SectionPlaceholder';
import SqlExplorerSection from '../components/workspace/SqlExplorerSection';
import VisualizationSection from '../components/workspace/VisualizationSection';
import WorkspaceSidebar from '../components/workspace/WorkspaceSidebar';
import WorkspaceTopBar from '../components/workspace/WorkspaceTopBar';
import {
  fetchColumnStats,
  fetchDatasetOverview,
  uploadDataset,
} from '../services/datasetApi';

const SECTION_PLACEHOLDERS = {
  compare: {
    title: 'Compare Datasets',
    description:
      'Side-by-side schema diffs, distribution drift detection, and missingness comparison across dataset versions or splits.',
  },
  settings: {
    title: 'Settings',
    description:
      'Workspace preferences, upload limits, and DuckDB analytical engine configuration.',
  },
};

/**
 * WorkspacePage — Main analytical shell with top dataset tabs, collapsible left rail,
 * central workspace panel, and full-height right side panel when inspecting schema columns.
 */
function WorkspacePage({
  datasets,
  activeDatasetKey,
  onSelectDataset,
  onAddDataset,
  onCloseDataset,
  onGoHome,
  theme,
  onThemeChange,
}) {
  const [activeSection, setActiveSection] = useState('overview');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  const [overview, setOverview] = useState(null);
  const [isLoadingOverview, setIsLoadingOverview] = useState(false);
  const [overviewError, setOverviewError] = useState('');

  const [selectedColumn, setSelectedColumn] = useState(null);
  const [columnStats, setColumnStats] = useState(null);
  const [isLoadingStats, setIsLoadingStats] = useState(false);
  const [statsError, setStatsError] = useState('');

  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const activeDataset =
    datasets.find((d) => `${d.source}:${d.id}` === activeDatasetKey) || datasets[0];

  useEffect(() => {
    if (!activeDataset) return;
    let isMounted = true;
    setIsLoadingOverview(true);
    setOverviewError('');

    fetchDatasetOverview(activeDataset.id, activeDataset.source)
      .then((data) => {
        if (isMounted) {
          setOverview(data);
        }
      })
      .catch((error) => {
        if (isMounted) {
          setOverview(null);
          setOverviewError(
            error instanceof Error ? error.message : 'Failed to load dataset overview.'
          );
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsLoadingOverview(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [activeDataset]);

  useEffect(() => {
    if (activeSection !== 'schema' || !activeDataset || !selectedColumn) {
      return;
    }
    let isMounted = true;
    setIsLoadingStats(true);
    setStatsError('');

    fetchColumnStats(activeDataset.id, selectedColumn, activeDataset.source)
      .then((data) => {
        if (isMounted) {
          setColumnStats(data);
        }
      })
      .catch((error) => {
        if (isMounted) {
          setColumnStats(null);
          setStatsError(
            error instanceof Error ? error.message : 'Failed to load column statistics.'
          );
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsLoadingStats(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [activeSection, activeDataset, selectedColumn]);

  const handleSelectColumn = useCallback((colName) => {
    setSelectedColumn(colName);
    if (!colName) {
      setColumnStats(null);
    }
  }, []);

  const handleUploadFromTopBar = async (file) => {
    setIsUploading(true);
    setUploadError('');
    try {
      const uploaded = await uploadDataset(file);
      onAddDataset(uploaded);
      setActiveSection('overview');
    } catch (error) {
      setUploadError(
        error instanceof Error ? error.message : 'Failed to upload CSV file.'
      );
    } finally {
      setIsUploading(false);
    }
  };

  const placeholderMeta = SECTION_PLACEHOLDERS[activeSection];

  return (
    <div className="h-screen overflow-hidden flex flex-col bg-light-canvas dark:bg-dark-canvas">
      <WorkspaceTopBar
        datasets={datasets}
        activeDatasetKey={activeDatasetKey}
        onSelectDataset={onSelectDataset}
        onCloseDataset={onCloseDataset}
        onUploadFile={handleUploadFromTopBar}
        onGoHome={onGoHome}
        theme={theme}
        onThemeChange={onThemeChange}
        isUploading={isUploading}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <WorkspaceSidebar
          activeSection={activeSection}
          onSelectSection={setActiveSection}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        />

        <main
          className={`flex-1 min-w-0 h-full flex flex-col ${
            activeSection === 'sql'
              ? 'overflow-hidden'
              : 'p-gutter-xl gap-gutter-xl overflow-y-auto'
          }`}
        >
          {uploadError && (
            <div
              role="alert"
              className="px-gutter-md py-gutter-sm rounded bg-light-error-container dark:bg-dark-error-container border border-light-outline dark:border-dark-outline text-light-on-error-container dark:text-dark-on-error-container font-mono text-mono-xs"
            >
              {uploadError}
            </div>
          )}

          {activeSection === 'overview' ? (
            <OverviewSection
              overview={overview}
              isLoading={isLoadingOverview}
              errorMessage={overviewError}
            />
          ) : activeSection === 'schema' ? (
            <SchemaSection
              dataset={activeDataset}
              selectedColumn={selectedColumn}
              onSelectColumn={handleSelectColumn}
              theme={theme}
            />
          ) : activeSection === 'quality' ? (
            <QualitySection dataset={activeDataset} />
          ) : activeSection === 'sql' ? (
            <SqlExplorerSection dataset={activeDataset} />
          ) : activeSection === 'visualizations' ? (
            <VisualizationSection dataset={activeDataset} theme={theme} />
          ) : activeSection === 'reports' ? (
            <ReportsSection
              dataset={activeDataset}
              onNavigateSection={setActiveSection}
            />
          ) : (
            <SectionPlaceholder
              title={placeholderMeta?.title || 'Module'}
              description={placeholderMeta?.description || ''}
            />
          )}
        </main>

        {activeSection === 'schema' && (
          <ColumnStatsPanel
            columnStats={columnStats}
            isLoading={isLoadingStats}
            errorMessage={statsError}
          />
        )}
      </div>
    </div>
  );
}

export default WorkspacePage;
