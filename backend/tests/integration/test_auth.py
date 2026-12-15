"""Integration tests for user signup, login, session verification, and logout."""

from httpx import AsyncClient


async def test_signup_login_me_and_logout_flow(client: AsyncClient) -> None:
    signup_res = await client.post(
        "/api/v1/auth/signup",
        json={
            "email": "Analyst@DataMind.ai",
            "password": "StrongPassword!123",
            "display_name": "Elena Vance",
        },
    )
    assert signup_res.status_code == 201
    signup_data = signup_res.json()
    assert signup_data["token_type"] == "bearer"
    assert signup_data["user"]["email"] == "analyst@datamind.ai"
    assert signup_data["user"]["display_name"] == "Elena Vance"
    token = signup_data["access_token"]

    me_res = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert me_res.status_code == 200
    assert me_res.json()["email"] == "analyst@datamind.ai"

    login_res = await client.post(
        "/api/v1/auth/login",
        json={"email": "analyst@datamind.ai", "password": "StrongPassword!123"},
    )
    assert login_res.status_code == 200
    assert login_res.json()["user"]["display_name"] == "Elena Vance"

    logout_res = await client.post(
        "/api/v1/auth/logout",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert logout_res.status_code == 200
    assert logout_res.json()["status"] == "signed_out"


async def test_signup_rejects_duplicate_email_and_login_rejects_bad_password(
    client: AsyncClient,
) -> None:
    payload = {
        "email": "dup@datamind.ai",
        "password": "StrongPassword!123",
        "display_name": "Dup User",
    }
    first = await client.post("/api/v1/auth/signup", json=payload)
    assert first.status_code == 201

    second = await client.post("/api/v1/auth/signup", json=payload)
    assert second.status_code == 409
    assert second.json()["error"]["code"] == "EMAIL_ALREADY_REGISTERED"

    bad_login = await client.post(
        "/api/v1/auth/login",
        json={"email": "dup@datamind.ai", "password": "WrongPassword"},
    )
    assert bad_login.status_code == 401
    assert bad_login.json()["error"]["code"] == "AUTHENTICATION_ERROR"
