import { useEffect, useState } from 'react';
import CapabilityPillars from '../components/CapabilityPillars';
import FileDropzone from '../components/FileDropzone';
import Footer from '../components/Footer';
import Header from '../components/Header';
import SampleDatasetChips from '../components/SampleDatasetChips';
import {
  fetchSampleDatasets,
  loadSampleDataset,
  PLACEHOLDER_SAMPLES,
  uploadDataset,
} from '../services/datasetApi';

/**
 * HomePage — Primary landing and dataset ingestion view for DataPeek.
 */
function HomePage({ theme, onThemeChange, onProceed }) {
  const [samples, setSamples] = useState(PLACEHOLDER_SAMPLES);
  const [selectedDataset, setSelectedDataset] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [activeSampleId, setActiveSampleId] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    let isMounted = true;
    fetchSampleDatasets()
      .then((loadedSamples) => {
        if (isMounted && loadedSamples.length > 0) {
          setSamples(loadedSamples);
        }
      })
      .catch(() => {
        // Keep fallback sample list if backend is not running yet
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleSampleJump = () => {
    const target = document.getElementById('sample-datasets');
    target?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleFileSelect = async (file, source) => {
    setIsLoading(true);
    setErrorMessage('');
    setActiveSampleId(null);
    const prefix = source === 'drop' ? 'Loaded' : 'Selected';
    setStatusMessage(`${prefix}: ${file.name} — uploading & profiling schema...`);

    try {
      const dataset = await uploadDataset(file);
      setSelectedDataset(dataset);
      setStatusMessage(
        `${prefix}: ${dataset.name} (${dataset.size_label}, ${dataset.rows.toLocaleString()} rows, ${dataset.columns} cols)`
      );
    } catch (error) {
      setSelectedDataset(null);
      setStatusMessage('');
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to upload dataset.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectSample = async (sample) => {
    setIsLoading(true);
    setErrorMessage('');
    setActiveSampleId(sample.id);
    setStatusMessage(`Loading sample: ${sample.name}...`);

    try {
      const dataset = await loadSampleDataset(sample.id);
      setSelectedDataset(dataset);
      setStatusMessage(
        `Sample ready: ${dataset.name} (${dataset.size_label}, ${dataset.rows.toLocaleString()} rows, ${dataset.columns} cols)`
      );
    } catch (error) {
      setSelectedDataset(null);
      setStatusMessage('');
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to load sample dataset.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        theme={theme}
        onThemeChange={onThemeChange}
        onSampleJump={handleSampleJump}
      />

      <main className="flex-1 flex flex-col justify-center">
        <div className="w-full max-w-4xl mx-auto px-page-margin py-section flex flex-col gap-section">
          {/* Hero Heading */}
          <section className="text-center flex flex-col items-center gap-gutter-md">
            <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface dark:text-dark-on-surface text-balance max-w-2xl">
              Inspect, profile, and audit datasets in seconds.
            </h1>
            <p className="font-body text-body-md text-light-on-surface-muted dark:text-dark-on-surface-muted text-pretty max-w-xl">
              Drop a CSV to explore records, check data quality, run SQL, and compare distributions.
            </p>
          </section>

          {/* Primary Interactive Dropzone & Sample Datasets */}
          <section aria-label="CSV Upload">
            <FileDropzone
              onFileSelect={handleFileSelect}
              onProceed={onProceed}
              selectedDataset={selectedDataset}
              statusMessage={statusMessage}
              errorMessage={errorMessage}
              isLoading={isLoading}
            />

            <SampleDatasetChips
              samples={samples}
              activeSampleId={activeSampleId}
              onSelectSample={handleSelectSample}
            />
          </section>

          {/* 3 Concise Capability Pillars */}
          <CapabilityPillars />
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default HomePage;
