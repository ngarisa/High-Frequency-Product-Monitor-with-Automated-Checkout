const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
const API_KEY = import.meta.env.VITE_API_KEY || 'demo-api-key';

class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

async function apiRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE}${endpoint}`;
  
  const defaultHeaders = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${API_KEY}`,
  };

  const response = await fetch(url, {
    ...options,
    headers: { ...defaultHeaders, ...options.headers },
  });

  if (!response.ok) {
    let errorMessage = `HTTP ${response.status}`;
    try {
      const errorData = await response.json();
      errorMessage = errorData.detail || errorData.message || errorMessage;
    } catch {
      errorMessage = response.statusText || errorMessage;
    }
    throw new ApiError(response.status, errorMessage);
  }

  const contentType = response.headers.get('content-type');
  if (contentType && contentType.includes('application/json')) {
    return response.json();
  }
  
  return response.text() as T;
}

import type { StatusResponse, LogsResponse, TestNotificationResponse, SettingsResponse, KeywordsResponse } from './types';

export const api = {
  // Status
  getStatus: (): Promise<StatusResponse> => apiRequest('/api/status'),
  
  // Control
  startMonitor: () => apiRequest('/api/start', { method: 'POST' }),
  stopMonitor: () => apiRequest('/api/stop', { method: 'POST' }),
  runOnce: () => apiRequest('/api/run-once', { method: 'POST' }),
  
  // Testing
  testDiscord: (): Promise<TestNotificationResponse> => apiRequest('/api/test-discord', { method: 'POST' }),
  testEmail: (): Promise<TestNotificationResponse> => apiRequest('/api/test-email', { method: 'POST' }),
  
  // Logs
  getLogs: (): Promise<LogsResponse> => apiRequest('/api/logs'),
  
  // Settings
  getSettings: () => apiRequest('/api/settings'),
  updateSettings: (settings: any) => 
    apiRequest('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    }),
  
  // Keywords
  getKeywords: () => apiRequest('/api/keywords'),
  addKeyword: (keyword: { word: string; type: string }) =>
    apiRequest('/api/keywords', {
      method: 'POST',
      body: JSON.stringify(keyword),
    }),
  deleteKeyword: (keywordId: string) =>
    apiRequest(`/api/keywords/${keywordId}`, { method: 'DELETE' }),
  importKeywords: () => apiRequest('/api/keywords/import', { method: 'POST' }),
  exportKeywords: () => apiRequest('/api/keywords/export'),
  
  // Payment
  validatePaymentToken: (data: { token: string }) =>
    apiRequest('/api/payment/validate-token', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  
  // Config
  configCheck: () => apiRequest('/api/notify/config-check'),
};