"""Content-based dataset upload validation and format/encoding/delimiter detection."""

import csv
import hashlib
import io
import json
import zipfile
from dataclasses import dataclass
from pathlib import Path

from app.config import Settings
from app.core.exceptions import ValidationError

SUPPORTED_FORMATS = {"csv", "xlsx", "xls", "json"}

_BINARY_SIGNATURES: tuple[tuple[bytes, str], ...] = (
    (b"%PDF-", "PDF"),
    (b"\x89PNG\r\n\x1a\n", "PNG image"),
    (b"\xff\xd8\xff", "JPEG image"),
    (b"GIF8", "GIF image"),
    (b"MZ", "Windows executable"),
    (b"\x7fELF", "ELF binary"),
    (b"\xcf\xfa\xed\xfe", "Mach-O binary"),
    (b"\xca\xfe\xba\xbe", "Mach-O universal binary"),
)

_ZIP_MAGIC = b"PK\x03\x04"
_OLE2_MAGIC = b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1"


@dataclass(frozen=True, slots=True)
class ValidatedFilePayload:
    """Verified upload payload after content inspection and hash computation."""

    filename: str
    detected_format: str
    file_hash: str
    file_size_bytes: int
    encoding: str | None
    delimiter: str | None
    raw_bytes: bytes


def _detect_binary_signature(raw_bytes: bytes) -> str | None:
    for magic, label in _BINARY_SIGNATURES:
        if raw_bytes.startswith(magic):
            return label
    return None


def _decode_text_bytes(raw_bytes: bytes) -> tuple[str, str]:
    if b"\x00" in raw_bytes[:8192]:
        raise ValidationError("Binary null bytes detected; file is not valid text data.")
    for enc in ("utf-8-sig", "utf-8", "cp1252", "latin-1"):
        try:
            text = raw_bytes.decode(enc)
            return text, enc
        except UnicodeDecodeError:
            continue
    raise ValidationError("Unable to decode file character encoding cleanly.")


def _detect_csv_delimiter(sample: str) -> str:
    lines = [line for line in sample.splitlines() if line.strip()][:25]
    snippet = "\n".join(lines)
    if not snippet:
        return ","
    try:
        dialect = csv.Sniffer().sniff(snippet, delimiters=",;\t|")
        if dialect.delimiter in {",", ";", "\t", "|"}:
            return dialect.delimiter
    except csv.Error:
        pass

    candidates = [",", ";", "\t", "|"]
    counts = {sep: snippet.count(sep) for sep in candidates}
    best = max(counts, key=lambda k: counts[k])
    return best if counts[best] > 0 else ","


def _validate_xlsx(raw_bytes: bytes, max_uncompressed_bytes: int) -> None:
    if not raw_bytes.startswith(_ZIP_MAGIC):
        raise ValidationError("File content is not a valid XLSX OpenXML workbook.")
    try:
        with zipfile.ZipFile(io.BytesIO(raw_bytes)) as archive:
            infos = archive.infolist()
            if not infos:
                raise ValidationError("Uploaded XLSX archive is empty.")
            names = {info.filename for info in infos}
            if "[Content_Types].xml" not in names or not any(
                name.startswith("xl/") for name in names
            ):
                raise ValidationError("Archive does not contain valid Excel worksheet structures.")

            total_uncompressed = 0
            for info in infos:
                total_uncompressed += max(0, info.file_size)
                if total_uncompressed > max_uncompressed_bytes:
                    raise ValidationError(
                        "Spreadsheet archive expands beyond safe memory limits."
                    )
                if info.compress_size > 0 and info.file_size > 10 * 1024 * 1024:
                    ratio = info.file_size / info.compress_size
                    if ratio > 100:
                        raise ValidationError(
                            "Suspicious compression ratio detected in spreadsheet archive."
                        )
    except zipfile.BadZipFile as exc:
        raise ValidationError("Corrupted or invalid XLSX archive.") from exc


def _validate_xls(raw_bytes: bytes) -> None:
    if not raw_bytes.startswith(_OLE2_MAGIC):
        raise ValidationError("File content is not a valid legacy XLS Excel workbook.")


def _validate_json(raw_bytes: bytes) -> str:
    binary_match = _detect_binary_signature(raw_bytes)
    if binary_match:
        raise ValidationError(f"Expected JSON dataset, but detected {binary_match} content.")
    if raw_bytes.startswith((_ZIP_MAGIC, _OLE2_MAGIC)):
        raise ValidationError("Expected JSON dataset, but detected binary archive content.")

    text, encoding = _decode_text_bytes(raw_bytes)
    stripped = text.strip()
    if not stripped:
        raise ValidationError("JSON file is empty.")
    try:
        parsed = json.loads(stripped)
    except json.JSONDecodeError as exc:
        raise ValidationError(f"Invalid JSON syntax: {exc.msg} (line {exc.lineno}).") from exc

    if not isinstance(parsed, (list, dict)) or len(parsed) == 0:
        raise ValidationError("JSON dataset must contain a non-empty array or object.")
    return encoding


def _validate_csv(raw_bytes: bytes) -> tuple[str, str]:
    binary_match = _detect_binary_signature(raw_bytes)
    if binary_match:
        raise ValidationError(f"Expected CSV text, but detected {binary_match} content.")
    if raw_bytes.startswith((_ZIP_MAGIC, _OLE2_MAGIC)):
        raise ValidationError(
            "File content appears to be a binary workbook/archive rather than plain CSV."
        )

    text, encoding = _decode_text_bytes(raw_bytes)
    if not text.strip():
        raise ValidationError("CSV file is empty.")
    delimiter = _detect_csv_delimiter(text[:16384])
    return encoding, delimiter


def inspect_and_validate_upload(
    *,
    filename: str | None,
    raw_bytes: bytes,
    settings: Settings,
) -> ValidatedFilePayload:
    """Inspect upload bytes, enforce size/security limits, and identify format."""
    if not raw_bytes:
        raise ValidationError("Uploaded file is empty.")

    size_bytes = len(raw_bytes)
    if size_bytes > settings.max_upload_size_bytes:
        raise ValidationError(
            f"File exceeds the {settings.MAX_UPLOAD_SIZE_MB} MB upload limit."
        )

    clean_name = Path(filename or "dataset").name.strip()
    ext = Path(clean_name).suffix.lower().lstrip(".")
    if ext not in SUPPORTED_FORMATS:
        raise ValidationError(
            "Unsupported file format. Please upload a .csv, .xlsx, .xls, or .json file."
        )

    encoding: str | None = None
    delimiter: str | None = None

    if ext == "xlsx":
        _validate_xlsx(raw_bytes, settings.max_uncompressed_spreadsheet_bytes)
    elif ext == "xls":
        _validate_xls(raw_bytes)
    elif ext == "json":
        encoding = _validate_json(raw_bytes)
    elif ext == "csv":
        encoding, delimiter = _validate_csv(raw_bytes)

    file_hash = hashlib.sha256(raw_bytes).hexdigest()
    return ValidatedFilePayload(
        filename=clean_name,
        detected_format=ext,
        file_hash=file_hash,
        file_size_bytes=size_bytes,
        encoding=encoding,
        delimiter=delimiter,
        raw_bytes=raw_bytes,
    )
