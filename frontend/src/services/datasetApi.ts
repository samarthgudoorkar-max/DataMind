import {
  datasetDetailResponseSchema,
  datasetPreviewResponseSchema,
  datasetSummarySchema,
  type DatasetDetailResponse,
  type DatasetPreviewResponse,
  type DatasetSummary,
} from '../types/api';
import { apiClient } from './apiClient';
import { z } from 'zod';

export interface UploadDatasetOptions {
  file: File;
  name?: string;
  description?: string;
  allowDuplicate?: boolean;
  signal?: AbortSignal;
  onProgress?: (percent: number) => void;
}

export async function uploadDatasetFile({
  file,
  name,
  description,
  allowDuplicate = false,
  signal,
  onProgress,
}: UploadDatasetOptions): Promise<DatasetDetailResponse> {
  const formData = new FormData();
  formData.append('file', file);
  if (name && name.trim()) {
    formData.append('name', name.trim());
  }
  if (description && description.trim()) {
    formData.append('description', description.trim());
  }
  if (allowDuplicate) {
    formData.append('allow_duplicate', 'true');
  }

  const { data } = await apiClient.post('/datasets/upload', formData, {
    signal,
    onUploadProgress: (progressEvent) => {
      if (!onProgress) return;
      const total = progressEvent.total || file.size;
      if (total > 0) {
        const pct = Math.min(99, Math.round((progressEvent.loaded / total) * 100));
        onProgress(pct);
      }
    },
  });
  onProgress?.(100);
  return datasetDetailResponseSchema.parse(data);
}

export async function fetchDatasets(): Promise<DatasetSummary[]> {
  const { data } = await apiClient.get('/datasets');
  return z.array(datasetSummarySchema).parse(data);
}

export async function fetchDatasetDetail(
  datasetId: string,
): Promise<DatasetDetailResponse> {
  const { data } = await apiClient.get(`/datasets/${datasetId}`);
  return datasetDetailResponseSchema.parse(data);
}

export async function fetchDatasetPreview(
  datasetId: string,
  offset = 0,
  limit = 50,
): Promise<DatasetPreviewResponse> {
  const { data } = await apiClient.get(`/datasets/${datasetId}/preview`, {
    params: { offset, limit },
  });
  return datasetPreviewResponseSchema.parse(data);
}

export async function reprofileDataset(
  datasetId: string,
): Promise<DatasetDetailResponse> {
  const { data } = await apiClient.post(`/datasets/${datasetId}/profile`);
  return datasetDetailResponseSchema.parse(data);
}

export async function deleteDataset(datasetId: string): Promise<void> {
  await apiClient.delete(`/datasets/${datasetId}`);
}
