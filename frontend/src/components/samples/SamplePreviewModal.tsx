import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { fetchSamplePreview } from '../../services/sampleApi';
import { formatFileSize, formatNumber } from '../../utils/format';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Skeleton } from '../ui/Skeleton';
import { ColumnSchemaTable, DataPreviewTable } from '../data/DataTables';

interface SamplePreviewModalProps {
  sampleId: string | null;
  onClose: () => void;
}

const PAGE_SIZE = 25;

export function SamplePreviewModal({ sampleId, onClose }: SamplePreviewModalProps) {
  const [offset, setOffset] = useState(0);
  const [tab, setTab] = useState<'rows' | 'schema'>('rows');

  useEffect(() => {
    setOffset(0);
    setTab('rows');
  }, [sampleId]);

  useEffect(() => {
    if (!sampleId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sampleId, onClose]);

  const previewQuery = useQuery({
    queryKey: ['sample-preview', sampleId, offset],
    queryFn: () => fetchSamplePreview(sampleId!, offset, PAGE_SIZE),
    enabled: Boolean(sampleId),
  });

  if (!sampleId) return null;

  const data = previewQuery.data;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sample-preview-title"
    >
      <div className="dm-surface flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-md">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] px-6 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2
                id="sample-preview-title"
                className="text-base font-semibold text-[var(--text-primary)]"
              >
                {data?.title ?? 'Sample Dataset Preview'}
              </h2>
              <Badge variant="warm">Sample preview · Read-only</Badge>
            </div>
            {data ? (
              <p className="mt-1 font-mono text-xs text-[var(--text-secondary)]">
                {data.filename} · {data.format.toUpperCase()} ·{' '}
                {formatFileSize(data.file_size_bytes)} · {formatNumber(data.total_rows)} rows ×{' '}
                {formatNumber(data.column_count)} columns
              </p>
            ) : null}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close sample preview"
            className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {previewQuery.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-64 w-full" />
            </div>
          ) : previewQuery.isError || !data ? (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-md border border-[var(--error)]/40 bg-[var(--error-soft)] px-4 py-3 text-xs text-[var(--error)]"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>
                  {previewQuery.error?.message || 'Could not load sample dataset preview.'}
                </span>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void previewQuery.refetch()}
              >
                Retry
              </Button>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Compact Metadata Strip */}
              <div className="grid grid-cols-2 divide-y divide-[var(--border)] rounded-md border border-[var(--border)] bg-[var(--bg-canvas)] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                <div className="px-4 py-3">
                  <p className="text-[11px] text-[var(--text-secondary)]">Rows</p>
                  <p className="mt-0.5 font-mono text-base font-medium">
                    {formatNumber(data.total_rows)}
                  </p>
                </div>
                <div className="px-4 py-3">
                  <p className="text-[11px] text-[var(--text-secondary)]">Columns</p>
                  <p className="mt-0.5 font-mono text-base font-medium">
                    {formatNumber(data.column_count)}
                  </p>
                </div>
                <div className="px-4 py-3">
                  <p className="text-[11px] text-[var(--text-secondary)]">Duplicate rows</p>
                  <p className="mt-0.5 font-mono text-base font-medium">
                    {formatNumber(data.profile.duplicate_row_count)}
                  </p>
                </div>
                <div className="px-4 py-3">
                  <p className="text-[11px] text-[var(--text-secondary)]">Missing cells</p>
                  <p className="mt-0.5 font-mono text-base font-medium">
                    {formatNumber(data.profile.missing_cell_count)}{' '}
                    <span className="text-xs text-[var(--text-secondary)]">
                      ({data.profile.missing_cell_pct}%)
                    </span>
                  </p>
                </div>
              </div>

              {/* View Switcher + Pagination */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-md border border-[var(--border)] bg-[var(--bg-canvas)] p-0.5">
                  <button
                    type="button"
                    onClick={() => setTab('rows')}
                    className={`rounded-sm px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      tab === 'rows'
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    Data Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('schema')}
                    className={`rounded-sm px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      tab === 'schema'
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    Detected Column Types ({data.profile.columns.length})
                  </button>
                </div>

                {tab === 'rows' ? (
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-[var(--text-secondary)]">
                      Rows {formatNumber(data.offset + 1)}–
                      {formatNumber(Math.min(data.offset + data.rows.length, data.total_rows))}{' '}
                      of {formatNumber(data.total_rows)}
                    </span>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={offset === 0 || previewQuery.isFetching}
                      onClick={() => setOffset((p) => Math.max(0, p - PAGE_SIZE))}
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      Previous
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={
                        offset + PAGE_SIZE >= data.total_rows || previewQuery.isFetching
                      }
                      onClick={() => setOffset((p) => p + PAGE_SIZE)}
                    >
                      Next
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ) : null}
              </div>

              {tab === 'rows' ? (
                <div className="overflow-hidden rounded-md border border-[var(--border)]">
                  <DataPreviewTable
                    columns={data.columns}
                    rows={data.rows}
                    offset={data.offset}
                  />
                </div>
              ) : (
                <div className="overflow-hidden rounded-md border border-[var(--border)]">
                  <ColumnSchemaTable columns={data.profile.columns} />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[var(--border)] bg-[var(--bg-canvas)] px-6 py-3">
          <p className="text-xs text-[var(--text-secondary)]">
            This is a static sample preview and has not been saved to your workspace.
          </p>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close preview
          </Button>
        </div>
      </div>
    </div>
  );
}
