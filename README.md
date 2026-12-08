# DataPeek

A high-performance data inspection, profiling, quality analysis, SQL exploration, and visualization platform built with React, Tailwind CSS, FastAPI, and DuckDB.

![DataPeek Banner](screenshots/banner.png)

## Features

- **Workspace Overview**: Dataset metadata (`File Type`, `Encoding`, `Size`, `Rows`, `Cols`, `Completeness`, `Duplicates`, `Missing Cells`) and a 6-row data preview.
- **Data Schema & Column Inspector**: Column-type breakdown (`Numerical`, `Categorical`, `Date/Time`), per-column null/distinct/duplicate counts, a docked right-hand statistics panel, and Quick Visualize charts below the schema table.
- **Data Quality Analyzer**: 10 automated checks (missing values, duplicates, type inconsistency, IQR/Z-score outliers, invalid values, constant columns, high cardinality, data imbalance, formatting issues, correlations) plus deep-dive tabs for missingness patterns, anomaly detection, class imbalance, and sampling/representation signals.
- **SQL & Data Explorer**: Server-side paginated data table with global search, column filters, sorting, column hide/reorder/pin, cell/row copy, CSV export, and a docked bottom SQL Query Window (`FROM dataset`) with query history.
- **Visualizations**: Multi-chart Overview Dashboard and Custom Chart Builder supporting Histogram, Bar, Line, Scatter, Box Plot, Pie/Donut, Correlation Heatmap, and Missingness Heatmap with filters and SVG/PNG/CSV export.
- **Reports & Exports**: One-click Dataset Health Report with recommendations, standalone HTML report export, print-to-PDF support, and per-column statistics CSV export.
- **Light & Dark Mode**: Full theme polarity switching persisted in `localStorage`.

## Screenshots

### Home & Dataset Ingestion (Dark Mode)
![DataPeek Home](screenshots/Homepage_Dark.png)

### Dataset Overview (Light Mode)
![DataPeek Overview](screenshots/Overview_Light.png)

### Data Schema, Column Statistics & Quick Visualize (Dark Mode)
![DataPeek Schema](screenshots/Schema_Dark.png)

### Data Quality Analyzer (Light Mode)
![DataPeek Quality](screenshots/Quality_Light.png)

### Visualizations Dashboard (Dark Mode)
![DataPeek Visualizations](screenshots/Visualizations_Dark.png)

### SQL & Data Explorer (Dark Mode)
![DataPeek SQL and Data Explorer](screenshots/Explorer_Dark.png)

### Reports & Exports (Light Mode)
![DataPeek Reports](screenshots/Reports_Light.png)

## Project Structure

```text
DataPeek/
├── backend/
│   ├── api/            # FastAPI routers (health, datasets)
│   ├── core/           # Configuration, storage paths, limits
│   ├── services/       # DuckDB profiling, quality, explorer, viz, reports, storage
│   ├── main.py         # FastAPI app entry point
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/ # Reusable UI and workspace section components
│   │   ├── pages/      # HomePage, WorkspacePage
│   │   ├── services/   # API client (datasetApi.js)
│   │   ├── App.jsx
│   │   └── index.css   # Tailwind CSS v4 tokens and base styles
│   ├── package.json
│   └── vite.config.js  # Dev server proxy (/api -> http://127.0.0.1:8000)
├── storage/
│   └── datasets/
│       └── samples/    # Built-in sample CSV datasets
└── Docs/               # Design system, architecture notes, HTML prototypes
```

## Setup & Running Locally

### 1. Backend (FastAPI + DuckDB)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### 2. Frontend (React + Vite + Tailwind CSS)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. Vite proxies `/api` requests to `http://127.0.0.1:8000`.

## Useful Commands

- **Frontend lint**: `npm --prefix frontend run lint`
- **Frontend production build**: `npm --prefix frontend run build`
- **Backend syntax check**: `backend/.venv/bin/python -m py_compile backend/main.py`
