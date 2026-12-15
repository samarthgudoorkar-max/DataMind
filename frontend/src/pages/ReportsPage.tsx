import { useQuery } from '@tanstack/react-query';
import { FileSpreadsheet, Upload } from 'lucide-react';
import { useState } from 'react';
import { SampleDatasetsSection } from '../components/samples/SampleDatasetsSection';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { useDatasetUpload } from '../components/upload/DatasetUploadContext';
import { fetchDatasets } from '../services/datasetApi';
import { formatNumber } from '../utils/format';

const REPORT_SECTIONS = [
  'Dataset overview',
  'Data quality & completeness',
  'Statistical summary',
  'Key findings',
  'Visualizations',
  'Predictive model results',
  'Methodology & limitations',
];

export function ReportsPage() {
  const { openFilePicker } = useDatasetUpload();
  const [selectedDatasetId, setSelectedDatasetId] = useState('');
  const [reportFormat, setReportFormat] = useState<'pdf' | 'xlsx'>('pdf');
  const [includedSections, setIncludedSections] = useState<string[]>(REPORT_SECTIONS);

  const datasetsQuery = useQuery({
    queryKey: ['datasets'],
    queryFn: fetchDatasets,
  });

  const activeId = selectedDatasetId || datasetsQuery.data?.[0]?.id || '';

  const toggleSection = (section: string) => {
    setIncludedSections((prev) =>
      prev.includes(section) ? prev.filter((s) => s !== section) : [...prev, section],
    );
  };

  if (datasetsQuery.isLoading) {
    return <Skeleton className="h-96 w-full" />;
  }

  if (!activeId) {
    return (
      <div className="space-y-4">
        <EmptyState
          icon={FileSpreadsheet}
          title="Upload a dataset before generating reports"
          description="PDF and Excel reports compile stored dataset statistics, quality summaries, and charts into exportable documents."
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
      {/* Generated Reports Index Table */}
      <section className="overflow-hidden rounded-md border border-[var(--border)] bg-[var(--bg-surface)] lg:col-span-7">
        <div className="border-b border-[var(--border)] px-5 py-3.5">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Generated Reports
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Exported PDF briefings and structured Excel workbooks.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--bg-secondary)]/65 text-[var(--text-secondary)]">
                <th className="px-5 py-2.5 font-medium">Dataset</th>
                <th className="px-4 py-2.5 font-medium">Format</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-5 py-2.5 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td
                  colSpan={4}
                  className="px-5 py-12 text-center text-xs text-[var(--text-secondary)]"
                >
                  No reports generated yet.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Right: Report Composer */}
      <aside className="space-y-4 rounded-md border border-[var(--border)] bg-[var(--bg-surface)] p-5 lg:col-span-5">
        <div>
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Report Composer
          </h3>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Configure output format and analytical sections.
          </p>
        </div>

        <div className="space-y-3.5">
          <div>
            <label
              htmlFor="report-dataset"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Source dataset
            </label>
            <select
              id="report-dataset"
              value={activeId}
              onChange={(e) => setSelectedDatasetId(e.target.value)}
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
              Output format
            </span>
            <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-md border border-[var(--border)] bg-[var(--bg-canvas)] p-0.5">
              <button
                type="button"
                onClick={() => setReportFormat('pdf')}
                className={`rounded-sm py-1.5 font-mono text-xs transition-colors cursor-pointer ${
                  reportFormat === 'pdf'
                    ? 'bg-[var(--accent-soft)] font-medium text-[var(--accent)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                PDF Document
              </button>
              <button
                type="button"
                onClick={() => setReportFormat('xlsx')}
                className={`rounded-sm py-1.5 font-mono text-xs transition-colors cursor-pointer ${
                  reportFormat === 'xlsx'
                    ? 'bg-[var(--accent-soft)] font-medium text-[var(--accent)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Excel Workbook
              </button>
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-[var(--text-secondary)]">
              Included sections ({includedSections.length})
            </span>
            <div className="mt-1.5 space-y-1.5 rounded-md border border-[var(--border)] bg-[var(--bg-canvas)] p-3">
              {REPORT_SECTIONS.map((section) => (
                <label
                  key={section}
                  className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text-primary)]"
                >
                  <input
                    type="checkbox"
                    checked={includedSections.includes(section)}
                    onChange={() => toggleSection(section)}
                    className="accent-[var(--accent)]"
                  />
                  <span>{section}</span>
                </label>
              ))}
            </div>
          </div>

          <p className="border-t border-[var(--border)] pt-3 text-xs text-[var(--text-secondary)]">
            Report exports compile genuine ReportLab PDFs and formula-safe OpenPyXL workbooks from
            stored Python calculations once the export service endpoint is enabled.
          </p>
        </div>
      </aside>
    </div>
  );
}
