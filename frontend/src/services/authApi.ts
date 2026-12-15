import {
  authTokenResponseSchema,
  authUserSchema,
  type AuthTokenResponse,
  type AuthUser,
} from '../types/api';
import { apiClient } from './apiClient';

export interface SignupPayload {
  email: string;
  password: string;
  display_name?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export async function signupUser(payload: SignupPayload): Promise<AuthTokenResponse> {
  const { data } = await apiClient.post('/auth/signup', payload);
  return authTokenResponseSchema.parse(data);
}

export async function loginUser(payload: LoginPayload): Promise<AuthTokenResponse> {
  const { data } = await apiClient.post('/auth/login', payload);
  return authTokenResponseSchema.parse(data);
}

export async function fetchCurrentUser(): Promise<AuthUser> {
  const { data } = await apiClient.get('/auth/me');
  return authUserSchema.parse(data);
}

export async function logoutUser(): Promise<void> {
  try {
    await apiClient.post('/auth/logout');
  } catch {
    // Clearing local session proceeds even if network fails
  }
}
