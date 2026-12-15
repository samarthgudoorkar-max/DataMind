import axios, { type AxiosError } from 'axios';
import { useAuthStore } from '../stores/useAuthStore';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || '/api/v1';

export class DataMindApiError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details: unknown;

  constructor(
    message: string,
    statusCode = 0,
    code = 'NETWORK_ERROR',
    details: unknown = null,
  ) {
    super(message);
    this.name = 'DataMindApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

interface BackendErrorEnvelope {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
});

apiClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`);
  }
  // Never force Content-Type for FormData so the browser sets multipart/form-data + boundary
  if (config.data instanceof FormData) {
    config.headers.delete('Content-Type');
  } else if (!config.headers.has('Content-Type')) {
    config.headers.set('Content-Type', 'application/json');
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<BackendErrorEnvelope>) => {
    if (axios.isCancel(error)) {
      return Promise.reject(
        new DataMindApiError('Upload cancelled.', 0, 'UPLOAD_CANCELLED'),
      );
    }

    const status = error.response?.status ?? 0;
    const requestUrl = error.config?.url ?? '';
    if (
      status === 401 &&
      !requestUrl.includes('/auth/login') &&
      !requestUrl.includes('/auth/signup')
    ) {
      useAuthStore.getState().clearSession();
    }

    const backendError = error.response?.data?.error;
    const isUnconfiguredStaticHost =
      API_BASE_URL.startsWith('/') &&
      !backendError &&
      (status === 404 || status === 405) &&
      typeof window !== 'undefined' &&
      window.location.hostname.endsWith('.github.io');

    const message = isUnconfiguredStaticHost
      ? 'No live Python backend is connected to this GitHub Pages site yet. Deploy the FastAPI backend (Render or Railway) and set the VITE_API_BASE_URL repository variable, or run DataMind locally.'
      : backendError?.message ||
        error.message ||
        'Unable to connect to DataMind. Please try again.';
    const code = backendError?.code || (status ? `HTTP_${status}` : 'NETWORK_ERROR');

    return Promise.reject(
      new DataMindApiError(message, status, code, backendError?.details ?? null),
    );
  },
);
