import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { appRoutes } from '../app/router';
import * as authApi from '../services/authApi';
import * as datasetApi from '../services/datasetApi';
import { useAuthStore } from '../stores/useAuthStore';

const TEST_USER = {
  id: '00000000-0000-0000-0000-000000000001',
  email: 'elena@datamind.ai',
  display_name: 'Elena Vance',
  created_at: '2026-12-16T00:00:00Z',
};

function TestRoutes() {
  return useRoutes(appRoutes);
}

function renderDatasetsPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/app/datasets']}>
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

describe('Dataset File Selection and Upload Workflow', () => {
  it('mounts real file input, shows selected file details, uploads via FormData, and navigates to explorer', async () => {
    const datasetId = '22222222-2222-2222-2222-222222222222';
    const uploadSpy = vi.spyOn(datasetApi, 'uploadDatasetFile').mockResolvedValue({
      dataset: {
        id: datasetId,
        name: 'metrics_sample',
        description: null,
        format: 'csv',
        row_count: 2,
        column_count: 2,
        file_size_bytes: 28,
        quality_score: 100,
        active_version_id: null,
        last_analyzed_at: '2026-12-16T00:00:00Z',
        created_at: '2026-12-16T00:00:00Z',
      },
      versions: [],
      profile: {
        row_count: 2,
        column_count: 2,
        duplicate_row_count: 0,
        missing_cell_count: 0,
        missing_cell_pct: 0,
        quality_score: 100,
        columns: [],
      },
    });

    vi.spyOn(datasetApi, 'fetchDatasetDetail').mockResolvedValue({
      dataset: {
        id: datasetId,
        name: 'metrics_sample',
        description: null,
        format: 'csv',
        row_count: 2,
        column_count: 2,
        file_size_bytes: 28,
        quality_score: 100,
        active_version_id: null,
        last_analyzed_at: '2026-12-16T00:00:00Z',
        created_at: '2026-12-16T00:00:00Z',
      },
      versions: [],
      profile: null,
    });
    vi.spyOn(datasetApi, 'fetchDatasetPreview').mockResolvedValue({
      dataset_id: datasetId,
      name: 'metrics_sample',
      format: 'csv',
      total_rows: 2,
      offset: 0,
      limit: 25,
      columns: ['region', 'revenue'],
      rows: [
        { region: 'North', revenue: 100 },
        { region: 'South', revenue: 200 },
      ],
      profile: null,
    });

    renderDatasetsPage();

    const fileInput = screen.getByLabelText(
      /Select dataset file to upload/i,
    ) as HTMLInputElement;
    expect(fileInput.type).toBe('file');
    expect(fileInput.accept).toBe('.csv,.xlsx,.xls,.json');

    const sampleFile = new File(
      ['region,revenue\nNorth,100\nSouth,200\n'],
      'metrics_sample.csv',
      { type: 'text/csv' },
    );
    fireEvent.change(fileInput, { target: { files: [sampleFile] } });

    await waitFor(() => {
      expect(screen.getByText('Confirm Dataset Upload')).toBeInTheDocument();
    });
    expect(screen.getByText('metrics_sample.csv')).toBeInTheDocument();
    expect(screen.getByText(/CSV format/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Upload & Analyze/i }));

    await waitFor(() => {
      expect(uploadSpy).toHaveBeenCalledTimes(1);
    });

    await waitFor(() => {
      expect(screen.getByText('Data Preview')).toBeInTheDocument();
      expect(screen.getByText('North')).toBeInTheDocument();
    });
  });
});
