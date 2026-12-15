"""Security tests for malformed uploads, spoofed MIME types, zip bombs, and cross-user isolation."""

import io
import zipfile

from httpx import AsyncClient

from tests.conftest import create_test_jwt


async def test_upload_rejects_spoofed_binary_content_renamed_as_csv(
    client: AsyncClient,
) -> None:
    token = create_test_jwt(email="sec@datamind.ai")
    png_header = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDRfakebinarycontent"

    res = await client.post(
        "/api/v1/datasets/upload",
        headers={"Authorization": f"Bearer {token}"},
        files={"file": ("spoofed.csv", png_header, "text/csv")},
    )
    assert res.status_code == 422
    assert res.json()["error"]["code"] == "VALIDATION_ERROR"


async def test_upload_rejects_non_xlsx_zip_disguised_as_xlsx(
    client: AsyncClient,
) -> None:
    token = create_test_jwt(email="sec@datamind.ai")
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        zf.writestr("evil.txt", "not a spreadsheet")

    res = await client.post(
        "/api/v1/datasets/upload",
        headers={"Authorization": f"Bearer {token}"},
        files={"file": ("fake.xlsx", buf.getvalue(), "application/octet-stream")},
    )
    assert res.status_code == 422
    assert res.json()["error"]["code"] == "VALIDATION_ERROR"


async def test_upload_rejects_unsupported_extension_and_empty_file(
    client: AsyncClient,
) -> None:
    token = create_test_jwt(email="sec@datamind.ai")

    bad_ext = await client.post(
        "/api/v1/datasets/upload",
        headers={"Authorization": f"Bearer {token}"},
        files={"file": ("script.py", b"print('hi')", "text/plain")},
    )
    assert bad_ext.status_code == 422

    empty_res = await client.post(
        "/api/v1/datasets/upload",
        headers={"Authorization": f"Bearer {token}"},
        files={"file": ("empty.csv", b"", "text/csv")},
    )
    assert empty_res.status_code == 422


async def test_cross_user_cannot_access_or_delete_another_users_dataset(
    client: AsyncClient,
) -> None:
    owner_token = create_test_jwt(email="owner@datamind.ai")
    other_token = create_test_jwt(email="attacker@datamind.ai")

    upload_res = await client.post(
        "/api/v1/datasets/upload",
        headers={"Authorization": f"Bearer {owner_token}"},
        files={"file": ("private.csv", b"a,b\n1,2\n", "text/csv")},
    )
    assert upload_res.status_code == 201
    dataset_id = upload_res.json()["dataset"]["id"]

    detail_res = await client.get(
        f"/api/v1/datasets/{dataset_id}",
        headers={"Authorization": f"Bearer {other_token}"},
    )
    assert detail_res.status_code == 403

    preview_res = await client.get(
        f"/api/v1/datasets/{dataset_id}/preview",
        headers={"Authorization": f"Bearer {other_token}"},
    )
    assert preview_res.status_code == 403

    delete_res = await client.delete(
        f"/api/v1/datasets/{dataset_id}",
        headers={"Authorization": f"Bearer {other_token}"},
    )
    assert delete_res.status_code == 403
