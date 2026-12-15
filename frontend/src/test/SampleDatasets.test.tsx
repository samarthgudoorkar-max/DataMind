import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { appRoutes } from '../app/router';
import { DataMindApiError } from '../services/apiClient';
import * as authApi from '../services/authApi';
import * as datasetApi from '../services/datasetApi';
import * as sampleApi from '../services/sampleApi';
import { DATAMIND_SAMPLE_MIME } from '../components/upload/DatasetUploadContext';
import { useAuthStore } from '../stores/useAuthStore';

const TEST_USER = {
  id: '00000000-0000-0000-0000-000000000001',
  email: 'elena@datamind.ai',
  display_name: 'Elena Vance',
  created_at: '2026-12-16T00:00:00Z',
};

const MOCK_SAMPLES = [
  {
    id: 'retail-sales-csv',
    filename: 'retail_sales_sample.csv',
    format: 'csv',
    title: 'Retail Sales Sample (CSV)',
    description: '500 retail transactions across 11 columns.',
    file_size_bytes: 54000,
    is_sample: true as const,
  },
  {
    id: 'retail-sales-xlsx',
    filename: 'retail_sales_sample.xlsx',
    format: 'xlsx',
    title: 'Retail Sales Sample (XLSX)',
    description: 'Modern Excel workbook.',
    file_size_bytes: 34000,
    is_sample: true as const,
  },
  {
    id: 'retail-sales-xls',
    filename: 'retail_sales_sample.xls',
    format: 'xls',
    title: 'Retail Sales Sample (XLS)',
    description: 'Legacy Excel workbook.',
    file_size_bytes: 91000,
    is_sample: true as const,
  },
  {
    id: 'retail-sales-json',
    filename: 'retail_sales_sample.json',
    format: 'json',
    title: 'Retail Sales Sample (JSON)',
    description: 'JSON array of records.',
    file_size_bytes: 164000,
    is_sample: true as const,
  },
];

function TestRoutes() {
  return useRoutes(appRoutes);
}

function renderAt(path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <TestRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  useAuthStore.getState().setSession('test-jwt-token', TEST_USER);
  vi.spyOn(authApi, 'fetchCurrentUser').mockResolvedValue(TEST_USER);
  vi.spyOn(datasetApi, 'fetchDatasets').mockResolvedValue([]);
});

afterEach(() => {
  useAuthStore.getState().clearSession();
  vi.restoreAllMocks();
});

describe('Sample Datasets Collapsible Section and Read-Only Preview', () => {
  it('stays collapsed by default, expands all four formats, previews without uploading, and closes', async () => {
    const listSpy = vi.spyOn(sampleApi, 'fetchSampleDatasets').mockResolvedValue(MOCK_SAMPLES);
    const uploadSpy = vi.spyOn(datasetApi, 'uploadDatasetFile');
    const previewSpy = vi.spyOn(sampleApi, 'fetchSamplePreview').mockResolvedValue({
      sample_id: 'retail-sales-csv',
      filename: 'retail_sales_sample.csv',
      format: 'csv',
      title: 'Retail Sales Sample (CSV)',
      description: '500 retail transactions across 11 columns.',
      file_size_bytes: 54000,
      is_sample: true,
      total_rows: 500,
      column_count: 11,
      offset: 0,
      limit: 25,
      columns: ['order_id', 'region', 'net_revenue'],
      rows: [
        { order_id: 'ORD-10001', region: 'North America', net_revenue: 1420.5 },
      ],
      profile: {
        row_count: 500,
        column_count: 11,
        duplicate_row_count: 7,
        missing_cell_count: 62,
        missing_cell_pct: 1.13,
        quality_score: 98.8,
        columns: [
          {
            name: 'order_id',
            inferred_type: 'text',
            pandas_dtype: 'str',
            null_count: 0,
            null_pct: 0,
            unique_count: 493,
            sample_values: ['ORD-10001'],
            stats: null,
          },
          {
            name: 'net_revenue',
            inferred_type: 'float',
            pandas_dtype: 'float64',
            null_count: 8,
            null_pct: 1.6,
            unique_count: 485,
            sample_values: [1420.5],
            stats: { mean: 2450.2, median: 1980.0, std: 1500.1, min: 95.0, max: 42100.0 },
          },
        ],
      },
    });

    renderAt('/app/datasets');

    const toggle = screen.getByRole('button', { name: /Sample datasets/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(listSpy).not.toHaveBeenCalled();

    // Expand Sample datasets
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');

    await waitFor(() => {
      expect(screen.getByText('retail_sales_sample.csv')).toBeInTheDocument();
      expect(screen.getByText('retail_sales_sample.xlsx')).toBeInTheDocument();
      expect(screen.getByText('retail_sales_sample.xls')).toBeInTheDocument();
      expect(screen.getByText('retail_sales_sample.json')).toBeInTheDocument();
    });

    // Click first Preview button
    const previewButtons = screen.getAllByRole('button', { name: /^Preview$/i });
    expect(previewButtons).toHaveLength(4);
    fireEvent.click(previewButtons[0]);

    await waitFor(() => {
      expect(previewSpy).toHaveBeenCalledTimes(1);
      expect(screen.getByText('Sample preview · Read-only')).toBeInTheDocument();
      expect(screen.getByText('ORD-10001')).toBeInTheDocument();
    });

    // Switch to Detected Column Types tab
    fireEvent.click(screen.getByRole('button', { name: /Detected Column Types/i }));
    expect(screen.getByText('net_revenue')).toBeInTheDocument();

    // Close preview modal
    fireEvent.click(screen.getByRole('button', { name: /Close preview/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Collapse section back
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(uploadSpy).not.toHaveBeenCalled();
  });
});

function createMockDataTransfer() {
  const store = new Map<string, string>();
  const types: string[] = [];
  return {
    dropEffect: 'none',
    effectAllowed: 'all',
    files: [] as unknown as FileList,
    types,
    setData(type: string, value: string) {
      store.set(type, value);
      if (!types.includes(type)) {
        types.push(type);
      }
    },
    getData(type: string) {
      return store.get(type) ?? '';
    },
    clearData() {
      store.clear();
      types.length = 0;
    },
  };
}

function buildMockDetailResponse(
  id: string,
  name: string,
  format: string,
) {
  return {
    dataset: {
      id,
      name,
      description: null,
      format,
      row_count: 500,
      column_count: 11,
      file_size_bytes: 54000,
      quality_score: 94.2,
      active_version_id: `${id}-v1`,
      last_analyzed_at: '2026-12-16T00:00:00Z',
      created_at: '2026-12-16T00:00:00Z',
    },
    versions: [
      {
        id: `${id}-v1`,
        version_number: 1,
        file_hash: 'deadbeef01',
        file_size_bytes: 54000,
        created_at: '2026-12-16T00:00:00Z',
      },
    ],
    profile: null,
  };
}

describe('Sample Datasets Download, Drag-and-Drop, and Fallback Import', () => {
  it('downloads original sample files without importing into workspace', async () => {
    vi.spyOn(sampleApi, 'fetchSampleDatasets').mockResolvedValue(MOCK_SAMPLES);
    const downloadSpy = vi
      .spyOn(sampleApi, 'triggerSampleDownload')
      .mockResolvedValue(undefined);
    const uploadSpy = vi.spyOn(datasetApi, 'uploadDatasetFile');

    renderAt('/app/datasets');

    const toggle = await screen.findByRole('button', {
      name: /Sample datasets/i,
    });
    fireEvent.click(toggle);

    await waitFor(() => {
      expect(screen.getByText('retail_sales_sample.csv')).toBeInTheDocument();
      expect(screen.getByText('retail_sales_sample.xlsx')).toBeInTheDocument();
      expect(screen.getByText('retail_sales_sample.xls', { exact: true })).toBeInTheDocument();
      expect(screen.getByText('retail_sales_sample.json')).toBeInTheDocument();
    });

    const downloadButtons = screen.getAllByRole('button', { name: /^Download$/i });
    expect(downloadButtons).toHaveLength(4);

    for (let i = 0; i < MOCK_SAMPLES.length; i += 1) {
      fireEvent.click(downloadButtons[i]);
    }

    await waitFor(() => {
      expect(downloadSpy).toHaveBeenCalledTimes(4);
    });

    expect(downloadSpy).toHaveBeenNthCalledWith(1, MOCK_SAMPLES[0]);
    expect(downloadSpy).toHaveBeenNthCalledWith(2, MOCK_SAMPLES[1]);
    expect(downloadSpy).toHaveBeenNthCalledWith(3, MOCK_SAMPLES[2]);
    expect(downloadSpy).toHaveBeenNthCalledWith(4, MOCK_SAMPLES[3]);
    expect(uploadSpy).not.toHaveBeenCalled();
  });

  it('supports HTML5 drag-and-drop of a sample card into UploadDropzoneCard', async () => {
    vi.spyOn(sampleApi, 'fetchSampleDatasets').mockResolvedValue(MOCK_SAMPLES);
    const sampleFile = new File(['order_id,net_revenue\nORD-1,99.5\n'], 'retail_sales_sample.csv', {
      type: 'text/csv',
    });
    const fetchFileSpy = vi
      .spyOn(sampleApi, 'fetchSampleAsFile')
      .mockResolvedValue(sampleFile);
    const uploadSpy = vi
      .spyOn(datasetApi, 'uploadDatasetFile')
      .mockResolvedValue(
        buildMockDetailResponse(
          '00000000-0000-0000-0000-000000000101',
          'retail_sales_sample.csv',
          'csv',
        ),
      );
    vi.spyOn(datasetApi, 'fetchDatasetDetail').mockResolvedValue(
      buildMockDetailResponse(
        '00000000-0000-0000-0000-000000000101',
        'retail_sales_sample.csv',
        'csv',
      ),
    );
    vi.spyOn(datasetApi, 'fetchDatasetPreview').mockResolvedValue({
      dataset_id: '00000000-0000-0000-0000-000000000101',
      name: 'retail_sales_sample.csv',
      format: 'csv',
      total_rows: 500,
      offset: 0,
      limit: 50,
      columns: ['order_id', 'net_revenue'],
      rows: [{ order_id: 'ORD-1', net_revenue: 99.5 }],
      profile: null,
    });

    const { container } = renderAt('/app/datasets');

    const toggle = await screen.findByRole('button', {
      name: /Sample datasets/i,
    });
    fireEvent.click(toggle);

    const card = await waitFor(() => {
      const el = container.querySelector('[data-sample-id="retail-sales-csv"]');
      expect(el).not.toBeNull();
      return el as HTMLElement;
    });
    expect(card).toHaveAttribute('draggable', 'true');

    const dropzone = container.querySelector('[data-testid="datasets-dropzone"]') as HTMLElement;
    expect(dropzone).toHaveAttribute('data-dropzone-state', 'normal');

    const dataTransfer = createMockDataTransfer();
    fireEvent.dragStart(card, { dataTransfer });
    expect(dataTransfer.types).toContain(DATAMIND_SAMPLE_MIME);

    fireEvent.dragOver(dropzone, { dataTransfer });
    await waitFor(() => {
      expect(dropzone).toHaveAttribute('data-dropzone-state', 'drag-over');
    });

    fireEvent.drop(dropzone, { dataTransfer });

    await waitFor(() => {
      expect(fetchFileSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'retail-sales-csv',
          filename: 'retail_sales_sample.csv',
          format: 'csv',
        }),
      );
      expect(uploadSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          file: sampleFile,
          allowDuplicate: false,
        }),
      );
      expect(dropzone).toHaveAttribute('data-dropzone-state', 'success');
      expect(
        screen.getByRole('button', { name: /Open in Data Explorer/i }),
      ).toBeInTheDocument();
    });
  });

  it('imports via Import Sample fallback button and handles 409 duplicate imports', async () => {
    vi.spyOn(sampleApi, 'fetchSampleDatasets').mockResolvedValue(MOCK_SAMPLES);
    const sampleFile = new File(['[]'], 'retail_sales_sample.json', {
      type: 'application/json',
    });
    const fetchFileSpy = vi
      .spyOn(sampleApi, 'fetchSampleAsFile')
      .mockResolvedValue(sampleFile);
    const uploadSpy = vi
      .spyOn(datasetApi, 'uploadDatasetFile')
      .mockRejectedValueOnce(
        new DataMindApiError(
          'A dataset with identical contents already exists.',
          409,
          'DUPLICATE_DATASET',
          {
            existing_dataset_id: '00000000-0000-0000-0000-000000000999',
            existing_dataset_name: 'retail_sales_sample.json',
          },
        ),
      )
      .mockResolvedValueOnce(
        buildMockDetailResponse(
          '00000000-0000-0000-0000-000000000102',
          'retail_sales_sample.json',
          'json',
        ),
      );
    vi.spyOn(datasetApi, 'fetchDatasetDetail').mockResolvedValue(
      buildMockDetailResponse(
        '00000000-0000-0000-0000-000000000102',
        'retail_sales_sample.json',
        'json',
      ),
    );
    vi.spyOn(datasetApi, 'fetchDatasetPreview').mockResolvedValue({
      dataset_id: '00000000-0000-0000-0000-000000000102',
      name: 'retail_sales_sample.json',
      format: 'json',
      total_rows: 500,
      offset: 0,
      limit: 50,
      columns: ['order_id'],
      rows: [{ order_id: 'ORD-1' }],
      profile: null,
    });

    const { container } = renderAt('/app/datasets');

    const toggle = await screen.findByRole('button', {
      name: /Sample datasets/i,
    });
    fireEvent.click(toggle);

    const importButtons = await screen.findAllByRole('button', {
      name: /^Import Sample$/i,
    });
    expect(importButtons).toHaveLength(4);

    // Trigger Import Sample on JSON (4th item) -> hits 409 DUPLICATE_DATASET
    fireEvent.click(importButtons[3]);

    await waitFor(() => {
      expect(fetchFileSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'retail-sales-json',
          filename: 'retail_sales_sample.json',
          format: 'json',
        }),
      );
      expect(uploadSpy).toHaveBeenCalledTimes(1);
    });

    const dropzone = container.querySelector('[data-testid="datasets-dropzone"]') as HTMLElement;
    await waitFor(() => {
      expect(dropzone).toHaveAttribute('data-dropzone-state', 'error');
      expect(screen.getByRole('button', { name: /Open Existing Dataset/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Import as New Copy/i })).toBeInTheDocument();
    });

    // Click Import as New Copy -> retries with allowDuplicate: true
    fireEvent.click(screen.getByRole('button', { name: /Import as New Copy/i }));

    await waitFor(() => {
      expect(uploadSpy).toHaveBeenCalledTimes(2);
      expect(uploadSpy).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          file: sampleFile,
          allowDuplicate: true,
        }),
      );
    });
  });
});
