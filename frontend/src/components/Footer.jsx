import { FaGithub } from "react-icons/fa";

function Footer() {
  return (
    <footer className="w-full border-t border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface">
      <div className="mx-auto px-page-margin h-11 flex items-center justify-between text-light-on-surface-muted dark:text-dark-on-surface-muted">
        <span className="font-mono text-mono-xs">
          DataPeek
        </span>
        <button
          type="button"
          onClick={() => window.open("https://github.com/Govind-Sankar", "_blank", "noopener,noreferrer")}
        >
          <span className="flex flex-row items-center gap-2 font-label text-label-sm">
            <FaGithub />
            Govind-Sankar
          </span>
        </button>
      </div>
    </footer>
  );
}

export default Footer;
