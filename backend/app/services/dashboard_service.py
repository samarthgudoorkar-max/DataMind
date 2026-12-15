"""Database-backed dashboard overview metrics scoped strictly by owner_id."""

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.v1.schemas import (
    DashboardOverviewResponse,
    DatasetSummary,
    RecentActivityItem,
    RecentChatSummary,
    RecentJobSummary,
    RecentReportSummary,
)
from app.database.models import AnalysisJob, ChatSession, Dataset, Report, User

_JOB_LABELS = {
    "ingestion_profile": "Uploaded & profiled dataset",
    "profile": "Profiled dataset statistics",
    "clean": "Cleaned dataset version",
    "ml_train": "Trained predictive model",
    "report": "Generated analytical report",
}


async def get_user_dashboard_overview(
    db: AsyncSession,
    user: User,
) -> DashboardOverviewResponse:
    """Query genuine persisted counts, datasets, and recent events for the verified user."""
    owner_id = user.id

    dataset_stats_stmt = select(
        func.count(Dataset.id),
        func.coalesce(func.sum(Dataset.row_count), 0),
    ).where(Dataset.owner_id == owner_id)
    dataset_count, total_rows = (await db.execute(dataset_stats_stmt)).one()

    completed_jobs_stmt = select(func.count(AnalysisJob.id)).where(
        AnalysisJob.owner_id == owner_id,
        AnalysisJob.status == "completed",
    )
    completed_jobs_count = (await db.execute(completed_jobs_stmt)).scalar_one()

    active_jobs_stmt = select(func.count(AnalysisJob.id)).where(
        AnalysisJob.owner_id == owner_id,
        AnalysisJob.status.in_(["pending", "running"]),
    )
    active_jobs_count = (await db.execute(active_jobs_stmt)).scalar_one()

    chat_count_stmt = select(func.count(ChatSession.id)).where(
        ChatSession.owner_id == owner_id
    )
    conversation_count = (await db.execute(chat_count_stmt)).scalar_one()

    report_count_stmt = select(func.count(Report.id)).where(Report.owner_id == owner_id)
    report_count = (await db.execute(report_count_stmt)).scalar_one()

    recent_datasets_res = await db.execute(
        select(Dataset)
        .options(selectinload(Dataset.versions))
        .where(Dataset.owner_id == owner_id)
        .order_by(Dataset.created_at.desc())
        .limit(6)
    )
    recent_datasets: list[DatasetSummary] = []
    for ds in recent_datasets_res.scalars():
        active = next(
            (v for v in ds.versions if v.id == ds.active_version_id),
            ds.versions[-1] if ds.versions else None,
        )
        quality = active.schema_json.get("quality_score") if active and active.schema_json else None
        recent_datasets.append(
            DatasetSummary(
                id=ds.id,
                name=ds.name,
                description=ds.description,
                format=ds.format,
                row_count=ds.row_count,
                column_count=ds.column_count,
                file_size_bytes=active.file_size_bytes if active else 0,
                quality_score=float(quality) if quality is not None else None,
                active_version_id=ds.active_version_id,
                last_analyzed_at=ds.last_analyzed_at,
                created_at=ds.created_at,
            )
        )

    recent_jobs_res = await db.execute(
        select(AnalysisJob)
        .where(AnalysisJob.owner_id == owner_id)
        .order_by(AnalysisJob.created_at.desc())
        .limit(8)
    )
    job_rows = list(recent_jobs_res.scalars())
    recent_jobs = [RecentJobSummary.model_validate(item) for item in job_rows]

    recent_activity: list[RecentActivityItem] = []
    for job in job_rows:
        result_meta = job.result_json or {}
        ds_name = result_meta.get("dataset_name")
        base_desc = _JOB_LABELS.get(job.job_type, f"Analysis job ({job.job_type})")
        desc = f"{base_desc}: {ds_name}" if ds_name else base_desc
        recent_activity.append(
            RecentActivityItem(
                id=str(job.id),
                action=job.job_type,
                description=desc,
                resource_type="dataset" if job.dataset_id else "job",
                resource_id=str(job.dataset_id) if job.dataset_id else str(job.id),
                status=job.status,
                created_at=job.created_at,
            )
        )

    recent_chats_res = await db.execute(
        select(ChatSession)
        .where(ChatSession.owner_id == owner_id)
        .order_by(ChatSession.created_at.desc())
        .limit(5)
    )
    recent_conversations = [
        RecentChatSummary.model_validate(item) for item in recent_chats_res.scalars()
    ]

    recent_reports_res = await db.execute(
        select(Report)
        .where(Report.owner_id == owner_id)
        .order_by(Report.created_at.desc())
        .limit(5)
    )
    recent_reports = [
        RecentReportSummary.model_validate(item) for item in recent_reports_res.scalars()
    ]

    return DashboardOverviewResponse(
        user_display_name=user.display_name,
        user_email=user.email,
        dataset_count=int(dataset_count),
        total_rows_analyzed=int(total_rows),
        completed_jobs_count=int(completed_jobs_count),
        active_jobs_count=int(active_jobs_count),
        conversation_count=int(conversation_count),
        report_count=int(report_count),
        recent_datasets=recent_datasets,
        recent_jobs=recent_jobs,
        recent_activity=recent_activity,
        recent_conversations=recent_conversations,
        recent_reports=recent_reports,
    )
