"""Integration tests for CSV, XLSX, and JSON upload, profiling, preview, and CRUD."""

import io
import json

import pandas as pd
from httpx import AsyncClient

from tests.conftest import create_test_jwt


def _make_xlsx_bytes(df: pd.DataFrame) -> bytes:
    buf = io.BytesIO()
    with pd.ExcelWriter(buf, engine="openpyxl") as writer:
        df.to_excel(writer, index=False)
    return buf.getvalue()


async def test_upload_csv_profiles_persists_and_previews_real_rows(
    client: AsyncClient,
) -> None:
    token = create_test_jwt(email="csv@datamind.ai")
    csv_bytes = (
        b"region,revenue,units,order_date\n"
        b"North,1250.5,10,2026-01-01\n"
        b"South,840.0,6,2026-01-02\n"
        b"North,1500.25,12,2026-01-03\n"
    )

    res = await client.post(
        "/api/v1/datasets/upload",
        headers={"Authorization": f"Bearer {token}"},
        files={"file": ("sales_q1.csv", csv_bytes, "text/csv")},
        data={"name": "Q1 Sales"},
    )
    assert res.status_code == 201
    body = res.json()
    dataset = body["dataset"]
    assert dataset["name"] == "Q1 Sales"
    assert dataset["format"] == "csv"
    assert dataset["row_count"] == 3
    assert dataset["column_count"] == 4
    assert dataset["file_size_bytes"] == len(csv_bytes)
    assert body["profile"]["quality_score"] == 100.0
    assert len(body["versions"]) == 1

    dataset_id = dataset["id"]

    # Check dashboard overview reflects real uploaded dataset and activity
    overview = await client.get(
        "/api/v1/dashboard/overview",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert overview.status_code == 200
    ov_json = overview.json()
    assert ov_json["dataset_count"] == 1
    assert ov_json["total_rows_analyzed"] == 3
    assert len(ov_json["recent_datasets"]) == 1
    assert ov_json["recent_datasets"][0]["id"] == dataset_id
    assert len(ov_json["recent_activity"]) >= 1

    # Check preview returns real rows parsed from storage
    preview = await client.get(
        f"/api/v1/datasets/{dataset_id}/preview?limit=2&offset=1",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert preview.status_code == 200
    pv_json = preview.json()
    assert pv_json["total_rows"] == 3
    assert len(pv_json["rows"]) == 2
    assert pv_json["rows"][0]["region"] == "South"
    assert pv_json["rows"][0]["revenue"] == 840.0

    # Check duplicate detection returns 409, and allow_duplicate=true succeeds
    dup_res = await client.post(
        "/api/v1/datasets/upload",
        headers={"Authorization": f"Bearer {token}"},
        files={"file": ("sales_q1.csv", csv_bytes, "text/csv")},
    )
    assert dup_res.status_code == 409
    assert dup_res.json()["error"]["code"] == "DUPLICATE_DATASET"

    allow_dup_res = await client.post(
        "/api/v1/datasets/upload",
        headers={"Authorization": f"Bearer {token}"},
        files={"file": ("sales_q1_copy.csv", csv_bytes, "text/csv")},
        data={"allow_duplicate": "true"},
    )
    assert allow_dup_res.status_code == 201


async def test_upload_xlsx_and_json_datasets(client: AsyncClient) -> None:
    token = create_test_jwt(email="multi@datamind.ai")

    df = pd.DataFrame(
        {
            "product": ["Alpha", "Beta"],
            "price": [19.99, 49.5],
            "in_stock": [True, False],
        }
    )
    xlsx_bytes = _make_xlsx_bytes(df)
    xlsx_res = await client.post(
        "/api/v1/datasets/upload",
        headers={"Authorization": f"Bearer {token}"},
        files={
            "file": (
                "catalog.xlsx",
                xlsx_bytes,
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            )
        },
    )
    assert xlsx_res.status_code == 201
    assert xlsx_res.json()["dataset"]["format"] == "xlsx"
    assert xlsx_res.json()["dataset"]["row_count"] == 2

    json_payload = json.dumps(
        [
            {"customer": "Acme", "spend": 1200, "tier": "enterprise"},
            {"customer": "Nova", "spend": 450, "tier": "growth"},
        ]
    ).encode("utf-8")
    json_res = await client.post(
        "/api/v1/datasets/upload",
        headers={"Authorization": f"Bearer {token}"},
        files={"file": ("customers.json", json_payload, "application/json")},
    )
    assert json_res.status_code == 201
    assert json_res.json()["dataset"]["format"] == "json"
    assert json_res.json()["dataset"]["column_count"] == 3

    listed = await client.get(
        "/api/v1/datasets",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert listed.status_code == 200
    assert len(listed.json()) == 2
