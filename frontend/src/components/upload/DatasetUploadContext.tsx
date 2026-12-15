import { useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  FileCheck2,
  FileSpreadsheet,
  FolderOpen,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type ReactNode,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { DataMindApiError } from '../../services/apiClient';
import { uploadDatasetFile } from '../../services/datasetApi';
import { fetchSampleAsFile } from '../../services/sampleApi';
import type { DatasetDetailResponse } from '../../types/api';
import { formatFileSize, formatNumber } from '../../utils/format';
import { SampleDatasetsSection } from '../samples/SampleDatasetsSection';
import { Button } from '../ui/Button';

export const DATAMIND_SAMPLE_MIME = 'application/x-datamind-sample';

const ACCEPTED_EXTENSIONS = new Set(['csv', 'xlsx', 'xls', 'json']);
const MAX_CLIENT_BYTES = 25 * 1024 * 1024;

export interface SampleDragPayload {
  id: string;
  filename: string;
  format: string;
}

interface UploadContextValue {
  openFilePicker: () => void;
  openUploadWithFile: (file: File) => void;
  importSampleToWorkspace: (sample: SampleDragPayload) => Promise<void>;
  draggingSample: SampleDragPayload | null;
  setDraggingSample: (sample: SampleDragPayload | null) => void;
}

const DatasetUploadContext = createContext<UploadContextValue | null>(null);

export function useDatasetUpload(): UploadContextValue {
  const ctx = useContext(DatasetUploadContext);
  if (!ctx) {
    throw new Error('useDatasetUpload must be used within DatasetUploadProvider');
  }
  return ctx;
}

function getFileExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx + 1).toLowerCase() : '';
}

function stripExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx > 0 ? name.slice(0, idx) : name;
}

function validateFileClientSide(file: File): string | null {
  const ext = getFileExtension(file.name);
  if (!ACCEPTED_EXTENSIONS.has(ext)) {
    return 'Unsupported file format. Please choose a .csv, .xlsx, .xls, or .json file.';
  }
  if (file.size === 0) {
    return 'The selected file is empty.';
  }
  if (file.size > MAX_CLIENT_BYTES) {
    return 'File exceeds the 25 MB upload limit.';
  }
  return null;
}

export function DatasetUploadProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [datasetName, setDatasetName] = useState('');
  const [description, setDescription] = useState('');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [duplicateTarget, setDuplicateTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [draggingSample, setDraggingSample] = useState<SampleDragPayload | null>(null);

  const prepareFile = useCallback((file: File) => {
    setSelectedFile(file);
    setDatasetName(stripExtension(file.name));
    setDescription('');
    setProgress(0);
    setDuplicateTarget(null);
    setErrorMessage(validateFileClientSide(file));
    setModalOpen(true);
  }, []);

  const openFilePicker = useCallback(() => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  }, []);

  const openUploadWithFile = useCallback(
    (file: File) => {
      prepareFile(file);
    },
    [prepareFile],
  );

  const handleFileSelection = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    prepareFile(file);
  };

  const handleClose = () => {
    if (uploading) {
      abortRef.current?.abort();
    }
    setModalOpen(false);
    setSelectedFile(null);
    setErrorMessage(null);
    setDuplicateTarget(null);
    setUploading(false);
    setProgress(0);
  };

  const runUpload = useCallback(
    async (file: File, name: string, desc: string, allowDuplicate = false) => {
      const validationError = validateFileClientSide(file);
      if (validationError) {
        setErrorMessage(validationError);
        return;
      }

      setUploading(true);
      setProgress(0);
      setErrorMessage(null);
      setDuplicateTarget(null);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const result = await uploadDatasetFile({
          file,
          name,
          description: desc,
          allowDuplicate,
          signal: controller.signal,
          onProgress: (pct) => setProgress(pct),
        });
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['dashboard', 'overview'] }),
          queryClient.invalidateQueries({ queryKey: ['datasets'] }),
        ]);
        setModalOpen(false);
        setSelectedFile(null);
        setUploading(false);
        navigate(`/app/explorer/${result.dataset.id}`);
      } catch (err) {
        setUploading(false);
        if (err instanceof DataMindApiError) {
          if (err.code === 'UPLOAD_CANCELLED') {
            setErrorMessage('Upload was cancelled.');
            return;
          }
          if (
            err.code === 'DUPLICATE_DATASET' &&
            err.details &&
            typeof err.details === 'object'
          ) {
            const details = err.details as {
              existing_dataset_id?: string;
              existing_dataset_name?: string;
            };
            if (details.existing_dataset_id) {
              setDuplicateTarget({
                id: details.existing_dataset_id,
                name: details.existing_dataset_name || 'Existing dataset',
              });
            }
          }
          setErrorMessage(err.message);
        } else {
          setErrorMessage('Unexpected error while uploading dataset.');
        }
      }
    },
    [navigate, queryClient],
  );

  const importSampleToWorkspace = useCallback(
    async (sample: SampleDragPayload) => {
      setDatasetName(stripExtension(sample.filename));
      setDescription('Imported from DataMind sample dataset');
      setProgress(0);
      setDuplicateTarget(null);
      setErrorMessage(null);
      setModalOpen(true);
      setUploading(true);
      try {
        const file = await fetchSampleAsFile(sample);
        setSelectedFile(file);
        await runUpload(
          file,
          stripExtension(sample.filename),
          'Imported from DataMind sample dataset',
          false,
        );
      } catch (err) {
        setUploading(false);
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to fetch sample file for import.',
        );
      }
    },
    [runUpload],
  );

  const value = useMemo(
    () => ({
      openFilePicker,
      openUploadWithFile,
      importSampleToWorkspace,
      draggingSample,
      setDraggingSample,
    }),
    [openFilePicker, openUploadWithFile, importSampleToWorkspace, draggingSample],
  );

  const detectedExt = selectedFile ? getFileExtension(selectedFile.name).toUpperCase() : '';
  const canConfirm =
    Boolean(selectedFile) &&
    !uploading &&
    validateFileClientSide(selectedFile!) === null;

  return (
    <DatasetUploadContext.Provider value={value}>
      <input
        ref={fileInputRef}
        id="global-dataset-file-input"
        type="file"
        accept=".csv,.xlsx,.xls,.json"
        onChange={handleFileSelection}
        className="sr-only"
        aria-label="Select dataset file to upload"
      />

      {children}

      {modalOpen && (selectedFile || uploading || errorMessage) ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="upload-dialog-title"
        >
          <div className="dm-surface w-full max-w-lg rounded-md p-6">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border)] pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg-secondary)] text-[var(--text-primary)]">
                  <FileSpreadsheet className="h-4 w-4" strokeWidth={1.6} />
                </div>
                <div>
                  <h2
                    id="upload-dialog-title"
                    className="text-sm font-semibold text-[var(--text-primary)]"
                  >
                    Confirm Dataset Upload
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Verify file details before ingestion and profiling.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close upload dialog"
                className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {selectedFile ? (
              <div className="dm-surface-secondary mt-4 flex items-center justify-between gap-3 rounded-md px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium text-[var(--text-primary)]">
                    {selectedFile.name}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
                    {formatFileSize(selectedFile.size)} · {detectedExt || 'Unknown'} format
                  </p>
                </div>
                {!uploading ? (
                  <Button variant="secondary" size="sm" onClick={openFilePicker}>
                    <FolderOpen className="h-3.5 w-3.5" />
                    Change
                  </Button>
                ) : null}
              </div>
            ) : null}

            <div className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="upload-dataset-name"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Dataset name
                </label>
                <input
                  id="upload-dataset-name"
                  type="text"
                  value={datasetName}
                  onChange={(e) => setDatasetName(e.target.value)}
                  disabled={uploading}
                  className="mt-1.5 w-full rounded-md border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-[13px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                  placeholder="Enter a name for this dataset"
                />
              </div>

              <div>
                <label
                  htmlFor="upload-dataset-description"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Description (optional)
                </label>
                <input
                  id="upload-dataset-description"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  disabled={uploading}
                  className="mt-1.5 w-full rounded-md border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-[13px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                  placeholder="Brief note about what this data contains"
                />
              </div>
            </div>

            {uploading ? (
              <div className="mt-5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--text-secondary)]">
                    {progress < 100
                      ? 'Uploading file...'
                      : 'Validating & profiling dataset...'}
                  </span>
                  <span className="font-mono text-[var(--text-primary)]">{progress}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-sm bg-[var(--bg-secondary)]">
                  <div
                    className="h-full bg-[var(--accent)] transition-all duration-150"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            ) : null}

            {errorMessage ? (
              <div
                role="alert"
                className="mt-4 rounded-md border border-[var(--error)]/40 bg-[var(--error-soft)] p-3 text-xs text-[var(--error)]"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div className="flex-1 space-y-2">
                    <p>{errorMessage}</p>
                    {duplicateTarget ? (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            handleClose();
                            navigate(`/app/explorer/${duplicateTarget.id}`);
                          }}
                        >
                          Open Existing Dataset
                        </Button>
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() =>
                            selectedFile &&
                            void runUpload(selectedFile, datasetName, description, true)
                          }
                        >
                          Upload as New Copy
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            ) : null}

            <div className="mt-6 flex flex-wrap items-center justify-end gap-2 border-t border-[var(--border)] pt-4">
              <Button variant="ghost" onClick={handleClose}>
                Cancel
              </Button>
              {errorMessage && !duplicateTarget && canConfirm && selectedFile ? (
                <Button
                  variant="primary"
                  onClick={() => void runUpload(selectedFile, datasetName, description, false)}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry Upload
                </Button>
              ) : (
                <Button
                  variant="primary"
                  disabled={!canConfirm}
                  onClick={() =>
                    selectedFile &&
                    void runUpload(selectedFile, datasetName, description, false)
                  }
                >
                  {uploading ? (
                    <>Uploading...</>
                  ) : (
                    <>
                      <Upload className="h-3.5 w-3.5" />
                      Upload &amp; Analyze
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </DatasetUploadContext.Provider>
  );
}

type DropzoneStatus = 'normal' | 'drag-over' | 'valid-drop' | 'uploading' | 'success' | 'error';

export function UploadDropzoneCard({
  onFileSelected,
  isBusy = false,
}: {
  onFileSelected?: (file: File) => void;
  isBusy?: boolean;
}) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { draggingSample, setDraggingSample } = useDatasetUpload();
  const abortRef = useRef<AbortController | null>(null);

  const [status, setStatus] = useState<DropzoneStatus>('normal');
  const [activeFileName, setActiveFileName] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [uploadedResult, setUploadedResult] = useState<DatasetDetailResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [duplicateTarget, setDuplicateTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [pendingRetryFile, setPendingRetryFile] = useState<File | null>(null);

  const processDropUpload = useCallback(
    async (file: File, allowDuplicate = false) => {
      const validationError = validateFileClientSide(file);
      if (validationError) {
        setStatus('error');
        setActiveFileName(file.name);
        setErrorMessage(validationError);
        setDuplicateTarget(null);
        setPendingRetryFile(null);
        return;
      }

      setActiveFileName(file.name);
      setPendingRetryFile(file);
      setErrorMessage(null);
      setDuplicateTarget(null);
      setUploadedResult(null);
      setStatus('valid-drop');
      setProgress(0);

      const controller = new AbortController();
      abortRef.current = controller;

      // Move smoothly from valid-drop acknowledgement into active upload
      await new Promise((resolve) => setTimeout(resolve, 60));
      setStatus('uploading');

      try {
        const res = await uploadDatasetFile({
          file,
          name: stripExtension(file.name),
          allowDuplicate,
          signal: controller.signal,
          onProgress: (pct) => setProgress(pct),
        });
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['datasets'] }),
          queryClient.invalidateQueries({ queryKey: ['dashboard', 'overview'] }),
        ]);
        setUploadedResult(res);
        setPendingRetryFile(null);
        setStatus('success');
      } catch (err) {
        setStatus('error');
        if (err instanceof DataMindApiError) {
          if (err.code === 'UPLOAD_CANCELLED') {
            setErrorMessage('Upload was cancelled.');
            return;
          }
          if (
            err.code === 'DUPLICATE_DATASET' &&
            err.details &&
            typeof err.details === 'object'
          ) {
            const details = err.details as {
              existing_dataset_id?: string;
              existing_dataset_name?: string;
            };
            if (details.existing_dataset_id) {
              setDuplicateTarget({
                id: details.existing_dataset_id,
                name: details.existing_dataset_name || 'Existing dataset',
              });
            }
          }
          setErrorMessage(err.message);
        } else {
          setErrorMessage('Failed to upload file.');
        }
      }
    },
    [queryClient],
  );

  const importSampleViaDropzone = useCallback(
    async (sample: SampleDragPayload) => {
      setActiveFileName(sample.filename);
      setErrorMessage(null);
      setDuplicateTarget(null);
      setStatus('valid-drop');
      try {
        const file = await fetchSampleAsFile(sample);
        await processDropUpload(file, false);
      } catch (err) {
        setStatus('error');
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to fetch sample dataset.',
        );
      }
    },
    [processDropUpload],
  );

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDraggingSample(null);

    const samplePayloadRaw = e.dataTransfer.getData(DATAMIND_SAMPLE_MIME);
    if (samplePayloadRaw) {
      try {
        const parsed = JSON.parse(samplePayloadRaw) as SampleDragPayload;
        if (parsed?.id && parsed?.filename) {
          await importSampleViaDropzone(parsed);
          return;
        }
      } catch {
        // Fall through to file check
      }
    }

    if (draggingSample) {
      await importSampleViaDropzone(draggingSample);
      return;
    }

    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processDropUpload(file, false);
    } else {
      setStatus('normal');
    }
  };

  const resetDropzone = () => {
    if (status === 'uploading') {
      abortRef.current?.abort();
    }
    setStatus('normal');
    setActiveFileName(null);
    setProgress(0);
    setUploadedResult(null);
    setErrorMessage(null);
    setDuplicateTarget(null);
    setPendingRetryFile(null);
  };

  const isUploading = status === 'valid-drop' || status === 'uploading' || isBusy;

  return (
    <div className="space-y-3">
      <div
        data-testid="datasets-dropzone"
        data-dropzone-state={status}
        onDragOver={(e) => {
          e.preventDefault();
          if (e.dataTransfer) {
            e.dataTransfer.dropEffect = 'copy';
          }
          if (!isUploading && status !== 'drag-over') {
            setStatus('drag-over');
          }
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setStatus(uploadedResult ? 'success' : errorMessage ? 'error' : 'normal');
          }
        }}
        onDrop={(e) => void handleDrop(e)}
        className={`flex flex-col items-center justify-center rounded-md border border-dashed text-center transition-colors ${
          status === 'normal' ? '' : 'px-6 py-8'
        } ${
          status === 'drag-over' || status === 'valid-drop'
            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
            : status === 'error'
              ? 'border-[var(--error)]/60 bg-[var(--error-soft)]/50'
              : status === 'success'
                ? 'border-[var(--accent)] bg-[var(--accent-soft)]/45'
                : 'border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-secondary)]/55'
        }`}
      >
        <input
          id="datasets-dropzone-input"
          aria-label="Upload dataset from device"
          type="file"
          accept=".csv,.xlsx,.xls,.json"
          disabled={isUploading}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              if (onFileSelected) {
                onFileSelected(file);
              } else {
                void processDropUpload(file, false);
              }
              e.target.value = '';
            }
          }}
          className="sr-only"
        />

        {status === 'drag-over' ? (
          <>
            <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-md border border-[var(--accent)] bg-[var(--bg-surface)] text-[var(--accent)]">
              <Upload className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <p className="text-[13px] font-medium text-[var(--accent)]">
              {draggingSample
                ? `Release to import ${draggingSample.filename}`
                : 'Release file to upload and profile'}
            </p>
            <p className="mt-1 font-mono text-[11px] text-[var(--text-secondary)]">
              Supported: CSV, XLSX, XLS, JSON
            </p>
          </>
        ) : status === 'valid-drop' || status === 'uploading' ? (
          <div className="w-full max-w-md space-y-2.5">
            <div className="flex items-center justify-center gap-2 text-[13px] font-medium text-[var(--text-primary)]">
              <FileCheck2 className="h-4 w-4 text-[var(--accent)]" />
              <span className="truncate font-mono">{activeFileName}</span>
            </div>
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <span>
                {status === 'valid-drop'
                  ? 'Valid file accepted — preparing upload...'
                  : progress < 100
                    ? 'Uploading to Python ingestion pipeline...'
                    : 'Validating & profiling dataset...'}
              </span>
              <span className="font-mono">{progress}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-sm bg-[var(--bg-secondary)]">
              <div
                className="h-full bg-[var(--accent)] transition-all duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="pt-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={(e) => {
                  e.preventDefault();
                  resetDropzone();
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        ) : status === 'success' && uploadedResult ? (
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 text-[13px] font-medium text-[var(--accent)]">
              <CheckCircle2 className="h-4 w-4" />
              <span>
                Imported {uploadedResult.dataset.name} (
                {formatNumber(uploadedResult.dataset.row_count)} rows ×{' '}
                {formatNumber(uploadedResult.dataset.column_count)} cols)
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button
                variant="primary"
                size="sm"
                onClick={() => navigate(`/app/explorer/${uploadedResult.dataset.id}`)}
              >
                Open in Data Explorer
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={(e) => {
                  e.preventDefault();
                  resetDropzone();
                }}
              >
                Upload another
              </Button>
            </div>
          </div>
        ) : status === 'error' && errorMessage ? (
          <div className="max-w-lg space-y-3" role="alert">
            <div className="flex items-center justify-center gap-2 text-[13px] font-medium text-[var(--error)]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {duplicateTarget ? (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(`/app/explorer/${duplicateTarget.id}`);
                    }}
                  >
                    Open Existing Dataset
                  </Button>
                  {pendingRetryFile ? (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={(e) => {
                        e.preventDefault();
                        void processDropUpload(pendingRetryFile, true);
                      }}
                    >
                      Import as New Copy
                    </Button>
                  ) : null}
                </>
              ) : null}
              <Button
                variant="ghost"
                size="sm"
                onClick={(e) => {
                  e.preventDefault();
                  resetDropzone();
                }}
              >
                Dismiss
              </Button>
            </div>
          </div>
        ) : (
          <label
            htmlFor="datasets-dropzone-input"
            className="flex w-full cursor-pointer flex-col items-center justify-center px-6 py-8"
          >
            <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg-secondary)] text-[var(--text-secondary)]">
              <Upload className="h-4 w-4" strokeWidth={1.6} />
            </div>
            <p className="text-[13px] font-medium text-[var(--text-primary)]">
              Drop a file or drag a sample dataset here, or{' '}
              <span className="text-[var(--accent)] underline underline-offset-2">
                browse from your device
              </span>
            </p>
            <p className="mt-1 font-mono text-[11px] text-[var(--text-secondary)]">
              CSV · XLSX · XLS · JSON · max 25 MB
            </p>
            <div className="mt-3 inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
              <Check className="h-3.5 w-3.5 text-[var(--accent)]" />
              Automatic schema detection &amp; statistical profiling
            </div>
          </label>
        )}
      </div>

      <SampleDatasetsSection onImportSample={importSampleViaDropzone} />
    </div>
  );
}
