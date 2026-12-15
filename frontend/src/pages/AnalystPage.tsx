import { useQuery } from '@tanstack/react-query';
import { Bot, Send, Upload } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { SampleDatasetsSection } from '../components/samples/SampleDatasetsSection';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { useDatasetUpload } from '../components/upload/DatasetUploadContext';
import { fetchDatasetDetail, fetchDatasets } from '../services/datasetApi';
import { formatNumber } from '../utils/format';

interface MessageEntry {
  id: string;
  role: 'user' | 'system';
  text: string;
}

export function AnalystPage() {
  const { openFilePicker } = useDatasetUpload();
  const [selectedDatasetId, setSelectedDatasetId] = useState<string>('');
  const [promptInput, setPromptInput] = useState('');
  const [messages, setMessages] = useState<MessageEntry[]>([]);

  const datasetsQuery = useQuery({
    queryKey: ['datasets'],
    queryFn: fetchDatasets,
  });

  const activeId = selectedDatasetId || datasetsQuery.data?.[0]?.id || '';

  const detailQuery = useQuery({
    queryKey: ['dataset', activeId],
    queryFn: () => fetchDatasetDetail(activeId),
    enabled: Boolean(activeId),
  });

  const profile = detailQuery.data?.profile;
  const dataset = detailQuery.data?.dataset;

  const suggestedPrompts = (() => {
    if (!profile?.columns?.length) return [];
    const numCol = profile.columns.find((c) =>
      ['integer', 'float'].includes(c.inferred_type),
    );
    const catCol = profile.columns.find((c) => c.inferred_type === 'categorical');
    const items: string[] = [];
    if (catCol && numCol) {
      items.push(`Which ${catCol.name} has the highest average ${numCol.name}?`);
    }
    if (numCol) {
      items.push(`Summarize outliers and distribution spread for ${numCol.name}.`);
    }
    items.push(`What are the most notable missingness or quality patterns in ${dataset?.name}?`);
    return items;
  })();

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = promptInput.trim();
    if (!trimmed || !dataset) return;

    const userMsg: MessageEntry = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    const noticeMsg: MessageEntry = {
      id: `s-${Date.now() + 1}`,
      role: 'system',
      text: `Question queued for "${dataset.name}" (${formatNumber(dataset.row_count)} rows, ${formatNumber(dataset.column_count)} columns). Conversational query execution connects once the AI analytical tool endpoint is enabled — DataMind never generates unverified or simulated answers.`,
    };
    setMessages((prev) => [...prev, userMsg, noticeMsg]);
    setPromptInput('');
  };

  if (datasetsQuery.isLoading) {
    return <Skeleton className="h-96 w-full" />;
  }

  if (!activeId) {
    return (
      <div className="space-y-4">
        <EmptyState
          icon={Bot}
          title="Upload a dataset to start asking questions"
          description="The AI Analyst inspects your dataset schema and computes verified Python aggregations before answering natural-language queries."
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
      {/* Left Context Rail: Active Dataset & Verified Schema */}
      <aside className="space-y-4 lg:col-span-4">
        <div className="rounded-md border border-[var(--border)] bg-[var(--bg-surface)] p-4">
          <label
            htmlFor="analyst-dataset-select"
            className="block font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]"
          >
            Dataset context
          </label>
          <select
            id="analyst-dataset-select"
            value={activeId}
            onChange={(e) => {
              setSelectedDatasetId(e.target.value);
              setMessages([]);
            }}
            className="mt-2 w-full rounded-md border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          >
            {datasetsQuery.data?.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({formatNumber(d.row_count)} rows)
              </option>
            ))}
          </select>

          {dataset ? (
            <p className="mt-2 font-mono text-[11px] text-[var(--text-secondary)]">
              {dataset.format.toUpperCase()} · {formatNumber(dataset.row_count)} rows ×{' '}
              {formatNumber(dataset.column_count)} cols
            </p>
          ) : null}
        </div>

        <div className="rounded-md border border-[var(--border)] bg-[var(--bg-surface)] p-4">
          <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
            Available fields ({profile?.columns.length ?? 0})
          </p>
          {detailQuery.isLoading ? (
            <div className="mt-3 space-y-2">
              <Skeleton className="h-6 w-full" />
              <Skeleton className="h-6 w-full" />
            </div>
          ) : (
            <ul className="mt-3 max-h-72 divide-y divide-[var(--border)] overflow-y-auto text-xs">
              {profile?.columns.map((col) => (
                <li key={col.name} className="flex items-center justify-between py-2">
                  <span className="truncate pr-2 font-mono text-[var(--text-primary)]">
                    {col.name}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] text-[var(--text-secondary)]">
                    {col.inferred_type}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>

      {/* Main Conversation & Analytical Results Pane */}
      <section
        aria-label="AI Analyst conversation"
        className="flex min-h-[520px] flex-col justify-between rounded-md border border-[var(--border)] bg-[var(--bg-surface)] lg:col-span-8"
      >
        <div className="border-b border-[var(--border)] px-5 py-3.5">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Analytical Conversation
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Grounded queries over {dataset?.name ?? 'selected dataset'}.
          </p>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.length === 0 ? (
            <div className="space-y-4 py-6">
              <p className="text-xs font-medium text-[var(--text-secondary)]">
                Suggested prompts from this dataset&apos;s schema:
              </p>
              <div className="space-y-2">
                {suggestedPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => setPromptInput(prompt)}
                    className="block w-full rounded-md border border-[var(--border)] bg-[var(--bg-canvas)] px-4 py-2.5 text-left text-xs text-[var(--text-primary)] hover:border-[var(--accent)] transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-md border px-4 py-3 text-[13px] leading-relaxed ${
                  msg.role === 'user'
                    ? 'ml-auto max-w-xl border-[var(--border)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                    : 'mr-auto max-w-2xl border-[var(--border)] bg-[var(--bg-secondary)] text-[var(--text-secondary)]'
                }`}
              >
                <p className="mb-1 font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  {msg.role === 'user' ? 'Question' : 'System status'}
                </p>
                <p>{msg.text}</p>
              </div>
            ))
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="border-t border-[var(--border)] bg-[var(--bg-canvas)] p-4"
        >
          <div className="flex gap-2.5">
            <input
              type="text"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder={`Ask a question about ${dataset?.name ?? 'this dataset'}...`}
              aria-label="Ask an analytical question"
              className="flex-1 rounded-md border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 py-2 text-[13px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
            <Button type="submit" variant="primary" disabled={!promptInput.trim()}>
              <Send className="h-3.5 w-3.5" />
              Ask
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}
