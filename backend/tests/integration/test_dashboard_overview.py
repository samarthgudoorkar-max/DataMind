"""Integration tests for user-scoped PostgreSQL dashboard overview telemetry."""

from uuid import uuid4

from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.models import AnalysisJob, Dataset, User
from tests.conftest import create_test_jwt


async def test_dashboard_overview_returns_zero_metrics_for_new_user(
    client: AsyncClient,
) -> None:
    user_id = uuid4()
    token = create_test_jwt(user_id=user_id, email="newuser@datamind.ai")

    response = await client.get(
        "/api/v1/dashboard/overview",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["dataset_count"] == 0
    assert body["total_rows_analyzed"] == 0
    assert body["completed_jobs_count"] == 0
    assert body["recent_datasets"] == []


async def test_dashboard_overview_isolates_metrics_per_authenticated_user(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    user_a = uuid4()
    user_b = uuid4()
    db_session.add_all(
        [
            User(id=user_a, email="a@datamind.ai", display_name="User A"),
            User(id=user_b, email="b@datamind.ai", display_name="User B"),
        ]
    )
    await db_session.flush()

    db_session.add_all(
        [
            Dataset(
                owner_id=user_a,
                name="sales_2025.csv",
                format="csv",
                row_count=1250,
                column_count=8,
            ),
            Dataset(
                owner_id=user_b,
                name="secret_b.csv",
                format="csv",
                row_count=9999,
                column_count=12,
            ),
            AnalysisJob(
                owner_id=user_a,
                job_type="profile",
                status="completed",
                progress=100.0,
            ),
        ]
    )
    await db_session.commit()

    token_a = create_test_jwt(user_id=user_a, email="a@datamind.ai")
    res_a = await client.get(
        "/api/v1/dashboard/overview",
        headers={"Authorization": f"Bearer {token_a}"},
    )
    assert res_a.status_code == 200
    data_a = res_a.json()
    assert data_a["dataset_count"] == 1
    assert data_a["total_rows_analyzed"] == 1250
    assert data_a["completed_jobs_count"] == 1
    assert [d["name"] for d in data_a["recent_datasets"]] == ["sales_2025.csv"]

    token_b = create_test_jwt(user_id=user_b, email="b@datamind.ai")
    res_b = await client.get(
        "/api/v1/dashboard/overview",
        headers={"Authorization": f"Bearer {token_b}"},
    )
    assert res_b.status_code == 200
    data_b = res_b.json()
    assert data_b["dataset_count"] == 1
    assert data_b["total_rows_analyzed"] == 9999
    assert data_b["completed_jobs_count"] == 0
