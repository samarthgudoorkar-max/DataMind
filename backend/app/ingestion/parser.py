"""Dataset parsing into validated Pandas DataFrames."""

import io
import json
from dataclasses import dataclass
from typing import Any

import pandas as pd

from app.core.exceptions import ValidationError
from app.ingestion.validator import ValidatedFilePayload


@dataclass(slots=True)
class ParsedDataset:
    """Normalized DataFrame and parsing metadata."""

    dataframe: pd.DataFrame
    encoding: str | None
    delimiter: str | None


def _normalize_column_names(columns: pd.Index) -> list[str]:
    seen: dict[str, int] = {}
    normalized: list[str] = []
    for idx, col in enumerate(columns):
        base = str(col).strip()
        if not base or base.lower().startswith("unnamed:"):
            base = f"column_{idx + 1}"
        count = seen.get(base, 0) + 1
        seen[base] = count
        normalized.append(base if count == 1 else f"{base}_{count}")
    return normalized


def _parse_json_to_dataframe(raw_bytes: bytes, encoding: str) -> pd.DataFrame:
    parsed: Any = json.loads(raw_bytes.decode(encoding))
    if isinstance(parsed, list):
        if all(isinstance(row, dict) for row in parsed):
            return pd.json_normalize(parsed, sep=".")
        return pd.DataFrame({"value": parsed})

    if isinstance(parsed, dict):
        # Support {"data": [...]} or {"records": [...]} wrappers cleanly
        for key in ("data", "records", "rows", "items"):
            candidate = parsed.get(key)
            if isinstance(candidate, list) and candidate and all(
                isinstance(item, dict) for item in candidate
            ):
                return pd.json_normalize(candidate, sep=".")
        if all(isinstance(v, list) for v in parsed.values()):
            lengths = {len(v) for v in parsed.values()}
            if len(lengths) == 1:
                return pd.DataFrame(parsed)
        return pd.json_normalize([parsed], sep=".")

    raise ValidationError("JSON structure cannot be represented as a table.")


def parse_dataset_bytes(
    *,
    raw_bytes: bytes,
    detected_format: str,
    encoding: str | None,
    delimiter: str | None,
    max_rows: int,
) -> ParsedDataset:
    """Parse validated file bytes into a bounded, normalized DataFrame."""
    try:
        if detected_format == "csv":
            df = pd.read_csv(
                io.BytesIO(raw_bytes),
                encoding=encoding or "utf-8",
                sep=delimiter or ",",
                nrows=max_rows + 1,
                low_memory=False,
            )
        elif detected_format == "xlsx":
            df = pd.read_excel(
                io.BytesIO(raw_bytes),
                engine="openpyxl",
                nrows=max_rows + 1,
            )
        elif detected_format == "xls":
            df = pd.read_excel(
                io.BytesIO(raw_bytes),
                engine="xlrd",
                nrows=max_rows + 1,
            )
        elif detected_format == "json":
            df = _parse_json_to_dataframe(raw_bytes, encoding or "utf-8")
        else:
            raise ValidationError(f"Unsupported dataset format: {detected_format}")
    except ValidationError:
        raise
    except Exception as exc:
        raise ValidationError(
            f"Could not parse {detected_format.upper()} file into tabular rows: {exc}"
        ) from exc

    if len(df) > max_rows:
        raise ValidationError(
            f"Dataset exceeds the {max_rows:,} row limit."
        )
    if len(df.columns) == 0 or len(df) == 0:
        raise ValidationError("The uploaded file does not contain any data rows.")

    df = df.copy()
    df.columns = pd.Index(_normalize_column_names(df.columns))
    df.reset_index(drop=True, inplace=True)
    return ParsedDataset(dataframe=df, encoding=encoding, delimiter=delimiter)


def parse_validated_upload(
    payload: ValidatedFilePayload,
    *,
    max_rows: int,
) -> ParsedDataset:
    """Parse a ValidatedFilePayload directly into a DataFrame."""
    return parse_dataset_bytes(
        raw_bytes=payload.raw_bytes,
        detected_format=payload.detected_format,
        encoding=payload.encoding,
        delimiter=payload.delimiter,
        max_rows=max_rows,
    )
