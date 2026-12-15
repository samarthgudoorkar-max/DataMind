"""Security tests verifying authentication enforcement and header spoofing protection."""

from uuid import uuid4

from httpx import AsyncClient


async def test_protected_endpoint_rejects_missing_auth(client: AsyncClient) -> None:
    response = await client.get("/api/v1/dashboard/overview")
    assert response.status_code == 401
    body = response.json()
    assert body["error"]["code"] == "AUTHENTICATION_ERROR"


async def test_protected_endpoint_rejects_spoofed_user_header_without_jwt(
    client: AsyncClient,
) -> None:
    response = await client.get(
        "/api/v1/dashboard/overview",
        headers={"X-User-Id": str(uuid4())},
    )
    assert response.status_code == 401


async def test_protected_endpoint_rejects_invalid_bearer_token(client: AsyncClient) -> None:
    response = await client.get(
        "/api/v1/dashboard/overview",
        headers={"Authorization": "Bearer not-a-valid-jwt"},
    )
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "AUTHENTICATION_ERROR"
