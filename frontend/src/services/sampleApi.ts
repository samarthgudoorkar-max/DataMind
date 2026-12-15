import { z } from 'zod';
import {
  sampleDatasetInfoSchema,
  sampleDatasetPreviewSchema,
  type SampleDatasetInfo,
  type SampleDatasetPreview,
} from '../types/api';
import { apiClient } from './apiClient';

const MIME_BY_FORMAT: Record<string, string> = {
  csv: 'text/csv',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  xls: 'application/vnd.ms-excel',
  json: 'application/json',
};

export async function fetchSampleDatasets(): Promise<SampleDatasetInfo[]> {
  const { data } = await apiClient.get('/samples');
  return z.array(sampleDatasetInfoSchema).parse(data);
}

export async function fetchSamplePreview(
  sampleId: string,
  offset = 0,
  limit = 25,
): Promise<SampleDatasetPreview> {
  const { data } = await apiClient.get(`/samples/${sampleId}/preview`, {
    params: { offset, limit },
  });
  return sampleDatasetPreviewSchema.parse(data);
}

export async function fetchSampleBlob(sampleId: string): Promise<Blob> {
  const { data } = await apiClient.get<Blob>(`/samples/${sampleId}/download`, {
    responseType: 'blob',
  });
  return data;
}

export async function triggerSampleDownload(sample: SampleDatasetInfo): Promise<void> {
  const blob = await fetchSampleBlob(sample.id);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = sample.filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function fetchSampleAsFile(
  sample: Pick<SampleDatasetInfo, 'id' | 'filename' | 'format'>,
): Promise<File> {
  const blob = await fetchSampleBlob(sample.id);
  const mime = MIME_BY_FORMAT[sample.format.toLowerCase()] || 'application/octet-stream';
  return new File([blob], sample.filename, { type: mime });
}
