import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { appRoutes } from '../app/router';
import { useAuthStore } from '../stores/useAuthStore';

function TestRoutes() {
  return useRoutes(appRoutes);
}

function renderAt(initialPath: string) {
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

afterEach(() => {
  useAuthStore.getState().clearSession();
  vi.restoreAllMocks();
});

describe('Public Landing Page and Auth Routing', () => {
  it('renders editorial public landing page at / without requiring login', () => {
    renderAt('/');

    expect(screen.getByText('DATA INTELLIGENCE PLATFORM')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        name: /Turn raw data into meaningful decisions\./i,
      }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Sign in' })[0]).toHaveAttribute(
      'href',
      '/login',
    );
    expect(screen.getAllByRole('link', { name: /Start analyzing/i })[0]).toHaveAttribute(
      'href',
      '/signup',
    );
    expect(screen.getByText(/Illustrative interface preview/i)).toBeInTheDocument();
    expect(screen.getByText('Step 01')).toBeInTheDocument();
    expect(screen.getByText('Step 05')).toBeInTheDocument();
  });

  it('redirects unauthenticated users from /app to /login', async () => {
    useAuthStore.getState().clearSession();
    renderAt('/app');

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Sign in to DataMind/i }),
      ).toBeInTheDocument();
    });
  });
});
