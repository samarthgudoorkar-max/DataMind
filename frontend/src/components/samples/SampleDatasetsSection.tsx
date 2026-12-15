import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Download,
  Eye,
  FileSpreadsheet,
  GripVertical,
  Upload,
} from 'lucide-react';
import { useState, type DragEvent } from 'react';
import { fetchSampleDatasets, triggerSampleDownload } from '../../services/sampleApi';
import type { SampleDatasetInfo } from '../../types/api';
import { formatFileSize } from '../../utils/format';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Skeleton } from '../ui/Skeleton';
import {
  DATAMIND_SAMPLE_MIME,
  useDatasetUpload,
  type SampleDragPayload,
} from '../upload/DatasetUploadContext';
import { SamplePreviewModal } from './SamplePreviewModal';

interface SampleDatasetsSectionProps {
  onImportSample?: (sample: SampleDragPayload) => Promise<void>;
}

export function SampleDatasetsSection({ onImportSample }: SampleDatasetsSectionProps) {
  const { importSampleToWorkspace, setDraggingSample } = useDatasetUpload();
  const [expanded, setExpanded] = useState(false);
  const [activeSampleId, setActiveSampleId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const samplesQuery = useQuery({
    queryKey: ['samples'],
    queryFn: fetchSampleDatasets,
    enabled: expanded,
    staleTime: 300000,
  });

  const handleDragStart = (e: DragEvent<HTMLDivElement>, sample: SampleDatasetInfo) => {
    const payload: SampleDragPayload = {
      id: sample.id,
      filename: sample.filename,
      format: sample.format,
    };
    setDraggingSample(payload);
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'copy';
      e.dataTransfer.setData(DATAMIND_SAMPLE_MIME, JSON.stringify(payload));
      e.dataTransfer.setData('text/plain', sample.filename);
    }
  };

  const handleDownload = async (sample: SampleDatasetInfo) => {
    setActionError(null);
    setDownloadingId(sample.id);
    try {
      await triggerSampleDownload(sample);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : `Failed to download ${sample.filename}.`,
      );
    } finally {
      setDownloadingId(null);
    }
  };

  const handleImportFallback = async (sample: SampleDatasetInfo) => {
    setActionError(null);
    setImportingId(sample.id);
    const payload: SampleDragPayload = {
      id: sample.id,
      filename: sample.filename,
      format: sample.format,
    };
    try {
      if (onImportSample) {
        await onImportSample(payload);
      } else {
        await importSampleToWorkspace(payload);
      }
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : `Failed to import ${sample.filename}.`,
      );
    } finally {
      setImportingId(null);
    }
  };

  return (
    <section
      aria-label="Sample datasets"
      className="rounded-md border border-[var(--border)] bg-[var(--bg-surface)]"
    >
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[var(--bg-secondary)]/45 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2.5">
          {expanded ? (
            <ChevronDown className="h-4 w-4 text-[var(--text-secondary)]" />
          ) : (
            <ChevronRight className="h-4 w-4 text-[var(--text-secondary)]" />
          )}
          <span className="text-xs font-medium text-[var(--text-primary)]">
            Sample datasets
          </span>
        </div>
        <span className="text-[11px] text-[var(--text-secondary)]">
          Preview, download, or drag a sample into your upload area
        </span>
      </button>

      {expanded ? (
        <div className="border-t border-[var(--border)] p-4 space-y-3">
          {actionError ? (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-md border border-[var(--error)]/40 bg-[var(--error-soft)] px-3.5 py-2.5 text-xs text-[var(--error)]"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{actionError}</span>
              </div>
              <button
                type="button"
                onClick={() => setActionError(null)}
                className="text-xs underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          ) : null}

          {samplesQuery.isLoading ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-24 w-full" />
              ))}
            </div>
          ) : samplesQuery.isError ? (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-md border border-[var(--error)]/40 bg-[var(--error-soft)] px-3.5 py-2.5 text-xs text-[var(--error)]"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{samplesQuery.error.message}</span>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void samplesQuery.refetch()}
              >
                Retry
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {samplesQuery.data?.map((sample) => (
                <div
                  key={sample.id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, sample)}
                  onDragEnd={() => setDraggingSample(null)}
                  data-sample-id={sample.id}
                  className="flex flex-col justify-between gap-3 rounded-md border border-[var(--border)] bg-[var(--bg-canvas)] p-3.5 hover:border-[var(--border-strong)] transition-colors cursor-grab active:cursor-grabbing"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <GripVertical
                          className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]"
                          aria-hidden="true"
                        />
                        <FileSpreadsheet
                          className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]"
                          strokeWidth={1.6}
                        />
                        <span className="truncate font-mono text-xs font-medium text-[var(--text-primary)]">
                          {sample.filename}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {sample.description}
                      </p>
                    </div>
                    <Badge variant="neutral" className="shrink-0 uppercase">
                      {sample.format}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-2.5">
                    <span className="font-mono text-[11px] text-[var(--text-muted)]">
                      {formatFileSize(sample.file_size_bytes)}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setActiveSampleId(sample.id)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Preview
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={downloadingId === sample.id}
                        onClick={() => void handleDownload(sample)}
                      >
                        <Download className="h-3.5 w-3.5" />
                        {downloadingId === sample.id ? 'Saving...' : 'Download'}
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={importingId === sample.id}
                        onClick={() => void handleImportFallback(sample)}
                      >
                        <Upload className="h-3.5 w-3.5" />
                        {importingId === sample.id ? 'Importing...' : 'Import Sample'}
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      <SamplePreviewModal
        sampleId={activeSampleId}
        onClose={() => setActiveSampleId(null)}
      />
    </section>
  );
}
