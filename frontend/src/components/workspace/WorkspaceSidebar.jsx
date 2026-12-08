import {
  LuChartBar,
  LuFileText,
  LuGitCompare,
  LuLayoutDashboard,
  LuPanelLeftClose,
  LuPanelLeftOpen,
  LuShieldCheck,
  LuTable2,
  LuTerminal,
} from 'react-icons/lu';
import { FaGithub } from 'react-icons/fa';

const WORKSPACE_SECTIONS = [
  { id: 'overview', label: 'Overview', icon: LuLayoutDashboard },
  { id: 'schema', label: 'Data Schema', icon: LuTable2 },
  { id: 'quality', label: 'Data Quality', icon: LuShieldCheck },
  { id: 'sql', label: 'SQL & Data Explorer', icon: LuTerminal },
  { id: 'visualizations', label: 'Visualizations', icon: LuChartBar },
  // { id: 'compare', label: 'Compare', icon: LuGitCompare },
  { id: 'reports', label: 'Reports', icon: LuFileText },
];

/**
 * WorkspaceSidebar — Collapsible left navigation rail for workspace modules.
 */
function WorkspaceSidebar({
  activeSection,
  onSelectSection,
  isCollapsed,
  onToggleCollapse,
}) {
  return (
    <aside
      aria-label="Workspace navigation"
      className={`${
        isCollapsed ? 'w-16' : 'w-56'
      } shrink-0 border-r border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface flex flex-col justify-between transition-[width] duration-surface-enter`}
    >
      <div className="p-gutter-md flex flex-col gap-gutter-xs">
        <div className="flex items-center justify-between px-gutter-sm pb-gutter-xs">
          {!isCollapsed && (
            <span className="font-label text-label-sm text-light-on-surface-muted dark:text-dark-on-surface-muted uppercase tracking-wider">
              Workspace
            </span>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={isCollapsed ? 'Expand navigation rail' : 'Collapse navigation rail'}
            className="p-1 rounded text-light-on-surface-muted dark:text-dark-on-surface-muted hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-subtle dark:hover:bg-dark-surface-subtle transition-colors duration-state-change cursor-pointer"
          >
            {isCollapsed ? (
              <LuPanelLeftOpen className="w-4 h-4" aria-hidden="true" />
            ) : (
              <LuPanelLeftClose className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>

        <nav className="flex flex-col gap-0.5">
          {WORKSPACE_SECTIONS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                title={isCollapsed ? item.label : undefined}
                className={`flex items-center ${
                  isCollapsed ? 'justify-center' : 'gap-gutter-sm'
                } px-gutter-sm py-gutter-sm rounded font-label text-label-md transition-colors duration-state-change cursor-pointer ${
                  isActive
                    ? 'bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container border border-teal-accent/30 dark:border-teal-accent-bright/30'
                    : 'text-light-on-surface-muted dark:text-dark-on-surface-muted hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-subtle dark:hover:bg-dark-surface-subtle border border-transparent'
                }`}
              >
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    isActive ? 'text-teal-accent dark:text-teal-accent-bright' : ''
                  }`}
                  aria-hidden="true"
                />
                {!isCollapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Pinned Settings */}
      <div className="p-gutter-md border-t border-light-outline dark:border-dark-outline">
        <button
          type="button"
          onClick={() => window.open("https://github.com/Govind-Sankar", "_blank", "noopener,noreferrer")}
        >
          <span className="flex flex-row items-center gap-2 font-label text-label-md">
            <FaGithub />
            Govind-Sankar
          </span>
        </button>
      </div>
    </aside>
  );
}

export default WorkspaceSidebar;
