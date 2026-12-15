"""Private object storage abstraction supporting local dev storage and Supabase Storage."""

import re
from abc import ABC, abstractmethod
from pathlib import Path
from uuid import UUID

from app.config import Settings
from app.core.exceptions import StorageError

_UNSAFE_FILENAME_RE = re.compile(r"[^A-Za-z0-9._-]+")


def sanitize_filename(filename: str | None) -> str:
    """Return a safe basename stripped of directory components and unsafe characters."""
    base = Path(filename or "dataset").name.strip()
    cleaned = _UNSAFE_FILENAME_RE.sub("_", base).strip("._")
    return cleaned[:120] if cleaned else "dataset"


def build_storage_key(
    *,
    owner_id: UUID,
    dataset_id: UUID,
    version_number: int,
    filename: str,
) -> str:
    """Build a deterministic tenant-isolated storage path key."""
    safe_name = sanitize_filename(filename)
    return f"{owner_id}/{dataset_id}/v{version_number}_{safe_name}"


class StorageBackend(ABC):
    """Abstract binary object store for immutable dataset version files."""

    @abstractmethod
    def save_bytes(self, key: str, data: bytes, content_type: str) -> str:
        """Persist raw bytes at the given key and return the canonical storage path."""

    @abstractmethod
    def read_bytes(self, key: str) -> bytes:
        """Read raw bytes stored at the given key."""

    @abstractmethod
    def delete_object(self, key: str) -> None:
        """Delete an object if present."""


class LocalStorageBackend(StorageBackend):
    """Filesystem-backed storage isolated under a configured root directory."""

    def __init__(self, base_dir: Path) -> None:
        self.base_dir = base_dir.resolve()
        self.base_dir.mkdir(parents=True, exist_ok=True)

    def _resolve_safe(self, key: str) -> Path:
        if not key or key.startswith("/") or "\\" in key or ".." in Path(key).parts:
            raise StorageError("Invalid storage object path.")
        target = (self.base_dir / key).resolve()
        if not target.is_relative_to(self.base_dir):
            raise StorageError("Storage path traversal blocked.")
        return target

    def save_bytes(self, key: str, data: bytes, content_type: str) -> str:
        del content_type
        target = self._resolve_safe(key)
        target.parent.mkdir(parents=True, exist_ok=True)
        tmp_path = target.with_suffix(target.suffix + ".tmp")
        try:
            tmp_path.write_bytes(data)
            tmp_path.replace(target)
        except OSError as exc:
            raise StorageError("Failed to persist dataset file locally.") from exc
        return key

    def read_bytes(self, key: str) -> bytes:
        target = self._resolve_safe(key)
        if not target.is_file():
            raise StorageError("Stored dataset file could not be found.")
        try:
            return target.read_bytes()
        except OSError as exc:
            raise StorageError("Failed to read stored dataset file.") from exc

    def delete_object(self, key: str) -> None:
        target = self._resolve_safe(key)
        try:
            if target.is_file():
                target.unlink()
        except OSError as exc:
            raise StorageError("Failed to delete stored dataset file.") from exc


class SupabaseStorageBackend(StorageBackend):
    """Private Supabase Storage bucket backend using server-side service credentials."""

    def __init__(self, url: str, service_role_key: str, bucket: str) -> None:
        if not url or not service_role_key:
            raise StorageError("Supabase storage credentials are not configured.")
        from supabase import create_client

        self._client = create_client(url, service_role_key)
        self._bucket = bucket

    def save_bytes(self, key: str, data: bytes, content_type: str) -> str:
        try:
            self._client.storage.from_(self._bucket).upload(
                path=key,
                file=data,
                file_options={"content-type": content_type, "upsert": "true"},
            )
        except Exception as exc:
            raise StorageError("Failed to upload dataset to Supabase storage.") from exc
        return key

    def read_bytes(self, key: str) -> bytes:
        try:
            content = self._client.storage.from_(self._bucket).download(key)
            if not isinstance(content, (bytes, bytearray)):
                raise StorageError("Unexpected payload type returned from Supabase storage.")
            return bytes(content)
        except StorageError:
            raise
        except Exception as exc:
            raise StorageError("Failed to download dataset from Supabase storage.") from exc

    def delete_object(self, key: str) -> None:
        try:
            self._client.storage.from_(self._bucket).remove([key])
        except Exception as exc:
            raise StorageError("Failed to delete dataset from Supabase storage.") from exc


def get_storage_backend(settings: Settings) -> StorageBackend:
    """Instantiate the configured storage backend."""
    if settings.STORAGE_BACKEND == "supabase":
        return SupabaseStorageBackend(
            url=settings.SUPABASE_URL,
            service_role_key=settings.SUPABASE_SERVICE_ROLE_KEY,
            bucket=settings.SUPABASE_STORAGE_BUCKET,
        )
    return LocalStorageBackend(settings.resolved_storage_dir)
