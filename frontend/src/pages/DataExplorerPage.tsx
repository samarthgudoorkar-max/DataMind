import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
  Table2,
  Upload,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ColumnSchemaTable, DataPreviewTable } from '../components/data/DataTables';
import { SampleDatasetsSection } from '../components/samples/SampleDatasetsSection';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { useDatasetUpload } from '../components/upload/DatasetUploadContext';
import {
  fetchDatasetDetail,
  fetchDatasetPreview,
  fetchDatasets,
  reprofileDataset,
} from '../services/datasetApi';
import { formatDateTime, formatFileSize, formatNumber } from '../utils/format';

const PAGE_SIZE = 25;

type ExplorerTab = 'table' | 'schema';

export function DataExplorerPage() {
  const { datasetId } = useParams<{ datasetId?: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { openFilePicker } = useDatasetUpload();
  const [offset, setOffset] = useState(0);
  const [activeTab, setActiveTab] = useState<ExplorerTab>('table');
  const [rowFilter, setRowFilter] = useState('');

  const datasetsListQuery = useQuery({
    queryKey: ['datasets'],
    queryFn: fetchDatasets,
  });

  const resolvedId = datasetId || datasetsListQuery.data?.[0]?.id || '';

  const detailQuery = useQuery({
    queryKey: ['dataset', resolvedId],
    queryFn: () => fetchDatasetDetail(resolvedId),
    enabled: Boolean(resolvedId),
  });

  const previewQuery = useQuery({
    queryKey: ['dataset-preview', resolvedId, offset],
    queryFn: () => fetchDatasetPreview(resolvedId, offset, PAGE_SIZE),
    enabled: Boolean(resolvedId),
  });

  const reprofileMutation = useMutation({
    mutationFn: () => reprofileDataset(resolvedId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['dataset', resolvedId] }),
        queryClient.invalidateQueries({ queryKey: ['dataset-preview', resolvedId] }),
        queryClient.invalidateQueries({ queryKey: ['datasets'] }),
      ]);
    },
  });

  const preview = previewQuery.data;
  const visibleRows = useMemo(() => {
    const rows = preview?.rows ?? [];
    const term = rowFilter.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((row) =>
      Object.values(row).some((v) => String(v ?? '').toLowerCase().includes(term)),
    );
  }, [preview, rowFilter]);

  if (datasetsListQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-72" />
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  if (!resolvedId) {
    return (
      <div className="space-y-4">
        <EmptyState
          icon={Table2}
          title="No dataset selected"
          description="Upload a CSV, Excel, or JSON file to inspect rows, detected column types, and summary statistics."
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
  const profile = detailQuery.data?.profile ?? preview?.profile;

  return (
    <div className="space-y-6">
      {/* Compact Header & Dataset Switcher */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            {dataset?.name ?? 'Data Explorer'}
          </h2>
          {dataset ? (
            <p className="mt-1 font-mono text-xs text-[var(--text-secondary)]">
              {dataset.format.toUpperCase()} · {formatNumber(dataset.row_count)} rows ×{' '}
              {formatNumber(dataset.column_count)} cols · {formatFileSize(dataset.file_size_bytes)} ·{' '}
              {profile ? `Quality ${profile.quality_score.toFixed(1)}% · ` : ''}
              Updated {formatDateTime(dataset.last_analyzed_at ?? dataset.created_at)}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {datasetsListQuery.data && datasetsListQuery.data.length > 1 ? (
            <select
              aria-label="Select dataset"
              value={resolvedId}
              onChange={(e) => {
                setOffset(0);
                setRowFilter('');
                navigate(`/app/explorer/${e.target.value}`);
              }}
              className="rounded-md border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            >
              {datasetsListQuery.data.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.format.toUpperCase()})
                </option>
              ))}
            </select>
          ) : null}

          <Button
            variant="secondary"
            size="sm"
            disabled={reprofileMutation.isPending}
            onClick={() => reprofileMutation.mutate()}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${reprofileMutation.isPending ? 'animate-spin' : ''}`}
            />
            Refresh profile
          </Button>
        </div>
      </div>

      {detailQuery.isError || previewQuery.isError ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-md border border-[var(--error)]/40 bg-[var(--error-soft)] px-4 py-3 text-xs text-[var(--error)]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>
            {detailQuery.error?.message ||
              previewQuery.error?.message ||
              'Failed to load dataset.'}
          </span>
        </div>
      ) : null}

      {/* View Switcher + Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-md border border-[var(--border)] bg-[var(--bg-surface)] p-0.5">
          <button
            type="button"
            onClick={() => setActiveTab('table')}
            className={`rounded-sm px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'table'
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Data Preview
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('schema')}
            className={`rounded-sm px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'schema'
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Column Schema ({profile?.columns.length ?? 0})
          </button>
        </div>

        {activeTab === 'table' ? (
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[var(--text-muted)]" />
            <input
              type="search"
              value={rowFilter}
              onChange={(e) => setRowFilter(e.target.value)}
              placeholder="Filter visible rows..."
              aria-label="Filter visible rows"
              className="w-full rounded-md border border-[var(--border)] bg-[var(--bg-surface)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
        ) : null}
      </div>

      {/* Prioritized Data Table */}
      {activeTab === 'table' ? (
        <div className="overflow-hidden rounded-md border border-[var(--border)] bg-[var(--bg-surface)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--bg-secondary)]/55 px-4 py-2.5">
            <span className="font-mono text-xs text-[var(--text-secondary)]">
              {preview
                ? `Rows ${formatNumber(preview.offset + 1)}–${formatNumber(
                    Math.min(preview.offset + preview.rows.length, preview.total_rows),
                  )} of ${formatNumber(preview.total_rows)}`
                : 'Loading rows...'}
            </span>
            {preview ? (
              <div className="flex items-center gap-1.5">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={offset === 0 || previewQuery.isFetching}
                  onClick={() => setOffset((prev) => Math.max(0, prev - PAGE_SIZE))}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={
                    offset + PAGE_SIZE >= preview.total_rows || previewQuery.isFetching
                  }
                  onClick={() => setOffset((prev) => prev + PAGE_SIZE)}
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            ) : null}
          </div>

          {previewQuery.isLoading ? (
            <div className="space-y-2.5 p-5">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          ) : preview && visibleRows.length > 0 ? (
            <DataPreviewTable
              columns={preview.columns}
              rows={visibleRows}
              offset={offset}
            />
          ) : (
            <div className="p-8 text-center text-xs text-[var(--text-secondary)]">
              No rows match the current filter.
            </div>
          )}
        </div>
      ) : (
        /* Column Schema & Statistics Table */
        <div className="overflow-hidden rounded-md border border-[var(--border)] bg-[var(--bg-surface)]">
          {profile ? (
            <ColumnSchemaTable columns={profile.columns} showSamples />
          ) : (
            <div className="p-8 text-center text-xs text-[var(--text-secondary)]">
              Column profile unavailable. Click Refresh profile above.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
