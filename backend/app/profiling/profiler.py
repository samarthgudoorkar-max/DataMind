"""Statistical dataset profiling and JSON-safe preview serialization."""

import math
from datetime import date, datetime
from typing import Any

import numpy as np
import pandas as pd
from pandas.api import types as pd_types


def _to_json_scalar(value: Any) -> Any:
    """Convert NumPy/Pandas scalars and NaN/Inf values into strict JSON-safe primitives."""
    if value is None:
        return None
    if isinstance(value, (pd.Timestamp, datetime, date)):
        return value.isoformat()
    if isinstance(value, np.bool_):
        return bool(value)
    if isinstance(value, np.integer):
        return int(value)
    if isinstance(value, (np.floating, float)):
        fval = float(value)
        return None if (math.isnan(fval) or math.isinf(fval)) else round(fval, 6)
    try:
        if pd.isna(value):
            return None
    except (TypeError, ValueError):
        pass
    if isinstance(value, (str, int, bool)):
        return value
    return str(value)


def _infer_semantic_type(series: pd.Series) -> str:
    if pd_types.is_bool_dtype(series):
        return "boolean"
    if pd_types.is_integer_dtype(series):
        return "integer"
    if pd_types.is_float_dtype(series):
        return "float"
    if pd_types.is_datetime64_any_dtype(series):
        return "datetime"

    non_null = series.dropna()
    if non_null.empty:
        return "text"

    if pd_types.is_string_dtype(series) or pd_types.is_object_dtype(series):
        sample = non_null.astype(str).head(100)
        parsed_dates = pd.to_datetime(sample, errors="coerce", format="mixed")
        if parsed_dates.notna().mean() >= 0.85:
            return "datetime"
        unique_ratio = non_null.nunique(dropna=True) / max(len(non_null), 1)
        if non_null.nunique(dropna=True) <= 30 or unique_ratio <= 0.25:
            return "categorical"
        return "text"

    return "categorical"


def profile_dataframe(
    df: pd.DataFrame,
    *,
    encoding: str | None = None,
    delimiter: str | None = None,
) -> dict[str, Any]:
    """Compute column schemas, missingness, duplicates, and basic numeric stats."""
    row_count = int(len(df))
    column_count = int(len(df.columns))
    total_cells = max(row_count * column_count, 1)
    missing_cell_count = int(df.isna().sum().sum())
    missing_cell_pct = round((missing_cell_count / total_cells) * 100.0, 2)
    try:
        duplicate_row_count = int(df.duplicated().sum())
    except TypeError:
        duplicate_row_count = int(df.astype(str).duplicated().sum())
    duplicate_pct = (duplicate_row_count / max(row_count, 1)) * 100.0

    quality_score = round(
        max(0.0, min(100.0, 100.0 - (missing_cell_pct * 0.7) - (duplicate_pct * 0.3))),
        1,
    )

    columns: list[dict[str, Any]] = []
    for col_name in df.columns:
        series = df[col_name]
        inferred_type = _infer_semantic_type(series)
        null_count = int(series.isna().sum())
        null_pct = round((null_count / max(row_count, 1)) * 100.0, 2)
        try:
            unique_count = int(series.nunique(dropna=True))
        except TypeError:
            unique_count = int(series.astype(str).nunique(dropna=True))

        sample_values = [_to_json_scalar(v) for v in series.dropna().head(5).tolist()]

        numeric_stats: dict[str, Any] = {}
        if inferred_type in {"integer", "float"}:
            clean_num = pd.to_numeric(series, errors="coerce").dropna()
            if not clean_num.empty:
                numeric_stats = {
                    "mean": _to_json_scalar(clean_num.mean()),
                    "median": _to_json_scalar(clean_num.median()),
                    "std": _to_json_scalar(clean_num.std(ddof=1)) if len(clean_num) > 1 else 0.0,
                    "min": _to_json_scalar(clean_num.min()),
                    "max": _to_json_scalar(clean_num.max()),
                }

        columns.append(
            {
                "name": str(col_name),
                "inferred_type": inferred_type,
                "pandas_dtype": str(series.dtype),
                "null_count": null_count,
                "null_pct": null_pct,
                "unique_count": unique_count,
                "sample_values": sample_values,
                "stats": numeric_stats or None,
            }
        )

    return {
        "row_count": row_count,
        "column_count": column_count,
        "duplicate_row_count": duplicate_row_count,
        "missing_cell_count": missing_cell_count,
        "missing_cell_pct": missing_cell_pct,
        "quality_score": quality_score,
        "encoding": encoding,
        "delimiter": delimiter,
        "columns": columns,
    }


def dataframe_to_preview_rows(
    df: pd.DataFrame,
    *,
    offset: int = 0,
    limit: int = 100,
) -> list[dict[str, Any]]:
    """Slice DataFrame and return JSON-safe row records."""
    sliced = df.iloc[offset : offset + limit]
    records: list[dict[str, Any]] = []
    cols = [str(c) for c in sliced.columns]
    for row in sliced.itertuples(index=False, name=None):
        records.append(
            {col: _to_json_scalar(val) for col, val in zip(cols, row, strict=True)}
        )
    return records
