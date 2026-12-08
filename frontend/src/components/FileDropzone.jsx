import { useRef, useState } from 'react';
import { LuArrowRight, LuFileUp, LuFolder } from 'react-icons/lu';

/**
 * FileDropzone — Drag-and-drop and click/keyboard accessible CSV upload card.
 * Switches primary action button from "Browse CSV File" to "Proceed" once a dataset is ready.
 */
function FileDropzone({
  onFileSelect,
  onProceed,
  selectedDataset = null,
  statusMessage = '',
  errorMessage = '',
  isLoading = false,
  accept = '.csv',
}) {
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  const openFilePicker = () => {
    if (!isLoading) {
      inputRef.current?.click();
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openFilePicker();
    }
  };

  const handleInputChange = (event) => {
    const file = event.target.files?.[0];
    if (file) {
      onFileSelect(file, 'browse');
    }
    event.target.value = '';
  };

  const handleDragOver = (event) => {
    event.preventDefault();
    if (!isDragging) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer?.files?.[0];
    if (file && !isLoading) {
      onFileSelect(file, 'drop');
    }
  };

  const isDatasetReady = Boolean(selectedDataset) && !isLoading;

  return (
    <div
      id="csv-dropzone"
      role="button"
      tabIndex={0}
      onClick={openFilePicker}
      onKeyDown={handleKeyDown}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      aria-busy={isLoading}
      className={`group relative rounded-md bg-light-surface dark:bg-dark-surface border border-dashed p-section flex flex-col items-center justify-center text-center gap-gutter-lg cursor-pointer transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-accent dark:focus-visible:ring-teal-accent-bright ${
        isDragging
          ? 'border-teal-accent dark:border-teal-accent-bright bg-light-primary-container/30 dark:bg-dark-primary-container/20'
          : 'border-light-outline-strong dark:border-dark-outline-strong hover:border-teal-accent dark:hover:border-teal-accent-bright'
      }`}
    >
      <input
        ref={inputRef}
        id="csv-file-input"
        type="file"
        accept={accept}
        className="sr-only"
        onChange={handleInputChange}
      />

      <div className="w-11 h-11 rounded-md bg-light-primary-container dark:bg-dark-primary-container border border-light-outline dark:border-dark-outline flex items-center justify-center text-teal-accent dark:text-teal-accent-bright">
        <LuFileUp className="w-6 h-6" aria-hidden="true" />
      </div>

      <div className="flex flex-col items-center gap-gutter-xs">
        <p className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
          Drag and drop a CSV file here, or click to browse
        </p>
        <p className="font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted flex items-center gap-gutter-sm">
          <span>CSV files up to 50 MB</span>
          <span aria-hidden="true">&bull;</span>
          <span>Fast DuckDB-backed inspection</span>
        </p>
      </div>

      <div className="flex items-center gap-gutter-md">
        {isDatasetReady ? (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onProceed?.(selectedDataset);
            }}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md border border-transparent hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-accent dark:focus-visible:ring-teal-accent-bright transition-opacity duration-state-change ease-state-change cursor-pointer"
          >
            <span>Proceed</span>
            <LuArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            disabled={isLoading}
            onClick={(event) => {
              event.stopPropagation();
              openFilePicker();
            }}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md border border-transparent hover:opacity-90 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-accent dark:focus-visible:ring-teal-accent-bright transition-opacity duration-state-change ease-state-change cursor-pointer"
          >
            <LuFolder className="w-4 h-4" aria-hidden="true" />
            <span>{isLoading ? 'Uploading...' : 'Browse CSV File'}</span>
          </button>
        )}
      </div>

      {errorMessage && (
        <p
          role="alert"
          className="font-mono text-mono-xs text-light-error dark:text-dark-error"
        >
          {errorMessage}
        </p>
      )}

      {!errorMessage && statusMessage && (
        <p
          role="status"
          className="font-mono text-mono-xs text-teal-accent dark:text-teal-accent-bright tabular-nums"
        >
          {statusMessage}
        </p>
      )}
    </div>
  );
}

export default FileDropzone;
