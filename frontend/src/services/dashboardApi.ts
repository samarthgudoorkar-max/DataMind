import {
  dashboardOverviewSchema,
  type DashboardOverview,
} from '../types/api';
import { apiClient } from './apiClient';

export async function fetchDashboardOverview(): Promise<DashboardOverview> {
  const { data } = await apiClient.get('/dashboard/overview');
  return dashboardOverviewSchema.parse(data);
}
