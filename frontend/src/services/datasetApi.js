/**
 * Dataset API layer for health checks, sample datasets, CSV uploads,
 * overview, schema, quality analysis, and visualizations.
 */

export const API_BASE_URL = import.meta.env.VITE_API_URL || '';

export const MAX_UPLOAD_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB

export const ENDPOINTS = {
  health: '/api/health',
  uploadDataset: '/api/datasets/upload',
  listSamples: '/api/datasets/samples',
  loadSample: (sampleId) => `/api/datasets/samples/${encodeURIComponent(sampleId)}/load`,
  overview: (datasetId, source = 'upload') =>
    `/api/datasets/${encodeURIComponent(datasetId)}/overview?source=${encodeURIComponent(source)}`,
  schema: (datasetId, source = 'upload') =>
    `/api/datasets/${encodeURIComponent(datasetId)}/schema?source=${encodeURIComponent(source)}`,
  columnStats: (datasetId, columnName, source = 'upload') =>
    `/api/datasets/${encodeURIComponent(datasetId)}/columns/${encodeURIComponent(columnName)}/stats?source=${encodeURIComponent(source)}`,
  quality: (datasetId, source = 'upload') =>
    `/api/datasets/${encodeURIComponent(datasetId)}/quality?source=${encodeURIComponent(source)}`,
  visualize: (datasetId, source = 'upload') =>
    `/api/datasets/${encodeURIComponent(datasetId)}/visualize?source=${encodeURIComponent(source)}`,
  explorerQuery: (datasetId, source = 'upload') =>
    `/api/datasets/${encodeURIComponent(datasetId)}/explorer/query?source=${encodeURIComponent(source)}`,
  explorerExport: (datasetId, source = 'upload') =>
    `/api/datasets/${encodeURIComponent(datasetId)}/explorer/export?source=${encodeURIComponent(source)}`,
  healthReport: (datasetId, source = 'upload') =>
    `/api/datasets/${encodeURIComponent(datasetId)}/reports/health?source=${encodeURIComponent(source)}`,
  reportHtml: (datasetId, source = 'upload') =>
    `/api/datasets/${encodeURIComponent(datasetId)}/reports/html?source=${encodeURIComponent(source)}`,
  columnStatsCsv: (datasetId, source = 'upload') =>
    `/api/datasets/${encodeURIComponent(datasetId)}/reports/columns.csv?source=${encodeURIComponent(source)}`,
};

export const PLACEHOLDER_SAMPLES = [
  {
    id: 'employees',
    name: 'employees.csv',
    size_label: '2.8 KB',
    rows: null,
    columns: null,
    featured: true,
  },
  {
    id: 'ecommerce_orders',
    name: 'ecommerce_orders.csv',
    size_label: '1.0 KB',
    rows: null,
    columns: null,
    featured: false,
  },
  {
    id: 'churn_dataset',
    name: 'churn_dataset.csv',
    size_label: '922 B',
    rows: null,
    columns: null,
    featured: false,
  },
];

/**
 * Format a byte count into a human-readable size string (e.g., "14.2 MB").
 */
export function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(1)} ${units[unitIndex]}`;
}

async function parseErrorDetail(response, fallbackMessage) {
  try {
    const data = await response.json();
    if (data && typeof data.detail === 'string') {
      return data.detail;
    }
  } catch {
    // Ignore JSON parse errors
  }
  return fallbackMessage;
}

export async function fetchSampleDatasets() {
  const response = await fetch(`${API_BASE_URL}${ENDPOINTS.listSamples}`);
  if (!response.ok) {
    throw new Error(await parseErrorDetail(response, 'Failed to fetch sample datasets.'));
  }
  const data = await response.json();
  return Array.isArray(data.samples) ? data.samples : [];
}

export async function uploadDataset(file) {
  if (!file.name.toLowerCase().endsWith('.csv')) {
    throw new Error('Only .csv files are supported.');
  }
  if (file.size === 0) {
    throw new Error('Selected CSV file is empty.');
  }
  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    throw new Error('File exceeds the 50 MB maximum upload limit.');
  }

  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch(`${API_BASE_URL}${ENDPOINTS.uploadDataset}`, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    throw new Error(await parseErrorDetail(response, 'Failed to upload CSV file.'));
  }
  return response.json();
}

export async function loadSampleDataset(sampleId) {
  const response = await fetch(`${API_BASE_URL}${ENDPOINTS.loadSample(sampleId)}`, {
    method: 'POST',
  });
  if (!response.ok) {
    throw new Error(await parseErrorDetail(response, 'Failed to load sample dataset.'));
  }
  return response.json();
}

export async function fetchDatasetOverview(datasetId, source = 'upload') {
  const response = await fetch(`${API_BASE_URL}${ENDPOINTS.overview(datasetId, source)}`);
  if (!response.ok) {
    throw new Error(await parseErrorDetail(response, 'Failed to load dataset overview.'));
  }
  return response.json();
}

export async function fetchDatasetSchema(datasetId, source = 'upload') {
  const response = await fetch(`${API_BASE_URL}${ENDPOINTS.schema(datasetId, source)}`);
  if (!response.ok) {
    throw new Error(await parseErrorDetail(response, 'Failed to load dataset schema.'));
  }
  return response.json();
}

export async function fetchColumnStats(datasetId, columnName, source = 'upload') {
  const response = await fetch(
    `${API_BASE_URL}${ENDPOINTS.columnStats(datasetId, columnName, source)}`
  );
  if (!response.ok) {
    throw new Error(await parseErrorDetail(response, 'Failed to load column statistics.'));
  }
  return response.json();
}

export async function fetchDatasetQuality(datasetId, source = 'upload') {
  const response = await fetch(`${API_BASE_URL}${ENDPOINTS.quality(datasetId, source)}`);
  if (!response.ok) {
    throw new Error(await parseErrorDetail(response, 'Failed to run quality analysis.'));
  }
  return response.json();
}

export async function fetchVisualizationData(datasetId, payload, source = 'upload') {
  const response = await fetch(`${API_BASE_URL}${ENDPOINTS.visualize(datasetId, source)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await parseErrorDetail(response, 'Failed to generate visualization.'));
  }
  return response.json();
}

export async function queryDatasetExplorer(datasetId, payload, source = 'upload') {
  const response = await fetch(`${API_BASE_URL}${ENDPOINTS.explorerQuery(datasetId, source)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await parseErrorDetail(response, 'Failed to query dataset.'));
  }
  return response.json();
}

export async function exportDatasetExplorerCsv(datasetId, payload, source = 'upload') {
  const response = await fetch(`${API_BASE_URL}${ENDPOINTS.explorerExport(datasetId, source)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await parseErrorDetail(response, 'Failed to export CSV.'));
  }
  return response.blob();
}

export async function fetchHealthReport(datasetId, source = 'upload') {
  const response = await fetch(`${API_BASE_URL}${ENDPOINTS.healthReport(datasetId, source)}`);
  if (!response.ok) {
    throw new Error(await parseErrorDetail(response, 'Failed to generate health report.'));
  }
  return response.json();
}

export async function downloadHealthReportHtml(datasetId, source = 'upload') {
  const response = await fetch(`${API_BASE_URL}${ENDPOINTS.reportHtml(datasetId, source)}`);
  if (!response.ok) {
    throw new Error(await parseErrorDetail(response, 'Failed to export HTML report.'));
  }
  return response.blob();
}

export async function downloadColumnStatsCsv(datasetId, source = 'upload') {
  const response = await fetch(`${API_BASE_URL}${ENDPOINTS.columnStatsCsv(datasetId, source)}`);
  if (!response.ok) {
    throw new Error(await parseErrorDetail(response, 'Failed to export column statistics CSV.'));
  }
  return response.blob();
}
