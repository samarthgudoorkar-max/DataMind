import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowUpRight,
  Clock,
  Database,
  Trash2,
  Upload,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { SampleDatasetsSection } from '../components/samples/SampleDatasetsSection';
import { Button } from '../components/ui/Button';
import { Skeleton } from '../components/ui/Skeleton';
import { useDatasetUpload } from '../components/upload/DatasetUploadContext';
import { fetchDashboardOverview } from '../services/dashboardApi';
import { deleteDataset } from '../services/datasetApi';
import { useAuthStore } from '../stores/useAuthStore';
import { formatNumber, formatRelativeTime } from '../utils/format';

export function OverviewPage() {
  const queryClient = useQueryClient();
  const { openFilePicker } = useDatasetUpload();
  const authUser = useAuthStore((s) => s.user);

  const overviewQuery = useQuery({
    queryKey: ['dashboard', 'overview'],
    queryFn: fetchDashboardOverview,
  });

  const deleteMutation = useMutation({
    mutationFn: deleteDataset,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['dashboard', 'overview'] }),
        queryClient.invalidateQueries({ queryKey: ['datasets'] }),
      ]);
    },
  });

  const data = overviewQuery.data;
  const userName = data?.user_display_name || authUser?.display_name || null;

  return (
    <div className="space-y-8">
      {/* Section 1: Welcome Header */}
      <section className="border-b border-[var(--border)] pb-6">
        <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
          {userName ? `Welcome back, ${userName}.` : 'Welcome back.'}
        </h2>
        <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
          Summary of your datasets, recent analyses, and workspace activity.
        </p>
      </section>

      {overviewQuery.isError ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-md border border-[var(--error)]/40 bg-[var(--error-soft)] px-4 py-3 text-xs text-[var(--error)]"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{overviewQuery.error.message}</span>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void overviewQuery.refetch()}
          >
            Retry
          </Button>
        </div>
      ) : null}

      {/* Section 2: Compact Statistics Strip */}
      <section aria-label="Workspace statistics">
        {overviewQuery.isLoading ? (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-20 w-full" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 divide-y divide-[var(--border)] rounded-md border border-[var(--border)] bg-[var(--bg-surface)] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="px-5 py-4">
              <p className="text-xs text-[var(--text-secondary)]">Datasets</p>
              <p className="mt-1.5 font-mono text-2xl font-medium tracking-tight text-[var(--text-primary)]">
                {formatNumber(data?.dataset_count ?? 0)}
              </p>
            </div>
            <div className="px-5 py-4">
              <p className="text-xs text-[var(--text-secondary)]">Rows analyzed</p>
              <p className="mt-1.5 font-mono text-2xl font-medium tracking-tight text-[var(--text-primary)]">
                {formatNumber(data?.total_rows_analyzed ?? 0)}
              </p>
            </div>
            <div className="px-5 py-4">
              <p className="text-xs text-[var(--text-secondary)]">AI conversations</p>
              <p className="mt-1.5 font-mono text-2xl font-medium tracking-tight text-[var(--text-primary)]">
                {formatNumber(data?.conversation_count ?? 0)}
              </p>
            </div>
            <div className="px-5 py-4">
              <p className="text-xs text-[var(--text-secondary)]">Reports</p>
              <p className="mt-1.5 font-mono text-2xl font-medium tracking-tight text-[var(--text-primary)]">
                {formatNumber(data?.report_count ?? 0)}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Section 5: Getting Started (shown when user has no datasets) */}
      {!overviewQuery.isLoading && (data?.dataset_count ?? 0) === 0 ? (
        <section
          aria-label="Getting started"
          className="rounded-md border border-[var(--border)] bg-[var(--bg-surface)] p-6 sm:p-8"
        >
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] pb-5">
            <div>
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                Getting started
              </h3>
              <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                Upload your first structured dataset to inspect schemas, compute statistics, and
                start analyzing.
              </p>
            </div>
            <Button variant="primary" onClick={openFilePicker}>
              <Upload className="h-3.5 w-3.5" />
              Upload your first dataset
            </Button>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="space-y-1.5">
              <p className="font-mono text-[11px] text-[var(--accent)]">01 · INGEST</p>
              <p className="text-sm font-medium text-[var(--text-primary)]">
                Select a CSV, Excel, or JSON file
              </p>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                Files up to 25 MB are validated and stored with their original version preserved.
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="font-mono text-[11px] text-[var(--accent)]">02 · PROFILE</p>
              <p className="text-sm font-medium text-[var(--text-primary)]">
                Review columns and completeness
              </p>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                Inspect detected types, missing values, unique counts, and numeric summaries in
                Data Explorer.
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="font-mono text-[11px] text-[var(--accent)]">03 · ANALYZE</p>
              <p className="text-sm font-medium text-[var(--text-primary)]">
                Explore, model, and export
              </p>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                Move seamlessly into Data Explorer, Analytics, Visualization Studio, or Reports.
              </p>
            </div>
          </div>

          <div className="mt-6">
            <SampleDatasetsSection />
          </div>
        </section>
      ) : (
        /* Sections 3 & 4: Recent Datasets Table + Recent Activity */
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <section aria-label="Recent datasets" className="lg:col-span-8">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Recent datasets
              </h3>
              <Link
                to="/app/datasets"
                className="text-xs font-medium text-[var(--accent)] hover:underline"
              >
                View all datasets
              </Link>
            </div>

            <div className="overflow-hidden rounded-md border border-[var(--border)] bg-[var(--bg-surface)]">
              {overviewQuery.isLoading ? (
                <div className="space-y-3 p-5">
                  <Skeleton className="h-9 w-full" />
                  <Skeleton className="h-9 w-full" />
                  <Skeleton className="h-9 w-full" />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-[var(--border)] bg-[var(--bg-secondary)]/65 text-xs text-[var(--text-secondary)]">
                        <th className="px-4 py-2.5 font-medium">Name</th>
                        <th className="px-4 py-2.5 font-medium">Format</th>
                        <th className="px-4 py-2.5 text-right font-medium">Rows</th>
                        <th className="px-4 py-2.5 text-right font-medium">Columns</th>
                        <th className="px-4 py-2.5 font-medium">Last updated</th>
                        <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {data?.recent_datasets.map((ds) => (
                        <tr
                          key={ds.id}
                          className="hover:bg-[var(--bg-secondary)]/45 transition-colors"
                        >
                          <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                            <Link
                              to={`/app/explorer/${ds.id}`}
                              className="inline-flex items-center gap-2 hover:text-[var(--accent)]"
                            >
                              <Database
                                className="h-3.5 w-3.5 text-[var(--text-muted)]"
                                strokeWidth={1.6}
                              />
                              <span>{ds.name}</span>
                            </Link>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs uppercase text-[var(--text-secondary)]">
                            {ds.format}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs text-[var(--text-primary)]">
                            {formatNumber(ds.row_count)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs text-[var(--text-primary)]">
                            {formatNumber(ds.column_count)}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-[var(--text-secondary)]">
                            {formatRelativeTime(ds.last_analyzed_at ?? ds.created_at)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <Link
                                to={`/app/explorer/${ds.id}`}
                                className="inline-flex items-center gap-1 rounded-sm px-2 py-1 text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                              >
                                Explore
                                <ArrowUpRight className="h-3 w-3" />
                              </Link>
                              <button
                                type="button"
                                aria-label={`Delete ${ds.name}`}
                                disabled={deleteMutation.isPending}
                                onClick={() => deleteMutation.mutate(ds.id)}
                                className="rounded-sm p-1.5 text-[var(--text-muted)] hover:bg-[var(--error-soft)] hover:text-[var(--error)] cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

          <section aria-label="Recent activity" className="lg:col-span-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Recent activity
              </h3>
            </div>

            <div className="rounded-md border border-[var(--border)] bg-[var(--bg-surface)] p-4">
              {overviewQuery.isLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : !data?.recent_activity.length ? (
                <p className="text-xs text-[var(--text-secondary)]">
                  No analysis events recorded yet.
                </p>
              ) : (
                <ul className="divide-y divide-[var(--border)]">
                  {data.recent_activity.map((event) => (
                    <li
                      key={event.id}
                      className="flex items-start gap-2.5 py-3 first:pt-0 last:pb-0"
                    >
                      <Clock
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]"
                        strokeWidth={1.6}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium text-[var(--text-primary)]">
                          {event.description}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
                          {formatRelativeTime(event.created_at)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
