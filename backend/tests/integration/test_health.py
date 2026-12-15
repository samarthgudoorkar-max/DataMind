"""Integration tests for health, readiness, and system capability endpoints."""

from httpx import AsyncClient


async def test_root_endpoint(client: AsyncClient) -> None:
    response = await client.get("/")
    assert response.status_code == 200
    body = response.json()
    assert body["service"] == "DataMind API"
    assert body["api_v1"] == "/api/v1"


async def test_health_endpoint_reports_real_postgres_status(client: AsyncClient) -> None:
    response = await client.get("/api/v1/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "healthy"
    assert body["checks"]["database"]["status"] == "up"
    assert isinstance(body["checks"]["database"]["latency_ms"], float)
    assert body["checks"]["ai"]["model"] == "openrouter/free"
    assert body["limits"]["max_upload_size_mb"] == 25
    assert body["limits"]["max_dataset_rows"] == 100_000


async def test_liveness_and_readiness_endpoints(client: AsyncClient) -> None:
    live = await client.get("/api/v1/health/live")
    assert live.status_code == 200
    assert live.json() == {"status": "alive"}

    ready = await client.get("/api/v1/health/ready")
    assert ready.status_code == 200
    ready_json = ready.json()
    assert ready_json["status"] == "ready"
    assert isinstance(ready_json["database_latency_ms"], float)


async def test_system_capabilities_endpoint(client: AsyncClient) -> None:
    response = await client.get("/api/v1/system/capabilities")
    assert response.status_code == 200
    body = response.json()
    assert body["python_engine_active"] is True
    assert len(body["modules"]) == 6
    module_keys = {m["key"] for m in body["modules"]}
    assert module_keys == {
        "ingestion",
        "cleaning_analytics",
        "visualization",
        "ai_analyst",
        "predictive_ml",
        "reporting",
    }
