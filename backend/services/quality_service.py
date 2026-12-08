import math
import time
from pathlib import Path

import duckdb

from services.duckdb_service import _classify_column, _quote_ident


def _round_opt(val, digits: int = 3) -> float | None:
    if val is None:
        return None
    f = float(val)
    if math.isnan(f) or math.isinf(f):
        return None
    return round(f, digits)


def analyze_dataset_quality(file_path: Path) -> dict:
    """
    Run comprehensive Data Quality analysis on a CSV file via DuckDB:
    - 10 quality check categories
    - A. Missing value analysis (columns, patterns, multi-missing rows)
    - B. Anomaly detection (IQR & Z-score outliers, unusual categories, distribution shifts)
    - C. Data imbalance (candidate target columns, class ratios, imbalance flags)
    - D. Sampling & representation signals (underrepresented groups, subset shifts)
    """
    started = time.perf_counter()
    conn = duckdb.connect(database=":memory:")
    try:
        path_str = str(file_path)
        conn.read_csv(path_str, header=True).create_view("dataset_view")

        schema_rows = conn.execute("DESCRIBE dataset_view").fetchall()
        if not schema_rows:
            raise ValueError("CSV file contains no columns.")

        columns = []
        for col in schema_rows:
            name = str(col[0])
            dtype = str(col[1])
            category, detail = _classify_column(dtype)
            columns.append(
                {
                    "name": name,
                    "type": dtype,
                    "category": category,
                    "detail": detail,
                }
            )

        total_rows = int(conn.execute("SELECT COUNT(*) FROM dataset_view").fetchone()[0] or 0)
        num_cols = len(columns)

        # --- Duplicates ---
        distinct_rows = int(
            conn.execute("SELECT COUNT(*) FROM (SELECT DISTINCT * FROM dataset_view)").fetchone()[0]
            or 0
        )
        duplicate_rows = max(0, total_rows - distinct_rows)
        duplicate_pct = round((duplicate_rows / total_rows) * 100.0, 2) if total_rows > 0 else 0.0

        # --- A. Missing Value Analysis ---
        missing_columns = []
        total_missing_cells = 0
        missing_expr_parts = []

        for col in columns:
            q_col = _quote_ident(col["name"])
            is_str = col["category"] == "categorical" and "BOOL" not in col["type"].upper()
            if is_str:
                row = conn.execute(
                    f"""
                    SELECT
                        SUM(CASE WHEN {q_col} IS NULL THEN 1 ELSE 0 END),
                        SUM(CASE WHEN {q_col} IS NOT NULL AND TRIM(CAST({q_col} AS VARCHAR)) = '' THEN 1 ELSE 0 END),
                        COUNT(DISTINCT {q_col}),
                        COUNT({q_col})
                    FROM dataset_view
                    """
                ).fetchone()
                null_cnt = int(row[0] or 0)
                empty_cnt = int(row[1] or 0)
            else:
                row = conn.execute(
                    f"""
                    SELECT
                        SUM(CASE WHEN {q_col} IS NULL THEN 1 ELSE 0 END),
                        0,
                        COUNT(DISTINCT {q_col}),
                        COUNT({q_col})
                    FROM dataset_view
                    """
                ).fetchone()
                null_cnt = int(row[0] or 0)
                empty_cnt = 0

            distinct_cnt = int(row[2] or 0)
            non_null_cnt = int(row[3] or 0)
            col_missing = null_cnt + empty_cnt
            total_missing_cells += col_missing
            col["null_count"] = null_cnt
            col["empty_count"] = empty_cnt
            col["missing_count"] = col_missing
            col["missing_pct"] = round((col_missing / total_rows) * 100.0, 2) if total_rows > 0 else 0.0
            col["distinct_count"] = distinct_cnt
            col["non_null_count"] = non_null_cnt

            if col_missing > 0:
                missing_columns.append(
                    {
                        "column": col["name"],
                        "null_count": null_cnt,
                        "empty_count": empty_cnt,
                        "missing_count": col_missing,
                        "missing_pct": col["missing_pct"],
                    }
                )

            if is_str:
                missing_expr_parts.append(
                    f"(CASE WHEN {q_col} IS NULL OR TRIM(CAST({q_col} AS VARCHAR)) = '' THEN 1 ELSE 0 END)"
                )
            else:
                missing_expr_parts.append(f"(CASE WHEN {q_col} IS NULL THEN 1 ELSE 0 END)")

        missing_columns.sort(key=lambda x: x["missing_count"], reverse=True)

        # Missingness patterns & rows with >= 2 missing values
        multi_missing_rows = 0
        missing_patterns = []
        if total_rows > 0 and missing_columns:
            cols_with_missing = [c["column"] for c in missing_columns[:12]]
            pattern_expr = " || ', ' || ".join(
                f"CASE WHEN {_quote_ident(name)} IS NULL OR TRIM(CAST({_quote_ident(name)} AS VARCHAR)) = '' THEN '{name.replace(chr(39), '')}' ELSE '' END"
                for name in cols_with_missing
            )
            sum_expr = " + ".join(missing_expr_parts)
            multi_missing_rows = int(
                conn.execute(
                    f"SELECT COUNT(*) FROM dataset_view WHERE ({sum_expr}) >= 2"
                ).fetchone()[0]
                or 0
            )
            raw_patterns = conn.execute(
                f"""
                SELECT TRIM(BOTH ', ' FROM REGEXP_REPLACE({pattern_expr}, '(, )+', ', ')) AS pattern,
                       COUNT(*) AS cnt
                FROM dataset_view
                GROUP BY 1
                HAVING pattern <> ''
                ORDER BY 2 DESC
                LIMIT 6
                """
            ).fetchall()
            missing_patterns = [
                {
                    "columns": [p.strip() for p in str(r[0]).split(",") if p.strip()],
                    "row_count": int(r[1]),
                    "pct": round((int(r[1]) / total_rows) * 100.0, 1),
                }
                for r in raw_patterns
            ]

        # --- Constant & High Cardinality Columns ---
        constant_columns = [
            {
                "column": c["name"],
                "distinct_count": c["distinct_count"],
                "type": c["type"],
            }
            for c in columns
            if c["distinct_count"] <= 1 and total_rows > 0
        ]

        high_cardinality_columns = []
        for c in columns:
            if c["category"] == "categorical" and c["non_null_count"] > 0:
                ratio = c["distinct_count"] / c["non_null_count"]
                if c["distinct_count"] >= 20 and ratio >= 0.7:
                    high_cardinality_columns.append(
                        {
                            "column": c["name"],
                            "distinct_count": c["distinct_count"],
                            "non_null_count": c["non_null_count"],
                            "uniqueness_pct": round(ratio * 100.0, 1),
                        }
                    )

        # --- Type Inconsistency & Formatting Issues ---
        type_inconsistencies = []
        formatting_issues = []

        for c in columns:
            if c["category"] == "categorical" and "BOOL" not in c["type"].upper() and c["non_null_count"] > 0:
                q_col = _quote_ident(c["name"])
                fmt_row = conn.execute(
                    f"""
                    SELECT
                        SUM(CASE WHEN TRY_CAST(TRIM(CAST({q_col} AS VARCHAR)) AS DOUBLE) IS NOT NULL THEN 1 ELSE 0 END) AS num_like,
                        SUM(CASE WHEN CAST({q_col} AS VARCHAR) <> TRIM(CAST({q_col} AS VARCHAR)) THEN 1 ELSE 0 END) AS ws_issues,
                        COUNT(DISTINCT CAST({q_col} AS VARCHAR)) AS raw_distinct,
                        COUNT(DISTINCT LOWER(TRIM(CAST({q_col} AS VARCHAR)))) AS norm_distinct
                    FROM dataset_view
                    WHERE {q_col} IS NOT NULL AND TRIM(CAST({q_col} AS VARCHAR)) <> ''
                    """
                ).fetchone()

                num_like = int(fmt_row[0] or 0)
                ws_issues = int(fmt_row[1] or 0)
                raw_distinct = int(fmt_row[2] or 0)
                norm_distinct = int(fmt_row[3] or 0)

                if 0 < num_like < c["non_null_count"]:
                    type_inconsistencies.append(
                        {
                            "column": c["name"],
                            "issue": "Mixed numeric & text values in string column",
                            "numeric_like_count": num_like,
                            "non_null_count": c["non_null_count"],
                        }
                    )
                elif num_like == c["non_null_count"] and c["non_null_count"] > 0:
                    type_inconsistencies.append(
                        {
                            "column": c["name"],
                            "issue": "Numbers stored as text (VARCHAR)",
                            "numeric_like_count": num_like,
                            "non_null_count": c["non_null_count"],
                        }
                    )

                casing_collisions = max(0, raw_distinct - norm_distinct)
                if ws_issues > 0 or casing_collisions > 0:
                    formatting_issues.append(
                        {
                            "column": c["name"],
                            "whitespace_count": ws_issues,
                            "casing_variants": casing_collisions,
                        }
                    )

        # --- B. Anomaly Detection & Invalid Values & Correlations ---
        numerical_cols = [c for c in columns if c["category"] == "numerical"]
        iqr_outliers = []
        zscore_outliers = []
        invalid_values = []
        distribution_shifts = []

        non_negative_hints = (
            "age",
            "salary",
            "income",
            "price",
            "amount",
            "cost",
            "revenue",
            "count",
            "tenure",
            "quantity",
            "qty",
            "duration",
            "years",
            "months",
            "days",
        )

        for c in numerical_cols:
            q_col = _quote_ident(c["name"])
            stats_row = conn.execute(
                f"""
                SELECT
                    QUANTILE_CONT(CAST({q_col} AS DOUBLE), 0.25) AS q1,
                    QUANTILE_CONT(CAST({q_col} AS DOUBLE), 0.50) AS med,
                    QUANTILE_CONT(CAST({q_col} AS DOUBLE), 0.75) AS q3,
                    AVG(CAST({q_col} AS DOUBLE)) AS mean_val,
                    STDDEV_SAMP(CAST({q_col} AS DOUBLE)) AS std_val,
                    SUM(CASE WHEN CAST({q_col} AS DOUBLE) < 0 THEN 1 ELSE 0 END) AS neg_cnt
                FROM dataset_view
                WHERE {q_col} IS NOT NULL
                """
            ).fetchone()

            q1 = _round_opt(stats_row[0], 4)
            med = _round_opt(stats_row[1], 4)
            q3 = _round_opt(stats_row[2], 4)
            mean_val = _round_opt(stats_row[3], 4)
            std_val = _round_opt(stats_row[4], 4)
            neg_cnt = int(stats_row[5] or 0)

            if q1 is not None and q3 is not None:
                iqr = q3 - q1
                lower = q1 - 1.5 * iqr
                upper = q3 + 1.5 * iqr
                out_cnt = int(
                    conn.execute(
                        f"""
                        SELECT COUNT(*)
                        FROM dataset_view
                        WHERE {q_col} IS NOT NULL
                          AND (CAST({q_col} AS DOUBLE) < ? OR CAST({q_col} AS DOUBLE) > ?)
                        """,
                        [lower, upper],
                    ).fetchone()[0]
                    or 0
                )
                if out_cnt > 0:
                    iqr_outliers.append(
                        {
                            "column": c["name"],
                            "outlier_count": out_cnt,
                            "outlier_pct": round((out_cnt / total_rows) * 100.0, 2)
                            if total_rows > 0
                            else 0.0,
                            "lower_bound": round(lower, 2),
                            "upper_bound": round(upper, 2),
                        }
                    )

            if mean_val is not None and std_val is not None and std_val > 0:
                z_cnt = int(
                    conn.execute(
                        f"""
                        SELECT COUNT(*)
                        FROM dataset_view
                        WHERE {q_col} IS NOT NULL
                          AND ABS((CAST({q_col} AS DOUBLE) - ?) / ?) > 3.0
                        """,
                        [mean_val, std_val],
                    ).fetchone()[0]
                    or 0
                )
                if z_cnt > 0:
                    zscore_outliers.append(
                        {
                            "column": c["name"],
                            "outlier_count": z_cnt,
                            "outlier_pct": round((z_cnt / total_rows) * 100.0, 2)
                            if total_rows > 0
                            else 0.0,
                            "mean": round(mean_val, 2),
                            "std_dev": round(std_val, 2),
                        }
                    )

            # Invalid value check on non-negative semantic columns
            col_lower = c["name"].lower()
            if neg_cnt > 0 and any(hint in col_lower for hint in non_negative_hints):
                invalid_values.append(
                    {
                        "column": c["name"],
                        "rule": "Expected value >= 0",
                        "invalid_count": neg_cnt,
                    }
                )

            # Subset shift: first half vs second half of dataset
            if total_rows >= 6 and std_val is not None and std_val > 0:
                mid = total_rows // 2
                split_row = conn.execute(
                    f"""
                    WITH numbered AS (
                        SELECT CAST({q_col} AS DOUBLE) AS val,
                               ROW_NUMBER() OVER () AS rn
                        FROM dataset_view
                        WHERE {q_col} IS NOT NULL
                    )
                    SELECT
                        AVG(CASE WHEN rn <= ? THEN val END),
                        AVG(CASE WHEN rn > ? THEN val END)
                    FROM numbered
                    """,
                    [mid, mid],
                ).fetchone()
                h1 = _round_opt(split_row[0], 2)
                h2 = _round_opt(split_row[1], 2)
                if h1 is not None and h2 is not None:
                    diff_z = abs(h2 - h1) / std_val
                    if diff_z >= 0.45:
                        distribution_shifts.append(
                            {
                                "column": c["name"],
                                "first_half_mean": h1,
                                "second_half_mean": h2,
                                "shift_sigma": round(diff_z, 2),
                            }
                        )

        # Correlations among numerical columns
        high_correlations = []
        if len(numerical_cols) >= 2:
            for i in range(len(numerical_cols)):
                for j in range(i + 1, len(numerical_cols)):
                    c1 = numerical_cols[i]["name"]
                    c2 = numerical_cols[j]["name"]
                    corr_val = conn.execute(
                        f"SELECT CORR(CAST({_quote_ident(c1)} AS DOUBLE), CAST({_quote_ident(c2)} AS DOUBLE)) FROM dataset_view"
                    ).fetchone()[0]
                    corr_r = _round_opt(corr_val, 3)
                    if corr_r is not None and abs(corr_r) >= 0.7:
                        high_correlations.append(
                            {
                                "col_a": c1,
                                "col_b": c2,
                                "pearson_r": corr_r,
                                "strength": "Strong" if abs(corr_r) >= 0.85 else "Moderate-High",
                            }
                        )
        high_correlations.sort(key=lambda x: abs(x["pearson_r"]), reverse=True)

        # Unusual categorical values & C. Data Imbalance & D. Sampling/Representation
        unusual_categories = []
        imbalance_targets = []
        underrepresented_groups = []

        target_name_hints = ("churn", "target", "label", "status", "class", "outcome", "fraud", "default")
        demographic_hints = ("gender", "sex", "region", "country", "department", "dept", "tier", "segment", "group", "city", "state")

        for c in columns:
            if 2 <= c["distinct_count"] <= 15 and c["non_null_count"] > 0:
                q_col = _quote_ident(c["name"])
                dist_rows = conn.execute(
                    f"""
                    SELECT CAST({q_col} AS VARCHAR) AS val, COUNT(*) AS cnt
                    FROM dataset_view
                    WHERE {q_col} IS NOT NULL
                    GROUP BY 1
                    ORDER BY 2 DESC, 1 ASC
                    """
                ).fetchall()

                if len(dist_rows) >= 2:
                    classes = [
                        {
                            "label": str(r[0]),
                            "count": int(r[1]),
                            "pct": round((int(r[1]) / c["non_null_count"]) * 100.0, 1),
                        }
                        for r in dist_rows
                    ]
                    maj_cnt = classes[0]["count"]
                    min_cnt = classes[-1]["count"]
                    ratio = round(min_cnt / maj_cnt, 3) if maj_cnt > 0 else 1.0
                    severity = (
                        "Severe" if ratio < 0.2 else "Moderate" if ratio < 0.5 else "Balanced"
                    )
                    is_hinted_target = any(h in c["name"].lower() for h in target_name_hints)

                    imbalance_targets.append(
                        {
                            "column": c["name"],
                            "is_recommended_target": is_hinted_target,
                            "class_count": len(classes),
                            "minority_to_majority_ratio": ratio,
                            "severity": severity,
                            "classes": classes,
                        }
                    )

                    rare = [cl for cl in classes if cl["pct"] < 5.0]
                    if rare:
                        unusual_categories.append(
                            {
                                "column": c["name"],
                                "rare_values": rare[:4],
                            }
                        )
                        is_demo = any(h in c["name"].lower() for h in demographic_hints)
                        underrepresented_groups.append(
                            {
                                "column": c["name"],
                                "is_group_attribute": is_demo,
                                "underrepresented": rare[:4],
                                "dominant": classes[0],
                            }
                        )

        imbalance_targets.sort(
            key=lambda x: (not x["is_recommended_target"], x["minority_to_majority_ratio"])
        )

        # --- 10 Category Summary Checklist ---
        flagged_imbalance = [t for t in imbalance_targets if t["severity"] != "Balanced"]
        categories_summary = [
            {
                "id": "missing_values",
                "name": "Missing values",
                "description": "Nulls, empty strings, missing fields",
                "status": "issue" if missing_columns else "healthy",
                "count": len(missing_columns),
                "detail": f"{total_missing_cells:,} missing cells across {len(missing_columns)} cols"
                if missing_columns
                else "No missing values detected",
            },
            {
                "id": "duplicates",
                "name": "Duplicates",
                "description": "Duplicate rows and duplicate records",
                "status": "warning" if duplicate_rows > 0 else "healthy",
                "count": duplicate_rows,
                "detail": f"{duplicate_rows:,} duplicate rows ({duplicate_pct}%)"
                if duplicate_rows > 0
                else "No duplicate rows",
            },
            {
                "id": "type_inconsistency",
                "name": "Type inconsistency",
                "description": "Numbers stored as strings, mixed types",
                "status": "warning" if type_inconsistencies else "healthy",
                "count": len(type_inconsistencies),
                "detail": f"{len(type_inconsistencies)} column(s) with mixed/string-numeric types"
                if type_inconsistencies
                else "All column types consistent",
            },
            {
                "id": "outliers",
                "name": "Outliers",
                "description": "IQR and Z-score numerical anomalies",
                "status": "warning" if (iqr_outliers or zscore_outliers) else "healthy",
                "count": len({o["column"] for o in iqr_outliers + zscore_outliers}),
                "detail": f"{len(iqr_outliers)} col(s) with IQR outliers, {len(zscore_outliers)} with Z-score > 3"
                if (iqr_outliers or zscore_outliers)
                else "No statistical outliers detected",
            },
            {
                "id": "invalid_values",
                "name": "Invalid values",
                "description": "Values outside domain constraints",
                "status": "issue" if invalid_values else "healthy",
                "count": len(invalid_values),
                "detail": f"{len(invalid_values)} constraint violation(s)"
                if invalid_values
                else "No constraint violations",
            },
            {
                "id": "constant_columns",
                "name": "Constant columns",
                "description": "Columns containing only one unique value",
                "status": "warning" if constant_columns else "healthy",
                "count": len(constant_columns),
                "detail": f"{len(constant_columns)} zero-variance column(s)"
                if constant_columns
                else "No constant columns",
            },
            {
                "id": "high_cardinality",
                "name": "High cardinality",
                "description": "Categorical columns with excessive unique values",
                "status": "warning" if high_cardinality_columns else "healthy",
                "count": len(high_cardinality_columns),
                "detail": f"{len(high_cardinality_columns)} high-cardinality column(s)"
                if high_cardinality_columns
                else "Cardinality within normal range",
            },
            {
                "id": "data_imbalance",
                "name": "Data imbalance",
                "description": "Uneven class distributions",
                "status": "warning" if flagged_imbalance else "healthy",
                "count": len(flagged_imbalance),
                "detail": f"{len(flagged_imbalance)} column(s) with uneven class ratios"
                if flagged_imbalance
                else "Class distributions balanced",
            },
            {
                "id": "formatting_issues",
                "name": "Formatting issues",
                "description": "Inconsistent casing and whitespace",
                "status": "warning" if formatting_issues else "healthy",
                "count": len(formatting_issues),
                "detail": f"{len(formatting_issues)} column(s) with casing/whitespace drift"
                if formatting_issues
                else "Consistent string formatting",
            },
            {
                "id": "correlations",
                "name": "Correlations",
                "description": "Highly correlated numerical features (|r| >= 0.7)",
                "status": "warning" if high_correlations else "healthy",
                "count": len(high_correlations),
                "detail": f"{len(high_correlations)} highly correlated feature pair(s)"
                if high_correlations
                else "No strong collinearity detected",
            },
        ]

        issues_count = sum(1 for c in categories_summary if c["status"] == "issue")
        warnings_count = sum(1 for c in categories_summary if c["status"] == "warning")
        healthy_count = sum(1 for c in categories_summary if c["status"] == "healthy")
        quality_score = max(0, 100 - (issues_count * 12) - (warnings_count * 5))

        elapsed_ms = max(1, round((time.perf_counter() - started) * 1000))
        return {
            "total_rows": total_rows,
            "total_columns": num_cols,
            "quality_score": quality_score,
            "healthy_checks": healthy_count,
            "warning_checks": warnings_count,
            "issue_checks": issues_count,
            "profile_time_ms": elapsed_ms,
            "categories": categories_summary,
            "missing_analysis": {
                "total_missing_cells": total_missing_cells,
                "multi_missing_rows": multi_missing_rows,
                "columns": missing_columns,
                "patterns": missing_patterns,
            },
            "anomaly_detection": {
                "iqr_outliers": iqr_outliers,
                "zscore_outliers": zscore_outliers,
                "unusual_categories": unusual_categories,
                "distribution_shifts": distribution_shifts,
                "type_inconsistencies": type_inconsistencies,
                "invalid_values": invalid_values,
                "formatting_issues": formatting_issues,
                "constant_columns": constant_columns,
                "high_cardinality_columns": high_cardinality_columns,
                "high_correlations": high_correlations,
            },
            "data_imbalance": {
                "targets": imbalance_targets,
            },
            "sampling_representation": {
                "disclaimer": (
                    "Column statistics can surface underrepresented groups and subset shifts, "
                    "but cannot conclusively prove bias without domain and collection context."
                ),
                "underrepresented_groups": underrepresented_groups,
                "subset_shifts": distribution_shifts,
            },
        }
    except duckdb.Error as exc:
        raise ValueError(f"Failed to run quality analysis: {exc}") from exc
    finally:
        conn.close()
