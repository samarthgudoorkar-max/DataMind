import { z } from 'zod';

export const authUserSchema = z.object({
  id: z.string(),
  email: z.string(),
  display_name: z.string().nullable(),
  created_at: z.string(),
});

export const authTokenResponseSchema = z.object({
  access_token: z.string(),
  token_type: z.literal('bearer'),
  expires_in: z.number(),
  user: authUserSchema,
});

export const columnNumericStatsSchema = z.object({
  mean: z.number().nullable().optional(),
  median: z.number().nullable().optional(),
  std: z.number().nullable().optional(),
  min: z.number().nullable().optional(),
  max: z.number().nullable().optional(),
});

export const columnProfileSchema = z.object({
  name: z.string(),
  inferred_type: z.string(),
  pandas_dtype: z.string(),
  null_count: z.number(),
  null_pct: z.number(),
  unique_count: z.number(),
  sample_values: z.array(z.unknown()),
  stats: columnNumericStatsSchema.nullable().optional(),
});

export const datasetProfileSchema = z.object({
  row_count: z.number(),
  column_count: z.number(),
  duplicate_row_count: z.number(),
  missing_cell_count: z.number(),
  missing_cell_pct: z.number(),
  quality_score: z.number(),
  encoding: z.string().nullable().optional(),
  delimiter: z.string().nullable().optional(),
  columns: z.array(columnProfileSchema),
});

export const datasetVersionSchema = z.object({
  id: z.string(),
  version_number: z.number(),
  file_hash: z.string(),
  file_size_bytes: z.number(),
  created_at: z.string(),
});

export const datasetSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable().optional(),
  format: z.string(),
  row_count: z.number(),
  column_count: z.number(),
  file_size_bytes: z.number().default(0),
  quality_score: z.number().nullable().optional(),
  active_version_id: z.string().nullable().optional(),
  last_analyzed_at: z.string().nullable().optional(),
  created_at: z.string(),
});

export const datasetDetailResponseSchema = z.object({
  dataset: datasetSummarySchema,
  versions: z.array(datasetVersionSchema),
  profile: datasetProfileSchema.nullable().optional(),
});

export const datasetPreviewResponseSchema = z.object({
  dataset_id: z.string(),
  name: z.string(),
  format: z.string(),
  total_rows: z.number(),
  offset: z.number(),
  limit: z.number(),
  columns: z.array(z.string()),
  rows: z.array(z.record(z.string(), z.unknown())),
  profile: datasetProfileSchema.nullable().optional(),
});

export const recentActivityItemSchema = z.object({
  id: z.string(),
  action: z.string(),
  description: z.string(),
  resource_type: z.string(),
  resource_id: z.string().nullable().optional(),
  status: z.string(),
  created_at: z.string(),
});

export const dashboardOverviewSchema = z.object({
  user_display_name: z.string().nullable().optional(),
  user_email: z.string(),
  dataset_count: z.number(),
  total_rows_analyzed: z.number(),
  completed_jobs_count: z.number(),
  active_jobs_count: z.number(),
  conversation_count: z.number(),
  report_count: z.number(),
  recent_datasets: z.array(datasetSummarySchema),
  recent_activity: z.array(recentActivityItemSchema),
});

export const sampleDatasetInfoSchema = z.object({
  id: z.string(),
  filename: z.string(),
  format: z.string(),
  title: z.string(),
  description: z.string(),
  file_size_bytes: z.number(),
  is_sample: z.literal(true),
});

export const sampleDatasetPreviewSchema = z.object({
  sample_id: z.string(),
  filename: z.string(),
  format: z.string(),
  title: z.string(),
  description: z.string(),
  file_size_bytes: z.number(),
  is_sample: z.literal(true),
  total_rows: z.number(),
  column_count: z.number(),
  offset: z.number(),
  limit: z.number(),
  columns: z.array(z.string()),
  rows: z.array(z.record(z.string(), z.unknown())),
  profile: datasetProfileSchema,
});

export type AuthUser = z.infer<typeof authUserSchema>;
export type AuthTokenResponse = z.infer<typeof authTokenResponseSchema>;
export type ColumnProfile = z.infer<typeof columnProfileSchema>;
export type DatasetProfile = z.infer<typeof datasetProfileSchema>;
export type DatasetSummary = z.infer<typeof datasetSummarySchema>;
export type DatasetDetailResponse = z.infer<typeof datasetDetailResponseSchema>;
export type DatasetPreviewResponse = z.infer<typeof datasetPreviewResponseSchema>;
export type RecentActivityItem = z.infer<typeof recentActivityItemSchema>;
export type DashboardOverview = z.infer<typeof dashboardOverviewSchema>;
export type SampleDatasetInfo = z.infer<typeof sampleDatasetInfoSchema>;
export type SampleDatasetPreview = z.infer<typeof sampleDatasetPreviewSchema>;
