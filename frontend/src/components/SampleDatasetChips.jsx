import { LuTable } from 'react-icons/lu';

function SampleDatasetChips({ samples, activeSampleId, onSelectSample }) {
  return (
    <div
      id="sample-datasets"
      className="mt-gutter-lg flex flex-wrap items-center justify-center gap-gutter-sm"
    >
      <span className="font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted mr-gutter-xs">
        Try a sample:
      </span>

      {samples.map((sample) => {
        const isActive = activeSampleId === sample.id;
        return (
          <button
            key={sample.id}
            type="button"
            onClick={() => onSelectSample(sample)}
            title={sample.description}
            className={`inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-xs rounded bg-light-surface dark:bg-dark-surface border transition-colors duration-state-change cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-accent dark:focus-visible:ring-teal-accent-bright ${
              isActive
                ? 'border-teal-accent dark:border-teal-accent-bright bg-light-primary-container/30 dark:bg-dark-primary-container/20'
                : 'border-light-outline dark:border-dark-outline hover:border-teal-accent dark:hover:border-teal-accent-bright'
            }`}
          >
            <LuTable
              className={`w-3.5 h-3.5 ${
                sample.featured || isActive
                  ? 'text-teal-accent dark:text-teal-accent-bright'
                  : 'text-light-on-surface-muted dark:text-dark-on-surface-muted'
              }`}
              aria-hidden="true"
            />
            <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface">
              {sample.name}
            </span>
            <span className="font-mono text-mono-xs text-light-on-surface-muted dark:text-dark-on-surface-muted tabular-nums">
              {sample.size_label || sample.sizeLabel}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default SampleDatasetChips;
