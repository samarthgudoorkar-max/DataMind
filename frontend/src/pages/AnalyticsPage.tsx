import { useQuery } from '@tanstack/react-query';
import { Activity, AlertTriangle, CheckCircle2, Upload } from 'lucide-react';
import { useState } from 'react';
import { SampleDatasetsSection } from '../components/samples/SampleDatasetsSection';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { useDatasetUpload } from '../components/upload/DatasetUploadContext';
import { fetchDatasetDetail, fetchDatasets } from '../services/datasetApi';
import { formatNumber } from '../utils/format';

export function AnalyticsPage() {
  const { openFilePicker } = useDatasetUpload();
  const [selectedId, setSelectedId] = useState('');

  const datasetsQuery = useQuery({
    queryKey: ['datasets'],
    queryFn: fetchDatasets,
  });

  const activeId = selectedId || datasetsQuery.data?.[0]?.id || '';

  const detailQuery = useQuery({
    queryKey: ['dataset', activeId],
    queryFn: () => fetchDatasetDetail(activeId),
    enabled: Boolean(activeId),
  });

  if (datasetsQuery.isLoading) {
    return <Skeleton className="h-96 w-full" />;
  }

  if (!activeId) {
    return (
      <div className="space-y-4">
        <EmptyState
          icon={Activity}
          title="No datasets available for statistical profiling"
          description="Upload a CSV, Excel, or JSON dataset to compute completeness scores, missingness diagnostics, and column statistics."
          action={
            <Button variant="primary" onClick={openFilePicker}>
              <Upload className="h-3.5 w-3.5" />
              Upload dataset
            </Button>
          }
        />
        <SampleDatasetsSection />
      </div>
    );
  }

  const dataset = detailQuery.data?.dataset;
  const profile = detailQuery.data?.profile;
  const columnsWithMissing = profile?.columns.filter((c) => c.null_count > 0) ?? [];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            Statistical Profiling &amp; Data Quality
          </h2>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
            Column-level completeness, cardinality, and numeric distribution metrics.
          </p>
        </div>

        <select
          aria-label="Select dataset for analytics"
          value={activeId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="rounded-md border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
        >
          {datasetsQuery.data?.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name} ({formatNumber(d.row_count)} rows)
            </option>
          ))}
        </select>
      </div>

      {detailQuery.isLoading || !profile || !dataset ? (
        <Skeleton className="h-72 w-full" />
      ) : (
        <>
          {/* Quality Summary Strip */}
          <div className="grid grid-cols-2 divide-y divide-[var(--border)] rounded-md border border-[var(--border)] bg-[var(--bg-surface)] sm:grid-cols-5 sm:divide-x sm:divide-y-0">
            <div className="px-4 py-3.5">
              <p className="text-xs text-[var(--text-secondary)]">Quality score</p>
              <p className="mt-1 font-mono text-xl font-medium text-[var(--accent)]">
                {profile.quality_score.toFixed(1)}%
              </p>
            </div>
            <div className="px-4 py-3.5">
              <p className="text-xs text-[var(--text-secondary)]">Rows</p>
              <p className="mt-1 font-mono text-xl font-medium">
                {formatNumber(profile.row_count)}
              </p>
            </div>
            <div className="px-4 py-3.5">
              <p className="text-xs text-[var(--text-secondary)]">Columns</p>
              <p className="mt-1 font-mono text-xl font-medium">
                {formatNumber(profile.column_count)}
              </p>
            </div>
            <div className="px-4 py-3.5">
              <p className="text-xs text-[var(--text-secondary)]">Duplicate rows</p>
              <p className="mt-1 font-mono text-xl font-medium">
                {formatNumber(profile.duplicate_row_count)}
              </p>
            </div>
            <div className="px-4 py-3.5">
              <p className="text-xs text-[var(--text-secondary)]">Missing cells</p>
              <p className="mt-1 font-mono text-xl font-medium">
                {formatNumber(profile.missing_cell_count)}{' '}
                <span className="text-xs text-[var(--text-secondary)]">
                  ({profile.missing_cell_pct}%)
                </span>
              </p>
            </div>
          </div>

          {/* Quality Audit Findings */}
          <section className="rounded-md border border-[var(--border)] bg-[var(--bg-surface)] p-5">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Automated Data Quality Findings
            </h3>
            <div className="mt-3 space-y-2 text-xs">
              {columnsWithMissing.length === 0 && profile.duplicate_row_count === 0 ? (
                <div className="flex items-center gap-2 text-[var(--accent)]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    No missing values or duplicate records detected across {profile.column_count}{' '}
                    columns.
                  </span>
                </div>
              ) : (
                <>
                  {profile.duplicate_row_count > 0 ? (
                    <div className="flex items-center gap-2 text-[var(--warm)]">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>
                        Detected {formatNumber(profile.duplicate_row_count)} duplicate rows.
                      </span>
                    </div>
                  ) : null}
                  {columnsWithMissing.map((col) => (
                    <div
                      key={col.name}
                      className="flex items-center justify-between border-t border-[var(--border)] pt-2"
                    >
                      <span className="font-mono text-[var(--text-primary)]">{col.name}</span>
                      <span className="font-mono text-[var(--warm)]">
                        {formatNumber(col.null_count)} missing ({col.null_pct}%)
                      </span>
                    </div>
                  ))}
                </>
              )}
            </div>
          </section>

          {/* Full Statistical Distribution Table */}
          <section className="overflow-hidden rounded-md border border-[var(--border)] bg-[var(--bg-surface)]">
            <div className="border-b border-[var(--border)] px-5 py-3.5">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Column Statistical Matrix
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--bg-secondary)]/65 text-[var(--text-secondary)]">
                    <th className="px-5 py-2.5 font-medium">Column</th>
                    <th className="px-4 py-2.5 font-medium">Type</th>
                    <th className="px-4 py-2.5 text-right font-medium">Completeness</th>
                    <th className="px-4 py-2.5 text-right font-medium">Unique</th>
                    <th className="px-4 py-2.5 text-right font-medium">Mean</th>
                    <th className="px-4 py-2.5 text-right font-medium">Median</th>
                    <th className="px-4 py-2.5 text-right font-medium">Std dev</th>
                    <th className="px-5 py-2.5 text-right font-medium">Range</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {profile.columns.map((col) => (
                    <tr key={col.name} className="hover:bg-[var(--bg-secondary)]/40">
                      <td className="px-5 py-3 font-mono font-medium text-[var(--text-primary)]">
                        {col.name}
                      </td>
                      <td className="px-4 py-3 font-mono text-[var(--accent)]">
                        {col.inferred_type}
                      </td>
                      <td className="px-4 py-3 text-right font-mono">
                        {(100 - col.null_pct).toFixed(1)}%
                      </td>
                      <td className="px-4 py-3 text-right font-mono">
                        {formatNumber(col.unique_count)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-[var(--text-secondary)]">
                        {col.stats?.mean != null ? col.stats.mean.toFixed(3) : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-[var(--text-secondary)]">
                        {col.stats?.median != null ? col.stats.median.toFixed(3) : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-[var(--text-secondary)]">
                        {col.stats?.std != null ? col.stats.std.toFixed(3) : '—'}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-[var(--text-secondary)]">
                        {col.stats?.min != null && col.stats?.max != null
                          ? `${col.stats.min} – ${col.stats.max}`
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
