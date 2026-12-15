import type { ColumnProfile } from '../../types/api';
import { formatNumber } from '../../utils/format';

interface DataPreviewTableProps {
  columns: string[];
  rows: Record<string, unknown>[];
  offset?: number;
}

export function DataPreviewTable({
  columns,
  rows,
  offset = 0,
}: DataPreviewTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b border-[var(--border)] bg-[var(--bg-secondary)]/55 text-[var(--text-secondary)]">
            <th className="w-12 border-r border-[var(--border)] px-3 py-2 font-mono text-[11px] font-medium text-[var(--text-muted)]">
              #
            </th>
            {columns.map((col) => (
              <th key={col} className="whitespace-nowrap px-3.5 py-2 font-medium">
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border)]">
          {rows.map((row, idx) => (
            <tr key={idx} className="hover:bg-[var(--bg-secondary)]/40">
              <td className="border-r border-[var(--border)] px-3 py-2 font-mono text-[11px] text-[var(--text-muted)]">
                {offset + idx + 1}
              </td>
              {columns.map((col) => {
                const val = row[col];
                return (
                  <td
                    key={col}
                    className="max-w-56 truncate whitespace-nowrap px-3.5 py-2 font-mono text-[var(--text-primary)]"
                  >
                    {val === null || val === undefined ? (
                      <span className="text-[var(--text-muted)]">null</span>
                    ) : (
                      String(val)
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface ColumnSchemaTableProps {
  columns: ColumnProfile[];
  showSamples?: boolean;
}

export function ColumnSchemaTable({
  columns,
  showSamples = false,
}: ColumnSchemaTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b border-[var(--border)] bg-[var(--bg-secondary)]/65 text-[var(--text-secondary)]">
            <th className="px-4 py-2.5 font-medium">Column</th>
            <th className="px-4 py-2.5 font-medium">Detected type</th>
            <th className="px-4 py-2.5 text-right font-medium">Missing</th>
            <th className="px-4 py-2.5 text-right font-medium">Unique</th>
            <th className="px-4 py-2.5 text-right font-medium">Mean</th>
            <th className="px-4 py-2.5 text-right font-medium">Median</th>
            <th className="px-4 py-2.5 text-right font-medium">Min / Max</th>
            {showSamples ? <th className="px-4 py-2.5 font-medium">Sample values</th> : null}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border)]">
          {columns.map((col) => (
            <tr key={col.name} className="hover:bg-[var(--bg-secondary)]/40">
              <td className="px-4 py-2.5 font-mono font-medium text-[var(--text-primary)]">
                {col.name}
              </td>
              <td className="px-4 py-2.5 font-mono text-[var(--accent)]">
                {col.inferred_type}
              </td>
              <td className="px-4 py-2.5 text-right font-mono text-[var(--text-secondary)]">
                {col.null_count} ({col.null_pct}%)
              </td>
              <td className="px-4 py-2.5 text-right font-mono">
                {formatNumber(col.unique_count)}
              </td>
              <td className="px-4 py-2.5 text-right font-mono text-[var(--text-secondary)]">
                {col.stats?.mean != null ? col.stats.mean.toFixed(2) : '—'}
              </td>
              <td className="px-4 py-2.5 text-right font-mono text-[var(--text-secondary)]">
                {col.stats?.median != null ? col.stats.median.toFixed(2) : '—'}
              </td>
              <td className="px-4 py-2.5 text-right font-mono text-[var(--text-secondary)]">
                {col.stats?.min != null && col.stats?.max != null
                  ? `${col.stats.min} / ${col.stats.max}`
                  : '—'}
              </td>
              {showSamples ? (
                <td className="max-w-48 truncate px-4 py-2.5 font-mono text-[11px] text-[var(--text-muted)]">
                  {col.sample_values.length > 0
                    ? col.sample_values.map(String).join(', ')
                    : '—'}
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
