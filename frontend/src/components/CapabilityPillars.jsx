import { LuArrowLeftRight, LuShieldCheck, LuTerminal } from 'react-icons/lu';

const PILLARS = [
  {
    id: 'profiling',
    icon: LuShieldCheck,
    title: 'Dataset Profiling & Quality',
    description:
      'Automatic schema inference, null & duplicate counts, and IQR/Z-score anomaly flags.',
  },
  {
    id: 'sql-viz',
    icon: LuTerminal,
    title: 'SQL & Visualizations',
    description:
      'Query local CSVs with DuckDB SQL in milliseconds and render instant histograms or scatter plots.',
  },
  {
    id: 'comparison',
    icon: LuArrowLeftRight,
    title: 'Dataset Comparison',
    description:
      'Diff schemas, track distribution drift across splits, and export one-click health reports.',
  },
];

function CapabilityPillars() {
  return (
    <section
      aria-label="Core capabilities"
      className="pt-gutter-lg border-t border-light-outline dark:border-dark-outline"
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-xl">
        {PILLARS.map((pillar) => {
          const Icon = pillar.icon;
          return (
            <div key={pillar.id} className="flex flex-col gap-gutter-xs">
              <div className="flex items-center gap-gutter-sm text-light-on-surface dark:text-dark-on-surface">
                <Icon
                  className="w-[18px] h-[18px] text-light-on-surface-muted dark:text-dark-on-surface-muted shrink-0"
                  aria-hidden="true"
                />
                <h2 className="font-title text-title-sm">{pillar.title}</h2>
              </div>
              <p className="font-body text-body-sm text-light-on-surface-muted dark:text-dark-on-surface-muted text-pretty">
                {pillar.description}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default CapabilityPillars;
