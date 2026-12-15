import { useQuery } from '@tanstack/react-query';
import { BrainCircuit, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SampleDatasetsSection } from '../components/samples/SampleDatasetsSection';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { useDatasetUpload } from '../components/upload/DatasetUploadContext';
import { fetchDatasetDetail, fetchDatasets } from '../services/datasetApi';
import { formatNumber } from '../utils/format';

type TaskKind = 'regression' | 'classification' | 'forecasting';

const ALGORITHMS: Record<TaskKind, string[]> = {
  regression: ['Linear Regression', 'Random Forest Regressor', 'XGBoost Regressor'],
  classification: ['Logistic Regression', 'Random Forest Classifier', 'XGBoost Classifier'],
  forecasting: ['Time-Aware Baseline', 'Chronological Regression Forecast'],
};

export function PredictiveModelsPage() {
  const { openFilePicker } = useDatasetUpload();
  const [selectedId, setSelectedId] = useState('');
  const [taskKind, setTaskKind] = useState<TaskKind>('regression');
  const [targetColumn, setTargetColumn] = useState('');
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([]);
  const [algorithm, setAlgorithm] = useState(ALGORITHMS.regression[0]);
  const [splitRatio, setSplitRatio] = useState('80 / 20');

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

  useEffect(() => {
    if (columns.length === 0) return;
    const defaultTarget =
      columns.find((c) => ['integer', 'float'].includes(c.inferred_type))?.name ??
      columns[0].name;
    setTargetColumn(defaultTarget);
    setSelectedFeatures(
      columns.filter((c) => c.name !== defaultTarget).map((c) => c.name),
    );
  }, [activeId, columns.length]);

  const handleTaskChange = (next: TaskKind) => {
    setTaskKind(next);
    setAlgorithm(ALGORITHMS[next][0]);
  };

  const toggleFeature = (name: string) => {
    setSelectedFeatures((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name],
    );
  };

  if (datasetsQuery.isLoading) {
    return <Skeleton className="h-96 w-full" />;
  }

  if (!activeId) {
    return (
      <div className="space-y-4">
        <EmptyState
          icon={BrainCircuit}
          title="Upload a dataset to configure predictive models"
          description="Select target variables, configure preprocessing splits, and compare held-out evaluation metrics once you upload structured data."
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
      {/* Left: Model Configuration Panel */}
      <aside className="space-y-5 rounded-md border border-[var(--border)] bg-[var(--bg-surface)] p-5 lg:col-span-5">
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Model Configuration
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Define target, features, and holdout split policy.
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <label
              htmlFor="ml-dataset-select"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Dataset
            </label>
            <select
              id="ml-dataset-select"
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
            <span className="block text-xs font-medium text-[var(--text-secondary)]">
              Problem type
            </span>
            <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-md border border-[var(--border)] bg-[var(--bg-canvas)] p-0.5">
              {(['regression', 'classification', 'forecasting'] as TaskKind[]).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => handleTaskChange(kind)}
                  className={`rounded-sm py-1.5 text-xs capitalize transition-colors cursor-pointer ${
                    taskKind === kind
                      ? 'bg-[var(--accent-soft)] font-medium text-[var(--accent)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {kind}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="ml-algorithm"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Algorithm
            </label>
            <select
              id="ml-algorithm"
              value={algorithm}
              onChange={(e) => setAlgorithm(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            >
              {ALGORITHMS[taskKind].map((alg) => (
                <option key={alg} value={alg}>
                  {alg}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="ml-target-column"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Target column
            </label>
            <select
              id="ml-target-column"
              value={targetColumn}
              onChange={(e) => {
                const nextTarget = e.target.value;
                setTargetColumn(nextTarget);
                setSelectedFeatures((prev) => prev.filter((f) => f !== nextTarget));
              }}
              className="mt-1.5 w-full rounded-md border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-mono text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            >
              {columns.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name} ({c.inferred_type})
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-xs font-medium text-[var(--text-secondary)]">
              Feature columns ({selectedFeatures.length})
            </span>
            <div className="mt-1.5 max-h-40 space-y-1 overflow-y-auto rounded-md border border-[var(--border)] bg-[var(--bg-canvas)] p-2.5">
              {columns
                .filter((c) => c.name !== targetColumn)
                .map((col) => (
                  <label
                    key={col.name}
                    className="flex cursor-pointer items-center justify-between rounded-sm px-2 py-1 text-xs hover:bg-[var(--bg-secondary)]"
                  >
                    <span className="flex items-center gap-2 font-mono text-[var(--text-primary)]">
                      <input
                        type="checkbox"
                        checked={selectedFeatures.includes(col.name)}
                        onChange={() => toggleFeature(col.name)}
                        className="accent-[var(--accent)]"
                      />
                      {col.name}
                    </span>
                    <span className="font-mono text-[11px] text-[var(--text-muted)]">
                      {col.inferred_type}
                    </span>
                  </label>
                ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="ml-split"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Train / test split
            </label>
            <select
              id="ml-split"
              value={splitRatio}
              onChange={(e) => setSplitRatio(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-mono text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            >
              <option value="80 / 20">80% train / 20% test</option>
              <option value="75 / 25">75% train / 25% test</option>
              <option value="70 / 30">70% train / 30% test</option>
            </select>
          </div>
        </div>
      </aside>

      {/* Right: Evaluation Summary & Model Comparison Table */}
      <section className="space-y-6 lg:col-span-7">
        <div className="rounded-md border border-[var(--border)] bg-[var(--bg-surface)] p-5">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Active Pipeline Specification
          </h3>
          <dl className="mt-4 grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
            <div>
              <dt className="text-[var(--text-secondary)]">Task</dt>
              <dd className="mt-1 font-mono capitalize text-[var(--text-primary)]">
                {taskKind}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--text-secondary)]">Algorithm</dt>
              <dd className="mt-1 font-medium text-[var(--text-primary)]">{algorithm}</dd>
            </div>
            <div>
              <dt className="text-[var(--text-secondary)]">Target</dt>
              <dd className="mt-1 font-mono text-[var(--accent)]">{targetColumn || '—'}</dd>
            </div>
            <div>
              <dt className="text-[var(--text-secondary)]">Split</dt>
              <dd className="mt-1 font-mono text-[var(--text-primary)]">{splitRatio}</dd>
            </div>
          </dl>
          <p className="mt-4 border-t border-[var(--border)] pt-3 text-xs text-[var(--text-secondary)]">
            Model training runs exclusively inside Python Scikit-learn and XGBoost pipelines on
            held-out splits to prevent data leakage. Training execution activates in the predictive
            engine phase; no simulated scores are displayed.
          </p>
        </div>

        <div className="overflow-hidden rounded-md border border-[var(--border)] bg-[var(--bg-surface)]">
          <div className="border-b border-[var(--border)] px-5 py-3.5">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Evaluated Models
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--bg-secondary)]/65 text-[var(--text-secondary)]">
                  <th className="px-5 py-2.5 font-medium">Algorithm</th>
                  <th className="px-4 py-2.5 font-medium">Target</th>
                  <th className="px-4 py-2.5 font-medium">
                    {taskKind === 'classification' ? 'Accuracy / F1' : 'MAE / RMSE / R²'}
                  </th>
                  <th className="px-5 py-2.5 text-right font-medium">Created</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td
                    colSpan={4}
                    className="px-5 py-10 text-center text-xs text-[var(--text-secondary)]"
                  >
                    No models have been trained for this dataset yet.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
