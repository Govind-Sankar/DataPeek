import { useEffect, useState } from 'react';
import HomePage from './pages/HomePage';
import WorkspacePage from './pages/WorkspacePage';

const THEME_STORAGE_KEY = 'datapeek-theme';

function getInitialTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'light';
}

function getDatasetKey(dataset) {
  return `${dataset.source}:${dataset.id}`;
}

function App() {
  const [theme, setTheme] = useState(getInitialTheme);
  const [currentView, setCurrentView] = useState('home');
  const [openDatasets, setOpenDatasets] = useState([]);
  const [activeDatasetKey, setActiveDatasetKey] = useState(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage access errors
    }
  }, [theme]);

  const handleOpenDataset = (dataset) => {
    const key = getDatasetKey(dataset);
    setOpenDatasets((prev) => {
      const exists = prev.some((item) => getDatasetKey(item) === key);
      return exists ? prev : [...prev, dataset];
    });
    setActiveDatasetKey(key);
    setCurrentView('workspace');
  };

  const handleCloseDataset = (keyToClose) => {
    setOpenDatasets((prev) => {
      const next = prev.filter((item) => getDatasetKey(item) !== keyToClose);
      if (next.length === 0) {
        setActiveDatasetKey(null);
        setCurrentView('home');
      } else if (activeDatasetKey === keyToClose) {
        setActiveDatasetKey(getDatasetKey(next[0]));
      }
      return next;
    });
  };

  if (currentView === 'workspace' && openDatasets.length > 0) {
    return (
      <WorkspacePage
        datasets={openDatasets}
        activeDatasetKey={activeDatasetKey}
        onSelectDataset={setActiveDatasetKey}
        onAddDataset={handleOpenDataset}
        onCloseDataset={handleCloseDataset}
        onGoHome={() => setCurrentView('home')}
        theme={theme}
        onThemeChange={setTheme}
      />
    );
  }

  return (
    <HomePage
      theme={theme}
      onThemeChange={setTheme}
      onProceed={handleOpenDataset}
    />
  );
}

export default App;
