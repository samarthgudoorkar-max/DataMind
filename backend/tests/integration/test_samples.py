"""Integration and data-safety tests for read-only sample preview, download, and import."""

from httpx import AsyncClient
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.database.models import AnalysisJob, Dataset, DatasetVersion
from tests.conftest import create_test_jwt


async def test_list_and_preview_all_four_sample_formats_without_database_mutation(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    token = create_test_jwt(email="samples@datamind.ai")
    headers = {"Authorization": f"Bearer {token}"}

    list_res = await client.get("/api/v1/samples", headers=headers)
    assert list_res.status_code == 200
    samples = list_res.json()
    assert len(samples) == 4
    assert [s["format"] for s in samples] == ["csv", "xlsx", "xls", "json"]
    assert all(s["is_sample"] is True for s in samples)

    for sample in samples:
        preview_res = await client.get(
            f"/api/v1/samples/{sample['id']}/preview?offset=0&limit=10",
            headers=headers,
        )
        assert preview_res.status_code == 200, preview_res.text
        pv = preview_res.json()
        assert pv["is_sample"] is True
        assert pv["filename"] == sample["filename"]
        assert pv["format"] == sample["format"]
        assert pv["total_rows"] == 500
        assert pv["column_count"] == 11
        assert len(pv["rows"]) == 10
        assert len(pv["columns"]) == 11
        assert pv["profile"]["duplicate_row_count"] == 7
        assert pv["profile"]["missing_cell_count"] == 62
        assert len(pv["profile"]["columns"]) == 11

    dataset_count = (await db_session.execute(select(func.count(Dataset.id)))).scalar_one()
    version_count = (
        await db_session.execute(select(func.count(DatasetVersion.id)))
    ).scalar_one()
    job_count = (await db_session.execute(select(func.count(AnalysisJob.id)))).scalar_one()
    assert dataset_count == 0
    assert version_count == 0
    assert job_count == 0


async def test_download_all_four_sample_formats_returns_original_bytes_and_preserves_db(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    token = create_test_jwt(email="dl@datamind.ai")
    headers = {"Authorization": f"Bearer {token}"}
    settings = get_settings()

    list_res = await client.get("/api/v1/samples", headers=headers)
    samples = list_res.json()

    for sample in samples:
        dl_res = await client.get(
            f"/api/v1/samples/{sample['id']}/download",
            headers=headers,
        )
        assert dl_res.status_code == 200
        disposition = dl_res.headers.get("content-disposition", "")
        assert f'filename="{sample["filename"]}"' in disposition
        expected_bytes = (
            settings.resolved_sample_datasets_dir / sample["filename"]
        ).read_bytes()
        assert dl_res.content == expected_bytes

    dataset_count = (await db_session.execute(select(func.count(Dataset.id)))).scalar_one()
    assert dataset_count == 0


async def test_importing_all_four_downloaded_samples_via_upload_pipeline_and_duplicate_handling(
    client: AsyncClient,
) -> None:
    token = create_test_jwt(email="importer@datamind.ai")
    headers = {"Authorization": f"Bearer {token}"}

    samples = (await client.get("/api/v1/samples", headers=headers)).json()

    imported_ids: list[str] = []
    for sample in samples:
        raw_bytes = (
            await client.get(f"/api/v1/samples/{sample['id']}/download", headers=headers)
        ).content
        upload_res = await client.post(
            "/api/v1/datasets/upload",
            headers=headers,
            files={"file": (sample["filename"], raw_bytes, "application/octet-stream")},
        )
        assert upload_res.status_code == 201, upload_res.text
        created = upload_res.json()
        assert created["dataset"]["format"] == sample["format"]
        assert created["dataset"]["row_count"] == 500
        assert created["dataset"]["column_count"] == 11
        imported_ids.append(created["dataset"]["id"])

    # Verify duplicate import detection on CSV sample
    csv_sample = samples[0]
    csv_bytes = (
        await client.get(f"/api/v1/samples/{csv_sample['id']}/download", headers=headers)
    ).content
    dup_res = await client.post(
        "/api/v1/datasets/upload",
        headers=headers,
        files={"file": (csv_sample["filename"], csv_bytes, "text/csv")},
    )
    assert dup_res.status_code == 409
    assert dup_res.json()["error"]["code"] == "DUPLICATE_DATASET"

    # Verify allow_duplicate=true succeeds
    dup_override = await client.post(
        "/api/v1/datasets/upload",
        headers=headers,
        files={"file": (csv_sample["filename"], csv_bytes, "text/csv")},
        data={"allow_duplicate": "true"},
    )
    assert dup_override.status_code == 201

    # Verify preview works for legacy XLS imported dataset
    xls_dataset_id = imported_ids[2]
    xls_preview = await client.get(
        f"/api/v1/datasets/{xls_dataset_id}/preview?limit=5",
        headers=headers,
    )
    assert xls_preview.status_code == 200
    assert xls_preview.json()["total_rows"] == 500
    assert len(xls_preview.json()["rows"]) == 5


async def test_unknown_sample_id_returns_404_and_requires_auth(
    client: AsyncClient,
) -> None:
    unauth = await client.get("/api/v1/samples")
    assert unauth.status_code == 401

    token = create_test_jwt(email="samples@datamind.ai")
    bad = await client.get(
        "/api/v1/samples/..%2F..%2Fetc%2Fpasswd/preview",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert bad.status_code == 404

    bad_dl = await client.get(
        "/api/v1/samples/nonexistent/download",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert bad_dl.status_code == 404
