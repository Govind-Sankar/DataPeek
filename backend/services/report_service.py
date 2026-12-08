import csv
import html
import io
import time
from pathlib import Path

from services.duckdb_service import get_column_stats, get_dataset_overview, get_dataset_schema
from services.quality_service import analyze_dataset_quality
from services.storage_service import detect_file_encoding, format_file_size


def _build_recommendations(overview: dict, quality: dict) -> list[dict]:
    """Generate actionable preprocessing and ML-readiness recommendations from findings."""
    recs = []
    missing = quality.get("missing_analysis", {})
    anomalies = quality.get("anomaly_detection", {})
    targets = quality.get("data_imbalance", {}).get("targets", [])

    if overview.get("duplicate_rows", 0) > 0:
        recs.append(
            {
                "severity": "medium",
                "category": "Duplicates",
                "title": f"Remove {overview['duplicate_rows']:,} duplicate row(s)",
                "action": "Deduplicate records before train/test splitting to prevent data leakage.",
            }
        )

    for col in missing.get("columns", [])[:5]:
        sev = "high" if col["missing_pct"] >= 20 else "medium"
        recs.append(
            {
                "severity": sev,
                "category": "Missing Values",
                "title": f"Handle missing values in '{col['column']}' ({col['missing_pct']}%)",
                "action": (
                    "Consider dropping this column if non-essential, or apply median/mode imputation."
                    if col["missing_pct"] >= 20
                    else "Impute missing values (median for numeric, mode/'Unknown' for categorical) or add a missingness indicator."
                ),
            }
        )

    for const_col in anomalies.get("constant_columns", []):
        recs.append(
            {
                "severity": "medium",
                "category": "Constant Column",
                "title": f"Drop zero-variance column '{const_col['column']}'",
                "action": "Columns with <= 1 unique value carry no predictive signal for ML models.",
            }
        )

    for hc in anomalies.get("high_cardinality_columns", []):
        recs.append(
            {
                "severity": "info",
                "category": "High Cardinality",
                "title": f"High cardinality in '{hc['column']}' ({hc['distinct_count']:,} unique)",
                "action": "Avoid one-hot encoding directly; use target encoding, hashing, or drop if it is an identifier.",
            }
        )

    for ti in anomalies.get("type_inconsistencies", []):
        recs.append(
            {
                "severity": "medium",
                "category": "Type Inconsistency",
                "title": f"Normalize types in '{ti['column']}'",
                "action": f"{ti['issue']}. Parse numeric strings to DOUBLE/INT64 or clean malformed tokens.",
            }
        )

    for fmt in anomalies.get("formatting_issues", []):
        recs.append(
            {
                "severity": "info",
                "category": "Formatting",
                "title": f"Standardize text formatting in '{fmt['column']}'",
                "action": "Trim leading/trailing whitespace and normalize letter casing to merge duplicate categories.",
            }
        )

    for out in anomalies.get("iqr_outliers", [])[:3]:
        recs.append(
            {
                "severity": "info",
                "category": "Outliers",
                "title": f"Inspect {out['outlier_count']} IQR outlier(s) in '{out['column']}'",
                "action": f"Values fall outside [{out['lower_bound']}, {out['upper_bound']}]. Verify sensor/entry errors or apply winsorization/log scaling.",
            }
        )

    for tgt in targets:
        if tgt["severity"] in {"Severe", "Moderate"}:
            recs.append(
                {
                    "severity": "high" if tgt["severity"] == "Severe" else "medium",
                    "category": "Class Imbalance",
                    "title": f"{tgt['severity']} class imbalance in '{tgt['column']}' (ratio {tgt['minority_to_majority_ratio']})",
                    "action": "Use stratified splitting, class weights, or resampling (SMOTE/undersampling) and evaluate with F1/PR-AUC.",
                }
            )
            break

    if not recs:
        recs.append(
            {
                "severity": "info",
                "category": "ML Readiness",
                "title": "Dataset is clean and analysis-ready",
                "action": "No major structural, missingness, or formatting issues were detected.",
            }
        )

    return recs


def generate_health_report(file_path: Path, display_name: str, source: str) -> dict:
    """Assemble the complete One-Click Dataset Health Report."""
    started = time.perf_counter()
    size_bytes = file_path.stat().st_size
    encoding = detect_file_encoding(file_path)

    overview = get_dataset_overview(file_path, preview_limit=6)
    schema = get_dataset_schema(file_path)
    quality = analyze_dataset_quality(file_path)

    column_summaries = []
    for col in schema.get("columns", []):
        col_stat = get_column_stats(file_path, col["name"])
        stats = col_stat.get("stats", {})
        column_summaries.append(
            {
                "name": col["name"],
                "type": col["type"],
                "detail": col["detail"],
                "category": col["category"],
                "null_count": col["null_count"],
                "null_pct": col["null_pct"],
                "distinct_count": col["distinct_count"],
                "duplicate_values": col["duplicate_values"],
                "mean": stats.get("mean"),
                "median": stats.get("median"),
                "std_dev": stats.get("std_dev"),
                "min": stats.get("min", stats.get("earliest")),
                "max": stats.get("max", stats.get("latest")),
                "most_frequent": stats.get("most_frequent"),
            }
        )

    recommendations = _build_recommendations(overview, quality)
    elapsed_ms = max(1, round((time.perf_counter() - started) * 1000))

    return {
        "name": display_name,
        "source": source,
        "generated_in_ms": elapsed_ms,
        "overview": {
            "file_type": "CSV",
            "encoding": encoding,
            "size_bytes": size_bytes,
            "size_label": format_file_size(size_bytes),
            "rows": overview["rows"],
            "columns": overview["columns"],
            "completeness": overview["completeness"],
            "duplicate_rows": overview["duplicate_rows"],
            "missing_cells": overview["missing_cells"],
        },
        "quality_score": quality["quality_score"],
        "column_statistics": column_summaries,
        "missing_analysis": quality["missing_analysis"],
        "anomaly_detection": quality["anomaly_detection"],
        "data_imbalance": quality["data_imbalance"],
        "quality_issues": [c for c in quality["categories"] if c["status"] != "healthy"],
        "all_checks": quality["categories"],
        "recommendations": recommendations,
    }


def export_column_stats_csv(file_path: Path) -> str:
    """Export per-column schema and summary statistics as a CSV string."""
    schema = get_dataset_schema(file_path)
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "column",
            "duckdb_type",
            "classification",
            "null_count",
            "null_pct",
            "distinct_count",
            "duplicate_values",
            "min",
            "max",
            "mean",
            "median",
            "std_dev",
            "most_frequent",
        ]
    )

    for col in schema.get("columns", []):
        col_stat = get_column_stats(file_path, col["name"])
        s = col_stat.get("stats", {})
        most_freq = s.get("most_frequent")
        most_freq_str = (
            f"{most_freq['value']} ({most_freq['pct']}%)" if most_freq else ""
        )
        writer.writerow(
            [
                col["name"],
                col["type"],
                col["detail"],
                col["null_count"],
                col["null_pct"],
                col["distinct_count"],
                col["duplicate_values"],
                s.get("min", s.get("earliest", "")),
                s.get("max", s.get("latest", "")),
                s.get("mean", ""),
                s.get("median", ""),
                s.get("std_dev", ""),
                most_freq_str,
            ]
        )
    return buf.getvalue()


def export_health_report_html(report: dict) -> str:
    """Render a self-contained HTML Dataset Health Report."""
    ov = report["overview"]
    name_esc = html.escape(str(report["name"]))

    col_rows = "\n".join(
        f"""<tr>
            <td><code>{html.escape(c['name'])}</code></td>
            <td><code>{html.escape(c['type'])}</code></td>
            <td>{html.escape(c['detail'])}</td>
            <td class="num">{c['null_count']} ({c['null_pct']}%)</td>
            <td class="num">{c['distinct_count']}</td>
            <td class="num">{c['mean'] if c['mean'] is not None else '—'}</td>
            <td class="num">{c['min'] if c['min'] is not None else '—'}</td>
            <td class="num">{c['max'] if c['max'] is not None else '—'}</td>
        </tr>"""
        for c in report["column_statistics"]
    )

    rec_items = "\n".join(
        f"""<li class="rec {html.escape(r['severity'])}">
            <strong>[{html.escape(r['category'])}] {html.escape(r['title'])}</strong>
            <p>{html.escape(r['action'])}</p>
        </li>"""
        for r in report["recommendations"]
    )

    issue_items = "\n".join(
        f"""<tr>
            <td>{html.escape(i['name'])}</td>
            <td>{html.escape(i['status'].upper())}</td>
            <td>{html.escape(i['detail'])}</td>
        </tr>"""
        for i in report["quality_issues"]
    ) or '<tr><td colspan="3">No data quality issues flagged.</td></tr>'

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>DataPeek Health Report — {name_esc}</title>
<style>
  body {{ font-family: Inter, system-ui, sans-serif; color: #09090B; background: #FAFAFA; margin: 0; padding: 32px; line-height: 1.5; }}
  .container {{ max-width: 960px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E4E4E7; border-radius: 8px; padding: 32px; }}
  h1 {{ margin: 0 0 4px; font-size: 22px; }}
  h2 {{ margin: 28px 0 12px; font-size: 16px; border-bottom: 1px solid #E4E4E7; padding-bottom: 6px; }}
  .meta {{ color: #52525B; font-size: 13px; margin-bottom: 20px; }}
  .kpis {{ display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }}
  .kpi {{ border: 1px solid #E4E4E7; border-radius: 6px; padding: 12px; background: #FAFAFA; }}
  .kpi span {{ display: block; font-size: 11px; color: #52525B; }}
  .kpi strong {{ font-size: 18px; font-family: monospace; }}
  table {{ width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 8px; }}
  th, td {{ border: 1px solid #E4E4E7; padding: 8px; text-align: left; }}
  th {{ background: #F4F4F5; font-weight: 600; }}
  td.num {{ text-align: right; font-family: monospace; }}
  ul {{ list-style: none; padding: 0; margin: 0; display: grid; gap: 8px; }}
  .rec {{ border: 1px solid #E4E4E7; border-left: 4px solid #0D9488; border-radius: 6px; padding: 10px 12px; }}
  .rec.high {{ border-left-color: #BE0037; }}
  .rec.medium {{ border-left-color: #904D00; }}
  .rec p {{ margin: 4px 0 0; font-size: 13px; color: #52525B; }}
</style>
</head>
<body>
<div class="container">
  <h1>Dataset Health Report: {name_esc}</h1>
  <div class="meta">Quality Score: <strong>{report['quality_score']}/100</strong> &bull; {ov['encoding']} &bull; {ov['size_label']} &bull; Profiled in {report['generated_in_ms']} ms</div>

  <div class="kpis">
    <div class="kpi"><span>Total Rows</span><strong>{ov['rows']:,}</strong></div>
    <div class="kpi"><span>Total Columns</span><strong>{ov['columns']}</strong></div>
    <div class="kpi"><span>Completeness</span><strong>{ov['completeness']}%</strong></div>
    <div class="kpi"><span>Duplicate Rows</span><strong>{ov['duplicate_rows']:,}</strong></div>
  </div>

  <h2>Recommendations</h2>
  <ul>{rec_items}</ul>

  <h2>Flagged Data Quality Issues</h2>
  <table>
    <thead><tr><th>Category</th><th>Status</th><th>Detail</th></tr></thead>
    <tbody>{issue_items}</tbody>
  </table>

  <h2>Column Statistics</h2>
  <table>
    <thead><tr><th>Column</th><th>Type</th><th>Classification</th><th>Nulls</th><th>Distinct</th><th>Mean</th><th>Min</th><th>Max</th></tr></thead>
    <tbody>{col_rows}</tbody>
  </table>
</div>
</body>
</html>"""
