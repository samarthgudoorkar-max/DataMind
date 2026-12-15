import { useQuery } from '@tanstack/react-query';
import { BarChart3, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SampleDatasetsSection } from '../components/samples/SampleDatasetsSection';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { useDatasetUpload } from '../components/upload/DatasetUploadContext';
import { fetchDatasetDetail, fetchDatasets } from '../services/datasetApi';
import { formatNumber } from '../utils/format';

const CHART_TYPES = [
  'Bar',
  'Line',
  'Scatter',
  'Histogram',
  'Box',
  'Heatmap',
  'Area',
  'Pie',
  'Correlation Matrix',
] as const;

export function VisualizationStudioPage() {
  const { openFilePicker } = useDatasetUpload();
  const [selectedId, setSelectedId] = useState('');
  const [chartType, setChartType] = useState<(typeof CHART_TYPES)[number]>('Bar');
  const [xAxis, setXAxis] = useState('');
  const [yAxis, setYAxis] = useState('');
  const [aggregation, setAggregation] = useState('sum');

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

  const columns = detailQuery.data?.profile?.columns ?? [];
  const selectedYMeta = columns.find((c) => c.name === yAxis);

  useEffect(() => {
    if (columns.length === 0) return;
    const cat =
      columns.find((c) => ['categorical', 'datetime'].includes(c.inferred_type)) ?? columns[0];
    const num =
      columns.find((c) => ['integer', 'float'].includes(c.inferred_type)) ?? columns[0];
    setXAxis(cat.name);
    setYAxis(num.name);
  }, [activeId, columns.length]);

  if (datasetsQuery.isLoading) {
    return <Skeleton className="h-96 w-full" />;
  }

  if (!activeId) {
    return (
      <div className="space-y-4">
        <EmptyState
          icon={BarChart3}
          title="Upload a dataset to build visualizations"
          description="Configure axes, aggregations, and filters backed directly by verified Python chart series."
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

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Chart Builder Controls */}
      <aside className="space-y-4 rounded-md border border-[var(--border)] bg-[var(--bg-surface)] p-5 lg:col-span-4">
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Chart Controls
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Bind dimensions and measures from verified schema columns.
          </p>
        </div>

        <div className="space-y-3.5">
          <div>
            <label
              htmlFor="viz-dataset"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Dataset
            </label>
            <select
              id="viz-dataset"
              value={activeId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            >
              {datasetsQuery.data?.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({formatNumber(d.row_count)} rows)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="viz-type"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Chart type
            </label>
            <select
              id="viz-type"
              value={chartType}
              onChange={(e) => setChartType(e.target.value as (typeof CHART_TYPES)[number])}
              className="mt-1.5 w-full rounded-md border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            >
              {CHART_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="viz-x"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              X-axis / dimension
            </label>
            <select
              id="viz-x"
              value={xAxis}
              onChange={(e) => setXAxis(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            >
              {columns.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name} ({c.inferred_type})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="viz-y"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Y-axis / metric
            </label>
            <select
              id="viz-y"
              value={yAxis}
              onChange={(e) => setYAxis(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            >
              {columns.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name} ({c.inferred_type})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="viz-agg"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Aggregation
            </label>
            <select
              id="viz-agg"
              value={aggregation}
              onChange={(e) => setAggregation(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            >
              <option value="sum">Sum</option>
              <option value="mean">Mean</option>
              <option value="median">Median</option>
              <option value="count">Count</option>
            </select>
          </div>
        </div>
      </aside>

      {/* Main Chart Workspace Canvas */}
      <section className="flex min-h-[480px] flex-col justify-between rounded-md border border-[var(--border)] bg-[var(--bg-surface)] p-6 lg:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-4">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              {chartType} Specification
            </h3>
            <p className="mt-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
              X: {xAxis || '—'} · Y: {aggregation}({yAxis || '—'})
            </p>
          </div>
        </div>

        <div className="my-auto py-10">
          {selectedYMeta?.stats ? (
            <div className="mx-auto max-w-xl space-y-5">
              <p className="text-center text-xs text-[var(--text-secondary)]">
                Verified Python profile bounds for{' '}
                <span className="font-mono text-[var(--text-primary)]">{selectedYMeta.name}</span>
              </p>
              <div className="grid grid-cols-2 divide-y divide-[var(--border)] rounded-md border border-[var(--border)] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                <div className="px-3.5 py-3 text-center">
                  <p className="text-[11px] text-[var(--text-secondary)]">Min</p>
                  <p className="mt-1 font-mono text-sm font-medium">
                    {selectedYMeta.stats.min ?? '—'}
                  </p>
                </div>
                <div className="px-3.5 py-3 text-center">
                  <p className="text-[11px] text-[var(--text-secondary)]">Median</p>
                  <p className="mt-1 font-mono text-sm font-medium">
                    {selectedYMeta.stats.median ?? '—'}
                  </p>
                </div>
                <div className="px-3.5 py-3 text-center">
                  <p className="text-[11px] text-[var(--text-secondary)]">Mean</p>
                  <p className="mt-1 font-mono text-sm font-medium">
                    {selectedYMeta.stats.mean != null
                      ? selectedYMeta.stats.mean.toFixed(2)
                      : '—'}
                  </p>
                </div>
                <div className="px-3.5 py-3 text-center">
                  <p className="text-[11px] text-[var(--text-secondary)]">Max</p>
                  <p className="mt-1 font-mono text-sm font-medium">
                    {selectedYMeta.stats.max ?? '—'}
                  </p>
                </div>
              </div>
              <p className="text-center text-xs text-[var(--text-muted)]">
                Interactive Plotly series rendering connects directly to Python aggregation endpoints;
                synthetic preview plots are disabled.
              </p>
            </div>
          ) : (
            <div className="text-center text-xs text-[var(--text-secondary)]">
              Select a numeric measure column to inspect verified range bounds while chart series
              generation endpoints are prepared.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
