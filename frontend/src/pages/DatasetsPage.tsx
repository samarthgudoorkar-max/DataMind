import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowUpDown,
  ArrowUpRight,
  Database,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import {
  UploadDropzoneCard,
  useDatasetUpload,
} from '../components/upload/DatasetUploadContext';
import { deleteDataset, fetchDatasets } from '../services/datasetApi';
import { formatFileSize, formatNumber, formatRelativeTime } from '../utils/format';

type SortKey = 'name' | 'row_count' | 'column_count' | 'quality_score' | 'updated';
type FormatFilter = 'all' | 'csv' | 'xlsx' | 'xls' | 'json';

export function DatasetsPage() {
  const queryClient = useQueryClient();
  const { openFilePicker, openUploadWithFile } = useDatasetUpload();
  const [searchTerm, setSearchTerm] = useState('');
  const [formatFilter, setFormatFilter] = useState<FormatFilter>('all');
  const [sortBy, setSortBy] = useState<SortKey>('updated');
  const [sortAsc, setSortAsc] = useState(false);

  const datasetsQuery = useQuery({
    queryKey: ['datasets'],
    queryFn: fetchDatasets,
  });

  const deleteMutation = useMutation({
    mutationFn: deleteDataset,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['datasets'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard', 'overview'] }),
      ]);
    },
  });

  const datasets = datasetsQuery.data ?? [];

  const filteredAndSorted = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    const subset = datasets.filter((ds) => {
      const matchesFormat = formatFilter === 'all' || ds.format === formatFilter;
      const matchesQuery =
        !query ||
        ds.name.toLowerCase().includes(query) ||
        (ds.description?.toLowerCase().includes(query) ?? false);
      return matchesFormat && matchesQuery;
    });

    return [...subset].sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'name') {
        cmp = a.name.localeCompare(b.name);
      } else if (sortBy === 'row_count') {
        cmp = a.row_count - b.row_count;
      } else if (sortBy === 'column_count') {
        cmp = a.column_count - b.column_count;
      } else if (sortBy === 'quality_score') {
        cmp = (a.quality_score ?? 0) - (b.quality_score ?? 0);
      } else {
        const aTime = new Date(a.last_analyzed_at ?? a.created_at).getTime();
        const bTime = new Date(b.last_analyzed_at ?? b.created_at).getTime();
        cmp = aTime - bTime;
      }
      return sortAsc ? cmp : -cmp;
    });
  }, [datasets, formatFilter, searchTerm, sortAsc, sortBy]);

  const toggleSort = (key: SortKey) => {
    if (sortBy === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortBy(key);
      setSortAsc(key === 'name');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-6">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            Datasets
          </h2>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
            Ingest files, review stored versions, and launch exploratory analysis.
          </p>
        </div>
        <Button variant="primary" onClick={openFilePicker}>
          <Upload className="h-3.5 w-3.5" strokeWidth={1.75} />
          Upload dataset
        </Button>
      </div>

      <UploadDropzoneCard onFileSelected={openUploadWithFile} />

      {datasetsQuery.isError ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-md border border-[var(--error)]/40 bg-[var(--error-soft)] px-4 py-3 text-xs text-[var(--error)]"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{datasetsQuery.error.message}</span>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void datasetsQuery.refetch()}
          >
            Retry
          </Button>
        </div>
      ) : null}

      <section aria-label="Dataset inventory" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'csv', 'xlsx', 'xls', 'json'] as FormatFilter[]).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormatFilter(fmt)}
                className={`rounded-md px-2.5 py-1 font-mono text-[11px] uppercase transition-colors cursor-pointer ${
                  formatFilter === fmt
                    ? 'bg-[var(--accent-soft)] font-medium text-[var(--accent)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]'
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search datasets..."
              aria-label="Filter datasets"
              className="w-full rounded-md border border-[var(--border)] bg-[var(--bg-surface)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-hidden rounded-md border border-[var(--border)] bg-[var(--bg-surface)]">
          {datasetsQuery.isLoading ? (
            <div className="space-y-3 p-6">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : datasets.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Database}
                title="No datasets uploaded yet"
                description="Drop a CSV, Excel, or JSON file above to ingest your first dataset."
              />
            </div>
          ) : filteredAndSorted.length === 0 ? (
            <div className="p-8 text-center text-xs text-[var(--text-secondary)]">
              No datasets matched the current filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--bg-secondary)]/65 text-xs text-[var(--text-secondary)]">
                    <th className="px-5 py-2.5 font-medium">
                      <button
                        type="button"
                        onClick={() => toggleSort('name')}
                        className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        Name
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-2.5 font-medium">Format</th>
                    <th className="px-4 py-2.5 text-right font-medium">Size</th>
                    <th className="px-4 py-2.5 text-right font-medium">
                      <button
                        type="button"
                        onClick={() => toggleSort('row_count')}
                        className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        Rows
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-2.5 text-right font-medium">
                      <button
                        type="button"
                        onClick={() => toggleSort('column_count')}
                        className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        Columns
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-2.5 text-right font-medium">
                      <button
                        type="button"
                        onClick={() => toggleSort('quality_score')}
                        className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        Quality
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-2.5 font-medium">
                      <button
                        type="button"
                        onClick={() => toggleSort('updated')}
                        className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        Last updated
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-5 py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {filteredAndSorted.map((ds) => (
                    <tr
                      key={ds.id}
                      className="hover:bg-[var(--bg-secondary)]/45 transition-colors"
                    >
                      <td className="px-5 py-3.5 font-medium text-[var(--text-primary)]">
                        <Link
                          to={`/app/explorer/${ds.id}`}
                          className="hover:text-[var(--accent)]"
                        >
                          {ds.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs uppercase text-[var(--text-secondary)]">
                        {ds.format}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs text-[var(--text-secondary)]">
                        {formatFileSize(ds.file_size_bytes)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs">
                        {formatNumber(ds.row_count)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs">
                        {formatNumber(ds.column_count)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs text-[var(--accent)]">
                        {ds.quality_score != null ? `${ds.quality_score.toFixed(1)}%` : '—'}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-[var(--text-secondary)]">
                        {formatRelativeTime(ds.last_analyzed_at ?? ds.created_at)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            to={`/app/explorer/${ds.id}`}
                            className="inline-flex items-center gap-1 rounded-sm px-2 py-1 text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                          >
                            Open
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
    </div>
  );
}
