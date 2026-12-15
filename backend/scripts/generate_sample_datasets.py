"""Generate deterministic 500x11 retail sales sample files in CSV, XLSX, XLS, and JSON."""

import json
import random
from datetime import date, timedelta
from pathlib import Path
from typing import Any

import openpyxl
import xlwt

COLUMNS = [
    "order_id",
    "order_date",
    "region",
    "country",
    "channel",
    "category",
    "customer_segment",
    "units_sold",
    "unit_price",
    "discount_pct",
    "net_revenue",
]

REGION_COUNTRIES: dict[str, list[str]] = {
    "North America": ["United States", "Canada"],
    "Europe": ["United Kingdom", "Germany", "France"],
    "Asia Pacific": ["Japan", "Singapore", "Australia"],
    "Latin America": ["Brazil", "Mexico"],
}

CHANNELS = ["Online Direct", "Enterprise Sales", "Partner Reseller", "Retail Store"]
CATEGORIES: dict[str, tuple[float, float]] = {
    "Analytics Suite": (290.0, 680.0),
    "Cloud Storage": (75.0, 240.0),
    "Hardware Terminal": (420.0, 1180.0),
    "Consulting Services": (540.0, 1450.0),
}
SEGMENTS = ["Enterprise", "Mid-Market", "Small Business"]
DISCOUNTS = [0.0, 5.0, 10.0, 15.0, 20.0]


def build_sales_records(seed: int = 42) -> list[dict[str, Any]]:
    """Build 500 deterministic retail sales rows with missingness, duplicates, and outliers."""
    rng = random.Random(seed)  # noqa: S311 - deterministic synthetic sample generator
    start_date = date(2025, 1, 1)
    records: list[dict[str, Any]] = []

    outlier_indices = {27, 94, 183, 271, 355, 442}

    for idx in range(493):
        region = rng.choice(list(REGION_COUNTRIES.keys()))
        country = rng.choice(REGION_COUNTRIES[region])
        channel = None if rng.random() < 0.015 else rng.choice(CHANNELS)
        category = rng.choice(list(CATEGORIES.keys()))
        price_low, price_high = CATEGORIES[category]
        segment = None if rng.random() < 0.018 else rng.choice(SEGMENTS)

        if idx in outlier_indices:
            units_sold = rng.randint(185, 340)
            channel = "Enterprise Sales"
            segment = "Enterprise"
        else:
            units_sold = rng.randint(1, 38)

        unit_price: float | None = round(rng.uniform(price_low, price_high), 2)
        if rng.random() < 0.016 and idx not in outlier_indices:
            unit_price = None

        discount_pct: float | None = (
            None if (rng.random() < 0.045 and idx not in outlier_indices) else rng.choice(DISCOUNTS)
        )

        if unit_price is not None:
            effective_discount = discount_pct or 0.0
            net_revenue: float | None = round(
                units_sold * unit_price * (1.0 - effective_discount / 100.0),
                2,
            )
        else:
            net_revenue = None

        order_dt = start_date + timedelta(days=rng.randint(0, 364))
        records.append(
            {
                "order_id": f"ORD-{10001 + idx}",
                "order_date": order_dt.isoformat(),
                "region": region,
                "country": country,
                "channel": channel,
                "category": category,
                "customer_segment": segment,
                "units_sold": units_sold,
                "unit_price": unit_price,
                "discount_pct": discount_pct,
                "net_revenue": net_revenue,
            }
        )

    # Inject 7 exact duplicate records to bring total count to exactly 500
    duplicate_indices = [12, 65, 128, 210, 299, 384, 450]
    for dup_idx in duplicate_indices:
        records.append(dict(records[dup_idx]))

    rng.shuffle(records)
    assert len(records) == 500
    return records


def write_all_formats(output_dir: Path, records: list[dict[str, Any]]) -> None:
    """Persist the exact same 500x11 records across CSV, XLSX, XLS, and JSON."""
    output_dir.mkdir(parents=True, exist_ok=True)

    # 1. CSV
    csv_lines = [",".join(COLUMNS)]
    for row in records:
        values = ["" if row[col] is None else str(row[col]) for col in COLUMNS]
        csv_lines.append(",".join(values))
    (output_dir / "retail_sales_sample.csv").write_text(
        "\n".join(csv_lines) + "\n",
        encoding="utf-8",
    )

    # 2. XLSX
    wb = openpyxl.Workbook()
    ws = wb.active
    assert ws is not None
    ws.title = "RetailSales"
    ws.append(COLUMNS)
    for row in records:
        ws.append([row[col] for col in COLUMNS])
    wb.save(output_dir / "retail_sales_sample.xlsx")

    # 3. XLS (legacy BIFF workbook)
    xls_wb = xlwt.Workbook(encoding="utf-8")
    xls_ws = xls_wb.add_sheet("RetailSales")
    for col_idx, col_name in enumerate(COLUMNS):
        xls_ws.write(0, col_idx, col_name)
    for row_idx, row in enumerate(records, start=1):
        for col_idx, col_name in enumerate(COLUMNS):
            val = row[col_name]
            if val is not None:
                xls_ws.write(row_idx, col_idx, val)
    xls_wb.save(str(output_dir / "retail_sales_sample.xls"))

    # 4. JSON
    (output_dir / "retail_sales_sample.json").write_text(
        json.dumps(records, indent=2) + "\n",
        encoding="utf-8",
    )


if __name__ == "__main__":
    repo_root = Path(__file__).resolve().parents[2]
    target_dir = repo_root / "sample_datasets"
    rows = build_sales_records()
    write_all_formats(target_dir, rows)
    print(f"Generated 4 sample datasets ({len(rows)} rows x {len(COLUMNS)} cols) in {target_dir}")
