import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { appRoutes } from '../app/router';
import * as authApi from '../services/authApi';
import * as dashboardApi from '../services/dashboardApi';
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

function renderAtRoute(initialPath = '/app') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialPath]}>
        <TestRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  useAuthStore.getState().setSession('test-jwt-token', TEST_USER);
  vi.spyOn(authApi, 'fetchCurrentUser').mockResolvedValue(TEST_USER);
});

afterEach(() => {
  useAuthStore.getState().clearSession();
  vi.restoreAllMocks();
});

describe('Authenticated DataMind Workspace Shell', () => {
  it('renders all nine sidebar routes and real overview metrics without developer diagnostics', async () => {
    vi.spyOn(dashboardApi, 'fetchDashboardOverview').mockResolvedValue({
      user_display_name: 'Elena Vance',
      user_email: 'elena@datamind.ai',
      dataset_count: 1,
      total_rows_analyzed: 420,
      completed_jobs_count: 1,
      active_jobs_count: 0,
      conversation_count: 2,
      report_count: 1,
      recent_datasets: [
        {
          id: '11111111-1111-1111-1111-111111111111',
          name: 'Q4 Revenue',
          description: null,
          format: 'csv',
          row_count: 420,
          column_count: 7,
          file_size_bytes: 14200,
          quality_score: 98.5,
          active_version_id: null,
          last_analyzed_at: '2026-12-16T00:00:00Z',
          created_at: '2026-12-16T00:00:00Z',
        },
      ],
      recent_activity: [
        {
          id: 'job-1',
          action: 'ingestion_profile',
          description: 'Uploaded & profiled dataset: Q4 Revenue',
          resource_type: 'dataset',
          resource_id: '11111111-1111-1111-1111-111111111111',
          status: 'completed',
          created_at: '2026-12-16T00:00:00Z',
        },
      ],
    });

    renderAtRoute('/app');

    const expectedLinks = [
      'Overview',
      'Datasets',
      'Data Explorer',
      'AI Analyst',
      'Analytics',
      'Predictive Models',
      'Visualization Studio',
      'Reports',
      'Settings',
    ];
    for (const label of expectedLinks) {
      expect(screen.getByRole('link', { name: label })).toBeInTheDocument();
    }

    await waitFor(() => {
      expect(screen.getByText('Q4 Revenue')).toBeInTheDocument();
    });
    expect(screen.getByText('Welcome back, Elena Vance.')).toBeInTheDocument();
    expect(screen.getAllByText('420').length).toBeGreaterThanOrEqual(1);
    expect(
      screen.getByText('Uploaded & profiled dataset: Q4 Revenue'),
    ).toBeInTheDocument();

    // Ensure developer diagnostics are completely absent
    expect(screen.queryByText(/API Connected/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Python Engine Online/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Runtime Verification/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Python-First Core/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Milestone/i)).not.toBeInTheDocument();
  });

  it('switches cleanly between dark and light theme', async () => {
    vi.spyOn(dashboardApi, 'fetchDashboardOverview').mockResolvedValue({
      user_display_name: 'Elena Vance',
      user_email: 'elena@datamind.ai',
      dataset_count: 0,
      total_rows_analyzed: 0,
      completed_jobs_count: 0,
      active_jobs_count: 0,
      conversation_count: 0,
      report_count: 0,
      recent_datasets: [],
      recent_activity: [],
    });

    renderAtRoute('/app');

    const toggleButton = screen.getByRole('button', {
      name: /switch to dark theme/i,
    });
    fireEvent.click(toggleButton);

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(
      screen.getByRole('button', { name: /switch to light theme/i }),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Getting started')).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /Upload your first dataset/i }),
      ).toBeInTheDocument();
    });
  });
});
